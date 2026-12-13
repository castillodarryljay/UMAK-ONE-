import { CAMPUS_UNITS } from '../data/campus';
import { sanitizeStudentNumber } from './authHelpers';

export interface NormalizedBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ExtractedFrontIdDetails {
  fullName: string;
  studentNumber: string;
  collegeAcronym: string;
  collegeFullName: string;
  program: string;
  photoBox: NormalizedBox | null;
}

export interface ExtractedBackIdDetails {
  emergencyName: string;
  emergencyAddress: string;
  emergencyContact: string;
}

export interface DigitalizedUmakIdData {
  fullName: string;
  studentNumber: string;
  collegeAcronym: string;
  collegeFullName: string;
  program: string;
  portraitPhotoUrl: string | null;
  emergencyName: string;
  emergencyAddress: string;
  emergencyContact: string;
}

const KNOWN_UMAK_COLLEGES: Record<string, string> = {
  CCIS: 'College of Computing and Information Sciences',
  CCS: 'College of Computer Science',
  CBFS: 'College of Business and Financial Science',
  COAHS: 'College of Allied Health Studies',
  CAL: 'College of Arts and Letters',
  IOA: 'Institute of Accountancy',
  CTHM: 'College of Tourism and Hospitality Management',
  CGPP: 'College of Governance and Public Policy',
  CHK: 'College of Human Kinetics',
  CON: 'College of Nursing',
  ION: 'Institute of Nursing',
  IOH: 'Institute of Healthcare',
  CITE: 'College of Innovative Teacher Education',
  CTED: 'College of Teacher Education',
  CLAS: 'College of Liberal Arts and Sciences',
  COS: 'College of Science',
  COE: 'College of Engineering',
  CET: 'College of Engineering Technology',
  HSU: 'Higher School ng UMak',
  SCOPE: 'School of Continuing, Open and Professional Education',
  SOL: 'School of Law',
};

export function resolveCollegeFromAcronym(
  acronymOrName: string | null | undefined
): { acronym: string; fullName: string } {
  const raw = (acronymOrName ?? '').trim();
  if (!raw) {
    return { acronym: 'CCIS', fullName: KNOWN_UMAK_COLLEGES.CCIS };
  }

  const upper = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (upper in KNOWN_UMAK_COLLEGES) {
    return { acronym: upper, fullName: KNOWN_UMAK_COLLEGES[upper] };
  }

  // Match against CAMPUS_UNITS by acronym or name substring
  const lower = raw.toLowerCase();
  const unit = CAMPUS_UNITS.find(
    (u) =>
      u.acronym.toUpperCase() === upper ||
      u.name.toLowerCase() === lower ||
      u.name.toLowerCase().includes(lower) ||
      lower.includes(u.name.toLowerCase())
  );
  if (unit) {
    return { acronym: unit.acronym.toUpperCase(), fullName: unit.name };
  }

  // Match against KNOWN_UMAK_COLLEGES full names
  for (const [code, full] of Object.entries(KNOWN_UMAK_COLLEGES)) {
    if (full.toLowerCase().includes(lower) || lower.includes(full.toLowerCase())) {
      return { acronym: code, fullName: full };
    }
  }

  // Fallback: derive compact uppercase acronym from multi-word college name
  if (raw.includes(' ')) {
    const letters = raw
      .split(/\s+/)
      .filter((w) => !['of', 'and', 'in', 'the', 'ng', 'for'].includes(w.toLowerCase()))
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('')
      .slice(0, 6);
    return {
      acronym: letters || 'UMAK',
      fullName: raw.slice(0, 120),
    };
  }

  return {
    acronym: upper.slice(0, 8) || 'UMAK',
    fullName: raw.slice(0, 120),
  };
}

export function clampPhotoBox(raw: unknown): NormalizedBox | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const x = Number(obj.x);
  const y = Number(obj.y);
  const width = Number(obj.width);
  const height = Number(obj.height);

  if (![x, y, width, height].every((n) => Number.isFinite(n))) return null;
  // Support 0..1000 Gemini normalized box coordinates as well as 0..1
  const scale = x > 1.5 || y > 1.5 || width > 1.5 || height > 1.5 ? 1000 : 1;
  const nx = Math.max(0, Math.min(0.95, x / scale));
  const ny = Math.max(0, Math.min(0.95, y / scale));
  const nw = Math.max(0.05, Math.min(1 - nx, width / scale));
  const nh = Math.max(0.05, Math.min(1 - ny, height / scale));

  if (nw < 0.06 || nh < 0.06) return null;
  return { x: nx, y: ny, width: nw, height: nh };
}

export function normalizeExtractedFrontDetails(raw: unknown): ExtractedFrontIdDetails {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const fullName = String(obj.fullName ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);

  const rawNum = String(obj.studentNumber ?? '').trim();
  const studentNumber = rawNum.length >= 4 ? sanitizeStudentNumber(rawNum) : '';

  const rawCollege = String(obj.collegeAcronym ?? obj.college ?? '').trim();
  const resolved = rawCollege
    ? resolveCollegeFromAcronym(rawCollege)
    : { acronym: '', fullName: '' };

  const program = String(obj.program ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);

  const photoBox = clampPhotoBox(obj.photoBox);

  return {
    fullName,
    studentNumber,
    collegeAcronym: resolved.acronym,
    collegeFullName: resolved.fullName,
    program,
    photoBox,
  };
}

export function normalizeExtractedBackDetails(raw: unknown): ExtractedBackIdDetails {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const emergencyName = String(obj.emergencyName ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  const emergencyAddress = String(obj.emergencyAddress ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
  const emergencyContact = String(obj.emergencyContact ?? '')
    .replace(/[^0-9+\-\s()]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 32);

  return {
    emergencyName,
    emergencyAddress,
    emergencyContact,
  };
}

export function parseGeminiJsonText(rawText: string | undefined): Record<string, unknown> {
  if (!rawText) return {};
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  try {
    const parsed = JSON.parse(cleaned);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/**
 * Formats a student's name into crisp uppercase UMak ID format,
 * splitting neatly onto two lines (given names on line 1, surname on line 2)
 * just like the official printed UMak ID card.
 */
export function splitUmakIdDisplayName(fullName: string): { line1: string; line2: string } {
  const clean = fullName.replace(/\s+/g, ' ').trim().toUpperCase();
  if (!clean) return { line1: 'MAKATI', line2: 'HERON' };
  const parts = clean.split(' ');
  if (parts.length === 1) return { line1: parts[0], line2: '' };
  return {
    line1: parts.slice(0, -1).join(' '),
    line2: parts[parts.length - 1],
  };
}
