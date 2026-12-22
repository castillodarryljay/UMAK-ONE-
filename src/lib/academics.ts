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
  /^(UNIVERSITY OF MAKATI|CERTIFICATE OF REGISTRATION|OFFICIAL COR|SUBJECT CODE|COURSE CODE|TIME\/DAY|TOTAL UNITS|ASSESSMENT|TUITION|MISCELLANEOUS|PAYMENT|REGISTRAR|APPROVED BY|PAGE \d+|DATE PRINTED|PRINTED ON|STUDENT COPY|SCHOOL COPY)/i;

const DAY_TIME_INLINE_RE =
  /\b(MON(?:DAY)?|TUE(?:S|SDAY)?|WED(?:NESDAY)?|THU(?:R|RS|RSDAY)?|FRI(?:DAY)?|SAT(?:URDAY)?|TTHS?|MWF|MTH|MW|MF|WF|TF|TH|[MTWFS](?:\s*[/,]\s*(?:TH|MON|TUE|WED|THU|FRI|SAT|[MTWFS]))*)\s+((?:\d{1,2}[:.]\d{2}\s*(?:AM|PM|A|P)?)\s*[-–—~]\s*(?:\d{1,2}[:.]\d{2}\s*(?:AM|PM|A|P)?)|TBA)/i;

const TIME_DAY_INLINE_RE =
  /\b((?:\d{1,2}[:.]\d{2}\s*(?:AM|PM|A|P)?)\s*[-–—~]\s*(?:\d{1,2}[:.]\d{2}\s*(?:AM|PM|A|P)?))\s+(MON(?:DAY)?|TUE(?:S|SDAY)?|WED(?:NESDAY)?|THU(?:R|RS|RSDAY)?|FRI(?:DAY)?|SAT(?:URDAY)?|TTHS?|MWF|MTH|MW|MF|WF|TF|TH|[MTWFS](?:\s*[/,]\s*(?:TH|MON|TUE|WED|THU|FRI|SAT|[MTWFS]))*)\b/i;

const COURSE_CODE_RE =
  /^([A-Z]{2,6}\s*-?\s*\d{2,4}[A-Z]?)(?:\s+|$)/;

function cleanSpace(str: string): string {
  return str.replace(/\s+/g, ' ').trim();
}

function extractCorMetadata(lines: string[], sourceFileName: string, mode: 'student' | 'faculty'): CorDocumentMeta {
  const joined = lines.join('\n');

  const syMatch = joined.match(/\b(?:A\.?Y\.?|S\.?Y\.?|SCHOOL YEAR|ACAD(?:EMIC)? YEAR)[:\s]*([2]\d{3}\s*[-–]\s*[2]\d{3})\b/i);
  const semMatch = joined.match(/\b(1ST|FIRST|2ND|SECOND|3RD|THIRD|MIDYEAR|SUMMER)\s*(?:SEM(?:ESTER)?|TERM)?\b/i);
  const idMatch = joined.match(/\b(?:STUDENT(?:\s*(?:NO|ID|NUMBER))?|EMPLOYEE(?:\s*(?:NO|ID|NUMBER))?|ID\s*(?:NO|#))[:\s#-]*([AK]\d{7,9}|\d{4,}-\d{2,}|\d{7,10}|[A-Z]{1,3}-\d{4,8})\b/i);
  const nameMatch = joined.match(/\b(?:STUDENT NAME|FACULTY NAME|NAME)[:\s]+([A-Z][A-Za-z.,'\-\s]{3,48})/i);
  const programMatch = joined.match(/\b(?:PROGRAM|COURSE|DEGREE)[:\s]+([A-Z][A-Za-z0-9\s\-&()]{4,60})/i);
  const yearMatch = joined.match(/\b([1-5](?:ST|ND|RD|TH)\s*YEAR|YEAR\s*[1-5])\b/i);

  let semester = '1st Semester';
  if (semMatch) {
    const tok = semMatch[1].toUpperCase();
    if (tok.startsWith('2') || tok === 'SECOND') semester = '2nd Semester';
    else if (tok.startsWith('3') || tok === 'THIRD') semester = '3rd Semester';
    else if (tok === 'MIDYEAR' || tok === 'SUMMER') semester = 'Midyear / Summer';
  }

  return {
    schoolYear: syMatch ? `AY ${syMatch[1].replace(/\s*/g, '').replace('–', '-')}` : 'AY 2026-2027',
    semester,
    studentOrFacultyName: nameMatch ? cleanSpace(nameMatch[1].split(/\s{2,}|\bID\b|\bYEAR\b/i)[0]) : '',
    idNumber: idMatch ? idMatch[1].toUpperCase() : '',
    program: programMatch ? cleanSpace(programMatch[1].split(/\s{2,}|\bYEAR\b|\bSECTION\b/i)[0]) : '',
    yearLevel: yearMatch ? cleanSpace(yearMatch[1]) : '',
    totalUnits: 0,
    sourceFileName: sourceFileName || 'COR Text',
    uploadedAt: new Date().toISOString(),
    mode,
  };
}

function extractSlotFromLine(line: string): {
  slot: ScheduleSlot | null;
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
    return { slot: null, beforeText: line, afterText: '' };
  }

  const days = parseDaysToken(daysRaw);
  const { start, end } = parseTimeRange(timeRaw);
  if (days.length === 0) {
    return { slot: null, beforeText: line, afterText: '' };
  }

  const beforeText = cleanSpace(line.slice(0, match.index));
  const afterText = cleanSpace(line.slice(match.index + match[0].length));

  // Extract room token from start of afterText (e.g., "HPSB 1005", "ADMIN 302", "BLDG 1 RM 204", "ONLINE", "TBA")
  let room = 'TBA';
  let remainingAfter = afterText;
  const roomMatch = afterText.match(
    /^((?:BLDG\.?\s*\d+\s*(?:RM\.?\s*\w+)?|(?:HPSB|ACAD|ADMIN|NB|SB|EB|WB|CB|LAB|CL|COMPLAB|AVR|GYM|OVAL|ROOM|RM\.?|B\d+)\s*[-#]?\s*[A-Z0-9]{1,6}|ONLINE|VIRTUAL|SYNCHRONOUS|ASYNC(?:HRONOUS)?|TBA))\b/i
  );
  if (roomMatch) {
    room = cleanSpace(roomMatch[1]);
    remainingAfter = cleanSpace(afterText.slice(roomMatch[0].length));
  } else if (afterText) {
    const firstChunk = afterText.split(/\s{2,}|\||\t/)[0]?.trim();
    if (firstChunk && firstChunk.length <= 20 && !/\b(PROF|MR|MS|MRS|DR|ENGR)\.?\b/i.test(firstChunk)) {
      room = firstChunk;
      remainingAfter = cleanSpace(afterText.slice(firstChunk.length));
    }
  }

  return {
    slot: {
      id: makeId('slot'),
      days,
      startMinutes: start,
      endMinutes: end,
      room: room || 'TBA',
    },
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
  const courses: AcademicCourse[] = [];
  const courseByCode = new Map<string, AcademicCourse>();

  let lastCourse: AcademicCourse | null = null;

  for (const line of lines) {
    if (HEADER_NOISE_RE.test(line)) continue;
    // Skip obvious fee / assessment lines
    if (/[₱$]\s*\d{1,3}(?:,\d{3})*(?:\.\d{2})?/.test(line) && !DAY_TIME_INLINE_RE.test(line)) {
      continue;
    }

    const { slot, beforeText, afterText } = extractSlotFromLine(line);
    const codeMatch = beforeText.match(COURSE_CODE_RE);

    if (codeMatch) {
      const code = cleanSpace(codeMatch[1]).toUpperCase().replace(/\s*-\s*/g, '-');
      let rest = cleanSpace(beforeText.slice(codeMatch[0].length));

      // Extract section token (e.g., "III-ACSAD", "2-BSCS", "I-ABPOL", "BSIT-3A")
      let section = '';
      const secMatch = rest.match(/\b((?:I|II|III|IV|V|[1-5])-[A-Z0-9]{2,10}|[A-Z]{2,6}-\d[A-Z0-9]{0,3})\b/);
      if (secMatch) {
        section = secMatch[1];
        rest = cleanSpace(rest.replace(secMatch[0], ' '));
      }

      // Extract units (standalone number like 3, 3.0, 2/1, 5.0)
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
        if (slot) existing.slots.push(slot);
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
          slots: slot ? [slot] : [],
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
    if (slot && lastCourse) {
      lastCourse.slots.push(slot);
      const instructor = cleanInstructorText(afterText);
      if (!lastCourse.instructor && instructor) {
        lastCourse.instructor = instructor;
      }
    }
  }

  meta.totalUnits = Math.round(courses.reduce((sum, c) => sum + c.units, 0) * 10) / 10;

  if (courses.length === 0) {
    warnings.push(
      'No classes could be detected automatically. Try pasting the COR table text directly or adding classes manually.'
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
