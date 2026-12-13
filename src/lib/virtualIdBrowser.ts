import jsQR from 'jsqr';
import {
  applyCropAdjustments,
  buildScanRegions,
  calculateScaledDimensions,
  detectIdCardBounds,
  enhanceDigitalIdPixels,
  normalizeScannedQrPayload,
  PORTRAIT_ID_ASPECT,
  type CropAdjustments,
  type DetectedCardBounds,
  type NormalizedQrResult,
} from './virtualIdScanner';

/** Target digital portrait CR80 output dimensions (crisp text + fast storage ~50-95 KB) */
const DIGITAL_PORTRAIT_WIDTH = 540;
const DIGITAL_PORTRAIT_HEIGHT = Math.round(DIGITAL_PORTRAIT_WIDTH / PORTRAIT_ID_ASPECT); // 856px

export interface ProcessedSchoolIdResult {
  /** Auto-cropped & studio-enhanced portrait Digital ID image */
  digitalDataUrl: string;
  /** Auto-cropped portrait ID image without digital studio filter */
  originalCroppedDataUrl: string;
  /** Lightweight raw source image kept in sheet memory for instant rotate/crop fine-tuning */
  rawSourceDataUrl: string;
  /** Detected card bounding box */
  bounds: DetectedCardBounds;
  /** True when the ID card was automatically located & cropped from its background */
  autoCropped: boolean;
  /** Initial rotation applied to ensure upright portrait orientation */
  appliedRotation: 0 | 90 | 180 | 270;
  /** Decoded physical School ID QR code if detected on this image */
  qr: NormalizedQrResult | null;
}

/**
 * Enhances grayscale contrast in-place on an RGBA ImageData buffer so QR codes
 * printed on glossy or laminated physical school IDs decode cleanly.
 */
function createHighContrastCopy(source: ImageData): Uint8ClampedArray {
  const src = source.data;
  const out = new Uint8ClampedArray(src.length);
  for (let i = 0; i < src.length; i += 4) {
    const lum = 0.299 * src[i] + 0.587 * src[i + 1] + 0.114 * src[i + 2];
    const boosted =
      lum < 128 ? Math.max(0, lum * 0.72) : Math.min(255, 128 + (lum - 128) * 1.45);
    out[i] = boosted;
    out[i + 1] = boosted;
    out[i + 2] = boosted;
    out[i + 3] = 255;
  }
  return out;
}

/**
 * Runs multi-region jsQR detection across an HTMLCanvasElement (full frame + corners +
 * center + high-contrast fallback) completely on-device.
 */
export function detectQrFromCanvas(canvas: HTMLCanvasElement): NormalizedQrResult | null {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx || canvas.width < 16 || canvas.height < 16) return null;

  const regions = buildScanRegions(canvas.width, canvas.height);

  // Pass 1: standard multi-region scan
  for (const region of regions) {
    if (region.width < 24 || region.height < 24) continue;
    const imgData = ctx.getImageData(region.x, region.y, region.width, region.height);
    const decoded = jsQR(imgData.data, imgData.width, imgData.height, {
      inversionAttempts: 'attemptBoth',
    });
    if (decoded?.data) {
      const normalized = normalizeScannedQrPayload(decoded.data);
      if (normalized.valid) return normalized;
    }
  }

  // Pass 2: high-contrast scan for glare/laminated physical ID cards
  for (const region of regions.slice(0, 6)) {
    if (region.width < 24 || region.height < 24) continue;
    const imgData = ctx.getImageData(region.x, region.y, region.width, region.height);
    const contrasted = createHighContrastCopy(imgData);
    const decoded = jsQR(contrasted, imgData.width, imgData.height, {
      inversionAttempts: 'attemptBoth',
    });
    if (decoded?.data) {
      const normalized = normalizeScannedQrPayload(decoded.data);
      if (normalized.valid) return normalized;
    }
  }

  return null;
}

/**
 * Loads a File, Blob, or data URL into an HTMLImageElement safely.
 */
function loadImageFromSource(source: Blob | string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const isBlob = typeof source !== 'string';
    const url = isBlob ? URL.createObjectURL(source) : source;
    const img = new Image();
    img.onload = () => {
      if (isBlob) URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      if (isBlob) URL.revokeObjectURL(url);
      reject(new Error('Could not read the selected image.'));
    };
    img.src = url;
  });
}

/**
 * Runs fast downsampled off-center ID card boundary detection on any HTMLCanvasElement.
 */
function detectBoundsOnCanvas(sourceCanvas: HTMLCanvasElement): DetectedCardBounds {
  const analysisDims = calculateScaledDimensions(sourceCanvas.width, sourceCanvas.height, 180);
  const smallCanvas = document.createElement('canvas');
  smallCanvas.width = analysisDims.width;
  smallCanvas.height = analysisDims.height;
  const sCtx = smallCanvas.getContext('2d', { willReadFrequently: true });
  if (!sCtx) {
    return {
      x: 0,
      y: 0,
      width: 1,
      height: 1,
      confidence: 0,
      detected: false,
      needsRotate90: false,
    };
  }
  sCtx.drawImage(sourceCanvas, 0, 0, smallCanvas.width, smallCanvas.height);
  const imgData = sCtx.getImageData(0, 0, smallCanvas.width, smallCanvas.height);
  return detectIdCardBounds(imgData.data, smallCanvas.width, smallCanvas.height);
}

/**
 * Crops the detected ID card region from sourceCanvas, applies rotation so the output is
 * crisp upright portrait CR80 (540×856), and returns both original-cropped and studio-digitized canvases.
 */
function renderCroppedPortraitCanvases(
  sourceCanvas: HTMLCanvasElement,
  bounds: DetectedCardBounds,
  adjustments: CropAdjustments
): {
  originalCanvas: HTMLCanvasElement;
  digitalCanvas: HTMLCanvasElement;
} {
  const rect = applyCropAdjustments(bounds, adjustments);
  const sx = Math.max(0, Math.round(rect.x * sourceCanvas.width));
  const sy = Math.max(0, Math.round(rect.y * sourceCanvas.height));
  const sw = Math.max(16, Math.min(sourceCanvas.width - sx, Math.round(rect.width * sourceCanvas.width)));
  const sh = Math.max(16, Math.min(sourceCanvas.height - sy, Math.round(rect.height * sourceCanvas.height)));

  // Output is ALWAYS upright portrait CR80 (540 × 856)
  const originalCanvas = document.createElement('canvas');
  originalCanvas.width = DIGITAL_PORTRAIT_WIDTH;
  originalCanvas.height = DIGITAL_PORTRAIT_HEIGHT;
  const ctx = originalCanvas.getContext('2d', { willReadFrequently: true });

  if (ctx) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, originalCanvas.width, originalCanvas.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const rot = adjustments.rotationDeg;
    ctx.save();
    ctx.translate(originalCanvas.width / 2, originalCanvas.height / 2);
    if (rot !== 0) {
      ctx.rotate((rot * Math.PI) / 180);
    }

    const rotatedQuarter = rot === 90 || rot === 270;
    const drawW = rotatedQuarter ? originalCanvas.height : originalCanvas.width;
    const drawH = rotatedQuarter ? originalCanvas.width : originalCanvas.height;

    // Cover-fit the cropped card cleanly into the exact portrait CR80 frame
    const srcAspect = sw / sh;
    const dstAspect = drawW / drawH;
    let finalW = drawW;
    let finalH = drawH;
    if (srcAspect > dstAspect) {
      finalW = drawH * srcAspect;
    } else {
      finalH = drawW / srcAspect;
    }

    ctx.drawImage(sourceCanvas, sx, sy, sw, sh, -finalW / 2, -finalH / 2, finalW, finalH);
    ctx.restore();
  }

  // Create digitized studio-enhanced clone
  const digitalCanvas = document.createElement('canvas');
  digitalCanvas.width = DIGITAL_PORTRAIT_WIDTH;
  digitalCanvas.height = DIGITAL_PORTRAIT_HEIGHT;
  const dCtx = digitalCanvas.getContext('2d', { willReadFrequently: true });
  if (dCtx && ctx) {
    const rawPixels = ctx.getImageData(0, 0, originalCanvas.width, originalCanvas.height);
    const enhanced = enhanceDigitalIdPixels(rawPixels.data, originalCanvas.width, originalCanvas.height);
    const outImgData = dCtx.createImageData(originalCanvas.width, originalCanvas.height);
    outImgData.data.set(enhanced);
    dCtx.putImageData(outImgData, 0, 0);
  }

  return { originalCanvas, digitalCanvas };
}

function exportCompactJpeg(canvas: HTMLCanvasElement, maxChars = 190_000): string {
  let dataUrl = canvas.toDataURL('image/jpeg', 0.85);
  if (dataUrl.length > maxChars) {
    dataUrl = canvas.toDataURL('image/jpeg', 0.72);
  }
  return dataUrl;
}

/**
 * Shared on-device pipeline for BOTH Camera Capture AND Upload ID Photo:
 * 1) Automatically detects the School ID card (even when off-center or rotated).
 * 2) Auto-crops & aligns it to crisp portrait CR80 dimensions (540×856).
 * 3) Applies Digital ID studio enhancement (auto white-balance, brightness, sharpness).
 * 4) Extracts any embedded QR code from both raw and cropped passes.
 */
function runAutoCropAndDigitizePipeline(
  sourceCanvas: HTMLCanvasElement
): ProcessedSchoolIdResult {
  // Detect card boundaries automatically (works even when off-center!)
  const bounds = detectBoundsOnCanvas(sourceCanvas);
  const initialRotation: 0 | 90 | 180 | 270 = bounds.needsRotate90 ? 90 : 0;

  const { originalCanvas, digitalCanvas } = renderCroppedPortraitCanvases(
    sourceCanvas,
    bounds,
    { zoom: 1, offsetX: 0, offsetY: 0, rotationDeg: initialRotation }
  );

  // Extract QR: try cropped high-contrast portrait card first (faster & sharper), then full frame
  const qr = detectQrFromCanvas(digitalCanvas) ?? detectQrFromCanvas(sourceCanvas);

  // Keep a modest raw source copy in memory (not saved to localStorage) for instant manual re-crop/rotate
  const rawDims = calculateScaledDimensions(sourceCanvas.width, sourceCanvas.height, 960);
  const rawCanvas = document.createElement('canvas');
  rawCanvas.width = rawDims.width;
  rawCanvas.height = rawDims.height;
  const rCtx = rawCanvas.getContext('2d');
  if (rCtx) {
    rCtx.drawImage(sourceCanvas, 0, 0, rawCanvas.width, rawCanvas.height);
  }

  return {
    digitalDataUrl: exportCompactJpeg(digitalCanvas),
    originalCroppedDataUrl: exportCompactJpeg(originalCanvas),
    rawSourceDataUrl: rawCanvas.toDataURL('image/jpeg', 0.82),
    bounds,
    autoCropped: bounds.detected,
    appliedRotation: initialRotation,
    qr,
  };
}

/**
 * Re-crops & re-digitizes the already-loaded raw capture/upload when the user taps
 * Rotate 90° or tweaks manual crop zoom/pan — runs in <25ms on-device.
 */
export async function recropSchoolIdFromRaw(
  rawSourceDataUrl: string,
  bounds: DetectedCardBounds,
  adjustments: CropAdjustments
): Promise<{ digitalDataUrl: string; originalCroppedDataUrl: string }> {
  const img = await loadImageFromSource(rawSourceDataUrl);
  const sourceCanvas = document.createElement('canvas');
  sourceCanvas.width = img.naturalWidth || img.width;
  sourceCanvas.height = img.naturalHeight || img.height;
  const ctx = sourceCanvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas unavailable');
  }
  ctx.drawImage(img, 0, 0);

  const { originalCanvas, digitalCanvas } = renderCroppedPortraitCanvases(
    sourceCanvas,
    bounds,
    adjustments
  );

  return {
    digitalDataUrl: exportCompactJpeg(digitalCanvas),
    originalCroppedDataUrl: exportCompactJpeg(originalCanvas),
  };
}

/**
 * Processes an uploaded school ID photo file strictly on-device:
 * Auto-detects off-center card -> crops to Portrait CR80 -> digitizes -> extracts QR.
 */
export async function processUploadedSchoolIdFile(
  file: Blob
): Promise<ProcessedSchoolIdResult> {
  const img = await loadImageFromSource(file);
  const scanDims = calculateScaledDimensions(
    img.naturalWidth || img.width,
    img.naturalHeight || img.height,
    1400
  );

  const scanCanvas = document.createElement('canvas');
  scanCanvas.width = scanDims.width;
  scanCanvas.height = scanDims.height;
  const ctx = scanCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Canvas rendering is unavailable in this browser.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, scanCanvas.width, scanCanvas.height);
  ctx.drawImage(img, 0, 0, scanCanvas.width, scanCanvas.height);

  return runAutoCropAndDigitizePipeline(scanCanvas);
}

/**
 * Extracts only the QR code from an uploaded Back-of-ID photo without altering the front ID image.
 */
export async function extractQrFromUploadedFile(file: Blob): Promise<NormalizedQrResult | null> {
  const img = await loadImageFromSource(file);
  const scanDims = calculateScaledDimensions(
    img.naturalWidth || img.width,
    img.naturalHeight || img.height,
    1400
  );
  const canvas = document.createElement('canvas');
  canvas.width = scanDims.width;
  canvas.height = scanDims.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return detectQrFromCanvas(canvas);
}

/**
 * Captures the current live video frame from the portrait camera viewfinder,
 * automatically detects & crops the School ID (even if off-center!), digitizes it,
 * and extracts any embedded QR code.
 */
export function captureSchoolIdFromVideo(video: HTMLVideoElement): ProcessedSchoolIdResult {
  const rawW = video.videoWidth || 720;
  const rawH = video.videoHeight || 1280;
  const scanDims = calculateScaledDimensions(rawW, rawH, 1280);

  const canvas = document.createElement('canvas');
  canvas.width = scanDims.width;
  canvas.height = scanDims.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Unable to capture frame from camera.');
  }
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

  return runAutoCropAndDigitizePipeline(canvas);
}

/**
 * Lightweight live frame QR scan while the camera viewfinder is active.
 * Uses a compact 540px frame so the camera preview remains smooth 60fps on mobile devices.
 */
export function scanLiveVideoFrameForQr(
  video: HTMLVideoElement,
  scratchCanvas: HTMLCanvasElement
): NormalizedQrResult | null {
  if (video.readyState < 2 || !video.videoWidth || !video.videoHeight) return null;
  const dims = calculateScaledDimensions(video.videoWidth, video.videoHeight, 540);
  if (scratchCanvas.width !== dims.width || scratchCanvas.height !== dims.height) {
    scratchCanvas.width = dims.width;
    scratchCanvas.height = dims.height;
  }
  const ctx = scratchCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(video, 0, 0, dims.width, dims.height);

  const imgData = ctx.getImageData(0, 0, dims.width, dims.height);
  const decoded = jsQR(imgData.data, imgData.width, imgData.height, {
    inversionAttempts: 'dontInvert',
  });
  if (!decoded?.data) return null;
  const normalized = normalizeScannedQrPayload(decoded.data);
  return normalized.valid ? normalized : null;
}
