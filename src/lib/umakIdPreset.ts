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

export const KNOWN_UMAK_COLLEGES: Record<string, string> = {
  CCIS: 'College of Computing and Information Sciences',
  CCS: 'College of Computer Science',
  COS: 'College of Science',
  CS: 'College of Science',
  CBFS: 'College of Business and Financial Science',
  CBA: 'College of Business Administration',
  CITE: 'College of Innovative Teacher Education',
  CTED: 'College of Teacher Education',
  CGPP: 'College of Governance and Public Policy',
  CHK: 'College of Human Kinetics',
  CTHM: 'College of Tourism and Hospitality Management',
  CET: 'College of Engineering and Technology',
  CCSE: 'College of Construction Sciences and Engineering',
  CTM: 'College of Technology Management',
  COE: 'College of Engineering',
  CLASS: 'College of Liberal Arts and Social Sciences',
  CLAS: 'College of Liberal Arts and Sciences',
  CAL: 'College of Arts and Letters',
  COAHS: 'College of Allied Health Studies',
  CCAPS: 'College of Continuing, Advanced and Professional Studies',
  SCOPE: 'School of Continuing, Open and Professional Education',
  SOL: 'School of Law',
  IOA: 'Institute of Accountancy',
  IAF: 'Institute of Accountancy and Finance',
  IAD: 'Institute of Arts and Design',
  ION: 'Institute of Nursing',
  CON: 'College of Nursing',
  IOP: 'Institute of Pharmacy',
  IIHS: 'Institute of Imaging Health Sciences',
  IOH: 'Institute of Healthcare',
  ITEST: 'Institute of Technical Education and Skills Training',
  ISDNB: 'Institute for Social Development and Nation Building',
  IDEM: 'Institute for Disaster and Emergency Management',
  ISW: 'Institute of Social Work',
  HSU: 'Higher School ng UMak',
};

export interface UmakIdCollegeOption {
  acronym: string;
  fullName: string;
  type: 'College' | 'School' | 'Institute' | 'Senior High';
  logoUrl?: string;
}

export const UMAK_ID_COLLEGE_OPTIONS: UmakIdCollegeOption[] = CAMPUS_UNITS.map((unit) => ({
  acronym: unit.acronym.toUpperCase(),
  fullName: unit.name,
  type: unit.type,
  logoUrl: unit.logoUrl,
}));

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

const KNOWN_ACRONYM_LIST = Object.keys(KNOWN_UMAK_COLLEGES).sort((a, b) => b.length - a.length);

/**
 * Matches a noisy OCR string from the UMak ID slate band (e.g. "CCIS", "CC1S", "CCIS|", "CBFS")
 * to the exact official UMak college acronym. Never shortens CCIS to CCS.
 */
export function matchKnownUmakCollegeAcronym(rawOcr: string): string {
  const cleaned = rawOcr
    .toUpperCase()
    .replace(/[|!]/g, 'I')
    .replace(/0/g, 'O')
    .replace(/1/g, 'I')
    .replace(/5/g, 'S')
    .replace(/[^A-Z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return '';

  // 1. Exact token match (longest first so CCIS always beats CCS!)
  const tokens = cleaned.split(' ').filter((t) => t.length >= 2 && t.length <= 8);
  for (const token of tokens) {
    if (token in KNOWN_UMAK_COLLEGES) return token;
  }

  // 2. Substring match inside concatenated uppercase OCR (longest acronyms checked first)
  const compact = cleaned.replace(/\s+/g, '');
  for (const code of KNOWN_ACRONYM_LIST) {
    if (compact.includes(code)) return code;
  }

  // 3. Single-character OCR typo tolerance (Levenshtein distance <= 1 for 4+ letter acronyms like CCIS/CBFS/CTHM)
  const levenshtein = (a: string, b: string): number => {
    const dp: number[][] = Array.from({ length: a.length + 1 }, () =>
      Array.from({ length: b.length + 1 }, () => 0)
    );
    for (let i = 0; i <= a.length; i++) dp[i][0] = i;
    for (let j = 0; j <= b.length; j++) dp[0][j] = j;
    for (let i = 1; i <= a.length; i++) {
      for (let j = 1; j <= b.length; j++) {
        dp[i][j] =
          a[i - 1] === b[j - 1]
            ? dp[i - 1][j - 1]
            : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
      }
    }
    return dp[a.length][b.length];
  };

  for (const token of tokens) {
    if (token.length < 3) continue;
    for (const code of KNOWN_ACRONYM_LIST) {
      if (code.length >= 4 && Math.abs(token.length - code.length) <= 1 && levenshtein(token, code) <= 1) {
        return code;
      }
    }
  }

  // 4. Fallback: clean 3-6 letter uppercase alpha token if clearly printed
  const alphaToken = tokens.find((t) => /^[A-Z]{3,6}$/.test(t) && t !== 'UMAK' && t !== 'MAKATI');
  return alphaToken ?? '';
}

const DEGREE_STARTER_RE =
  /\b(BACHELOR|ASSOCIATE|MASTER|DOCTOR|DIPLOMA|SENIOR\s+HIGH|BS[A-Z]{1,5}|BA[A-Z]{1,4}|AB\s+[A-Z]|BS\s+[A-Z]|B\.S\.|B\.A\.)\b/i;

const DEGREE_WORD_RE =
  /\b(BACHELOR|SCIENCE|INFORMATION|TECHNOLOGY|COMPUTER|ACCOUNTANCY|BUSINESS|ADMINISTRATION|FINANCIAL|MANAGEMENT|MARKETING|TOURISM|HOSPITALITY|NURSING|PSYCHOLOGY|EDUCATION|ENGINEERING|PHARMACY|RADIOLOGIC|MULTIMEDIA|ARTS|LETTERS|GOVERNANCE|PUBLIC|POLICY|HUMAN|KINETICS|ASSOCIATE|MASTER|DOCTOR|DIPLOMA|LAW|JURIS|IN|OF)\b/i;

const NOISE_LINE_RE =
  /^(UNIVERSITY(\s+OF)?(\s+MAKATI)?|MAKATI|A\.?D\.?\s*1972|REPUBLIC|PHILIPPINES|STUDENT|ID)$/i;

/**
 * Parses raw on-device OCR text from the Front of a UMak Student ID into exact printed fields
 * (college acronym, student number, exact uppercase full name with middle initial, exact degree program).
 */
export function parseUmakIdFrontOcrText(inputs: {
  collegeText?: string;
  studentNumberText?: string;
  nameProgramText?: string;
  fullCardText?: string;
  fallbackStudentNumber?: string | null;
}): ExtractedFrontIdDetails {
  const combinedAll = [
    inputs.collegeText ?? '',
    inputs.studentNumberText ?? '',
    inputs.nameProgramText ?? '',
    inputs.fullCardText ?? '',
  ].join('\n');

  // 1. College Acronym (prefer dedicated slate-band OCR, then full-card text)
  let collegeAcronym = matchKnownUmakCollegeAcronym(inputs.collegeText ?? '');
  if (!collegeAcronym && inputs.fullCardText) {
    collegeAcronym = matchKnownUmakCollegeAcronym(inputs.fullCardText);
  }

  // 2. Student Number (dedicated strip -> QR fallback -> combined OCR)
  const extractIdNum = (text: string): string => {
    const cleaned = text.toUpperCase().replace(/[^A-Z0-9\-\s]/g, ' ');
    const alphaMatch = cleaned.match(/\b([A-Z]\d{7,10})\b/);
    if (alphaMatch) return sanitizeStudentNumber(alphaMatch[1]);
    // Common OCR digit confusions inside the 8-digit portion (O->0, I/L->1, S->5)
    const fuzzyMatch = cleaned.match(/\b([A-Z])([0-9OILS]{7,9})\b/);
    if (fuzzyMatch) {
      const digits = fuzzyMatch[2].replace(/O/g, '0').replace(/[IL]/g, '1').replace(/S/g, '5');
      if (/^\d{7,9}$/.test(digits)) return sanitizeStudentNumber(fuzzyMatch[1] + digits);
    }
    const hyphenMatch = cleaned.match(/\b((?:[A-Z]-)?\d{4}-\d{4,6})\b/);
    if (hyphenMatch) return sanitizeStudentNumber(hyphenMatch[1]);
    return '';
  };

  const studentNumber =
    extractIdNum(inputs.studentNumberText ?? '') ||
    (inputs.fallbackStudentNumber ? sanitizeStudentNumber(inputs.fallbackStudentNumber) : '') ||
    extractIdNum(combinedAll);

  // 3. Clean lines from Name + Program strip (falling back to full card text)
  const primaryText = (inputs.nameProgramText || inputs.fullCardText || '').trim();
  const rawLines = primaryText
    .split(/\r?\n/)
    .map((line) =>
      line
        .replace(/[|_=~`^*[\]{}<>]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
    )
    .filter((line) => {
      if (line.length < 2) return false;
      const upper = line.toUpperCase();
      if (NOISE_LINE_RE.test(upper)) return false;
      if (collegeAcronym && upper.replace(/[^A-Z]/g, '') === collegeAcronym) return false;
      if (studentNumber && upper.replace(/[^A-Z0-9]/g, '').includes(studentNumber)) return false;
      // Ignore pure numeric or mostly garbage symbol lines
      const alphaCount = (upper.match(/[A-Z]/g) ?? []).length;
      return alphaCount >= 2 && alphaCount / upper.length >= 0.45;
    });

  // Find where the degree program begins
  let programStartIdx = rawLines.findIndex((line) => DEGREE_STARTER_RE.test(line));
  if (programStartIdx === -1) {
    // Fallback: look for consecutive lines rich in degree words (e.g. "SCIENCE IN", "INFORMATION", "TECHNOLOGY")
    programStartIdx = rawLines.findIndex(
      (line) =>
        /\b(INFORMATION|TECHNOLOGY|COMPUTER|ACCOUNTANCY|NURSING|PSYCHOLOGY|ENGINEERING|MANAGEMENT|EDUCATION|HOSPITALITY|TOURISM)\b/i.test(
          line
        ) && !/^[A-Z]+\s+[A-Z]\.\s*$/i.test(line)
    );
  }

  let nameLines: string[] = [];
  let programLines: string[] = [];

  if (programStartIdx >= 0) {
    nameLines = rawLines.slice(0, programStartIdx);
    programLines = rawLines.slice(programStartIdx);
  } else {
    // No explicit degree starter found: first 1-2 lines are name, remaining degree-like lines are program
    nameLines = rawLines.slice(0, 2);
    programLines = rawLines.slice(2).filter((line) => DEGREE_WORD_RE.test(line));
  }

  // Keep only the last 2 plausible name lines immediately above the degree program (filters out header noise)
  const cleanNameLines = nameLines
    .map((line) =>
      line
        .toUpperCase()
        .replace(/[^A-Z.\-'\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
    )
    .filter((line) => line.length >= 2 && !NOISE_LINE_RE.test(line))
    .slice(-2);

  const fullName = cleanNameLines
    .join(' ')
    .replace(/\s+\./g, '.')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);

  const program = programLines
    .map((line) =>
      line
        .toUpperCase()
        .replace(/[^A-Z0-9&\-/()\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
    )
    .filter((line) => line.length >= 2)
    .join(' ')
    .replace(/\s+/g, ' ')
    .replace(
      /\b(TECHNOLOGY|SCIENCE|ACCOUNTANCY|MANAGEMENT|ADMINISTRATION|NURSING|EDUCATION|ENGINEERING|PSYCHOLOGY|HOSPITALITY|TOURISM|ARTS|LAW|STUDIES|POLICIES|POLICY|KINETICS)\s+[A-Z0-9]{1,3}$/i,
      '$1'
    )
    .replace(/\bECHNOLOGY\b/g, 'TECHNOLOGY')
    .trim()
    .slice(0, 120);

  // Infer official UMak unit if program text clearly identifies it and the slate band was glare-obscured
  if (!collegeAcronym && program) {
    if (/\b(INFORMATION TECHNOLOGY|COMPUTER SCIENCE|MULTIMEDIA COMPUTING|APPLICATION DEVELOPMENT)\b/i.test(program)) {
      collegeAcronym = 'CCIS';
    } else if (/\b(PSYCHOLOGY|BIOLOGY)\b/i.test(program)) {
      collegeAcronym = 'COS';
    } else if (/\b(JURIS DOCTOR|\bLAW\b)\b/i.test(program)) {
      collegeAcronym = 'SOL';
    } else if (/\b(ACCOUNTANCY|MANAGEMENT ACCOUNTING)\b/i.test(program)) {
      collegeAcronym = 'IOA';
    } else if (/\bNURSING\b/i.test(program)) {
      collegeAcronym = 'ION';
    } else if (/\bPHARMACY\b/i.test(program)) {
      collegeAcronym = 'IOP';
    } else if (/\bRADIOLOGIC\b/i.test(program)) {
      collegeAcronym = 'IIHS';
    } else if (/\b(HOSPITALITY|TOURISM)\b/i.test(program)) {
      collegeAcronym = 'CTHM';
    } else if (/\b(ELEMENTARY EDUCATION|SECONDARY EDUCATION|TEACHER EDUCATION)\b/i.test(program)) {
      collegeAcronym = 'CITE';
    } else if (/\b(POLITICAL SCIENCE|PUBLIC ADMINISTRATION|GOVERNANCE)\b/i.test(program)) {
      collegeAcronym = 'CGPP';
    } else if (/\b(EXERCISE|SPORTS SCIENCE|PHYSICAL EDUCATION)\b/i.test(program)) {
      collegeAcronym = 'CHK';
    } else if (/\b(CIVIL ENGINEERING|ELECTRICAL TECHNOLOGY|ELECTRONICS TECHNOLOGY|BUILDING TECHNOLOGY)\b/i.test(program)) {
      collegeAcronym = 'CET';
    } else if (/\b(MULTIMEDIA ARTS|ANIMATION|FILM PRODUCTION)\b/i.test(program)) {
      collegeAcronym = 'IAD';
    } else if (/\b(SOCIAL WORK|DISASTER RISK|EMERGENCY MEDICAL|PARAMEDICINE)\b/i.test(program)) {
      collegeAcronym = 'IDEM';
    } else if (/\b(FINANCIAL MANAGEMENT|MARKETING MANAGEMENT|ENTREPRENEURSHIP|OFFICE ADMINISTRATION|BUSINESS ADMINISTRATION)\b/i.test(program)) {
      collegeAcronym = 'CBFS';
    }
  }

  const resolved = collegeAcronym
    ? resolveCollegeFromAcronym(collegeAcronym)
    : { acronym: '', fullName: '' };

  return {
    fullName,
    studentNumber,
    collegeAcronym: resolved.acronym,
    collegeFullName: resolved.fullName,
    program,
    photoBox: null,
  };
}

/**
 * Parses raw on-device OCR text from the Back of a UMak Student ID into
 * exact IN CASE OF EMERGENCY contact fields (NAME, ADDRESS, CONTACT NO).
 */
export function parseUmakIdBackOcrText(rawText: string): ExtractedBackIdDetails {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  let emergencyName = '';
  let emergencyAddress = '';
  let emergencyContact = '';

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const nameMatch = /^NAME\s*[:;\-]?\s*(.*)$/i.exec(line);
    if (nameMatch && !emergencyName) {
      emergencyName = (nameMatch[1] || lines[i + 1] || '').trim();
      continue;
    }

    const addrMatch = /^ADDRESS\s*[:;\-]?\s*(.*)$/i.exec(line);
    if (addrMatch && !emergencyAddress) {
      const parts = [addrMatch[1].trim()].filter(Boolean);
      let j = i + 1;
      while (
        j < lines.length &&
        !/^(CONTACT|PHONE|TEL|STUDENT|SIGNATURE|THIS IS TO CERTIFY)/i.test(lines[j]) &&
        parts.length < 2
      ) {
        parts.push(lines[j].trim());
        j++;
      }
      emergencyAddress = parts.join(' ').trim();
      continue;
    }

    const contactMatch = /^CONTACT\s*(?:NO\.?|NUMBER)?\s*[:;\-]?\s*(.*)$/i.exec(line);
    if (contactMatch && !emergencyContact) {
      emergencyContact = (contactMatch[1] || lines[i + 1] || '').trim();
      continue;
    }
  }

  // Fallback phone pattern scan if label was blurry
  if (!emergencyContact) {
    const phMatch = rawText.match(/(?:\+?63|0)\s*9\d{2}[\s\-]?\d{3}[\s\-]?\d{4}/);
    if (phMatch) emergencyContact = phMatch[0].trim();
  }

  return normalizeExtractedBackDetails({
    emergencyName,
    emergencyAddress,
    emergencyContact,
  });
}

