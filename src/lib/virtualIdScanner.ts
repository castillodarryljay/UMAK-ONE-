import QRCode from 'qrcode';
import { KNOWN_UMAK_COLLEGES, resolveCollegeFromAcronym } from './umakIdPreset';

/** Official CR80 vertical School ID aspect ratio (54mm × 85.6mm ≈ 0.6308) */
export const PORTRAIT_ID_ASPECT = 54 / 85.6;

export interface ScanRegion {
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export type QrExtractedField = 'studentNumber' | 'fullName' | 'college' | 'program' | 'email';

export interface ParsedQrStudentDetails {
  studentNumber: string | null;
  fullName: string | null;
  collegeAcronym: string | null;
  collegeFullName: string | null;
  program: string | null;
  email: string | null;
  extractedFields: QrExtractedField[];
  /** True when the QR is valid but carries only an encrypted/opaque token or portal URL with no readable student details */
  isOpaqueOrEncrypted: boolean;
}

export interface NormalizedQrResult {
  valid: boolean;
  payload: string;
  maskedPreview: string;
  extractedStudentNumber: string | null;
  parsedDetails: ParsedQrStudentDetails;
}

export interface QrMatrixSvgData {
  size: number;
  path: string;
  isRealQr: boolean;
}

export interface Point2D {
  /** Normalized X coordinate [0..1] */
  x: number;
  /** Normalized Y coordinate [0..1] */
  y: number;
}

export interface CardQuad {
  tl: Point2D;
  tr: Point2D;
  br: Point2D;
  bl: Point2D;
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
  /** Exact 4-corner quadrilateral (supports perspective-skewed / tilted cards) */
  quad: CardQuad;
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

export function quadFromRect(x: number, y: number, width: number, height: number): CardQuad {
  const x1 = Math.max(0, Math.min(1, x));
  const y1 = Math.max(0, Math.min(1, y));
  const x2 = Math.max(x1, Math.min(1, x + width));
  const y2 = Math.max(y1, Math.min(1, y + height));
  return {
    tl: { x: x1, y: y1 },
    tr: { x: x2, y: y1 },
    br: { x: x2, y: y2 },
    bl: { x: x1, y: y2 },
  };
}

export function boundsFromQuad(quad: CardQuad): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  const xs = [quad.tl.x, quad.tr.x, quad.br.x, quad.bl.x];
  const ys = [quad.tl.y, quad.tr.y, quad.br.y, quad.bl.y];
  const minX = Math.max(0, Math.min(...xs));
  const maxX = Math.min(1, Math.max(...xs));
  const minY = Math.max(0, Math.min(...ys));
  const maxY = Math.min(1, Math.max(...ys));
  return {
    x: minX,
    y: minY,
    width: Math.max(0.05, maxX - minX),
    height: Math.max(0.05, maxY - minY),
  };
}

/**
 * Computes the exact source video rectangle visible inside an `object-cover` viewfinder container
 * so capturing from a live camera matches what the user framed on screen (eliminating off-screen
 * landscape clutter and accidental 90° rotation on desktop/Android cameras).
 */
export function computeVisibleCoverCrop(
  videoWidth: number,
  videoHeight: number,
  containerWidth: number,
  containerHeight: number
): { sx: number; sy: number; sw: number; sh: number } {
  const vw = Math.max(1, Math.round(videoWidth));
  const vh = Math.max(1, Math.round(videoHeight));
  const cw = Math.max(1, containerWidth);
  const ch = Math.max(1, containerHeight);

  const videoAspect = vw / vh;
  const containerAspect = cw / ch;

  if (Math.abs(videoAspect - containerAspect) < 0.02) {
    return { sx: 0, sy: 0, sw: vw, sh: vh };
  }

  if (videoAspect > containerAspect) {
    // Video is wider than portrait container (e.g., 16:9 or 4:3 sensor inside portrait box)
    const visibleW = Math.round(vh * containerAspect);
    // Keep a gentle 8% horizontal breathing room while remaining strictly portrait
    const paddedW = Math.min(vw, Math.round(visibleW * 1.08), Math.round(vh * 0.85));
    const sw = Math.max(visibleW, paddedW);
    const sx = Math.max(0, Math.round((vw - sw) / 2));
    return { sx, sy: 0, sw: Math.min(vw - sx, sw), sh: vh };
  }

  // Video is taller than container
  const visibleH = Math.round(vw / containerAspect);
  const paddedH = Math.min(vh, Math.round(visibleH * 1.06));
  const sh = Math.max(visibleH, paddedH);
  const sy = Math.max(0, Math.round((vh - sh) / 2));
  return { sx: 0, sy, sw: vw, sh: Math.min(vh - sy, sh) };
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

const QR_PROGRAM_RE =
  /\b(BACHELOR|ASSOCIATE|MASTER|DOCTOR|JURIS\s+DOCTOR|DIPLOMA|BSBA|BSCS|BSIT|BSIS|BSN|BSP|BSA|BSMA|BSHM|BSTM|BSESS|BSSW|BSDRM|BSED|BEED|BMMA|B\.?S\.?\s+[A-Z]|B\.?A\.?\s+[A-Z]|SENIOR\s+HIGH|STEM|ABM|HUMSS|TVL)\b/i;

const QR_EMAIL_RE = /\b([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/;

function matchCollegeInText(value: string): { acronym: string; fullName: string } | null {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 120) return null;
  const upperCompact = trimmed.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (upperCompact in KNOWN_UMAK_COLLEGES) {
    return resolveCollegeFromAcronym(upperCompact);
  }
  const lower = trimmed.toLowerCase();
  for (const [code, full] of Object.entries(KNOWN_UMAK_COLLEGES)) {
    if (full.toLowerCase() === lower || (lower.length >= 12 && full.toLowerCase().includes(lower))) {
      return { acronym: code, fullName: full };
    }
  }
  // Check standalone college acronym token inside a short phrase (e.g. "College: COS")
  const tokens = trimmed
    .toUpperCase()
    .replace(/[^A-Z\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  for (const tok of tokens) {
    if (tok in KNOWN_UMAK_COLLEGES && tok.length >= 3) {
      return resolveCollegeFromAcronym(tok);
    }
  }
  return null;
}

function cleanHumanNameCandidate(raw: string): string | null {
  const cleaned = raw
    .replace(/\s+/g, ' ')
    .replace(/^["']|["']$/g, '')
    .trim();
  if (!cleaned || cleaned.length < 4 || cleaned.length > 80) return null;
  if (/https?:\/\/|@|\d{3,}|[{}[\]|;=_/\\]/.test(cleaned)) return null;
  if (QR_PROGRAM_RE.test(cleaned)) return null;
  if (matchCollegeInText(cleaned)) return null;
  if (/^(UMAK|UNIVERSITY OF MAKATI|STUDENT|ACTIVE|VALID|VERIFIED|TRUE|FALSE)$/i.test(cleaned)) {
    return null;
  }
  // Normalize "SURNAME, GIVEN NAME" -> "GIVEN NAME SURNAME"
  const commaParts = cleaned.split(',').map((p) => p.trim()).filter(Boolean);
  const formatted =
    commaParts.length === 2 && !/\d/.test(cleaned)
      ? `${commaParts[1]} ${commaParts[0]}`
      : cleaned;
  const words = formatted.split(/\s+/).filter(Boolean);
  if (words.length < 2 || words.length > 6) return null;
  if (!words.every((w) => /^[A-Za-zÀ-ÖØ-öø-ÿ.'-]+$/.test(w))) return null;
  return formatted.slice(0, 80);
}

/**
 * Automatically extracts any readable student details (Student Number, Full Name,
 * College/School/Institute, Degree Program, Email) embedded inside a scanned ID QR payload.
 * Supports JSON, URL query parameters, vCard, Key-Value lines, and delimited strings.
 * Honestly flags encrypted/opaque university verification QR tokens when no personal fields exist.
 */
export function parseStudentDetailsFromQrPayload(raw: string): ParsedQrStudentDetails {
  const trimmed = raw.trim().slice(0, 1024);
  const empty: ParsedQrStudentDetails = {
    studentNumber: null,
    fullName: null,
    collegeAcronym: null,
    collegeFullName: null,
    program: null,
    email: null,
    extractedFields: [],
    isOpaqueOrEncrypted: false,
  };
  if (!trimmed) return empty;

  let studentNumber: string | null = extractStudentNumberFromQr(trimmed);
  let fullName: string | null = null;
  let collegeAcronym: string | null = null;
  let collegeFullName: string | null = null;
  let program: string | null = null;
  let email: string | null = QR_EMAIL_RE.exec(trimmed)?.[1]?.toLowerCase() ?? null;

  const setCollege = (val: string | null | undefined) => {
    if (!val || collegeAcronym) return;
    const matched = matchCollegeInText(val);
    if (matched) {
      collegeAcronym = matched.acronym;
      collegeFullName = matched.fullName;
    }
  };

  const setProgram = (val: string | null | undefined) => {
    if (!val || program) return;
    const clean = val.replace(/\s+/g, ' ').trim().slice(0, 120);
    if (clean.length >= 3 && !/https?:\/\//i.test(clean)) {
      program = clean;
    }
  };

  const setName = (val: string | null | undefined) => {
    if (!val || fullName) return;
    const clean = cleanHumanNameCandidate(val);
    if (clean) fullName = clean;
  };

  // 1. JSON payload
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const obj = JSON.parse(trimmed) as Record<string, unknown>;
      if (obj && typeof obj === 'object') {
        const str = (...keys: string[]): string | null => {
          for (const k of keys) {
            const direct = obj[k];
            if (typeof direct === 'string' && direct.trim()) return direct.trim();
            const foundKey = Object.keys(obj).find((ok) => ok.toLowerCase() === k.toLowerCase());
            if (foundKey && typeof obj[foundKey] === 'string' && String(obj[foundKey]).trim()) {
              return String(obj[foundKey]).trim();
            }
          }
          return null;
        };
        const idCandidate = str('studentNumber', 'student_number', 'studentNo', 'student_no', 'studentId', 'student_id', 'id', 'idNumber');
        if (idCandidate && !studentNumber) {
          studentNumber = extractStudentNumberFromQr(idCandidate) ?? idCandidate.toUpperCase().slice(0, 24);
        }
        const first = str('firstName', 'first_name', 'givenName');
        const last = str('lastName', 'last_name', 'surname');
        setName(str('fullName', 'full_name', 'studentName', 'student_name', 'name') ?? (first && last ? `${first} ${last}` : null));
        setCollege(str('college', 'collegeAcronym', 'college_acronym', 'collegeName', 'department', 'unit', 'school', 'institute'));
        setProgram(str('program', 'course', 'degree', 'degreeProgram', 'strand'));
        const mail = str('email', 'umakEmail', 'umak_email');
        if (mail && QR_EMAIL_RE.test(mail)) email = mail.toLowerCase();
      }
    } catch {
      // Fall through to text parsers
    }
  }

  // 2. URL query parameters (e.g. https://umak.edu.ph/verify?id=A12551632&name=...&college=COS)
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsedUrl = new URL(trimmed);
      const param = (...keys: string[]): string | null => {
        for (const k of keys) {
          const val = parsedUrl.searchParams.get(k);
          if (val && val.trim()) return val.trim();
        }
        return null;
      };
      const idParam = param('studentNumber', 'student_no', 'student_id', 'id', 'sid');
      if (idParam && !studentNumber) {
        studentNumber = extractStudentNumberFromQr(idParam) ?? idParam.toUpperCase().slice(0, 24);
      }
      setName(param('fullName', 'name', 'student_name', 'student'));
      setCollege(param('college', 'dept', 'department', 'unit', 'school'));
      setProgram(param('program', 'course', 'degree'));
      const mailParam = param('email');
      if (mailParam && QR_EMAIL_RE.test(mailParam)) email = mailParam.toLowerCase();
    } catch {
      // Ignore invalid URL
    }
  }

  // 3. vCard format (FN:, ORG:, TITLE:, EMAIL:)
  if (/BEGIN:VCARD/i.test(trimmed)) {
    const lines = trimmed.split(/\r?\n/);
    for (const line of lines) {
      const fn = /^FN(?:;[^:]*)?:(.+)$/i.exec(line);
      if (fn) setName(fn[1]);
      const org = /^ORG(?:;[^:]*)?:(.+)$/i.exec(line);
      if (org) setCollege(org[1].replace(/;/g, ' '));
      const title = /^TITLE(?:;[^:]*)?:(.+)$/i.exec(line);
      if (title) setProgram(title[1]);
      const mail = /^EMAIL(?:;[^:]*)?:(.+)$/i.exec(line);
      if (mail && QR_EMAIL_RE.test(mail[1])) email = mail[1].trim().toLowerCase();
    }
  }

  // 4. Key-Value lines (e.g. "Name: Renyer Yabut\nCollege: COS\nProgram: BS Psychology")
  const kvLines = trimmed.split(/\r?\n|;/).map((l) => l.trim()).filter(Boolean);
  for (const line of kvLines) {
    const m = /^([A-Za-z\s._-]+?)\s*[:=]\s*(.+)$/.exec(line);
    if (!m) continue;
    const key = m[1].trim().toLowerCase();
    const val = m[2].trim();
    if (/^(student\s*(no|num|number|id)|id\s*(no|num|number)?)$/.test(key) && !studentNumber) {
      studentNumber = extractStudentNumberFromQr(val) ?? val.toUpperCase().slice(0, 24);
    } else if (/^(full\s*name|student\s*name|name)$/.test(key)) {
      setName(val);
    } else if (/^(college|school|institute|department|dept|unit)$/.test(key)) {
      setCollege(val);
    } else if (/^(program|course|degree|strand)$/.test(key)) {
      setProgram(val);
    } else if (/^(email|umak\s*email)$/.test(key) && QR_EMAIL_RE.test(val)) {
      email = val.toLowerCase();
    }
  }

  // 5. Delimited payloads (e.g. "A12551632|RENYER YABUT|CCIS|BS INFORMATION TECHNOLOGY")
  if (!fullName || !collegeAcronym || !program) {
    const delimiter = trimmed.includes('|')
      ? '|'
      : trimmed.includes('\t')
      ? '\t'
      : trimmed.includes(';')
      ? ';'
      : trimmed.includes('\n')
      ? '\n'
      : null;

    if (delimiter) {
      const parts = trimmed.split(delimiter).map((p) => p.trim()).filter(Boolean);
      for (const part of parts) {
        if (!studentNumber) {
          const foundId = extractStudentNumberFromQr(part);
          if (foundId) {
            studentNumber = foundId;
            continue;
          }
        }
        if (extractStudentNumberFromQr(part) && part.length <= 16) continue;
        if (QR_EMAIL_RE.test(part)) {
          if (!email) email = QR_EMAIL_RE.exec(part)![1].toLowerCase();
          continue;
        }
        if (!collegeAcronym && matchCollegeInText(part)) {
          setCollege(part);
          continue;
        }
        if (!program && QR_PROGRAM_RE.test(part)) {
          setProgram(part);
          continue;
        }
        if (!fullName) {
          setName(part);
        }
      }
    }
  }

  const extractedFields: QrExtractedField[] = [];
  if (studentNumber) extractedFields.push('studentNumber');
  if (fullName) extractedFields.push('fullName');
  if (collegeAcronym) extractedFields.push('college');
  if (program) extractedFields.push('program');
  if (email) extractedFields.push('email');

  const isOpaqueOrEncrypted = extractedFields.length === 0;

  return {
    studentNumber,
    fullName,
    collegeAcronym,
    collegeFullName,
    program,
    email,
    extractedFields,
    isOpaqueOrEncrypted,
  };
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
      parsedDetails: {
        studentNumber: null,
        fullName: null,
        collegeAcronym: null,
        collegeFullName: null,
        program: null,
        email: null,
        extractedFields: [],
        isOpaqueOrEncrypted: false,
      },
    };
  }

  const parsedDetails = parseStudentDetailsFromQrPayload(trimmed);

  return {
    valid: true,
    payload: trimmed,
    maskedPreview: maskSensitiveQrPreview(trimmed),
    extractedStudentNumber: parsedDetails.studentNumber ?? extractStudentNumberFromQr(trimmed),
    parsedDetails,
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

function rectSum(
  sat: Float64Array,
  stride: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const cx1 = Math.max(0, Math.min(stride - 1, Math.round(x1)));
  const cx2 = Math.max(cx1, Math.min(stride - 1, Math.round(x2)));
  const maxRows = Math.floor(sat.length / stride) - 1;
  const cy1 = Math.max(0, Math.min(maxRows, Math.round(y1)));
  const cy2 = Math.max(cy1, Math.min(maxRows, Math.round(y2)));
  if (cx2 <= cx1 || cy2 <= cy1) return 0;
  return (
    sat[cy2 * stride + cx2] -
    sat[cy1 * stride + cx2] -
    sat[cy2 * stride + cx1] +
    sat[cy1 * stride + cx1]
  );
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
  return rectSum(sat, stride, cx1, cy1, cx2, cy2) / area;
}

function medianOf(arr: number[]): number {
  if (arr.length === 0) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

/**
 * Fits a robust straight line `dep = slope * indep + intercept` using Theil-Sen median slope
 * so a finger, lanyard, or shadow on one portion of a card border never skews the fitted edge.
 */
function fitRobustLine(points: Array<{ indep: number; dep: number }>): {
  slope: number;
  intercept: number;
} | null {
  if (points.length < 4) return null;
  const slopes: number[] = [];
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      const dx = points[j].indep - points[i].indep;
      if (Math.abs(dx) < 1e-3) continue;
      slopes.push((points[j].dep - points[i].dep) / dx);
    }
  }
  if (slopes.length === 0) return null;
  // Clamp tilt to realistic card skew (±19 degrees ≈ ±0.35 slope)
  const rawSlope = medianOf(slopes);
  const slope = Math.max(-0.35, Math.min(0.35, rawSlope));
  const intercepts = points.map((p) => p.dep - slope * p.indep);
  const intercept = medianOf(intercepts);
  return { slope, intercept };
}

/**
 * Intersects a horizontal line `y = mH * x + bH` and a vertical line `x = mV * y + bV`.
 */
function intersectHV(
  horiz: { slope: number; intercept: number },
  vert: { slope: number; intercept: number }
): { x: number; y: number } | null {
  const denom = 1 - horiz.slope * vert.slope;
  if (Math.abs(denom) < 1e-4) return null;
  const x = (vert.slope * horiz.intercept + vert.intercept) / denom;
  const y = horiz.slope * x + horiz.intercept;
  return { x, y };
}

function isConvexQuad(q: CardQuad): boolean {
  const pts = [q.tl, q.tr, q.br, q.bl];
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % 4];
    const c = pts[(i + 2) % 4];
    const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    if (Math.abs(cross) < 1e-5) return false;
    const s = cross > 0 ? 1 : -1;
    if (sign === 0) sign = s;
    else if (sign !== s) return false;
  }
  return true;
}

function quadArea(q: CardQuad): number {
  const pts = [q.tl, q.tr, q.br, q.bl];
  let sum = 0;
  for (let i = 0; i < 4; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % 4];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) * 0.5;
}

/**
 * Pure, CamScanner-grade off-center School ID card detector.
 * Combines:
 * 1) 3×3 Gaussian denoising per RGB channel (suppresses camera grain & fabric/wood texture).
 * 2) Multi-channel RGB directional Sobel edges + binary edge continuity maps (detects blue/white PVC edges even on light desks).
 * 3) 4-corner adaptive background model (drops any corner touched by an off-center card & handles uneven desk shadows).
 * 4) GrabCut / F1 area-weighted foreground capture + 4-side edge continuity so the box ALWAYS wraps the FULL ID card (never shrinks onto just the headshot or header).
 * 5) 3-pass independent edge snapping + Theil-Sen straight-line quad fitting for tilted/perspective-skewed cards.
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

  // 1. 3×3 Gaussian-smoothed RGB channels to eliminate sensor grain & textured desk clutter
  const sR = new Float32Array(total);
  const sG = new Float32Array(total);
  const sB = new Float32Array(total);

  for (let y = 0; y < height; y++) {
    const ym1 = Math.max(0, y - 1);
    const yp1 = Math.min(height - 1, y + 1);
    for (let x = 0; x < width; x++) {
      const xm1 = Math.max(0, x - 1);
      const xp1 = Math.min(width - 1, x + 1);
      const idx = y * width + x;

      const p00 = (ym1 * width + xm1) * 4;
      const p01 = (ym1 * width + x) * 4;
      const p02 = (ym1 * width + xp1) * 4;
      const p10 = (y * width + xm1) * 4;
      const p11 = idx * 4;
      const p12 = (y * width + xp1) * 4;
      const p20 = (yp1 * width + xm1) * 4;
      const p21 = (yp1 * width + x) * 4;
      const p22 = (yp1 * width + xp1) * 4;

      sR[idx] =
        (rgba[p00] +
          2 * rgba[p01] +
          rgba[p02] +
          2 * rgba[p10] +
          4 * rgba[p11] +
          2 * rgba[p12] +
          rgba[p20] +
          2 * rgba[p21] +
          rgba[p22]) /
        16;
      sG[idx] =
        (rgba[p00 + 1] +
          2 * rgba[p01 + 1] +
          rgba[p02 + 1] +
          2 * rgba[p10 + 1] +
          4 * rgba[p11 + 1] +
          2 * rgba[p12 + 1] +
          rgba[p20 + 1] +
          2 * rgba[p21 + 1] +
          rgba[p22 + 1]) /
        16;
      sB[idx] =
        (rgba[p00 + 2] +
          2 * rgba[p01 + 2] +
          rgba[p02 + 2] +
          2 * rgba[p10 + 2] +
          4 * rgba[p11 + 2] +
          2 * rgba[p12 + 2] +
          rgba[p20 + 2] +
          2 * rgba[p21 + 2] +
          rgba[p22 + 2]) /
        16;
    }
  }

  // 2. 4-Corner adaptive background model (tolerates lighting gradients & off-center cards touching 1 corner)
  const patchW = Math.max(3, Math.floor(width * 0.09));
  const patchH = Math.max(3, Math.floor(height * 0.09));
  const cornerBoxes = [
    { x0: 0, y0: 0, x1: patchW, y1: patchH },
    { x0: width - patchW, y0: 0, x1: width, y1: patchH },
    { x0: 0, y0: height - patchH, x1: patchW, y1: height },
    { x0: width - patchW, y0: height - patchH, x1: width, y1: height },
  ];

  const corners = cornerBoxes.map((box) => {
    const rs: number[] = [];
    const gs: number[] = [];
    const bs: number[] = [];
    for (let y = box.y0; y < box.y1; y++) {
      for (let x = box.x0; x < box.x1; x++) {
        const idx = y * width + x;
        rs.push(sR[idx]);
        gs.push(sG[idx]);
        bs.push(sB[idx]);
      }
    }
    return { r: medianOf(rs), g: medianOf(gs), b: medianOf(bs) };
  });

  // Drop the single corner farthest from the other 3 (in case an off-center ID touches one corner)
  let outlierIdx = 0;
  let maxDistSum = -1;
  for (let i = 0; i < 4; i++) {
    let sum = 0;
    for (let j = 0; j < 4; j++) {
      if (i === j) continue;
      const dr = corners[i].r - corners[j].r;
      const dg = corners[i].g - corners[j].g;
      const db = corners[i].b - corners[j].b;
      sum += Math.sqrt(dr * dr + dg * dg + db * db);
    }
    if (sum > maxDistSum) {
      maxDistSum = sum;
      outlierIdx = i;
    }
  }
  const bgCorners = corners.filter((_, idx) => idx !== outlierIdx);

  // Measure background spread on outer 4% perimeter
  const borderDists: number[] = [];
  const marginX = Math.max(2, Math.floor(width * 0.04));
  const marginY = Math.max(2, Math.floor(height * 0.04));

  const minBgDistAt = (idx: number): number => {
    const r = sR[idx];
    const g = sG[idx];
    const b = sB[idx];
    let best = Infinity;
    for (let c = 0; c < bgCorners.length; c++) {
      const dr = r - bgCorners[c].r;
      const dg = g - bgCorners[c].g;
      const db = b - bgCorners[c].b;
      const d = Math.sqrt(dr * dr + dg * dg + db * db);
      if (d < best) best = d;
    }
    return best;
  };

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (x < marginX || x >= width - marginX || y < marginY || y >= height - marginY) {
        borderDists.push(minBgDistAt(y * width + x));
      }
    }
  }
  const bgSpread = Math.max(16, Math.min(68, medianOf(borderDists) * 2.1));

  // 3. Build foreground map + multi-channel RGB Sobel edge magnitude & continuity maps
  const fg = new Float32Array(total);
  const edgeH = new Float32Array(total);
  const edgeV = new Float32Array(total);
  const strongH = new Float32Array(total);
  const strongV = new Float32Array(total);

  for (let i = 0; i < total; i++) {
    const dist = minBgDistAt(i);
    const ratio = (dist - bgSpread * 0.7) / Math.max(24, bgSpread * 1.35);
    fg[i] = Math.max(0, Math.min(1, ratio));
  }

  for (let y = 1; y < height - 1; y++) {
    const rPrev = (y - 1) * width;
    const rCurr = y * width;
    const rNext = (y + 1) * width;
    for (let x = 1; x < width - 1; x++) {
      const idx = rCurr + x;

      const gxR = Math.abs(
        -sR[rPrev + x - 1] +
          sR[rPrev + x + 1] -
          2 * sR[rCurr + x - 1] +
          2 * sR[rCurr + x + 1] -
          sR[rNext + x - 1] +
          sR[rNext + x + 1]
      );
      const gxG = Math.abs(
        -sG[rPrev + x - 1] +
          sG[rPrev + x + 1] -
          2 * sG[rCurr + x - 1] +
          2 * sG[rCurr + x + 1] -
          sG[rNext + x - 1] +
          sG[rNext + x + 1]
      );
      const gxB = Math.abs(
        -sB[rPrev + x - 1] +
          sB[rPrev + x + 1] -
          2 * sB[rCurr + x - 1] +
          2 * sB[rCurr + x + 1] -
          sB[rNext + x - 1] +
          sB[rNext + x + 1]
      );

      const gyR = Math.abs(
        -sR[rPrev + x - 1] -
          2 * sR[rPrev + x] -
          sR[rPrev + x + 1] +
          sR[rNext + x - 1] +
          2 * sR[rNext + x] +
          sR[rNext + x + 1]
      );
      const gyG = Math.abs(
        -sG[rPrev + x - 1] -
          2 * sG[rPrev + x] -
          sG[rPrev + x + 1] +
          sG[rNext + x - 1] +
          2 * sG[rNext + x] +
          sG[rNext + x + 1]
      );
      const gyB = Math.abs(
        -sB[rPrev + x - 1] -
          2 * sB[rPrev + x] -
          sB[rPrev + x + 1] +
          sB[rNext + x - 1] +
          2 * sB[rNext + x] +
          sB[rNext + x + 1]
      );

      // Max color channel gradient detects edges even when luminance matches (e.g. blue ID on warm wood)
      const magV = Math.min(1, Math.max(gxR, gxG, gxB) / 140);
      const magH = Math.min(1, Math.max(gyR, gyG, gyB) / 140);

      edgeV[idx] = magV;
      edgeH[idx] = magH;
      strongV[idx] = magV >= 0.17 ? 1 : 0;
      strongH[idx] = magH >= 0.17 ? 1 : 0;
    }
  }

  const fgSat = buildIntegralImage(fg, width, height);
  const edgeHSat = buildIntegralImage(edgeH, width, height);
  const edgeVSat = buildIntegralImage(edgeV, width, height);
  const strongHSat = buildIntegralImage(strongH, width, height);
  const strongVSat = buildIntegralImage(strongV, width, height);
  const stride = width + 1;

  const totalFgSum = rectSum(fgSat, stride, 0, 0, width, height);
  const overallFgMean = totalFgSum / total;
  const centerFgMean = rectMean(
    fgSat,
    stride,
    width * 0.15,
    height * 0.15,
    width * 0.85,
    height * 0.85
  );

  // Dynamic weighting: strong color contrast uses F1 foreground capture; light-on-light relies more on 4-edge continuity
  const fgReliability = Math.min(1, overallFgMean / 0.12);
  const isPortraitPhoto = height >= width;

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
    if (rw < width * 0.2 || rh < height * 0.2) return -1;

    const innerArea = rw * rh;
    const innerFgSum = rectSum(fgSat, stride, x1, y1, x2, y2);
    const insideFg = innerFgSum / innerArea;

    // 1. GrabCut F1 score: captures the WHOLE card (high recall) without grabbing desk margins (high precision)
    const recall = totalFgSum > 1 ? innerFgSum / totalFgSum : 0;
    const f1 =
      insideFg + recall > 1e-4 ? (2 * insideFg * recall) / (insideFg + recall) : 0;

    // 2. Local outside halo contrast (card edges must sit cleanly against background)
    const padX = Math.max(2, Math.round(rw * 0.09));
    const padY = Math.max(2, Math.round(rh * 0.09));
    const ox1 = Math.max(0, x1 - padX);
    const oy1 = Math.max(0, y1 - padY);
    const ox2 = Math.min(width, x2 + padX);
    const oy2 = Math.min(height, y2 + padY);
    const outerArea = Math.max(1, (ox2 - ox1) * (oy2 - oy1));
    const haloArea = Math.max(1, outerArea - innerArea);
    const outerFgSum = rectSum(fgSat, stride, ox1, oy1, ox2, oy2);
    const haloFg = Math.max(0, (outerFgSum - innerFgSum) / haloArea);
    const separation = Math.max(0, insideFg - haloFg);

    // 3. 4-side directional RGB edge continuity (all 4 physical card borders must align!)
    const band = Math.max(1, Math.round(Math.min(rw, rh) * 0.032));
    const insetX = Math.max(2, Math.round(rw * 0.06));
    const insetY = Math.max(2, Math.round(rh * 0.06));

    const topCov = rectMean(strongHSat, stride, x1 + insetX, Math.max(0, y1 - band), x2 - insetX, Math.min(height, y1 + band));
    const botCov = rectMean(strongHSat, stride, x1 + insetX, Math.max(0, y2 - band), x2 - insetX, Math.min(height, y2 + band));
    const leftCov = rectMean(strongVSat, stride, Math.max(0, x1 - band), y1 + insetY, Math.min(width, x1 + band), y2 - insetY);
    const rightCov = rectMean(strongVSat, stride, Math.max(0, x2 - band), y1 + insetY, Math.min(width, x2 + band), y2 - insetY);

    const topMag = rectMean(edgeHSat, stride, x1 + insetX, Math.max(0, y1 - band), x2 - insetX, Math.min(height, y1 + band));
    const botMag = rectMean(edgeHSat, stride, x1 + insetX, Math.max(0, y2 - band), x2 - insetX, Math.min(height, y2 + band));
    const leftMag = rectMean(edgeVSat, stride, Math.max(0, x1 - band), y1 + insetY, Math.min(width, x1 + band), y2 - insetY);
    const rightMag = rectMean(edgeVSat, stride, Math.max(0, x2 - band), y1 + insetY, Math.min(width, x2 + band), y2 - insetY);

    const sTop = 0.6 * topCov + 0.4 * topMag;
    const sBot = 0.6 * botCov + 0.4 * botMag;
    const sLeft = 0.6 * leftCov + 0.4 * leftMag;
    const sRight = 0.6 * rightCov + 0.4 * rightMag;

    const meanSides = (sTop + sBot + sLeft + sRight) * 0.25;
    const minSide = Math.min(sTop, sBot, sLeft, sRight);
    const borderScore = 0.65 * meanSides + 0.35 * minSide;

    // Combine foreground F1 + 4-side edge continuity + halo separation
    const f1Weight = 0.48 * fgReliability + 0.12;
    const borderWeight = 0.34 + 0.36 * (1 - fgReliability);
    const sepWeight = 0.16;

    // Prefer matching photo's upright portrait orientation unless sideways card wins decisively
    const orientBias =
      isPortraitCandidate && isPortraitPhoto
        ? 0.055
        : isPortraitCandidate
        ? 0.02
        : 0;

    return f1 * f1Weight + borderScore * borderWeight + separation * sepWeight + orientBias;
  };

  // 4. Coarse multi-scale grid search across entire frame (handles small, large, & far off-center IDs)
  const candidateConfigs: Array<{ aspect: number; isPortrait: boolean }> = [
    { aspect: 0.57, isPortrait: true },
    { aspect: PORTRAIT_ID_ASPECT, isPortrait: true },
    { aspect: 0.70, isPortrait: true },
    { aspect: 1.44, isPortrait: false },
    { aspect: 1 / PORTRAIT_ID_ASPECT, isPortrait: false },
    { aspect: 1.74, isPortrait: false },
  ];

  const scaleSteps = [0.28, 0.35, 0.42, 0.49, 0.56, 0.63, 0.70, 0.77, 0.84, 0.91, 0.96];

  let bestScore = -1;
  let bestRect = { x1: 0, y1: 0, x2: width, y2: height, isPortrait: true };

  for (const cfg of candidateConfigs) {
    for (const frac of scaleSteps) {
      let rw: number;
      let rh: number;
      if (cfg.isPortrait) {
        rh = Math.round(height * frac);
        rw = Math.round(rh * cfg.aspect);
        if (rw > width * 0.96) {
          rw = Math.round(width * 0.96);
          rh = Math.round(rw / cfg.aspect);
        }
      } else {
        rw = Math.round(width * frac);
        rh = Math.round(rw / cfg.aspect);
        if (rh > height * 0.96) {
          rh = Math.round(height * 0.96);
          rw = Math.round(rh * cfg.aspect);
        }
      }

      if (rw < width * 0.2 || rh < height * 0.2 || rw > width || rh > height) continue;

      const stepX = Math.max(2, Math.round(width * 0.035));
      const stepY = Math.max(2, Math.round(height * 0.035));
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

  // 5. 3-Pass independent edge snapping down to 1px precision on analysis grid
  if (bestScore > 0.18) {
    const passFracs = [0.035, 0.016, 0.007];
    for (const pf of passFracs) {
      const deltaX = Math.max(1, Math.round(width * pf));
      const deltaY = Math.max(1, Math.round(height * pf));

      for (const side of ['x1', 'x2'] as const) {
        for (let d = -3; d <= 3; d++) {
          if (d === 0) continue;
          const next = { ...bestRect };
          next[side] = Math.max(0, Math.min(width, next[side] + d * deltaX));
          if (next.x2 - next.x1 < width * 0.18) continue;
          const aspect = (next.x2 - next.x1) / Math.max(1, next.y2 - next.y1);
          const validAspect = bestRect.isPortrait
            ? aspect >= 0.5 && aspect <= 0.78
            : aspect >= 1.3 && aspect <= 1.92;
          if (!validAspect) continue;
          const s = scoreRect(next.x1, next.y1, next.x2, next.y2, next.isPortrait);
          if (s > bestScore) {
            bestScore = s;
            bestRect = next;
          }
        }
      }

      for (const side of ['y1', 'y2'] as const) {
        for (let d = -3; d <= 3; d++) {
          if (d === 0) continue;
          const next = { ...bestRect };
          next[side] = Math.max(0, Math.min(height, next[side] + d * deltaY));
          if (next.y2 - next.y1 < height * 0.18) continue;
          const aspect = (next.x2 - next.x1) / Math.max(1, next.y2 - next.y1);
          const validAspect = bestRect.isPortrait
            ? aspect >= 0.5 && aspect <= 0.78
            : aspect >= 1.3 && aspect <= 1.92;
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

  // Decide if a real framed/off-center ID card was found vs an already-cropped full-frame ID
  const hasCardContrast =
    bestScore >= 0.3 && (centerFgMean > 0.08 || overallFgMean > 0.04 || bestScore >= 0.44);

  if (!hasCardContrast) {
    return computeFallbackPortraitCrop(width, height);
  }

  // 6. Fit straight lines along all 4 sides to snap cleanly onto tilted / perspective-skewed ID cards!
  const rw = bestRect.x2 - bestRect.x1;
  const rh = bestRect.y2 - bestRect.y1;
  const searchY = Math.max(3, Math.round(rh * 0.075));
  const searchX = Math.max(3, Math.round(rw * 0.075));

  const collectHorizEdge = (targetY: number): Array<{ indep: number; dep: number }> => {
    const pts: Array<{ indep: number; dep: number }> = [];
    for (let k = 0; k < 11; k++) {
      const t = 0.12 + (0.76 * k) / 10;
      const sx = Math.round(bestRect.x1 + rw * t);
      if (sx <= 1 || sx >= width - 2) continue;
      let bestVal = 0.16;
      let bestY = -1;
      const yMin = Math.max(1, Math.round(targetY - searchY));
      const yMax = Math.min(height - 2, Math.round(targetY + searchY));
      for (let sy = yMin; sy <= yMax; sy++) {
        // Average 3 horizontal neighbors for stability
        const v =
          (edgeH[sy * width + sx - 1] + edgeH[sy * width + sx] + edgeH[sy * width + sx + 1]) / 3;
        // Slight preference for peaks close to targetY to avoid jumping to interior printed lines
        const distPenalty = 1 - (Math.abs(sy - targetY) / (searchY + 1)) * 0.25;
        const score = v * distPenalty;
        if (score > bestVal) {
          bestVal = score;
          bestY = sy;
        }
      }
      if (bestY >= 0) pts.push({ indep: sx, dep: bestY });
    }
    return pts;
  };

  const collectVertEdge = (targetX: number): Array<{ indep: number; dep: number }> => {
    const pts: Array<{ indep: number; dep: number }> = [];
    for (let k = 0; k < 11; k++) {
      const t = 0.12 + (0.76 * k) / 10;
      const sy = Math.round(bestRect.y1 + rh * t);
      if (sy <= 1 || sy >= height - 2) continue;
      let bestVal = 0.16;
      let bestX = -1;
      const xMin = Math.max(1, Math.round(targetX - searchX));
      const xMax = Math.min(width - 2, Math.round(targetX + searchX));
      for (let sx = xMin; sx <= xMax; sx++) {
        const v =
          (edgeV[(sy - 1) * width + sx] + edgeV[sy * width + sx] + edgeV[(sy + 1) * width + sx]) / 3;
        const distPenalty = 1 - (Math.abs(sx - targetX) / (searchX + 1)) * 0.25;
        const score = v * distPenalty;
        if (score > bestVal) {
          bestVal = score;
          bestX = sx;
        }
      }
      if (bestX >= 0) pts.push({ indep: sy, dep: bestX });
    }
    return pts;
  };

  const topLine = fitRobustLine(collectHorizEdge(bestRect.y1));
  const botLine = fitRobustLine(collectHorizEdge(bestRect.y2));
  const leftLine = fitRobustLine(collectVertEdge(bestRect.x1));
  const rightLine = fitRobustLine(collectVertEdge(bestRect.x2));

  // Tiny 0.8% safety bleed so rounded PVC corners aren't shaved off
  const padX = rw * 0.008;
  const padY = rh * 0.008;
  const rx1 = Math.max(0, bestRect.x1 - padX) / width;
  const ry1 = Math.max(0, bestRect.y1 - padY) / height;
  const rx2 = Math.min(width, bestRect.x2 + padX) / width;
  const ry2 = Math.min(height, bestRect.y2 + padY) / height;
  let finalQuad: CardQuad = quadFromRect(rx1, ry1, rx2 - rx1, ry2 - ry1);

  if (topLine && botLine && leftLine && rightLine) {
    const tl = intersectHV(topLine, leftLine);
    const tr = intersectHV(topLine, rightLine);
    const br = intersectHV(botLine, rightLine);
    const bl = intersectHV(botLine, leftLine);

    if (tl && tr && br && bl) {
      const clampPt = (p: { x: number; y: number }): Point2D => ({
        x: Math.max(0, Math.min(1, p.x / width)),
        y: Math.max(0, Math.min(1, p.y / height)),
      });
      const candidateQuad: CardQuad = {
        tl: clampPt(tl),
        tr: clampPt(tr),
        br: clampPt(br),
        bl: clampPt(bl),
      };

      const rectAreaNorm = (rx2 - rx1) * (ry2 - ry1);
      const qArea = quadArea(candidateQuad);
      const maxCornerDrift = Math.max(
        Math.hypot(candidateQuad.tl.x - rx1, candidateQuad.tl.y - ry1),
        Math.hypot(candidateQuad.tr.x - rx2, candidateQuad.tr.y - ry1),
        Math.hypot(candidateQuad.br.x - rx2, candidateQuad.br.y - ry2),
        Math.hypot(candidateQuad.bl.x - rx1, candidateQuad.bl.y - ry2)
      );

      if (
        isConvexQuad(candidateQuad) &&
        maxCornerDrift <= 0.11 &&
        qArea >= rectAreaNorm * 0.78 &&
        qArea <= rectAreaNorm * 1.25
      ) {
        finalQuad = candidateQuad;
      }
    }
  }

  const finalBox = boundsFromQuad(finalQuad);

  return {
    x: finalBox.x,
    y: finalBox.y,
    width: finalBox.width,
    height: finalBox.height,
    quad: finalQuad,
    confidence: Math.min(1, Math.max(0, bestScore / 0.85)),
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
    const x = (safeW - cropW) / (2 * safeW);
    const y = (safeH - cropH) / (2 * safeH);
    const w = cropW / safeW;
    const h = cropH / safeH;
    return {
      x,
      y,
      width: w,
      height: h,
      quad: quadFromRect(x, y, w, h),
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
  const x = (safeW - cropW) / (2 * safeW);
  const y = (safeH - cropH) / (2 * safeH);
  const w = cropW / safeW;
  const h = cropH / safeH;

  return {
    x,
    y,
    width: w,
    height: h,
    quad: quadFromRect(x, y, w, h),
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
  base: Pick<DetectedCardBounds, 'x' | 'y' | 'width' | 'height'>,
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
 * Solves an 8×8 linear system A·x = b via Gaussian elimination with partial pivoting
 * to compute the exact projective homography mapping destination portrait coordinates
 * back into the source photo's 4 card corners.
 */
function solveHomography8x8(
  dstPts: Array<[number, number]>,
  srcPts: Array<[number, number]>
): Float64Array | null {
  const A: number[][] = [];
  const b: number[] = [];

  for (let i = 0; i < 4; i++) {
    const [u, v] = dstPts[i];
    const [x, y] = srcPts[i];
    A.push([u, v, 1, 0, 0, 0, -u * x, -v * x]);
    b.push(x);
    A.push([0, 0, 0, u, v, 1, -u * y, -v * y]);
    b.push(y);
  }

  const n = 8;
  for (let col = 0; col < n; col++) {
    // Partial pivot
    let pivotRow = col;
    let maxVal = Math.abs(A[col][col]);
    for (let r = col + 1; r < n; r++) {
      const val = Math.abs(A[r][col]);
      if (val > maxVal) {
        maxVal = val;
        pivotRow = r;
      }
    }
    if (maxVal < 1e-10) return null;

    if (pivotRow !== col) {
      const tmpRow = A[col];
      A[col] = A[pivotRow];
      A[pivotRow] = tmpRow;
      const tmpB = b[col];
      b[col] = b[pivotRow];
      b[pivotRow] = tmpB;
    }

    const pivot = A[col][col];
    for (let r = col + 1; r < n; r++) {
      const factor = A[r][col] / pivot;
      if (factor === 0) continue;
      for (let c = col; c < n; c++) {
        A[r][c] -= factor * A[col][c];
      }
      b[r] -= factor * b[col];
    }
  }

  const h = new Float64Array(9);
  for (let r = n - 1; r >= 0; r--) {
    let sum = b[r];
    for (let c = r + 1; c < n; c++) {
      sum -= A[r][c] * h[c];
    }
    h[r] = sum / A[r][r];
  }
  h[8] = 1;
  return h;
}

/**
 * Perspective-unwarps any 4-corner quadrilateral `quad` (normalized [0..1]) from `srcRgba`
 * directly into a crisp, flat, upright portrait RGBA buffer (`dstWidth × dstHeight`)
 * with smooth bilinear interpolation and lossless 90° step rotation.
 */
export function warpQuadToPortraitPixels(
  srcRgba: Uint8ClampedArray,
  srcWidth: number,
  srcHeight: number,
  quad: CardQuad,
  dstWidth: number,
  dstHeight: number,
  rotationDeg: 0 | 90 | 180 | 270 = 0
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(dstWidth * dstHeight * 4);
  if (srcWidth < 2 || srcHeight < 2 || dstWidth < 2 || dstHeight < 2) {
    return out;
  }

  const toPx = (p: Point2D): [number, number] => [
    Math.max(0, Math.min(srcWidth - 1, p.x * (srcWidth - 1))),
    Math.max(0, Math.min(srcHeight - 1, p.y * (srcHeight - 1))),
  ];

  // Rotate corner mapping cleanly for 0 / 90 / 180 / 270 clockwise rotation
  let orderedCorners: [Point2D, Point2D, Point2D, Point2D];
  if (rotationDeg === 90) {
    orderedCorners = [quad.bl, quad.tl, quad.tr, quad.br];
  } else if (rotationDeg === 180) {
    orderedCorners = [quad.br, quad.bl, quad.tl, quad.tr];
  } else if (rotationDeg === 270) {
    orderedCorners = [quad.tr, quad.br, quad.bl, quad.tl];
  } else {
    orderedCorners = [quad.tl, quad.tr, quad.br, quad.bl];
  }

  const dstPts: Array<[number, number]> = [
    [0, 0],
    [dstWidth - 1, 0],
    [dstWidth - 1, dstHeight - 1],
    [0, dstHeight - 1],
  ];
  const srcPts = orderedCorners.map(toPx);
  const H = solveHomography8x8(dstPts, srcPts);

  if (!H) {
    return out;
  }

  const h0 = H[0], h1 = H[1], h2 = H[2];
  const h3 = H[3], h4 = H[4], h5 = H[5];
  const h6 = H[6], h7 = H[7], h8 = H[8];
  const maxX = srcWidth - 1;
  const maxY = srcHeight - 1;

  for (let dy = 0; dy < dstHeight; dy++) {
    const rowOff = dy * dstWidth * 4;
    const baseNumX = h1 * dy + h2;
    const baseNumY = h4 * dy + h5;
    const baseDen = h7 * dy + h8;

    for (let dx = 0; dx < dstWidth; dx++) {
      const w = h6 * dx + baseDen;
      const invW = Math.abs(w) > 1e-8 ? 1 / w : 1;
      const sx = (h0 * dx + baseNumX) * invW;
      const sy = (h3 * dx + baseNumY) * invW;

      const cx = sx < 0 ? 0 : sx > maxX ? maxX : sx;
      const cy = sy < 0 ? 0 : sy > maxY ? maxY : sy;

      const x0 = Math.floor(cx);
      const y0 = Math.floor(cy);
      const x1 = x0 < maxX ? x0 + 1 : maxX;
      const y1 = y0 < maxY ? y0 + 1 : maxY;
      const fx = cx - x0;
      const fy = cy - y0;
      const w00 = (1 - fx) * (1 - fy);
      const w10 = fx * (1 - fy);
      const w01 = (1 - fx) * fy;
      const w11 = fx * fy;

      const p00 = (y0 * srcWidth + x0) * 4;
      const p10 = (y0 * srcWidth + x1) * 4;
      const p01 = (y1 * srcWidth + x0) * 4;
      const p11 = (y1 * srcWidth + x1) * 4;

      const dstIdx = rowOff + dx * 4;
      out[dstIdx] = Math.round(
        srcRgba[p00] * w00 + srcRgba[p10] * w10 + srcRgba[p01] * w01 + srcRgba[p11] * w11
      );
      out[dstIdx + 1] = Math.round(
        srcRgba[p00 + 1] * w00 +
          srcRgba[p10 + 1] * w10 +
          srcRgba[p01 + 1] * w01 +
          srcRgba[p11 + 1] * w11
      );
      out[dstIdx + 2] = Math.round(
        srcRgba[p00 + 2] * w00 +
          srcRgba[p10 + 2] * w10 +
          srcRgba[p01 + 2] * w01 +
          srcRgba[p11 + 2] * w11
      );
      out[dstIdx + 3] = 255;
    }
  }

  return out;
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
