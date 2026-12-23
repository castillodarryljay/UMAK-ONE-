import { CAMPUS_INFO } from '../data/campus';
import type { UmakWeatherPayload } from './umakWeather';

export type DayKey = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT';

export const DAY_ORDER: readonly DayKey[] = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const;

export const DAY_LABELS: Record<DayKey, { short: string; full: string; ics: string }> = {
  MON: { short: 'Mon', full: 'Monday', ics: 'MO' },
  TUE: { short: 'Tue', full: 'Tuesday', ics: 'TU' },
  WED: { short: 'Wed', full: 'Wednesday', ics: 'WE' },
  THU: { short: 'Thu', full: 'Thursday', ics: 'TH' },
  FRI: { short: 'Fri', full: 'Friday', ics: 'FR' },
  SAT: { short: 'Sat', full: 'Saturday', ics: 'SA' },
};

export interface CourseColorToken {
  id: string;
  bg: string;
  border: string;
  text: string;
  badge: string;
  dot: string;
}

export const COURSE_COLORS: readonly CourseColorToken[] = [
  {
    id: 'royal',
    bg: 'bg-blue-50/90 dark:bg-blue-500/18',
    border: 'border-blue-200 dark:border-blue-400/35',
    text: 'text-blue-900 dark:text-blue-100',
    badge: 'bg-[#1D4ED8] text-white',
    dot: 'bg-[#1D4ED8]',
  },
  {
    id: 'gold',
    bg: 'bg-amber-50/95 dark:bg-amber-400/16',
    border: 'border-amber-200 dark:border-amber-400/35',
    text: 'text-amber-950 dark:text-amber-100',
    badge: 'bg-amber-500 text-[#0B1F4B]',
    dot: 'bg-amber-500',
  },
  {
    id: 'emerald',
    bg: 'bg-emerald-50/90 dark:bg-emerald-500/16',
    border: 'border-emerald-200 dark:border-emerald-400/35',
    text: 'text-emerald-950 dark:text-emerald-100',
    badge: 'bg-emerald-600 text-white',
    dot: 'bg-emerald-500',
  },
  {
    id: 'indigo',
    bg: 'bg-indigo-50/90 dark:bg-indigo-500/18',
    border: 'border-indigo-200 dark:border-indigo-400/35',
    text: 'text-indigo-950 dark:text-indigo-100',
    badge: 'bg-indigo-600 text-white',
    dot: 'bg-indigo-500',
  },
  {
    id: 'rose',
    bg: 'bg-rose-50/90 dark:bg-rose-500/16',
    border: 'border-rose-200 dark:border-rose-400/35',
    text: 'text-rose-950 dark:text-rose-100',
    badge: 'bg-rose-600 text-white',
    dot: 'bg-rose-500',
  },
  {
    id: 'cyan',
    bg: 'bg-cyan-50/90 dark:bg-cyan-500/16',
    border: 'border-cyan-200 dark:border-cyan-400/35',
    text: 'text-cyan-950 dark:text-cyan-100',
    badge: 'bg-cyan-600 text-white',
    dot: 'bg-cyan-500',
  },
  {
    id: 'violet',
    bg: 'bg-violet-50/90 dark:bg-violet-500/18',
    border: 'border-violet-200 dark:border-violet-400/35',
    text: 'text-violet-950 dark:text-violet-100',
    badge: 'bg-violet-600 text-white',
    dot: 'bg-violet-500',
  },
  {
    id: 'orange',
    bg: 'bg-orange-50/90 dark:bg-orange-500/16',
    border: 'border-orange-200 dark:border-orange-400/35',
    text: 'text-orange-950 dark:text-orange-100',
    badge: 'bg-orange-600 text-white',
    dot: 'bg-orange-500',
  },
] as const;

export function getCourseColor(colorId?: string): CourseColorToken {
  return COURSE_COLORS.find((c) => c.id === colorId) ?? COURSE_COLORS[0];
}

export interface ScheduleSlot {
  id: string;
  days: DayKey[];
  /** Minutes since midnight (0..1439). Null when TBA. */
  startMinutes: number | null;
  /** Minutes since midnight (0..1439). Null when TBA. */
  endMinutes: number | null;
  room: string;
}

export interface AcademicCourse {
  id: string;
  code: string;
  title: string;
  units: number;
  section: string;
  instructor: string;
  colorId: string;
  slots: ScheduleSlot[];
  /** Official UMak grade (1.00 - 5.00), or special status like 'INC' | 'DRP' | 'P' | '' */
  grade: string;
  maxAbsences: number;
}

export type DeadlineKind = 'assignment' | 'quiz' | 'midterm' | 'final' | 'project' | 'other';

export interface AcademicDeadline {
  id: string;
  courseId: string | null;
  title: string;
  kind: DeadlineKind;
  /** YYYY-MM-DD */
  dueDate: string;
  dueTime: string;
  notes: string;
  completed: boolean;
  createdAt: string;
}

export type AttendanceStatus = 'present' | 'late' | 'absent' | 'excused';

export interface AttendanceRecord {
  id: string;
  courseId: string;
  /** YYYY-MM-DD */
  date: string;
  status: AttendanceStatus;
  note: string;
}

export interface CourseVaultItem {
  id: string;
  courseId: string;
  label: string;
  url: string;
  note: string;
}

export interface CorDocumentMeta {
  schoolYear: string;
  semester: string;
  studentOrFacultyName: string;
  idNumber: string;
  program: string;
  yearLevel: string;
  totalUnits: number;
  sourceFileName: string;
  uploadedAt: string;
  mode: 'student' | 'faculty';
}

export interface AcademicData {
  corMeta: CorDocumentMeta | null;
  courses: AcademicCourse[];
  deadlines: AcademicDeadline[];
  attendance: AttendanceRecord[];
  vaultItems: CourseVaultItem[];
  previousCumulativeUnits: number;
  previousCumulativeGwa: number | null;
  targetGwa: number;
}

export function createEmptyAcademicData(): AcademicData {
  return {
    corMeta: null,
    courses: [],
    deadlines: [],
    attendance: [],
    vaultItems: [],
    previousCumulativeUnits: 0,
    previousCumulativeGwa: null,
    targetGwa: 1.5,
  };
}

export function makeId(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

// ============================================================================
// TIME & DAY HELPERS (Asia/Manila aware)
// ============================================================================

export function parseTimeToMinutes(raw: string): number | null {
  if (!raw) return null;
  const cleaned = raw
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '')
    .replace(/\.(\d)/g, ':$1')
    .replace(/^(\d{1,2})(\d{2})(AM|PM|A|P)?$/, '$1:$2$3');

  const match = cleaned.match(/^(\d{1,2}):(\d{2})(AM|PM|A|P)?$/);
  if (!match) return null;

  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const meridiem = match[3] || '';

  if (!Number.isFinite(hours) || !Number.isFinite(minutes) || minutes < 0 || minutes > 59) {
    return null;
  }

  if (meridiem === 'AM' || meridiem === 'A') {
    if (hours === 12) hours = 0;
  } else if (meridiem === 'PM' || meridiem === 'P') {
    if (hours < 12) hours += 12;
  }

  if (hours < 0 || hours > 23) return null;
  return hours * 60 + minutes;
}

export function parseTimeRange(raw: string): { start: number | null; end: number | null } {
  if (!raw || /\bTBA\b/i.test(raw)) return { start: null, end: null };
  const parts = raw
    .replace(/[–—~]|(?:\s+TO\s+)/gi, '-')
    .split('-')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length < 2) return { start: null, end: null };

  const startRaw = parts[0];
  const endRaw = parts[1];
  const startMeridiem = startRaw.match(/(AM|PM|A|P)\s*$/i)?.[1]?.toUpperCase() ?? null;
  const endMeridiem = endRaw.match(/(AM|PM|A|P)\s*$/i)?.[1]?.toUpperCase() ?? null;

  let start = parseTimeToMinutes(startRaw);
  let end = parseTimeToMinutes(endRaw);

  if (start !== null && end !== null) {
    // Infer meridiem when only the end time specifies AM/PM (e.g. "1:00-2:30PM" or "10:30-12:00PM")
    if (!startMeridiem && endMeridiem && (endMeridiem === 'PM' || endMeridiem === 'P')) {
      const startHour = Math.floor(start / 60);
      if (startHour >= 1 && startHour <= 11 && start + 720 < end) {
        start += 720;
      } else if (start > end && startHour >= 1 && startHour <= 11) {
        // e.g. "11:00 - 1:00PM" stays 11:00 AM - 1:00 PM
      }
    }
    // Infer PM for PH daytime class hours when no AM/PM provided (e.g. "1:00-2:30")
    if (!startMeridiem && !endMeridiem) {
      if (start >= 60 && start < 420) start += 720;
      if (end >= 60 && end < 420) end += 720;
      if (end <= start && end + 720 <= 1320) end += 720;
    }
    if (end <= start) {
      return { start: null, end: null };
    }
  }

  return { start, end };
}

export function formatMinutesTo12h(minutes: number | null): string {
  if (minutes === null || !Number.isFinite(minutes)) return 'TBA';
  const clamped = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const h24 = Math.floor(clamped / 60);
  const m = clamped % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function formatMinutesToInput(minutes: number | null): string {
  if (minutes === null || !Number.isFinite(minutes)) return '';
  const clamped = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(clamped / 60)).padStart(2, '0')}:${String(clamped % 60).padStart(2, '0')}`;
}

export function parseInputTimeToMinutes(value: string): number | null {
  if (!value || !/^\d{2}:\d{2}$/.test(value)) return null;
  const [h, m] = value.split(':').map(Number);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

export function parseDaysToken(raw: string): DayKey[] {
  if (!raw) return [];
  const upper = raw.toUpperCase().trim();
  const out = new Set<DayKey>();

  const rangeMatch = upper.match(/\b(MON(?:DAY)?|TUE(?:S|SDAY)?|WED(?:NESDAY)?|THU(?:R|RS|RSDAY)?|FRI(?:DAY)?|SAT(?:URDAY)?)\s*[-–]\s*(MON(?:DAY)?|TUE(?:S|SDAY)?|WED(?:NESDAY)?|THU(?:R|RS|RSDAY)?|FRI(?:DAY)?|SAT(?:URDAY)?)\b/);
  if (rangeMatch) {
    const mapSingle = (tok: string): DayKey | null => {
      if (tok.startsWith('MON')) return 'MON';
      if (tok.startsWith('TUE')) return 'TUE';
      if (tok.startsWith('WED')) return 'WED';
      if (tok.startsWith('THU')) return 'THU';
      if (tok.startsWith('FRI')) return 'FRI';
      if (tok.startsWith('SAT')) return 'SAT';
      return null;
    };
    const a = mapSingle(rangeMatch[1]);
    const b = mapSingle(rangeMatch[2]);
    if (a && b) {
      const ia = DAY_ORDER.indexOf(a);
      const ib = DAY_ORDER.indexOf(b);
      for (let i = Math.min(ia, ib); i <= Math.max(ia, ib); i++) {
        out.add(DAY_ORDER[i]);
      }
      return Array.from(out);
    }
  }

  // Split by common separators first
  const tokens = upper
    .split(/[\s/,&;]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  for (const tok of tokens) {
    if (tok === 'MON' || tok === 'MONDAY') {
      out.add('MON');
    } else if (tok === 'TUE' || tok === 'TUES' || tok === 'TUESDAY') {
      out.add('TUE');
    } else if (tok === 'WED' || tok === 'WEDNESDAY') {
      out.add('WED');
    } else if (tok === 'THU' || tok === 'THUR' || tok === 'THURS' || tok === 'THURSDAY' || tok === 'TH' || tok === 'R') {
      out.add('THU');
    } else if (tok === 'FRI' || tok === 'FRIDAY') {
      out.add('FRI');
    } else if (tok === 'SAT' || tok === 'SATURDAY') {
      out.add('SAT');
    } else if (/^[MTWRFSH]+$/.test(tok)) {
      // Compact string like MWF, TTH, MW, MTH, TF, TTHS
      let i = 0;
      while (i < tok.length) {
        if (tok[i] === 'T' && tok[i + 1] === 'H') {
          out.add('THU');
          i += 2;
        } else if (tok[i] === 'M') {
          out.add('MON');
          i += 1;
        } else if (tok[i] === 'T') {
          out.add('TUE');
          i += 1;
        } else if (tok[i] === 'W') {
          out.add('WED');
          i += 1;
        } else if (tok[i] === 'R' || tok[i] === 'H') {
          out.add('THU');
          i += 1;
        } else if (tok[i] === 'F') {
          out.add('FRI');
          i += 1;
        } else if (tok[i] === 'S') {
          out.add('SAT');
          i += 1;
        } else {
          i += 1;
        }
      }
    }
  }

  return DAY_ORDER.filter((d) => out.has(d));
}

export function getManilaNowParts(now: Date = new Date()): {
  dayKey: DayKey | 'SUN';
  minutes: number;
  isoDate: string;
} {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Manila',
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const wd = get('weekday').toUpperCase();
  const dayKey: DayKey | 'SUN' =
    wd === 'MON'
      ? 'MON'
      : wd === 'TUE'
      ? 'TUE'
      : wd === 'WED'
      ? 'WED'
      : wd === 'THU'
      ? 'THU'
      : wd === 'FRI'
      ? 'FRI'
      : wd === 'SAT'
      ? 'SAT'
      : 'SUN';
  const rawHour = Number(get('hour'));
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(get('minute'));
  const isoDate = `${get('year')}-${get('month')}-${get('day')}`;
  return {
    dayKey,
    minutes: (Number.isFinite(hour) ? hour : 0) * 60 + (Number.isFinite(minute) ? minute : 0),
    isoDate,
  };
}

// ============================================================================
// SMART UMAK COR PARSER (Digital PDF, OCR Photo, or Pasted Text)
// ============================================================================

export interface ParsedCorResult {
  meta: CorDocumentMeta;
  courses: AcademicCourse[];
  warnings: string[];
}

const HEADER_NOISE_RE =
  /^(?:REPUBLIC OF THE PHILIPPINES|CITY OF MAKATI|UNIVERSITY OF MAKATI|CERTIFICATE OF REGISTRATION|OFFICIAL COR|ENCODED COURSES?\(?S?\)?|CFN\b|SUBJECT CODE|COURSE CODE|DESCRIPTIVE TITLE|TIME\/DAY|TOTAL UNITS|PLEASE REGISTER ME|NOTICE TO EVERY STUDENT|STUDENT'?S?\s*SIGNATURE|ASSESSMENT|TUITION(?:\s+FEE)?|MISCELLANEOUS|PAYMENT(?:\s+DETAILS|\s+MODE)?|REFERENCE NUMBER|PROUD MAKATIZEN|ENERGY FEE|LIBRARY FEE|TBL HUB|TOKEN FEE|TOTAL PAYABLE|APPROVED(?:\s+BY)?|ASSESSED AND VALIDATED|REGISTRAR|PAGE \d+|DATE\s*(?:PRINTED|:)|PRINTED ON|STUDENT COPY|SCHOOL COPY|(?:MALE|FEMALE)\b|GENDER\b|DATE OF BIRTH\b|BIRTHDATE\b|STUDENT NO\.?\b|ADDRESS\b|GUARDIAN\b|UMAK EMAIL\b|YEAR LEVEL\b|ACADEMIC YEAR\b)/i;

const TABLE_START_RE =
  /(?:ENCODED\s+COURSE\(?S?\)?|\bCFN\b.*\b(?:COURSE\s*CODE|CODE)\b.*\b(?:UNITS?|TIME|DAYS?|ROOM)\b)/i;

const TABLE_END_RE =
  /^(?:TOTAL\s+UNITS?\b|PLEASE\s+REGISTER\s+ME|NOTICE\s+TO\s+EVERY\s+STUDENT|STUDENT'?S?\s*SIGNATURE|ASSESSMENT\b|TUITION\s+FEE\b|PAYMENT\s+DETAILS\b)/i;

const DAY_TIME_INLINE_RE =
  /\b(MON(?:DAY)?|TUE(?:S|SDAY)?|WED(?:NESDAY)?|THU(?:R|RS|RSDAY)?|FRI(?:DAY)?|SAT(?:URDAY)?|TTHS?|MWF|MTH|MW|MF|WF|TF|TH|[MTWFS](?:\s*[/,]\s*(?:TH|MON|TUE|WED|THU|FRI|SAT|[MTWFS]))*)\s+((?:\d{1,2}[:.]\d{2}\s*(?:AM|PM|A|P)?)\s*[-–—~]\s*(?:\d{1,2}[:.]\d{2}\s*(?:AM|PM|A|P)?)|TBA)/i;

const TIME_RANGE_GLOBAL_RE =
  /\b(\d{1,2}[:.]\d{2}\s*(?:AM|PM|A|P)?)\s*[-–—~]\s*(\d{1,2}[:.]\d{2}\s*(?:AM|PM|A|P)?)\b/gi;

const TIME_DAY_INLINE_RE =
  /\b((?:\d{1,2}[:.]\d{2}\s*(?:AM|PM|A|P)?)\s*[-–—~]\s*(?:\d{1,2}[:.]\d{2}\s*(?:AM|PM|A|P)?))\s+(MON(?:DAY)?|TUE(?:S|SDAY)?|WED(?:NESDAY)?|THU(?:R|RS|RSDAY)?|FRI(?:DAY)?|SAT(?:URDAY)?|TTHS?|MWF|MTH|MW|MF|WF|TF|TH|[MTWFS](?:\s*[/,]\s*(?:TH|MON|TUE|WED|THU|FRI|SAT|[MTWFS]))*)\b/i;

const COURSE_CODE_RE =
  /^([A-Z]{2,6}\s*-?\s*\d{2,4}[A-Z]?)(?:\s+|$)/;

const CFN_TOKEN_RE = /^([A-Z][0-9A-Z]{6,9})$/;
const CFN_LINE_RE = /^([A-Z][0-9]{6,9}|[A4][2Z][0-9O]{5,7}|A[A-Z0-9]{6,8})\b/;

const UMAK_CODE_RE = /^([A-Z]{2,8}(?:-[A-Z0-9]{1,4})?(?:\s+\d{1,4}[A-Z]?)?|\d{0,1}[A-Z]{2,6}\s*-?\s*\d{1,4}[A-Z]?)$/;

const SECTION_TOKEN_RE =
  /\b((?:I{1,3}|IV|V|[1-5])-[A-Z0-9]{2,10}|[A-Z]{2,6}-\d[A-Z0-9]{0,3})\b/;

const OCR_SECTION_INLINE_RE =
  /(?:^|\s)([\[(<!|l1I]{1,3}-[A-Z0-9]{2,10}|(?:I{1,3}|IV|V|[1-5])-[A-Z0-9]{2,10})(?=\s|$)/i;

const WORD_YEAR_MAP: Record<string, string> = {
  FIRST: 'First Year',
  '1ST': '1st Year',
  SECOND: 'Second Year',
  '2ND': '2nd Year',
  THIRD: 'Third Year',
  '3RD': '3rd Year',
  FOURTH: 'Fourth Year',
  '4TH': '4th Year',
  FIFTH: 'Fifth Year',
  '5TH': '5th Year',
};

function cleanSpace(str: string): string {
  return str.replace(/\s+/g, ' ').trim();
}

function normalizeOcrTimeString(raw: string): string {
  return raw
    .replace(/(?<![\d:])[OoQq]0([1-9]\d{2})(?=\s*(?:A\.?M\.?|P\.?M\.?|AN|PN|$|\b))/gi, '0$1')
    .replace(/[OoQq]/g, '0')
    .replace(/[Il|!t]/g, '1')
    .replace(/[Ss](?=\d|\s*[:.])/g, '5')
    .replace(/(\d{1,2})\s*[,.;:]\s*[1lI|](\d{2})\s*(AM|PM|AN|PN|A\.?M\.?|P\.?M\.?)\b/gi, '$1:$2 $3')
    .replace(/(\d{1,2})\s*[,.;:]\s*(\d{2})/g, '$1:$2')
    .replace(/\b([012]\d)2([0-5]\d)\s*(AM|PM|AN|PN|A\.?M\.?|P\.?M\.?)\b/gi, '$1:$2 $3')
    .replace(/\b(\d{1,2})(\d{2})\s*(AM|PM|AN|PN|A\.?M\.?|P\.?M\.?)\b/gi, '$1:$2 $3')
    .replace(/\bAN\b/gi, 'AM')
    .replace(/\bPN\b/gi, 'PM')
    .replace(/A\.?M\.?/gi, 'AM')
    .replace(/P\.?M\.?/gi, 'PM')
    .replace(/[–—~_]+/g, '-')
    .replace(/(\d)\s*-\s*(\d)/g, '$1-$2')
    .replace(/\s+/g, ' ')
    .trim();
}

const OCR_TIME_RANGE_RE =
  /(?<![A-Za-z0-9])([OoQq]?[0-2OIl|t]?[0-9OIl|t](?:[:.,;][1lI|]?\d{2}|2[0-5]\d|\d{2})\s*(?:A\.?M\.?|P\.?M\.?|AN|PN)?)\s*[-–—~]\s*([OoQq]?[0-2OIl|t]?[0-9OIl|t](?:[:.,;][1lI|]?\d{2}|2[0-5]\d|\d{2})\s*(?:A\.?M\.?|P\.?M\.?|AN|PN)?)(?![A-Za-z0-9])/gi;

function extractTimeRangesWithSpans(raw: string): Array<{
  startIdx: number;
  endIdx: number;
  start: number;
  end: number;
}> {
  const out: Array<{ startIdx: number; endIdx: number; start: number; end: number }> = [];
  if (!raw || /\bTBA\b/i.test(raw)) return out;
  OCR_TIME_RANGE_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = OCR_TIME_RANGE_RE.exec(raw)) !== null) {
    const startRaw = normalizeOcrTimeString(m[1]);
    const endRaw = normalizeOcrTimeString(m[2]);
    // Must contain at least one AM/PM marker or colon/dot so we never match random room numbers like "B3 - 413"
    if (!/(AM|PM|:)/i.test(`${startRaw} ${endRaw}`)) continue;
    const parsed = parseTimeRange(`${startRaw}-${endRaw}`);
    if (parsed.start !== null && parsed.end !== null) {
      out.push({
        startIdx: m.index,
        endIdx: m.index + m[0].length,
        start: parsed.start,
        end: parsed.end,
      });
    }
  }
  return out;
}

/**
 * Cleans a room string extracted from OCR rows while fixing common OCR misreads
 * ("83 - 415" -> "B3 - 415", "Volieyball" -> "Volleyball") and preserving Court E.
 */
function cleanOcrRoomText(raw: string): string {
  let cleaned = cleanSpace(raw).replace(/^[,;|\-\s]+|[,;|\-\s]+$/g, '');
  // Common OCR building misreads
  cleaned = cleaned
    .replace(/\b(?:B8|8|R)([1-3])\s*-\s*(\d{3})\b/gi, 'B$1 - $2')
    .replace(/\bHPS[EHFB8]{1,2}\s*-\s*(\d)/gi, 'HPSB - $1')
    .replace(/\bHPS\s*-\s*(\d)/gi, 'HPSB - $1')
    .replace(/\bVo[l1i]{2}eyba[l1]{2}\b/gi, 'Volleyball')
    .replace(/\b(B\d|HPSB|ACAD|ADMIN|NB|SB|EB|WB|CB|LAB)\s*-\s*(\d)/gi, '$1 - $2')
    .replace(/,\s*$/, '')
    .trim();
  // Remove stray title words only if they precede or trail cleanly without wiping out "Court E"
  cleaned = cleaned
    .replace(/\b(?:EMERGING\s+TECHNOLOGIES|TECHNOLOGIES|FITNESS\s+4\s*\(?PATHFIT\s*4\)?\s*:?\s*SPORTS\s*-?\s*TEAM|PATHFIT\s*4\s*:?\s*SPORTS\s*-?\s*TEAM)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[,;|\-\s]+|[,;|\-\s]+$/g, '')
    .trim();
  return cleaned || 'TBA';
}

function normalizeOcrDayToken(raw: string): string {
  let token = raw.toUpperCase().replace(/[^A-Z0-9/,&\s-]/g, '').trim();
  // Common Tesseract confusions inside UMak compact day codes
  if (token === 'HTH' || token === 'M7H' || token === 'MIH' || token === 'MTN' || token === 'M1H' || token === 'NTH') {
    token = 'MTH';
  } else if (token === '7F' || token === 'TE' || token === 'IF' || token === '1F' || token === 'T8') {
    token = 'TF';
  } else if (token === '1H' || token === '7H' || token === 'TN' || token === 'IH') {
    token = 'TH';
  } else if (token === '5' || token === '$') {
    token = 'S';
  }
  return token;
}

export function hasCleanCorDays(raw: string): boolean {
  const norm = normalizeOcrDayToken(raw);
  return parseDaysToken(norm).length > 0;
}

function normalizeOcrUnits(raw: string): number | null {
  const cleaned = raw
    .trim()
    .toUpperCase()
    .replace(/[,]/g, '.')
    .replace(/[OQ]/g, '0')
    .replace(/[IL|]/g, '1')
    .replace(/S/g, '5');

  const pairMatch = cleaned.match(/\b([0-9])\s*\/\s*([0-9])\b/);
  if (pairMatch) {
    const val = Number(pairMatch[1]) + Number(pairMatch[2]);
    return val >= 0 && val <= 12 ? val : null;
  }

  const numMatch = cleaned.match(/\b(\d{1,2}(?:\.\d{1,2})?)\b/);
  if (!numMatch) return null;
  let val = Number(numMatch[1]);
  // Common OCR missing decimal point: "30" -> 3.0, "20" -> 2.0, "10" -> 1.0, "50" -> 5.0
  if (val >= 10 && val <= 60 && val % 10 === 0) {
    val = val / 10;
  }
  if (!Number.isFinite(val) || val < 0 || val > 12) return null;
  return val;
}

function normalizeOcrSection(raw: string): string {
  const cleaned = cleanSpace(raw)
    .toUpperCase()
    .replace(/[\[(<!|]\s*[I1l]-/g, 'II-')
    .replace(/\b(?:IL|LI|11|1I|I1|ll|I[|!]|l[|!])-/g, 'II-')
    .replace(/\b(?:III|1II|I1I|II1|Ill)-/g, 'III-')
    .replace(/\s*-\s*/g, '-');
  return cleaned;
}

function isLikelyCfn(token: string): boolean {
  const t = token.trim().toUpperCase();
  if (!t) return false;
  if (/^[A-Z]\d{7,8}$/.test(t)) return true;
  if (/^[A4][2Z0-9]{2}[0-9O]{4,6}$/.test(t) && (t.match(/\d/g)?.length ?? 0) >= 5) return true;
  return CFN_TOKEN_RE.test(t) && (t.match(/\d/g)?.length ?? 0) >= 5;
}

function extractTimeRanges(raw: string): Array<{ start: number | null; end: number | null }> {
  if (!raw || /\bTBA\b/i.test(raw)) return [];
  const withSpans = extractTimeRangesWithSpans(raw);
  if (withSpans.length > 0) {
    return withSpans.map((t) => ({ start: t.start, end: t.end }));
  }
  const normalized = normalizeOcrTimeString(raw);
  const ranges: Array<{ start: number | null; end: number | null }> = [];
  let m: RegExpExecArray | null;
  TIME_RANGE_GLOBAL_RE.lastIndex = 0;
  while ((m = TIME_RANGE_GLOBAL_RE.exec(normalized)) !== null) {
    const parsed = parseTimeRange(`${m[1]}-${m[2]}`);
    if (parsed.start !== null && parsed.end !== null) {
      ranges.push(parsed);
    }
  }
  if (ranges.length === 0) {
    const parts = normalized.split(/[,;]+/).map((p) => p.trim()).filter(Boolean);
    for (const part of parts) {
      const parsed = parseTimeRange(part);
      if (parsed.start !== null && parsed.end !== null) {
        ranges.push(parsed);
      }
    }
  }
  return ranges;
}

export function countValidCorTimeSlots(raw: string): number {
  return extractTimeRanges(raw).filter((t) => t.start !== null && t.end !== null).length;
}

function splitRooms(raw: string): string[] {
  const cleaned = cleanSpace(raw).replace(/^[,;|\-\s]+|[,;|\-\s]+$/g, '');
  if (!cleaned) return [];
  // Normalize space-separated dual building rooms (e.g. "B3 - 413 HPSB - 906" -> "B3 - 413, HPSB - 906")
  const normalizedMulti = cleaned.replace(
    /\b(\d{3,4}[A-Z]?)\s+(?=(?:B\d|8\d|B8\d|HPS[A-Z]{0,2}|ACAD|ADMIN|NB|SB|EB|WB|CB|LAB)\s*-)/gi,
    '$1, '
  );
  return normalizedMulti
    .split(/\s*[,;]\s*/)
    .map((r) => cleanOcrRoomText(r))
    .filter((r) => r.length > 0 && r !== 'TBA');
}

/**
 * Pairs UMak's multi-day codes (e.g. "MTH", "TF") with comma-separated times and rooms.
 * - "MTH" + 2 times + 2 rooms -> Mon gets time[0]/room[0], Thu gets time[1]/room[1].
 * - "TF" + 2 times + 1 room -> Tue gets time[0]/room[0], Fri gets time[1]/room[0].
 * - "MTH" + 1 time + 2 rooms -> Mon gets time[0]/room[0], Thu gets time[0]/room[1].
 * - "M/W" + 1 time + 1 room -> single combined slot with [MON, WED].
 */
function buildSlotsFromDaysTimesRooms(
  daysRaw: string,
  timeRaw: string,
  roomRaw: string,
  preParsedTimes?: Array<{ start: number; end: number }>
): ScheduleSlot[] {
  const normalizedDays = normalizeOcrDayToken(daysRaw);
  const days = parseDaysToken(normalizedDays);
  const times = preParsedTimes ?? extractTimeRanges(timeRaw);
  const rooms = splitRooms(roomRaw);

  if (days.length === 0) {
    return [];
  }

  const needsSplit = days.length > 1 && (times.length > 1 || rooms.length > 1);
  if (!needsSplit) {
    const t = times[0] ?? { start: null, end: null };
    return [
      {
        id: makeId('slot'),
        days,
        startMinutes: t.start,
        endMinutes: t.end,
        room: rooms[0] || 'TBA',
      },
    ];
  }

  const slots: ScheduleSlot[] = [];
  for (let i = 0; i < days.length; i++) {
    const day = days[i];
    const t = times[i] ?? times[times.length - 1] ?? { start: null, end: null };
    const room = rooms[i] ?? rooms[rooms.length - 1] ?? 'TBA';
    slots.push({
      id: makeId('slot'),
      days: [day],
      startMinutes: t.start,
      endMinutes: t.end,
      room: room || 'TBA',
    });
  }
  return slots;
}

function cleanMetadataValue(val: string): string {
  return cleanSpace(
    val
      .split(/\s*\|\s*|\s{2,}|\b(?:ACADEMIC\s+YEAR|YEAR\s+LEVEL|UMAK\s+EMAIL|STUDENT\s*(?:NO|ID)|EMPLOYEE\s*(?:NO|ID)|GENDER|DATE\s+OF\s+BIRTH|ADDRESS|GUARDIAN|COLLEGE|SECTION|ID\s*NO)\b/i)[0] ?? ''
  ).replace(/^[:\-|\s]+|[:\-|\s]+$/g, '');
}

function extractCorMetadata(lines: string[], sourceFileName: string, mode: 'student' | 'faculty'): CorDocumentMeta {
  const joined = lines.join('\n');

  const syMatch =
    joined.match(/\b(?:A\.?Y\.?|S\.?Y\.?|SCHOOL\s*YEAR|ACAD(?:EMIC)?\s*YEAR(?:\s*(?:&|AND)\s*SEM(?:ESTER)?)?)[\s:|#-]*([2]\d{3}\s*[-–]\s*[2]\d{3})/i) ??
    joined.match(/\b(20[2-3]\d\s*[-–]\s*20[2-3]\d)\b/);

  const semMatch = joined.match(/\b(1ST|FIRST|2ND|SECOND|3RD|THIRD|MIDYEAR|SUMMER)\s*(?:SEM(?:ESTER)?|TERM)\b/i) ??
    joined.match(/\b(?:A\.?Y\.?|SCHOOL\s*YEAR|ACAD(?:EMIC)?\s*YEAR)[^\n]*\b(1ST|FIRST|2ND|SECOND|3RD|THIRD|MIDYEAR|SUMMER)\b/i);

  const idMatch =
    joined.match(/\b(?:STUDENT(?:\s*(?:NO\.?|ID|NUMBER))?|EMPLOYEE(?:\s*(?:NO\.?|ID|NUMBER))?|ID\s*(?:NO\.?|#))[\s:|#-]*([AK]\d{7,9}|\d{4,}-\d{2,}|\d{7,10}|[A-Z]{1,3}-\d{4,8})\b/i) ??
    joined.match(/\b([AK]1\d{7})\b/);

  const nameMatch = joined.match(/\b(?:STUDENT\s+NAME|FACULTY\s+NAME|NAME)[ \t:|]+([A-Z][A-Za-z.,'\- \t]{3,56})/i);
  const rawName = nameMatch ? cleanMetadataValue(nameMatch[1]) : '';
  const studentOrFacultyName =
    rawName && !/^(?:name|address|guardian|student|faculty|college|program|gender|date|year|umak|encoded)$/i.test(rawName)
      ? rawName
      : '';
  const programMatch = joined.match(/\b(?:PROGRAM\/MAJOR|PROGRAM|DEGREE|COURSE)[ \t:|]+([A-Z][A-Za-z0-9 \t\-&()]{4,70})/i);
  const rawProgram = programMatch ? cleanMetadataValue(programMatch[1]) : '';
  const program =
    rawProgram && !/^(?:code|title|name|address|guardian|year|major|college)$/i.test(rawProgram)
      ? rawProgram
      : '';

  const yearWordMatch = joined.match(/\b(?:YEAR\s*LEVEL[\s:|]*)?(FIRST|SECOND|THIRD|FOURTH|FIFTH|1ST|2ND|3RD|4TH|5TH)\s*YEAR\b/i);
  const yearNumMatch = joined.match(/\bYEAR\s*(?:LEVEL)?[\s:|]*([1-5])\b/i);

  let semester = '1st Semester';
  if (semMatch) {
    const tok = semMatch[1].toUpperCase();
    if (tok.startsWith('2') || tok === 'SECOND') semester = '2nd Semester';
    else if (tok.startsWith('3') || tok === 'THIRD') semester = '3rd Semester';
    else if (tok === 'MIDYEAR' || tok === 'SUMMER') semester = 'Midyear / Summer';
  }

  let yearLevel = '';
  if (yearWordMatch) {
    yearLevel = WORD_YEAR_MAP[yearWordMatch[1].toUpperCase()] ?? cleanSpace(yearWordMatch[0]);
  } else if (yearNumMatch) {
    yearLevel = `Year ${yearNumMatch[1]}`;
  }

  return {
    schoolYear: syMatch ? `AY ${syMatch[1].replace(/\s*/g, '').replace('–', '-')}` : 'AY 2026-2027',
    semester,
    studentOrFacultyName,
    idNumber: idMatch ? idMatch[1].toUpperCase() : '',
    program,
    yearLevel,
    totalUnits: 0,
    sourceFileName: sourceFileName || 'COR Text',
    uploadedAt: new Date().toISOString(),
    mode,
  };
}

function extractSlotFromLine(line: string): {
  slot: ScheduleSlot | null;
  slots: ScheduleSlot[];
  beforeText: string;
  afterText: string;
} {
  let match = line.match(DAY_TIME_INLINE_RE);
  let daysRaw = '';
  let timeRaw = '';

  if (match) {
    daysRaw = match[1];
    timeRaw = match[2];
  } else {
    match = line.match(TIME_DAY_INLINE_RE);
    if (match) {
      timeRaw = match[1];
      daysRaw = match[2];
    }
  }

  if (!match || match.index === undefined) {
    return { slot: null, slots: [], beforeText: line, afterText: '' };
  }

  const beforeText = cleanSpace(line.slice(0, match.index));
  const afterText = cleanSpace(line.slice(match.index + match[0].length));

  // Extract room token from start of afterText (supports "B3 - 413, HPSB - 906", "HPSB - Volleyball Court E", "HPSB 1005")
  let room = 'TBA';
  let remainingAfter = afterText;
  const roomMatch = afterText.match(
    /^((?:BLDG\.?\s*\d+\s*(?:RM\.?\s*\w+)?|(?:HPSB|ACAD|ADMIN|NB|SB|EB|WB|CB|LAB|CL|COMPLAB|AVR|GYM|OVAL|ROOM|RM\.?|B\d+)\s*[-#]?\s*[A-Z0-9]{1,6}(?:\s*,\s*(?:HPSB|ACAD|ADMIN|NB|SB|EB|WB|CB|LAB|CL|B\d+)\s*[-#]?\s*[A-Z0-9]{1,6})*|ONLINE|VIRTUAL|SYNCHRONOUS|ASYNC(?:HRONOUS)?|TBA))\b/i
  );
  if (roomMatch) {
    room = cleanSpace(roomMatch[1]);
    remainingAfter = cleanSpace(afterText.slice(roomMatch[0].length));
  } else if (afterText) {
    const firstChunk = afterText.split(/\s{2,}|\||\t/)[0]?.trim();
    if (firstChunk && firstChunk.length <= 28 && !/\b(PROF|MR|MS|MRS|DR|ENGR)\.?\b/i.test(firstChunk)) {
      room = firstChunk;
      remainingAfter = cleanSpace(afterText.slice(firstChunk.length));
    }
  }

  const slots = buildSlotsFromDaysTimesRooms(daysRaw, timeRaw, room);
  if (slots.length === 0) {
    return { slot: null, slots: [], beforeText: line, afterText: '' };
  }

  return {
    slot: slots[0],
    slots,
    beforeText,
    afterText: remainingAfter,
  };
}

function cleanInstructorText(raw: string): string {
  const cleaned = cleanSpace(
    raw
      .replace(/^[\s\-|/,;:]+|[\s\-|/,;:]+$/g, '')
      .replace(/\b(LEC|LAB|UNITS?|CREDITS?|TOTAL)\b.*$/i, '')
  );
  if (cleaned.length < 3 || cleaned.length > 52) return '';
  if (/^\d+$/.test(cleaned)) return '';
  return cleaned;
}

/**
 * Parses a pipe-delimited 8-column UMak COR row:
 * CFN | Course Code | Descriptive Title | Section | Units | Time | Days | Room
 * (Also gracefully handles 7-column rows without CFN.)
 */
function parseUmakPipeRow(line: string, index: number): AcademicCourse | null {
  const cells = line.split('|').map((c) => cleanSpace(c));
  if (cells.length < 6) return null;

  let offset = 0;
  if (isLikelyCfn(cells[0]) || /^A\d{5,}$/i.test(cells[0])) {
    offset = 1;
  }
  let codeRaw = (cells[offset] ?? '').toUpperCase().replace(/\s*-\s*/g, '-').trim();
  if (!codeRaw || HEADER_NOISE_RE.test(codeRaw) || /^COURSE\s*CODE$/i.test(codeRaw)) return null;
  if (!/[A-Z]{2,}/i.test(codeRaw)) return null;

  const titleRaw = cleanSpace(cells[offset + 1] ?? '');
  if (
    (/^(?:PEA|PE4)$/i.test(codeRaw) || (/^PE$/i.test(codeRaw) && /\b(?:PATHFIT|FITNESS)\s*4\b/i.test(titleRaw)))
  ) {
    codeRaw = 'PE 4';
  }
  const sectionRaw = normalizeOcrSection(cells[offset + 2] ?? '');
  const unitsRaw = cells[offset + 3] ?? '';
  const timeRaw = cells[offset + 4] ?? '';
  const daysRaw = cells[offset + 5] ?? '';
  const roomRaw = cleanOcrRoomText(cells.slice(offset + 6).join(' ')) || 'TBA';

  // Guard against mis-aligned header/metadata rows
  if (/^(?:COLLEGE|PROGRAM|NAME|ADDRESS|GUARDIAN|DATE|TOTAL|NOTICE|TUITION)/i.test(codeRaw)) {
    return null;
  }

  const parsedUnits = normalizeOcrUnits(unitsRaw);
  const units = parsedUnits !== null ? parsedUnits : 3;
  const slots = buildSlotsFromDaysTimesRooms(daysRaw, timeRaw, roomRaw);

  // If the time/days cell looks completely empty and it's not a real course code, reject
  if (slots.length === 0 && parsedUnits === null && !UMAK_CODE_RE.test(codeRaw)) {
    return null;
  }

  return {
    id: makeId('crs'),
    code: cleanSpace(codeRaw),
    title: titleRaw || cleanSpace(codeRaw),
    units,
    section: sectionRaw,
    instructor: '',
    colorId: COURSE_COLORS[index % COURSE_COLORS.length].id,
    slots,
    grade: '',
    maxAbsences: 3,
  };
}

/**
 * Separates any trailing/standalone room fragment (e.g. "Court E", "HPSB - 1003", "1003", "B3 - 415")
 * from a wrapped descriptive title continuation on a non-pipe UMak COR continuation line.
 */
function splitWrappedContinuationText(
  fragment: string,
  prevRoomEndsIncomplete: boolean
): { titleAdd: string; roomAdd: string } {
  const txt = cleanSpace(fragment);
  if (!txt) return { titleAdd: '', roomAdd: '' };

  // Pure trailing room number wrapping after "HPSB -" or "B3 -"
  if (prevRoomEndsIncomplete && /^\d{3,4}[A-Z]?$/i.test(txt)) {
    return { titleAdd: '', roomAdd: txt };
  }

  // Whole fragment is a building/room token (e.g. "HPSB - 1003", "B3 - 415", "Court E")
  if (
    /^(?:(?:HPSB|HPS[EF8]?|B\d+|83|ACAD|ADMIN|NB|SB|EB|WB|CB|LAB|CL|AVR|GYM|OVAL)\s*[-#]?\s*[A-Z0-9,\s-]*|(?:Volleyball\s+)?Court\s+[A-Z0-9]{1,4})$/i.test(
      txt
    )
  ) {
    return { titleAdd: '', roomAdd: txt };
  }

  // Mixed line: e.g. "FITNESS 4 (PATHFIT 4) : SPORTS - TEAM   Court E" or "... HPSB - 1003"
  const trailingRoomMatch = txt.match(
    /^(.*?)\s+((?:(?:HPSB|HPS[EF8]?|B\d+|83|ACAD|ADMIN|NB|SB|EB|WB|CB|LAB|AVR|GYM|OVAL)\s*[-#]?\s*[A-Z0-9,\s-]+|(?:Volleyball\s+)?Court\s+[A-Z0-9]{1,4}))$/i
  );
  if (trailingRoomMatch) {
    return {
      titleAdd: cleanSpace(trailingRoomMatch[1]),
      roomAdd: cleanSpace(trailingRoomMatch[2]),
    };
  }

  return { titleAdd: txt, roomAdd: '' };
}

function appendRoomPiece(existingRoom: string, piece: string): string {
  const p = cleanSpace(piece);
  if (!p) return existingRoom;
  if (!existingRoom || existingRoom === 'TBA') return p;
  if (/[-,]\s*$/.test(existingRoom)) {
    return `${existingRoom.trim()} ${p}`;
  }
  if (/(?:Vo[l1i]{2}eyba[l1]{2}|Basketball|Track)$/i.test(existingRoom) && /^Court\b/i.test(p)) {
    return `${existingRoom} ${p}`;
  }
  return `${existingRoom}, ${p}`;
}

/**
 * Parses a CFN-anchored UMak COR block while preserving line breaks so wrapped multi-line
 * course titles ("EMERGING TECHNOLOGIES", "TECHNOLOGIES", "FITNESS 4...") and rooms
 * ("Court E", "HPSB - 1003") never collide or get truncated.
 */
function parseUmakCfnBlock(block: string | string[], index: number): AcademicCourse | null {
  const rawLines = Array.isArray(block)
    ? block.map((l) => cleanSpace(l)).filter(Boolean)
    : block
        .split(/\r?\n/)
        .map((l) => cleanSpace(l))
        .filter(Boolean);
  if (rawLines.length === 0) return null;

  const line0 = rawLines[0];
  const cfnMatch = line0.match(CFN_LINE_RE);
  if (!cfnMatch) return null;

  const afterCfn = cleanSpace(line0.slice(cfnMatch[0].length));
  if (!afterCfn || HEADER_NOISE_RE.test(afterCfn)) return null;

  // Match course code (supports GERPH, GEAH-GB, MODPHY, APPDET, GEUS, INTPT, NETW2, PE 4, PEA, CS 301)
  const codeMatch = afterCfn.match(
    /^([A-Z]{2,8}\d{0,3}(?:-[A-Z0-9]{1,4})?(?:\s+\d{1,3}[A-Z]?)?)(?=\s+)/i
  );
  if (!codeMatch) return null;
  const code = cleanSpace(codeMatch[1]).toUpperCase().replace(/\s*-\s*/g, '-');
  const rest0 = cleanSpace(afterCfn.slice(codeMatch[0].length));
  if (!rest0) return null;

  const line0Times = extractTimeRangesWithSpans(rest0);
  const parsedTimes: Array<{ start: number; end: number }> = line0Times.map((t) => ({
    start: t.start,
    end: t.end,
  }));

  let leftSide = rest0;
  let rightSide0 = '';

  if (line0Times.length > 0) {
    leftSide = cleanSpace(rest0.slice(0, line0Times[0].startIdx));
    let rem = rest0.slice(line0Times[0].endIdx);
    const offset = line0Times[0].endIdx;
    for (let k = line0Times.length - 1; k >= 1; k--) {
      const s = line0Times[k].startIdx - offset;
      const e = line0Times[k].endIdx - offset;
      if (s >= 0 && e <= rem.length) {
        rem = `${rem.slice(0, s)} ${rem.slice(e)}`;
      }
    }
    rightSide0 = cleanSpace(rem.replace(/^[,;\s]+/, ''));
  } else {
    // Line 0 time unreadable or wrapped — still cleanly split Title | Section | Units | Days+Room!
    const secLineMatch = rest0.match(OCR_SECTION_INLINE_RE);
    if (secLineMatch && secLineMatch.index !== undefined) {
      const secEnd = secLineMatch.index + secLineMatch[0].length;
      const beforeSec = cleanSpace(rest0.slice(0, secLineMatch.index));
      const secTok = normalizeOcrSection(secLineMatch[1]);
      const afterSecRaw = cleanSpace(rest0.slice(secEnd));
      const unitsAndTail = afterSecRaw.match(/^([0-6](?:\.[05])?|[1-6]0)\s*(.*)$/);
      if (unitsAndTail) {
        leftSide = `${beforeSec} ${secTok} ${unitsAndTail[1]}`.trim();
        const tail = cleanSpace(unitsAndTail[2]);
        const tailDayMatch = tail.match(/\b(MTH|M7H|HTH|MWF|TTHS?|TF|7F|TE|TH|MW|MF|WF|[MTWFS])\b\s*(.*)$/i);
        if (tailDayMatch) {
          rightSide0 = `${tailDayMatch[1]} ${tailDayMatch[2]}`.trim();
        }
      }
    }
  }

  // Extract section & units from end of leftSide (Title [Section] [Units]) without index drift
  let section = '';
  let units = 3;
  let titlePart0 = leftSide;

  const inlineSecMatch = titlePart0.match(OCR_SECTION_INLINE_RE);
  if (inlineSecMatch && inlineSecMatch.index !== undefined) {
    section = normalizeOcrSection(inlineSecMatch[1]);
    const afterSec = cleanSpace(titlePart0.slice(inlineSecMatch.index + inlineSecMatch[0].length));
    const parsedU = normalizeOcrUnits(afterSec);
    if (parsedU !== null) units = parsedU;
    titlePart0 = cleanSpace(titlePart0.slice(0, inlineSecMatch.index));
  } else {
    const trailingUnitMatch = titlePart0.match(/\s+([0-6](?:\.[05])?|[1-6]0)\s*$/);
    if (trailingUnitMatch) {
      const parsedU = normalizeOcrUnits(trailingUnitMatch[1]);
      if (parsedU !== null) units = parsedU;
      titlePart0 = cleanSpace(titlePart0.slice(0, trailingUnitMatch.index));
    }
  }

  // Handle classic "PE 4" / "NSTP 1" or "PEA" OCR glitch
  let finalCode = code;
  if (/^PE$/i.test(finalCode) && /^[1-4]\b/.test(titlePart0)) {
    const peNum = titlePart0.match(/^([1-4])\s+(.*)$/);
    if (peNum) {
      finalCode = `PE ${peNum[1]}`;
      titlePart0 = cleanSpace(peNum[2]);
    }
  } else if (/^(?:PEA|PE4)$/i.test(finalCode)) {
    finalCode = 'PE 4';
  } else if (/^NSTP$/i.test(finalCode) && /^[12]\b/.test(titlePart0)) {
    const nstpNum = titlePart0.match(/^([12])\s+(.*)$/);
    if (nstpNum) {
      finalCode = `NSTP ${nstpNum[1]}`;
      titlePart0 = cleanSpace(nstpNum[2]);
    }
  }

  // Extract Days + Room from Line 0 rightSide0
  let daysRaw = '';
  let roomAcc = '';
  if (rightSide0) {
    const dayRoomMatch = rightSide0.match(
      /^([A-Z0-9]{1,5}(?:\s*[/,]\s*[A-Z]{1,3})?)\s+(.*)$/i
    );
    if (dayRoomMatch) {
      const candDay = normalizeOcrDayToken(dayRoomMatch[1]);
      if (parseDaysToken(candDay).length > 0) {
        daysRaw = candDay;
        roomAcc = dayRoomMatch[2];
      } else {
        roomAcc = rightSide0;
      }
    } else {
      const candDay = normalizeOcrDayToken(rightSide0);
      if (parseDaysToken(candDay).length > 0) {
        daysRaw = candDay;
      } else {
        roomAcc = rightSide0;
      }
    }
  }

  // Now process wrapped Continuation Lines (Lines 1..N) cleanly!
  const titleLines: string[] = [titlePart0].filter(Boolean);
  for (let li = 1; li < rawLines.length; li++) {
    const cont = rawLines[li];
    const contTimes = extractTimeRangesWithSpans(cont);
    const incompleteRoom = /[-,]\s*$|Volleyball$/i.test(roomAcc.trim());

    if (contTimes.length > 0) {
      for (const ct of contTimes) {
        parsedTimes.push({ start: ct.start, end: ct.end });
      }
      let beforeTime = cleanSpace(cont.slice(0, contTimes[0].startIdx));
      if (beforeTime) {
        // If Line 0 wrapped before Section/Units (e.g. long title), extract Section & Units right before contTimes[0]
        const contSec = beforeTime.match(OCR_SECTION_INLINE_RE);
        if (contSec && contSec.index !== undefined) {
          const parsedSec = normalizeOcrSection(contSec[1]);
          if (!section) section = parsedSec;
          const afterSec = cleanSpace(beforeTime.slice(contSec.index + contSec[0].length));
          const parsedU = normalizeOcrUnits(afterSec);
          if (parsedU !== null) units = parsedU;
          beforeTime = cleanSpace(beforeTime.slice(0, contSec.index));
        } else if (line0Times.length === 0) {
          const trailingU = beforeTime.match(/\s+([0-6](?:\.[05])?|[1-6]0)\s*$/);
          if (trailingU) {
            const parsedU = normalizeOcrUnits(trailingU[1]);
            if (parsedU !== null) units = parsedU;
            beforeTime = cleanSpace(beforeTime.slice(0, trailingU.index));
          }
        }
        const { titleAdd, roomAdd } = splitWrappedContinuationText(beforeTime, incompleteRoom);
        if (titleAdd) titleLines.push(titleAdd);
        if (roomAdd) roomAcc = appendRoomPiece(roomAcc, roomAdd);
      }

      const afterTime = cleanSpace(
        cont.slice(contTimes[contTimes.length - 1].endIdx).replace(/^[,;\s]+/, '')
      );
      if (afterTime) {
        let tail = afterTime;
        if (!daysRaw) {
          const dm = tail.match(/^([A-Z0-9]{1,5}(?:\s*[/,]\s*[A-Z]{1,3})?)\s+(.*)$/i);
          if (dm && parseDaysToken(normalizeOcrDayToken(dm[1])).length > 0) {
            daysRaw = normalizeOcrDayToken(dm[1]);
            tail = cleanSpace(dm[2]);
          } else if (parseDaysToken(normalizeOcrDayToken(tail)).length > 0) {
            daysRaw = normalizeOcrDayToken(tail);
            tail = '';
          }
        }
        if (tail) {
          roomAcc = appendRoomPiece(roomAcc, tail);
        }
      }
    } else {
      const { titleAdd, roomAdd } = splitWrappedContinuationText(cont, incompleteRoom);
      if (titleAdd) titleLines.push(titleAdd);
      if (roomAdd) roomAcc = appendRoomPiece(roomAcc, roomAdd);
    }
  }

  const fullTitle = cleanSpace(titleLines.join(' ').replace(/^[\s\-|:]+|[\s\-|:]+$/g, '')) || finalCode;
  const cleanedRoom = cleanOcrRoomText(roomAcc || 'TBA');
  const slots = buildSlotsFromDaysTimesRooms(daysRaw, '', cleanedRoom, parsedTimes);

  return {
    id: makeId('crs'),
    code: finalCode,
    title: fullTitle,
    units,
    section,
    instructor: '',
    colorId: COURSE_COLORS[index % COURSE_COLORS.length].id,
    slots,
    grade: '',
    maxAbsences: 3,
  };
}

function finalizeParsedResult(
  meta: CorDocumentMeta,
  courses: AcademicCourse[],
  warnings: string[]
): ParsedCorResult {
  meta.totalUnits = Math.round(courses.reduce((sum, c) => sum + c.units, 0) * 10) / 10;

  if (courses.length === 0) {
    warnings.push(
      'No classes could be detected automatically. Try pasting the COR table text directly, inspecting the detected raw text below, or adding classes manually.'
    );
  } else {
    const missingTimes = courses.filter((c) => c.slots.length === 0).length;
    if (missingTimes > 0) {
      warnings.push(
        `${missingTimes} ${missingTimes === 1 ? 'subject has' : 'subjects have'} no detected day/time — please review before saving.`
      );
    }
  }

  return { meta, courses, warnings };
}

export function parseCorText(
  rawText: string,
  options: { sourceFileName?: string; mode?: 'student' | 'faculty' } = {}
): ParsedCorResult {
  const mode = options.mode ?? 'student';
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.replace(/\t+/g, '  ').trim())
    .filter((l) => l.length > 0);

  const meta = extractCorMetadata(lines, options.sourceFileName ?? 'Uploaded COR', mode);
  const warnings: string[] = [];

  // Scope parsing strictly to the Encoded Course(s) section when UMak headers/footers exist
  let startIdx = 0;
  let endIdx = lines.length;
  for (let i = 0; i < lines.length; i++) {
    if (TABLE_START_RE.test(lines[i])) {
      startIdx = i + 1;
      break;
    }
  }
  for (let i = startIdx; i < lines.length; i++) {
    if (TABLE_END_RE.test(lines[i])) {
      endIdx = i;
      break;
    }
  }
  const tableLines = lines.slice(startIdx, endIdx);

  // Strategy 1: Structured pipe-delimited rows (from column-aware PDF / OCR table extractor)
  const pipeLines = tableLines.filter((l) => l.includes('|') && l.split('|').length >= 6);
  if (pipeLines.length > 0) {
    const pipeCourses: AcademicCourse[] = [];
    for (const pl of pipeLines) {
      const course = parseUmakPipeRow(pl, pipeCourses.length);
      if (course) pipeCourses.push(course);
    }
    if (pipeCourses.length > 0) {
      return finalizeParsedResult(meta, pipeCourses, warnings);
    }
  }

  // Strategy 2: CFN-anchored UMak COR blocks (preserves wrapped multi-line structure)
  const cfnStartIndices = tableLines
    .map((l, idx) => (CFN_LINE_RE.test(l) ? idx : -1))
    .filter((idx) => idx >= 0);

  if (cfnStartIndices.length > 0) {
    const cfnCourses: AcademicCourse[] = [];
    for (let k = 0; k < cfnStartIndices.length; k++) {
      const from = cfnStartIndices[k];
      const to = k + 1 < cfnStartIndices.length ? cfnStartIndices[k + 1] : tableLines.length;
      const chunkLines = tableLines
        .slice(from, to)
        .filter((l) => !HEADER_NOISE_RE.test(l) && !TABLE_END_RE.test(l));
      const parsed = parseUmakCfnBlock(chunkLines, cfnCourses.length);
      if (parsed) cfnCourses.push(parsed);
    }
    if (cfnCourses.length > 0) {
      return finalizeParsedResult(meta, cfnCourses, warnings);
    }
  }

  // Strategy 3: Classic line-by-line parser (CS 301, IT 305, continuation lab lines, pasted schedules)
  const courses: AcademicCourse[] = [];
  const courseByCode = new Map<string, AcademicCourse>();
  let lastCourse: AcademicCourse | null = null;

  for (const line of tableLines) {
    if (HEADER_NOISE_RE.test(line)) continue;
    if (/[₱$]\s*\d{1,3}(?:,\d{3})*(?:\.\d{2})?/.test(line) && !DAY_TIME_INLINE_RE.test(line)) {
      continue;
    }

    const { slots, beforeText, afterText } = extractSlotFromLine(line);
    const codeMatch = beforeText.match(COURSE_CODE_RE);

    if (codeMatch) {
      const code = cleanSpace(codeMatch[1]).toUpperCase().replace(/\s*-\s*/g, '-');
      let rest = cleanSpace(beforeText.slice(codeMatch[0].length));

      let section = '';
      const secMatch = rest.match(SECTION_TOKEN_RE);
      if (secMatch) {
        section = secMatch[1];
        rest = cleanSpace(rest.replace(secMatch[0], ' '));
      }

      let units = 3;
      const unitPairMatch = rest.match(/\b([0-9])\s*\/\s*([0-9])\b/);
      const unitNumMatch = rest.match(/(?:^|\s)([0-6](?:\.[05])?)(?=\s|$)/);
      if (unitPairMatch) {
        units = Math.max(0.5, Number(unitPairMatch[1]) + Number(unitPairMatch[2]));
        rest = cleanSpace(rest.replace(unitPairMatch[0], ' '));
      } else if (unitNumMatch) {
        units = Number(unitNumMatch[1]);
        rest = cleanSpace(rest.replace(unitNumMatch[0], ' '));
      }

      const title = cleanSpace(rest.replace(/^[\s\-|:]+|[\s\-|:]+$/g, '')) || code;
      const instructor = cleanInstructorText(afterText);

      const existing = courseByCode.get(code);
      if (existing) {
        if (slots.length > 0) existing.slots.push(...slots);
        if (!existing.instructor && instructor) existing.instructor = instructor;
        if (!existing.section && section) existing.section = section;
        lastCourse = existing;
      } else {
        const course: AcademicCourse = {
          id: makeId('crs'),
          code,
          title,
          units: Number.isFinite(units) && units >= 0 ? units : 3,
          section,
          instructor,
          colorId: COURSE_COLORS[courses.length % COURSE_COLORS.length].id,
          slots,
          grade: '',
          maxAbsences: 3,
        };
        courses.push(course);
        courseByCode.set(code, course);
        lastCourse = course;
      }
      continue;
    }

    // Continuation line containing another schedule slot for the previous course (e.g., lab day)
    if (slots.length > 0 && lastCourse) {
      lastCourse.slots.push(...slots);
      const instructor = cleanInstructorText(afterText);
      if (!lastCourse.instructor && instructor) {
        lastCourse.instructor = instructor;
      }
    }
  }

  return finalizeParsedResult(meta, courses, warnings);
}

export const SAMPLE_UMAK_COR_TEXT = `UNIVERSITY OF MAKATI
CERTIFICATE OF REGISTRATION
School Year: 2026-2027   2nd Semester
Student No: K23456789
Student Name: Juan Dela Cruz
Program: BS Computer Science   3rd Year

CS 301   Software Engineering   3   III-BSCS   M/W   08:00AM-09:30AM   HPSB 1005   Prof. Maria Santos
CS 302   Operating Systems   3   III-BSCS   M/W   10:00AM-11:30AM   HPSB 1008   Prof. Jose Reyes
CS 303   Database Systems   3   III-BSCS   T/TH   09:00AM-10:30AM   HPSB 1002   Prof. Anna Cruz
IT 305   Web Systems and Technologies   3   III-BSCS   T/TH   01:00PM-02:30PM   HPSB 1012   Engr. Mark Ramos
GE 108   Ethics   3   III-BSCS   F   08:00AM-11:00AM   ACAD 403   Prof. Liza Mendoza
PE 304   Team Sports   2   III-BSCS   F   01:00PM-03:00PM   GYM   Prof. Carlo Villanueva
`;

// ============================================================================
// CURRENT / NEXT CLASS, CONFLICTS, FREE GAPS & WEATHER ALERTS
// ============================================================================

export interface ActiveClassMatch {
  course: AcademicCourse;
  slot: ScheduleSlot;
  dayKey: DayKey;
  status: 'ongoing' | 'upcoming-today' | 'upcoming-later';
  /** Minutes until class starts (or minutes remaining if ongoing) */
  minutesDelta: number;
  dayOffset: number;
}

export function getCurrentAndNextClass(
  courses: AcademicCourse[],
  now: Date = new Date()
): { current: ActiveClassMatch | null; next: ActiveClassMatch | null } {
  const { dayKey, minutes } = getManilaNowParts(now);

  let current: ActiveClassMatch | null = null;
  let nextToday: ActiveClassMatch | null = null;
  let nextLater: ActiveClassMatch | null = null;

  const weekOrder: Array<DayKey | 'SUN'> = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  const todayIdx = weekOrder.indexOf(dayKey);

  for (const course of courses) {
    for (const slot of course.slots) {
      if (slot.startMinutes === null || slot.endMinutes === null) continue;
      for (const d of slot.days) {
        const slotIdx = weekOrder.indexOf(d);
        let dayOffset = (slotIdx - todayIdx + 7) % 7;

        if (dayOffset === 0) {
          if (minutes >= slot.startMinutes && minutes < slot.endMinutes) {
            const candidate: ActiveClassMatch = {
              course,
              slot,
              dayKey: d,
              status: 'ongoing',
              minutesDelta: slot.endMinutes - minutes,
              dayOffset: 0,
            };
            if (!current || candidate.minutesDelta < current.minutesDelta) {
              current = candidate;
            }
          } else if (slot.startMinutes > minutes) {
            const candidate: ActiveClassMatch = {
              course,
              slot,
              dayKey: d,
              status: 'upcoming-today',
              minutesDelta: slot.startMinutes - minutes,
              dayOffset: 0,
            };
            if (!nextToday || candidate.minutesDelta < nextToday.minutesDelta) {
              nextToday = candidate;
            }
          } else {
            dayOffset = 7;
          }
        }

        if (dayOffset > 0) {
          const totalMin = dayOffset * 1440 + (slot.startMinutes - minutes);
          const candidate: ActiveClassMatch = {
            course,
            slot,
            dayKey: d,
            status: 'upcoming-later',
            minutesDelta: totalMin,
            dayOffset,
          };
          if (!nextLater || candidate.minutesDelta < nextLater.minutesDelta) {
            nextLater = candidate;
          }
        }
      }
    }
  }

  return { current, next: nextToday ?? nextLater };
}

export interface ScheduleConflict {
  id: string;
  dayKey: DayKey;
  courseA: AcademicCourse;
  courseB: AcademicCourse;
  overlapStart: number;
  overlapEnd: number;
}

export function detectScheduleConflicts(courses: AcademicCourse[]): ScheduleConflict[] {
  const conflicts: ScheduleConflict[] = [];
  const seen = new Set<string>();

  for (const day of DAY_ORDER) {
    const entries: Array<{ course: AcademicCourse; start: number; end: number }> = [];
    for (const c of courses) {
      for (const s of c.slots) {
        if (s.startMinutes === null || s.endMinutes === null) continue;
        if (s.days.includes(day)) {
          entries.push({ course: c, start: s.startMinutes, end: s.endMinutes });
        }
      }
    }
    entries.sort((a, b) => a.start - b.start);

    for (let i = 0; i < entries.length; i++) {
      for (let j = i + 1; j < entries.length; j++) {
        const a = entries[i];
        const b = entries[j];
        if (b.start >= a.end) break;
        if (a.course.id === b.course.id) continue;
        const pairKey = [day, [a.course.id, b.course.id].sort().join(':')].join('|');
        if (seen.has(pairKey)) continue;
        seen.add(pairKey);
        conflicts.push({
          id: pairKey,
          dayKey: day,
          courseA: a.course,
          courseB: b.course,
          overlapStart: Math.max(a.start, b.start),
          overlapEnd: Math.min(a.end, b.end),
        });
      }
    }
  }

  return conflicts;
}

export interface FreeGap {
  dayKey: DayKey;
  startMinutes: number;
  endMinutes: number;
  durationMinutes: number;
}

export function findFreeGaps(courses: AcademicCourse[], day: DayKey, minGapMinutes = 45): FreeGap[] {
  const slots: Array<{ start: number; end: number }> = [];
  for (const c of courses) {
    for (const s of c.slots) {
      if (s.startMinutes === null || s.endMinutes === null) continue;
      if (s.days.includes(day)) {
        slots.push({ start: s.startMinutes, end: s.endMinutes });
      }
    }
  }
  slots.sort((a, b) => a.start - b.start);

  const gaps: FreeGap[] = [];
  let maxEnd = slots[0]?.end ?? 0;
  for (let i = 1; i < slots.length; i++) {
    if (slots[i].start - maxEnd >= minGapMinutes) {
      gaps.push({
        dayKey: day,
        startMinutes: maxEnd,
        endMinutes: slots[i].start,
        durationMinutes: slots[i].start - maxEnd,
      });
    }
    if (slots[i].end > maxEnd) maxEnd = slots[i].end;
  }
  return gaps;
}

export interface ScheduleWeatherAlert {
  id: string;
  courseCode: string;
  courseTitle: string;
  room: string;
  startLabel: string;
  severity: 'caution' | 'warning' | 'danger';
  message: string;
}

export function getWeatherAlertsForSchedule(
  courses: AcademicCourse[],
  weather: UmakWeatherPayload | null | undefined,
  now: Date = new Date()
): ScheduleWeatherAlert[] {
  if (!weather || weather.hourly.length === 0 || courses.length === 0) return [];
  const { dayKey, minutes } = getManilaNowParts(now);
  if (dayKey === 'SUN') return [];

  const alerts: ScheduleWeatherAlert[] = [];
  const currentHourStart = Math.floor(minutes / 60) * 60;

  for (const course of courses) {
    const isOutdoorOrPe = /\b(PE|PATHFIT|NSTP|ROTC|SPORTS|GYM|OVAL|FIELD|OUTDOOR)\b/i.test(
      `${course.code} ${course.title} ${course.slots.map((s) => s.room).join(' ')}`
    );

    for (const slot of course.slots) {
      if (!slot.days.includes(dayKey) || slot.startMinutes === null || slot.endMinutes === null) {
        continue;
      }
      if (slot.endMinutes <= minutes) continue;

      // Match against the nearest hourly forecast bucket within the next 12 hours
      const hourIdx = Math.max(0, Math.round((slot.startMinutes - currentHourStart) / 60));
      if (hourIdx >= weather.hourly.length) continue;
      const forecast = weather.hourly[hourIdx];

      if (forecast.iconKind === 'thunderstorm' || forecast.precipitationProbPct >= 70) {
        alerts.push({
          id: `wx-cls-${course.id}-${slot.id}`,
          courseCode: course.code,
          courseTitle: course.title,
          room: slot.room,
          startLabel: formatMinutesTo12h(slot.startMinutes),
          severity: forecast.iconKind === 'thunderstorm' ? 'danger' : 'warning',
          message:
            forecast.iconKind === 'thunderstorm'
              ? `Thunderstorm expected (${forecast.precipitationProbPct}% rain chance) around ${course.code} (${formatMinutesTo12h(slot.startMinutes)}).`
              : `High rain chance (${forecast.precipitationProbPct}%) around ${course.code} (${formatMinutesTo12h(slot.startMinutes)}). Bring an umbrella.`,
        });
      } else if (forecast.precipitationProbPct >= 50) {
        alerts.push({
          id: `wx-cls-${course.id}-${slot.id}`,
          courseCode: course.code,
          courseTitle: course.title,
          room: slot.room,
          startLabel: formatMinutesTo12h(slot.startMinutes),
          severity: 'caution',
          message: `Possible showers (${forecast.precipitationProbPct}%) during ${course.code} (${formatMinutesTo12h(slot.startMinutes)}).`,
        });
      } else if (isOutdoorOrPe && weather.current.heatIndexC >= 33) {
        alerts.push({
          id: `wx-cls-${course.id}-${slot.id}`,
          courseCode: course.code,
          courseTitle: course.title,
          room: slot.room,
          startLabel: formatMinutesTo12h(slot.startMinutes),
          severity: weather.current.heatIndexC >= 42 ? 'danger' : 'warning',
          message: `High heat index (${Math.round(weather.current.heatIndexC)}°C) for ${course.code} — stay hydrated and pace outdoor activity.`,
        });
      }
    }
  }

  return alerts.slice(0, 3);
}

// ============================================================================
// GWA & GRADE CALCULATOR (Official UMak 1.00 - 5.00 Scale)
// ============================================================================

export const UMAK_GRADE_OPTIONS = [
  '1.00',
  '1.25',
  '1.50',
  '1.75',
  '2.00',
  '2.25',
  '2.50',
  '2.75',
  '3.00',
  '5.00',
  'INC',
  'DRP',
  'P',
] as const;

export interface GwaSummary {
  totalUnits: number;
  gradedUnits: number;
  ungradedUnits: number;
  weightedSum: number;
  gwa: number | null;
  standing: string;
  standingTone: 'emerald' | 'blue' | 'amber' | 'rose' | 'slate';
  hasFailingGrade: boolean;
}

export function classifyUmakStanding(gwa: number | null, hasFailingGrade = false): {
  standing: string;
  standingTone: GwaSummary['standingTone'];
} {
  if (gwa === null) return { standing: 'Enter grades to compute', standingTone: 'slate' };
  if (hasFailingGrade) return { standing: 'Needs Attention (With Failing Mark)', standingTone: 'rose' };
  if (gwa <= 1.25) return { standing: "Summa Cum Laude / President's List", standingTone: 'emerald' };
  if (gwa <= 1.50) return { standing: "Magna Cum Laude / Dean's List", standingTone: 'emerald' };
  if (gwa <= 1.75) return { standing: "Cum Laude / Dean's List", standingTone: 'blue' };
  if (gwa <= 2.50) return { standing: 'Good Academic Standing', standingTone: 'blue' };
  if (gwa <= 3.00) return { standing: 'Passing Standing', standingTone: 'amber' };
  return { standing: 'Below Passing Threshold', standingTone: 'rose' };
}

export function computeSemesterGwa(courses: AcademicCourse[]): GwaSummary {
  let totalUnits = 0;
  let gradedUnits = 0;
  let weightedSum = 0;
  let hasFailingGrade = false;

  for (const c of courses) {
    const units = Number.isFinite(c.units) && c.units > 0 ? c.units : 0;
    totalUnits += units;
    const rawGrade = c.grade.trim().toUpperCase();
    if (!rawGrade || rawGrade === 'INC' || rawGrade === 'DRP' || rawGrade === 'P' || rawGrade === 'W') {
      continue;
    }
    const num = Number(rawGrade);
    if (Number.isFinite(num) && num >= 1 && num <= 5) {
      gradedUnits += units;
      weightedSum += num * units;
      if (num > 3.0) hasFailingGrade = true;
    }
  }

  const gwa = gradedUnits > 0 ? Math.round((weightedSum / gradedUnits) * 10000) / 10000 : null;
  const { standing, standingTone } = classifyUmakStanding(gwa, hasFailingGrade);

  return {
    totalUnits: Math.round(totalUnits * 10) / 10,
    gradedUnits: Math.round(gradedUnits * 10) / 10,
    ungradedUnits: Math.round(Math.max(0, totalUnits - gradedUnits) * 10) / 10,
    weightedSum,
    gwa,
    standing,
    standingTone,
    hasFailingGrade,
  };
}

export function computeCumulativeGwa(
  prevUnits: number,
  prevGwa: number | null,
  semSummary: GwaSummary
): number | null {
  const validPrev = prevUnits > 0 && prevGwa !== null && prevGwa >= 1 && prevGwa <= 5;
  const totalU = (validPrev ? prevUnits : 0) + semSummary.gradedUnits;
  if (totalU <= 0) return null;
  const totalWeighted = (validPrev ? prevUnits * (prevGwa as number) : 0) + semSummary.weightedSum;
  return Math.round((totalWeighted / totalU) * 10000) / 10000;
}

export function computeTargetGradeNeeded(
  currentWeighted: number,
  currentUnits: number,
  remainingUnits: number,
  targetGwa: number
): { requiredAvg: number | null; status: 'achieved' | 'achievable' | 'impossible' | 'none' } {
  if (remainingUnits <= 0 || targetGwa < 1 || targetGwa > 5) {
    return { requiredAvg: null, status: 'none' };
  }
  const totalUnits = currentUnits + remainingUnits;
  const needed = (targetGwa * totalUnits - currentWeighted) / remainingUnits;
  const rounded = Math.round(needed * 100) / 100;
  if (needed < 1.0) return { requiredAvg: rounded, status: 'impossible' };
  if (needed > 3.0) return { requiredAvg: rounded, status: 'achieved' };
  return { requiredAvg: rounded, status: 'achievable' };
}

// ============================================================================
// ATTENDANCE SUMMARIZER
// ============================================================================

export function summarizeAttendance(records: AttendanceRecord[], maxAbsences = 3): {
  present: number;
  late: number;
  absent: number;
  excused: number;
  equivalentAbsences: number;
  remaining: number;
  riskLevel: 'safe' | 'caution' | 'danger';
} {
  let present = 0;
  let late = 0;
  let absent = 0;
  let excused = 0;

  for (const r of records) {
    if (r.status === 'present') present++;
    else if (r.status === 'late') late++;
    else if (r.status === 'absent') absent++;
    else if (r.status === 'excused') excused++;
  }

  // Common university rule: 3 lates = 1 absence equivalent
  const equivalentAbsences = absent + Math.floor(late / 3);
  const limit = Math.max(1, maxAbsences);
  const remaining = Math.max(0, limit - equivalentAbsences);
  const riskLevel =
    equivalentAbsences >= limit ? 'danger' : equivalentAbsences >= limit - 1 ? 'caution' : 'safe';

  return { present, late, absent, excused, equivalentAbsences, remaining, riskLevel };
}

// ============================================================================
// CALENDAR EXPORT (.ics RFC 5545)
// ============================================================================

function escapeIcsText(val: string): string {
  return val
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function nextDateForDayKey(baseDate: Date, dayKey: DayKey): string {
  const jsDayMap: Record<DayKey, number> = {
    MON: 1,
    TUE: 2,
    WED: 3,
    THU: 4,
    FRI: 5,
    SAT: 6,
  };
  const targetJsDay = jsDayMap[dayKey];
  const candidate = new Date(baseDate.getTime());
  const diff = (targetJsDay - candidate.getDay() + 7) % 7;
  candidate.setDate(candidate.getDate() + diff);
  const y = candidate.getFullYear();
  const m = String(candidate.getMonth() + 1).padStart(2, '0');
  const d = String(candidate.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

export function generateScheduleIcs(
  courses: AcademicCourse[],
  meta: CorDocumentMeta | null,
  anchorDate: Date = new Date()
): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//UMak One//Academic Schedule//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(`UMak Schedule${meta ? ` (${meta.semester} ${meta.schoolYear})` : ''}`)}`,
    'X-WR-TIMEZONE:Asia/Manila',
  ];

  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

  for (const course of courses) {
    for (const slot of course.slots) {
      if (slot.startMinutes === null || slot.endMinutes === null || slot.days.length === 0) {
        continue;
      }
      const firstDay = slot.days[0];
      const dateStr = nextDateForDayKey(anchorDate, firstDay);
      const startH = String(Math.floor(slot.startMinutes / 60)).padStart(2, '0');
      const startM = String(slot.startMinutes % 60).padStart(2, '0');
      const endH = String(Math.floor(slot.endMinutes / 60)).padStart(2, '0');
      const endM = String(slot.endMinutes % 60).padStart(2, '0');
      const byDay = slot.days.map((d) => DAY_LABELS[d].ics).join(',');

      const descParts = [
        course.title,
        course.section ? `Section: ${course.section}` : '',
        course.instructor ? `Instructor: ${course.instructor}` : '',
        `Units: ${course.units}`,
        `Campus Map: ${CAMPUS_INFO.campusMapUrl}`,
      ].filter(Boolean);

      lines.push(
        'BEGIN:VEVENT',
        `UID:${course.id}-${slot.id}@umakone`,
        `DTSTAMP:${stamp}`,
        `DTSTART;TZID=Asia/Manila:${dateStr}T${startH}${startM}00`,
        `DTEND;TZID=Asia/Manila:${dateStr}T${endH}${endM}00`,
        `RRULE:FREQ=WEEKLY;BYDAY=${byDay};COUNT=${slot.days.length * 18}`,
        `SUMMARY:${escapeIcsText(`${course.code} — ${course.title}`)}`,
        `LOCATION:${escapeIcsText(slot.room ? `${slot.room}, University of Makati` : 'University of Makati')}`,
        `DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`,
        'BEGIN:VALARM',
        'TRIGGER:-PT15M',
        'ACTION:DISPLAY',
        `DESCRIPTION:${escapeIcsText(`${course.code} starts in 15 minutes (${slot.room || 'TBA'})`)}`,
        'END:VALARM',
        'END:VEVENT'
      );
    }
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function triggerIcsDownload(icsContent: string, fileName = 'umak-schedule.ics'): void {
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function isSafeAcademicUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function normalizeAcademicUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export function formatDeadlineCountdown(dueDate: string, now: Date = new Date()): {
  label: string;
  tone: 'rose' | 'amber' | 'blue' | 'slate';
} {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return { label: dueDate, tone: 'slate' };
  const { isoDate } = getManilaNowParts(now);
  const todayMs = Date.parse(`${isoDate}T00:00:00Z`);
  const dueMs = Date.parse(`${dueDate}T00:00:00Z`);
  const diffDays = Math.round((dueMs - todayMs) / 86400000);
  if (diffDays < 0) return { label: `${Math.abs(diffDays)}d overdue`, tone: 'rose' };
  if (diffDays === 0) return { label: 'Due today', tone: 'rose' };
  if (diffDays === 1) return { label: 'Tomorrow', tone: 'amber' };
  if (diffDays <= 7) return { label: `In ${diffDays} days`, tone: 'amber' };
  return { label: `In ${diffDays} days`, tone: 'blue' };
}
