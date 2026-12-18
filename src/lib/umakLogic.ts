import type { CampusOffice, CampusUnit } from '../data/campus';
import type { Language } from '../data/i18n';
import type { UmakLink } from '../data/links';
import type { NewsItem } from '../data/news';

export interface ScanToPayStatus {
  isOpen: boolean;
  manilaTimeLabel: string;
  scheduleLabel: string;
  detailLabel: string;
}

/**
 * Evaluates whether UMak Scan to Pay is currently open.
 * Operating hours: Monday–Friday, 8:00 AM–3:00 PM Philippine Standard Time (Asia/Manila, UTC+8).
 */
export function getScanToPayStatus(now: Date = new Date()): ScanToPayStatus {
  const formatter = new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila',
    weekday: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(now);
  const weekdayStr = parts.find((p) => p.type === 'weekday')?.value ?? 'Mon';
  const hourRaw = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  const hour = hourRaw === 24 ? 0 : hourRaw;

  const isWeekday = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].includes(weekdayStr);
  const totalMinutes = hour * 60 + minute;
  const openStart = 8 * 60; // 8:00 AM
  const openEnd = 15 * 60; // 3:00 PM
  const isOpen = isWeekday && totalMinutes >= openStart && totalMinutes < openEnd;

  const displayTime = new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(now);

  let detailLabel = 'Opens Mon–Fri at 8:00 AM';
  if (isOpen) {
    const minsLeft = openEnd - totalMinutes;
    const hrs = Math.floor(minsLeft / 60);
    const mins = minsLeft % 60;
    detailLabel =
      hrs > 0
        ? `Closes in ${hrs}h ${mins}m (3:00 PM PHT)`
        : `Closes in ${mins}m (3:00 PM PHT)`;
  } else if (isWeekday && totalMinutes < openStart) {
    detailLabel = 'Opens today at 8:00 AM PHT';
  } else if (weekdayStr === 'Fri' && totalMinutes >= openEnd) {
    detailLabel = 'Reopens Monday at 8:00 AM PHT';
  } else if (!isWeekday) {
    detailLabel = 'Weekend · Reopens Monday 8:00 AM PHT';
  } else {
    detailLabel = 'Closed for today · Reopens 8:00 AM PHT';
  }

  return {
    isOpen,
    manilaTimeLabel: `${weekdayStr} · ${displayTime} PHT`,
    scheduleLabel: 'Mon–Fri, 8:00 AM–3:00 PM',
    detailLabel,
  };
}

export function getTimeGreeting(hour: number, lang: Language = 'en'): string {
  const normalized = ((hour % 24) + 24) % 24;
  if (lang === 'fil') {
    if (normalized < 12) return 'Magandang umaga';
    if (normalized < 18) return 'Magandang hapon';
    return 'Magandang gabi';
  }
  if (normalized < 12) return 'Good morning';
  if (normalized < 18) return 'Good afternoon';
  return 'Good evening';
}

export type AccountRole = 'student' | 'teacher';

export const STUDENT_YEAR_LEVEL_OPTIONS = [
  '1st Year',
  '2nd Year',
  '3rd Year',
  '4th Year',
  '5th Year',
  'Senior High',
  'Graduate',
] as const;

export const TEACHER_ROLE_OPTIONS = [
  'Faculty / Teacher',
  'Full-Time Faculty',
  'Part-Time Faculty',
  'Professor / Instructor',
  'Department Chair',
  'Academic Staff',
] as const;

export function isTeacherRole(yearLevel?: string | null): boolean {
  if (!yearLevel) return false;
  return /\b(faculty|teacher|professor|instructor|chair|staff|dean|lecturer)\b/i.test(
    yearLevel.trim()
  );
}

export interface StudentValidationResult {
  valid: boolean;
  normalized: string;
  error?: string;
}

export function validateStudentNumber(
  input: string,
  role: AccountRole = 'student'
): StudentValidationResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return {
      valid: false,
      normalized: '',
      error:
        role === 'teacher'
          ? 'Please enter your UMak faculty or employee ID to continue.'
          : 'Please enter your UMak student number to continue.',
    };
  }
  if (trimmed.length < 2) {
    return {
      valid: false,
      normalized: trimmed,
      error:
        role === 'teacher'
          ? 'Faculty / employee ID must be at least 2 characters.'
          : 'Student number must be at least 2 characters.',
    };
  }
  return {
    valid: true,
    normalized: trimmed.toUpperCase(),
  };
}

export interface DerivedStudentIdentity {
  studentNumber: string;
  displayName: string;
  college: string;
  program: string;
  yearLevel: string;
  email: string;
  status: string;
}

const SAMPLE_COLLEGES = [
  { college: 'College of Computer Science', program: 'BS Computer Science' },
  { college: 'College of Business and Financial Science', program: 'BSBA Financial Management' },
  { college: 'Institute of Accountancy', program: 'BS Accountancy' },
  { college: 'College of Arts and Letters', program: 'BA Multimedia Arts' },
  { college: 'Institute of Nursing', program: 'BS Nursing' },
  { college: 'Higher School ng UMak (HSU)', program: 'Senior High — STEM' },
];

export function deriveStudentIdentity(
  studentNumber: string,
  customName?: string,
  role: AccountRole = 'student'
): DerivedStudentIdentity {
  const normalized =
    studentNumber.trim().toUpperCase() || (role === 'teacher' ? 'F-2026-0001' : 'K12345678');
  let hash = 0;
  for (let i = 0; i < normalized.length; i++) {
    hash = (hash * 31 + normalized.charCodeAt(i)) >>> 0;
  }
  const slot = SAMPLE_COLLEGES[hash % SAMPLE_COLLEGES.length];
  const yearNum = (hash % 4) + 1;
  const yearMap = ['1st Year', '2nd Year', '3rd Year', '4th Year'];
  const cleanHandle = normalized.toLowerCase().replace(/[^a-z0-9]/g, '') || 'heron';

  if (role === 'teacher') {
    return {
      studentNumber: normalized,
      displayName: customName?.trim() || 'Prof. Makati Heron',
      college: slot.college,
      program: 'Faculty & Instruction',
      yearLevel: 'Faculty / Teacher',
      email: `${cleanHandle}@umak.edu.ph`,
      status: 'Faculty · AY 2026–2027',
    };
  }

  return {
    studentNumber: normalized,
    displayName: customName?.trim() || 'Makati Heron',
    college: slot.college,
    program: slot.program,
    yearLevel: slot.college.includes('HSU') ? 'Grade 12' : yearMap[yearNum - 1],
    email: `${cleanHandle}@umak.edu.ph`,
    status: 'Enrolled · AY 2026–2027',
  };
}

export type SearchEntityType = 'service' | 'college' | 'office' | 'news' | 'form';

export interface GlobalSearchResult {
  id: string;
  type: SearchEntityType;
  title: string;
  subtitle: string;
  badge: string;
  url?: string;
  refId: string;
  score: number;
}

export function searchGlobalResources(
  rawQuery: string,
  data: {
    links: UmakLink[];
    units: CampusUnit[];
    offices: CampusOffice[];
    news: NewsItem[];
    forms?: Array<{
      id: string;
      code?: string;
      title: string;
      groupLabel: string;
      format: string;
      note?: string;
      office: string;
      officialPageUrl: string;
      matchKeywords: string[];
    }>;
  }
): GlobalSearchResult[] {
  const q = rawQuery.trim().toLowerCase();
  const results: GlobalSearchResult[] = [];

  const scoreText = (primary: string, secondary: string): number => {
    if (!q) return 1;
    const p = primary.toLowerCase();
    const s = secondary.toLowerCase();
    if (p === q) return 100;
    if (p.startsWith(q)) return 85;
    if (p.includes(q)) return 65;
    if (s.includes(q)) return 40;
    const tokens = q.split(/\s+/).filter(Boolean);
    if (tokens.length > 1 && tokens.every((t) => p.includes(t) || s.includes(t))) {
      return 50;
    }
    return 0;
  };

  for (const link of data.links) {
    const score = scoreText(
      link.title,
      `${link.description} ${link.category} ${link.contactEmail ?? ''} ${link.contactPhone ?? ''}`
    );
    if (score > 0) {
      results.push({
        id: `service:${link.id}`,
        type: 'service',
        title: link.title,
        subtitle: link.description,
        badge: link.category,
        url: link.url,
        refId: link.id,
        score: score + (link.verified ? 4 : 0),
      });
    }
  }

  for (const form of data.forms ?? []) {
    const primaryLabel = form.code ? `${form.code} ${form.title}` : form.title;
    const score = scoreText(
      primaryLabel,
      `${form.groupLabel} ${form.format} ${form.note ?? ''} ${form.office} ${form.matchKeywords.join(' ')} downloadable forms`
    );
    if (score > 0) {
      results.push({
        id: `form:${form.id}`,
        type: 'form',
        title: form.code ? `${form.code} — ${form.title}` : form.title,
        subtitle: form.note || form.groupLabel,
        badge: `Form · ${form.format}`,
        url: form.officialPageUrl,
        refId: form.id,
        score: score + 2,
      });
    }
  }

  for (const unit of data.units) {
    const score = scoreText(
      `${unit.acronym} ${unit.name}`,
      `${unit.summary} ${unit.programs.join(' ')} ${unit.email ?? ''}`
    );
    if (score > 0) {
      results.push({
        id: `college:${unit.id}`,
        type: 'college',
        title: `${unit.acronym} — ${unit.name}`,
        subtitle: unit.summary,
        badge: unit.type,
        url: unit.url,
        refId: unit.id,
        score,
      });
    }
  }

  for (const office of data.offices) {
    const score = scoreText(
      office.name,
      `${office.role} ${office.phone ?? ''} ${(office.emails ?? []).join(' ')}`
    );
    if (score > 0) {
      results.push({
        id: `office:${office.id}`,
        type: 'office',
        title: office.name,
        subtitle: office.role,
        badge: 'Office',
        url: office.url,
        refId: office.id,
        score,
      });
    }
  }

  for (const article of data.news) {
    const score = scoreText(article.title, `${article.summary} ${article.category}`);
    if (score > 0) {
      results.push({
        id: `news:${article.id}`,
        type: 'news',
        title: article.title,
        subtitle: article.summary,
        badge: article.category,
        url: article.url,
        refId: article.id,
        score,
      });
    }
  }

  return results.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
}

/**
 * Generates a deterministic 21x21 QR-like matrix with standard 7x7 finder patterns
 * for offline wallet Digital ID display.
 */
export function generateDeterministicQrMatrix(payload: string, size = 21): boolean[][] {
  const grid: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );

  const drawFinder = (startRow: number, startCol: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[startRow + r][startCol + c] = isBorder || isCenter;
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    grid[6][i] = i % 2 === 0;
    grid[i][6] = i % 2 === 0;
  }

  // Deterministic PRNG seeded from payload
  let seed = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    seed ^= payload.charCodeAt(i);
    seed = Math.imul(seed, 16777619) >>> 0;
  }

  const nextBit = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return ((seed >>> 0) % 100) < 48;
  };

  const isReserved = (r: number, c: number) => {
    const inTopLeft = r < 8 && c < 8;
    const inTopRight = r < 8 && c >= size - 8;
    const inBottomLeft = r >= size - 8 && c < 8;
    const isTiming = r === 6 || c === 6;
    return inTopLeft || inTopRight || inBottomLeft || isTiming;
  };

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!isReserved(r, c)) {
        grid[r][c] = nextBit();
      }
    }
  }

  return grid;
}

export function buildHeronKnowledgeContext(data: {
  links: UmakLink[];
  units: CampusUnit[];
  offices: CampusOffice[];
  news: NewsItem[];
  campusAddress: string;
  campusHours: string;
  portalLoginHelp: string;
  hubUrl: string;
}): string {
  const linkLines = data.links
    .map(
      (l) =>
        `- ${l.title} [${l.category}, ${l.verified ? 'verified' : 'unverified'}]: ${l.description} | URL: ${l.url}${
          l.hours ? ` | Hours: ${l.hours}` : ''
        }${l.contactEmail ? ` | Email: ${l.contactEmail}` : ''}${
          l.contactPhone ? ` | Phone: ${l.contactPhone}` : ''
        }${
          l.extraLinks?.length
            ? ` | Extra: ${l.extraLinks.map((e) => `${e.label} (${e.url})`).join(', ')}`
            : ''
        }`
    )
    .join('\n');

  const unitLines = data.units
    .map(
      (u) =>
        `- ${u.acronym} (${u.name}, ${u.type}): ${u.summary}${
          u.url ? ` | URL: ${u.url}` : ''
        }${u.email ? ` | Email: ${u.email}` : ''}`
    )
    .join('\n');

  const officeLines = data.offices
    .map(
      (o) =>
        `- ${o.name}: ${o.role} | Hours: ${o.hours}${o.phone ? ` | Phone: ${o.phone}` : ''}${
          o.emails?.length ? ` | Email: ${o.emails.join(', ')}` : ''
        } | URL: ${o.url}`
    )
    .join('\n');

  const newsLines = data.news
    .map((n) => `- [${n.category}] ${n.title} (${n.date}): ${n.summary} | URL: ${n.url}`)
    .join('\n');

  return [
    `CAMPUS: University of Makati (UMak), Motto: "Aim High, UMak", Mascot: Heron.`,
    `ADDRESS: ${data.campusAddress}. OFFICE HOURS: ${data.campusHours}.`,
    `STUDENT PORTALS HUB FALLBACK: ${data.hubUrl}`,
    `PORTAL LOGIN HELP: ${data.portalLoginHelp}`,
    `\nSERVICES & LINKS:\n${linkLines}`,
    `\nCOLLEGES & INSTITUTES:\n${unitLines}`,
    `\nOFFICES DIRECTORY:\n${officeLines}`,
    `\nNEWS & ADVISORIES:\n${newsLines}`,
  ].join('\n');
}
