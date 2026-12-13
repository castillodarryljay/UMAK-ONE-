import jsQR from 'jsqr';
import {
  buildScanRegions,
  calculateScaledDimensions,
  normalizeScannedQrPayload,
  type NormalizedQrResult,
} from './virtualIdScanner';

export interface ProcessedSchoolIdResult {
  imageDataUrl: string;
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
    const boosted = lum < 128 ? Math.max(0, lum * 0.72) : Math.min(255, 128 + (lum - 128) * 1.45);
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
 * Loads a File or Blob into an HTMLImageElement safely and revokes object URLs after draw.
 */
function loadImageFromBlob(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read the selected image file.'));
    };
    img.src = objectUrl;
  });
}

/**
 * Compresses a canvas cleanly to fit comfortably inside browser localStorage
 * while keeping school ID text crisp and legible.
 */
function exportCompressedIdDataUrl(sourceCanvas: HTMLCanvasElement): string {
  const previewDims = calculateScaledDimensions(sourceCanvas.width, sourceCanvas.height, 920);
  const outCanvas = document.createElement('canvas');
  outCanvas.width = previewDims.width;
  outCanvas.height = previewDims.height;

  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) {
    return sourceCanvas.toDataURL('image/jpeg', 0.8);
  }
  outCtx.fillStyle = '#0B1F4B';
  outCtx.fillRect(0, 0, outCanvas.width, outCanvas.height);
  outCtx.drawImage(sourceCanvas, 0, 0, outCanvas.width, outCanvas.height);

  // Adaptive quality so each saved ID image stays compact (~90-180 KB) for localStorage safety
  let dataUrl = outCanvas.toDataURL('image/jpeg', 0.82);
  if (dataUrl.length > 260_000) {
    dataUrl = outCanvas.toDataURL('image/jpeg', 0.68);
  }
  return dataUrl;
}

/**
 * Processes an uploaded school ID photo file strictly on-device:
 * 1) Scans at high resolution (up to 1400px) to extract any embedded QR code.
 * 2) Produces a crisp compressed data URL for local-only Virtual ID display.
 */
export async function processUploadedSchoolIdFile(
  file: Blob
): Promise<ProcessedSchoolIdResult> {
  const img = await loadImageFromBlob(file);
  const scanDims = calculateScaledDimensions(img.naturalWidth || img.width, img.naturalHeight || img.height, 1400);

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

  const qr = detectQrFromCanvas(scanCanvas);
  const imageDataUrl = exportCompressedIdDataUrl(scanCanvas);

  return { imageDataUrl, qr };
}

/**
 * Captures the current live video frame from the camera viewfinder, scans for a QR code,
 * and returns the compressed Virtual ID photo + decoded QR payload.
 */
export function captureSchoolIdFromVideo(
  video: HTMLVideoElement
): ProcessedSchoolIdResult {
  const rawW = video.videoWidth || 1280;
  const rawH = video.videoHeight || 720;
  const scanDims = calculateScaledDimensions(rawW, rawH, 1280);

  const canvas = document.createElement('canvas');
  canvas.width = scanDims.width;
  canvas.height = scanDims.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Unable to capture frame from camera.');
  }
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

  const qr = detectQrFromCanvas(canvas);
  const imageDataUrl = exportCompressedIdDataUrl(canvas);
  return { imageDataUrl, qr };
}

/**
 * Lightweight live frame QR scan while the camera viewfinder is active.
 */
export function scanLiveVideoFrameForQr(
  video: HTMLVideoElement,
  scratchCanvas: HTMLCanvasElement
): NormalizedQrResult | null {
  if (video.readyState < 2 || !video.videoWidth || !video.videoHeight) return null;
  const dims = calculateScaledDimensions(video.videoWidth, video.videoHeight, 720);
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
