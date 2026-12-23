export interface TextItemLike {
  str?: string;
  transform?: number[];
  width?: number;
}

export interface PositionedPdfItem {
  x: number;
  endX: number;
  y: number;
  text: string;
}

interface PdfColHeader {
  key: 'cfn' | 'code' | 'title' | 'section' | 'units' | 'time' | 'days' | 'room';
  startX: number;
  endX: number;
  label: string;
}

const PDF_TABLE_END_RE =
  /^(?:TOTAL\s+UNITS?\b|PLEASE\s+REGISTER\s+ME|NOTICE\s+TO\s+EVERY\s+STUDENT|STUDENT'?S?\s*SIGNATURE|ASSESSMENT\b|TUITION\s+FEE\b|PAYMENT\s+DETAILS\b)/i;

const CFN_START_RE = /^[A-Z][0-9]{6,9}$|^[A4][2Z][0-9O]{5,7}$/;
const COURSE_CODE_CELL_RE = /^[A-Z]{2,8}\d{0,3}(?:-[A-Z0-9]{1,4})?(?:\s+\d{1,3}[A-Z]?)?$/i;

export function groupItemsIntoRows(
  items: TextItemLike[],
  yTolerance = 4.2
): Array<{ y: number; items: PositionedPdfItem[] }> {
  const positioned: PositionedPdfItem[] = [];
  for (const item of items) {
    const text = (item.str ?? '').trim();
    if (!text) continue;
    const tx = item.transform;
    const x = Array.isArray(tx) && typeof tx[4] === 'number' ? tx[4] : 0;
    const y = Array.isArray(tx) && typeof tx[5] === 'number' ? tx[5] : 0;
    const width =
      typeof item.width === 'number' && item.width > 0 ? item.width : Math.max(4, text.length * 4);
    positioned.push({ x, endX: x + width, y, text });
  }
  if (positioned.length === 0) return [];

  positioned.sort((a, b) => (Math.abs(b.y - a.y) > yTolerance ? b.y - a.y : a.x - b.x));

  const rows: Array<{ y: number; items: PositionedPdfItem[] }> = [];
  for (const p of positioned) {
    const existingRow = rows.find((r) => Math.abs(r.y - p.y) <= yTolerance);
    if (existingRow) {
      existingRow.items.push(p);
    } else {
      rows.push({ y: p.y, items: [p] });
    }
  }

  for (const row of rows) {
    row.items.sort((a, b) => a.x - b.x);
  }
  rows.sort((a, b) => b.y - a.y);
  return rows;
}

/**
 * Merges closely spaced header tokens on the same line (e.g. "Course" + "Code" -> "Course Code",
 * "Descriptive" + "Title" -> "Descriptive Title") so header coordinates span accurately.
 */
function mergeHeaderTokens(rowItems: PositionedPdfItem[]): PositionedPdfItem[] {
  const merged: PositionedPdfItem[] = [];
  for (const item of rowItems) {
    const prev = merged[merged.length - 1];
    const gap = prev ? item.x - prev.endX : Infinity;
    const pair = prev ? `${prev.text} ${item.text}`.trim() : '';
    const isKnownPair =
      prev &&
      gap <= 12 &&
      /^(?:COURSE\s*CODE|SUBJECT\s*CODE|SUBJ\.?\s*CODE|DESCRIPTIVE\s*TITLE|COURSE\s*TITLE|SUBJECT\s*TITLE|DAY\s*\/\s*TIME|TIME\s*\/\s*DAY|NO\.?\s*OF\s*UNITS|UNIT\s*S)$/i.test(
        pair
      );
    if (isKnownPair && prev) {
      prev.text = pair.replace(/\bUNIT\s+S\b/i, 'Units');
      prev.endX = Math.max(prev.endX, item.endX);
    } else {
      merged.push({ ...item });
    }
  }
  return merged;
}

function classifyHeaderCell(text: string): PdfColHeader['key'] | null {
  const t = text.trim().replace(/\s+/g, ' ');
  if (/^CFN$/i.test(t)) return 'cfn';
  if (/^(?:COURSE\s*CODE|SUBJECT\s*CODE|SUBJ\.?\s*CODE|CODE)$/i.test(t)) return 'code';
  if (/^(?:DESCRIPTIVE\s*TITLE|COURSE\s*TITLE|SUBJECT\s*TITLE|DESCRIPTION|TITLE)$/i.test(t)) return 'title';
  if (/^(?:SEC(?:TION)?\.?)$/i.test(t)) return 'section';
  if (/^(?:UNITS?|NO\.?\s*OF\s*UNITS|CREDITS?)$/i.test(t)) return 'units';
  if (/^(?:TIME|SCHEDULE|DAY\s*\/\s*TIME|TIME\s*\/\s*DAY)$/i.test(t)) return 'time';
  if (/^(?:DAYS?)$/i.test(t)) return 'days';
  if (/^(?:ROOM|VENUE|BLDG\.?)$/i.test(t)) return 'room';
  return null;
}

function detectUmakColumnHeaders(rowItems: PositionedPdfItem[]): PdfColHeader[] | null {
  const merged = mergeHeaderTokens(rowItems);
  const lineText = merged.map((i) => i.text).join(' ').toUpperCase();
  const hasCode = /\bCODE\b/.test(lineText);
  const hasUnits = /\b(?:UNITS?|CREDITS?)\b/.test(lineText);
  const hasTime = /\b(?:TIME|SCHEDULE)\b/.test(lineText);
  const hasDaysOrRoom = /\b(?:DAYS?|ROOM|VENUE)\b/.test(lineText);
  if (!(hasCode && hasUnits && hasTime && hasDaysOrRoom)) return null;

  const found = new Map<PdfColHeader['key'], PdfColHeader>();
  for (const item of merged) {
    const key = classifyHeaderCell(item.text);
    if (key && !found.has(key)) {
      found.set(key, { key, startX: item.x, endX: item.endX, label: item.text });
    }
  }

  // Fallback for multi-word items not split cleanly (e.g. "Course Code / Title" or trailing keywords)
  if (!found.has('code')) {
    const hit = merged.find((i) => /\bCODE\b/i.test(i.text));
    if (hit) found.set('code', { key: 'code', startX: hit.x, endX: hit.endX, label: hit.text });
  }
  if (!found.has('title')) {
    const hit = merged.find((i) => /\b(?:TITLE|DESCRIPTION)\b/i.test(i.text));
    if (hit) found.set('title', { key: 'title', startX: hit.x, endX: hit.endX, label: hit.text });
  }

  const cols = Array.from(found.values()).sort((a, b) => a.startX - b.startX);
  if (cols.length < 5) return null;
  return cols;
}

/**
 * Computes left-edge cutoffs that handle both left-aligned and centered column headers
 * without stealing text from adjacent wide columns (like Descriptive Title).
 */
function computeColumnCutoffs(cols: PdfColHeader[]): number[] {
  return cols.map((col, idx) => {
    if (idx === 0) return -Infinity;
    const prev = cols[idx - 1];
    const gap = Math.max(0, col.startX - prev.endX);
    // Allow generous tolerance for centered headers (Units, Days, Section, Time) without swallowing wide previous cells
    const pad = Math.min(20, Math.max(6, gap * 0.48));
    return col.startX - pad;
  });
}

function assignColumnIndex(x: number, cutoffs: number[]): number {
  let idx = 0;
  for (let i = 1; i < cutoffs.length; i++) {
    if (x >= cutoffs[i]) {
      idx = i;
    } else {
      break;
    }
  }
  return idx;
}

/**
 * Produces both a column-aware pipe-delimited UMak table representation (`structured`)
 * and a standard top-to-bottom row-joined text representation (`plain`) so callers
 * can fall back seamlessly if a PDF uses a non-standard header layout.
 */
export function buildPdfExtractionVariants(items: TextItemLike[]): {
  structured: string;
  plain: string;
} {
  const rows = groupItemsIntoRows(items);
  if (rows.length === 0) return { structured: '', plain: '' };

  const plain = rows
    .map((row) => row.items.map((i) => i.text).join('  ').trim())
    .filter(Boolean)
    .join('\n');

  let headerIdx = -1;
  let cols: PdfColHeader[] | null = null;
  for (let i = 0; i < rows.length; i++) {
    const detected = detectUmakColumnHeaders(rows[i].items);
    if (detected) {
      headerIdx = i;
      cols = detected;
      break;
    }
  }

  if (headerIdx < 0 || !cols) {
    return { structured: plain, plain };
  }

  const cutoffs = computeColumnCutoffs(cols);
  const numCols = cols.length;
  const colIndexOf = (key: PdfColHeader['key']) => cols!.findIndex((c) => c.key === key);
  const cfnIdx = colIndexOf('cfn');
  const codeIdx = colIndexOf('code');
  const unitsIdx = colIndexOf('units');

  const outLines: string[] = [];

  // Emit metadata rows above the table header (skipping duplicate "Encoded Course(s)" heading)
  for (let i = 0; i < headerIdx; i++) {
    const text = rows[i].items.map((it) => it.text).join('  ').trim();
    if (!text || /^ENCODED\s+COURSE\(?S?\)?$/i.test(text)) continue;
    outLines.push(text);
  }
  outLines.push('Encoded Course(s)');

  // Track logical course rows (merging wrapped Descriptive Title / Time / Room lines)
  const logicalRows: string[][] = [];
  let footerLine = '';
  let lastRowY = rows[headerIdx].y;

  for (let i = headerIdx + 1; i < rows.length; i++) {
    const currentRow = rows[i];
    const joinedRow = currentRow.items.map((it) => it.text).join(' ').trim();
    if (!joinedRow) continue;
    if (PDF_TABLE_END_RE.test(joinedRow)) {
      footerLine = joinedRow;
      break;
    }

    const cells = Array.from({ length: numCols }, () => '');
    for (const item of currentRow.items) {
      const colIdx = assignColumnIndex(item.x, cutoffs);
      cells[colIdx] = cells[colIdx] ? `${cells[colIdx]} ${item.text}` : item.text;
    }

    const cfnVal = cfnIdx >= 0 ? cells[cfnIdx].trim().toUpperCase() : '';
    const codeVal = codeIdx >= 0 ? cells[codeIdx].trim().toUpperCase() : '';
    const unitsVal = unitsIdx >= 0 ? cells[unitsIdx].trim() : '';

    const hasCfnAnchor = cfnIdx >= 0 && CFN_START_RE.test(cfnVal);
    const hasCodeUnitsAnchor =
      codeIdx >= 0 &&
      COURSE_CODE_CELL_RE.test(codeVal) &&
      unitsVal !== '' &&
      /\d/.test(unitsVal);
    const hasFallbackAnchor =
      cfnIdx < 0 &&
      COURSE_CODE_CELL_RE.test(cells[0].trim()) &&
      unitsIdx >= 0 &&
      /\d/.test(unitsVal);

    const isNewCourseRow = hasCfnAnchor || hasCodeUnitsAnchor || hasFallbackAnchor;

    // Handle vertically-centered cells where line 1 of Title wraps slightly ABOVE its CFN/Code line
    const yGapFromPrev = Math.abs(lastRowY - currentRow.y);
    if (isNewCourseRow || logicalRows.length === 0) {
      logicalRows.push(cells);
    } else if (yGapFromPrev <= 28) {
      const active = logicalRows[logicalRows.length - 1];
      for (let c = 0; c < numCols; c++) {
        if (cells[c]) {
          active[c] = active[c] ? `${active[c]} ${cells[c]}` : cells[c];
        }
      }
    }
    lastRowY = currentRow.y;
  }

  // Emit logical course rows BEFORE the Total Units footer so parser reads every row
  for (const cells of logicalRows) {
    if (cells.some((c) => c.trim().length > 0)) {
      outLines.push(cells.map((c) => c.replace(/\s+/g, ' ').trim()).join(' | '));
    }
  }
  if (footerLine) {
    outLines.push(footerLine);
  }

  return { structured: outLines.join('\n'), plain };
}

export function reconstructLinesFromPdfItems(items: TextItemLike[]): string {
  return buildPdfExtractionVariants(items).structured;
}
