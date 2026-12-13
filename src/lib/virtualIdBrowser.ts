import jsQR from 'jsqr';
import {
  DEFAULT_UMAK_PORTRAIT_BOX,
  detectUmakPortraitBox,
} from './umakIdPortrait';
import type { NormalizedBox } from './umakIdPreset';
import {
  buildScanRegions,
  calculateScaledDimensions,
  computeVisibleCoverCrop,
  detectIdCardBounds,
  enhanceDigitalIdPixels,
  normalizeScannedQrPayload,
  PORTRAIT_ID_ASPECT,
  quadFromRect,
  warpQuadToPortraitPixels,
  type CardQuad,
  type DetectedCardBounds,
  type NormalizedQrResult,
} from './virtualIdScanner';

/** Target digital portrait CR80 output dimensions (crisp text + fast storage ~55-95 KB) */
const DIGITAL_PORTRAIT_WIDTH = 540;
const DIGITAL_PORTRAIT_HEIGHT = Math.round(DIGITAL_PORTRAIT_WIDTH / PORTRAIT_ID_ASPECT); // 856px

export interface ProcessedSchoolIdResult {
  /** Auto-cropped, perspective-straightened & studio-enhanced portrait Digital ID image */
  digitalDataUrl: string;
  /** Auto-cropped & perspective-straightened portrait ID image without studio filter */
  originalCroppedDataUrl: string;
  /** Lightweight raw source image kept in sheet memory for interactive 4-corner adjustment & rotation */
  rawSourceDataUrl: string;
  /** Width / height aspect ratio of rawSourceDataUrl for accurate corner-editor overlay */
  rawSourceAspect: number;
  /** Detected card bounding box & 4-corner quad */
  bounds: DetectedCardBounds;
  /** Active 4-corner quad (normalized [0..1]) */
  quad: CardQuad;
  /** True when the ID card was automatically located & cropped from its background */
  autoCropped: boolean;
  /** Initial rotation applied to ensure upright portrait orientation */
  appliedRotation: 0 | 90 | 180 | 270;
  /** Decoded physical School ID QR code if detected on this image */
  qr: NormalizedQrResult | null;
  /** Normalized 1x1 student portrait frame detected inside originalCroppedDataUrl / digitalDataUrl */
  portraitBox: NormalizedBox;
  /** True when the dark rectangular 1x1 portrait border was confidently located on-device */
  portraitDetected: boolean;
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
 * Runs fast downsampled off-center ID card boundary & 4-corner detection on any HTMLCanvasElement.
 */
function detectBoundsOnCanvas(sourceCanvas: HTMLCanvasElement): DetectedCardBounds {
  const analysisDims = calculateScaledDimensions(sourceCanvas.width, sourceCanvas.height, 200);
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
      quad: quadFromRect(0, 0, 1, 1),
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
 * Perspective-unwarps `quad` from `sourceCanvas` into an upright portrait CR80 canvas (540×856)
 * using exact bilinear homography, returning both the clean cropped original and studio-digitized versions.
 */
function renderWarpedPortraitCanvases(
  sourceCanvas: HTMLCanvasElement,
  quad: CardQuad,
  rotationDeg: 0 | 90 | 180 | 270
): {
  originalCanvas: HTMLCanvasElement;
  digitalCanvas: HTMLCanvasElement;
} {
  const srcCtx = sourceCanvas.getContext('2d', { willReadFrequently: true });
  const originalCanvas = document.createElement('canvas');
  originalCanvas.width = DIGITAL_PORTRAIT_WIDTH;
  originalCanvas.height = DIGITAL_PORTRAIT_HEIGHT;
  const oCtx = originalCanvas.getContext('2d', { willReadFrequently: true });

  const digitalCanvas = document.createElement('canvas');
  digitalCanvas.width = DIGITAL_PORTRAIT_WIDTH;
  digitalCanvas.height = DIGITAL_PORTRAIT_HEIGHT;
  const dCtx = digitalCanvas.getContext('2d', { willReadFrequently: true });

  if (srcCtx && oCtx && dCtx) {
    const srcImg = srcCtx.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);
    const warpedRgba = warpQuadToPortraitPixels(
      srcImg.data,
      sourceCanvas.width,
      sourceCanvas.height,
      quad,
      DIGITAL_PORTRAIT_WIDTH,
      DIGITAL_PORTRAIT_HEIGHT,
      rotationDeg
    );

    const origImgData = oCtx.createImageData(DIGITAL_PORTRAIT_WIDTH, DIGITAL_PORTRAIT_HEIGHT);
    origImgData.data.set(warpedRgba);
    oCtx.putImageData(origImgData, 0, 0);

    const enhancedRgba = enhanceDigitalIdPixels(
      warpedRgba,
      DIGITAL_PORTRAIT_WIDTH,
      DIGITAL_PORTRAIT_HEIGHT
    );
    const digImgData = dCtx.createImageData(DIGITAL_PORTRAIT_WIDTH, DIGITAL_PORTRAIT_HEIGHT);
    digImgData.data.set(enhancedRgba);
    dCtx.putImageData(digImgData, 0, 0);
  }

  return { originalCanvas, digitalCanvas };
}

function exportCompactJpeg(canvas: HTMLCanvasElement, maxChars = 190_000): string {
  let dataUrl = canvas.toDataURL('image/jpeg', 0.86);
  if (dataUrl.length > maxChars) {
    dataUrl = canvas.toDataURL('image/jpeg', 0.74);
  }
  return dataUrl;
}

/**
 * Shared on-device pipeline for BOTH Camera Capture AND Upload ID Photo:
 * 1) Automatically detects the School ID card & its 4 corners (even off-center, tilted, or sideways).
 * 2) Perspective-unwarps & aligns it to crisp upright portrait CR80 dimensions (540×856).
 * 3) Applies Digital ID studio enhancement (auto white-balance, brightness, sharpness).
 * 4) Extracts any embedded QR code from both digitized cropped card and full frame.
 */
function runAutoCropAndDigitizePipeline(
  sourceCanvas: HTMLCanvasElement
): ProcessedSchoolIdResult {
  const bounds = detectBoundsOnCanvas(sourceCanvas);
  const initialRotation: 0 | 90 | 180 | 270 = bounds.needsRotate90 ? 90 : 0;

  const { originalCanvas, digitalCanvas } = renderWarpedPortraitCanvases(
    sourceCanvas,
    bounds.quad,
    initialRotation
  );

  // Extract QR: try cropped & perspective-straightened card first (much easier for jsQR!), then full frame
  const qr = detectQrFromCanvas(digitalCanvas) ?? detectQrFromCanvas(sourceCanvas);

  // Detect the exact dark-bordered 1x1 student portrait frame inside the straightened upright card
  const origCtx = originalCanvas.getContext('2d', { willReadFrequently: true });
  let portraitBox: NormalizedBox = { ...DEFAULT_UMAK_PORTRAIT_BOX };
  let portraitDetected = false;
  if (origCtx) {
    const origData = origCtx.getImageData(0, 0, originalCanvas.width, originalCanvas.height);
    const detected = detectUmakPortraitBox(
      origData.data,
      originalCanvas.width,
      originalCanvas.height
    );
    portraitBox = detected.box;
    portraitDetected = detected.detected;
  }

  // Keep a crisp raw source copy in memory (not persisted to localStorage) for instant 4-corner dragging & rotation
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
    rawSourceDataUrl: rawCanvas.toDataURL('image/jpeg', 0.84),
    rawSourceAspect: rawCanvas.width / Math.max(1, rawCanvas.height),
    bounds,
    quad: bounds.quad,
    autoCropped: bounds.detected,
    appliedRotation: initialRotation,
    qr,
    portraitBox,
    portraitDetected,
  };
}

/**
 * Re-warps & re-digitizes the raw capture/upload cleanly whenever the user drags any of the
 * 4 corner handles or taps Rotate 90° — runs in ~15ms on-device and also retries QR detection.
 */
export async function recropSchoolIdFromQuad(
  rawSourceDataUrl: string,
  quad: CardQuad,
  rotationDeg: 0 | 90 | 180 | 270,
  shouldScanQr = false
): Promise<{
  digitalDataUrl: string;
  originalCroppedDataUrl: string;
  qr: NormalizedQrResult | null;
  portraitBox: NormalizedBox;
  portraitDetected: boolean;
}> {
  const img = await loadImageFromSource(rawSourceDataUrl);
  const sourceCanvas = document.createElement('canvas');
  sourceCanvas.width = img.naturalWidth || img.width;
  sourceCanvas.height = img.naturalHeight || img.height;
  const ctx = sourceCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Canvas unavailable');
  }
  ctx.drawImage(img, 0, 0);

  const { originalCanvas, digitalCanvas } = renderWarpedPortraitCanvases(
    sourceCanvas,
    quad,
    rotationDeg
  );

  const qr = shouldScanQr ? detectQrFromCanvas(digitalCanvas) : null;
  const origCtx = originalCanvas.getContext('2d', { willReadFrequently: true });
  let portraitBox: NormalizedBox = { ...DEFAULT_UMAK_PORTRAIT_BOX };
  let portraitDetected = false;
  if (origCtx) {
    const origData = origCtx.getImageData(0, 0, originalCanvas.width, originalCanvas.height);
    const detected = detectUmakPortraitBox(
      origData.data,
      originalCanvas.width,
      originalCanvas.height
    );
    portraitBox = detected.box;
    portraitDetected = detected.detected;
  }

  return {
    digitalDataUrl: exportCompactJpeg(digitalCanvas),
    originalCroppedDataUrl: exportCompactJpeg(originalCanvas),
    qr,
    portraitBox,
    portraitDetected,
  };
}

/**
 * Processes an uploaded school ID photo file strictly on-device:
 * Auto-detects off-center/tilted card -> perspective-unwarps to Portrait CR80 -> digitizes -> extracts QR.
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
 * Captures the visible portrait camera viewfinder region (matching `object-cover` so unseen
 * landscape sensor clutter never breaks detection or wrongly rotates the ID!), then runs the
 * unified off-center auto-crop, perspective unwarp, digitalization, and QR extraction pipeline.
 */
export function captureSchoolIdFromVideo(video: HTMLVideoElement): ProcessedSchoolIdResult {
  const rawW = video.videoWidth || 720;
  const rawH = video.videoHeight || 1280;
  const viewW = video.clientWidth || 250;
  const viewH = video.clientHeight || Math.round(250 / PORTRAIT_ID_ASPECT);

  const visible = computeVisibleCoverCrop(rawW, rawH, viewW, viewH);
  const scanDims = calculateScaledDimensions(visible.sw, visible.sh, 1280);

  const canvas = document.createElement('canvas');
  canvas.width = scanDims.width;
  canvas.height = scanDims.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Unable to capture frame from camera.');
  }
  ctx.drawImage(
    video,
    visible.sx,
    visible.sy,
    visible.sw,
    visible.sh,
    0,
    0,
    canvas.width,
    canvas.height
  );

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

/**
 * Converts any uploaded image Blob/File into a compact JPEG data URL suitable for
 * fast local portrait display or transient server-side UMak ID text extraction.
 */
export async function fileToCompactDataUrl(
  file: Blob,
  maxDim = 1280,
  quality = 0.84
): Promise<string> {
  const img = await loadImageFromSource(file);
  const dims = calculateScaledDimensions(
    img.naturalWidth || img.width,
    img.naturalHeight || img.height,
    maxDim
  );
  const canvas = document.createElement('canvas');
  canvas.width = dims.width;
  canvas.height = dims.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas unavailable.');
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', quality);
}

/**
 * Crops the student's 1x1 portrait headshot from a captured/uploaded UMak ID image
 * using the detected normalized bounding box (or the standard UMak ID portrait zone fallback).
 */
export async function cropPortraitPhotoFromDataUrl(
  sourceDataUrl: string,
  box: { x: number; y: number; width: number; height: number } | null,
  exactFrameFit = false
): Promise<string> {
  const img = await loadImageFromSource(sourceDataUrl);
  const naturalW = img.naturalWidth || img.width;
  const naturalH = img.naturalHeight || img.height;

  // Fallback to calibrated vertical UMak ID 1x1 photo slot if box wasn't provided
  const target = box ?? DEFAULT_UMAK_PORTRAIT_BOX;

  const sx = Math.max(0, Math.round(target.x * naturalW));
  const sy = Math.max(0, Math.round(target.y * naturalH));
  const sw = Math.max(24, Math.min(naturalW - sx, Math.round(target.width * naturalW)));
  const sh = Math.max(24, Math.min(naturalH - sy, Math.round(target.height * naturalH)));

  // Export crisp, exact 1:1 square portrait (320x320px, ~18-30 KB) matching the UMak ID template box
  const outW = 320;
  const outH = 320;
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas unavailable.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, outW, outH);

  let cropX = sx;
  let cropY = sy;
  let cropW = sw;
  let cropH = sh;

  // When locked onto all 4 physical borders of the 1x1 photo square on a slightly stretched card warp,
  // mapping the exact detected frame to 320x320 restores true 1:1 proportions without slicing head or shoulders!
  if (!exactFrameFit) {
    const srcRatio = sw / sh;
    const dstRatio = outW / outH;
    if (srcRatio > dstRatio) {
      cropW = Math.round(sh * dstRatio);
      cropX = sx + Math.round((sw - cropW) / 2);
    } else {
      cropH = Math.round(sw / dstRatio);
      cropY = sy + Math.round((sh - cropH) * 0.08);
    }
  }

  ctx.filter = 'contrast(1.04) saturate(1.05) brightness(1.03)';
  ctx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, outW, outH);
  ctx.filter = 'none';

  return canvas.toDataURL('image/jpeg', 0.88);
}

export interface ServerFrontExtractResponse {
  ok: true;
  side: 'front';
  extracted: {
    fullName: string;
    studentNumber: string;
    collegeAcronym: string;
    collegeFullName: string;
    program: string;
    photoBox: { x: number; y: number; width: number; height: number } | null;
  };
}

export interface ServerBackExtractResponse {
  ok: true;
  side: 'back';
  extracted: {
    emergencyName: string;
    emergencyAddress: string;
    emergencyContact: string;
  };
}

export type ServerExtractFailure = {
  ok: false;
  error: string;
};

/**
 * Calls the server-side transient UMak ID extractor (`POST /api/id-extract`) to automatically
 * read student details and the 1x1 portrait region from a captured or uploaded UMak ID photo.
 */
export async function extractUmakIdFromServer(
  imageDataUrl: string,
  side: 'front'
): Promise<ServerFrontExtractResponse | ServerExtractFailure>;
export async function extractUmakIdFromServer(
  imageDataUrl: string,
  side: 'back'
): Promise<ServerBackExtractResponse | ServerExtractFailure>;
export async function extractUmakIdFromServer(
  imageDataUrl: string,
  side: 'front' | 'back'
): Promise<ServerFrontExtractResponse | ServerBackExtractResponse | ServerExtractFailure> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      ok: false,
      error: 'Offline mode — fill in or verify your UMak ID details below.',
    };
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 30000);

  try {
    const res = await fetch('/api/id-extract', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageDataUrl, side }),
      signal: controller.signal,
    });
    const data = (await res.json().catch(() => null)) as
      | (ServerFrontExtractResponse | ServerBackExtractResponse)
      | { error?: string }
      | null;

    if (!res.ok || !data || !('ok' in data) || !data.ok) {
      return {
        ok: false,
        error:
          (data && 'error' in data && data.error) ||
          'Auto-read was unavailable. You can review and edit your details below.',
      };
    }

    return data;
  } catch (err) {
    const isAbort = err instanceof DOMException && err.name === 'AbortError';
    return {
      ok: false,
      error: isAbort
        ? 'ID reading took too long. You can edit your details manually below.'
        : 'Could not reach auto-extractor right now. You can edit your details manually below.',
    };
  } finally {
    window.clearTimeout(timeout);
  }
}

