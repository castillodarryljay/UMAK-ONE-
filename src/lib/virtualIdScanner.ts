import QRCode from 'qrcode';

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
    { label: 'right-half', x: rightX, y: 0, width: halfW, height: h },
    { label: 'left-half', x: 0, y: 0, width: halfW, height: h },
  ];
}
