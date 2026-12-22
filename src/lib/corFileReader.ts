export type CorExtractionMethod = 'pdf-text' | 'pdf-ocr' | 'image-ocr' | 'plain-text';

export interface CorExtractionResult {
  text: string;
  method: CorExtractionMethod;
  pagesRead: number;
}

interface TextItemLike {
  str?: string;
  transform?: number[];
  width?: number;
}

interface PositionedItem {
  x: number;
  endX: number;
  y: number;
  text: string;
}

interface TsvWord {
  left: number;
  top: number;
  width: number;
  height: number;
  conf: number;
  text: string;
}

interface TableRect {
  x: number;
  y: number;
  w: number;
  h: number;
  vLines: number[]; // relative to rect.x
  hLines: number[]; // relative to rect.y
}

const PDF_TABLE_END_RE =
  /^(?:TOTAL\s+UNITS?\b|PLEASE\s+REGISTER\s+ME|NOTICE\s+TO\s+EVERY\s+STUDENT|STUDENT'?S?\s*SIGNATURE|ASSESSMENT\b|TUITION\s+FEE\b|PAYMENT\s+DETAILS\b)/i;

const CFN_START_RE = /^[A-Z][0-9]{6,9}$|^[A4][2Z][0-9O]{5,7}$/;

function groupItemsIntoRows(items: TextItemLike[]): Array<{ y: number; items: PositionedItem[] }> {
  const positioned: PositionedItem[] = [];
  for (const item of items) {
    const text = (item.str ?? '').trim();
    if (!text) continue;
    const tx = item.transform;
    const x = Array.isArray(tx) && typeof tx[4] === 'number' ? tx[4] : 0;
    const y = Array.isArray(tx) && typeof tx[5] === 'number' ? tx[5] : 0;
    const width = typeof item.width === 'number' && item.width > 0 ? item.width : text.length * 4;
    positioned.push({ x, endX: x + width, y, text });
  }
  if (positioned.length === 0) return [];

  positioned.sort((a, b) => (Math.abs(b.y - a.y) > 3.5 ? b.y - a.y : a.x - b.x));

  const rows: Array<{ y: number; items: PositionedItem[] }> = [];
  for (const p of positioned) {
    const existingRow = rows.find((r) => Math.abs(r.y - p.y) <= 4.2);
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

function detectUmakHeaderBoundaries(rowItems: PositionedItem[]): number[] | null {
  const lineText = rowItems.map((i) => i.text).join(' ').toUpperCase();
  const hasCfn = /\bCFN\b/.test(lineText);
  const hasCode = /\bCODE\b/.test(lineText);
  const hasUnits = /\bUNITS?\b/.test(lineText);
  const hasTime = /\bTIME\b/.test(lineText);
  const hasDays = /\bDAYS?\b/.test(lineText);
  const hasRoom = /\bROOM\b/.test(lineText);
  if (!(hasCode && hasUnits && hasTime && (hasDays || hasRoom))) return null;

  // Locate each column's starting X from individual items (handles both single words and multi-word labels like "Course Code")
  const findColX = (re: RegExp): number | null => {
    for (const item of rowItems) {
      if (re.test(item.text.trim())) return item.x;
    }
    return null;
  };

  const cfnX = hasCfn ? findColX(/^CFN$/i) : null;
  const codeX = findColX(/^(?:COURSE\s*CODE|SUBJECT\s*CODE|COURSE|SUBJECT|CODE)$/i) ?? findColX(/\bCODE\b/i);
  const titleX = findColX(/^(?:DESCRIPTIVE\s*TITLE|DESCRIPTIVE|TITLE|DESCRIPTION)$/i) ?? findColX(/\bTITLE\b/i);
  const secX = findColX(/^SEC(?:TION)?\.?$/i);
  const unitsX = findColX(/^UNITS?$/i);
  const timeX = findColX(/^TIME$/i);
  const daysX = findColX(/^DAYS?$/i);
  const roomX = findColX(/^ROOM$/i);

  const starts: number[] = [];
  if (cfnX !== null) starts.push(cfnX);
  if (codeX !== null) starts.push(codeX);
  if (titleX !== null) starts.push(titleX);
  if (secX !== null) starts.push(secX);
  if (unitsX !== null) starts.push(unitsX);
  if (timeX !== null) starts.push(timeX);
  if (daysX !== null) starts.push(daysX);
  if (roomX !== null) starts.push(roomX);

  const uniqueSorted = Array.from(new Set(starts)).sort((a, b) => a - b);
  if (uniqueSorted.length < 6) return null;
  return uniqueSorted;
}

function assignColumnIndex(x: number, colStarts: number[]): number {
  let idx = 0;
  for (let i = 0; i < colStarts.length; i++) {
    // Allow small left tolerance (e.g. slightly wider cell text or centering)
    if (x >= colStarts[i] - 8) {
      idx = i;
    } else {
      break;
    }
  }
  return idx;
}

function reconstructLinesFromPdfItems(items: TextItemLike[]): string {
  const rows = groupItemsIntoRows(items);
  if (rows.length === 0) return '';

  // Try UMak 8-column header-aware extraction
  let headerIdx = -1;
  let colStarts: number[] | null = null;
  for (let i = 0; i < rows.length; i++) {
    const bounds = detectUmakHeaderBoundaries(rows[i].items);
    if (bounds) {
      headerIdx = i;
      colStarts = bounds;
      break;
    }
  }

  if (headerIdx >= 0 && colStarts) {
    const numCols = colStarts.length;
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
    for (let i = headerIdx + 1; i < rows.length; i++) {
      const joinedRow = rows[i].items.map((it) => it.text).join(' ').trim();
      if (!joinedRow) continue;
      if (PDF_TABLE_END_RE.test(joinedRow)) {
        footerLine = joinedRow;
        break;
      }

      const cells = Array.from({ length: numCols }, () => '');
      for (const item of rows[i].items) {
        const colIdx = assignColumnIndex(item.x, colStarts);
        cells[colIdx] = cells[colIdx] ? `${cells[colIdx]} ${item.text}` : item.text;
      }

      const firstCell = cells[0].trim().toUpperCase();
      const secondCell = (cells[1] ?? '').trim().toUpperCase();
      const isNewCourseRow =
        CFN_START_RE.test(firstCell) ||
        (numCols === 7 && /^[A-Z]{2,8}\d{0,3}(?:-[A-Z0-9]{1,4})?(?:\s+\d{1,3}[A-Z]?)?$/.test(firstCell)) ||
        (firstCell !== '' && secondCell !== '' && cells[numCols >= 8 ? 4 : 3]?.trim() !== '');

      if (isNewCourseRow || logicalRows.length === 0) {
        logicalRows.push(cells);
      } else {
        const active = logicalRows[logicalRows.length - 1];
        for (let c = 0; c < numCols; c++) {
          if (cells[c]) {
            active[c] = active[c] ? `${active[c]} ${cells[c]}` : cells[c];
          }
        }
      }
    }

    // Emit logical course rows BEFORE the Total Units footer so parser sees every row
    for (const cells of logicalRows) {
      if (cells.some((c) => c.trim().length > 0)) {
        outLines.push(cells.map((c) => c.replace(/\s+/g, ' ').trim()).join(' | '));
      }
    }
    if (footerLine) {
      outLines.push(footerLine);
    }

    return outLines.join('\n');
  }

  // Fallback: standard row-by-row reconstruction
  return rows
    .map((row) => row.items.map((i) => i.text).join('  '))
    .join('\n');
}

// ============================================================================
// IMAGE PREPROCESSING & GRID-AWARE TABLE OCR (for Screenshots & Photos)
// ============================================================================

function loadFileToCanvas(file: File): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
        resolve(canvas);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to decode image'));
    };
    img.src = url;
  });
}

function cropCanvas(source: HTMLCanvasElement, x: number, y: number, w: number, h: number): HTMLCanvasElement {
  const sx = Math.max(0, Math.floor(x));
  const sy = Math.max(0, Math.floor(y));
  const sw = Math.max(1, Math.min(source.width - sx, Math.ceil(w)));
  const sh = Math.max(1, Math.min(source.height - sy, Math.ceil(h)));
  const out = document.createElement('canvas');
  out.width = sw;
  out.height = sh;
  const ctx = out.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, sw, sh);
    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, sw, sh);
  }
  return out;
}

/**
 * Strips dark mobile PDF-viewer toolbars / borders around a white document page.
 */
function cropBrightDocumentPage(source: HTMLCanvasElement): HTMLCanvasElement {
  const ctx = source.getContext('2d');
  if (!ctx) return source;
  const { width, height } = source;
  if (width < 100 || height < 100) return source;

  const data = ctx.getImageData(0, 0, width, height).data;

  const isRowBright = (rowY: number): boolean => {
    let bright = 0;
    let total = 0;
    const step = Math.max(2, Math.floor(width / 120));
    for (let x = 0; x < width; x += step) {
      const idx = (rowY * width + x) * 4;
      const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      if (lum > 195) bright++;
      total++;
    }
    return total > 0 && bright / total >= 0.45;
  };

  let top = 0;
  while (top < height - 10 && !isRowBright(top)) top++;
  let bottom = height - 1;
  while (bottom > top + 20 && !isRowBright(bottom)) bottom--;

  // Only crop vertically if we actually detected non-white borders (saves clean white scans untouched)
  if (bottom - top < height * 0.25) {
    return source;
  }

  const isColBright = (colX: number): boolean => {
    let bright = 0;
    let total = 0;
    const step = Math.max(2, Math.floor((bottom - top) / 120));
    for (let y = top; y <= bottom; y += step) {
      const idx = (y * width + colX) * 4;
      const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      if (lum > 195) bright++;
      total++;
    }
    return total > 0 && bright / total >= 0.45;
  };

  let left = 0;
  while (left < width - 10 && !isColBright(left)) left++;
  let right = width - 1;
  while (right > left + 20 && !isColBright(right)) right--;

  const pad = 4;
  const cx = Math.max(0, left - pad);
  const cy = Math.max(0, top - pad);
  const cw = Math.min(width - cx, right - left + 1 + pad * 2);
  const ch = Math.min(height - cy, bottom - top + 1 + pad * 2);

  if (cw > width * 0.96 && ch > height * 0.96) return source;
  return cropCanvas(source, cx, cy, cw, ch);
}

/**
 * Finds contiguous line positions from a 1D boolean/density mask, returning center coordinates.
 */
function clusterLineIndices(indices: number[], maxGap = 4): number[] {
  if (indices.length === 0) return [];
  const clusters: number[][] = [[indices[0]]];
  for (let i = 1; i < indices.length; i++) {
    const prev = clusters[clusters.length - 1];
    if (indices[i] - prev[prev.length - 1] <= maxGap) {
      prev.push(indices[i]);
    } else {
      clusters.push([indices[i]]);
    }
  }
  return clusters.map((c) => Math.round(c.reduce((a, b) => a + b, 0) / c.length));
}

/**
 * Detects the bordered UMak "Encoded Course(s)" table on the cropped white COR page
 * by looking for strong continuous horizontal lines spanning >= 75% of the page width
 * and >= 7 vertical column divider lines inside that vertical band.
 */
function findBorderedCourseTableRect(pageCanvas: HTMLCanvasElement): TableRect | null {
  const ctx = pageCanvas.getContext('2d');
  if (!ctx) return null;
  const { width, height } = pageCanvas;
  const data = ctx.getImageData(0, 0, width, height).data;

  // Compute dark-pixel span per row (COR table grid lines are gray/dark and span ~85-95% of page width)
  const rowCounts: number[] = new Array(height).fill(0);
  const rowMinX: number[] = new Array(height).fill(width);
  const rowMaxX: number[] = new Array(height).fill(0);

  const isBorderDark = (x: number, y: number): boolean => {
    const idx = (y * width + x) * 4;
    const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
    return lum < 218;
  };

  for (let y = 0; y < height; y++) {
    let count = 0;
    let minX = width;
    let maxX = 0;
    for (let x = 0; x < width; x++) {
      if (isBorderDark(x, y)) {
        count++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }
    rowCounts[y] = count;
    rowMinX[y] = minX;
    rowMaxX[y] = maxX;
  }

  // Only inspect the upper-middle portion (skip bottom half assessment/notice area)
  const hCandidates: number[] = [];
  for (let y = Math.floor(height * 0.16); y < Math.floor(height * 0.72); y++) {
    if (rowCounts[y] >= width * 0.72) {
      hCandidates.push(y);
    }
  }
  const hLinesAll = clusterLineIndices(hCandidates, 3);
  if (hLinesAll.length < 4) return null;

  // Group horizontal lines into vertically connected tables.
  // Use a tight threshold (~1.8% of page height) OR check if the band between lines contains
  // a table header gap like "Encoded Course(s)", so metadata & course tables stay separate.
  const groups: number[][] = [[hLinesAll[0]]];
  for (let i = 1; i < hLinesAll.length; i++) {
    const prev = groups[groups.length - 1];
    const gap = hLinesAll[i] - prev[prev.length - 1];
    // Look for a pure-white horizontal break inside the gap (> 4px with no outer vertical borders)
    let hasOuterBorder = true;
    const prevLeft = rowMinX[prev[prev.length - 1]];
    const prevRight = rowMaxX[prev[prev.length - 1]];
    if (gap > 8) {
      let borderedRows = 0;
      const sampleStart = prev[prev.length - 1] + 3;
      const sampleEnd = hLinesAll[i] - 3;
      const totalSampled = Math.max(1, sampleEnd - sampleStart + 1);
      for (let sy = sampleStart; sy <= sampleEnd; sy++) {
        if (isBorderDark(prevLeft, sy) || isBorderDark(prevLeft + 1, sy) || isBorderDark(prevRight, sy) || isBorderDark(prevRight - 1, sy)) {
          borderedRows++;
        }
      }
      hasOuterBorder = borderedRows / totalSampled >= 0.65;
    }

    if (gap <= height * 0.08 && hasOuterBorder) {
      prev.push(hLinesAll[i]);
    } else {
      groups.push([hLinesAll[i]]);
    }
  }

  // Pick the group with the most vertical column dividers (UMak course table has 9 vertical lines = 8 columns)
  let bestRect: TableRect | null = null;
  let bestScore = 0;

  for (const grp of groups) {
    if (grp.length < 3) continue;
    const topY = grp[0];
    const botY = grp[grp.length - 1];
    const bandH = botY - topY;
    if (bandH < height * 0.08) continue;

    // Estimate left/right bounds from the median of horizontal line extents
    const lefts = grp.map((y) => rowMinX[y]).sort((a, b) => a - b);
    const rights = grp.map((y) => rowMaxX[y]).sort((a, b) => a - b);
    const leftX = lefts[Math.floor(lefts.length / 2)];
    const rightX = rights[Math.floor(rights.length / 2)];
    const bandW = rightX - leftX;
    if (bandW < width * 0.7) continue;

    // Detect vertical divider lines inside [topY, botY]
    const vCandidates: number[] = [];
    for (let x = Math.max(0, leftX - 4); x <= Math.min(width - 1, rightX + 4); x++) {
      let dark = 0;
      for (let y = topY; y <= botY; y++) {
        if (isBorderDark(x, y)) dark++;
      }
      if (dark >= bandH * 0.72) {
        vCandidates.push(x);
      }
    }
    const vLinesAbs = clusterLineIndices(vCandidates, 3);
    // Score favors tables with 7-10 vertical lines (8 columns) and many rows
    if (vLinesAbs.length >= 6 && vLinesAbs.length <= 12) {
      const score = grp.length * 2 + vLinesAbs.length * 3;
      if (score > bestScore) {
        bestScore = score;
        bestRect = {
          x: Math.max(0, leftX - 2),
          y: Math.max(0, topY - 2),
          w: Math.min(width - Math.max(0, leftX - 2), bandW + 4),
          h: Math.min(height - Math.max(0, topY - 2), bandH + 4),
          vLines: vLinesAbs.map((vx) => vx - Math.max(0, leftX - 2)),
          hLines: grp.map((hy) => hy - Math.max(0, topY - 2)),
        };
      }
    }
  }

  return bestRect;
}

/**
 * Upscales a canvas and applies smooth grayscale luminance contrast stretching so tiny
 * COR table fonts become razor-sharp for Tesseract without breaking thin digit strokes.
 */
function preprocessForOcr(
  source: HTMLCanvasElement,
  targetWidth: number,
  options: { removeLines?: boolean; whiteThreshold?: number } = {}
): { canvas: HTMLCanvasElement; scale: number } {
  const maxWidth = 3400;
  const clampedTarget = Math.min(maxWidth, Math.max(source.width, targetWidth));
  const scale = clampedTarget / source.width;
  const w = Math.round(source.width * scale);
  const h = Math.round(source.height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { canvas: source, scale: 1 };

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(source, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  // Optionally detect & erase continuous light/dark horizontal & vertical grid lines FIRST
  // so table borders never touch or distort text characters like 'I', '1', 'B', 'H', '0'
  if (options.removeLines) {
    const isDarkForLine = (x: number, y: number): boolean => {
      const idx = (y * w + x) * 4;
      return 0.299 * d[idx] + 0.587 * d[idx + 1] + 0.114 * d[idx + 2] < 215;
    };

    const eraseRows: number[] = [];
    for (let y = 0; y < h; y++) {
      let dark = 0;
      for (let x = 0; x < w; x += 2) {
        if (isDarkForLine(x, y)) dark++;
      }
      if (dark >= (w / 2) * 0.72) eraseRows.push(y);
    }

    const eraseCols: number[] = [];
    for (let x = 0; x < w; x++) {
      let dark = 0;
      for (let y = 0; y < h; y += 2) {
        if (isDarkForLine(x, y)) dark++;
      }
      if (dark >= (h / 2) * 0.68) eraseCols.push(x);
    }

    for (const y of eraseRows) {
      for (let dy = -1; dy <= 1; dy++) {
        const ry = y + dy;
        if (ry < 0 || ry >= h) continue;
        for (let x = 0; x < w; x++) {
          const idx = (ry * w + x) * 4;
          d[idx] = 255;
          d[idx + 1] = 255;
          d[idx + 2] = 255;
        }
      }
    }

    for (const x of eraseCols) {
      for (let dx = -1; dx <= 1; dx++) {
        const rx = x + dx;
        if (rx < 0 || rx >= w) continue;
        for (let y = 0; y < h; y++) {
          const idx = (y * w + rx) * 4;
          d[idx] = 255;
          d[idx + 1] = 255;
          d[idx + 2] = 255;
        }
      }
    }
  }

  // Smooth grayscale contrast stretch: maps pale paper (>= whiteCutoff) to 255 and dark ink (<= blackCutoff) to 0
  const whiteCutoff = options.whiteThreshold ?? 228;
  const blackCutoff = 85;
  const span = Math.max(1, whiteCutoff - blackCutoff);

  for (let i = 0; i < d.length; i += 4) {
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    let norm = (lum - blackCutoff) / span;
    if (norm < 0) norm = 0;
    else if (norm > 1) norm = 1;
    // Slight gamma to darken thin anti-aliased strokes without losing gray smoothing
    const out = Math.round(Math.pow(norm, 1.35) * 255);
    d[i] = out;
    d[i + 1] = out;
    d[i + 2] = out;
    d[i + 3] = 255;
  }

  ctx.putImageData(imgData, 0, 0);
  return { canvas, scale };
}

function parseTsvWords(tsv: string | null | undefined): TsvWord[] {
  if (!tsv) return [];
  const words: TsvWord[] = [];
  const lines = tsv.split(/\r?\n/);
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split('\t');
    if (cols.length < 12) continue;
    const level = cols[0];
    if (level !== '5') continue;
    const text = (cols[11] ?? '').trim();
    if (!text) continue;
    words.push({
      left: Number(cols[6]) || 0,
      top: Number(cols[7]) || 0,
      width: Number(cols[8]) || 0,
      height: Number(cols[9]) || 0,
      conf: Number(cols[10]) || 0,
      text,
    });
  }
  return words;
}

function reconstructTableFromTsv(words: TsvWord[], tableRect: TableRect, scale: number): string[] {
  if (words.length === 0) return [];
  const scaledV = tableRect.vLines.map((v) => v * scale).sort((a, b) => a - b);
  const scaledH = tableRect.hLines.map((h) => h * scale).sort((a, b) => a - b);

  // Need at least 2 horizontal bands and 6 column dividers to build structured rows
  if (scaledH.length < 2 || scaledV.length < 6) return [];

  // Build column intervals from vertical dividers (e.g. 9 vertical lines -> 8 column intervals)
  const colEdges: number[] = [...scaledV];
  const numCols = colEdges.length - 1;

  const findCol = (cx: number): number => {
    for (let i = 0; i < numCols; i++) {
      if (cx >= colEdges[i] && cx < colEdges[i + 1]) return i;
    }
    return cx < colEdges[0] ? 0 : numCols - 1;
  };

  // Group words into horizontal row bands between consecutive hLines
  const rowBands: Array<{ minY: number; maxY: number }> = [];
  for (let i = 0; i < scaledH.length - 1; i++) {
    if (scaledH[i + 1] - scaledH[i] >= 10) {
      rowBands.push({ minY: scaledH[i], maxY: scaledH[i + 1] });
    }
  }

  // Fallback if horizontal inner row dividers are faint: cluster words by Y/CFN anchors
  if (rowBands.length < 2) {
    const out: string[] = [];
    const sorted = [...words].sort((a, b) => a.top - b.top || a.left - b.left);
    const lines: TsvWord[][] = [];
    for (const w of sorted) {
      const cy = w.top + w.height / 2;
      const existing = lines.find((ln) => {
        const ly = ln[0].top + ln[0].height / 2;
        return Math.abs(cy - ly) <= Math.max(8, ln[0].height * 0.7);
      });
      if (existing) existing.push(w);
      else lines.push([w]);
    }
    for (const ln of lines) {
      const cells = Array.from({ length: numCols }, () => '');
      for (const w of ln.sort((a, b) => a.left - b.left)) {
        const colIdx = findCol(w.left + w.width / 2);
        cells[colIdx] = cells[colIdx] ? `${cells[colIdx]} ${w.text}` : w.text;
      }
      out.push(cells.join(' | '));
    }
    return out;
  }

  const outputRows: string[] = [];
  for (const band of rowBands) {
    const bandWords = words.filter((w) => {
      const cy = w.top + w.height / 2;
      return cy >= band.minY && cy < band.maxY;
    });
    if (bandWords.length === 0) continue;

    // Group words within each cell top-to-bottom, left-to-right
    const cellWords: TsvWord[][] = Array.from({ length: numCols }, () => []);
    for (const w of bandWords) {
      const colIdx = findCol(w.left + w.width / 2);
      cellWords[colIdx].push(w);
    }

    const cells = cellWords.map((cw) =>
      cw
        .sort((a, b) => {
          const dy = a.top - b.top;
          if (Math.abs(dy) > Math.max(6, (a.height + b.height) * 0.35)) return dy;
          return a.left - b.left;
        })
        .map((w) => w.text)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()
    );

    const joined = cells.join(' ').trim();
    if (!joined) continue;
    if (PDF_TABLE_END_RE.test(joined)) {
      outputRows.push(joined);
      break;
    }
    // Skip the column header row itself
    if (/\bCFN\b/i.test(cells[0] ?? '') && /\bCODE\b/i.test(cells[1] ?? '')) {
      continue;
    }
    outputRows.push(cells.join(' | '));
  }

  return outputRows;
}

async function runOcrOnCanvas(
  rawCanvas: HTMLCanvasElement,
  onProgress?: (pct: number, label: string) => void,
  labelPrefix = 'Scanning COR...'
): Promise<string> {
  const { createWorker, PSM } = await import('tesseract.js');
  const pageCanvas = cropBrightDocumentPage(rawCanvas);
  const tableRect = findBorderedCourseTableRect(pageCanvas);

  let currentPhaseStart = 0;
  let currentPhaseSpan = 100;
  let currentLabel = labelPrefix;

  const worker = await createWorker('eng', 1, {
    logger: (msg) => {
      if (msg.status === 'recognizing text' && typeof msg.progress === 'number') {
        const pct = Math.min(99, Math.round(currentPhaseStart + msg.progress * currentPhaseSpan));
        onProgress?.(pct, `${currentLabel} ${pct}%`);
      }
    },
  });

  try {
    if (tableRect && tableRect.vLines.length >= 6) {
      // Phase 1: Metadata strip above the table (0 -> 30%)
      currentPhaseStart = 0;
      currentPhaseSpan = 30;
      currentLabel = 'Reading header details';
      const headerHeight = Math.max(120, tableRect.y);
      const headerCrop = cropCanvas(pageCanvas, 0, 0, pageCanvas.width, headerHeight);
      const headerPrep = preprocessForOcr(headerCrop, 2200, { removeLines: true });
      await worker.setParameters({ tessedit_pageseg_mode: PSM.AUTO });
      const headerRes = await worker.recognize(headerPrep.canvas, {}, { text: true });
      const headerText = headerRes.data.text || '';

      // Phase 2: High-res grid-cleaned table crop (30 -> 98%)
      currentPhaseStart = 30;
      currentPhaseSpan = 68;
      currentLabel = 'Reading course table';
      const tableCrop = cropCanvas(pageCanvas, tableRect.x, tableRect.y, tableRect.w, tableRect.h);
      const tablePrep = preprocessForOcr(tableCrop, 3000, { removeLines: true, whiteThreshold: 230 });
      await worker.setParameters({
        tessedit_pageseg_mode: PSM.SINGLE_BLOCK,
        preserve_interword_spaces: '1',
      });
      const tableRes = await worker.recognize(tablePrep.canvas, {}, { text: true, tsv: true });
      const words = parseTsvWords(tableRes.data.tsv);
      const structuredRows = reconstructTableFromTsv(words, tableRect, tablePrep.scale);

      if (structuredRows.length >= 2) {
        onProgress?.(100, 'COR scan complete!');
        return [
          headerText.trim(),
          'Encoded Course(s)',
          ...structuredRows,
        ]
          .filter(Boolean)
          .join('\n');
      }

      // If grid-line TSV grouping yielded too few rows, append raw high-res table text
      const fallbackTableText = tableRes.data.text || '';
      onProgress?.(100, 'COR scan complete!');
      return [headerText.trim(), 'Encoded Course(s)', fallbackTableText.trim()]
        .filter(Boolean)
        .join('\n');
    }

    // Fallback path: no crisp grid detected (tilted photo, partial crop, or non-bordered COR)
    currentPhaseStart = 5;
    currentPhaseSpan = 93;
    currentLabel = labelPrefix;
    const fullPrep = preprocessForOcr(pageCanvas, 2600, { removeLines: false });
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });
    const fullRes = await worker.recognize(fullPrep.canvas, {}, { text: true });
    onProgress?.(100, 'COR scan complete!');
    return fullRes.data.text || '';
  } finally {
    await worker.terminate();
  }
}

export async function extractTextFromCorFile(
  file: File,
  onProgress?: (pct: number, label: string) => void
): Promise<CorExtractionResult> {
  const nameLower = file.name.toLowerCase();
  const isTxt = file.type.startsWith('text/') || nameLower.endsWith('.txt') || nameLower.endsWith('.csv');
  if (isTxt) {
    onProgress?.(100, 'Reading text file...');
    const text = await file.text();
    return { text, method: 'plain-text', pagesRead: 1 };
  }

  const isPdf = file.type === 'application/pdf' || nameLower.endsWith('.pdf');
  if (isPdf) {
    onProgress?.(15, 'Opening PDF COR...');
    const pdfjsLib = await import('pdfjs-dist');
    const workerModule = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerModule.default;

    const bytes = new Uint8Array(await file.arrayBuffer());
    const doc = await pdfjsLib.getDocument({ data: bytes }).promise;
    const maxPages = Math.min(doc.numPages, 4);

    const textParts: string[] = [];
    for (let p = 1; p <= maxPages; p++) {
      onProgress?.(Math.round(20 + (p / maxPages) * 45), `Reading PDF page ${p} of ${maxPages}...`);
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      const pageText = reconstructLinesFromPdfItems(content.items as TextItemLike[]);
      if (pageText.trim()) textParts.push(pageText);
    }

    const combinedText = textParts.join('\n').trim();
    if (combinedText.length >= 60) {
      onProgress?.(100, 'COR text extracted!');
      return { text: combinedText, method: 'pdf-text', pagesRead: maxPages };
    }

    // Scanned PDF fallback: render up to 2 pages at high DPI and run grid-aware OCR
    const ocrParts: string[] = [];
    const ocrPages = Math.min(doc.numPages, 2);
    for (let p = 1; p <= ocrPages; p++) {
      const page = await doc.getPage(p);
      const viewport = page.getViewport({ scale: 2.5 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext: ctx, viewport }).promise;
      const text = await runOcrOnCanvas(
        canvas,
        (pct) =>
          onProgress?.(
            Math.round(45 + ((p - 1 + pct / 100) / ocrPages) * 55),
            `Scanning PDF page ${p} (${pct}%)...`
          ),
        `Scanning PDF page ${p}`
      );
      if (text.trim()) ocrParts.push(text);
    }

    return { text: ocrParts.join('\n').trim(), method: 'pdf-ocr', pagesRead: ocrPages };
  }

  // Image COR photo / screenshot OCR with auto-cropping, upscaling, and table-grid extraction
  onProgress?.(8, 'Preparing COR image...');
  const canvas = await loadFileToCanvas(file);
  const text = await runOcrOnCanvas(canvas, onProgress, 'Scanning COR image');
  return { text, method: 'image-ocr', pagesRead: 1 };
}
