import { CAMPUS_INFO, CAMPUS_OFFICES, CAMPUS_UNITS, type CampusOffice, type CampusUnit } from '../data/campus';
import {
  CLP_OFFICE_INFO,
  UMAK_CLP_FORMS_URL,
  UMAK_DOWNLOADABLE_FORMS,
  UMAK_STUDENT_FORMS_URL,
} from '../data/forms';
import type { Language } from '../data/i18n';
import {
  PORTAL_LOGIN_HELP,
  STUDENT_PORTALS_HUB_URL,
  UMAK_LINKS,
  type UmakLink,
} from '../data/links';
import { INITIAL_NEWS_ITEMS, NEWS_SOURCES, type NewsItem } from '../data/news';
import {
  bindHeronGoogleLinks,
  EXTRA_UMAK_INTENTS,
  resolveHeronFormUrl,
  tryHandleAcademicScheduleQuery,
  tryHandleDownloadableFormQuery,
  tryHandleGwaCalculation,
  tryHandleLetterOrEmailDraft,
  tryHandleLiveWeatherQuery,
  tryHandleMyProfileQuery,
  type HeronBrainContext,
  type HeronStudentContext,
} from './heronKnowledge';
import {
  formatEnrichedUnitReply,
  getUnitCurriculumDetails,
  tryHandleRoomOrBuildingLookup,
} from './heronPrograms';
import {
  isExplicitGeneralWebQuery,
  trySolveMathOrUnitQuery,
} from './heronWebSearch';
import { getScanToPayStatus } from './umakLogic';

export type { HeronBrainContext, HeronStudentContext };

export interface HeronChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface HeronReply {
  text: string;
  intent: string;
  followUps: string[];
  confidence: number;
}

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'i', 'me', 'my', 'we', 'our', 'you', 'your', 'it', 'its', 'they', 'their',
  'to', 'of', 'in', 'on', 'at', 'for', 'from', 'with', 'about', 'into', 'by',
  'and', 'or', 'but', 'if', 'as', 'do', 'does', 'did', 'can', 'could', 'would',
  'should', 'will', 'shall', 'may', 'might', 'have', 'has', 'had', 'get', 'got',
  'how', 'what', 'where', 'when', 'who', 'which', 'why', 'please', 'pls', 'po',
  'ang', 'ng', 'sa', 'na', 'ba', 'ko', 'mo', 'ka', 'si', 'ni', 'mga', 'yung',
  'ung', 'ito', 'yan', 'iyon', 'para', 'kung', 'din', 'rin', 'lang', 'naman',
  'pa', 'niyo', 'ninyo', 'kami', 'tayo', 'sila', 'may', 'meron', 'mayroon',
  'tell', 'need', 'want', 'know', 'check', 'find', 'show', 'give', 'open',
]);

// Canonical synonym expansion covering English, Filipino/Taglish, and UMak jargon
const SYNONYM_MAP: Record<string, string[]> = {
  bayad: ['payment', 'pay', 'scantopay', 'tuition', 'fees'],
  magbayad: ['payment', 'pay', 'scantopay', 'tuition'],
  babayaran: ['fees', 'tuition', 'scantopay', 'accounting'],
  gcash: ['scantopay', 'payment', 'qr'],
  maya: ['scantopay', 'payment', 'qr'],
  paymaya: ['scantopay', 'payment', 'qr'],
  instapay: ['scantopay', 'payment', 'qr'],
  scantopay: ['scantopay', 'payment', 'hours'],
  oras: ['hours', 'schedule', 'time', 'open'],
  bukas: ['open', 'hours', 'schedule'],
  sarado: ['closed', 'hours', 'schedule'],
  grado: ['grades', 'olrog', 'gwa'],
  grades: ['grades', 'olrog', 'gwa'],
  grade: ['grades', 'olrog', 'gwa'],
  gwa: ['grades', 'olrog', 'handbook'],
  enlist: ['olea', 'enrollment', 'enlistment'],
  enlistment: ['olea', 'enrollment'],
  enroll: ['olea', 'enrollment'],
  enrol: ['olea', 'enrollment'],
  enrollment: ['olea', 'enrollment'],
  cor: ['olea', 'cor', 'hsu-cor'],
  add: ['olcmat', 'matriculation', 'drop'],
  drop: ['olcmat', 'matriculation', 'add'],
  dropping: ['olcmat', 'matriculation'],
  matriculation: ['olcmat', 'matriculation'],
  tor: ['oltra', 'registrar', 'transcript', 'records'],
  transcript: ['oltra', 'registrar', 'tor', 'records'],
  diploma: ['oltra', 'registrar', 'records'],
  certification: ['oltra', 'registrar', 'records'],
  clearance: ['oltra', 'registrar', 'records'],
  appointment: ['oltra', 'registrar'],
  tbl: ['tbl', 'tbl-hub', 'lms', 'elibrary'],
  tblhub: ['tbl', 'tbl-hub', 'lms', 'elibrary'],
  lms: ['tbl', 'tbl-hub', 'learning'],
  moodle: ['tbl', 'tbl-hub', 'lms'],
  library: ['tbl', 'tbl-hub', 'elibrary'],
  elibrary: ['tbl', 'tbl-hub', 'library'],
  gmail: ['email', 'umak-email', 'google', 'workspace'],
  mail: ['email', 'umak-email', 'gmail'],
  password: ['password', 'login', 'itc', 'reset', 'credentials'],
  forgot: ['password', 'reset', 'itc', 'login'],
  reset: ['password', 'itc', 'email'],
  login: ['login', 'credentials', 'olea', 'olrog', 'account'],
  signin: ['login', 'google', 'umak-email'],
  credentials: ['login', 'olea', 'olrog', 'password'],
  permit: ['olfp', 'final-permit', 'exam'],
  exam: ['olfp', 'de', 'hsu-exam', 'permit'],
  eval: ['olf', 'evaluation', 'faculty'],
  evaluation: ['olf', 'evaluation', 'faculty'],
  prof: ['olf', 'faculty', 'evaluation'],
  teacher: ['olf', 'faculty', 'evaluation'],
  handbook: ['handbook', 'policies', 'rules', 'honors'],
  policy: ['handbook', 'policies', 'rules'],
  policies: ['handbook', 'policies', 'rules'],
  rules: ['handbook', 'policies', 'rules'],
  honors: ['handbook', 'latin', 'grades'],
  cumlaude: ['handbook', 'latin', 'honors'],
  virtual: ['virtual-id', 'id'],
  id: ['virtual-id', 'digital-id', 'id'],
  calendar: ['academic-calendar', 'calendar', 'schedule', 'holidays'],
  holiday: ['academic-calendar', 'calendar', 'holidays'],
  holidays: ['academic-calendar', 'calendar'],
  sem: ['academic-calendar', 'semester', 'enrollment'],
  semester: ['academic-calendar', 'enrollment'],
  freshman: ['olca', 'freshmen', 'admissions'],
  freshmen: ['olca', 'freshmen', 'admissions'],
  apply: ['olca', 'admissions', 'requirements'],
  admission: ['olca', 'admissions', 'requirements', 'cas'],
  admissions: ['olca', 'admissions', 'requirements', 'cas'],
  requirements: ['admission-requirements', 'admissions', 'medical', 'rvf'],
  transferee: ['admissions-transferee', 'transferee', 'olca'],
  transfer: ['admissions-transferee', 'transferee', 'olca'],
  shs: ['hsu', 'admissions-shs', 'senior-high'],
  hsu: ['hsu', 'admissions-shs', 'hsu-cor', 'hsu-exam'],
  strand: ['hsu', 'admissions-shs'],
  strands: ['hsu', 'admissions-shs'],
  stem: ['hsu', 'admissions-shs'],
  abm: ['hsu', 'admissions-shs'],
  humss: ['hsu', 'admissions-shs'],
  results: ['admissions-results', 'qualifiers', 'olca'],
  passers: ['admissions-results', 'qualifiers'],
  qualifiers: ['admissions-results', 'olca'],
  scholarship: ['scholarships', 'cas', 'exemption'],
  scholarships: ['scholarships', 'cas', 'exemption'],
  scholar: ['scholarships', 'cas'],
  tuition: ['admissions-fees-faq', 'scantopay', 'fees', 'promissory', 'rvf'],
  fees: ['admissions-fees-faq', 'scantopay', 'tuition'],
  magkano: ['admissions-fees-faq', 'tuition', 'fees'],
  medical: ['form-medical', 'medical', 'health', 'disclosure'],
  clinic: ['form-medical', 'medical'],
  health: ['form-medical', 'coahs', 'iihs'],
  rvf: ['form-rvf', 'residency', 'makati'],
  residency: ['form-rvf', 'rvf', 'makati'],
  resident: ['form-rvf', 'admissions-fees-faq', 'makati'],
  voter: ['form-rvf', 'residency'],
  promissory: ['form-promissory', 'accounting', 'tuition'],
  promi: ['form-promissory', 'accounting'],
  accounting: ['office-accounting', 'scantopay', 'promissory', 'rvf'],
  registrar: ['office-registrar', 'oltra', 'records', 'tor'],
  itc: ['office-itc', 'email', 'password', 'tbl-hub'],
  cas: ['office-cas', 'admissions', 'scholarships'],
  ovpaa: ['office-ovpaa', 'academic'],
  ufmo: ['office-ufmo', 'facilities'],
  president: ['office-president'],
  saan: ['location', 'address', 'where', 'directions'],
  loc: ['location', 'address', 'directions'],
  location: ['location', 'address', 'directions', 'campus'],
  address: ['location', 'address', 'directions', 'campus'],
  directions: ['location', 'address', 'directions', 'maps'],
  pumunta: ['location', 'directions', 'address'],
  taguig: ['location', 'address', 'campus'],
  rembo: ['location', 'address', 'campus'],
  comsci: ['ccs', 'computer', 'science'],
  cs: ['ccs', 'computer', 'science'],
  it: ['ccs', 'information', 'technology'],
  nursing: ['ion', 'nursing'],
  nurse: ['ion', 'nursing', 'clinic'],
  pharmacy: ['iop', 'coahs', 'pharmacy'],
  pharma: ['iop', 'coahs', 'pharmacy'],
  accountancy: ['ioa', 'accountancy', 'cpa'],
  accountingcourse: ['ioa', 'accountancy'],
  radtech: ['iihs', 'coahs', 'radiologic'],
  multimedia: ['cal', 'multimedia', 'arts'],
  comm: ['cal', 'communication'],
  business: ['cbfs', 'business', 'financial', 'marketing'],
  marketing: ['cbfs', 'marketing'],
  finance: ['cbfs', 'financial'],
  entrepreneurship: ['cbfs', 'entrepreneurship'],
  techvoc: ['itest', 'technical'],
  tesda: ['itest', 'technical'],
  courses: ['colleges', 'programs', 'units'],
  course: ['colleges', 'programs', 'units'],
  programs: ['colleges', 'programs', 'units'],
  colleges: ['colleges', 'programs', 'units'],
  college: ['colleges', 'programs', 'units'],
  news: ['news', 'announcements', 'advisories'],
  announcement: ['news', 'announcements', 'advisories'],
  announcements: ['news', 'announcements', 'advisories'],
  advisory: ['news', 'announcements', 'advisories'],
  advisories: ['news', 'announcements', 'advisories'],
  balita: ['news', 'announcements', 'advisories'],
  anunsyo: ['news', 'announcements'],
  offline: ['offline', 'pwa', 'install'],
  install: ['pwa', 'install', 'offline'],
  filpass: ['filpass-programs', 'verify', 'credentials'],
  obe: ['obe', 'syllabus', 'syllabi'],
  syllabus: ['obe', 'syllabi'],
  hotline: ['contact', 'phone', 'offices'],
  contact: ['contact', 'phone', 'email', 'offices'],
  contacts: ['contact', 'phone', 'email', 'offices'],
  directory: ['office-visit', 'offices', 'contact'],
  paano: ['how', 'steps'],
  pano: ['how', 'steps'],
  ano: ['what'],
  anong: ['what'],
  kailan: ['when', 'schedule', 'hours'],
  kelan: ['when', 'schedule', 'hours'],
  san: ['location', 'address', 'where', 'directions'],
  tulong: ['help'],
  shift: ['shifting', 'transfer', 'course'],
  shifting: ['shifting', 'course', 'registrar'],
  lipat: ['shifting', 'transferee', 'transfer'],
  rf: ['cor', 'registration', 'olea'],
  schedule: ['cor', 'calendar', 'hours'],
  gmc: ['good-moral', 'moral', 'csfd'],
  moral: ['good-moral', 'csfd', 'clearance'],
  dismissal: ['good-moral', 'oltra', 'clearance'],
  loa: ['loa', 'leave', 'returnee'],
  returnee: ['loa', 'returning', 'registrar'],
  returning: ['loa', 'returnee', 'registrar'],
  awol: ['loa', 'returnee'],
  uniform: ['uniform', 'dresscode', 'handbook'],
  dresscode: ['uniform', 'dresscode', 'handbook'],
  civilian: ['uniform', 'dresscode'],
  lost: ['lost-id', 'replacement'],
  nawala: ['lost-id', 'replacement', 'forgot'],
  wifi: ['wifi', 'internet', 'itc', 'library'],
  internet: ['wifi', 'itc', 'offline'],
  commute: ['commute', 'directions', 'jeep', 'mrt'],
  jeep: ['commute', 'directions', 'guadalupe'],
  jeepney: ['commute', 'directions', 'guadalupe'],
  bus: ['commute', 'directions', 'bgc'],
  mrt: ['commute', 'directions', 'guadalupe'],
  guadalupe: ['commute', 'directions'],
  bgc: ['commute', 'directions'],
  pateros: ['commute', 'directions'],
  sakay: ['commute', 'directions'],
  bagyo: ['suspension', 'weather', 'announcements'],
  typhoon: ['suspension', 'weather', 'announcements'],
  weather: ['suspension', 'announcements'],
  suspended: ['suspension', 'announcements'],
  suspension: ['suspension', 'announcements'],
  pasok: ['suspension', 'calendar', 'schedule'],
  nstp: ['nstp', 'cwts', 'rotc', 'lts'],
  cwts: ['nstp', 'cwts'],
  rotc: ['nstp', 'rotc'],
  lts: ['nstp', 'lts'],
  ojt: ['ojt', 'internship', 'practicum'],
  internship: ['ojt', 'internship', 'practicum'],
  practicum: ['ojt', 'internship'],
  guidance: ['guidance', 'counseling', 'mental'],
  counseling: ['guidance', 'counseling'],
  dental: ['clinic', 'medical', 'health'],
  doctor: ['clinic', 'medical'],
  deans: ['deans-list', 'honors', 'gwa'],
  magna: ['honors', 'cumlaude', 'gwa'],
  summa: ['honors', 'cumlaude', 'gwa'],
  inc: ['inc', 'incomplete', 'grades', 'olrog'],
  incomplete: ['inc', 'grades', 'olrog'],
  failed: ['grades', 'olrog', 'retention'],
  graduation: ['graduation', 'diploma', 'oltra', 'honors'],
  grad: ['graduation', 'diploma'],
  usg: ['orgs', 'usg', 'student-council'],
  council: ['orgs', 'usg'],
  orgs: ['orgs', 'clubs', 'varsity'],
  clubs: ['orgs', 'clubs'],
  varsity: ['orgs', 'varsity', 'sports', 'chk'],
  sports: ['orgs', 'varsity', 'chk'],
  ccis: ['ccis', 'computing', 'computer', 'science', 'information'],
  clp: ['ojt', 'internship', 'clp', 'moa', 'forms'],
  moa: ['ojt', 'internship', 'clp', 'moa'],
  erar: ['erar', 'registrar', 'forms'],
  history: ['history', 'founded', '1972'],
  founded: ['history', 'founded', '1972'],
  vision: ['vision', 'mission', 'values'],
  mission: ['vision', 'mission', 'values'],
  checklist: ['checklist', 'prepare'],
  compute: ['gwa', 'compute', 'calculate'],
  calculate: ['gwa', 'compute', 'calculate'],
  kwenta: ['gwa', 'compute', 'calculate'],
  psych: ['psychology', 'cos', 'science'],
  psychology: ['psychology', 'cos', 'science'],
  criminology: ['criminology', 'ccje', 'colleges'],
  hospitality: ['cthm', 'hospitality', 'tourism', 'bshm'],
  tourism: ['cthm', 'tourism', 'hospitality', 'bstm'],
  bshm: ['cthm', 'hospitality'],
  bstm: ['cthm', 'tourism'],
  law: ['sol', 'law'],
  educ: ['education', 'cite', 'beed', 'bsed'],
  education: ['education', 'cite', 'beed', 'bsed'],
  beed: ['cite', 'education'],
  bsed: ['cite', 'education'],
  engr: ['engineering', 'cet', 'ccse', 'civil'],
  engineering: ['engineering', 'cet', 'ccse', 'civil'],
  civil: ['cet', 'civil', 'engineering'],
  bsce: ['cet', 'civil', 'engineering'],
  cet: ['cet', 'engineering', 'technology'],
  ctm: ['cet', 'engineering', 'technology'],
  polsci: ['political', 'cgpp', 'paralegal'],
  bscs: ['ccs', 'ccis', 'computer', 'science'],
  bsit: ['ccs', 'ccis', 'information', 'technology'],
  appdev: ['ccs', 'ccis', 'application', 'development'],
  bsn: ['ion', 'nursing'],
  bsa: ['ioa', 'accountancy'],
  bsma: ['ioa', 'accountancy', 'management'],
  cba: ['cbfs', 'business'],
  bsba: ['cbfs', 'business', 'financial', 'marketing'],
  bsess: ['chk', 'kinetics', 'sports'],
  iad: ['iad', 'multimedia', 'animation', 'film'],
  mma: ['iad', 'multimedia', 'arts'],
  animation: ['iad', 'multimedia', 'animation'],
  film: ['iad', 'multimedia', 'film'],
  idem: ['idem', 'social', 'disaster', 'paramedicine'],
  bssw: ['idem', 'social', 'work'],
  bsdrm: ['idem', 'disaster', 'risk'],
  paramedicine: ['idem', 'emergency', 'medical'],
  isdnb: ['isdnb', 'nstp', 'cwts', 'rotc'],
  ccaps: ['ccaps', 'scope', 'graduate', 'continuing'],
  scope: ['ccaps', 'graduate', 'continuing'],
  class: ['class', 'liberal', 'arts'],
  makatizen: ['makatizen', 'non-makati', 'residency', 'rvf', 'tuition'],
  blucard: ['makatizen', 'residency', 'rvf'],
  yellowcard: ['makatizen', 'residency', 'rvf'],
  nonmakati: ['non-makati', 'residency', 'tuition', 'fees'],
  hpsb: ['buildings', 'hpsb', 'campus'],
  admin: ['buildings', 'admin-building', 'campus'],
  oval: ['buildings', 'oval', 'facilities', 'ufmo'],
  theater: ['buildings', 'theater', 'facilities'],
  auditorium: ['buildings', 'theater', 'facilities'],
  gym: ['buildings', 'gym', 'facilities', 'chk'],
  parking: ['facilities', 'parking', 'canteen', 'ufmo'],
  canteen: ['facilities', 'canteen', 'food'],
  food: ['facilities', 'canteen'],
  lostfound: ['facilities', 'lost-found', 'csfd'],
  probation: ['grading-scale', 'retention', 'failed'],
  singko: ['grading-scale', 'failed', 'grades'],
  tres: ['grading-scale', 'passing', 'grades'],
  uno: ['grading-scale', 'honors', 'grades'],
  midterm: ['exams', 'midterm', 'permit', 'olfp'],
  midterms: ['exams', 'midterm', 'permit', 'olfp'],
  finals: ['exams', 'finals', 'permit', 'olfp'],
  departmental: ['exams', 'de', 'departmental'],
  ched: ['scholarships-deep', 'ched', 'unifast', 'scholarship'],
  unifast: ['scholarships-deep', 'ched', 'unifast', 'scholarship'],
  dost: ['scholarships-deep', 'dost', 'scholarship'],
  tes: ['scholarships-deep', 'ched', 'tes', 'scholarship'],
  tdp: ['scholarships-deep', 'ched', 'tdp', 'scholarship'],
  cav: ['doc-auth', 'cav', 'registrar', 'oltra'],
  ctc: ['doc-auth', 'ctc', 'registrar', 'oltra'],
  certified: ['doc-auth', 'ctc', 'registrar'],
  apostille: ['doc-auth', 'cav', 'registrar'],
  thesis: ['thesis', 'capstone', 'research', 'library'],
  capstone: ['thesis', 'capstone', 'research'],
  research: ['thesis', 'capstone', 'research', 'library'],
  turnitin: ['thesis', 'plagiarism', 'library'],
  plagiarism: ['thesis', 'plagiarism', 'handbook'],
  irregular: ['irregular', 'prereq', 'summer', 'cross-enroll'],
  irreg: ['irregular', 'prereq', 'summer', 'cross-enroll'],
  prereq: ['irregular', 'prereq', 'olea'],
  prerequisite: ['irregular', 'prereq', 'olea'],
  summer: ['irregular', 'summer', 'midyear'],
  midyear: ['irregular', 'summer', 'midyear'],
  stress: ['study-wellness', 'guidance', 'mental'],
  burnout: ['study-wellness', 'guidance', 'mental'],
  anxious: ['study-wellness', 'guidance', 'mental'],
  study: ['study-wellness', 'tips', 'library'],
  shiro: ['creator-privacy', 'shiro', 'privacy'],
  creator: ['creator-privacy', 'shiro', 'about'],
  developer: ['creator-privacy', 'shiro', 'about'],
  privacy: ['creator-privacy', 'privacy', 'virtual-id-studio'],
  safe: ['creator-privacy', 'privacy', 'virtual-id-studio'],
  crop: ['virtual-id-studio', 'virtual-id', 'qr'],
  capture: ['virtual-id-studio', 'virtual-id', 'qr'],
  upload: ['virtual-id-studio', 'virtual-id', 'qr'],
  scanner: ['virtual-id-studio', 'virtual-id', 'qr'],
  portrait: ['virtual-id-studio', 'virtual-id'],
  qr: ['virtual-id-studio', 'virtual-id', 'qr'],
};

const FILIPINO_MARKERS = [
  'paano', 'pano', 'saan', 'san', 'ano', 'anong', 'kailan', 'kelan', 'sino',
  'magkano', 'pwede', 'puwede', 'bawal', 'bakit', 'kumusta', 'kamusta', 'salamat',
  'po', 'naman', 'lang', 'yung', 'ung', 'magbayad', 'bayad', 'grado', 'oras',
  'bukas', 'sarado', 'tulong', 'pumunta', 'balita', 'anunsyo', 'ipapasa',
  'kailangan', 'meron', 'mayroon', 'nawala', 'lipat', 'sakay', 'walang', 'pasok',
  'bagyo', 'galing', 'nakalimutan', 'taga', 'hindi', 'may', 'kain', 'kainan',
  'singko', 'tres', 'uno', 'bagsak', 'pasado', 'irreg', 'gusto', 'pwedeng',
];

export function detectFilipino(text: string, appLanguage: Language): boolean {
  const lower = text.toLowerCase();
  const words = lower.split(/[^a-z0-9]+/).filter(Boolean);
  const hasFilWord = words.some((w) => FILIPINO_MARKERS.includes(w));
  if (hasFilWord) return true;
  if (appLanguage === 'fil' && words.length <= 4) return true;
  return false;
}

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9@._-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(input: string): string[] {
  const base = normalizeText(input)
    .split(' ')
    .filter((t) => t.length > 0);
  const result: string[] = [];
  for (const tok of base) {
    result.push(tok);
    if (tok.includes('-')) {
      for (const part of tok.split('-')) {
        if (part.length >= 2) result.push(part);
      }
    }
  }
  return result;
}

function expandTokens(rawTokens: string[]): Set<string> {
  const expanded = new Set<string>();
  for (const token of rawTokens) {
    if (token.length < 2) continue;
    expanded.add(token);
    if (!STOP_WORDS.has(token) && SYNONYM_MAP[token]) {
      for (const syn of SYNONYM_MAP[token]) {
        expanded.add(syn);
      }
    }
  }
  return expanded;
}

function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 2) return 3;
  const m = a.length;
  const n = b.length;
  const dp: number[] = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

function fuzzyMatchToken(queryToken: string, targetToken: string): number {
  if (queryToken === targetToken) return 1;
  if (queryToken.length >= 4 && targetToken.startsWith(queryToken)) return 0.85;
  if (targetToken.length >= 4 && queryToken.startsWith(targetToken)) return 0.8;
  if (queryToken.length >= 4 && targetToken.length >= 4) {
    const dist = editDistance(queryToken, targetToken);
    if (dist === 1) return 0.78;
    if (dist === 2 && queryToken.length >= 7 && targetToken.length >= 7) return 0.62;
  }
  return 0;
}

interface TrainedIntent {
  id: string;
  phrases: string[];
  keywords: string[];
  requiredAny?: string[];
  respond: (ctx: {
    isFil: boolean;
    now: Date;
    query: string;
    brainContext?: HeronBrainContext;
  }) => {
    text: string;
    followUps: string[];
  };
}

function formatLink(link: UmakLink): string {
  return `[${link.title}](${link.url})`;
}

function formatOfficeLine(office: CampusOffice): string {
  const details: string[] = [];
  if (office.phone) details.push(`Phone: \`${office.phone}\``);
  if (office.emails?.length) details.push(`Email: \`${office.emails.join(' / ')}\``);
  details.push(`Hours: ${office.hours}`);
  return `- **${office.name}** — ${details.join(' · ')} ([Official Page](${office.url}))`;
}

function formatUnitDetails(unit: CampusUnit, isFil: boolean): string {
  return formatEnrichedUnitReply(unit, isFil);
}

function formatLinkAnswer(link: UmakLink, isFil: boolean): string {
  const parts: string[] = [];
  parts.push(`**${link.title}** — ${link.description}`);
  parts.push(`Open here: ${formatLink(link)}`);

  if (link.hours) {
    parts.push(`- **${isFil ? 'Oras ng Operasyon' : 'Operating Hours'}:** ${link.hours}`);
  }
  if (link.steps && link.steps.length > 0) {
    parts.push(`**${isFil ? 'Mga Hakbang:' : 'Steps:'}**`);
    link.steps.forEach((step, i) => {
      parts.push(`- ${i + 1}. ${step}`);
    });
  }
  if (link.loginHelp) {
    parts.push(`- **${isFil ? 'Tulong sa Pag-login' : 'Login Help'}:** ${link.loginHelp}`);
  }
  if (link.authHint) {
    parts.push(`- **Account:** ${link.authHint}`);
  }
  if (link.contactEmail || link.contactPhone) {
    const contactBits = [
      link.contactEmail ? `Email: \`${link.contactEmail}\`` : '',
      link.contactPhone ? `Phone: \`${link.contactPhone}\`` : '',
    ].filter(Boolean);
    parts.push(`- **Contact:** ${contactBits.join(' · ')}`);
  }
  if (link.extraLinks && link.extraLinks.length > 0) {
    const extraFormatted = link.extraLinks
      .map((e) => `[${e.label}](${e.url})`)
      .join(' · ');
    parts.push(`- **${isFil ? 'Karagdagang Gabay' : 'Helpful Links'}:** ${extraFormatted}`);
  }
  if (!link.verified) {
    parts.push(
      `- *Tip:* If this direct portal route is temporarily under maintenance, use the [Student Portals Hub](${STUDENT_PORTALS_HUB_URL}).`
    );
  }
  return parts.join('\n');
}

// Deeply trained UMak FAQ intents covering every student workflow
const TRAINED_INTENTS: TrainedIntent[] = [
  {
    id: 'greeting',
    phrases: [
      'hi', 'hello', 'hey', 'hi heron', 'hello heron', 'kumusta', 'kamusta',
      'good morning', 'good afternoon', 'good evening', 'magandang umaga',
      'magandang hapon', 'magandang gabi', 'yo', 'sup', 'mabuhay',
    ],
    keywords: ['hi', 'hello', 'hey', 'kumusta', 'kamusta', 'morning', 'afternoon', 'evening', 'mabuhay'],
    respond: ({ isFil }) => ({
      text: isFil
        ? 'Aim High, Heron! Ako si **Heron**, ang iyong built-in UMak assistant (gumagana kahit offline). Magtanong ka tungkol sa **OLEA**, **Scan to Pay**, **OLROG**, **TBL Hub**, **OLTRA/TOR**, **Admissions**, **Colleges**, o mga **Forms**!'
        : 'Aim High, Heron! I am **Heron**, your built-in UMak One student assistant (works both online and offline). Ask me anything about **OLEA**, **Scan to Pay**, **OLROG**, **TBL Hub**, **OLTRA/TOR**, **Admissions**, **Colleges**, **Offices**, or **PDF Forms**!',
      followUps: isFil
        ? ['Paano mag-login sa OLEA?', 'Anong oras bukas ang Scan to Pay?', 'Paano mag-request ng TOR?']
        : ['How do I log in to OLEA?', 'What are Scan to Pay hours?', 'How do I access TBL Hub?'],
    }),
  },
  {
    id: 'thanks',
    phrases: ['thanks', 'thank you', 'salamat', 'maraming salamat', 'ty', 'tysm', 'appreciate it', 'nice thanks'],
    keywords: ['thanks', 'thank', 'salamat', 'ty', 'tysm'],
    respond: ({ isFil }) => ({
      text: isFil
        ? 'Walang anuman, Heron! Aim High, UMak! Sabihin mo lang kung may iba ka pang tanong tungkol sa mga portal, opisina, o forms ng UMak.'
        : 'You are very welcome, Heron! Aim High, UMak! Let me know anytime if you need another UMak portal, office contact, or form.',
      followUps: ['What are Scan to Pay hours?', 'Show UMak colleges', 'Latest UMak announcements'],
    }),
  },
  {
    id: 'goodbye',
    phrases: ['bye', 'goodbye', 'see you', 'paalam', 'gtg', 'later'],
    keywords: ['bye', 'goodbye', 'paalam'],
    respond: ({ isFil }) => ({
      text: isFil
        ? 'Paalam at mag-ingat, Heron! Nandito lang ako anytime — kahit offline ka.'
        : 'Take care and Aim High, Heron! I am always here whenever you need UMak help — even offline.',
      followUps: ['How do I log in to OLEA?', 'UMak campus address'],
    }),
  },
  {
    id: 'about-heron',
    phrases: [
      'who are you', 'what are you', 'what can you do', 'help me', 'sino ka',
      'ano ang kaya mo', 'about umak one', 'what is umak one', 'motto', 'mascot',
    ],
    keywords: ['who', 'help', 'capabilities', 'about', 'motto', 'mascot', 'heron'],
    respond: ({ isFil }) => ({
      text: isFil
        ? 'Ako si **Heron**, ang offline-ready assistant ng **UMak One** para sa mga estudyante ng **University of Makati** (*Aim High, UMak!*).\n\nKaya kitang tulungan sa:\n- **Student Portals:** OLEA, Scan to Pay, OLROG, OLCMAT, OLTRA, OLFP, OLF, TBL Hub, UMak Gmail\n- **Admissions & Scholarships:** OLCA, Freshmen, Transferee, HSU/SHS, Fees FAQ\n- **Forms & Offices:** Medical Form, RVF, Promissory Note, Registrar, Accounting, ITC, CAS\n- **Campus Guide:** Lahat ng kolehiyo, instituto, at direksyon papuntang West Rembo campus'
        : 'I am **Heron**, the built-in offline-capable assistant of **UMak One** for **University of Makati** students (*Aim High, UMak!*).\n\nI can answer your questions about:\n- **Student Portals:** OLEA, Scan to Pay, OLROG, OLCMAT, OLTRA, OLFP, OLF, TBL Hub, UMak Email\n- **Admissions & Scholarships:** OLCA, Freshmen, Transferee, HSU/SHS, Fees FAQ, Results\n- **Forms & Offices:** Medical Disclosure PDF, RVF PDF, Promissory Note, Registrar, Accounting, ITC, CAS\n- **Campus Directory:** All UMak colleges, institutes, degree programs, and campus directions',
      followUps: ['How do I log in to OLEA?', 'What are Scan to Pay hours?', 'List all UMak colleges'],
    }),
  },
  {
    id: 'scantopay',
    phrases: [
      'what are scan to pay hours', 'scan to pay hours', 'scan to pay', 'how to pay tuition',
      'how to pay via gcash', 'how to pay via maya', 'anong oras bukas ang scan to pay',
      'paano magbayad ng tuition', 'is scan to pay open', 'scantopay tutorial', 'qr ph payment',
    ],
    keywords: ['scantopay', 'scan', 'pay', 'payment', 'gcash', 'maya', 'instapay', 'bayad', 'magbayad', 'hours', 'oras'],
    requiredAny: ['scantopay', 'scan', 'gcash', 'maya', 'instapay', 'bayad', 'magbayad', 'pay'],
    respond: ({ isFil, now }) => {
      const status = getScanToPayStatus(now);
      const link = UMAK_LINKS.find((l) => l.id === 'scantopay')!;
      const statusBadge = status.isOpen
        ? isFil
          ? `**Bukas ngayon** (${status.manilaTimeLabel} · ${status.detailLabel})`
          : `**Currently Open** (${status.manilaTimeLabel} · ${status.detailLabel})`
        : isFil
        ? `**Sarado ngayon** (${status.manilaTimeLabel} · ${status.detailLabel})`
        : `**Currently Closed** (${status.manilaTimeLabel} · ${status.detailLabel})`;

      return {
        text: isFil
          ? `**UMak Scan to Pay** ay bukas **Lunes hanggang Biyernes, 8:00 AM–3:00 PM (PHT)**.\n- **Status:** ${statusBadge}\n- **Portal:** ${formatLink(link)}\n- **Video Tutorial:** [Watch Video Tutorial](https://youtu.be/n8MsfS7nDnw)\n\n**Paano magbayad:**\n- 1. Buksan ang Scan to Pay sa oras ng operasyon (Mon–Fri, 8AM–3PM).\n- 2. Ilagay ang student number at i-verify ang eksaktong halaga.\n- 3. I-generate ang QR code at magbayad gamit ang GCash, Maya, o InstaPay.\n- 4. I-save ang e-receipt para sa Accounting (\`accounting@umak.edu.ph\` · \`8882-0684\`).`
          : `**UMak Scan to Pay** operates **Monday to Friday, 8:00 AM–3:00 PM (PHT)**.\n- **Live Status:** ${statusBadge}\n- **Portal:** ${formatLink(link)}\n- **Video Guide:** [Watch Video Tutorial](https://youtu.be/n8MsfS7nDnw)\n\n**Steps:**\n- 1. Open Scan to Pay during weekday operating hours (8:00 AM–3:00 PM).\n- 2. Enter your student number and verify your exact assessment amount.\n- 3. Generate your payment QR code and pay via GCash, Maya, or InstaPay.\n- 4. Save your electronic receipt for Accounting verification (\`accounting@umak.edu.ph\` · \`8882-0684\`).`,
        followUps: ['Promissory Note guidelines', 'Accounting Office contact', 'How do I log in to OLEA?'],
      };
    },
  },
  {
    id: 'olea-login',
    phrases: [
      'how do i log in to olea', 'olea login', 'olea credentials', 'olea password',
      'how to enroll', 'online enrollment', 'paano mag-login sa olea', 'paano mag enroll',
      'enrollment procedure', 'enlistment', 'returnee password',
    ],
    keywords: ['olea', 'enrollment', 'enroll', 'enlist', 'enlistment', 'credentials', 'returnee'],
    requiredAny: ['olea', 'enrollment', 'enroll', 'enlist', 'enlistment', 'returnee'],
    respond: ({ isFil }) => {
      const olea = UMAK_LINKS.find((l) => l.id === 'olea')!;
      return {
        text: isFil
          ? `**Online Enrollment (OLEA)** — ${formatLink(olea)}\n\n**Paano mag-login sa OLEA:**\n- **Continuing students:** Gamitin ang iyong **OLROG** credentials.\n- **New / Transferee students:** Gamitin ang iyong **registration number, last name, at birth date**.\n- **HSU graduates:** Gamitin ang iyong opisyal na **@umak.edu.ph** email.\n- **Returnees:** Kunin ang iyong password sa **Office of the University Registrar**.\n\n**Mga Hakbang:**\n- 1. Mag-login sa [Online Enrollment (OLEA)](https://umak.edu.ph/olea).\n- 2. Piliin ang assigned curriculum section at i-verify ang enlisted subjects.\n- 3. I-submit ang assessment at i-save ang iyong enrollment confirmation / COR.\n- **Gabay:** [Enrollment Procedure](https://www.umak.edu.ph/?p=11899) · [Student Portals Hub](${STUDENT_PORTALS_HUB_URL})`
          : `**Online Enrollment (OLEA)** — ${formatLink(olea)}\n\n**How to log in to OLEA:**\n- **Continuing students:** Use your **OLROG** credentials.\n- **New / Transferee students:** Use your **registration number, last name, and birth date**.\n- **HSU graduates:** Sign in using your official **@umak.edu.ph** email.\n- **Returnees:** Request your password from the **Office of the University Registrar**.\n\n**Enrollment Steps:**\n- 1. Open [Online Enrollment (OLEA)](https://umak.edu.ph/olea) and sign in.\n- 2. Select your curriculum section and verify enlisted subjects.\n- 3. Submit assessment and save a copy of your enrollment confirmation.\n- **Guides:** [Enrollment Procedure](https://www.umak.edu.ph/?p=11899) · [Student Portals Hub](${STUDENT_PORTALS_HUB_URL})`,
        followUps: ['How to change or drop subjects (OLCMAT)?', 'What are Scan to Pay hours?', 'How do I check my grades (OLROG)?'],
      };
    },
  },
  {
    id: 'olrog-grades',
    phrases: [
      'how to check grades', 'online report of grades', 'olrog', 'view my grades',
      'paano makita ang grades', 'saan makikita ang grado', 'gwa', 'grades portal',
    ],
    keywords: ['olrog', 'grades', 'grade', 'grado', 'gwa', 'report'],
    requiredAny: ['olrog', 'grades', 'grade', 'grado', 'gwa'],
    respond: ({ isFil }) => {
      const olrog = UMAK_LINKS.find((l) => l.id === 'olrog')!;
      return {
        text: formatLinkAnswer(olrog, isFil),
        followUps: ['How do I log in to OLEA?', 'Online Faculty Evaluation (OLF)', 'Student Handbook'],
      };
    },
  },
  {
    id: 'olcmat',
    phrases: [
      'change of matriculation', 'olcmat', 'add subject', 'drop subject',
      'switch section', 'paano mag add o drop ng subject', 'change schedule',
    ],
    keywords: ['olcmat', 'matriculation', 'add', 'drop', 'dropping', 'section', 'schedule'],
    requiredAny: ['olcmat', 'matriculation', 'drop', 'dropping'],
    respond: ({ isFil }) => {
      const link = UMAK_LINKS.find((l) => l.id === 'olcmat')!;
      return {
        text: formatLinkAnswer(link, isFil),
        followUps: ['How do I log in to OLEA?', 'Registrar Office services'],
      };
    },
  },
  {
    id: 'oltra-tor',
    phrases: [
      'how do i request a tor', 'request tor', 'transcript of records', 'oltra',
      'registrar appointment', 'request diploma', 'good moral', 'school records',
      'paano mag request ng tor', 'certification', 'clearance', 'honorable dismissal',
    ],
    keywords: ['oltra', 'tor', 'transcript', 'records', 'diploma', 'certification', 'appointment', 'registrar', 'clearance'],
    requiredAny: ['oltra', 'tor', 'transcript', 'diploma', 'certification', 'appointment', 'registrar', 'clearance'],
    respond: ({ isFil }) => {
      const oltra = UMAK_LINKS.find((l) => l.id === 'oltra')!;
      return {
        text: isFil
          ? `Para mag-request ng **Transcript of Records (TOR)**, certifications, diploma, o clearance, mag-book ng appointment sa **OLTRA**:\n- **Portal:** ${formatLink(oltra)}\n- **Gabay:** [OLTRA Step-by-Step Guide](https://www.umak.edu.ph/?p=7246)\n- **Registrar:** [Registrar Services](https://www.umak.edu.ph/about/offices/registrar/registrar-services/) (Mon–Fri, 8:00 AM–5:00 PM)\n\n**Mga Hakbang:**\n- 1. Mag-login sa OLTRA at piliin ang school record na kailangan mo.\n- 2. Pumili ng available appointment slot at tingnan ang required clearances.\n- 3. Magbayad ng kaukulang fee sa [UMak Scan to Pay](http://umak.edu.ph/scantopay) at dalhin ang confirmation slip sa pickup.`
          : `To request your **Transcript of Records (TOR)**, certifications, diploma, or clearance, book an online appointment via **OLTRA**:\n- **Portal:** ${formatLink(oltra)}\n- **Guide:** [OLTRA Step-by-Step Guide](https://www.umak.edu.ph/?p=7246)\n- **Office:** [Office of the University Registrar](https://www.umak.edu.ph/about/offices/registrar/registrar-services/) (Mon–Fri, 8:00 AM–5:00 PM)\n\n**Steps:**\n- 1. Log in to OLTRA and select the school record or transaction you need.\n- 2. Pick an available appointment slot and review required clearances.\n- 3. Pay applicable fees via [UMak Scan to Pay](http://umak.edu.ph/scantopay) and bring your confirmation slip on pickup.`,
        followUps: ['What are Scan to Pay hours?', 'Verify documents via FilPass', 'UMak campus address'],
      };
    },
  },
  {
    id: 'tbl-hub',
    phrases: [
      'tbl hub', 'how to access tbl hub', 'umak lms', 'e-library', 'elibrary',
      'online classes', 'course modules', 'paano mag login sa tbl hub',
    ],
    keywords: ['tbl', 'tbl-hub', 'lms', 'elibrary', 'library', 'modules', 'moodle'],
    requiredAny: ['tbl', 'tbl-hub', 'lms', 'elibrary', 'library', 'moodle'],
    respond: ({ isFil }) => {
      const link = UMAK_LINKS.find((l) => l.id === 'tbl-hub')!;
      return {
        text: isFil
          ? `**TBL Hub (LMS & e-Library)** — ${formatLink(link)}\n- Gamitin ang iyong opisyal na **@umak.edu.ph** Google Workspace account para mag-sign in.\n- Pagkatapos mag-login, buksan ang iyong enrolled courses para sa modules, assignments, quizzes, at digital library.\n- Kung may problema sa pag-login o password, mag-email sa **ITC**: \`itc_support@umak.edu.ph\`.`
          : `**TBL Hub (LMS & e-Library)** — ${formatLink(link)}\n- Sign in using your official **@umak.edu.ph** Google Workspace account (connect it in UMak One Profile for 1-tap email copy).\n- Open your enrolled courses to view announcements, modules, quizzes, and e-Library links.\n- Having login trouble? Email **ITC Support** at \`itc_support@umak.edu.ph\`.`,
        followUps: ['UMak Email (Gmail)', 'Forgot UMak email password (ITC)', 'Student Handbook'],
      };
    },
  },
  {
    id: 'umak-email-itc',
    phrases: [
      'umak email', 'umak gmail', 'forgot password', 'password reset', 'reset my password',
      'cant login to email', 'itc support', 'itc email', 'paano mag reset ng password',
      'nakalimutan ang password', 'google workspace account',
    ],
    keywords: ['email', 'gmail', 'password', 'reset', 'forgot', 'itc', 'workspace', 'locked'],
    requiredAny: ['gmail', 'password', 'reset', 'forgot', 'itc', 'workspace', 'email'],
    respond: ({ isFil }) => {
      const emailLink = UMAK_LINKS.find((l) => l.id === 'umak-email')!;
      return {
        text: isFil
          ? `**UMak Email (Gmail) & ITC Support**\n- **Buksan ang Inbox:** ${formatLink(emailLink)} (gamitin ang iyong \`@umak.edu.ph\` address).\n- **Nakalimutan ang password o may login error?** Mag-email sa **Information Technology Center (ITC)**: \`itc_support@umak.edu.ph\` o \`itc@umak.edu.ph\`.\n- Ilagay ang iyong **buong pangalan, student number**, at screenshot ng issue (o kopya ng COR/ID) para mabilis ma-reset.\n- **Office Hours:** Mon–Fri, 8:00 AM–5:00 PM ([Visit UMak](https://www.umak.edu.ph/about/visitumak/)).`
          : `**UMak Email (Gmail) & ITC Support**\n- **Open Inbox:** ${formatLink(emailLink)} using your official \`@umak.edu.ph\` address.\n- **Need a password reset or TBL Hub/portal login help?** Email the **Information Technology Center (ITC)** at \`itc_support@umak.edu.ph\` (or \`itc@umak.edu.ph\`).\n- Include your **full name, student number**, and a screenshot of the error (plus COR or ID copy) for account verification.\n- **Hours:** Mon–Fri, 8:00 AM–5:00 PM ([Visit UMak](https://www.umak.edu.ph/about/visitumak/)).`,
        followUps: ['How do I access TBL Hub?', 'How do I log in to OLEA?', 'All UMak offices'],
      };
    },
  },
  {
    id: 'medical-form',
    phrases: [
      'where do i send the medical form', 'medical form', 'medical disclosure',
      'medical condition disclosure form', 'health clearance', 'saan ipapasa ang medical form',
      'medical requirements',
    ],
    keywords: ['medical', 'disclosure', 'health', 'clinic'],
    requiredAny: ['medical', 'disclosure'],
    respond: ({ isFil, brainContext }) => {
      const link = UMAK_LINKS.find((l) => l.id === 'form-medical')!;
      const email = brainContext?.student?.signedInGoogleEmail;
      const medDental = UMAK_DOWNLOADABLE_FORMS.find((f) => f.id === 'clinic-medical-dental-form');
      const medDentalUrl = medDental ? resolveHeronFormUrl(medDental, email) : UMAK_STUDENT_FORMS_URL;
      return {
        text: isFil
          ? `**UMak Medical & Clinic Forms (Direct Links):**\n- **Medical Condition Disclosure Form (PDF):** ${formatLink(link)}\n- **Medical and Dental Form (PDF, print back-to-back on long bond paper):** [Open Medical & Dental Form](${medDentalUrl})\n- **Medical Referral Slips:** Available din para sa Grade 11, First Year, School of Law, at Nursing/Pharmacy/Rad Tech — i-ask lang *"Show all Clinic forms"*.\n- **Saan ipapasa:** I-email ang nasagutang form kasama ang iyong student number sa \`medical.requirements@umak.edu.ph\`.`
          : `**UMak Medical & Clinic Forms (Direct Links):**\n- **Medical Condition Disclosure Form (PDF):** ${formatLink(link)}\n- **Medical and Dental Form (PDF — print back-to-back on long bond paper):** [Open Medical & Dental Form](${medDentalUrl})\n- **Medical Referral Slips:** Direct links also available for Grade 11, First Year, School of Law, and Nursing/Pharmacy/Rad Tech — ask *"Show all Clinic forms"*.\n- **Where to send:** Fill out the form accurately and email it with your student number to \`medical.requirements@umak.edu.ph\`.`,
        followUps: ['Show all Clinic forms', 'Residency Verification Form (RVF)', 'Admission Requirements'],
      };
    },
  },
  {
    id: 'rvf-form',
    phrases: [
      'rvf', 'residency verification form', 'makati residency', 'makati voter',
      'subsidized tuition', 'where to send rvf', 'saan ipapasa ang rvf',
    ],
    keywords: ['rvf', 'residency', 'voter', 'resident', 'makati'],
    requiredAny: ['rvf', 'residency', 'voter'],
    respond: ({ isFil }) => {
      const link = UMAK_LINKS.find((l) => l.id === 'form-rvf')!;
      return {
        text: isFil
          ? `**Residency Verification Form (RVF PDF)**\n- **Download PDF:** ${formatLink(link)}\n- **Saan ipapasa:** I-attach ang supporting IDs at i-email sa \`accounting_rvf@umak.edu.ph\` para ma-verify ang iyong Makati residency rate.\n- **Fees FAQ:** [Fees & Tuition FAQ](https://www.umak.edu.ph/admissions/admissions-faqs/fees/)`
          : `**Residency Verification Form (RVF PDF)**\n- **Download PDF:** ${formatLink(link)}\n- **Where to submit:** Attach supporting Makati residency/voter IDs and email the completed form to \`accounting_rvf@umak.edu.ph\`.\n- **More info:** [Fees & Tuition FAQ](https://www.umak.edu.ph/admissions/admissions-faqs/fees/)`,
        followUps: ['Fees & Tuition FAQ', 'Accounting Office contact', 'Medical Disclosure Form'],
      };
    },
  },
  {
    id: 'promissory-note',
    phrases: [
      'promissory note', 'promi', 'how to file promissory note', 'late tuition payment',
      'cant pay tuition yet', 'accounting promissory',
    ],
    keywords: ['promissory', 'promi', 'installment', 'balance'],
    requiredAny: ['promissory', 'promi'],
    respond: ({ isFil }) => {
      const link = UMAK_LINKS.find((l) => l.id === 'form-promissory')!;
      return {
        text: formatLinkAnswer(link, isFil),
        followUps: ['What are Scan to Pay hours?', 'Online Final Permit (OLFP)', 'Accounting Office'],
      };
    },
  },
  {
    id: 'faculty-eval-permit',
    phrases: [
      'faculty evaluation', 'olf', 'final permit', 'olfp', 'exam permit',
      'how to get exam permit', 'evaluate professor', 'midterm permit',
    ],
    keywords: ['olf', 'olfp', 'evaluation', 'eval', 'permit', 'faculty'],
    requiredAny: ['olf', 'olfp', 'evaluation', 'eval', 'permit'],
    respond: ({ isFil }) => {
      const olf = UMAK_LINKS.find((l) => l.id === 'olf')!;
      const olfp = UMAK_LINKS.find((l) => l.id === 'olfp')!;
      return {
        text: isFil
          ? `**Online Faculty Evaluation (OLF) & Final Permit (OLFP)**\n- 1. Tapusin muna ang evaluation ng iyong mga guro sa ${formatLink(olf)} ([Advisories](https://www.umak.edu.ph/category/admissions-advisories/faculty-evaluation/)).\n- 2. Siguraduhing settled ang tuition o promissory note, pagkatapos i-download ang iyong exam permit sa ${formatLink(olfp)}.\n- *Tip:* Kung hindi agad magbukas, gamitin ang [Student Portals Hub](${STUDENT_PORTALS_HUB_URL}).`
          : `**Online Faculty Evaluation (OLF) & Final Permit (OLFP)**\n- 1. Complete your instructor evaluations first at ${formatLink(olf)} ([Evaluation Advisories](https://www.umak.edu.ph/category/admissions-advisories/faculty-evaluation/)).\n- 2. Once evaluations and tuition/promissory balances are cleared, download your exam permit at ${formatLink(olfp)}.\n- *Tip:* If a direct route is temporarily unavailable, use the [Student Portals Hub](${STUDENT_PORTALS_HUB_URL}).`,
        followUps: ['Promissory Note guidelines', 'How do I check my grades (OLROG)?', 'Departmental Examination'],
      };
    },
  },
  {
    id: 'handbook',
    phrases: [
      'student handbook', 'umak handbook', 'code of conduct', 'retention policy', 'school rules',
    ],
    keywords: ['handbook', 'policies', 'policy', 'rules', 'retention', 'conduct'],
    requiredAny: ['handbook', 'policies', 'policy', 'rules', 'retention', 'conduct'],
    respond: ({ isFil }) => {
      const link = UMAK_LINKS.find((l) => l.id === 'handbook-portal')!;
      return {
        text: formatLinkAnswer(link, isFil),
        followUps: ['Academic Calendar', 'How do I check my grades (OLROG)?'],
      };
    },
  },
  {
    id: 'academic-calendar',
    phrases: [
      'academic calendar', 'school calendar', 'when are exams', 'holidays',
      'semester dates', 'start of classes', 'kailan ang pasukan', 'enrollment dates',
    ],
    keywords: ['calendar', 'holiday', 'holidays', 'semester', 'dates', 'pasukan'],
    requiredAny: ['calendar', 'holiday', 'holidays', 'pasukan'],
    respond: ({ isFil }) => {
      const link = UMAK_LINKS.find((l) => l.id === 'academic-calendar')!;
      return {
        text: isFil
          ? `Tingnan ang opisyal na petsa ng semestre, enrollment, exams, at holidays sa ${formatLink(link)}.\nMaaari mo ring i-check ang pinakabagong [UMak Announcements](${NEWS_SOURCES.announcements}).`
          : `Check official semester dates, enrollment windows, examination weeks, and holidays on the ${formatLink(link)}.\nYou can also browse live [UMak Announcements](${NEWS_SOURCES.announcements}).`,
        followUps: ['Latest UMak announcements', 'How do I log in to OLEA?'],
      };
    },
  },
  {
    id: 'virtual-id',
    phrases: [
      'virtual id', 'digital id', 'student id', 'qr id', 'how to get id',
      'edit my digital id', 'flip id card',
    ],
    keywords: ['virtual-id', 'virtual', 'digital', 'id'],
    requiredAny: ['virtual-id', 'virtual', 'id'],
    respond: ({ isFil }) => {
      const link = UMAK_LINKS.find((l) => l.id === 'virtual-id')!;
      return {
        text: isFil
          ? `**Student Virtual ID & UMak One Companion Pass**\n- **Official UMak Virtual ID:** Buksan ang [Student Portals Hub](${link.url}) at piliin ang **Student Virtual ID** gamit ang iyong \`@umak.edu.ph\` email.\n- **Sa UMak One app:** I-tap ang iyong Digital ID card sa Home para makita ang offline QR code sa likod. Pwede mong i-edit ang Pangalan, Student Number, College, Program, at Year Level sa **Profile → Edit Digital ID**.`
          : `**Student Virtual ID & UMak One Companion Pass**\n- **Official UMak Virtual ID:** Open the [Student Portals Hub](${link.url}) and select **Student Virtual ID** using your \`@umak.edu.ph\` account.\n- **In UMak One:** Tap your wallet Digital ID on the Home screen to flip for your offline QR code, or customize your Name, Student Number, College, Program, and Year Level under **Profile → Edit Digital ID**.`,
        followUps: ['UMak Email (Gmail)', 'Offline mode & PWA install'],
      };
    },
  },
  {
    id: 'admissions-general',
    phrases: [
      'how to apply to umak', 'admissions', 'freshmen application', 'olca',
      'admission requirements', 'admissions results', 'transferee', '2nd courser',
      'paano mag apply sa umak', 'requirements for college',
    ],
    keywords: ['olca', 'admissions', 'admission', 'freshmen', 'freshman', 'transferee', 'apply', 'requirements', 'results', 'qualifiers'],
    requiredAny: ['olca', 'admissions', 'admission', 'freshmen', 'freshman', 'transferee', 'apply', 'qualifiers'],
    respond: ({ isFil, query }) => {
      const norm = normalizeText(query);
      if (norm.includes('transfer') || norm.includes('2nd') || norm.includes('second')) {
        const link = UMAK_LINKS.find((l) => l.id === 'admissions-transferee')!;
        return {
          text: formatLinkAnswer(link, isFil),
          followUps: ['Admission Requirements', 'Admissions Results', 'CAS Office contact'],
        };
      }
      if (norm.includes('result') || norm.includes('passer') || norm.includes('qualifier')) {
        const link = UMAK_LINKS.find((l) => l.id === 'admissions-results')!;
        return {
          text: formatLinkAnswer(link, isFil),
          followUps: ['Enrollment Procedure', 'Admission Requirements'],
        };
      }
      return {
        text: isFil
          ? `**UMak College Admissions (OLCA)**\n- **Overview:** [Admissions Overview](https://www.umak.edu.ph/?p=531)\n- **Requirements Checklist:** [Admission Requirements](https://www.umak.edu.ph/admissions/apply-college/admission-requirements/) (Form 138, Good Moral, PSA Birth Certificate, Makati residency docs kung residente)\n- **Freshmen Portal:** [Freshmen Application (OLCA)](https://umak.edu.ph/olca/registration/new)\n- **Transferee / 2nd Courser:** [Transferee Portal](https://umak.edu.ph/olca/registration/new/transferee)\n- **Results:** [Admissions Results](https://www.umak.edu.ph/admissions-results)\n- **Office:** Center for Admission & Scholarship (\`cas@umak.edu.ph\`)`
          : `**UMak College Admissions (OLCA)**\n- **Overview:** [Admissions Overview](https://www.umak.edu.ph/?p=531)\n- **Checklist:** [Admission Requirements](https://www.umak.edu.ph/admissions/apply-college/admission-requirements/) (Form 138 / Grade 12 card, Good Moral, PSA Birth Certificate, Makati residency proof if applicable)\n- **Freshmen Portal:** [Freshmen Application (OLCA)](https://umak.edu.ph/olca/registration/new)\n- **Transferee / 2nd Courser:** [Transferee Application](https://umak.edu.ph/olca/registration/new/transferee)\n- **Check Results:** [Admissions Results](https://www.umak.edu.ph/admissions-results)\n- **Contact:** Center for Admission & Scholarship (\`cas@umak.edu.ph\`)`,
        followUps: ['Fees & Tuition FAQ', 'Scholarships & Tuition Exemption', 'SHS / HSU Application'],
      };
    },
  },
  {
    id: 'shs-hsu',
    phrases: [
      'shs', 'senior high school', 'hsu', 'higher school ng umak', 'grade 11',
      'hsu cor', 'hsu entrance exam', 'stem abm humss', 'strands in umak',
    ],
    keywords: ['shs', 'hsu', 'senior', 'stem', 'abm', 'humss', 'strand', 'strands'],
    requiredAny: ['shs', 'hsu', 'stem', 'abm', 'humss', 'strand', 'strands'],
    respond: ({ isFil }) => {
      const hsu = CAMPUS_UNITS.find((u) => u.id === 'hsu')!;
      return {
        text: isFil
          ? `**Higher School ng UMak (HSU — Senior High School)**\n- **Tracks & Strands:** ${hsu.programs.join(', ')}\n- **Building:** ${hsu.building}\n- **Grade 11 Application:** [SHS Application (HSU)](https://umak.edu.ph/olca/SeniorHighSchool/new)\n- **SHS Portal Home:** [SHS Portal Home](https://umak.edu.ph/olca/home/)\n- **HSU COR & Entrance Exam:** Buksan sa [Student Portals Hub](${STUDENT_PORTALS_HUB_URL})`
          : `**Higher School ng UMak (HSU — Senior High School)**\n- **Tracks & Strands:** ${hsu.programs.join(', ')}\n- **Location:** ${hsu.building}\n- **Apply (Grade 11):** [SHS Application (HSU)](https://umak.edu.ph/olca/SeniorHighSchool/new)\n- **Portal Home:** [SHS Portal Home](https://umak.edu.ph/olca/home/)\n- **HSU COR Printing & Entrance Exam:** Access via [Student Portals Hub](${STUDENT_PORTALS_HUB_URL})`,
        followUps: ['Admission Requirements', 'Fees & Tuition FAQ'],
      };
    },
  },
  {
    id: 'fees-scholarships',
    phrases: [
      'tuition fee', 'how much is tuition', 'magkano ang tuition', 'fees faq',
      'scholarship', 'scholarships', 'tuition exemption', 'free tuition', 'non makati fee',
    ],
    keywords: ['tuition', 'fees', 'magkano', 'scholarship', 'scholarships', 'scholar', 'exemption', 'subsidy'],
    requiredAny: ['tuition', 'fees', 'magkano', 'scholarship', 'scholarships', 'scholar', 'exemption'],
    respond: ({ isFil }) => ({
      text: isFil
        ? `**Tuition, Fees & Scholarships sa UMak**\n- **Makati vs. Non-Makati Rates:** Basahin ang detalye sa [Fees & Tuition FAQ](https://www.umak.edu.ph/admissions/admissions-faqs/fees/).\n- **Scholarships & Exemption:** Tingnan ang [Scholarships & Tuition Exemption](https://sites.google.com/umak.edu.ph/admission) o mag-email sa **CAS** (\`cas@umak.edu.ph\`).\n- **Makati Residency Verification:** I-download ang [RVF PDF](https://umak.edu.ph/assets/pdf/RVForm.pdf) at ipasa sa \`accounting_rvf@umak.edu.ph\`.\n- **Payment Portal:** [UMak Scan to Pay](http://umak.edu.ph/scantopay) (Mon–Fri, 8:00 AM–3:00 PM).`
        : `**UMak Tuition, Fees & Scholarships**\n- **Subsidies & Rates:** Review Makati resident subsidies and non-Makati rates on the [Fees & Tuition FAQ](https://www.umak.edu.ph/admissions/admissions-faqs/fees/).\n- **Scholarships & Exemption:** Explore grants at [Scholarships & Tuition Exemption](https://sites.google.com/umak.edu.ph/admission) or email **CAS** at \`cas@umak.edu.ph\`.\n- **Makati Residents:** Submit the [Residency Verification Form (RVF)](https://umak.edu.ph/assets/pdf/RVForm.pdf) to \`accounting_rvf@umak.edu.ph\`.\n- **Payments:** Pay via [UMak Scan to Pay](http://umak.edu.ph/scantopay) (Mon–Fri, 8:00 AM–3:00 PM).`,
      followUps: ['What are Scan to Pay hours?', 'Residency Verification Form (RVF)', 'Promissory Note'],
    }),
  },
  {
    id: 'campus-location',
    phrases: [
      'where is umak', 'umak address', 'campus location', 'directions to umak',
      'saan ang umak', 'paano pumunta sa umak', 'office hours', 'west rembo',
    ],
    keywords: ['address', 'location', 'directions', 'where', 'saan', 'pumunta', 'west', 'rembo', 'maps'],
    requiredAny: ['address', 'location', 'directions', 'saan', 'pumunta', 'rembo', 'maps'],
    respond: ({ isFil }) => ({
      text: isFil
        ? `**University of Makati — Pangunahing Kampus**\n- **Address:** ${CAMPUS_INFO.address}\n- **Office Hours:** ${CAMPUS_INFO.hours}\n- **Google Maps:** [Get Directions](${CAMPUS_INFO.mapsUrl})\n- **Visitor Guide:** [Visit UMak & Directory](${CAMPUS_INFO.directoryUrl})`
        : `**University of Makati — Main Campus**\n- **Address:** ${CAMPUS_INFO.address}\n- **Campus Office Hours:** ${CAMPUS_INFO.hours}\n- **Directions:** [Open in Google Maps](${CAMPUS_INFO.mapsUrl})\n- **Visitor Protocol:** [Visit UMak & Directory](${CAMPUS_INFO.directoryUrl})`,
      followUps: ['List all UMak colleges', 'All UMak office contacts'],
    }),
  },
  {
    id: 'all-colleges',
    phrases: [
      'list all colleges', 'what courses are in umak', 'umak programs', 'colleges and institutes',
      'ano ang mga courses sa umak', 'mga kolehiyo sa umak', 'degree programs',
    ],
    keywords: ['colleges', 'courses', 'programs', 'institutes', 'degrees'],
    requiredAny: ['colleges', 'courses', 'programs', 'institutes', 'degrees'],
    respond: ({ isFil }) => {
      const list = CAMPUS_UNITS.map((u) => `- **${u.acronym}** — ${u.name} (${u.building})`).join('\n');
      return {
        text: isFil
          ? `**Mga Kolehiyo at Instituto sa UMak:**\n${list}\n\nI-type lang ang pangalan o acronym ng kolehiyo (hal. **CCIS**, **COS**, **SOL**, **IoN**, **IoA**, **CBFS**, **HSU**) para makita ang mga kurso nito! Tingnan din ang [Program Offerings](${CAMPUS_INFO.programOfferingsUrl}).`
          : `**University of Makati Colleges & Institutes:**\n${list}\n\nAsk me about any specific college or acronym (e.g., **CCIS**, **COS**, **SOL**, **IoN**, **IoA**, **CBFS**, **HSU**) to see its programs and location, or browse [UMak Program Offerings](${CAMPUS_INFO.programOfferingsUrl}).`,
        followUps: ['Tell me about CCS', 'Tell me about Institute of Nursing (IoN)', 'Tell me about CBFS'],
      };
    },
  },
  {
    id: 'all-offices',
    phrases: [
      'all offices', 'office contacts', 'umak phone numbers', 'umak emails',
      'campus directory', 'hotlines', 'sino pwedeng kontakin', 'accounting number',
    ],
    keywords: ['offices', 'directory', 'contacts', 'contact', 'hotline', 'phone'],
    requiredAny: ['offices', 'directory', 'contacts', 'hotline'],
    respond: ({ isFil }) => {
      const lines = CAMPUS_OFFICES.map(formatOfficeLine).join('\n');
      return {
        text: isFil
          ? `**Direktoryo ng mga Opisina sa UMak:**\n${lines}`
          : `**University of Makati Offices Directory:**\n${lines}`,
        followUps: ['Accounting Office contact', 'ITC Support email', 'Registrar OLTRA'],
      };
    },
  },
  {
    id: 'news-advisories',
    phrases: [
      'latest news', 'announcements', 'advisories', 'what is new', 'updates',
      'mga balita', 'mga anunsyo', 'umak updates',
    ],
    keywords: ['news', 'announcements', 'announcement', 'advisories', 'advisory', 'balita', 'anunsyo'],
    requiredAny: ['news', 'announcements', 'announcement', 'advisories', 'advisory', 'balita', 'anunsyo'],
    respond: ({ isFil, brainContext }) => {
      const sourceItems =
        brainContext?.newsItems && brainContext.newsItems.length > 0
          ? brainContext.newsItems
          : INITIAL_NEWS_ITEMS;
      const top = sourceItems
        .slice(0, 5)
        .map((n) => `- **${n.title}** (${n.date}) — [${n.sourceLabel}](${n.url})`)
        .join('\n');
      return {
        text: isFil
          ? `**Pinakabagong UMak News & Advisories (Synced mula sa umak.edu.ph):**\n${top}\n\nBuksan ang live bulletin boards: [UMak Announcements](${NEWS_SOURCES.announcements}) · [Admissions Advisories](${NEWS_SOURCES.admissionsAdvisories})`
          : `**Latest UMak News & Advisories (Synced from umak.edu.ph):**\n${top}\n\nOpen live official channels: [UMak Announcements](${NEWS_SOURCES.announcements}) · [Admissions Advisories](${NEWS_SOURCES.admissionsAdvisories})`,
        followUps: ['How do I log in to OLEA?', 'What are Scan to Pay hours?', 'Show all downloadable UMak forms'],
      };
    },
  },
  {
    id: 'pwa-offline',
    phrases: [
      'how to install umak one', 'offline mode', 'does this work offline', 'install app',
      'add to home screen', 'pwa', 'gumagana ba ito offline', 'paano i-install',
    ],
    keywords: ['offline', 'install', 'pwa', 'homescreen'],
    requiredAny: ['offline', 'install', 'pwa'],
    respond: ({ isFil }) => ({
      text: isFil
        ? `**UMak One Offline Mode at Pag-install (PWA)**\n- **Gumagana Offline:** Ang iyong Digital ID + QR code, lahat ng naka-save na paborito, Services guides, Campus colleges/offices, cached News, at **Ask Heron** ay gumagana kahit walang internet!\n- **Android (Chrome):** I-tap ang **Install UMak One** sa Home o Profile (o menu ⋮ → *Install app*).\n- **iPhone / iPad (Safari):** I-tap ang **Share** → **Add to Home Screen** → **Add**.`
        : `**UMak One Offline Mode & Install Guide (PWA)**\n- **Works Offline:** Your Digital ID + QR code, pinned favorites, Services step-by-step guides, Campus directory, cached News, and **Ask Heron** all work even with no internet connection!\n- **Android (Chrome):** Tap **Install UMak One** on Home or Profile (or Chrome menu ⋮ → *Install app*).\n- **iPhone / iPad (Safari):** Tap **Share** → **Add to Home Screen** → **Add**.`,
      followUps: ['Student Virtual ID & Digital ID', 'How do I log in to OLEA?'],
    }),
  },
  {
    id: 'forms-all',
    phrases: [
      'downloadable forms', 'pdf forms', 'all forms', 'what forms are available',
      'mga form sa umak', 'forms list', 'show all downloadable umak forms', 'umak forms',
    ],
    keywords: ['forms', 'pdf', 'download', 'downloadable'],
    requiredAny: ['forms', 'pdf', 'downloadable'],
    respond: ({ isFil, brainContext }) => {
      const email = brainContext?.student?.signedInGoogleEmail;
      const clinicCount = UMAK_DOWNLOADABLE_FORMS.filter((f) => f.group === 'clinic').length;
      const regCount = UMAK_DOWNLOADABLE_FORMS.filter((f) => f.group === 'registrar').length;
      const clpCount = UMAK_DOWNLOADABLE_FORMS.filter((f) => f.group.startsWith('clp-')).length;
      const medDental = UMAK_DOWNLOADABLE_FORMS.find((f) => f.id === 'clinic-medical-dental-form')!;
      const incForm = UMAK_DOWNLOADABLE_FORMS.find((f) => f.id === 'registrar-inc-completion')!;
      const loaForm = UMAK_DOWNLOADABLE_FORMS.find((f) => f.id === 'registrar-loa-2025')!;
      const erarForm = UMAK_DOWNLOADABLE_FORMS.find((f) => f.id === 'registrar-erar')!;
      const rvfForm = UMAK_DOWNLOADABLE_FORMS.find((f) => f.id === 'accounting-rvf')!;
      const qf06Form = UMAK_DOWNLOADABLE_FORMS.find((f) => f.id === 'clp-qf-06')!;

      return {
        text: isFil
          ? `**Lahat ng ${UMAK_DOWNLOADABLE_FORMS.length} UMak Downloadable Forms (Direct Links):**\n- **Clinic (${clinicCount} forms):** [${medDental.title}](${resolveHeronFormUrl(medDental, email)}), Medical Referral Slips (Grade 11, 1st Year, Law, Nursing/Pharmacy/Rad Tech), & Medical Disclosure PDF.\n- **Registrar (${regCount} forms):** [${incForm.code} INC Completion](${resolveHeronFormUrl(incForm, email)}) · [${loaForm.title}](${resolveHeronFormUrl(loaForm, email)}) · [${erarForm.code} Form](${resolveHeronFormUrl(erarForm, email)})\n- **Accounting & Residency:** [${rvfForm.title}](${resolveHeronFormUrl(rvfForm, email)}) (\`accounting_rvf@umak.edu.ph\`) & Promissory Note.\n- **CLP / OJT (${clpCount} forms):** [${qf06Form.code} Endorsement](${resolveHeronFormUrl(qf06Form, email)}), MOA Templates, Pre/Post-Deployment & Flowcharts ([CLP Page](${UMAK_CLP_FORMS_URL})).\n- *Tip:* I-type lang ang form name o code (hal. \`CLP-QF-05\`, \`ERAR\`, \`Medical Referral Slip\`) o buksan ang **Services → Forms** tab!`
          : `**All ${UMAK_DOWNLOADABLE_FORMS.length} UMak Downloadable Forms (Direct Google Drive & PDF Links):**\n- **Clinic (${clinicCount} forms):** [${medDental.title}](${resolveHeronFormUrl(medDental, email)}), Medical Referral Slips (Grade 11, 1st Year, Law, Nursing/Pharmacy/Rad Tech), & Medical Disclosure PDF.\n- **Registrar (${regCount} forms):** [${incForm.code} INC Completion](${resolveHeronFormUrl(incForm, email)}) · [${loaForm.title}](${resolveHeronFormUrl(loaForm, email)}) · [${erarForm.code} Form](${resolveHeronFormUrl(erarForm, email)})\n- **Accounting & Residency:** [${rvfForm.title}](${resolveHeronFormUrl(rvfForm, email)}) (\`accounting_rvf@umak.edu.ph\`) & Promissory Note.\n- **CLP / OJT (${clpCount} forms):** [${qf06Form.code} Endorsement](${resolveHeronFormUrl(qf06Form, email)}), MOA Templates, Pre/Post-Deployment & Flowcharts ([CLP Forms](${UMAK_CLP_FORMS_URL})).\n- *Tip:* Ask me for any form code/name (e.g., \`CLP-QF-05\`, \`LOA 2025\`, \`ERAR\`, \`Medical Referral Slip\`) or open **Services → Forms**!`,
        followUps: ['Show all Clinic forms', 'Show all Registrar forms', 'Show all CLP / OJT forms'],
      };
    },
  },
  {
    id: 'shifting-course',
    phrases: [
      'how to shift course', 'shifting course', 'change program', 'shift to another college',
      'paano mag shift', 'paano mag-shift', 'lipat ng course', 'shifting requirements', 'change major',
    ],
    keywords: ['shift', 'shifting', 'lipat', 'change', 'course', 'program'],
    requiredAny: ['shift', 'shifting', 'lipat'],
    respond: ({ isFil }) => {
      const reg = UMAK_LINKS.find((l) => l.id === 'oltra')!;
      const olrog = UMAK_LINKS.find((l) => l.id === 'olrog')!;
      return {
        text: isFil
          ? `**Paano Mag-shift ng Kurso sa UMak:**\n- 1. I-check muna ang iyong mga grado at GWA sa ${formatLink(olrog)} — kailangang pasok sa retention/shifting grade ng lilipatang kolehiyo.\n- 2. Kumuha ng **Shifting Form / Endorsement** mula sa iyong kasalukuyang College Dean at sa Dean ng target na kolehiyo.\n- 3. I-submit ang aprubadong form at clearance sa **Office of the University Registrar** via ${formatLink(reg)} bago magsimula ang enrollment (OLEA).\n- *Note:* Ang ilang board programs (hal. Nursing, Accountancy, Pharmacy) ay may dagdag na interview o qualifying exam.`
          : `**How to Shift to Another Course / College at UMak:**\n- 1. Check your completed grades and GWA on ${formatLink(olrog)} to confirm you meet the target college's shifting criteria.\n- 2. Request a **Shifting Form** and secure approval/endorsement from both your current College Dean and the receiving College Dean.\n- 3. Submit the signed approval to the **University Registrar** (book via ${formatLink(reg)}) before the OLEA enrollment period.\n- *Note:* Board programs (such as Nursing, Accountancy, and Pharmacy) may require an interview or qualifying assessment.`,
        followUps: ['How do I check my grades (OLROG)?', 'List all UMak colleges', 'Registrar OLTRA'],
      };
    },
  },
  {
    id: 'add-drop-subjects',
    phrases: [
      'how to add or drop subjects', 'add drop', 'change subjects', 'change section',
      'overload units', 'dropping a subject', 'paano mag drop ng subject', 'paano mag add ng subject',
    ],
    keywords: ['add', 'drop', 'dropping', 'overload', 'underload', 'section', 'subjects', 'olcmat'],
    requiredAny: ['dropping', 'overload', 'underload', 'olcmat', 'drop'],
    respond: ({ isFil }) => {
      const olcmat = UMAK_LINKS.find((l) => l.id === 'olcmat')!;
      return {
        text: isFil
          ? `**Pag-Add, Pag-Drop, o Pagpalit ng Subjects (OLCMAT)**\n- **Portal:** ${formatLink(olcmat)}\n- 1. Mag-request ng pagbabago ng subject o section sa loob ng itinakdang **Adding/Dropping Period** (tingnan ang Academic Calendar).\n- 2. Mag-login gamit ang iyong student credentials at hintayin ang approval ng iyong College Department / Dean.\n- 3. Kung mag-o-overload o mag-a-adjust ng assessment, makipag-ugnayan sa **Accounting Office** (\`accounting@umak.edu.ph\`).`
          : `**Adding, Dropping, or Changing Subjects (OLCMAT)**\n- **Portal:** ${formatLink(olcmat)}\n- 1. File subject additions, drops, or section changes strictly within the official **Adding/Dropping Period** on the Academic Calendar.\n- 2. Sign in with your student credentials and await your College Department / Dean approval.\n- 3. For fee re-assessment after changing units, coordinate with **Accounting** (\`accounting@umak.edu.ph\`).`,
        followUps: ['Academic Calendar', 'How do I log in to OLEA?', 'Accounting Office'],
      };
    },
  },
  {
    id: 'cor-schedule',
    phrases: [
      'certificate of registration', 'where to get cor', 'download cor', 'my class schedule',
      'registration form', 'proof of enrollment', 'paano kumuha ng cor', 'saan makikita ang schedule',
    ],
    keywords: ['cor', 'rf', 'registration', 'schedule', 'enrolled'],
    requiredAny: ['cor', 'rf', 'registration'],
    respond: ({ isFil }) => {
      const olea = UMAK_LINKS.find((l) => l.id === 'olea')!;
      const hsuCor = UMAK_LINKS.find((l) => l.id === 'hsu-cor')!;
      return {
        text: isFil
          ? `**Certificate of Registration (COR) & Class Schedule:**\n- **College Students:** Mag-login sa ${formatLink(olea)} gamit ang iyong OLROG credentials. Kapag na-validate na ang assessment/bayad mo, maaari mong i-view at i-print ang opisyal na **COR** (kasama ang listahan ng subjects, schedule, at room assignments).\n- **Senior High School (HSU):** Buksan ang ${formatLink(hsuCor)}.\n- *Tip:* Kung kailangan ng certified true copy ng COR, mag-book sa Registrar via [OLTRA](https://umak.edu.ph/appointment).`
          : `**Certificate of Registration (COR) & Class Schedule:**\n- **College Students:** Sign in to ${formatLink(olea)} using your OLROG credentials. Once your assessment and payment/exemption are validated, download or print your official **COR** showing your subjects, schedules, and rooms.\n- **Senior High School (HSU):** Use the ${formatLink(hsuCor)}.\n- *Tip:* Need a certified copy? Request it from the Registrar via [OLTRA](https://umak.edu.ph/appointment).`,
        followUps: ['How do I log in to OLEA?', 'What are Scan to Pay hours?', 'Registrar OLTRA'],
      };
    },
  },
  {
    id: 'good-moral-clearance',
    phrases: [
      'good moral certificate', 'how to get good moral', 'gmc', 'honorable dismissal',
      'transfer credentials', 'student clearance', 'paano kumuha ng good moral',
    ],
    keywords: ['good-moral', 'moral', 'gmc', 'dismissal', 'clearance', 'csfd'],
    requiredAny: ['good-moral', 'moral', 'gmc', 'dismissal', 'clearance'],
    respond: ({ isFil }) => {
      const oltra = UMAK_LINKS.find((l) => l.id === 'oltra')!;
      return {
        text: isFil
          ? `**Good Moral Certificate (GMC), Clearance & Honorable Dismissal:**\n- **Good Moral Certificate:** Nirerequest ito sa **Center for Student Formation and Discipline (CSFD)** / Office of Student Affairs. Magdala ng Student ID/COR at walang pending na disciplinary record.\n- **Honorable Dismissal / Transfer Credentials / TOR:** Mag-book ng appointment sa **University Registrar** gamit ang ${formatLink(oltra)}.\n- **Contact / Inquiries:** \`registrar@umak.edu.ph\` o \`info@umak.edu.ph\` ([Visit UMak](${CAMPUS_INFO.directoryUrl})).`
          : `**Good Moral Certificate (GMC), Clearance & Honorable Dismissal:**\n- **Good Moral Certificate:** Requested through the **Center for Student Formation and Discipline (CSFD)** / Student Affairs. Bring your Student ID or latest COR and ensure no pending clearance holds.\n- **Honorable Dismissal / Transfer Credentials / TOR:** Book an appointment with the **University Registrar** via ${formatLink(oltra)}.\n- **Contact:** \`registrar@umak.edu.ph\` or \`info@umak.edu.ph\` ([Visit UMak](${CAMPUS_INFO.directoryUrl})).`,
        followUps: ['How do I request a TOR?', 'All UMak offices', 'Student Handbook'],
      };
    },
  },
  {
    id: 'grades-gwa-honors',
    phrases: [
      'how to compute gwa', 'compute gwa', 'deans list', 'latin honors', 'cum laude',
      'cum laude requirements', 'grading system', 'incomplete grade', 'inc grade',
      'passing grade', 'graduation requirements', 'paano ang grading system',
      'paano maging deans lister', 'paano ma-clear ang inc',
    ],
    keywords: ['gwa', 'deans-list', 'honors', 'cum', 'laude', 'cumlaude', 'magna', 'summa', 'inc', 'incomplete', 'graduation', 'diploma', 'passing', 'compute'],
    requiredAny: ['gwa', 'deans-list', 'laude', 'cumlaude', 'magna', 'summa', 'inc', 'incomplete', 'graduation'],
    respond: ({ isFil, brainContext }) => {
      const handbook = UMAK_LINKS.find((l) => l.id === 'handbook-portal')!;
      const olrog = UMAK_LINKS.find((l) => l.id === 'olrog')!;
      const incForm = UMAK_DOWNLOADABLE_FORMS.find((f) => f.id === 'registrar-inc-completion');
      const incUrl = incForm
        ? resolveHeronFormUrl(incForm, brainContext?.student?.signedInGoogleEmail)
        : UMAK_STUDENT_FORMS_URL;
      return {
        text: isFil
          ? `**Grading System, GWA, INC, Dean's List & Latin Honors:**\n- **Tingnan ang mga Grado:** Buksan ang ${formatLink(olrog)} para makita ang official grades mo bawat semestre.\n- **Instant GWA Calculator:** I-type lang sa akin ang grades mo (hal. \`Compute my GWA: 1.25 (3), 1.5 (3), 1.75 (3)\`) at kukuwentahin ko agad!\n- **Incomplete (INC):** I-download ang [INC Grade Completion Form (UMak-UR-QF-16)](${incUrl}), papirmahan sa professor at College Dean, at ipasa sa Registrar sa loob ng completion period.\n- **Dean's List, Latin Honors (Cum Laude / Magna / Summa) & Graduation:** Basahin ang opisyal na academic standards sa ${formatLink(handbook)}.`
          : `**Grading System, GWA, INC, Dean's List & Latin Honors:**\n- **View Grades:** Open ${formatLink(olrog)} for your official semester grades.\n- **Instant GWA Calculator:** Send me your grades directly (e.g., \`Compute my GWA: 1.25 (3), 1.5 (3), 1.75 (3)\`) and I'll calculate your exact weighted GWA & honors standing!\n- **Incomplete (INC) Grades:** Download the [INC Grade Completion Form (UMak-UR-QF-16)](${incUrl}), coordinate with your instructor and Dean, and file with the Registrar within the completion window.\n- **Dean's List & Latin Honors:** Review exact residency and grade thresholds in the ${formatLink(handbook)}.`,
        followUps: ['Compute my GWA: 1.25 (3), 1.5 (3), 1.75 (3)', 'INC Grade Completion Form (UMak-UR-QF-16)', 'Student Handbook'],
      };
    },
  },
  {
    id: 'loa-returnee',
    phrases: [
      'leave of absence', 'how to file loa', 'returning student', 'returnee', 're-admission',
      'stop schooling temporarily', 'awol student', 'paano mag file ng loa', 'paano bumalik sa umak',
    ],
    keywords: ['loa', 'leave', 'returnee', 'returning', 'awol', 'readmission'],
    requiredAny: ['loa', 'returnee', 'returning', 'awol', 'readmission'],
    respond: ({ isFil, brainContext }) => {
      const oltra = UMAK_LINKS.find((l) => l.id === 'oltra')!;
      const loaForm = UMAK_DOWNLOADABLE_FORMS.find((f) => f.id === 'registrar-loa-2025');
      const loaUrl = loaForm
        ? resolveHeronFormUrl(loaForm, brainContext?.student?.signedInGoogleEmail)
        : UMAK_STUDENT_FORMS_URL;
      return {
        text: isFil
          ? `**Leave of Absence (LOA) at Returning Students (Returnee):**\n- **Download LOA Form:** [Leave of Absence (LOA) Form (2025)](${loaUrl})\n- **Filing ng LOA:** Kung pansamantalang hihinto ng 1–2 semestre, sagutan ang LOA form + formal letter na pirmado ng iyong magulang/guardian at College Dean at ipasa sa **Registrar** bago mag-deadline para hindi ma-tag bilang AWOL.\n- **Returning Student / Re-admission:** Mag-book ng appointment sa Registrar via ${formatLink(oltra)} at makipag-ugnayan sa iyong College Dean para sa curriculum evaluation at clearance bago mag-enroll sa OLEA.`
          : `**Leave of Absence (LOA) & Returning Students:**\n- **Direct Form:** [Download Leave of Absence (LOA) Form (2025)](${loaUrl})\n- **Filing an LOA:** Accomplish the LOA 2025 Form with a formal letter endorsed by your College Dean and submit to the **University Registrar** before the term deadline.\n- **Returning / Re-admission:** Book an appointment via ${formatLink(oltra)} and visit your College Dean for curriculum evaluation and clearance prior to OLEA enrollment.`,
        followUps: ['Draft an LOA request letter', 'Registrar OLTRA', 'How do I log in to OLEA?'],
      };
    },
  },
  {
    id: 'uniform-id-policy',
    phrases: [
      'school uniform', 'dress code', 'lost student id', 'lost my student id', 'lost my id',
      'replacement id', 'no id no entry', 'hair color policy', 'civilian attire',
      'nawala ang id ko', 'ano ang uniform',
    ],
    keywords: ['uniform', 'dresscode', 'lost-id', 'lost', 'replacement', 'nawala', 'civilian', 'gate', 'entry'],
    requiredAny: ['uniform', 'dresscode', 'lost-id', 'civilian'],
    respond: ({ isFil }) => {
      const handbook = UMAK_LINKS.find((l) => l.id === 'handbook-portal')!;
      const vid = UMAK_LINKS.find((l) => l.id === 'virtual-id')!;
      return {
        text: isFil
          ? `**Uniform, Dress Code at Lost Student ID Policy:**\n- **No ID, No Entry:** Palaging isuot ang iyong opisyal na UMak Student ID sa campus. Habang inaayos o pansamantala, maaari mong ipakita ang **COR** o ang official [Student Virtual ID](${vid.url}) sa gate kung pinahihintulutan ng guard/CSFD.\n- **Nawala ang ID?** Kumuha ng Affidavit of Loss / Student Affairs clearance at mag-apply ng replacement ID sa Registrar / ID section.\n- **Uniform & Dress Code:** Sundin ang prescribed college uniform at proper attire rules sa ${formatLink(handbook)}.`
          : `**Uniform, Dress Code & Lost Student ID Policy:**\n- **Campus Entry:** Always wear your official UMak Student ID on campus. If newly enrolled or awaiting replacement, bring your printed **COR** and check your official [Student Virtual ID](${vid.url}).\n- **Lost ID Replacement:** Secure a clearance / Affidavit of Loss as required by Student Affairs (CSFD) and request ID replacement through the Registrar/ID section.\n- **Dress Code & Uniform:** Review prescribed college uniforms and wash-day attire guidelines in the ${formatLink(handbook)}.`,
        followUps: ['Student Virtual ID & Digital ID', 'Student Handbook', 'All UMak offices'],
      };
    },
  },
  {
    id: 'commute-directions',
    phrases: [
      'how to commute to umak', 'how to go to umak', 'paano pumunta sa umak',
      'paano pumunta sa umak galing', 'jeep to umak', 'from guadalupe to umak',
      'from bgc to umak', 'from pateros to umak', 'mrt to umak', 'sasakyan papuntang umak',
    ],
    keywords: ['commute', 'jeep', 'jeepney', 'bus', 'mrt', 'guadalupe', 'bgc', 'pateros', 'sakay', 'galing', 'pumunta', 'directions'],
    requiredAny: ['commute', 'jeep', 'jeepney', 'mrt', 'guadalupe', 'bgc', 'pateros', 'sakay'],
    respond: ({ isFil }) => ({
      text: isFil
        ? `**Paano Pumunta sa University of Makati (Commute Guide):**\n- **Address:** ${CAMPUS_INFO.address}\n- **Galing MRT Guadalupe:** Bumaba sa **Guadalupe Station**, lumabas sa southbound/Guadalupe Commercial Complex, at sumakay ng jeep na biyaheng **Pateros / Buting / C5-Housing / FTI via J.P. Rizal** — sabihin sa driver na ibaba ka sa **UMak** (sa kanan ito sa West Rembo, malapit sa Makati Park & Garden).\n- **Galing Pateros / Pasig / Buting:** Sumakay ng jeep papuntang **Guadalupe** at bumaba mismo sa harap ng UMak gate.\n- **Galing BGC / Market! Market!:** Maglakad o sumakay ng jeep/tricycle palabas ng C5 / Kalayaan / J.P. Rizal patungong West Rembo.\n- **Google Maps:** [Open Live Directions](${CAMPUS_INFO.mapsUrl})`
        : `**How to Commute to University of Makati:**\n- **Address:** ${CAMPUS_INFO.address}\n- **From MRT-3 Guadalupe:** Exit toward Guadalupe Commercial Complex and ride a jeepney bound for **Pateros / Buting / FTI via J.P. Rizal Ext.** — alight directly at the **UMak Main Gate** in West Rembo.\n- **From Pateros / Pasig / Buting:** Ride a jeepney bound for **Guadalupe** along J.P. Rizal Ext. and get off right in front of UMak.\n- **From BGC / Market! Market!:** Head out via C5 / Kalayaan / 32nd St. toward West Rembo / J.P. Rizal Ext.\n- **Google Maps:** [Get Live Directions](${CAMPUS_INFO.mapsUrl})`,
      followUps: ['UMak campus address', 'All UMak offices', 'List all UMak colleges'],
    }),
  },
  {
    id: 'wifi-library',
    phrases: [
      'campus wifi', 'umak wifi', 'how to connect to wifi', 'university library',
      'library hours', 'e-library', 'study hub', 'computer lab', 'may wifi ba sa umak',
    ],
    keywords: ['wifi', 'internet', 'library', 'elibrary', 'study', 'lab'],
    requiredAny: ['wifi', 'library', 'elibrary'],
    respond: ({ isFil }) => {
      const tbl = UMAK_LINKS.find((l) => l.id === 'tbl-hub')!;
      return {
        text: isFil
          ? `**UMak Wi-Fi, University Library & e-Library:**\n- **Digital e-Library & Courses:** Buksan ang ${formatLink(tbl)} gamit ang iyong \`@umak.edu.ph\` Google account para sa online journals, e-books, at course modules.\n- **Campus Wi-Fi & Account Support:** Gamitin ang iyong official UMak student credentials. Kung hindi makakonekta, mag-email sa **ITC** (\`itc_support@umak.edu.ph\`).\n- **Physical Library:** Bukas tuwing regular campus hours (Mon–Fri, 8:00 AM–5:00 PM) — dalhin ang iyong Student ID o COR.`
          : `**UMak Campus Wi-Fi, Library & e-Library:**\n- **Online e-Library & LMS:** Access e-books, journals, and modules anytime via ${formatLink(tbl)} using your \`@umak.edu.ph\` Google account.\n- **Campus Wi-Fi Support:** Sign in with your official UMak credentials; if your account cannot connect, contact **ITC Support** at \`itc_support@umak.edu.ph\`.\n- **University Library:** Open during regular campus hours (Mon–Fri, 8:00 AM–5:00 PM) — bring your Student ID or COR.`,
        followUps: ['How do I access TBL Hub?', 'Forgot UMak email password (ITC)', 'UMak campus address'],
      };
    },
  },
  {
    id: 'clinic-guidance',
    phrases: [
      'campus clinic', 'medical clinic', 'dental clinic', 'guidance office',
      'guidance counseling', 'mental health', 'need someone to talk to', 'school doctor',
      'saan ang clinic', 'guidance counselor',
    ],
    keywords: ['clinic', 'dental', 'doctor', 'guidance', 'counseling', 'mental'],
    requiredAny: ['clinic', 'dental', 'guidance', 'counseling', 'mental'],
    respond: ({ isFil }) => {
      const medForm = UMAK_LINKS.find((l) => l.id === 'form-medical')!;
      return {
        text: isFil
          ? `**UMak Medical/Dental Clinic & Guidance Services:**\n- **Medical & Dental Services:** Nagbibigay ng first-aid, consultation, at student health clearance sa loob ng campus (Mon–Fri, 8:00 AM–5:00 PM). Para sa Medical Disclosure Form, i-download ang ${formatLink(medForm)} at i-email sa \`medical.requirements@umak.edu.ph\`.\n- **Center for Guidance Services:** Bukas para sa confidential academic, career, at mental wellness counseling ng mga Herons.\n- **Directory:** [Visit UMak & Campus Offices](${CAMPUS_INFO.directoryUrl})`
          : `**UMak Medical/Dental Clinic & Center for Guidance Services:**\n- **Medical & Dental Clinic:** Offers on-campus first aid, medical consultations, and health clearances (Mon–Fri, 8:00 AM–5:00 PM). For medical admission requirements, submit ${formatLink(medForm)} to \`medical.requirements@umak.edu.ph\`.\n- **Center for Guidance Services:** Provides confidential academic, career, and mental health counseling for UMak students.\n- **Directory:** [Visit UMak & Campus Offices](${CAMPUS_INFO.directoryUrl})`,
        followUps: ['Where do I send the Medical Form?', 'All UMak offices'],
      };
    },
  },
  {
    id: 'nstp-ojt',
    phrases: [
      'nstp', 'rotc', 'cwts', 'lts', 'ojt', 'internship', 'practicum',
      'how to enroll nstp', 'ojt requirements', 'paano ang nstp', 'paano ang ojt',
    ],
    keywords: ['nstp', 'cwts', 'rotc', 'lts', 'ojt', 'internship', 'practicum'],
    requiredAny: ['nstp', 'cwts', 'rotc', 'lts', 'ojt', 'internship', 'practicum'],
    respond: ({ isFil, brainContext }) => {
      const handbook = UMAK_LINKS.find((l) => l.id === 'handbook-portal')!;
      const email = brainContext?.student?.signedInGoogleEmail;
      const qf06 = UMAK_DOWNLOADABLE_FORMS.find((f) => f.id === 'clp-qf-06');
      const qf05 = UMAK_DOWNLOADABLE_FORMS.find((f) => f.id === 'clp-qf-05');
      return {
        text: isFil
          ? `**NSTP (CWTS / ROTC / LTS) at OJT / Practicum (CLP):**\n- **NSTP:** Required sa 1st Year students (NSTP 1 at NSTP 2). Piliin ang CWTS, ROTC, o LTS sa [OLEA](https://umak.edu.ph/olea).\n- **OJT / Internship Forms (CLP):** [${qf06?.code ?? 'CLP-QF-06'} Endorsement & Approval](${qf06 ? resolveHeronFormUrl(qf06, email) : UMAK_CLP_FORMS_URL}) · [${qf05?.code ?? 'CLP-QF-05'} MOA Template](${qf05 ? resolveHeronFormUrl(qf05, email) : UMAK_CLP_FORMS_URL})\n- **CLP Office:** ${CLP_OFFICE_INFO.address} · \`${CLP_OFFICE_INFO.email}\` · Tel: \`${CLP_OFFICE_INFO.telephone}\`\n- **Policies:** Basahin ang detalye sa ${formatLink(handbook)}.`
          : `**NSTP (CWTS / ROTC / LTS) & OJT / Internship (CLP):**\n- **NSTP:** Mandatory 2-semester program (NSTP 1 & 2) for freshmen. Choose CWTS, ROTC, or LTS during [OLEA](https://umak.edu.ph/olea) enlistment.\n- **Key OJT / CLP Forms:** [${qf06?.code ?? 'CLP-QF-06'} Endorsement & Approval](${qf06 ? resolveHeronFormUrl(qf06, email) : UMAK_CLP_FORMS_URL}) · [${qf05?.code ?? 'CLP-QF-05'} MOA Template](${qf05 ? resolveHeronFormUrl(qf05, email) : UMAK_CLP_FORMS_URL})\n- **CLP Office:** ${CLP_OFFICE_INFO.address} · \`${CLP_OFFICE_INFO.email}\` · Tel: \`${CLP_OFFICE_INFO.telephone}\`\n- **Policies:** Check full credit rules in the ${formatLink(handbook)}.`,
        followUps: ['Show all CLP / OJT forms', 'OJT Pre-Deployment Checklist', 'Draft an OJT email to CLP'],
      };
    },
  },
  {
    id: 'student-orgs-varsity',
    phrases: [
      'student organizations', 'how to join orgs', 'student council', 'usg',
      'umak herons varsity', 'athletics', 'sports tryouts', 'clubs in umak',
      'paano sumali sa org', 'varsity scholarship',
    ],
    keywords: ['orgs', 'usg', 'council', 'clubs', 'varsity', 'sports', 'tryouts', 'athletics'],
    requiredAny: ['orgs', 'usg', 'clubs', 'varsity', 'tryouts', 'athletics'],
    respond: ({ isFil }) => {
      const scholarships = UMAK_LINKS.find((l) => l.id === 'scholarships')!;
      return {
        text: isFil
          ? `**Student Organizations, USG & UMak Herons Varsity:**\n- **University Student Government (USG) & Accredited Orgs:** Bukas ang recruitment tuwing simula ng academic year (Org Fair) — i-follow ang iyong college council at accredited interest/academic orgs.\n- **UMak Herons Varsity & Athletics:** Coordinate with the **College of Human Kinetics (CHK)** at Athletics Office para sa sports tryouts at athletic scholarship grants.\n- **Scholarships & Grants:** Tingnan ang ${formatLink(scholarships)} at [UMak Announcements](${NEWS_SOURCES.announcements}).`
          : `**Student Organizations, USG & UMak Herons Varsity:**\n- **USG & Accredited Organizations:** Watch for the annual Student Org Fair and college council recruitment drives at the start of the semester.\n- **UMak Herons Varsity & Sports:** Coordinate with the **College of Human Kinetics (CHK)** and Athletics Office for varsity tryouts and athletic grants.\n- **Scholarship Info:** Explore ${formatLink(scholarships)} and [UMak Announcements](${NEWS_SOURCES.announcements}).`,
        followUps: ['Scholarships & Grants', 'Latest UMak announcements', 'List all UMak colleges'],
      };
    },
  },
  {
    id: 'class-suspension',
    phrases: [
      'walang pasok', 'is there class today', 'class suspension', 'suspended ba',
      'typhoon advisory', 'bagyo walang pasok', 'weather update', 'may pasok ba',
    ],
    keywords: ['suspension', 'suspended', 'typhoon', 'bagyo', 'weather', 'pasok'],
    requiredAny: ['suspension', 'suspended', 'typhoon', 'bagyo', 'weather'],
    respond: ({ isFil, brainContext }) => {
      const wx = brainContext?.weather;
      const peakRain = wx
        ? wx.hourly.slice(0, 6).reduce((max, h) => Math.max(max, h.precipitationProbPct), 0)
        : 0;
      const liveSummary = wx
        ? isFil
          ? `\n- **Live UMak Weather (West Rembo):** ${wx.current.temperatureC.toFixed(1)}°C (${wx.current.conditionLabelFil}), Heat Index **${wx.current.heatIndexC.toFixed(1)}°C (${wx.advisory.heatLabelFil})**, ${peakRain}% tsansa ng ulan sa susunod na 6 oras.\n- **Advisory:** ${wx.advisory.titleFil} — ${wx.advisory.tipFil}`
          : `\n- **Live UMak Weather (West Rembo):** ${wx.current.temperatureC.toFixed(1)}°C (${wx.current.conditionLabel}), Heat Index **${wx.current.heatIndexC.toFixed(1)}°C (${wx.advisory.heatLabel})**, ${peakRain}% rain chance in the next 6 hours.\n- **Advisory:** ${wx.advisory.title} — ${wx.advisory.tip}`
        : '';
      return {
        text: isFil
          ? `**Class Suspension & Live Weather Advisories:**${liveSummary}\n- Palaging i-verify ang opisyal na anunsyo ng **University of Makati**, **Makati/Taguig LGU**, at **PAGASA** bago mag-assume na walang pasok.\n- **Opisyal na Bulletin:** [UMak Announcements](${NEWS_SOURCES.announcements}) · [PAGASA](https://www.pagasa.dost.gov.ph/)\n- **Tip:** Tingnan ang **News → Weather** tab sa UMak One para sa live forecast at mga abiso.`
          : `**Class Suspension & Live Weather Advisories:**${liveSummary}\n- Always verify official announcements from the **University of Makati**, **Makati/Taguig LGU**, and **PAGASA** regarding face-to-face suspensions or shift to asynchronous TBL Hub classes.\n- **Official Bulletin:** [UMak Announcements](${NEWS_SOURCES.announcements}) · [PAGASA](https://www.pagasa.dost.gov.ph/)\n- **LMS Backup:** Check your courses on [TBL Hub](https://tbl.umak.edu.ph/) and open the **News → Weather** tab for live updates.`,
        followUps: ['Latest UMak announcements', 'How do I access TBL Hub?', 'Academic Calendar'],
      };
    },
  },
  {
    id: 'virtual-id-studio',
    phrases: [
      'how to scan my school id', 'upload school id', 'capture school id', 'replace my qr',
      'auto crop id', 'virtual school id studio', 'paano i-scan ang school id',
      'paano mag upload ng id', 'safe ba ang school id ko', 'portrait id scan',
    ],
    keywords: ['virtual-id-studio', 'capture', 'upload', 'crop', 'scanner', 'portrait', 'qr', 'replace'],
    requiredAny: ['virtual-id-studio', 'capture', 'upload', 'crop', 'scanner', 'portrait'],
    respond: ({ isFil }) => ({
      text: isFil
        ? `**Virtual School ID Studio (Auto-Crop, Portrait Digital ID & QR Replace):**\n- **Paano gamitin:** I-tap ang **Scan / Upload School ID** sa ilalim ng iyong Digital ID card sa **Home** o **Profile**.\n- **Smart Portrait Auto-Crop:** Kahit hindi naka-center o nakatagilid ang kuha mo sa iyong UMak ID, awtomatikong hinahanap, kina-crop sa portrait, at ginagawang malinaw na digital card ng UMak One ang iyong ID (parehong gumagana sa **Capture** at **Upload**!).\n- **Real QR Replacement:** Awtomatikong binabasa ang QR code mula sa harap o likod ng ID mo para palitan ang default account QR.\n- **100% Private & Safe:** Lahat ng scan, crop, at QR data ay **nananatili lamang sa iyong device** at hindi kailanman ina-upload sa anumang server o cloud database.`
        : `**Virtual School ID Studio (Portrait Auto-Crop, Digital Finish & QR Replace):**\n- **How to use:** Tap **Scan / Upload School ID** right below your Digital ID card on **Home** or **Profile**.\n- **Automatic Off-Center Portrait Crop:** Even if your ID photo isn't centered, UMak One automatically detects the card edges, crops it into upright portrait CR80 ratio, and enhances it into a crisp digital card (works for both **Capture Portrait ID** and **Upload ID Photo**).\n- **Real School ID QR Replacement:** Any QR code on the front or back of your ID is extracted offline to replace your default account QR.\n- **100% Private & On-Device:** Your School ID image and QR never leave your phone or get uploaded to any cloud server, and you can delete them anytime in 1 tap.`,
      followUps: ['Is my data safe in UMak One?', 'Lost Student ID policy', 'Offline mode & PWA install'],
    }),
  },
  {
    id: 'makatizen-non-makati',
    phrases: [
      'non makati student', 'can non makati apply to umak', 'makatizen card', 'blu card',
      'yellow card', 'makati resident discount', 'pwede ba non makati sa umak',
      'taga taguig ba pwede sa umak', 'difference of makati and non makati tuition',
    ],
    keywords: ['makatizen', 'non-makati', 'blucard', 'yellowcard', 'resident', 'residency', 'taguig', 'rvf'],
    requiredAny: ['makatizen', 'non-makati', 'blucard', 'yellowcard'],
    respond: ({ isFil }) => ({
      text: isFil
        ? `**Makati Residents vs. Non-Makati Students sa UMak:**\n- **Pwedeng-pwede mag-apply kahit Non-Makati!** Tumatanggap ang University of Makati ng parehong Makati residents at non-Makati applicants (tulad ng Taguig, Pateros, Pasig, atbp.) basta makapasa sa admission screening.\n- **Makati Subsidized Rate:** Ang mga kwalipikadong residente/botante ng Makati (may Makatizen/Yellow/Blu Card o voter verification) ay kailangang mag-submit ng [Residency Verification Form (RVF)](https://umak.edu.ph/assets/pdf/RVForm.pdf) sa \`accounting_rvf@umak.edu.ph\`.\n- **Non-Makati Rates & Scholarships:** Tingnan ang kumpletong rate breakdown sa [Fees & Tuition FAQ](https://www.umak.edu.ph/admissions/admissions-faqs/fees/) at [Scholarships](https://sites.google.com/umak.edu.ph/admission).`
        : `**Makati Residents vs. Non-Makati Students at UMak:**\n- **Both Makati & Non-Makati applicants are welcome!** Non-Makati students (including Taguig, Pateros, Pasig, and nearby cities) may apply through [OLCA Admissions](https://www.umak.edu.ph/?p=531).\n- **Makati Resident Subsidies:** Qualified Makati residents/voters should submit the [Residency Verification Form (RVF)](https://umak.edu.ph/assets/pdf/RVForm.pdf) with supporting IDs to \`accounting_rvf@umak.edu.ph\`.\n- **Non-Makati Fees & Grants:** Review official tuition brackets at the [Fees & Tuition FAQ](https://www.umak.edu.ph/admissions/admissions-faqs/fees/) and check scholarship options via **CAS** (\`cas@umak.edu.ph\`).`,
      followUps: ['Residency Verification Form (RVF)', 'Scholarships (CHED / DOST / Makati)', 'How to apply to UMak (OLCA)'],
    }),
  },
  {
    id: 'campus-buildings',
    phrases: [
      'where is hpsb', 'hpsb building', 'admin building', 'academic building',
      'umak oval', 'umak grand theater', 'umak gym', 'saan ang hpsb',
      'campus buildings', 'umak map buildings', 'where is registrar building',
    ],
    keywords: ['buildings', 'hpsb', 'admin-building', 'oval', 'theater', 'gym', 'auditorium'],
    requiredAny: ['buildings', 'hpsb', 'admin-building', 'oval', 'theater', 'gym'],
    respond: ({ isFil }) => ({
      text: isFil
        ? `**Mga Pangunahing Gusali at Floor Guide sa UMak Campus (West Rembo):**\n- **Administration Building (ADMIN):** Basement — UMak Food Hub, Chaplain, UFMO, GSO; Ground Floor — Accounting, Cash Office, Medical & Dental Clinic, Auditorium; Mezzanine — **Registrar (OUR)**; 2F — Library Learning Commons & ITC/TBL Hub; 3F+ — Office of the President, OVPAA, at Grand Theater.\n- **Health & Physical Science Building (HPSB):** 5F — **School of Law (SOL) & Moot Court**; 6F–10F — Lecture rooms, Computer Labs, Simulated Hospital, Pharmacy & Central Science Labs; 11F — Fitness Gym, Dance Studio & Café; 12F — Indoor Basketball & Volleyball Courts.\n- **Academic Buildings (B1–B3) & Bridgeway:** B1 — UFMO, 240th NROTC, ITEST Labs, Heron's Hostel (4F); B2 — **CAS (Rm 106–108)**, Psych & Comp Labs (1F), Guidance & Accounting Lab (2F); B3 — **UMak Coop (Rm 108)**, **Tagak Café (Rm 111)**, Kitchen Labs, CBFS Sim Room & CTHM Offices (2F), Lecture Rooms (2F–4F).\n- **University Stadium & Track Oval (OVAL):** Football pitch, rubberized running track, at 3,800-seat grandstand.\n- **Official Campus Map:** Buksan ang [Official UMak Campus Map](${CAMPUS_INFO.campusMapUrl}) o ang **Campus** tab sa UMak One.`
        : `**University of Makati Campus Map & Floor Guide:**\n- **Administration Building (ADMIN):** Basement — UMak Food Hub, Chaplain, UFMO, GSO; Ground Floor — Accounting & Cash Office, Medical & Dental Clinic, Auditorium; Mezzanine — **University Registrar (OUR)**; 2F — Library Learning Commons & ITC/TBL Hub; 3F+ — Office of the President, OVPAA & Grand Theater.\n- **Health & Physical Science Building (HPSB):** 5F — **School of Law (SOL) & Moot Court**; 6F–10F — Lecture halls, Computer Labs, Simulated Hospital, Pharmacy & Central Science Labs; 11F — Fitness Gym, Dance Studio & 11F Café; 12F — Indoor Basketball & Volleyball Courts.\n- **Academic Buildings (B1–B3) & Bridgeway:** B1 — UFMO, 240th NROTC, ITEST Labs, Heron's Hostel (4F); B2 — **CAS (Rm 106–108)**, Computer & Psych Labs (1F), Guidance Office & Accounting Lab (2F); B3 — **UMak Coop (Rm 108)**, **Tagak Café (Rm 111)**, Kitchen Labs, CBFS Sim Room & CTHM Offices (2F), Lecture Rooms (2F–4F).\n- **University Stadium & Track Oval (OVAL):** Football field, running track, and 3,800-seat grandstand.\n- **Official Campus Map:** Open the [Official UMak Campus Map](${CAMPUS_INFO.campusMapUrl}) or visit the **Campus** tab.`,
      followUps: ['How to commute to UMak?', 'Campus parking & canteen', 'List all UMak colleges'],
    }),
  },
  {
    id: 'grading-scale-retention',
    phrases: [
      'umak grading system', 'passing grade in umak', 'what is 3.00', 'what is 5.00',
      'academic probation', 'failing grade', 'singko', 'tres', 'ano ang passing grade',
      'ano yung grading scale', 'dropped vs withdrawn',
    ],
    keywords: ['grading-scale', 'singko', 'tres', 'uno', 'probation', 'passing', 'failed', 'retention'],
    requiredAny: ['grading-scale', 'singko', 'tres', 'uno', 'probation'],
    respond: ({ isFil }) => {
      const handbook = UMAK_LINKS.find((l) => l.id === 'handbook-portal')!;
      const olrog = UMAK_LINKS.find((l) => l.id === 'olrog')!;
      return {
        text: isFil
          ? `**UMak Grading System (1.00–5.00 Scale) & Retention Policy:**\n- **1.00 – 1.75:** Excellent / Very Good (mataas na marka para sa Dean's List / Latin Honors)\n- **2.00 – 2.75:** Good / Satisfactory\n- **3.00 (Tres):** Minimum Passing Grade\n- **5.00 (Singko):** Failed (kailangang i-retake ang subject)\n- **INC:** Incomplete (kailangang makumpleto sa itinakdang completion period)\n- **DRP / W:** Dropped / Officially Withdrawn\n- **Official Grades & Rules:** I-check ang grades sa ${formatLink(olrog)} at basahin ang exact college retention/probation rules sa ${formatLink(handbook)}.`
          : `**UMak Numerical Grading Scale (1.00–5.00) & Academic Standing:**\n- **1.00 – 1.75:** Excellent / Superior (strong standing for Dean's List & Latin Honors)\n- **2.00 – 2.75:** Good / Satisfactory\n- **3.00:** Minimum Passing Grade\n- **5.00:** Failed (course must be retaken)\n- **INC:** Incomplete (must be cleared with the instructor within the official completion window)\n- **DRP / W:** Dropped / Officially Withdrawn\n- **Verify:** Check your official grades on ${formatLink(olrog)} and confirm college-specific retention grades in the ${formatLink(handbook)}.`,
        followUps: ['How to compute GWA & Latin Honors', 'How do I check my grades (OLROG)?', 'Student Handbook'],
      };
    },
  },
  {
    id: 'midterm-final-exams',
    phrases: [
      'midterm exam', 'final exam', 'departmental exam', 'missed exam', 'special exam',
      'when are midterms', 'exam permit requirements', 'paano pag na-miss ang exam',
      'special exam requirements',
    ],
    keywords: ['exams', 'midterm', 'finals', 'de', 'departmental', 'special'],
    requiredAny: ['exams', 'midterm', 'finals', 'departmental'],
    respond: ({ isFil }) => {
      const olfp = UMAK_LINKS.find((l) => l.id === 'olfp')!;
      const de = UMAK_LINKS.find((l) => l.id === 'de')!;
      const cal = UMAK_LINKS.find((l) => l.id === 'academic-calendar')!;
      return {
        text: isFil
          ? `**Midterm, Final & Departmental Exams sa UMak:**\n- **Schedule:** Tingnan ang opisyal na Midterm at Final Exam weeks sa ${formatLink(cal)}.\n- **Exam Permit (OLFP):** Tapusin muna ang [Online Faculty Evaluation (OLF)](https://umak.edu.ph/olf) at tiyaking settled ang tuition/promissory note bago i-download ang permit sa ${formatLink(olfp)}.\n- **Departmental Exams:** Buksan ang ${formatLink(de)}.\n- **Na-miss ang Exam (Special Exam)?** Magpasa agad ng excuse letter na may medical certificate o valid proof sa iyong professor at College Dean para sa special exam approval.`
          : `**Midterm, Final & Departmental Examinations:**\n- **Exam Dates:** Confirm official Midterm and Final exam weeks on the ${formatLink(cal)}.\n- **Exam Permits (OLFP):** Complete [Faculty Evaluation (OLF)](https://umak.edu.ph/olf) and settle tuition or file a Promissory Note first, then download your permit at ${formatLink(olfp)}.\n- **Departmental Exams:** Access via ${formatLink(de)}.\n- **Missed an Exam?** Submit a written request with a medical certificate or valid documentation to your instructor and College Dean promptly for special exam endorsement.`,
        followUps: ['Online Faculty Evaluation & Permit', 'Promissory Note guidelines', 'Academic Calendar'],
      };
    },
  },
  {
    id: 'scholarships-deep',
    phrases: [
      'ched scholarship', 'unifast', 'tes scholarship', 'tdp scholarship', 'dost scholarship',
      'makati city scholarship', 'academic scholar', 'how to apply for scholarship',
      'paano maging scholar sa umak', 'requirements ng scholarship',
    ],
    keywords: ['scholarships-deep', 'ched', 'unifast', 'dost', 'tes', 'tdp', 'scholarship'],
    requiredAny: ['scholarships-deep', 'ched', 'unifast', 'dost', 'tes', 'tdp'],
    respond: ({ isFil }) => {
      const schol = UMAK_LINKS.find((l) => l.id === 'scholarships')!;
      return {
        text: isFil
          ? `**Mga Scholarship Grants sa UMak (CAS, CHED UniFAST & DOST):**\n- **UMak / Makati Scholarships & Tuition Exemption:** Kabilang dito ang Academic Scholars (high GWA), Athletic/Varsity Scholars, Cultural/Band Scholars, at Makati City assistance. Tingnan ang ${formatLink(schol)}.\n- **CHED UniFAST (TES / TDP) & DOST-SEI:** Abangan ang opisyal na application windows at coordination notices mula sa **Center for Admission & Scholarship (CAS)**.\n- **Karaniwang Requirements:** Updated COR, Official Grades (OLROG), Good Moral, Certificate of Indigency/Income (kung financial grant), at Student ID.\n- **Contact CAS:** \`cas@umak.edu.ph\` (Mon–Fri, 8:00 AM–5:00 PM).`
          : `**UMak Scholarships & External Grants (CAS, CHED UniFAST, DOST):**\n- **University & City Grants:** Includes Academic Scholarship (Dean's/President's List), Varsity/Athletic Grants, Cultural Scholars, and Makati tuition exemptions — see ${formatLink(schol)}.\n- **CHED UniFAST (TES / TDP) & DOST-SEI:** Watch for official endorsement windows posted by the **Center for Admission & Scholarship (CAS)**.\n- **Common Requirements:** Latest COR, OLROG grades, Good Moral certificate, Student ID, and residency/income documents (for need-based grants).\n- **Contact CAS:** \`cas@umak.edu.ph\` (Mon–Fri, 8:00 AM–5:00 PM).`,
        followUps: ['Fees & Tuition FAQ', 'How to compute GWA & Latin Honors', 'Latest UMak announcements'],
      };
    },
  },
  {
    id: 'doc-auth',
    phrases: [
      'cav', 'certified true copy', 'ctc', 'apostille', 'authentication of diploma',
      'english medium of instruction', 'verify umak graduate', 'filpass verification',
      'paano magpa-ctc', 'paano kumuha ng cav',
    ],
    keywords: ['doc-auth', 'cav', 'ctc', 'certified', 'apostille', 'filpass', 'authentication'],
    requiredAny: ['doc-auth', 'cav', 'ctc', 'apostille', 'filpass'],
    respond: ({ isFil }) => {
      const oltra = UMAK_LINKS.find((l) => l.id === 'oltra')!;
      const filpass = UMAK_LINKS.find((l) => l.id === 'filpass-programs')!;
      return {
        text: isFil
          ? `**CAV, Certified True Copy (CTC), Apostille & Document Verification:**\n- **Request via OLTRA:** Para sa **Certified True Copy (CTC)** ng COR/Grades/TOR, **Certificate of Enrollment**, **English as Medium of Instruction**, o **CAV** endorsement, mag-book sa ${formatLink(oltra)}.\n- **Digital Verification (FilPass):** I-verify ang credentials at programa ng UMak sa ${formatLink(filpass)}.\n- **Registrar Hours:** Mon–Fri, 8:00 AM–5:00 PM (\`registrar@umak.edu.ph\`).`
          : `**CAV, Certified True Copy (CTC) & Credential Verification:**\n- **Request via OLTRA:** Book an appointment at ${formatLink(oltra)} for **Certified True Copies (CTC)**, **Certificate of Enrollment/Graduation**, **Medium of Instruction**, or **CAV** processing.\n- **Digital Verification:** Verify UMak programs and credentials online via ${formatLink(filpass)}.\n- **University Registrar:** Mon–Fri, 8:00 AM–5:00 PM (\`registrar@umak.edu.ph\`).`,
        followUps: ['How do I request a TOR?', 'What are Scan to Pay hours?', 'All UMak offices'],
      };
    },
  },
  {
    id: 'thesis-research',
    phrases: [
      'thesis guidelines', 'capstone project', 'turnitin', 'plagiarism check',
      'obe syllabus', 'research ethics', 'library journals', 'paano ang thesis sa umak',
    ],
    keywords: ['thesis', 'capstone', 'research', 'turnitin', 'plagiarism', 'obe', 'syllabus'],
    requiredAny: ['thesis', 'capstone', 'research', 'turnitin', 'plagiarism', 'obe'],
    respond: ({ isFil }) => {
      const tbl = UMAK_LINKS.find((l) => l.id === 'tbl-hub')!;
      const obe = UMAK_LINKS.find((l) => l.id === 'obe-syllabi')!;
      const handbook = UMAK_LINKS.find((l) => l.id === 'handbook-portal')!;
      return {
        text: isFil
          ? `**Thesis, Capstone, Research & OBE Syllabi:**\n- **e-Library & Journals:** Buksan ang ${formatLink(tbl)} gamit ang iyong \`@umak.edu.ph\` email para sa online journals at research databases.\n- **OBE Course Syllabi:** Tingnan ang opisyal na curriculum guides sa ${formatLink(obe)}.\n- **Academic Integrity & Defense:** Sundin ang format ng iyong College Research Adviser at mga anti-plagiarism rules sa ${formatLink(handbook)}.`
          : `**Thesis, Capstone, Research & OBE Resources:**\n- **Digital Research Databases:** Access e-Library journals and references via ${formatLink(tbl)} with your \`@umak.edu.ph\` account.\n- **OBE Syllabi:** Browse official course syllabi at ${formatLink(obe)}.\n- **Academic Integrity:** Follow your department's Capstone/Thesis manual and anti-plagiarism standards in the ${formatLink(handbook)}.`,
        followUps: ['How do I access TBL Hub?', 'Student Handbook', 'Campus Wi-Fi & Library'],
      };
    },
  },
  {
    id: 'campus-facilities-canteen-parking',
    phrases: [
      'is there parking in umak', 'student parking', 'umak canteen', 'where to eat in umak',
      'lost and found', 'reserve venue', 'ufmo', 'may parking ba sa umak',
      'saan ang kainan sa umak', 'nawala gamit ko sa campus',
    ],
    keywords: ['facilities', 'parking', 'canteen', 'food', 'lost-found', 'ufmo'],
    requiredAny: ['parking', 'canteen', 'food', 'lost-found', 'ufmo'],
    respond: ({ isFil }) => ({
      text: isFil
        ? `**Campus Facilities, Canteen, Parking & Lost and Found:**\n- **Canteen & Food Areas:** May campus canteen sa loob ng UMak at maraming student-friendly na kainan sa labas ng gate sa West Rembo / J.P. Rizal.\n- **Parking & Facility Reservations:** Pinamamahalaan ng **UFMO (University Facilities Management Office)** at Campus Security — sundin ang gate sticker at visitor parking rules.\n- **Lost & Found:** I-report o i-claim ang nawawalang gamit sa **Campus Security / Main Gate** o sa **CSFD (Student Discipline Office)**.\n- **Directory:** [Visit UMak & Offices](${CAMPUS_INFO.directoryUrl})`
        : `**Campus Facilities, Canteen, Parking & Lost and Found:**\n- **Canteen & Dining:** Enjoy affordable meals at the on-campus student canteen or nearby eateries right outside the West Rembo / J.P. Rizal gate.\n- **Parking & Venue Reservations:** Managed by the **University Facilities Management Office (UFMO)** and Campus Security — check sticker/pass rules before bringing vehicles.\n- **Lost & Found:** Report or claim lost belongings at the **Main Gate Security Desk** or **CSFD (Student Affairs)**.\n- **Office Directory:** [Visit UMak](${CAMPUS_INFO.directoryUrl})`,
      followUps: ['UMak Campus Buildings', 'How to commute to UMak?', 'All UMak offices'],
    }),
  },
  {
    id: 'irregular-summer-prereq',
    phrases: [
      'irregular student enrollment', 'irregular student', 'irreg student', 'im an irregular student',
      'prerequisites', 'summer classes', 'midyear term', 'cross enrollment',
      'paano mag enroll ang irreg', 'paano mag enroll ang irregular', 'may summer class ba sa umak',
    ],
    keywords: ['irregular', 'irreg', 'prereq', 'prerequisite', 'summer', 'midyear', 'cross-enroll', 'enroll'],
    requiredAny: ['irregular', 'irreg', 'prereq', 'prerequisite', 'summer', 'midyear'],
    respond: ({ isFil }) => {
      const olea = UMAK_LINKS.find((l) => l.id === 'olea')!;
      const olcmat = UMAK_LINKS.find((l) => l.id === 'olcmat')!;
      return {
        text: isFil
          ? `**Irregular Students, Prerequisites & Summer / Midyear Classes:**\n- **Irregular Enlistment:** Bago mag-enroll sa ${formatLink(olea)}, magpa-advise muna sa iyong College Department Chair/Adviser para ma-verify ang prerequisites at ma-tag ang iyong available subjects.\n- **Subject Adjustments:** Gamitin ang ${formatLink(olcmat)} sa loob ng Add/Drop window kung may schedule conflict.\n- **Summer / Midyear & Cross-Enrollment:** Ang pagbubukas ng summer/midyear subjects ay nakadepende sa college petition at approval ng **OVPAA / Registrar**.`
          : `**Irregular Students, Prerequisites & Summer / Midyear Classes:**\n- **Irregular Advisement:** Coordinate with your College Adviser / Department Chair before ${formatLink(olea)} enlistment to confirm prerequisite clearances and open sections.\n- **Schedule Adjustments:** Use ${formatLink(olcmat)} during the official Adding/Dropping period if you need to switch sections.\n- **Summer / Midyear & Cross-Enrollment:** Subject to minimum class petition and formal approval from your College Dean, **OVPAA**, and the **Registrar**.`,
        followUps: ['How to add or drop subjects (OLCMAT)?', 'How do I log in to OLEA?', 'Academic Calendar'],
      };
    },
  },
  {
    id: 'study-wellness',
    phrases: [
      'study tips', 'exam stress', 'im stressed with school', 'burnout', 'time management',
      'mental health support', 'pagod na ako mag-aral', 'tips para pumasa sa exam',
    ],
    keywords: ['study-wellness', 'stress', 'burnout', 'anxious', 'tips'],
    requiredAny: ['study-wellness', 'stress', 'burnout', 'anxious'],
    respond: ({ isFil }) => ({
      text: isFil
        ? `**Kaya mo 'yan, Heron! Study & Wellness Support:**\n- **Huminga muna:** Hatiin ang reviewers sa maliliit na 25-minute focus sessions (Pomodoro) at unahin ang subjects na may pinakamalapit na exam o pinakamataas na units.\n- **Active Recall:** Mag-practice ng sample problems at i-review ang modules sa [TBL Hub](https://tbl.umak.edu.ph/) kaysa ulit-uliting basahin lang.\n- **Hindi ka nag-iisa:** Kung mabigat ang nararamdaman o sobrang stress, bukas ang **UMak Center for Guidance Services** para sa libre at confidential na pakikipag-usap (Mon–Fri, 8:00 AM–5:00 PM).`
        : `**You've got this, Heron! Study & Wellness Tips:**\n- **Pace yourself:** Break heavy subjects into focused 25-minute sessions with short breaks, prioritizing high-unit or upcoming exams first.\n- **Active recall:** Practice explaining concepts aloud or solving sample questions from your [TBL Hub](https://tbl.umak.edu.ph/) modules instead of passive rereading.\n- **Confidential Support:** If stress or burnout feels overwhelming, the **UMak Center for Guidance Services** offers free, confidential counseling for students (Mon–Fri, 8:00 AM–5:00 PM).`,
      followUps: ['Campus Clinic & Guidance Office', 'How do I access TBL Hub?', 'UMak Grading System'],
    }),
  },
  {
    id: 'creator-privacy',
    phrases: [
      'who made umak one', 'who created this app', 'shiro', 'is my data safe',
      'privacy policy', 'terms and conditions', 'sino gumawa ng umak one',
      'safe ba ang data ko dito',
    ],
    keywords: ['creator-privacy', 'shiro', 'creator', 'developer', 'privacy', 'safe', 'terms'],
    requiredAny: ['creator-privacy', 'shiro', 'creator', 'developer', 'privacy', 'terms'],
    respond: ({ isFil }) => ({
      text: isFil
        ? `**Tungkol sa UMak One, Creator (SHIRO) & Data Privacy:**\n- **Created by SHIRO:** Ang UMak One ay isang unofficial student companion PWA na idinisenyo ni **SHIRO** para gawing mas mabilis at madali ang buhay ng mga UMak Herons (online man o offline).\n- **100% Ligtas ang Data Mo:** Hindi kailanman hinihingi o sino-store ng UMak One ang iyong **OLEA / OLROG / UMak portal password**. Ang iyong **Virtual School ID photo at QR code** ay nakatago lamang nang lokal sa iyong device at hindi ina-upload sa anumang server.\n- **Terms & Privacy:** Mababasa ang buong **Terms & Conditions** at **Privacy Policy** sa **Profile → Legal & Privacy** o sa ibaba ng Login screen.`
        : `**About UMak One, Creator (SHIRO) & Your Data Privacy:**\n- **Created by SHIRO:** UMak One is an independent, unofficial student companion PWA crafted by **SHIRO** to make UMak student life faster and smoother — online and offline.\n- **Privacy-First Architecture:** UMak One **never asks for or stores your OLEA, OLROG, or UMak passwords**. Your **Virtual School ID photo and QR code** stay 100% locally on your device and are never uploaded to any server.\n- **Legal Docs:** Read the complete **Terms & Conditions** and **Privacy Policy** anytime under **Profile → Legal & Privacy** or on the Login screen.`,
      followUps: ['Virtual School ID Studio', 'Offline mode & PWA install', 'Who are you?'],
    }),
  },
  ...EXTRA_UMAK_INTENTS,
];

// Pre-normalize intent phrases once at module load for sub-millisecond inference
const NORMALIZED_INTENT_PHRASES = new Map<string, string[]>(
  TRAINED_INTENTS.map((intent) => [intent.id, intent.phrases.map((p) => normalizeText(p))])
);

function scoreIntent(
  intent: TrainedIntent,
  normalizedQuery: string,
  expandedTokens: Set<string>,
  rawTokens: string[]
): number {
  let score = 0;

  // Exact or substring phrase boost using pre-normalized phrases
  const normPhrases = NORMALIZED_INTENT_PHRASES.get(intent.id) ?? [];
  for (const p of normPhrases) {
    if (normalizedQuery === p) {
      score += 100;
    } else if (p.length >= 4 && normalizedQuery.includes(p)) {
      score += 42;
    } else if (normalizedQuery.length >= 5 && p.includes(normalizedQuery)) {
      score += 26;
    }
  }

  // Required-any guard for domain intents so generic words ("what", "hours") don't misfire
  if (intent.requiredAny && intent.requiredAny.length > 0 && score < 40) {
    let hasRequired = false;
    for (const req of intent.requiredAny) {
      if (expandedTokens.has(req)) {
        hasRequired = true;
        break;
      }
      for (const rt of rawTokens) {
        if (fuzzyMatchToken(rt, req) >= 0.78) {
          hasRequired = true;
          break;
        }
      }
      if (hasRequired) break;
    }
    if (!hasRequired) {
      return 0;
    }
  }

  // Keyword & fuzzy token scoring
  for (const kw of intent.keywords) {
    if (expandedTokens.has(kw)) {
      score += 15;
    } else {
      let bestFuzzy = 0;
      for (const rt of rawTokens) {
        if (STOP_WORDS.has(rt)) continue;
        bestFuzzy = Math.max(bestFuzzy, fuzzyMatchToken(rt, kw));
      }
      if (bestFuzzy >= 0.75) {
        score += 11 * bestFuzzy;
      }
    }
  }

  return score;
}

interface ScoredEntity {
  kind: 'link' | 'unit' | 'office' | 'news';
  score: number;
  link?: UmakLink;
  unit?: CampusUnit;
  office?: CampusOffice;
  news?: NewsItem;
}

interface PreindexedEntity {
  kind: 'link' | 'unit' | 'office' | 'news';
  hayTokens: string[];
  hayTokenSet: Set<string>;
  exactId?: string;
  exactPhrase?: string;
  acronymLower?: string;
  minScore: number;
  link?: UmakLink;
  unit?: CampusUnit;
  office?: CampusOffice;
  news?: NewsItem;
}

// Pre-tokenize every UMak entity once at startup so inference runs in <0.5ms with zero GC lag
const PREINDEXED_ENTITIES: PreindexedEntity[] = [
  ...CAMPUS_UNITS.map((unit): PreindexedEntity => {
    const aliasText = unit.aliases?.join(' ') ?? '';
    const curr = getUnitCurriculumDetails(unit.id);
    const curriculumText = curr
      ? `${curr.tracks.join(' ')} ${curr.coreSubjects.join(' ')} ${curr.highlights}`
      : '';
    const hayTokens = tokenize(
      `${unit.acronym} ${aliasText} ${unit.name} ${unit.type} ${unit.programs.join(' ')} ${unit.building} ${unit.summary} ${curriculumText}`
    );
    return {
      kind: 'unit',
      hayTokens,
      hayTokenSet: new Set(hayTokens),
      exactId: unit.acronym.toLowerCase(),
      exactPhrase: unit.name.toLowerCase(),
      acronymLower: unit.acronym.toLowerCase(),
      minScore: 16,
      unit,
    };
  }),
  ...CAMPUS_OFFICES.map((office): PreindexedEntity => {
    const hayTokens = tokenize(
      `${office.id} ${office.name} ${office.role} ${office.emails?.join(' ') ?? ''} ${office.phone ?? ''}`
    );
    return {
      kind: 'office',
      hayTokens,
      hayTokenSet: new Set(hayTokens),
      exactId: office.id.toLowerCase(),
      exactPhrase: office.name.toLowerCase(),
      minScore: 16,
      office,
    };
  }),
  ...UMAK_LINKS.map((link): PreindexedEntity => {
    const hayTokens = tokenize(
      `${link.id} ${link.title} ${link.category} ${link.description} ${link.contactEmail ?? ''} ${link.hours ?? ''}`
    );
    return {
      kind: 'link',
      hayTokens,
      hayTokenSet: new Set(hayTokens),
      exactId: link.id.toLowerCase(),
      exactPhrase: link.title.toLowerCase(),
      minScore: 16,
      link,
    };
  }),
  ...INITIAL_NEWS_ITEMS.map((news): PreindexedEntity => {
    const hayTokens = tokenize(`${news.title} ${news.category} ${news.summary} ${news.sourceLabel}`);
    return {
      kind: 'news',
      hayTokens,
      hayTokenSet: new Set(hayTokens),
      minScore: 22,
      news,
    };
  }),
];

function scorePreindexedEntity(
  entry: PreindexedEntity,
  queryTokens: string[],
  expanded: Set<string>,
  normalizedQuery: string
): number {
  let score = 0;

  if (entry.exactId && expanded.has(entry.exactId)) {
    score += 36;
  }

  for (const qt of queryTokens) {
    if (STOP_WORDS.has(qt) || qt.length < 2 || qt === 'umak' || qt === 'makati' || qt === 'university') continue;
    if (entry.hayTokenSet.has(qt)) {
      score += qt.length >= 4 ? 12 : 8;
      continue;
    }
    let best = 0;
    for (const ht of entry.hayTokens) {
      best = Math.max(best, fuzzyMatchToken(qt, ht));
      if (best === 1) break;
    }
    if (best > 0) {
      score += best * (qt.length >= 4 ? 12 : 8);
    }
  }

  for (const exp of expanded) {
    if (STOP_WORDS.has(exp) || exp.length < 3 || exp === 'umak' || exp === 'makati') continue;
    if (entry.hayTokenSet.has(exp)) {
      score += 6;
    }
  }

  const matchesUnitAlias = Boolean(
    entry.kind === 'unit' &&
      (entry.unit?.aliases?.some((alias) => {
        const lowerAlias = alias.toLowerCase();
        return queryTokens.includes(lowerAlias) || normalizedQuery.includes(lowerAlias);
      }) ||
        entry.unit?.programs?.some((prog) => {
          const cleanProg = prog
            .toLowerCase()
            .replace(/\s*\([^)]*\)\s*/g, '')
            .trim();
          return cleanProg.length >= 5 && normalizedQuery.includes(cleanProg);
        }))
  );

  if (
    entry.kind === 'unit' &&
    ((entry.acronymLower && queryTokens.includes(entry.acronymLower)) ||
      (entry.exactPhrase && normalizedQuery.includes(entry.exactPhrase)) ||
      matchesUnitAlias)
  ) {
    score += 45;
  } else if (entry.kind === 'office' && entry.exactPhrase && normalizedQuery.includes(entry.exactPhrase)) {
    score += 40;
  } else if (entry.kind === 'link' && entry.exactPhrase && normalizedQuery.includes(entry.exactPhrase)) {
    score += 45;
  }

  return score;
}

function searchDynamicEntities(
  rawTokens: string[],
  expanded: Set<string>,
  normalizedQuery: string,
  liveNewsItems?: NewsItem[]
): ScoredEntity[] {
  const matches: ScoredEntity[] = [];

  for (const entry of PREINDEXED_ENTITIES) {
    // Skip static news entries if live synced news items were provided (we index live items below)
    if (entry.kind === 'news' && liveNewsItems && liveNewsItems.length > 0) continue;
    const score = scorePreindexedEntity(entry, rawTokens, expanded, normalizedQuery);
    if (score >= entry.minScore) {
      matches.push({
        kind: entry.kind,
        score,
        link: entry.link,
        unit: entry.unit,
        office: entry.office,
        news: entry.news,
      });
    }
  }

  if (liveNewsItems && liveNewsItems.length > 0) {
    for (const news of liveNewsItems) {
      const hayTokens = tokenize(`${news.title} ${news.category} ${news.summary} ${news.sourceLabel}`);
      const entry: PreindexedEntity = {
        kind: 'news',
        hayTokens,
        hayTokenSet: new Set(hayTokens),
        exactPhrase: news.title.toLowerCase(),
        minScore: 20,
        news,
      };
      const score = scorePreindexedEntity(entry, rawTokens, expanded, normalizedQuery);
      if (score >= entry.minScore) {
        matches.push({ kind: 'news', score, news });
      }
    }
  }

  return matches.sort((a, b) => b.score - a.score);
}

const FOLLOW_UP_TRIGGERS = new Set([
  'steps', 'step', 'link', 'url', 'email', 'phone', 'contact', 'hours', 'oras',
  'paano', 'more', 'details', 'how', 'saan', 'where', 'login', 'password',
]);

function finalizeReply(reply: HeronReply, signedInGoogleEmail?: string | null): HeronReply {
  if (!signedInGoogleEmail) return reply;
  return {
    ...reply,
    text: bindHeronGoogleLinks(reply.text, signedInGoogleEmail),
  };
}

/**
 * Pure, deterministic, 100% offline-capable UMak Trained AI Brain (Zero external LLM API).
 * Combines Filipino/Taglish + English intent classification, fuzzy typo tolerance,
 * interactive GWA calculator, personalized official email/letter drafter, all 35 UMak
 * downloadable forms with auto-Google account routing, live news grounding, multi-turn
 * context carryover, live Scan to Pay Manila time awareness, and multi-source synthesis.
 */
export function answerWithHeronBrain(
  rawQuery: string,
  history: HeronChatTurn[] = [],
  appLanguage: Language = 'en',
  now: Date = new Date(),
  brainContext?: HeronBrainContext
): HeronReply {
  const cleaned = rawQuery.trim();
  const isFil = detectFilipino(cleaned, appLanguage);
  const signedInGoogleEmail = brainContext?.student?.signedInGoogleEmail ?? null;

  if (!cleaned) {
    return {
      text: isFil
        ? 'Mag-type ng tanong o request tungkol sa UMak (portals, forms, GWA calculator, email drafter, colleges) at tutulungan kita agad!'
        : 'Type any question or request about UMak (portals, forms, GWA calculator, email drafter, colleges) and I will help right away!',
      intent: 'empty',
      followUps: ['How do I log in to OLEA?', 'Show all downloadable UMak forms', 'Compute my GWA: 1.25 (3), 1.5 (3), 1.75 (3)'],
      confidence: 1,
    };
  }

  // 0. Interactive Actionable Request Handlers (GWA Calculator, Math/Unit Solver, Letter/Email Drafter, My Profile, Student Courses/Schedule, Room Finder, Live Weather, Direct Forms)
  const gwaReply = tryHandleGwaCalculation(cleaned, isFil);
  if (gwaReply) return finalizeReply(gwaReply, signedInGoogleEmail);

  const mathReply = trySolveMathOrUnitQuery(cleaned, isFil);
  if (mathReply) return finalizeReply(mathReply, signedInGoogleEmail);

  const draftReply = tryHandleLetterOrEmailDraft(
    cleaned,
    isFil,
    brainContext?.student,
    brainContext?.academicData
  );
  if (draftReply) return finalizeReply(draftReply, signedInGoogleEmail);

  const profileReply = tryHandleMyProfileQuery(cleaned, isFil, brainContext?.student);
  if (profileReply) return finalizeReply(profileReply, signedInGoogleEmail);

  const academicReply = tryHandleAcademicScheduleQuery(
    cleaned,
    isFil,
    brainContext?.academicData,
    now,
    brainContext?.weather
  );
  if (academicReply) return finalizeReply(academicReply, signedInGoogleEmail);

  const roomReply = tryHandleRoomOrBuildingLookup(cleaned, isFil);
  if (roomReply) {
    return finalizeReply({ ...roomReply, confidence: 0.96 }, signedInGoogleEmail);
  }

  const weatherReply = tryHandleLiveWeatherQuery(
    cleaned,
    isFil,
    brainContext?.weather,
    brainContext?.academicData,
    now
  );
  if (weatherReply) return finalizeReply(weatherReply, signedInGoogleEmail);

  const directFormReply = tryHandleDownloadableFormQuery(cleaned, isFil, signedInGoogleEmail);
  if (directFormReply) return finalizeReply(directFormReply, signedInGoogleEmail);

  let normalizedQuery = normalizeText(cleaned);
  let rawTokens = tokenize(cleaned);

  // Contextual follow-up support: if the user sends a very short follow-up ("link?", "email?", "steps?")
  // blend the previous user topic into the token context
  const meaningfulTokens = rawTokens.filter((t) => !STOP_WORDS.has(t));
  if (
    meaningfulTokens.length > 0 &&
    meaningfulTokens.length <= 2 &&
    meaningfulTokens.every((t) => FOLLOW_UP_TRIGGERS.has(t))
  ) {
    const prevUserTurns = history.filter((h) => h.role === 'user');
    const lastUserTurn = prevUserTurns[prevUserTurns.length - 1];
    if (lastUserTurn) {
      normalizedQuery = `${normalizeText(lastUserTurn.content)} ${normalizedQuery}`;
      rawTokens = tokenize(normalizedQuery);
    }
  }

  const expanded = expandTokens(rawTokens);

  // 1. Score all trained UMak intents (including EXTRA_UMAK_INTENTS)
  let bestIntent: TrainedIntent | null = null;
  let bestIntentScore = 0;

  for (const intent of TRAINED_INTENTS) {
    const score = scoreIntent(intent, normalizedQuery, expanded, rawTokens);
    if (score > bestIntentScore) {
      bestIntentScore = score;
      bestIntent = intent;
    }
  }

  // 2. Score dynamic UMak entities (specific colleges, offices, portals, live synced advisories)
  const entityMatches = searchDynamicEntities(
    rawTokens,
    expanded,
    normalizedQuery,
    brainContext?.newsItems
  );
  const topEntity = entityMatches[0];

  const isGeneralWebQuestion = isExplicitGeneralWebQuery(cleaned);

  // Prefer specific college/unit or specific office/portal when it clearly beats a broad intent
  if (
    !isGeneralWebQuestion &&
    topEntity &&
    ((topEntity.kind === 'unit' && topEntity.score >= 40 && bestIntentScore < 55) ||
      (topEntity.score > bestIntentScore + 8 && topEntity.score >= 28))
  ) {
    if (topEntity.kind === 'unit' && topEntity.unit) {
      return finalizeReply(
        {
          text: formatUnitDetails(topEntity.unit, isFil),
          intent: `unit:${topEntity.unit.id}`,
          followUps: ['Admission Requirements', 'List all UMak colleges', 'UMak campus address'],
          confidence: Math.min(1, topEntity.score / 50),
        },
        signedInGoogleEmail
      );
    }
    if (topEntity.kind === 'office' && topEntity.office) {
      const o = topEntity.office;
      const lines = [
        `**${o.name}**`,
        o.role,
        `- **${isFil ? 'Oras' : 'Hours'}:** ${o.hours}`,
      ];
      if (o.phone) lines.push(`- **Phone:** \`${o.phone}\``);
      if (o.emails?.length) lines.push(`- **Email:** \`${o.emails.join(' / ')}\``);
      lines.push(`- **Official Page:** [${o.name}](${o.url})`);
      return finalizeReply(
        {
          text: lines.join('\n'),
          intent: `office:${o.id}`,
          followUps: ['All UMak offices', 'UMak campus address', 'How do I request a TOR?'],
          confidence: Math.min(1, topEntity.score / 50),
        },
        signedInGoogleEmail
      );
    }
    if (topEntity.kind === 'link' && topEntity.link) {
      return finalizeReply(
        {
          text: formatLinkAnswer(topEntity.link, isFil),
          intent: `link:${topEntity.link.id}`,
          followUps: ['What are Scan to Pay hours?', 'How do I log in to OLEA?', 'Student Portals Hub'],
          confidence: Math.min(1, topEntity.score / 50),
        },
        signedInGoogleEmail
      );
    }
    if (topEntity.kind === 'news' && topEntity.news) {
      const n = topEntity.news;
      return finalizeReply(
        {
          text: `**${n.title}** (${n.date})\n${n.summary}\n- Open official source: [${n.sourceLabel}](${n.url})`,
          intent: `news:${n.id}`,
          followUps: ['Latest UMak announcements', 'Academic Calendar'],
          confidence: Math.min(1, topEntity.score / 45),
        },
        signedInGoogleEmail
      );
    }
  }

  // 3. Use winning trained intent (require higher confidence if query looks like a general knowledge lookup)
  const intentThreshold = isGeneralWebQuestion ? 28 : 14;
  if (bestIntent && bestIntentScore >= intentThreshold) {
    const reply = bestIntent.respond({ isFil, now, query: cleaned, brainContext });
    return finalizeReply(
      {
        text: reply.text,
        intent: bestIntent.id,
        followUps: reply.followUps,
        confidence: Math.min(1, bestIntentScore / 45),
      },
      signedInGoogleEmail
    );
  }

  // 4. Secondary entity match & Multi-Source UMak Synthesis (when user asks a broad or compound UMak question)
  if (!isGeneralWebQuestion && topEntity && topEntity.score >= 16) {
    const related = entityMatches.slice(0, 3);
    if (related.length >= 2 && topEntity.score < 22 && related[1].score >= topEntity.score - 2) {
      const bullets = related.map((item) => {
        if (item.kind === 'unit' && item.unit) {
          return `- **${item.unit.name} (${item.unit.acronym})** — ${item.unit.programs.slice(0, 3).join(', ')} (${item.unit.building})`;
        }
        if (item.kind === 'office' && item.office) {
          return formatOfficeLine(item.office);
        }
        if (item.kind === 'link' && item.link) {
          return `- ${formatLink(item.link)} — ${item.link.description}`;
        }
        if (item.kind === 'news' && item.news) {
          return `- **${item.news.title}** (${item.news.date}) — [${item.news.sourceLabel}](${item.news.url})`;
        }
        return '';
      }).filter(Boolean);

      return finalizeReply(
        {
          text: isFil
            ? `**Narito ang pinakamalapit na UMak resources para sa tanong mo:**\n${bullets.join('\n')}`
            : `**Here are the closest verified UMak resources for your request:**\n${bullets.join('\n')}`,
          intent: 'synthesis:multi',
          followUps: ['Show all downloadable UMak forms', 'All UMak offices', 'List all UMak colleges'],
          confidence: 0.72,
        },
        signedInGoogleEmail
      );
    }

    if (topEntity.kind === 'unit' && topEntity.unit) {
      return finalizeReply(
        {
          text: formatUnitDetails(topEntity.unit, isFil),
          intent: `unit:${topEntity.unit.id}`,
          followUps: ['List all UMak colleges', 'Admission Requirements'],
          confidence: 0.65,
        },
        signedInGoogleEmail
      );
    }
    if (topEntity.kind === 'office' && topEntity.office) {
      return finalizeReply(
        {
          text: formatOfficeLine(topEntity.office),
          intent: `office:${topEntity.office.id}`,
          followUps: ['All UMak offices', 'UMak campus address'],
          confidence: 0.65,
        },
        signedInGoogleEmail
      );
    }
    if (topEntity.kind === 'link' && topEntity.link) {
      return finalizeReply(
        {
          text: formatLinkAnswer(topEntity.link, isFil),
          intent: `link:${topEntity.link.id}`,
          followUps: ['How do I log in to OLEA?', 'What are Scan to Pay hours?'],
          confidence: 0.65,
        },
        signedInGoogleEmail
      );
    }
    if (topEntity.kind === 'news' && topEntity.news) {
      const n = topEntity.news;
      return finalizeReply(
        {
          text: `**${n.title}** (${n.date})\n${n.summary}\n- Open official source: [${n.sourceLabel}](${n.url})`,
          intent: `news:${n.id}`,
          followUps: ['Latest UMak announcements', 'Academic Calendar'],
          confidence: 0.65,
        },
        signedInGoogleEmail
      );
    }
  }

  // 5. Grounded fallback when question is outside UMak One's verified data
  return finalizeReply(
    {
      text: isFil
        ? `Hindi ako sigurado tungkol diyan — **I'm not sure, please contact the office.**\n\nMaaari mong kontakin ang UMak Information Desk sa \`info@umak.edu.ph\` o buksan ang [Visit UMak Directory](${CAMPUS_INFO.directoryUrl}) at [Student Portals Hub](${STUDENT_PORTALS_HUB_URL}). Subukan din ang mga suggested questions sa ibaba!`
        : `I'm not sure, please contact the office.\n\nFor official assistance, reach the **UMak Information Desk** at \`info@umak.edu.ph\`, browse the [Visit UMak Directory](${CAMPUS_INFO.directoryUrl}), or check the [Student Portals Hub](${STUDENT_PORTALS_HUB_URL}).`,
      intent: 'fallback',
      followUps: isFil
        ? ['Paano mag-login sa OLEA?', 'Show all downloadable UMak forms', 'Anong mga kaya mong gawin?']
        : ['How do I log in to OLEA?', 'Show all downloadable UMak forms', 'What can Heron do?'],
      confidence: 0,
    },
    signedInGoogleEmail
  );
}
