import QRCode from 'qrcode';

/** Official CR80 vertical School ID aspect ratio (54mm × 85.6mm ≈ 0.6308) */
export const PORTRAIT_ID_ASPECT = 54 / 85.6;

export interface ScanRegion {
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface NormalizedQrResult {
  valid: boolean;
  payload: string;
  maskedPreview: string;
  extractedStudentNumber: string | null;
}

export interface QrMatrixSvgData {
  size: number;
  path: string;
  isRealQr: boolean;
}

export interface DetectedCardBounds {
  /** Normalized left offset [0..1] */
  x: number;
  /** Normalized top offset [0..1] */
  y: number;
  /** Normalized width (0..1] */
  width: number;
  /** Normalized height (0..1] */
  height: number;
  /** Detection confidence [0..1] */
  confidence: number;
  /** True when a distinct off-center or framed ID card was detected against a background */
  detected: boolean;
  /** True when the detected card is horizontal/landscape and should auto-rotate 90° to portrait */
  needsRotate90: boolean;
}

export interface CropAdjustments {
  /** Zoom multiplier >= 1 (1 = default detected crop) */
  zoom: number;
  /** Horizontal pan offset [-0.25..0.25] */
  offsetX: number;
  /** Vertical pan offset [-0.25..0.25] */
  offsetY: number;
  /** Extra manual rotation in degrees (0, 90, 180, 270) */
  rotationDeg: 0 | 90 | 180 | 270;
}

/**
 * Generates an ISO-compliant scannable QR code SVG path synchronously
 * from any student ID or account QR payload.
 */
export function buildScannableQrSvgData(payload: string): QrMatrixSvgData {
  const safePayload = payload.trim() || 'UMAK-ONE';
  try {
    const qr = QRCode.create(safePayload, { errorCorrectionLevel: 'M' });
    const size = qr.modules.size;
    const data = qr.modules.data;
    const cmds: string[] = [];

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (data[r * size + c]) {
          cmds.push(`M${c},${r}h1v1h-1z`);
        }
      }
    }

    return {
      size,
      path: cmds.join(''),
      isRealQr: true,
    };
  } catch {
    return {
      size: 21,
      path: 'M0,0h7v7h-7z',
      isRealQr: false,
    };
  }
}

/**
 * Extracts a UMak-style student number (e.g. K12345678, A12549628, 2024-12345)
 * if present inside a scanned school ID QR code payload.
 */
export function extractStudentNumberFromQr(payload: string): string | null {
  const cleaned = payload.trim();
  if (!cleaned) return null;

  // Common UMak alphanumeric ID patterns (e.g., K12345678, A12549628, C12345678)
  const alphaNumMatch = cleaned.match(/\b([A-Za-z]\d{7,10})\b/);
  if (alphaNumMatch) {
    return alphaNumMatch[1].toUpperCase();
  }

  // Year-prefixed hyphenated student IDs (e.g., 2024-12345 or K-2024-1234)
  const hyphenMatch = cleaned.match(/\b((?:[A-Za-z]-)?\d{4}-\d{4,6})\b/);
  if (hyphenMatch) {
    return hyphenMatch[1].toUpperCase();
  }

  return null;
}

/**
 * Masks the middle of long QR payloads for privacy-conscious display
 * while still allowing the student to confirm their QR was captured.
 */
export function maskSensitiveQrPreview(payload: string): string {
  const trimmed = payload.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 12) return trimmed;
  if (trimmed.length <= 24) {
    return `${trimmed.slice(0, 6)}••••${trimmed.slice(-4)}`;
  }
  return `${trimmed.slice(0, 10)}••••••${trimmed.slice(-6)}`;
}

/**
 * Validates and normalizes a QR code string scanned from a physical School ID.
 */
export function normalizeScannedQrPayload(raw: string): NormalizedQrResult {
  const trimmed = raw.trim().slice(0, 1024);
  if (!trimmed) {
    return {
      valid: false,
      payload: '',
      maskedPreview: '',
      extractedStudentNumber: null,
    };
  }

  return {
    valid: true,
    payload: trimmed,
    maskedPreview: maskSensitiveQrPreview(trimmed),
    extractedStudentNumber: extractStudentNumberFromQr(trimmed),
  };
}

/**
 * Scales source image dimensions down to fit within maxDimension while preserving aspect ratio.
 */
export function calculateScaledDimensions(
  width: number,
  height: number,
  maxDimension: number
): { width: number; height: number } {
  const safeW = Math.max(1, Math.round(width));
  const safeH = Math.max(1, Math.round(height));
  const safeMax = Math.max(64, Math.round(maxDimension));

  if (safeW <= safeMax && safeH <= safeMax) {
    return { width: safeW, height: safeH };
  }

  const ratio = Math.min(safeMax / safeW, safeMax / safeH);
  return {
    width: Math.max(1, Math.round(safeW * ratio)),
    height: Math.max(1, Math.round(safeH * ratio)),
  };
}

/**
 * Builds prioritized scan regions for physical ID cards so even a small QR code
 * sitting in a corner or half of a full ID photo is reliably detected.
 */
export function buildScanRegions(width: number, height: number): ScanRegion[] {
  const w = Math.max(1, Math.floor(width));
  const h = Math.max(1, Math.floor(height));

  const halfW = Math.floor(w * 0.55);
  const halfH = Math.floor(h * 0.55);
  const rightX = Math.max(0, w - halfW);
  const bottomY = Math.max(0, h - halfH);

  const centerW = Math.floor(w * 0.7);
  const centerH = Math.floor(h * 0.7);
  const centerX = Math.floor((w - centerW) / 2);
  const centerY = Math.floor((h - centerH) / 2);

  return [
    { label: 'full', x: 0, y: 0, width: w, height: h },
    { label: 'bottom-right', x: rightX, y: bottomY, width: halfW, height: halfH },
    { label: 'bottom-left', x: 0, y: bottomY, width: halfW, height: halfH },
    { label: 'top-right', x: rightX, y: 0, width: halfW, height: halfH },
    { label: 'top-left', x: 0, y: 0, width: halfW, height: halfH },
    { label: 'center', x: centerX, y: centerY, width: centerW, height: centerH },
    { label: 'bottom-half', x: 0, y: bottomY, width: w, height: halfH },
    { label: 'top-half', x: 0, y: 0, width: w, height: halfH },
  ];
}

function buildIntegralImage(values: Float32Array, width: number, height: number): Float64Array {
  const stride = width + 1;
  const sat = new Float64Array((width + 1) * (height + 1));
  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    const srcRow = y * width;
    const dstRow = (y + 1) * stride;
    const prevRow = y * stride;
    for (let x = 0; x < width; x++) {
      rowSum += values[srcRow + x];
      sat[dstRow + x + 1] = sat[prevRow + x + 1] + rowSum;
    }
  }
  return sat;
}

function rectMean(
  sat: Float64Array,
  stride: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const cx1 = Math.max(0, Math.min(stride - 1, Math.round(x1)));
  const cx2 = Math.max(cx1 + 1, Math.min(stride - 1, Math.round(x2)));
  const maxRows = Math.floor(sat.length / stride) - 1;
  const cy1 = Math.max(0, Math.min(maxRows, Math.round(y1)));
  const cy2 = Math.max(cy1 + 1, Math.min(maxRows, Math.round(y2)));
  const area = (cx2 - cx1) * (cy2 - cy1);
  if (area <= 0) return 0;
  const sum =
    sat[cy2 * stride + cx2] -
    sat[cy1 * stride + cx2] -
    sat[cy2 * stride + cx1] +
    sat[cy1 * stride + cx1];
  return sum / area;
}

function medianOf(arr: number[]): number {
  if (arr.length === 0) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

/**
 * Pure, deterministic off-center School ID card detector.
 * Analyzes RGBA pixel data (recommended ~120-200px max side) using background-color
 * separation, Sobel directional edge energy, and summed-area-table rectangular card search
 * so even an off-center ID card sitting in a corner is detected and cropped accurately.
 */
export function detectIdCardBounds(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): DetectedCardBounds {
  if (width < 24 || height < 24 || rgba.length < width * height * 4) {
    return computeFallbackPortraitCrop(width, height);
  }

  const total = width * height;
  const gray = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    const p = i * 4;
    gray[i] = (0.299 * rgba[p] + 0.587 * rgba[p + 1] + 0.114 * rgba[p + 2]) / 255;
  }

  // 1. Sample outer 5% perimeter to estimate surrounding background color robustly (median)
  const bgR: number[] = [];
  const bgG: number[] = [];
  const bgB: number[] = [];
  const marginX = Math.max(2, Math.floor(width * 0.05));
  const marginY = Math.max(2, Math.floor(height * 0.05));

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (x < marginX || x >= width - marginX || y < marginY || y >= height - marginY) {
        const p = (y * width + x) * 4;
        bgR.push(rgba[p]);
        bgG.push(rgba[p + 1]);
        bgB.push(rgba[p + 2]);
      }
    }
  }

  const medR = medianOf(bgR);
  const medG = medianOf(bgG);
  const medB = medianOf(bgB);

  // Measure background color spread (MAD) so textured desks don't trigger false foreground
  const bgDists: number[] = [];
  for (let i = 0; i < bgR.length; i++) {
    const dr = bgR[i] - medR;
    const dg = bgG[i] - medG;
    const db = bgB[i] - medB;
    bgDists.push(Math.sqrt(dr * dr + dg * dg + db * db));
  }
  const bgSpread = Math.max(18, medianOf(bgDists) * 1.9);

  // 2. Build foreground distinctness map & directional Sobel edge maps
  const fg = new Float32Array(total);
  const edgeH = new Float32Array(total); // strong horizontal borders (top/bottom of card)
  const edgeV = new Float32Array(total); // strong vertical borders (left/right of card)

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const p = idx * 4;
      const dr = rgba[p] - medR;
      const dg = rgba[p + 1] - medG;
      const db = rgba[p + 2] - medB;
      const dist = Math.sqrt(dr * dr + dg * dg + db * db);
      // Soft normalized foreground likelihood [0..1]
      const ratio = (dist - bgSpread * 0.65) / Math.max(28, bgSpread * 1.45);
      fg[idx] = Math.max(0, Math.min(1, ratio));
    }
  }

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const tl = gray[(y - 1) * width + (x - 1)];
      const tc = gray[(y - 1) * width + x];
      const tr = gray[(y - 1) * width + (x + 1)];
      const ml = gray[y * width + (x - 1)];
      const mr = gray[y * width + (x + 1)];
      const bl = gray[(y + 1) * width + (x - 1)];
      const bc = gray[(y + 1) * width + x];
      const br = gray[(y + 1) * width + (x + 1)];

      const gx = Math.abs(-tl + tr - 2 * ml + 2 * mr - bl + br);
      const gy = Math.abs(-tl - 2 * tc - tr + bl + 2 * bc + br);
      const idx = y * width + x;
      edgeV[idx] = Math.min(1, gx * 1.4);
      edgeH[idx] = Math.min(1, gy * 1.4);
    }
  }

  const fgSat = buildIntegralImage(fg, width, height);
  const edgeHSat = buildIntegralImage(edgeH, width, height);
  const edgeVSat = buildIntegralImage(edgeV, width, height);
  const stride = width + 1;

  // Check if the entire frame already has minimal background contrast (i.e. already tightly cropped)
  const overallFgMean = rectMean(fgSat, stride, 0, 0, width, height);
  const centerFgMean = rectMean(
    fgSat,
    stride,
    width * 0.15,
    height * 0.15,
    width * 0.85,
    height * 0.85
  );

  // Helper to score any candidate card rectangle in O(1)
  const scoreRect = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    isPortraitCandidate: boolean
  ): number => {
    const rw = x2 - x1;
    const rh = y2 - y1;
    if (rw < width * 0.22 || rh < height * 0.22) return -1;

    const insideFg = rectMean(fgSat, stride, x1, y1, x2, y2);
    if (insideFg < 0.08) return -1;

    // Outer halo ring around the rectangle (measures card-vs-surface separation)
    const padX = Math.max(2, Math.round(rw * 0.1));
    const padY = Math.max(2, Math.round(rh * 0.1));
    const ox1 = Math.max(0, x1 - padX);
    const oy1 = Math.max(0, y1 - padY);
    const ox2 = Math.min(width, x2 + padX);
    const oy2 = Math.min(height, y2 + padY);

    const outerTotalArea = Math.max(1, (ox2 - ox1) * (oy2 - oy1));
    const innerArea = rw * rh;
    const haloArea = Math.max(1, outerTotalArea - innerArea);
    const outerSum =
      fgSat[Math.round(oy2) * stride + Math.round(ox2)] -
      fgSat[Math.round(oy1) * stride + Math.round(ox2)] -
      fgSat[Math.round(oy2) * stride + Math.round(ox1)] +
      fgSat[Math.round(oy1) * stride + Math.round(ox1)];
    const innerSum =
      fgSat[Math.round(y2) * stride + Math.round(x2)] -
      fgSat[Math.round(y1) * stride + Math.round(x2)] -
      fgSat[Math.round(y2) * stride + Math.round(x1)] +
      fgSat[Math.round(y1) * stride + Math.round(x1)];
    const haloFg = Math.max(0, (outerSum - innerSum) / haloArea);

    // Directional border edge alignment along all 4 card sides
    const band = Math.max(1, Math.round(Math.min(rw, rh) * 0.04));
    const topEdge = rectMean(edgeHSat, stride, x1 + band, Math.max(0, y1 - band), x2 - band, Math.min(height, y1 + band));
    const bottomEdge = rectMean(edgeHSat, stride, x1 + band, Math.max(0, y2 - band), x2 - band, Math.min(height, y2 + band));
    const leftEdge = rectMean(edgeVSat, stride, Math.max(0, x1 - band), y1 + band, Math.min(width, x1 + band), y2 - band);
    const rightEdge = rectMean(edgeVSat, stride, Math.max(0, x2 - band), y1 + band, Math.min(width, x2 + band), y2 - band);
    const borderEdge = (topEdge + bottomEdge + leftEdge + rightEdge) * 0.25;

    // Penalize excessive interior clutter vs border so we snap to the card outer perimeter
    const separation = insideFg - haloFg;
    const orientationBonus = isPortraitCandidate ? 0.03 : 0;

    return separation * 0.52 + borderEdge * 0.38 + insideFg * 0.14 + orientationBonus;
  };

  // 3. Coarse multi-scale grid search across entire frame (handles far off-center IDs!)
  const candidateConfigs: Array<{ aspect: number; isPortrait: boolean }> = [
    { aspect: 0.58, isPortrait: true },
    { aspect: PORTRAIT_ID_ASPECT, isPortrait: true },
    { aspect: 0.69, isPortrait: true },
    { aspect: 1.48, isPortrait: false },
    { aspect: 1 / PORTRAIT_ID_ASPECT, isPortrait: false },
    { aspect: 1.70, isPortrait: false },
  ];

  let bestScore = -1;
  let bestRect = { x1: 0, y1: 0, x2: width, y2: height, isPortrait: true };

  const scaleSteps = [0.34, 0.42, 0.5, 0.58, 0.66, 0.74, 0.82, 0.9];

  for (const cfg of candidateConfigs) {
    for (const frac of scaleSteps) {
      let rw: number;
      let rh: number;
      if (cfg.isPortrait) {
        rh = Math.round(height * frac);
        rw = Math.round(rh * cfg.aspect);
        if (rw > width * 0.94) {
          rw = Math.round(width * 0.94);
          rh = Math.round(rw / cfg.aspect);
        }
      } else {
        rw = Math.round(width * frac);
        rh = Math.round(rw / cfg.aspect);
        if (rh > height * 0.94) {
          rh = Math.round(height * 0.94);
          rw = Math.round(rh * cfg.aspect);
        }
      }

      if (rw < width * 0.22 || rh < height * 0.22 || rw > width || rh > height) continue;

      const stepX = Math.max(2, Math.round(width * 0.04));
      const stepY = Math.max(2, Math.round(height * 0.04));
      const maxX = width - rw;
      const maxY = height - rh;

      for (let y1 = 0; y1 <= maxY; y1 += stepY) {
        for (let x1 = 0; x1 <= maxX; x1 += stepX) {
          const s = scoreRect(x1, y1, x1 + rw, y1 + rh, cfg.isPortrait);
          if (s > bestScore) {
            bestScore = s;
            bestRect = { x1, y1, x2: x1 + rw, y2: y1 + rh, isPortrait: cfg.isPortrait };
          }
        }
      }
    }
  }

  // 4. Local edge refinement pass (±6% independent side snapping for razor-sharp boundaries)
  if (bestScore > 0.16) {
    for (let pass = 0; pass < 2; pass++) {
      const deltaX = Math.max(1, Math.round(width * (pass === 0 ? 0.03 : 0.012)));
      const deltaY = Math.max(1, Math.round(height * (pass === 0 ? 0.03 : 0.012)));

      // Refine left & right
      for (const side of ['x1', 'x2'] as const) {
        for (let d = -2; d <= 2; d++) {
          if (d === 0) continue;
          const next = { ...bestRect };
          next[side] = Math.max(0, Math.min(width, next[side] + d * deltaX));
          const aspect = (next.x2 - next.x1) / Math.max(1, next.y2 - next.y1);
          const validAspect = bestRect.isPortrait
            ? aspect >= 0.52 && aspect <= 0.76
            : aspect >= 1.32 && aspect <= 1.88;
          if (!validAspect) continue;
          const s = scoreRect(next.x1, next.y1, next.x2, next.y2, next.isPortrait);
          if (s > bestScore) {
            bestScore = s;
            bestRect = next;
          }
        }
      }

      // Refine top & bottom
      for (const side of ['y1', 'y2'] as const) {
        for (let d = -2; d <= 2; d++) {
          if (d === 0) continue;
          const next = { ...bestRect };
          next[side] = Math.max(0, Math.min(height, next[side] + d * deltaY));
          const aspect = (next.x2 - next.x1) / Math.max(1, next.y2 - next.y1);
          const validAspect = bestRect.isPortrait
            ? aspect >= 0.52 && aspect <= 0.76
            : aspect >= 1.32 && aspect <= 1.88;
          if (!validAspect) continue;
          const s = scoreRect(next.x1, next.y1, next.x2, next.y2, next.isPortrait);
          if (s > bestScore) {
            bestScore = s;
            bestRect = next;
          }
        }
      }
    }
  }

  // Decide if a real off-center/framed card was found vs an already-cropped full-frame ID
  const hasCardContrast = bestScore >= 0.24 && (centerFgMean > 0.1 || overallFgMean > 0.06);

  if (!hasCardContrast) {
    return computeFallbackPortraitCrop(width, height);
  }

  // Add tiny 1% safety bleed so rounded card corners are never shaved off
  const padX = Math.round((bestRect.x2 - bestRect.x1) * 0.012);
  const padY = Math.round((bestRect.y2 - bestRect.y1) * 0.012);
  const fx1 = Math.max(0, bestRect.x1 - padX);
  const fy1 = Math.max(0, bestRect.y1 - padY);
  const fx2 = Math.min(width, bestRect.x2 + padX);
  const fy2 = Math.min(height, bestRect.y2 + padY);

  return {
    x: fx1 / width,
    y: fy1 / height,
    width: Math.max(0.1, (fx2 - fx1) / width),
    height: Math.max(0.1, (fy2 - fy1) / height),
    confidence: Math.min(1, Math.max(0, bestScore / 0.75)),
    detected: true,
    needsRotate90: !bestRect.isPortrait,
  };
}

/**
 * Fallback centered portrait crop when an image is already tightly cropped to the ID card.
 */
export function computeFallbackPortraitCrop(
  width: number,
  height: number
): DetectedCardBounds {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const srcAspect = safeW / safeH;

  // If the uploaded image is already landscape (like a rotated full-bleed ID), mark for 90° rotation
  if (srcAspect > 1.25) {
    const targetLandscapeAspect = 1 / PORTRAIT_ID_ASPECT;
    let cropW = safeW;
    let cropH = safeH;
    if (srcAspect > targetLandscapeAspect) {
      cropW = safeH * targetLandscapeAspect;
    } else {
      cropH = safeW / targetLandscapeAspect;
    }
    return {
      x: (safeW - cropW) / (2 * safeW),
      y: (safeH - cropH) / (2 * safeH),
      width: cropW / safeW,
      height: cropH / safeH,
      confidence: 0.45,
      detected: false,
      needsRotate90: true,
    };
  }

  // Already portrait or square: fit clean CR80 portrait ratio centered
  let cropW = safeW;
  let cropH = safeH;
  if (srcAspect > PORTRAIT_ID_ASPECT) {
    cropW = safeH * PORTRAIT_ID_ASPECT;
  } else {
    cropH = safeW / PORTRAIT_ID_ASPECT;
  }

  return {
    x: (safeW - cropW) / (2 * safeW),
    y: (safeH - cropH) / (2 * safeH),
    width: cropW / safeW,
    height: cropH / safeH,
    confidence: 0.45,
    detected: false,
    needsRotate90: false,
  };
}

/**
 * Applies manual zoom & pan offsets cleanly on top of the auto-detected card bounds,
 * clamped safely inside [0..1] image coordinates.
 */
export function applyCropAdjustments(
  base: DetectedCardBounds,
  adjust: Pick<CropAdjustments, 'zoom' | 'offsetX' | 'offsetY'>
): { x: number; y: number; width: number; height: number } {
  const zoom = Math.max(0.75, Math.min(2.2, adjust.zoom || 1));
  const nextW = Math.max(0.12, Math.min(1, base.width / zoom));
  const nextH = Math.max(0.12, Math.min(1, base.height / zoom));

  const centerX = base.x + base.width / 2 + (adjust.offsetX || 0);
  const centerY = base.y + base.height / 2 + (adjust.offsetY || 0);

  const clampedX = Math.max(0, Math.min(1 - nextW, centerX - nextW / 2));
  const clampedY = Math.max(0, Math.min(1 - nextH, centerY - nextH / 2));

  return {
    x: clampedX,
    y: clampedY,
    width: nextW,
    height: nextH,
  };
}

/**
 * Pure Digital ID studio enhancement filter ("Make it Digital"):
 * 1) Gentle auto white balance + auto-levels normalization to remove dim/yellow lighting.
 * 2) Subtle color vibrancy lift so UMak royal blue, gold, and student headshot pop cleanly.
 * 3) Mild 3×3 unsharp mask to sharpen printed student name, ID number, and photo edges.
 */
export function enhanceDigitalIdPixels(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): Uint8ClampedArray {
  const total = width * height;
  if (total === 0 || rgba.length < total * 4) {
    return new Uint8ClampedArray(rgba);
  }

  // 1. Histogram analysis (sample all pixels on small images, odd stride 3 on large images to avoid even/odd aliasing)
  const rHist = new Uint32Array(256);
  const gHist = new Uint32Array(256);
  const bHist = new Uint32Array(256);
  const stride = total > 8000 ? 3 : 1;
  let sampleCount = 0;

  for (let i = 0; i < total; i += stride) {
    const p = i * 4;
    rHist[rgba[p]]++;
    gHist[rgba[p + 1]]++;
    bHist[rgba[p + 2]]++;
    sampleCount++;
  }

  const percentile = (hist: Uint32Array, frac: number): number => {
    const target = Math.floor(sampleCount * frac);
    let acc = 0;
    for (let v = 0; v < 256; v++) {
      acc += hist[v];
      if (acc >= target) return v;
    }
    return 255;
  };

  // Anchor dark point conservatively so dimly lit indoor photos stretch UP toward crisp studio white
  // instead of crushing mid-gray shadow tones to black
  const rLow = Math.min(percentile(rHist, 0.02), 48);
  const gLow = Math.min(percentile(gHist, 0.02), 48);
  const bLow = Math.min(percentile(bHist, 0.02), 48);
  const rHigh = Math.max(rLow + 36, percentile(rHist, 0.985));
  const gHigh = Math.max(gLow + 36, percentile(gHist, 0.985));
  const bHigh = Math.max(bLow + 36, percentile(bHist, 0.985));

  // Blend toward normalized auto-levels so dark/yellow photos become clean digital studio white
  // without clipping natural skin tones
  const norm = new Uint8ClampedArray(rgba.length);
  const blend = 0.65;
  const satBoost = 1.12;

  for (let i = 0; i < total; i++) {
    const p = i * 4;
    const r0 = rgba[p];
    const g0 = rgba[p + 1];
    const b0 = rgba[p + 2];

    const rStretch = ((r0 - rLow) * 255) / (rHigh - rLow);
    const gStretch = ((g0 - gLow) * 255) / (gHigh - gLow);
    const bStretch = ((b0 - bLow) * 255) / (bHigh - bLow);

    let r = r0 * (1 - blend) + Math.max(0, Math.min(255, rStretch)) * blend;
    let g = g0 * (1 - blend) + Math.max(0, Math.min(255, gStretch)) * blend;
    let b = b0 * (1 - blend) + Math.max(0, Math.min(255, bStretch)) * blend;

    // Gentle shadow lift so dimly lit indoor photos look bright and crisp
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const lift = lum < 150 ? (150 - lum) * 0.14 : 0;
    r += lift;
    g += lift;
    b += lift;

    // Subtle vibrancy lift around luminance
    const finalLum = 0.299 * r + 0.587 * g + 0.114 * b;
    norm[p] = Math.max(0, Math.min(255, Math.round(finalLum + (r - finalLum) * satBoost)));
    norm[p + 1] = Math.max(0, Math.min(255, Math.round(finalLum + (g - finalLum) * satBoost)));
    norm[p + 2] = Math.max(0, Math.min(255, Math.round(finalLum + (b - finalLum) * satBoost)));
    norm[p + 3] = 255;
  }

  // 2. Mild 3×3 unsharp mask for crisp printed typography & ID portrait edges
  const out = new Uint8ClampedArray(norm);
  const amount = 0.32;

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = (y * width + x) * 4;
      const top = idx - width * 4;
      const bot = idx + width * 4;
      const left = idx - 4;
      const right = idx + 4;

      for (let c = 0; c < 3; c++) {
        const center = norm[idx + c];
        const avg = (norm[top + c] + norm[bot + c] + norm[left + c] + norm[right + c]) * 0.25;
        const sharpened = center + (center - avg) * amount;
        out[idx + c] = sharpened < 0 ? 0 : sharpened > 255 ? 255 : Math.round(sharpened);
      }
      out[idx + 3] = 255;
    }
  }

  return out;
}
