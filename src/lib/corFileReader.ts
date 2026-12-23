import { countValidCorTimeSlots, hasCleanCorDays, parseCorText } from './academics';

export type CorExtractionMethod = 'image-ocr' | 'plain-text';

export interface CorExtractionResult {
  text: string;
  method: CorExtractionMethod;
  pagesRead: number;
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
  lineThreshold: number;
}

const IMAGE_EXT_RE = /\.(png|jpe?g|webp|gif|bmp|heic|heif)$/i;
const PDF_TABLE_END_RE =
  /^(?:TOTAL\s+UNITS?\b|PLEASE\s+REGISTER\s+ME|NOTICE\s+TO\s+EVERY\s+STUDENT|STUDENT'?S?\s*SIGNATURE|ASSESSMENT\b|TUITION\s+FEE\b|PAYMENT\s+DETAILS\b)/i;

/**
 * Checks whether a File is a supported COR image (explicitly rejecting PDFs and non-images).
 */
export function isSupportedCorImageFile(file: File): boolean {
  const nameLower = file.name.toLowerCase();
  if (file.type === 'application/pdf' || nameLower.endsWith('.pdf')) {
    return false;
  }
  if (file.type.startsWith('image/')) {
    return true;
  }
  return IMAGE_EXT_RE.test(nameLower);
}

/**
 * Checks whether a File looks like a PDF (by MIME type, extension, or `%PDF-` magic header)
 * so we can give the user a clear screenshot-instead error message.
 */
export async function isPdfFile(file: File): Promise<boolean> {
  if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
    return true;
  }
  try {
    const header = new Uint8Array(await file.slice(0, 8).arrayBuffer());
    return (
      header.length >= 5 &&
      header[0] === 0x25 &&
      header[1] === 0x50 &&
      header[2] === 0x44 &&
      header[3] === 0x46 &&
      header[4] === 0x2d
    );
  } catch {
    return false;
  }
}

// ============================================================================
// IMAGE PREPROCESSING & ADAPTIVE GRID-AWARE TABLE OCR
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
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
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

function cropCanvas(
  source: HTMLCanvasElement,
  x: number,
  y: number,
  w: number,
  h: number
): HTMLCanvasElement {
  const sx = Math.max(0, Math.floor(x));
  const sy = Math.max(0, Math.floor(y));
  const sw = Math.max(1, Math.min(source.width - sx, Math.ceil(w)));
  const sh = Math.max(1, Math.min(source.height - sy, Math.ceil(h)));
  const out = document.createElement('canvas');
  out.width = sw;
  out.height = sh;
  const ctx = out.getContext('2d', { willReadFrequently: true });
  if (ctx) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, sw, sh);
    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, sw, sh);
  }
  return out;
}

/**
 * Estimates the white paper background luminance (75th–85th percentile of sampled pixels)
 * so grid-line detection adapts smoothly to crisp screenshots (255) AND dimmer photos (210–240).
 */
function estimatePaperLuminance(data: Uint8ClampedArray, width: number, height: number): number {
  const samples: number[] = [];
  const stepX = Math.max(4, Math.floor(width / 80));
  const stepY = Math.max(4, Math.floor(height / 80));
  for (let y = 0; y < height; y += stepY) {
    for (let x = 0; x < width; x += stepX) {
      const idx = (y * width + x) * 4;
      const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      samples.push(lum);
    }
  }
  if (samples.length === 0) return 255;
  samples.sort((a, b) => a - b);
  return samples[Math.min(samples.length - 1, Math.floor(samples.length * 0.85))];
}

/**
 * Strips dark mobile viewer toolbars / status bars / borders around a white document page.
 */
function cropBrightDocumentPage(source: HTMLCanvasElement): HTMLCanvasElement {
  const ctx = source.getContext('2d', { willReadFrequently: true });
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
      if (lum > 190) bright++;
      total++;
    }
    return total > 0 && bright / total >= 0.45;
  };

  let top = 0;
  while (top < height - 10 && !isRowBright(top)) top++;
  let bottom = height - 1;
  while (bottom > top + 20 && !isRowBright(bottom)) bottom--;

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
      if (lum > 190) bright++;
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
 * Detects the bordered UMak "Encoded Course(s)" table on the cropped COR page using an
 * adaptive threshold derived from paper luminance so faint light-gray PDF-screenshot
 * grid lines (lum ~222–238) AND darker scanned borders are both detected reliably.
 */
function findBorderedCourseTableRect(pageCanvas: HTMLCanvasElement): TableRect | null {
  const ctx = pageCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  const { width, height } = pageCanvas;
  const data = ctx.getImageData(0, 0, width, height).data;

  const paperLum = estimatePaperLuminance(data, width, height);
  // On crisp white (255) screenshots -> 240; on dimmer paper (225) -> 210
  const lineThreshold = Math.min(242, Math.max(195, Math.round(paperLum - 15)));

  const isBorderDark = (x: number, y: number): boolean => {
    const idx = (y * width + x) * 4;
    const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
    return lum < lineThreshold;
  };

  const rowCounts: number[] = new Array(height).fill(0);
  const rowMinX: number[] = new Array(height).fill(width);
  const rowMaxX: number[] = new Array(height).fill(0);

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

  // Search from top 5% to bottom 88% so cropped table-only screenshots ALSO work!
  const yStart = Math.floor(height * 0.05);
  const yEnd = Math.floor(height * 0.88);
  const hCandidates: number[] = [];
  for (let y = yStart; y < yEnd; y++) {
    if (rowCounts[y] >= width * 0.52) {
      hCandidates.push(y);
    }
  }
  const hLinesAll = clusterLineIndices(hCandidates, 3);
  if (hLinesAll.length < 3) return null;

  // Group horizontal lines into vertically connected tables using outer vertical border continuity
  const groups: number[][] = [[hLinesAll[0]]];
  for (let i = 1; i < hLinesAll.length; i++) {
    const prev = groups[groups.length - 1];
    const gap = hLinesAll[i] - prev[prev.length - 1];
    let hasOuterBorder = true;
    const prevLeft = rowMinX[prev[prev.length - 1]];
    const prevRight = rowMaxX[prev[prev.length - 1]];
    if (gap > 8) {
      let borderedRows = 0;
      const sampleStart = prev[prev.length - 1] + 3;
      const sampleEnd = hLinesAll[i] - 3;
      const totalSampled = Math.max(1, sampleEnd - sampleStart + 1);
      for (let sy = sampleStart; sy <= sampleEnd; sy++) {
        let hitLeft = false;
        let hitRight = false;
        for (let dx = -2; dx <= 2; dx++) {
          const lx = prevLeft + dx;
          const rx = prevRight + dx;
          if (lx >= 0 && lx < width && isBorderDark(lx, sy)) hitLeft = true;
          if (rx >= 0 && rx < width && isBorderDark(rx, sy)) hitRight = true;
        }
        if (hitLeft || hitRight) borderedRows++;
      }
      hasOuterBorder = borderedRows / totalSampled >= 0.65;
    }

    if (gap <= height * 0.14 && hasOuterBorder) {
      prev.push(hLinesAll[i]);
    } else {
      groups.push([hLinesAll[i]]);
    }
  }

  let bestRect: TableRect | null = null;
  let bestScore = 0;

  for (const grp of groups) {
    if (grp.length < 3) continue;
    const topY = grp[0];
    const botY = grp[grp.length - 1];
    const bandH = botY - topY;
    if (bandH < height * 0.08) continue;

    // Trim any stray outer border hits from logos/side margins using median extent
    const lefts = grp.map((y) => rowMinX[y]).sort((a, b) => a - b);
    const rights = grp.map((y) => rowMaxX[y]).sort((a, b) => a - b);
    const leftX = lefts[Math.floor(lefts.length / 2)];
    const rightX = rights[Math.floor(rights.length / 2)];
    const bandW = rightX - leftX;
    if (bandW < width * 0.58) continue;

    const vCandidates: number[] = [];
    for (let x = Math.max(0, leftX - 4); x <= Math.min(width - 1, rightX + 4); x++) {
      let dark = 0;
      for (let y = topY; y <= botY; y++) {
        if (isBorderDark(x, y)) dark++;
      }
      if (dark >= bandH * 0.62) {
        vCandidates.push(x);
      }
    }
    const vLinesAbs = clusterLineIndices(vCandidates, 3);
    // UMak course table has 9 vertical lines (8 columns); allow 6–12 for slight variations
    if (vLinesAbs.length >= 6 && vLinesAbs.length <= 12) {
      const score = grp.length * 2 + vLinesAbs.length * 4;
      if (score > bestScore) {
        bestScore = score;
        const pad = 2;
        const rx = Math.max(0, leftX - pad);
        const ry = Math.max(0, topY - pad);
        bestRect = {
          x: rx,
          y: ry,
          w: Math.min(width - rx, bandW + pad * 2),
          h: Math.min(height - ry, bandH + pad * 2),
          vLines: vLinesAbs.map((vx) => vx - rx),
          hLines: grp.map((hy) => hy - ry),
          lineThreshold,
        };
      }
    }
  }

  return bestRect;
}

/**
 * Upscales a canvas, optionally erases continuous table grid lines (so borders never touch
 * thin glyphs like 'I', '1', '3', '0', 'H'), and applies smooth luminance contrast stretching.
 */
function preprocessForOcr(
  source: HTMLCanvasElement,
  targetWidth: number,
  options: {
    removeLines?: boolean;
    whiteThreshold?: number;
    lineThreshold?: number;
    knownVLines?: number[];
    knownHLines?: number[];
    quietPadPx?: number;
  } = {}
): { canvas: HTMLCanvasElement; scale: number; padPx: number } {
  const maxWidth = 3600;
  const clampedTarget = Math.min(maxWidth, Math.max(source.width, targetWidth));
  const scale = clampedTarget / source.width;
  const sw = Math.round(source.width * scale);
  const sh = Math.round(source.height * scale);
  const padPx = Math.max(0, Math.round(options.quietPadPx ?? 0));
  const w = sw + padPx * 2;
  const h = sh + padPx * 2;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { canvas: source, scale: 1, padPx: 0 };

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(source, padPx, padPx, sw, sh);

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  const paintWhiteRow = (y: number, radius: number, preserveDarkInk: boolean) => {
    for (let dy = -radius; dy <= radius; dy++) {
      const ry = Math.round(y) + dy;
      if (ry < padPx || ry >= h - padPx) continue;
      for (let x = padPx; x < w - padPx; x++) {
        const idx = (ry * w + x) * 4;
        if (preserveDarkInk && Math.abs(dy) > 0) {
          const lum = 0.299 * d[idx] + 0.587 * d[idx + 1] + 0.114 * d[idx + 2];
          if (lum < 85) continue;
        }
        d[idx] = 255;
        d[idx + 1] = 255;
        d[idx + 2] = 255;
      }
    }
  };

  const paintWhiteCol = (x: number, radius: number, preserveDarkInk: boolean) => {
    for (let dx = -radius; dx <= radius; dx++) {
      const rx = Math.round(x) + dx;
      if (rx < padPx || rx >= w - padPx) continue;
      for (let y = padPx; y < h - padPx; y++) {
        const idx = (y * w + rx) * 4;
        if (preserveDarkInk && Math.abs(dx) > 0) {
          const lum = 0.299 * d[idx] + 0.587 * d[idx + 1] + 0.114 * d[idx + 2];
          if (lum < 85) continue;
        }
        d[idx] = 255;
        d[idx + 1] = 255;
        d[idx + 2] = 255;
      }
    }
  };

  if (options.removeLines) {
    // Erase exact table grid lines without slicing into dark character ascenders/descenders
    if (options.knownHLines && options.knownVLines) {
      const padR = Math.max(1, Math.round(scale * 0.85));
      for (const hy of options.knownHLines) {
        paintWhiteRow(hy * scale + padPx, padR, true);
      }
      for (const vx of options.knownVLines) {
        paintWhiteCol(vx * scale + padPx, padR, true);
      }
    } else {
      const lineThr = options.lineThreshold ?? 238;
      const isDarkForLine = (x: number, y: number): boolean => {
        const idx = (y * w + x) * 4;
        return 0.299 * d[idx] + 0.587 * d[idx + 1] + 0.114 * d[idx + 2] < lineThr;
      };

      const eraseRows: number[] = [];
      for (let y = padPx; y < h - padPx; y++) {
        let dark = 0;
        for (let x = padPx; x < w - padPx; x += 2) {
          if (isDarkForLine(x, y)) dark++;
        }
        if (dark >= (sw / 2) * 0.65) eraseRows.push(y);
      }

      const eraseCols: number[] = [];
      for (let x = padPx; x < w - padPx; x++) {
        let dark = 0;
        for (let y = padPx; y < h - padPx; y += 2) {
          if (isDarkForLine(x, y)) dark++;
        }
        if (dark >= (sh / 2) * 0.62) eraseCols.push(x);
      }

      for (const y of eraseRows) paintWhiteRow(y, 1, true);
      for (const x of eraseCols) paintWhiteCol(x, 1, true);
    }
  }

  // Smooth grayscale contrast stretch preserving crisp thin strokes (':', '1', '.') even on compressed JPEGs
  const paperLum = estimatePaperLuminance(d, w, h);
  const whiteCutoff = options.whiteThreshold ?? Math.min(242, Math.max(198, Math.round(paperLum - 12)));
  const blackCutoff = 65;
  const span = Math.max(1, whiteCutoff - blackCutoff);

  for (let i = 0; i < d.length; i += 4) {
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    let norm = (lum - blackCutoff) / span;
    if (norm < 0) norm = 0;
    else if (norm > 1) norm = 1;
    const out = Math.round(Math.pow(norm, 1.18) * 255);
    d[i] = out;
    d[i + 1] = out;
    d[i + 2] = out;
    d[i + 3] = 255;
  }

  ctx.putImageData(imgData, 0, 0);
  return { canvas, scale, padPx };
}

function parseTsvWords(tsv: string | null | undefined, padOffsetPx = 0): TsvWord[] {
  if (!tsv) return [];
  const words: TsvWord[] = [];
  const lines = tsv.split(/\r?\n/);
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split('\t');
    if (cols.length < 12) continue;
    if (cols[0] !== '5') continue;
    const text = (cols[11] ?? '').trim();
    if (!text) continue;
    words.push({
      left: Math.max(0, (Number(cols[6]) || 0) - padOffsetPx),
      top: Math.max(0, (Number(cols[7]) || 0) - padOffsetPx),
      width: Number(cols[8]) || 0,
      height: Number(cols[9]) || 0,
      conf: Number(cols[10]) || 0,
      text,
    });
  }
  return words;
}

interface ReconstructedTable {
  rows: string[];
  headerCells: string[];
  rowBands: Array<{ minY: number; maxY: number }>;
  dataBandIndices: number[];
}

function reconstructTableFromTsv(
  words: TsvWord[],
  tableRect: TableRect,
  scale: number
): ReconstructedTable {
  const empty: ReconstructedTable = { rows: [], headerCells: [], rowBands: [], dataBandIndices: [] };
  if (words.length === 0) return empty;
  const scaledV = tableRect.vLines.map((v) => v * scale).sort((a, b) => a - b);
  const scaledH = tableRect.hLines.map((h) => h * scale).sort((a, b) => a - b);

  if (scaledH.length < 2 || scaledV.length < 6) return empty;

  const numCols = scaledV.length - 1;
  const findCol = (cx: number): number => {
    for (let i = 0; i < numCols; i++) {
      if (cx >= scaledV[i] && cx < scaledV[i + 1]) return i;
    }
    return cx < scaledV[0] ? 0 : numCols - 1;
  };

  const rowBands: Array<{ minY: number; maxY: number; hIdx: number }> = [];
  for (let i = 0; i < scaledH.length - 1; i++) {
    if (scaledH[i + 1] - scaledH[i] >= 10) {
      rowBands.push({ minY: scaledH[i], maxY: scaledH[i + 1], hIdx: i });
    }
  }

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
    return { rows: out, headerCells: [], rowBands, dataBandIndices: [] };
  }

  // Track header column labels and corresponding horizontal band indices so we can
  // re-read the narrow Time & Units cells cleanly at high resolution.
  const outputRows: string[] = [];
  const dataBandIndices: number[] = [];
  let headerCells: string[] = [];

  for (let bIdx = 0; bIdx < rowBands.length; bIdx++) {
    const band = rowBands[bIdx];
    const bandWords = words.filter((w) => {
      const cy = w.top + w.height / 2;
      return cy >= band.minY && cy < band.maxY;
    });
    if (bandWords.length === 0) continue;

    const cellWords: TsvWord[][] = Array.from({ length: numCols }, () => []);
    for (const w of bandWords) {
      const colIdx = findCol(w.left + w.width / 2);
      cellWords[colIdx].push(w);
    }

    const cells = cellWords.map((cw) => {
      if (cw.length === 0) return '';
      const byCenter = [...cw].sort((a, b) => a.top + a.height / 2 - (b.top + b.height / 2));
      const lines: Array<{ cy: number; h: number; words: TsvWord[] }> = [];
      for (const wd of byCenter) {
        const cy = wd.top + wd.height / 2;
        const match = lines.find(
          (ln) => Math.abs(cy - ln.cy) <= Math.max(8, Math.min(ln.h, wd.height) * 0.65)
        );
        if (match) {
          match.words.push(wd);
          match.cy = match.words.reduce((s, x) => s + x.top + x.height / 2, 0) / match.words.length;
          match.h = Math.max(match.h, wd.height);
        } else {
          lines.push({ cy, h: wd.height, words: [wd] });
        }
      }
      return lines
        .sort((a, b) => a.cy - b.cy)
        .map((ln) =>
          ln.words
            .sort((a, b) => a.left - b.left)
            .map((w) => w.text)
            .join(' ')
        )
        .join(' ')
        .replace(/\|(?=[I1l]-)/g, 'I')
        .replace(/\|/g, 'I')
        .replace(/\s+/g, ' ')
        .trim();
    });

    const joined = cells.join(' ').trim();
    if (!joined) continue;
    if (PDF_TABLE_END_RE.test(joined)) {
      break;
    }
    if (
      outputRows.length === 0 &&
      (/\b(?:CFN|OFN|CFM)\b/i.test(joined) ||
        /\bDESCRIPTIVE\s+TITLE\b/i.test(joined) ||
        (/\bCODE\b/i.test(joined) && /\bUNITS?\b/i.test(joined) && /\bTIME\b/i.test(joined)))
    ) {
      headerCells = cells;
      continue;
    }
    outputRows.push(cells.join(' | '));
    dataBandIndices.push(band.hIdx);
  }

  return { rows: outputRows, headerCells, rowBands, dataBandIndices };
}

function scoreParsedCorQuality(text: string): number {
  if (!text.trim()) return 0;
  const parsed = parseCorText(text);
  if (parsed.courses.length === 0) return 0;
  let score = 0;
  for (const c of parsed.courses) {
    const hasSchedule = c.slots.some(
      (s) => s.days.length > 0 && s.startMinutes !== null && s.endMinutes !== null
    );
    // Reward real scheduled courses heavily; lightly penalize unscheduled rows (guards against metadata noise like "MALE")
    score += hasSchedule ? 100 : 15;
    if (c.section) score += 10;
    if (c.title && c.title !== c.code) score += 6 + Math.min(10, c.title.length * 0.15);
    if (c.units > 0) score += 6;
    for (const s of c.slots) {
      if (s.days.length > 0) score += 10;
      if (s.startMinutes !== null && s.endMinutes !== null) score += 14;
      if (s.room && s.room !== 'TBA') score += 8 + Math.min(6, s.room.length * 0.25);
    }
  }
  return score;
}

async function runOcrOnCanvas(
  rawCanvas: HTMLCanvasElement,
  onProgress?: (pct: number, label: string) => void,
  labelPrefix = 'Scanning COR image'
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
      // Phase 1: Metadata strip above the table (0 -> 25%)
      currentPhaseStart = 0;
      currentPhaseSpan = 25;
      currentLabel = 'Reading header details';
      let headerText = '';
      if (tableRect.y >= 80) {
        const headerCrop = cropCanvas(pageCanvas, 0, 0, pageCanvas.width, tableRect.y);
        const headerPrep = preprocessForOcr(headerCrop, 2400, {
          removeLines: true,
          lineThreshold: tableRect.lineThreshold,
        });
        await worker.setParameters({ tessedit_pageseg_mode: PSM.AUTO });
        const headerRes = await worker.recognize(headerPrep.canvas, {}, { text: true });
        // Strip any "Encoded Course(s)" heading inside the metadata crop so the parser never starts early on metadata rows
        headerText = (headerRes.data.text || '')
          .split(/\r?\n/)
          .filter((ln) => !/\bENCODED\s+COURSE\(?S?\)?/i.test(ln))
          .join('\n')
          .trim();
        headerPrep.canvas.width = 0;
        headerPrep.canvas.height = 0;
      }

      // Phase 2: High-res grid-cleaned table crop with exact cell reconstruction (25 -> 78%)
      currentPhaseStart = 25;
      currentPhaseSpan = 53;
      currentLabel = 'Reading course table';
      const tableCrop = cropCanvas(pageCanvas, tableRect.x, tableRect.y, tableRect.w, tableRect.h);
      const tablePrep = preprocessForOcr(tableCrop, 3400, {
        removeLines: true,
        lineThreshold: tableRect.lineThreshold,
        knownVLines: tableRect.vLines,
        knownHLines: tableRect.hLines,
        quietPadPx: 20,
      });
      await worker.setParameters({
        tessedit_pageseg_mode: PSM.SINGLE_BLOCK,
        preserve_interword_spaces: '1',
      });
      const tableRes = await worker.recognize(tablePrep.canvas, {}, { text: true, tsv: true });
      const words = parseTsvWords(tableRes.data.tsv, tablePrep.padPx);
      const reconstructed = reconstructTableFromTsv(words, tableRect, tablePrep.scale);
      tablePrep.canvas.width = 0;
      tablePrep.canvas.height = 0;

      const structuredRows: string[] = [...reconstructed.rows];
      if (reconstructed.dataBandIndices.length > 0) {
        // Phase 3: Guarded 4x isolated re-read with quiet padding on Time / Units / Days cells
        const sortedV = [...tableRect.vLines].sort((a, b) => a - b);
        const sortedH = [...tableRect.hLines].sort((a, b) => a - b);
        const numCols = sortedV.length - 1;
        let timeColIdx = reconstructed.headerCells.findIndex((h) => /\bTIME\b/i.test(h));
        let unitsColIdx = reconstructed.headerCells.findIndex((h) => /\bUNITS?\b/i.test(h));
        let daysColIdx = reconstructed.headerCells.findIndex((h) => /\bDAYS?\b/i.test(h));
        if (numCols === 8) {
          if (unitsColIdx < 0) unitsColIdx = 4;
          if (timeColIdx < 0) timeColIdx = 5;
          if (daysColIdx < 0) daysColIdx = 6;
        }
        const validRowIndices = reconstructed.dataBandIndices
          .map((bandIdx, rowIdx) => ({ bandIdx, rowIdx }))
          .filter((x) => x.bandIdx >= 0 && x.bandIdx < sortedH.length - 1);

        if (timeColIdx >= 0 && timeColIdx < numCols && validRowIndices.length > 0) {
          currentPhaseStart = 78;
          currentPhaseSpan = 19;
          currentLabel = 'Verifying class times';
          const tx0 = sortedV[timeColIdx] + 2;
          const tw = Math.max(8, sortedV[timeColIdx + 1] - sortedV[timeColIdx] - 4);
          await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });

          for (let i = 0; i < validRowIndices.length; i++) {
            const { bandIdx, rowIdx } = validRowIndices[i];
            const ty0 = sortedH[bandIdx] + 2;
            const th = Math.max(8, sortedH[bandIdx + 1] - sortedH[bandIdx] - 4);
            const parts = structuredRows[rowIdx].split(' | ');
            if (timeColIdx >= parts.length) continue;

            const oldTime = parts[timeColIdx] ?? '';
            const oldSlots = countValidCorTimeSlots(oldTime);
            const cellCanvas = cropCanvas(tableCrop, tx0, ty0, tw, th);
            const prepCell = preprocessForOcr(cellCanvas, Math.round(tw * 4), {
              removeLines: false,
              quietPadPx: 18,
            });
            const cellRes = await worker.recognize(prepCell.canvas, {}, { text: true });
            cellCanvas.width = 0;
            cellCanvas.height = 0;
            prepCell.canvas.width = 0;
            prepCell.canvas.height = 0;

            const cleanTime = (cellRes.data.text || '').replace(/\s+/g, ' ').trim();
            const newSlots = countValidCorTimeSlots(cleanTime);
            const oldNoisy = /[OoQqIl|t]/.test(oldTime) || !oldTime.includes(':');
            const newCleaner = !/[OoQqIl|t]/.test(cleanTime) && cleanTime.includes(':');
            if (
              cleanTime &&
              (newSlots > oldSlots || (newSlots > 0 && newSlots === oldSlots && oldNoisy && newCleaner))
            ) {
              parts[timeColIdx] = cleanTime;
              structuredRows[rowIdx] = parts.join(' | ');
            }
            const pct = Math.min(97, Math.round(78 + ((i + 1) / validRowIndices.length) * 19));
            onProgress?.(pct, `Verifying class times ${pct}%`);
          }
        }

        // Re-read Units only if missing decimal or non-numeric
        if (unitsColIdx >= 0 && unitsColIdx < numCols && validRowIndices.length > 0) {
          const ux0 = sortedV[unitsColIdx] + 2;
          const uw = Math.max(8, sortedV[unitsColIdx + 1] - sortedV[unitsColIdx] - 4);
          await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_LINE });
          for (const { bandIdx, rowIdx } of validRowIndices) {
            const parts = structuredRows[rowIdx].split(' | ');
            if (unitsColIdx >= parts.length) continue;
            const curUnits = (parts[unitsColIdx] ?? '').trim();
            if (/^[0-9]\.[05]$/.test(curUnits)) continue;
            const uy0 = sortedH[bandIdx] + 2;
            const uh = Math.max(8, sortedH[bandIdx + 1] - sortedH[bandIdx] - 4);
            const uCanvas = cropCanvas(tableCrop, ux0, uy0, uw, uh);
            const uPrep = preprocessForOcr(uCanvas, Math.round(uw * 4), {
              removeLines: false,
              quietPadPx: 16,
            });
            const uRes = await worker.recognize(uPrep.canvas, {}, { text: true });
            uCanvas.width = 0;
            uCanvas.height = 0;
            uPrep.canvas.width = 0;
            uPrep.canvas.height = 0;
            const cleanU = (uRes.data.text || '').replace(/\s+/g, '').trim();
            if (/^\d(?:\.[05])?$/.test(cleanU)) {
              parts[unitsColIdx] = cleanU;
              structuredRows[rowIdx] = parts.join(' | ');
            }
          }
        }

        // Re-read Days only if the first-pass cell wasn't valid DayKey(s)
        if (daysColIdx >= 0 && daysColIdx < numCols && validRowIndices.length > 0) {
          const dx0 = sortedV[daysColIdx] + 2;
          const dw = Math.max(8, sortedV[daysColIdx + 1] - sortedV[daysColIdx] - 4);
          await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_LINE });
          for (const { bandIdx, rowIdx } of validRowIndices) {
            const parts = structuredRows[rowIdx].split(' | ');
            if (daysColIdx >= parts.length) continue;
            const curDays = (parts[daysColIdx] ?? '').trim();
            if (hasCleanCorDays(curDays)) continue;
            const dy0 = sortedH[bandIdx] + 2;
            const dh = Math.max(8, sortedH[bandIdx + 1] - sortedH[bandIdx] - 4);
            const dCanvas = cropCanvas(tableCrop, dx0, dy0, dw, dh);
            const dPrep = preprocessForOcr(dCanvas, Math.round(dw * 4), {
              removeLines: false,
              quietPadPx: 16,
            });
            const dRes = await worker.recognize(dPrep.canvas, {}, { text: true });
            dCanvas.width = 0;
            dCanvas.height = 0;
            dPrep.canvas.width = 0;
            dPrep.canvas.height = 0;
            const cleanD = (dRes.data.text || '').replace(/\s+/g, '').trim();
            if (cleanD && hasCleanCorDays(cleanD)) {
              parts[daysColIdx] = cleanD;
              structuredRows[rowIdx] = parts.join(' | ');
            }
          }
        }
      }
      tableCrop.width = 0;
      tableCrop.height = 0;

      const structuredCandidate =
        structuredRows.length >= 2
          ? [headerText.trim(), 'Encoded Course(s)', ...structuredRows].filter(Boolean).join('\n')
          : '';
      const rawTableCandidate = [
        headerText.trim(),
        'Encoded Course(s)',
        (tableRes.data.text || '').trim(),
      ]
        .filter(Boolean)
        .join('\n');

      const structuredScore = scoreParsedCorQuality(structuredCandidate);
      const rawScore = scoreParsedCorQuality(rawTableCandidate);

      if (Math.max(structuredScore, rawScore) >= 200) {
        onProgress?.(100, 'COR scan complete!');
        // Prefer structured pipe-separated rows whenever competitive because column cells isolate titles and rooms
        return structuredCandidate && structuredScore >= rawScore * 0.92
          ? structuredCandidate
          : rawTableCandidate;
      }

      // If table recognition was still weak (e.g. heavily skewed crop), fall through to full-page OCR
      const bestTable =
        structuredCandidate && structuredScore >= rawScore * 0.92
          ? structuredCandidate
          : rawTableCandidate;
      currentPhaseStart = 85;
      currentPhaseSpan = 14;
      currentLabel = 'Double-checking full image';
      const fullPrep = preprocessForOcr(pageCanvas, 2800, { removeLines: false, quietPadPx: 16 });
      await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });
      const fullRes = await worker.recognize(fullPrep.canvas, {}, { text: true });
      fullPrep.canvas.width = 0;
      fullPrep.canvas.height = 0;
      const fullText = fullRes.data.text || '';
      onProgress?.(100, 'COR scan complete!');
      return scoreParsedCorQuality(fullText) > Math.max(structuredScore, rawScore)
        ? fullText
        : bestTable;
    }

    // Fallback path: no crisp bordered grid detected (tilted photo, partial crop, or non-bordered COR)
    currentPhaseStart = 5;
    currentPhaseSpan = 93;
    currentLabel = labelPrefix;
    const fullPrep = preprocessForOcr(pageCanvas, 2800, { removeLines: false });
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });
    const fullRes = await worker.recognize(fullPrep.canvas, {}, { text: true });
    fullPrep.canvas.width = 0;
    fullPrep.canvas.height = 0;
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
  if (await isPdfFile(file)) {
    throw new Error('COR_PDF_NOT_SUPPORTED');
  }
  if (!isSupportedCorImageFile(file)) {
    throw new Error('COR_UNSUPPORTED_FILE');
  }

  onProgress?.(8, 'Preparing COR image...');
  const canvas = await loadFileToCanvas(file);
  try {
    const text = await runOcrOnCanvas(canvas, onProgress, 'Scanning COR image');
    return { text, method: 'image-ocr', pagesRead: 1 };
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}
