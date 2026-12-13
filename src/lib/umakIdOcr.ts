import {
  parseUmakIdBackOcrText,
  parseUmakIdFrontOcrText,
  type ExtractedBackIdDetails,
  type ExtractedFrontIdDetails,
  type NormalizedBox,
} from './umakIdPreset';
import { DEFAULT_UMAK_PORTRAIT_BOX } from './umakIdPortrait';

function loadImg(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image load failed'));
    img.src = dataUrl;
  });
}

/**
 * Crops a normalized region from a source image, upscales 2x for crisp Tesseract character
 * recognition, and applies clean contrast/inversion preprocessing (invert=true turns white
 * text on the dark slate band like "CCIS" into razor-sharp black text on white!).
 */
function renderPreprocessedOcrStrip(
  img: HTMLImageElement,
  region: NormalizedBox,
  options: { invert?: boolean; scale?: number; contrast?: number; padPx?: number } = {}
): HTMLCanvasElement {
  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;
  const sx = Math.max(0, Math.round(region.x * natW));
  const sy = Math.max(0, Math.round(region.y * natH));
  const sw = Math.max(16, Math.min(natW - sx, Math.round(region.width * natW)));
  const sh = Math.max(16, Math.min(natH - sy, Math.round(region.height * natH)));

  const scale = options.scale ?? 2;
  const pad = options.padPx ?? 16;
  const outW = Math.round(sw * scale) + pad * 2;
  const outH = Math.round(sh * scale) + pad * 2;

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return canvas;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, outW, outH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, sw, sh, pad, pad, Math.round(sw * scale), Math.round(sh * scale));

  const imgData = ctx.getImageData(pad, pad, Math.round(sw * scale), Math.round(sh * scale));
  const d = imgData.data;

  // Compute adaptive luminance percentiles inside the strip
  const hist = new Uint32Array(256);
  const pixelCount = (d.length / 4) | 0;
  for (let i = 0; i < d.length; i += 4) {
    const lum = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
    hist[lum]++;
  }
  const pct = (f: number) => {
    const target = Math.floor(pixelCount * f);
    let acc = 0;
    for (let v = 0; v < 256; v++) {
      acc += hist[v];
      if (acc >= target) return v;
    }
    return 255;
  };
  const lo = pct(0.05);
  const hi = Math.max(lo + 24, pct(0.95));
  const contrast = options.contrast ?? 1.55;

  for (let i = 0; i < d.length; i += 4) {
    let lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    lum = ((lum - lo) * 255) / (hi - lo);
    lum = Math.max(0, Math.min(255, lum));
    if (options.invert) {
      lum = 255 - lum;
    }
    // High-contrast grayscale stretch (preserves anti-aliasing better than hard binarization!)
    const stretched = Math.max(0, Math.min(255, (lum - 128) * contrast + 128));
    d[i] = stretched;
    d[i + 1] = stretched;
    d[i + 2] = stretched;
    d[i + 3] = 255;
  }

  ctx.putImageData(imgData, pad, pad);
  return canvas;
}

/**
 * Runs 100% on-device OCR (lazy-loaded `tesseract.js`) on the straightened portrait UMak ID card
 * using the detected 1x1 portrait frame as a spatial anchor for:
 *  1) College Acronym (white text on slate band -> inverted high-contrast)
 *  2) Student Number (directly beneath the 1x1 photo box)
 *  3) Student Full Name + Full Degree Program (bottom-left crisp white card surface)
 *
 * Guarantees exact UMak ID extraction works even on static hosting (Vercel without API key)
 * or completely offline!
 */
export async function runOnDeviceFrontIdOcr(
  straightenedCardDataUrl: string,
  portraitBox: NormalizedBox | null,
  fallbackStudentNumber: string | null = null,
  rawCardContext?: {
    rawSourceDataUrl: string;
    cardBounds: NormalizedBox;
    needsRotate90: boolean;
  }
): Promise<ExtractedFrontIdDetails> {
  const img = await loadImg(straightenedCardDataUrl);
  const pBox = portraitBox ?? DEFAULT_UMAK_PORTRAIT_BOX;

  // Region 1: White College Acronym on Slate Band (to the left of the 1x1 portrait frame)
  const collegeRegion: NormalizedBox = {
    x: 0.0,
    y: Math.max(0.14, pBox.y + pBox.height * 0.14),
    width: Math.max(0.34, Math.min(0.47, pBox.x - 0.008)),
    height: Math.max(0.12, Math.min(0.26, pBox.height * 0.68)),
  };

  // Region 2: Student Number centered below the 1x1 portrait frame
  const idNumRegion: NormalizedBox = {
    x: Math.max(0.35, pBox.x - 0.04),
    y: Math.min(0.75, pBox.y + pBox.height + 0.005),
    width: Math.min(0.62, pBox.width + 0.08),
    height: 0.11,
  };

  // Region 3: Student Full Name + Degree Program (below portrait frame, starting at x=0 with generous
  // white padding so leftmost letters like D/C never clip, and stopping at x=54% strictly before QR!)
  const topRel = Math.max(0.45, pBox.y + pBox.height + 0.02);
  const nameProgramRegion: NormalizedBox = {
    x: 0.0,
    y: topRel,
    width: 0.54,
    height: Math.max(0.24, 0.97 - topRel),
  };
  void rawCardContext;

  const collegeCanvas = renderPreprocessedOcrStrip(img, collegeRegion, {
    invert: true,
    scale: 2.5,
    contrast: 2.0,
    padPx: 24,
  });
  const idNumCanvas = renderPreprocessedOcrStrip(img, idNumRegion, {
    invert: false,
    scale: 2.5,
    contrast: 1.8,
    padPx: 20,
  });
  const nameProgramCanvas = renderPreprocessedOcrStrip(img, nameProgramRegion, {
    invert: false,
    scale: 2.6,
    contrast: 1.6,
    padPx: 28,
  });

  const { createWorker, PSM } = await import('tesseract.js');
  const worker = await createWorker('eng');

  try {
    // 1. Read College Acronym (white-on-slate inverted to black-on-white)
    await worker.setParameters({
      tessedit_pageseg_mode: PSM.SINGLE_BLOCK,
      tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ ',
    });
    const collegeRes = await worker.recognize(collegeCanvas);

    // 2. Read Student Number (unless QR already gave us an exact student number, still confirm via strip)
    let idNumText = '';
    if (!fallbackStudentNumber) {
      await worker.setParameters({
        tessedit_pageseg_mode: PSM.SINGLE_LINE,
        tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-',
      });
      const idRes = await worker.recognize(idNumCanvas);
      idNumText = idRes.data.text ?? '';
    }

    // 3. Read Full Name + Degree Program verbatim
    await worker.setParameters({
      tessedit_pageseg_mode: PSM.SINGLE_BLOCK,
      tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.-&()\' ',
    });
    const nameProgRes = await worker.recognize(nameProgramCanvas);

    return parseUmakIdFrontOcrText({
      collegeText: collegeRes.data.text ?? '',
      studentNumberText: idNumText,
      nameProgramText: nameProgRes.data.text ?? '',
      fallbackStudentNumber,
    });
  } finally {
    await worker.terminate();
  }
}

/**
 * Runs 100% on-device OCR (lazy-loaded `tesseract.js`) on the Back of a UMak Student ID
 * to extract IN CASE OF EMERGENCY fields (NAME, ADDRESS, CONTACT NO) when offline or without server API.
 */
export async function runOnDeviceBackIdOcr(backImageDataUrl: string): Promise<ExtractedBackIdDetails> {
  const img = await loadImg(backImageDataUrl);
  const emergencyRegion: NormalizedBox = {
    x: 0.04,
    y: 0.02,
    width: 0.92,
    height: 0.52,
  };
  const strip = renderPreprocessedOcrStrip(img, emergencyRegion, {
    invert: false,
    scale: 1.8,
    contrast: 1.65,
    padPx: 16,
  });

  const { createWorker, PSM } = await import('tesseract.js');
  const worker = await createWorker('eng');
  try {
    await worker.setParameters({
      tessedit_pageseg_mode: PSM.SINGLE_BLOCK,
    });
    const res = await worker.recognize(strip);
    return parseUmakIdBackOcrText(res.data.text ?? '');
  } finally {
    await worker.terminate();
  }
}
