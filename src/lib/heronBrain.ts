import { CAMPUS_INFO, CAMPUS_OFFICES, CAMPUS_UNITS, type CampusOffice, type CampusUnit } from '../data/campus';
import type { Language } from '../data/i18n';
import {
  PORTAL_LOGIN_HELP,
  STUDENT_PORTALS_HUB_URL,
  UMAK_LINKS,
  type UmakLink,
} from '../data/links';
import { INITIAL_NEWS_ITEMS, NEWS_SOURCES, type NewsItem } from '../data/news';
import { getScanToPayStatus } from './umakLogic';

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
  'pa', 'po', 'niyo', 'ninyo', 'kami', 'tayo', 'sila', 'may', 'meron', 'mayroon',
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
  nurse: ['ion', 'nursing'],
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
  ano: ['what'],
  kailan: ['when', 'schedule', 'hours'],
  tulong: ['help'],
};

const FILIPINO_MARKERS = [
  'paano', 'saan', 'ano', 'anong', 'kailan', 'sino', 'magkano', 'pwede', 'puwede',
  'bakit', 'kumusta', 'kamusta', 'salamat', 'po', 'naman', 'lang', 'yung', 'ung',
  'magbayad', 'bayad', 'grado', 'oras', 'bukas', 'sarado', 'tulong', 'pumunta',
  'balita', 'anunsyo', 'ipapasa', 'kailangan', 'meron', 'mayroon',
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
  return normalizeText(input)
    .split(' ')
    .filter((t) => t.length > 0);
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
  respond: (ctx: { isFil: boolean; now: Date; query: string }) => {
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
  const lines: string[] = [
    `**${unit.name} (${unit.acronym})** — ${unit.type}`,
    unit.summary,
    `- **${isFil ? 'Lokasyon' : 'Building'}:** ${unit.building}`,
    `- **${isFil ? 'Mga Programa' : 'Featured Programs'}:** ${unit.programs.join(', ')}`,
  ];
  if (unit.email) {
    lines.push(`- **Email:** \`${unit.email}\``);
  }
  if (unit.url) {
    lines.push(`- **Official Page:** [${unit.acronym} Webpage](${unit.url})`);
  } else {
    lines.push(`- **Website:** [University of Makati](${CAMPUS_INFO.websiteUrl})`);
  }
  return lines.join('\n');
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
    respond: ({ isFil }) => {
      const link = UMAK_LINKS.find((l) => l.id === 'form-medical')!;
      return {
        text: isFil
          ? `**Medical Condition Disclosure Form (PDF)**\n- **Download PDF:** ${formatLink(link)}\n- **Saan ipapasa:** I-email ang nasagutang form kasama ang iyong student number sa \`medical.requirements@umak.edu.ph\`.`
          : `**Medical Condition Disclosure Form (PDF)**\n- **Download PDF:** ${formatLink(link)}\n- **Where to send:** Fill out the PDF accurately and email it with your student number to \`medical.requirements@umak.edu.ph\`.`,
        followUps: ['Residency Verification Form (RVF)', 'Promissory Note', 'Admission Requirements'],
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
      'student handbook', 'umak handbook', 'grading system', 'latin honors',
      'cum laude', 'retention policy', 'code of conduct', 'dress code', 'rules',
    ],
    keywords: ['handbook', 'policies', 'policy', 'rules', 'honors', 'cumlaude', 'retention'],
    requiredAny: ['handbook', 'policies', 'policy', 'rules', 'honors', 'cumlaude', 'retention'],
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
          ? `**Mga Kolehiyo at Instituto sa UMak:**\n${list}\n\nI-type lang ang pangalan o acronym ng kolehiyo (hal. **CCS**, **IoN**, **IoA**, **CBFS**, **CAL**, **HSU**) para makita ang mga kurso nito! Tingnan din ang [Program Offerings](${CAMPUS_INFO.websiteUrl}).`
          : `**University of Makati Colleges & Institutes:**\n${list}\n\nAsk me about any specific college or acronym (e.g., **CCS**, **IoN**, **IoA**, **CBFS**, **CAL**, **HSU**) to see its programs and location, or browse [UMak Program Offerings](${CAMPUS_INFO.websiteUrl}).`,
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
    respond: ({ isFil }) => {
      const top = INITIAL_NEWS_ITEMS.slice(0, 4)
        .map((n) => `- **${n.title}** (${n.date}) — [${n.sourceLabel}](${n.url})`)
        .join('\n');
      return {
        text: isFil
          ? `**Pinakabagong UMak Advisories (naka-cache kahit offline):**\n${top}\n\nBuksan ang live bulletin boards: [UMak Announcements](${NEWS_SOURCES.announcements}) · [Admissions Advisories](${NEWS_SOURCES.admissionsAdvisories})`
          : `**Latest UMak Advisories (cached for offline viewing):**\n${top}\n\nOpen live official channels: [UMak Announcements](${NEWS_SOURCES.announcements}) · [Admissions Advisories](${NEWS_SOURCES.admissionsAdvisories})`,
        followUps: ['How do I log in to OLEA?', 'What are Scan to Pay hours?'],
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
      'mga form sa umak', 'forms list',
    ],
    keywords: ['forms', 'pdf', 'download'],
    requiredAny: ['forms', 'pdf'],
    respond: ({ isFil }) => {
      const forms = UMAK_LINKS.filter((l) => l.category === 'Forms');
      const lines = forms
        .map((f) => `- ${formatLink(f)} — ${f.description}${f.contactEmail ? ` (Submit to \`${f.contactEmail}\`)` : ''}`)
        .join('\n');
      return {
        text: isFil
          ? `**Mga Downloadable UMak Forms:**\n${lines}`
          : `**Available UMak Downloadable Forms:**\n${lines}`,
        followUps: ['Where do I send the Medical Form?', 'Residency Verification Form (RVF)', 'Promissory Note'],
      };
    },
  },
];

function scoreIntent(
  intent: TrainedIntent,
  normalizedQuery: string,
  expandedTokens: Set<string>,
  rawTokens: string[]
): number {
  let score = 0;

  // Exact or substring phrase boost
  for (const phrase of intent.phrases) {
    const p = normalizeText(phrase);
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

function scoreTextAgainstQuery(
  haystack: string,
  queryTokens: string[],
  expanded: Set<string>,
  exactId?: string
): number {
  const normHay = normalizeText(haystack);
  const hayTokens = normHay.split(' ').filter(Boolean);
  let score = 0;

  if (exactId && expanded.has(exactId.toLowerCase())) {
    score += 36;
  }

  for (const qt of queryTokens) {
    if (STOP_WORDS.has(qt) || qt.length < 2) continue;
    let best = 0;
    for (const ht of hayTokens) {
      best = Math.max(best, fuzzyMatchToken(qt, ht));
      if (best === 1) break;
    }
    if (best > 0) {
      score += best * (qt.length >= 4 ? 12 : 8);
    }
  }

  for (const exp of expanded) {
    if (STOP_WORDS.has(exp) || exp.length < 3) continue;
    if (hayTokens.includes(exp)) {
      score += 6;
    }
  }

  return score;
}

function searchDynamicEntities(
  rawTokens: string[],
  expanded: Set<string>,
  normalizedQuery: string
): ScoredEntity[] {
  const matches: ScoredEntity[] = [];

  for (const unit of CAMPUS_UNITS) {
    const acronymLower = unit.acronym.toLowerCase();
    let score = scoreTextAgainstQuery(
      `${unit.acronym} ${unit.name} ${unit.type} ${unit.programs.join(' ')} ${unit.building} ${unit.summary}`,
      rawTokens,
      expanded,
      acronymLower
    );
    if (rawTokens.includes(acronymLower) || normalizedQuery.includes(unit.name.toLowerCase())) {
      score += 45;
    }
    if (score >= 16) {
      matches.push({ kind: 'unit', score, unit });
    }
  }

  for (const office of CAMPUS_OFFICES) {
    let score = scoreTextAgainstQuery(
      `${office.id} ${office.name} ${office.role} ${office.emails?.join(' ') ?? ''} ${office.phone ?? ''}`,
      rawTokens,
      expanded,
      office.id
    );
    if (normalizedQuery.includes(office.name.toLowerCase())) {
      score += 40;
    }
    if (score >= 16) {
      matches.push({ kind: 'office', score, office });
    }
  }

  for (const link of UMAK_LINKS) {
    let score = scoreTextAgainstQuery(
      `${link.id} ${link.title} ${link.category} ${link.description} ${link.contactEmail ?? ''} ${link.hours ?? ''}`,
      rawTokens,
      expanded,
      link.id
    );
    if (normalizedQuery.includes(link.title.toLowerCase())) {
      score += 45;
    }
    if (score >= 16) {
      matches.push({ kind: 'link', score, link });
    }
  }

  for (const item of INITIAL_NEWS_ITEMS) {
    const score = scoreTextAgainstQuery(
      `${item.title} ${item.category} ${item.summary} ${item.sourceLabel}`,
      rawTokens,
      expanded
    );
    if (score >= 22) {
      matches.push({ kind: 'news', score, news: item });
    }
  }

  return matches.sort((a, b) => b.score - a.score);
}

const FOLLOW_UP_TRIGGERS = new Set([
  'steps', 'step', 'link', 'url', 'email', 'phone', 'contact', 'hours', 'oras',
  'paano', 'more', 'details', 'how', 'saan', 'where', 'login', 'password',
]);

/**
 * Pure, deterministic, 100% offline-capable UMak Trained AI Brain.
 * Combines Filipino/Taglish + English intent classification, fuzzy typo tolerance,
 * multi-turn context carryover, live Scan to Pay Manila time awareness, and
 * dynamic retrieval across all UMak portals, colleges, offices, forms, and advisories.
 */
export function answerWithHeronBrain(
  rawQuery: string,
  history: HeronChatTurn[] = [],
  appLanguage: Language = 'en',
  now: Date = new Date()
): HeronReply {
  const cleaned = rawQuery.trim();
  const isFil = detectFilipino(cleaned, appLanguage);

  if (!cleaned) {
    return {
      text: isFil
        ? 'Mag-type ng tanong tungkol sa UMak at sasagutin kita agad!'
        : 'Type any question about UMak portals, colleges, offices, or forms and I will help right away!',
      intent: 'empty',
      followUps: ['How do I log in to OLEA?', 'What are Scan to Pay hours?', 'List all UMak colleges'],
      confidence: 1,
    };
  }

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

  // 1. Score all trained UMak intents
  let bestIntent: TrainedIntent | null = null;
  let bestIntentScore = 0;

  for (const intent of TRAINED_INTENTS) {
    const score = scoreIntent(intent, normalizedQuery, expanded, rawTokens);
    if (score > bestIntentScore) {
      bestIntentScore = score;
      bestIntent = intent;
    }
  }

  // 2. Score dynamic UMak entities (specific colleges, offices, portals, advisories)
  const entityMatches = searchDynamicEntities(rawTokens, expanded, normalizedQuery);
  const topEntity = entityMatches[0];

  // Prefer specific college/unit or specific office/portal when it clearly beats a broad intent
  if (
    topEntity &&
    ((topEntity.kind === 'unit' && topEntity.score >= 34 && bestIntentScore < 75) ||
      (topEntity.score > bestIntentScore + 8 && topEntity.score >= 28))
  ) {
    if (topEntity.kind === 'unit' && topEntity.unit) {
      return {
        text: formatUnitDetails(topEntity.unit, isFil),
        intent: `unit:${topEntity.unit.id}`,
        followUps: ['Admission Requirements', 'List all UMak colleges', 'UMak campus address'],
        confidence: Math.min(1, topEntity.score / 50),
      };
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
      return {
        text: lines.join('\n'),
        intent: `office:${o.id}`,
        followUps: ['All UMak offices', 'UMak campus address', 'How do I request a TOR?'],
        confidence: Math.min(1, topEntity.score / 50),
      };
    }
    if (topEntity.kind === 'link' && topEntity.link) {
      return {
        text: formatLinkAnswer(topEntity.link, isFil),
        intent: `link:${topEntity.link.id}`,
        followUps: ['What are Scan to Pay hours?', 'How do I log in to OLEA?', 'Student Portals Hub'],
        confidence: Math.min(1, topEntity.score / 50),
      };
    }
    if (topEntity.kind === 'news' && topEntity.news) {
      const n = topEntity.news;
      return {
        text: `**${n.title}** (${n.date})\n${n.summary}\n- Open official source: [${n.sourceLabel}](${n.url})`,
        intent: `news:${n.id}`,
        followUps: ['Latest UMak announcements', 'Academic Calendar'],
        confidence: Math.min(1, topEntity.score / 45),
      };
    }
  }

  // 3. Use winning trained intent
  if (bestIntent && bestIntentScore >= 14) {
    const reply = bestIntent.respond({ isFil, now, query: cleaned });
    return {
      text: reply.text,
      intent: bestIntent.id,
      followUps: reply.followUps,
      confidence: Math.min(1, bestIntentScore / 45),
    };
  }

  // 4. Secondary entity match fallback (lower threshold when user typed a partial portal/college name)
  if (topEntity && topEntity.score >= 16) {
    if (topEntity.kind === 'unit' && topEntity.unit) {
      return {
        text: formatUnitDetails(topEntity.unit, isFil),
        intent: `unit:${topEntity.unit.id}`,
        followUps: ['List all UMak colleges', 'Admission Requirements'],
        confidence: 0.65,
      };
    }
    if (topEntity.kind === 'office' && topEntity.office) {
      return {
        text: formatOfficeLine(topEntity.office),
        intent: `office:${topEntity.office.id}`,
        followUps: ['All UMak offices', 'UMak campus address'],
        confidence: 0.65,
      };
    }
    if (topEntity.kind === 'link' && topEntity.link) {
      return {
        text: formatLinkAnswer(topEntity.link, isFil),
        intent: `link:${topEntity.link.id}`,
        followUps: ['How do I log in to OLEA?', 'What are Scan to Pay hours?'],
        confidence: 0.65,
      };
    }
  }

  // 5. Grounded fallback when question is outside UMak One's verified data
  return {
    text: isFil
      ? `Hindi ako sigurado tungkol diyan — **I'm not sure, please contact the office.**\n\nMaaari mong kontakin ang UMak Information Desk sa \`info@umak.edu.ph\` o buksan ang [Visit UMak Directory](${CAMPUS_INFO.directoryUrl}) at [Student Portals Hub](${STUDENT_PORTALS_HUB_URL}). Subukan din ang mga suggested questions sa ibaba!`
      : `I'm not sure, please contact the office.\n\nFor official assistance, reach the **UMak Information Desk** at \`info@umak.edu.ph\`, browse the [Visit UMak Directory](${CAMPUS_INFO.directoryUrl}), or check the [Student Portals Hub](${STUDENT_PORTALS_HUB_URL}).`,
    intent: 'fallback',
    followUps: isFil
      ? ['Paano mag-login sa OLEA?', 'Anong oras bukas ang Scan to Pay?', 'Mga opisina sa UMak']
      : ['How do I log in to OLEA?', 'What are Scan to Pay hours?', 'All UMak offices'],
    confidence: 0,
  };
}
