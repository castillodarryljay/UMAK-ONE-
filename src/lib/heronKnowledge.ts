import { CAMPUS_INFO } from '../data/campus';
import {
  CLP_OFFICE_INFO,
  UMAK_CLP_FORMS_URL,
  UMAK_DOWNLOADABLE_FORMS,
  UMAK_STUDENT_FORMS_URL,
  type UmakDownloadableForm,
} from '../data/forms';
import type { NewsItem } from '../data/news';
import type { AcademicData } from './academics';
import {
  DAY_LABELS,
  computeSemesterGwa,
  formatMinutesTo12h,
  getCurrentAndNextClass,
  getManilaNowParts,
} from './academics';
import { appendGoogleAuthUser } from './googleAccountUrls';
import type { UmakWeatherPayload } from './umakWeather';

export interface HeronStudentContext {
  studentName?: string;
  studentNumber?: string | null;
  college?: string;
  program?: string;
  yearLevel?: string;
  signedInGoogleEmail?: string | null;
}

export interface HeronBrainContext {
  newsItems?: NewsItem[];
  student?: HeronStudentContext;
  weather?: UmakWeatherPayload | null;
  academicData?: AcademicData | null;
}

export interface HeronQuickReply {
  text: string;
  intent: string;
  followUps: string[];
  confidence: number;
}

export interface ExtraKnowledgeIntent {
  id: string;
  phrases: string[];
  keywords: string[];
  requiredAny?: string[];
  respond: (ctx: {
    isFil: boolean;
    now: Date;
    query: string;
    brainContext?: HeronBrainContext;
  }) => { text: string; followUps: string[] };
}

/**
 * Ensures any Google Drive / Docs / Forms / Sites / Mail URL inside Ask Heron's
 * Markdown or plain-text response automatically opens under the student's
 * signed-in UMak One Google account (`?authuser=<email>`).
 */
export function bindHeronGoogleLinks(
  text: string,
  signedInGoogleEmail?: string | null
): string {
  const cleanEmail = signedInGoogleEmail?.trim();
  if (!cleanEmail) return text;
  return text.replace(/https?:\/\/[^\s)]+/g, (url) =>
    appendGoogleAuthUser(url, cleanEmail)
  );
}

/**
 * Resolves the best direct download/view URL for a UMak form, automatically
 * binding the user's logged-in Google account when applicable.
 */
export function resolveHeronFormUrl(
  form: UmakDownloadableForm,
  signedInGoogleEmail?: string | null
): string {
  const baseUrl = form.directUrl || form.officialPageUrl;
  return appendGoogleAuthUser(baseUrl, signedInGoogleEmail);
}

function formatFormBullet(
  form: UmakDownloadableForm,
  signedInGoogleEmail?: string | null
): string {
  const url = resolveHeronFormUrl(form, signedInGoogleEmail);
  const label = form.code ? `${form.code} — ${form.title}` : form.title;
  const buttonLabel =
    form.format === 'Google Form'
      ? 'Open Google Form'
      : form.format === 'Portal'
        ? 'Open Portal'
        : form.format === 'Flowchart'
          ? 'View Flowchart'
          : `Download ${form.format}`;
  const notePart = form.note ? ` *(${form.note})*` : '';
  return `- **${label}** [${buttonLabel}](${url})${notePart}`;
}

// ============================================================================
// 1. INTERACTIVE UMAK GWA & LATIN HONORS CALCULATOR
// ============================================================================

interface ParsedGradeEntry {
  grade: number;
  units: number;
  weighted: boolean;
}

const VALID_UMAK_GRADE_MIN = 1.0;
const VALID_UMAK_GRADE_MAX = 5.0;

function isPlausibleUmakGrade(val: number): boolean {
  return Number.isFinite(val) && val >= VALID_UMAK_GRADE_MIN && val <= VALID_UMAK_GRADE_MAX;
}

function parseGradesFromText(query: string): ParsedGradeEntry[] {
  const entries: ParsedGradeEntry[] = [];
  const consumedSpans: Array<[number, number]> = [];

  const markSpan = (start: number, end: number) => {
    consumedSpans.push([start, end]);
  };
  const isConsumed = (index: number) =>
    consumedSpans.some(([s, e]) => index >= s && index < e);

  // Pattern A: "1.5 (3 units)", "1.25 (3)", "1.75 - 3 units", "1.50 x 3", "1.5 * 3u"
  const weightedRegex =
    /\b([1-5](?:\.\d{1,2})?)\s*(?:\(\s*(\d+(?:\.\d+)?)\s*(?:units?|unit|u|hrs?)?\s*\)|(?:x|\*|×|@)\s*(\d+(?:\.\d+)?)\s*(?:units?|unit|u)?\b|(?:with|for|-|:)\s*(\d+(?:\.\d+)?)\s*(?:units?|unit|u)\b)/gi;
  for (const m of query.matchAll(weightedRegex)) {
    const grade = Number.parseFloat(m[1]);
    const units = Number.parseFloat(m[2] || m[3] || m[4]);
    if (isPlausibleUmakGrade(grade) && Number.isFinite(units) && units > 0 && units <= 15) {
      entries.push({ grade, units, weighted: true });
      if (m.index !== undefined) {
        markSpan(m.index, m.index + m[0].length);
      }
    }
  }

  // Pattern B: "3 units: 1.5" or "3u 1.25"
  const reverseWeightedRegex =
    /\b(\d+(?:\.\d+)?)\s*(?:units?|unit|u)\s*(?:=|:|-|is|of)?\s*([1-5](?:\.\d{1,2})?)\b/gi;
  for (const m of query.matchAll(reverseWeightedRegex)) {
    if (m.index !== undefined && isConsumed(m.index)) continue;
    const units = Number.parseFloat(m[1]);
    const grade = Number.parseFloat(m[2]);
    if (isPlausibleUmakGrade(grade) && Number.isFinite(units) && units > 0 && units <= 15) {
      entries.push({ grade, units, weighted: true });
      if (m.index !== undefined) {
        markSpan(m.index, m.index + m[0].length);
      }
    }
  }

  // Pattern C: plain grade list when user writes e.g. "compute gwa 1.25 1.5 1.75 2.0"
  if (entries.length === 0) {
    const plainGrades = query.match(/\b([1-5]\.\d{1,2})\b/g) ?? [];
    for (const raw of plainGrades) {
      const grade = Number.parseFloat(raw);
      if (isPlausibleUmakGrade(grade)) {
        entries.push({ grade, units: 3, weighted: false });
      }
    }
  }

  return entries;
}

export function tryHandleGwaCalculation(
  query: string,
  isFil: boolean
): HeronQuickReply | null {
  const lower = query.toLowerCase();
  const hasGwaIntent =
    /\b(gwa|gpa|average|grade|grades|grado|compute|calculate|kwenta|kalkula|honors|cum\s*laude|dean'?s?\s*list)\b/i.test(
      lower
    );
  if (!hasGwaIntent) return null;

  // Avoid catching form codes like "CLP-QF-06" or dates like "2025"
  const entries = parseGradesFromText(query);
  if (entries.length < 2) return null;

  const isWeighted = entries.some((e) => e.weighted);
  const totalUnits = entries.reduce((sum, e) => sum + e.units, 0);
  const weightedSum = entries.reduce((sum, e) => sum + e.grade * e.units, 0);
  const gwa = weightedSum / totalUnits;
  const gwa2 = gwa.toFixed(2);
  const gwa4 = gwa.toFixed(4);

  const hasFailing = entries.some((e) => e.grade > 3.0);
  const bestGrade = Math.min(...entries.map((e) => e.grade)).toFixed(2);
  const lowestGrade = Math.max(...entries.map((e) => e.grade)).toFixed(2);

  let standingEn: string;
  let standingFil: string;

  if (hasFailing) {
    standingEn = 'Contains a failing grade (> 3.00) — check retake/retention rules with your College Adviser.';
    standingFil = 'May failing grade (> 3.00) — makipag-ugnayan sa iyong College Adviser para sa retake/retention rules.';
  } else if (gwa <= 1.2) {
    standingEn = "Summa Cum Laude / President's & Dean's List range (subject to no low-grade & residency rules in the UMak Student Handbook).";
    standingFil = "Pasok sa Summa Cum Laude / Dean's List range (depende sa residency at grade-floor rules sa UMak Student Handbook).";
  } else if (gwa <= 1.45) {
    standingEn = "Magna Cum Laude / Dean's List range (subject to UMak Student Handbook residency & grade-floor policies).";
    standingFil = "Pasok sa Magna Cum Laude / Dean's List range (depende sa residency at grade-floor rules sa UMak Student Handbook).";
  } else if (gwa <= 1.75) {
    standingEn = "Cum Laude / Dean's List range (verify exact college cutoffs and unit load in the Student Handbook).";
    standingFil = "Pasok sa Cum Laude / Dean's List range (i-verify ang eksaktong cutoff at unit load sa Student Handbook).";
  } else if (gwa <= 3.0) {
    standingEn = 'Good / Passing Academic Standing.';
    standingFil = 'Good / Passing Academic Standing.';
  } else {
    standingEn = 'Below standard passing threshold — consult your College Adviser promptly.';
    standingFil = 'Mas mababa sa passing threshold — kumonsulta agad sa iyong College Adviser.';
  }

  const breakdown = entries
    .map((e, idx) =>
      isWeighted
        ? `Subject ${idx + 1}: \`${e.grade.toFixed(2)}\` × ${e.units}u`
        : `Subject ${idx + 1}: \`${e.grade.toFixed(2)}\``
    )
    .join(' · ');

  const text = isFil
    ? `**UMak GWA Computation Result**\n- **Computed GWA:** **\`${gwa2}\`** *(exact: \`${gwa4}\`)*\n- **Subjects Counted:** ${entries.length}${isWeighted ? ` (${totalUnits} total units)` : ' *(equal-unit average — maglagay ng units hal. `1.5 (3 units)` para sa weighted GWA)*'}\n- **Best / Lowest Grade:** \`${bestGrade}\` / \`${lowestGrade}\`\n- **Academic Standing Guide:** ${standingFil}\n- **Breakdown:** ${breakdown}\n- *Note:* I-verify palagi ang opisyal na grades mo sa [OLROG](https://umak.edu.ph/olrog) at honor rules sa [UMak Student Handbook](https://www.umak.edu.ph/student/student-handbook/).`
    : `**UMak GWA Computation Result**\n- **Computed GWA:** **\`${gwa2}\`** *(exact: \`${gwa4}\`)*\n- **Courses Counted:** ${entries.length}${isWeighted ? ` (${totalUnits} total units)` : ' *(equal-unit average — include units like `1.5 (3 units)` for weighted GWA)*'}\n- **Highest / Lowest Grade:** \`${bestGrade}\` / \`${lowestGrade}\`\n- **Academic Standing Guide:** ${standingEn}\n- **Breakdown:** ${breakdown}\n- *Verify:* Confirm official grades on [OLROG](https://umak.edu.ph/olrog) and exact honors criteria in the [UMak Student Handbook](https://www.umak.edu.ph/student/student-handbook/).`;

  return {
    text,
    intent: 'tool:gwa-calculator',
    followUps: isFil
      ? ['UMak Grading System', 'Paano makita ang grades sa OLROG?', 'Scholarships sa UMak']
      : ['UMak Grading System', 'How do I check my grades (OLROG)?', 'Scholarships & Grants'],
    confidence: 1,
  };
}

// ============================================================================
// 2. OFFICIAL UMAK EMAIL & REQUEST LETTER DRAFTER
// ============================================================================

export function tryHandleLetterOrEmailDraft(
  query: string,
  isFil: boolean,
  student?: HeronStudentContext
): HeronQuickReply | null {
  const lower = query.toLowerCase();

  const hasDraftVerb =
    /\b(draft|write|compose|create|make|generate|sample|template|format|gawan|gawa|gumawa|sulat|isulat|igawa|mag-?sulat)\b/i.test(
      lower
    );
  const hasDocNoun =
    /\b(email|e-?mail|letter|excuse|promissory|apology|appeal|endorsement|request\s+letter|loa\s+letter|shifting\s+letter|absence\s+letter|sulat|liham)\b/i.test(
      lower
    );
  const explicitLetterPhrase =
    /\b(excuse\s+letter|absence\s+letter|request\s+letter|apology\s+letter|shifting\s+letter|loa\s+letter|promissory\s+letter|appeal\s+letter|email\s+template)\b/i.test(
      lower
    );

  if (!explicitLetterPhrase && !(hasDraftVerb && hasDocNoun)) {
    return null;
  }

  const name = student?.studentName?.trim() || '[Your Full Name]';
  const num = student?.studentNumber?.trim() || '[Your Student Number]';
  const college = student?.college?.trim() || '[Your College / Institute]';
  const program = student?.program?.trim() || '[Your Course & Year/Section]';
  const year = student?.yearLevel?.trim() ? `, ${student.yearLevel.trim()}` : '';
  const email = student?.signedInGoogleEmail?.trim() || '[your.email@umak.edu.ph]';
  const today = new Date().toLocaleDateString('en-PH', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const signature = `Respectfully yours,\n${name}\nStudent No.: ${num}\n${program}${year}\n${college}\nEmail: ${email}`;

  // Determine specific letter/email type
  if (/\b(itc|password|reset|tbl|gmail|umak\s+email|account|locked|login)\b/i.test(lower)) {
    return {
      text:
        `**Ready-to-Send Email to UMak ITC Support**\n` +
        `- **To:** \`itc_support@umak.edu.ph\`\n` +
        `- **Subject:** \`UMak Account / Password Reset Request — ${num} (${name})\`\n\n` +
        `Dear UMak Information Technology Center (ITC) Support Team,\n\n` +
        `Good day! I am ${name} (Student No. ${num}), a student from the ${college} (${program}${year}). I am writing to respectfully request assistance in resetting/recovering access to my official UMak Google Account / TBL Hub / student portal credentials.\n\n` +
        `Here are my details for verification:\n` +
        `- Full Name: ${name}\n` +
        `- Student Number: ${num}\n` +
        `- College & Program: ${college} — ${program}${year}\n` +
        `- Contact Email: ${email}\n\n` +
        `I have attached a photo of my UMak Student ID / latest Certificate of Registration (COR) for identity verification. Thank you very much for your assistance.\n\n` +
        `${signature}\n\n` +
        `*(Tap **Copy** below to paste directly into Gmail!)*`,
      intent: 'tool:draft-email-itc',
      followUps: ['Forgot UMak email password (ITC)', 'How do I access TBL Hub?', 'All UMak offices'],
      confidence: 1,
    };
  }

  if (/\b(excuse|absent|absence|sick|medical|missed\s+class|missed\s+exam|special\s+exam)\b/i.test(lower)) {
    return {
      text:
        `**Ready-to-Send Excuse / Absence Letter (UMak)**\n` +
        `- **Date:** ${today}\n` +
        `- **Subject:** \`Excuse Letter — ${name} (${num})\`\n\n` +
        `Dear Prof. [Professor's Last Name],\n\n` +
        `Good day! I am ${name} (Student No. ${num}), from ${program}${year} (${college}), enrolled in your [Subject Code & Schedule] class.\n\n` +
        `I am writing to respectfully inform you that I was unable to attend class / take the exam on [Date(s)] due to [brief reason, e.g., medical illness / family emergency]. Attached herewith is my [Medical Certificate / supporting document] for your reference.\n\n` +
        `I humbly request your kind consideration to be excused and to be given the opportunity to make up for any missed quizzes, activities, or examinations at your convenience.\n\n` +
        `Thank you very much for your understanding.\n\n` +
        `${signature}\n\n` +
        `*(Tap **Copy** below to edit the bracketed details and send!)*`,
      intent: 'tool:draft-excuse-letter',
      followUps: ['Midterm & Special Exam policy', 'UMak Clinic & Medical Forms', 'Student Handbook'],
      confidence: 1,
    };
  }

  if (/\b(promissory|promi|tuition|balance|accounting|payment)\b/i.test(lower)) {
    return {
      text:
        `**Ready-to-Send Promissory Note Request Letter (UMak Accounting)**\n` +
        `- **To:** \`accounting@umak.edu.ph\` (UMak Accounting Office)\n` +
        `- **Date:** ${today}\n` +
        `- **Subject:** \`Promissory Note Request — ${num} (${name})\`\n\n` +
        `To the Head of the Accounting Office,\nUniversity of Makati\n\n` +
        `Good day! I am ${name} (Student No. ${num}), currently enrolled in ${program}${year} under the ${college}.\n\n` +
        `I am respectfully requesting approval for a Promissory Note for my remaining tuition/assessment balance of Php [Amount] for [1st/2nd Semester, AY ____-____] due to [brief financial reason]. I commit to settling the balance on or before [Target Payment Date] via UMak Scan to Pay.\n\n` +
        `Attached are my latest assessment/COR and a valid ID of my parent/guardian for your review. Thank you for your kind consideration.\n\n` +
        `${signature}\n\n` +
        `- **Accounting Office:** \`accounting@umak.edu.ph\` · Tel: \`8882-0684\` · [Guidelines](https://www.umak.edu.ph/?p=3808)`,
      intent: 'tool:draft-promissory-letter',
      followUps: ['What are Scan to Pay hours?', 'Promissory Note guidelines', 'Accounting Office contact'],
      confidence: 1,
    };
  }

  if (/\b(loa|leave\s+of\s+absence)\b/i.test(lower)) {
    const loaForm = UMAK_DOWNLOADABLE_FORMS.find((f) => f.id === 'registrar-loa-2025');
    const loaLink = loaForm ? resolveHeronFormUrl(loaForm, student?.signedInGoogleEmail) : UMAK_STUDENT_FORMS_URL;
    return {
      text:
        `**Ready-to-Send Leave of Absence (LOA) Request Letter**\n` +
        `- **To:** The College Dean (${college}) & Office of the University Registrar (\`registrar@umak.edu.ph\`)\n` +
        `- **Date:** ${today}\n` +
        `- **Subject:** \`Application for Leave of Absence (LOA) — ${num} (${name})\`\n\n` +
        `Dear Dean [Dean's Name] and University Registrar,\n\n` +
        `Good day! I am ${name} (Student No. ${num}), a ${program}${year} student under the ${college}. I am writing to formally request a Leave of Absence (LOA) for [Semester & Academic Year] due to [state reason, e.g., health/work/personal reasons].\n\n` +
        `I intend to return and resume my studies in [Intended Return Semester/AY]. Attached is my accomplished Leave of Absence (LOA) Form (2025) for your endorsement and approval.\n\n` +
        `${signature}\n\n` +
        `- **Direct Form Link:** [Download Leave of Absence (LOA) Form (2025)](${loaLink})`,
      intent: 'tool:draft-loa-letter',
      followUps: ['Leave of Absence (LOA) Form (2025)', 'Registrar OLTRA', 'How to return as a returnee?'],
      confidence: 1,
    };
  }

  if (/\b(inc|incomplete|completion)\b/i.test(lower)) {
    const incForm = UMAK_DOWNLOADABLE_FORMS.find((f) => f.id === 'registrar-inc-completion');
    const incLink = incForm ? resolveHeronFormUrl(incForm, student?.signedInGoogleEmail) : UMAK_STUDENT_FORMS_URL;
    return {
      text:
        `**Ready-to-Send INC Grade Completion Request Email**\n` +
        `- **To:** Prof. [Professor's Name] (cc: College Dean)\n` +
        `- **Subject:** \`INC Grade Completion Request — ${name} (${num}) — [Subject Code]\`\n\n` +
        `Dear Prof. [Professor's Last Name],\n\n` +
        `Good day! I am ${name} (Student No. ${num}), from ${program}${year} (${college}). I took your [Subject Code & Title] class during [Semester & AY] and received an Incomplete (INC) mark.\n\n` +
        `I have now completed the remaining requirement(s): [list requirement(s)] and respectfully request your review and signature on my **INC Grade Completion Form (UMak-UR-QF-16)** so I may submit it to our College Dean and the Office of the University Registrar.\n\n` +
        `Please let me know your preferred schedule or submission instructions. Thank you very much!\n\n` +
        `${signature}\n\n` +
        `- **Direct Form Link:** [Download INC Grade Completion Form (UMak-UR-QF-16)](${incLink})`,
      intent: 'tool:draft-inc-letter',
      followUps: ['INC Grade Completion Form (UMak-UR-QF-16)', 'How do I check my grades (OLROG)?'],
      confidence: 1,
    };
  }

  if (/\b(shift|shifting|change\s+course|change\s+program)\b/i.test(lower)) {
    return {
      text:
        `**Ready-to-Send Course / College Shifting Request Letter**\n` +
        `- **To:** The Dean of ${college} & The Dean of [Target College]\n` +
        `- **Date:** ${today}\n` +
        `- **Subject:** \`Request to Shift Program — ${name} (${num})\`\n\n` +
        `Dear Deans,\n\n` +
        `Good day! I am ${name} (Student No. ${num}), currently enrolled in ${program}${year} under the ${college}. I am writing to formally request permission to shift to **[Target Program & College]** effective [Target Semester & AY].\n\n` +
        `[Briefly explain your motivation and academic readiness for the target program.] Attached are my latest OLROG grade summary and COR for your evaluation.\n\n` +
        `Thank you very much for your time and favorable consideration.\n\n` +
        `${signature}`,
      intent: 'tool:draft-shifting-letter',
      followUps: ['How to shift course at UMak?', 'List all UMak colleges', 'Registrar OLTRA'],
      confidence: 1,
    };
  }

  if (/\b(ojt|internship|clp|moa|endorsement|practicum)\b/i.test(lower)) {
    const qf06 = UMAK_DOWNLOADABLE_FORMS.find((f) => f.id === 'clp-qf-06');
    const qf06Link = qf06 ? resolveHeronFormUrl(qf06, student?.signedInGoogleEmail) : UMAK_CLP_FORMS_URL;
    return {
      text:
        `**Ready-to-Send OJT / Internship Email to CLP**\n` +
        `- **To:** \`${CLP_OFFICE_INFO.email}\` (${CLP_OFFICE_INFO.name})\n` +
        `- **Subject:** \`Internship / MOA Inquiry — ${name} (${num}) — ${college}\`\n\n` +
        `Dear Center for Linkages and Placement (CLP) Team,\n\n` +
        `Good day! I am ${name} (Student No. ${num}), a ${program}${year} student from the ${college}. I am writing regarding my upcoming OJT/Internship deployment at **[Host Training Establishment Name]**.\n\n` +
        `I would like to respectfully inquire / submit our [MOA Review / Pre-Deployment Endorsement / CLP-QF-06] documents for your review and guidance. Please let me know if any additional documents are required.\n\n` +
        `Thank you very much!\n\n` +
        `${signature}\n\n` +
        `- **CLP Office:** ${CLP_OFFICE_INFO.address} · Tel: \`${CLP_OFFICE_INFO.telephone}\`\n` +
        `- **Key Form:** [CLP-QF-06 Internship Endorsement & Approval Form](${qf06Link})`,
      intent: 'tool:draft-clp-email',
      followUps: ['Show all CLP / OJT forms', 'CLP-QF-05 Internship MOA Template', 'OJT Pre-Deployment Checklist'],
      confidence: 1,
    };
  }

  if (/\b(scholarship|scholar|cas|tuition\s+exemption|grant|financial\s+aid)\b/i.test(lower)) {
    return {
      text:
        `**Ready-to-Send Scholarship / Grant Inquiry Email (UMak CAS)**\n` +
        `- **To:** \`cas@umak.edu.ph\` (Center for Admission & Scholarship)\n` +
        `- **Subject:** \`Scholarship / Tuition Exemption Inquiry — ${name} (${num})\`\n\n` +
        `Dear Center for Admission and Scholarship (CAS),\n\n` +
        `Good day! I am ${name} (Student No. ${num}), a ${program}${year} student under the ${college}. I am respectfully inquiring about the application requirements, qualifications, and schedule for [UMak Academic Scholarship / CHED UniFAST / Makati Tuition Exemption] for [Semester & AY].\n\n` +
        `I would greatly appreciate your guidance on the documents I need to prepare. Thank you very much!\n\n` +
        `${signature}`,
      intent: 'tool:draft-scholarship-email',
      followUps: ['Scholarships (CHED / DOST / Makati)', 'Fees & Tuition FAQ', 'Residency Verification Form (RVF)'],
      confidence: 1,
    };
  }

  // General UMak Office / Registrar Email Template
  return {
    text:
      (isFil
        ? `**Ready-to-Send Official UMak Request / Inquiry Email**\n`
        : `**Ready-to-Send Official UMak Request / Inquiry Email**\n`) +
      `- **To:** \`registrar@umak.edu.ph\` *(or \`info@umak.edu.ph\` / target office email)*\n` +
      `- **Date:** ${today}\n` +
      `- **Subject:** \`Student Request / Inquiry — ${num} (${name})\`\n\n` +
      `Dear Sir/Madam,\n\n` +
      `Good day! I am ${name} (Student No. ${num}), a ${program}${year} student from the ${college} at the University of Makati.\n\n` +
      `I am writing to respectfully request assistance regarding [state your request clearly, e.g., TOR/COR request, enrollment concern, or clearance]. Attached are my Student ID / latest COR for verification.\n\n` +
      `Thank you very much for your time and assistance.\n\n` +
      `${signature}\n\n` +
      `*(Need a specific letter? Ask me to draft an **excuse letter**, **ITC password reset email**, **promissory note**, **LOA letter**, **INC completion email**, **shifting letter**, or **OJT/CLP email**!)*`,
    intent: 'tool:draft-general-email',
    followUps: [
      'Draft an excuse letter for absence',
      'Draft an email to ITC for password reset',
      'Draft a promissory note request letter',
    ],
    confidence: 1,
  };
}

// ============================================================================
// 3. PERSONALIZED STUDENT PROFILE HELPER ("What's my student number / profile?")
// ============================================================================

export function tryHandleMyProfileQuery(
  query: string,
  isFil: boolean,
  student?: HeronStudentContext
): HeronQuickReply | null {
  const lower = query.toLowerCase();
  const isMyInfoQuery =
    /\b(what(?:'s|\s+is)\s+my\s+(student\s+number|id\s+number|college|program|course|email|google\s+account|profile|name)|who\s+am\s+i|my\s+umak\s+profile|show\s+my\s+profile|ano\s+(?:ang\s+)?(?:student\s+number|course|college|email)\s+ko)\b/i.test(
      lower
    );
  if (!isMyInfoQuery || !student) return null;

  const lines = [
    isFil ? `**Iyong UMak One Student Profile:**` : `**Your UMak One Student Profile:**`,
    `- **Name:** ${student.studentName || 'Not set yet'}`,
    `- **Student Number:** \`${student.studentNumber || 'Not set'}\``,
    `- **College:** ${student.college || 'Not set'}`,
    `- **Program & Year:** ${student.program || 'Not set'}${student.yearLevel ? ` (${student.yearLevel})` : ''}`,
    `- **Connected Google Account:** ${
      student.signedInGoogleEmail
        ? `\`${student.signedInGoogleEmail}\` *(auto-used for Google Drive forms & Google services)*`
        : 'Offline Student Mode *(Sign in with Google on Profile to auto-route Google forms & services)*'
    }`,
    isFil
      ? `\nPuwede mong i-edit ito o i-setup ang Digital ID mo sa **Home → Setup Digital ID** o sa **Profile** tab.`
      : `\nYou can update your profile or customize your Digital ID anytime from **Home → Setup Digital ID** or the **Profile** tab.`,
  ];

  return {
    text: lines.join('\n'),
    intent: 'tool:my-profile',
    followUps: ['Draft an email to ITC for password reset', 'Show all downloadable UMak forms', 'Virtual School ID Studio'],
    confidence: 1,
  };
}

// ============================================================================
// 4. ALL 35 UMAK DOWNLOADABLE FORMS RESOLVER (DIRECT GOOGLE DRIVE / DOCS / PDF)
// ============================================================================

const FORM_CODE_REGEX = /\b(clp-qf-0?\d{2}|umak-ur-qf-16|umak-nda|erar|rvf|loa-2025)\b/i;

function scoreFormMatch(form: UmakDownloadableForm, normalizedQuery: string, tokens: string[]): number {
  let score = 0;
  const codeLower = form.code?.toLowerCase();
  const titleLower = form.title.toLowerCase();

  if (codeLower && normalizedQuery.includes(codeLower)) {
    score += 120;
  }
  if (normalizedQuery.includes(titleLower)) {
    score += 95;
  }
  for (const kw of form.matchKeywords) {
    const k = kw.toLowerCase();
    if (k.length >= 3 && normalizedQuery.includes(k)) {
      score += 55;
    }
  }
  const haystack = `${form.code ?? ''} ${form.title} ${form.note ?? ''} ${form.groupLabel}`.toLowerCase();
  for (const t of tokens) {
    if (t.length < 3) continue;
    if (['form', 'forms', 'link', 'download', 'pdf', 'umak', 'give', 'where', 'send', 'get', 'open', 'view', 'please'].includes(t)) {
      continue;
    }
    if (haystack.includes(t)) {
      score += 12;
    }
  }
  return score;
}

export function tryHandleDownloadableFormQuery(
  rawQuery: string,
  isFil: boolean,
  signedInGoogleEmail?: string | null
): HeronQuickReply | null {
  const normalized = rawQuery.toLowerCase().replace(/[^a-z0-9-\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const tokens = normalized.split(' ').filter(Boolean);

  // 4A. Exact official form code match (e.g. CLP-QF-06, UMak-UR-QF-16, ERAR, UMAK-NDA)
  const codeMatch = normalized.match(FORM_CODE_REGEX);
  if (codeMatch) {
    const rawCode = codeMatch[1].toLowerCase();
    // Skip bare 'rvf' if user is asking about residency policy broadly — wait, RVF form itself is awesome to return directly!
    const exactForm = UMAK_DOWNLOADABLE_FORMS.find(
      (f) =>
        f.code?.toLowerCase() === rawCode ||
        f.id.toLowerCase() === rawCode ||
        f.matchKeywords.some((k) => k.toLowerCase() === rawCode)
    );
    if (exactForm) {
      const url = resolveHeronFormUrl(exactForm, signedInGoogleEmail);
      const label = exactForm.code ? `${exactForm.code} — ${exactForm.title}` : exactForm.title;
      const steps = exactForm.instructions.map((s, idx) => `- ${idx + 1}. ${s}`).join('\n');
      const extraLines: string[] = [];
      if (exactForm.note) extraLines.push(`- **Note:** ${exactForm.note}`);
      if (exactForm.importantNotice) extraLines.push(`- **Important:** ${exactForm.importantNotice}`);
      if (exactForm.contactEmail) extraLines.push(`- **Submit / Contact:** \`${exactForm.contactEmail}\`${exactForm.contactPhone ? ` · Tel: \`${exactForm.contactPhone}\`` : ''}`);
      if (exactForm.requiresUmakGmail) {
        extraLines.push(
          signedInGoogleEmail
            ? `- **Google Account:** Auto-linked to \`${signedInGoogleEmail}\` (click *FILE → Make a copy or Download* if Google Doc).`
            : `- **Tip:** Sign in with your \`@umak.edu.ph\` Gmail and click *FILE → Make a copy or Download*.`
        );
      }
      return {
        text:
          `**${label}** (${exactForm.format})\n` +
          `- **Direct Download / View:** [Open ${label}](${url})\n` +
          `- **Office:** ${exactForm.office}\n` +
          `${extraLines.join('\n')}\n` +
          `${isFil ? '**Mga Hakbang:**' : '**How to Accomplish:**'}\n${steps}`,
        intent: `form:${exactForm.id}`,
        followUps: ['Show all downloadable UMak forms', 'Show all CLP / OJT forms', 'Show all Clinic forms'],
        confidence: 1,
      };
    }
  }

  // 4B. Group / Category Form Requests
  const asksForForms =
    /\b(form|forms|slip|slips|template|templates|download|downloadable|gdrive|drive\s+link|pdf|flowchart|flowcharts|tally\s+sheet|moa\s+template|endorsement|nda|consent\s+and\s+agreement|rating\s+form|evaluation\s+form)\b/i.test(
      normalized
    );

  // Do NOT hijack "Where do I send the Medical Form?" because existing test expects
  // medical-form intent with DISCLOSURE-OF-MEDICAL-CONDITION.pdf + medical.requirements@umak.edu.ph
  // UNLESS we include both — actually let's check if user specifically asks for "medical and dental form" or "medical referral slip"
  if (
    /\b(medical\s+and\s+dental|medical\s+referral\s+slip|referral\s+slip|clinic\s+forms|all\s+clinic\s+forms)\b/i.test(
      normalized
    )
  ) {
    const clinicForms = UMAK_DOWNLOADABLE_FORMS.filter((f) => f.group === 'clinic');
    // Check if user requested a specific clinic form (e.g., Grade 11, Law, Nursing, First Year, Medical & Dental)
    const specificClinic = clinicForms
      .map((f) => ({ form: f, score: scoreFormMatch(f, normalized, tokens) }))
      .sort((a, b) => b.score - a.score);

    if (
      specificClinic[0] &&
      specificClinic[0].score >= 55 &&
      !/\b(all\s+clinic|clinic\s+forms|referral\s+slips)\b/i.test(normalized)
    ) {
      const f = specificClinic[0].form;
      const url = resolveHeronFormUrl(f, signedInGoogleEmail);
      const steps = f.instructions.map((s, i) => `- ${i + 1}. ${s}`).join('\n');
      return {
        text:
          `**${f.title}** (${f.format})\n` +
          `- **Direct Link:** [Open ${f.title}](${url})\n` +
          (f.note ? `- **Note:** ${f.note}\n` : '') +
          `- **Clinic Email:** \`medical.requirements@umak.edu.ph\`\n` +
          `${isFil ? '**Mga Hakbang:**' : '**Instructions:**'}\n${steps}\n` +
          `- **Also available:** [Medical Condition Disclosure Form (PDF)](https://umak.edu.ph/assets/pdf/DISCLOSURE-OF-MEDICAL-CONDITION.pdf)`,
        intent: `form:${f.id}`,
        followUps: ['Show all Clinic forms', 'Show all Registrar forms', 'Campus Clinic & Guidance'],
        confidence: 0.98,
      };
    }

    const list = clinicForms.map((f) => formatFormBullet(f, signedInGoogleEmail)).join('\n');
    return {
      text: isFil
        ? `**UMak Clinic Downloadable Forms (Direct Links):**\n${list}\n\n- **Submit / Inquiries:** \`medical.requirements@umak.edu.ph\`\n- **Tip:** I-print nang back-to-back sa long bond paper ang Medical and Dental Form.`
        : `**UMak Clinic Downloadable Forms (Direct Links):**\n${list}\n\n- **Submit / Inquiries:** \`medical.requirements@umak.edu.ph\`\n- **Official Page:** [UMak Student Forms](${UMAK_STUDENT_FORMS_URL})`,
      intent: 'forms:clinic',
      followUps: ['Show all Registrar forms', 'Show all CLP / OJT forms', 'Campus Clinic & Guidance'],
      confidence: 0.96,
    };
  }

  if (
    asksForForms &&
    /\b(registrar\s+forms|all\s+registrar\s+forms|inc\s+(?:grade\s+)?completion\s+form|loa\s+form|leave\s+of\s+absence\s+form|erar\s+form)\b/i.test(
      normalized
    )
  ) {
    const regForms = UMAK_DOWNLOADABLE_FORMS.filter((f) => f.group === 'registrar');
    const ranked = regForms
      .map((f) => ({ form: f, score: scoreFormMatch(f, normalized, tokens) }))
      .sort((a, b) => b.score - a.score);

    if (ranked[0] && ranked[0].score >= 55 && !/\b(registrar\s+forms|all\s+registrar)\b/i.test(normalized)) {
      const f = ranked[0].form;
      const url = resolveHeronFormUrl(f, signedInGoogleEmail);
      const label = f.code ? `${f.code} — ${f.title}` : f.title;
      const steps = f.instructions.map((s, i) => `- ${i + 1}. ${s}`).join('\n');
      return {
        text:
          `**${label}** (${f.format})\n` +
          `- **Direct Link:** [Open ${label}](${url})\n` +
          (f.note ? `- **Note:** ${f.note}\n` : '') +
          `- **Office:** ${f.office} (\`registrar@umak.edu.ph\`)\n` +
          `${isFil ? '**Mga Hakbang:**' : '**Instructions:**'}\n${steps}`,
        intent: `form:${f.id}`,
        followUps: ['Show all Registrar forms', 'Registrar OLTRA', 'Draft an LOA request letter'],
        confidence: 0.98,
      };
    }

    const list = regForms.map((f) => formatFormBullet(f, signedInGoogleEmail)).join('\n');
    return {
      text: isFil
        ? `**Office of the University Registrar — Downloadable Forms:**\n${list}\n\n- **Appointment Portal:** [Registrar OLTRA](https://umak.edu.ph/appointment) · \`registrar@umak.edu.ph\``
        : `**Office of the University Registrar — Downloadable Forms:**\n${list}\n\n- **Book Appointment:** [Registrar OLTRA](https://umak.edu.ph/appointment) · \`registrar@umak.edu.ph\``,
      intent: 'forms:registrar',
      followUps: ['How do I request a TOR?', 'Show all Clinic forms', 'Show all CLP / OJT forms'],
      confidence: 0.96,
    };
  }

  if (
    /\b(clp\s+forms|ojt\s+forms|internship\s+forms|all\s+clp|all\s+ojt|pre-?deployment\s+forms|post-?deployment\s+forms|moa\s+forms|clp\s+flowcharts?)\b/i.test(
      normalized
    )
  ) {
    let subset = UMAK_DOWNLOADABLE_FORMS.filter((f) => f.group.startsWith('clp-'));
    let heading = 'UMak CLP / OJT Internship Forms (Direct Google Drive & Docs Links)';
    if (/\bpre-?deployment\b/i.test(normalized)) {
      subset = UMAK_DOWNLOADABLE_FORMS.filter((f) => f.group === 'clp-pre');
      heading = 'CLP Pre-Deployment OJT Forms';
    } else if (/\bpost-?deployment\b/i.test(normalized)) {
      subset = UMAK_DOWNLOADABLE_FORMS.filter((f) => f.group === 'clp-post');
      heading = 'CLP Post-Deployment OJT Forms';
    } else if (/\bmoa\b/i.test(normalized)) {
      subset = UMAK_DOWNLOADABLE_FORMS.filter((f) => f.group === 'clp-moa');
      heading = 'CLP Internship MOA Forms';
    } else if (/\bflowchart/i.test(normalized)) {
      subset = UMAK_DOWNLOADABLE_FORMS.filter((f) => f.group === 'clp-flowcharts');
      heading = 'CLP Internship Process Flowcharts';
    }

    const list = subset.slice(0, 12).map((f) => formatFormBullet(f, signedInGoogleEmail)).join('\n');
    const moreNote =
      subset.length > 12
        ? `\n- *Showing top 12 of ${subset.length} CLP forms — ask me for any code like \`CLP-QF-06\`, \`CLP-QF-10\`, \`CLP-QF-14\`, or open **Services → Forms** for all 35 forms!*`
        : '';

    return {
      text:
        `**${heading}:**\n${list}${moreNote}\n\n` +
        `- **CLP Office:** ${CLP_OFFICE_INFO.address}\n` +
        `- **Contact:** \`${CLP_OFFICE_INFO.email}\` · Tel: \`${CLP_OFFICE_INFO.telephone}\` · [Official CLP Page](${UMAK_CLP_FORMS_URL})`,
      intent: 'forms:clp',
      followUps: ['CLP-QF-06 Endorsement Form', 'CLP-QF-05 Internship MOA Template', 'OJT Pre-Deployment Checklist'],
      confidence: 0.96,
    };
  }

  // 4C. Specific individual form search across all 35 forms
  if (asksForForms) {
    const scored = UMAK_DOWNLOADABLE_FORMS.map((f) => ({
      form: f,
      score: scoreFormMatch(f, normalized, tokens),
    }))
      .filter((item) => item.score >= 42)
      .sort((a, b) => b.score - a.score);

    if (scored.length > 0) {
      const top = scored[0].form;
      const url = resolveHeronFormUrl(top, signedInGoogleEmail);
      const label = top.code ? `${top.code} — ${top.title}` : top.title;
      const steps = top.instructions.map((s, i) => `- ${i + 1}. ${s}`).join('\n');
      const related = scored
        .slice(1, 4)
        .map(({ form }) => formatFormBullet(form, signedInGoogleEmail))
        .join('\n');

      return {
        text:
          `**${label}** (${top.format})\n` +
          `- **Direct Download / View:** [Open ${label}](${url})\n` +
          `- **Office:** ${top.office}${top.contactEmail ? ` (\`${top.contactEmail}\`)` : ''}\n` +
          (top.note ? `- **Note:** ${top.note}\n` : '') +
          (top.importantNotice ? `- **Important:** ${top.importantNotice}\n` : '') +
          `${isFil ? '**Mga Hakbang:**' : '**How to Use:**'}\n${steps}` +
          (related ? `\n\n**Related Forms:**\n${related}` : ''),
        intent: `form:${top.id}`,
        followUps: ['Show all downloadable UMak forms', 'Show all Clinic forms', 'Show all CLP / OJT forms'],
        confidence: Math.min(1, scored[0].score / 70),
      };
    }
  }

  return null;
}

// ============================================================================
// 5. DEEP UMAK ENCYCLOPEDIA & EXTRA INTENTS
// ============================================================================

export const EXTRA_UMAK_INTENTS: ExtraKnowledgeIntent[] = [
  {
    id: 'umak-history-identity',
    phrases: [
      'history of umak', 'when was umak founded', 'umak history', 'who founded umak',
      'umak motto', 'umak mascot', 'why herons', 'what is a heron', 'umak colors',
      'umak hymn', 'alma mater', 'kelan tinatag ang umak', 'kasaysayan ng umak',
      'makati polytechnic', 'pamantasan ng makati',
    ],
    keywords: ['history', 'founded', '1972', 'mpcc', 'motto', 'mascot', 'heron', 'herons', 'hymn', 'alma', 'mater', 'seal', 'kasaysayan'],
    requiredAny: ['history', 'founded', '1972', 'mpcc', 'motto', 'mascot', 'hymn', 'alma', 'kasaysayan'],
    respond: ({ isFil }) => ({
      text: isFil
        ? `**Kasaysayan, Motto & Identity ng University of Makati (UMak):**\n- **Itinatag (1972):** Nagsimula bilang *Makati Polytechnic Community College (MPCC)* noong 1972 -> naging *Makati College* (1987) -> *Pamantasan ng Makati* (1990) -> at opisyal na **University of Makati (UMak)** noong 2002.\n- **Uri ng Unibersidad:** Locally funded public university ng City Government of Makati at kinikilala ng **CHED**.\n- **Motto:** *Aim High, UMak!* (at *Rise, Shine, UMak!*)\n- **Mascot & Kulay:** **The UMak Herons** — sumisimbolo ng grace, focus, at paglipad nang mataas; **Royal Blue & Gold**.\n- **Opisyal na Website:** [umak.edu.ph](${CAMPUS_INFO.websiteUrl})`
        : `**History, Motto & Identity of the University of Makati (UMak):**\n- **Founded in 1972:** Established as *Makati Polytechnic Community College (MPCC)* -> became *Makati College* (1987) -> *Pamantasan ng Makati* (1990) -> officially renamed **University of Makati (UMak)** in 2002.\n- **Status:** Locally funded public university supported by the City Government of Makati and recognized by **CHED**.\n- **Motto & Spirit:** *Aim High, UMak!* · *Rise, Shine, UMak!*\n- **Mascot & Colors:** **The UMak Herons** — wearing **Royal Blue & Gold**.\n- **Official Website:** [umak.edu.ph](${CAMPUS_INFO.websiteUrl})`,
      followUps: ["What is UMak's vision and mission?", 'List all UMak colleges', 'UMak campus address'],
    }),
  },
  {
    id: 'umak-vision-mission',
    phrases: [
      'umak vision', 'umak mission', 'vision and mission of umak', 'umak core values',
      'core values of umak', 'vision mission', 'ano ang vision at mission ng umak',
    ],
    keywords: ['vision', 'mission', 'values', 'core', 'philosophy', 'mandate'],
    requiredAny: ['vision', 'mission', 'values'],
    respond: ({ isFil }) => ({
      text: isFil
        ? `**University of Makati — Vision, Mission & Core Values:**\n- **Vision:** Maging nangungunang locally funded university na naghuhubog ng globally competitive, ethically grounded, at socially responsible na mga lider at propesyonal.\n- **Mission:** Magbigay ng abot-kaya, inklusibo, at de-kalidad na edukasyon, pananaliksik, at serbisyong pangkomunidad para sa mga Makatizen at mag-aaral.\n- **Core Pillars:** Academic Excellence, Integrity, Innovation, Inclusivity, at Community Service (*Aim High, UMak!*).\n- **Opisyal na Sanggunian:** Basahin ang buong charter at statements sa [UMak Official Website](${CAMPUS_INFO.websiteUrl}) at [Student Handbook](https://www.umak.edu.ph/student/student-handbook/).`
        : `**University of Makati — Vision, Mission & Core Values:**\n- **Vision:** To be a premier locally funded university developing globally competitive, innovative, and socially responsible leaders and professionals.\n- **Mission:** To provide accessible, inclusive, and high-quality higher education, research, and community extension for Makatizens and learners.\n- **Core Values:** Excellence, Integrity, Innovation, Service, and Inclusivity (*Aim High, UMak!*).\n- **Official Reference:** View full institutional statements on [umak.edu.ph](${CAMPUS_INFO.websiteUrl}) and the [UMak Student Handbook](https://www.umak.edu.ph/student/student-handbook/).`,
      followUps: ['When was UMak founded?', 'Student Handbook', 'List all UMak colleges'],
    }),
  },
  {
    id: 'college-ccis',
    phrases: [
      'ccis', 'college of computing and information sciences', 'tell me about ccis',
      'what is ccis', 'ccis courses', 'ccis programs', 'ano ang ccis sa umak',
      'application development', 'social computing', 'information technology umak',
    ],
    keywords: ['ccis', 'computing', 'information', 'bsit', 'bscs', 'bsis', 'appdev', 'cybersecurity'],
    requiredAny: ['ccis', 'computing', 'bsit', 'bsis'],
    respond: ({ isFil }) => ({
      text: isFil
        ? `**CCIS — College of Computing and Information Sciences** *(dating CCS)*\n- **Lokasyon:** Health & Physical Science Building (HPSB), University of Makati\n- **Mga Programa:** **BS Computer Science** (Application Development / Computational & Data Sciences), **BS Information Technology** (Information & Network Security / Systems), at **BS Information Systems** / Computing tracks.\n- **Student Resources:** Buksan ang [TBL Hub](https://tbl.umak.edu.ph/) para sa lab modules, [OLEA](https://umak.edu.ph/olea) para sa enlistment, at **CLP OJT Forms** para sa computing internship.\n- **Opisyal na Website:** [UMak Program Offerings](${CAMPUS_INFO.websiteUrl})`
        : `**CCIS — College of Computing and Information Sciences** *(formerly CCS)*\n- **Location:** Health & Physical Science Building (HPSB), University of Makati\n- **Programs:** **BS Computer Science** (Application Development & Computational tracks), **BS Information Technology** (Information & Network Security), and **BS Information Systems**.\n- **Key Portals:** Access lab courses via [TBL Hub](https://tbl.umak.edu.ph/), enlist via [OLEA](https://umak.edu.ph/olea), and get OJT documents in **CLP / OJT Forms**.\n- **Official Page:** [UMak Programs](${CAMPUS_INFO.websiteUrl})`,
      followUps: ['Show all CLP / OJT forms', 'How do I log in to OLEA?', 'List all UMak colleges'],
    }),
  },
  {
    id: 'college-extended-directory',
    phrases: [
      'school of law', 'does umak have school of law', 'umak law', 'juris doctor', 'cthm', 'tourism and hospitality',
      'cite', 'teacher education', 'education courses in umak', 'cgpp', 'governance and public policy',
      'political science umak', 'chk', 'human kinetics', 'ccse', 'engineering in umak', 'civil engineering',
      'college of science', 'psychology in umak', 'ccje', 'criminology', 'graduate school', 'masters in umak',
      'does umak have law', 'does umak have psychology', 'does umak have engineering',
    ],
    keywords: [
      'sol', 'law', 'juris', 'cthm', 'tourism', 'hospitality', 'cite', 'education', 'beed', 'bsed',
      'cgpp', 'governance', 'political', 'chk', 'kinetics', 'ccse', 'engineering', 'civil',
      'psychology', 'biology', 'ccje', 'criminology', 'graduate', 'masters', 'mba', 'mpa', 'phd',
    ],
    requiredAny: [
      'sol', 'law', 'juris', 'cthm', 'tourism', 'hospitality', 'cite', 'beed', 'bsed',
      'cgpp', 'governance', 'political', 'chk', 'kinetics', 'ccse', 'engineering', 'civil',
      'psychology', 'biology', 'ccje', 'criminology', 'graduate', 'masters', 'mba', 'mpa', 'phd',
    ],
    respond: ({ isFil, query, brainContext }) => {
      const lower = query.toLowerCase();
      const email = brainContext?.student?.signedInGoogleEmail;
      if (/\b(sol|law|juris)\b/i.test(lower)) {
        const lawSlip = UMAK_DOWNLOADABLE_FORMS.find((f) => f.id === 'clinic-referral-law');
        const lawSlipUrl = lawSlip ? resolveHeronFormUrl(lawSlip, email) : UMAK_STUDENT_FORMS_URL;
        return {
          text: isFil
            ? `**SOL — School of Law (University of Makati):**\n- Nag-aalok ng **Juris Doctor (JD)** program na may strong bar-readiness training at affordable public legal education.\n- **Medical Requirement:** [Medical Referral Slip — School of Law Students (JPG)](${lawSlipUrl})\n- **Admissions & Updates:** [UMak Admissions / OLCA](https://www.umak.edu.ph/?p=531) · \`cas@umak.edu.ph\``
            : `**SOL — School of Law (University of Makati):**\n- Offers the **Juris Doctor (JD)** degree program designed for accessible, bar-focused legal education.\n- **Clinic Requirement:** [Medical Referral Slip — School of Law Students (JPG)](${lawSlipUrl})\n- **Admissions & Inquiries:** [UMak Admissions](https://www.umak.edu.ph/?p=531) · \`cas@umak.edu.ph\``,
          followUps: ['Admission Requirements', 'Show all Clinic forms', 'List all UMak colleges'],
        };
      }
      if (/\b(cthm|tourism|hospitality)\b/i.test(lower)) {
        return {
          text: `**CTHM — College of Tourism and Hospitality Management:**\n- **Programs:** BS Hospitality Management (BSHM) and BS Tourism Management (BSTM) with culinary, hotel, and travel practicum laboratories.\n- **Admissions & OJT:** Check [Admission Requirements](https://sites.google.com/umak.edu.ph/admission/requirements) and **CLP Internship Forms**.`,
          followUps: ['Show all CLP / OJT forms', 'Admission Requirements', 'List all UMak colleges'],
        };
      }
      if (/\b(cite|education|beed|bsed|teacher)\b/i.test(lower)) {
        return {
          text: `**CITE — College of Innovative Teacher Education:**\n- **Programs:** Bachelor of Elementary Education (BEEd), Bachelor of Secondary Education (BSEd — English, Math, Social Studies, etc.), Early Childhood & Special Needs Education, and Technical-Vocational Teacher Education.\n- **Explore:** [UMak Program Offerings](${CAMPUS_INFO.websiteUrl}) · [OLCA Admissions](https://www.umak.edu.ph/?p=531)`,
          followUps: ['Admission Requirements', 'List all UMak colleges', 'Academic Calendar'],
        };
      }
      if (/\b(cgpp|governance|political|public\s+admin)\b/i.test(lower)) {
        return {
          text: `**CGPP — College of Governance and Public Policy:**\n- **Programs:** BA Political Science (Paralegal / Policy Studies), BS Public Administration, and Graduate Public Administration tracks (MPA / DPA).\n- **Explore:** [UMak Official Website](${CAMPUS_INFO.websiteUrl})`,
          followUps: ['School of Law (SOL)', 'Admission Requirements', 'List all UMak colleges'],
        };
      }
      if (/\b(ccse|engineering|civil|construction)\b/i.test(lower)) {
        return {
          text: `**CCSE — College of Construction Sciences and Engineering:**\n- **Programs:** BS Civil Engineering, BS Building Technology Management, and Construction/Engineering tracks.\n- **Admissions:** Check qualifications at [OLCA Admissions](https://www.umak.edu.ph/?p=531) and [Admission Requirements](https://sites.google.com/umak.edu.ph/admission/requirements).`,
          followUps: ['Admission Requirements', 'List all UMak colleges', 'UMak Campus Buildings'],
        };
      }
      if (/\b(psychology|biology|college\s+of\s+science)\b/i.test(lower)) {
        return {
          text: `**CS — College of Science (University of Makati):**\n- **Programs:** BS Psychology, BS Biology, and specialized laboratory/health science programs.\n- **Admissions:** Check screening dates at [OLCA Admissions](https://www.umak.edu.ph/?p=531) and [UMak Announcements](https://www.umak.edu.ph/category/announcements/).`,
          followUps: ['Admission Requirements', 'List all UMak colleges', 'Latest UMak announcements'],
        };
      }
      if (/\b(chk|kinetics)\b/i.test(lower)) {
        return {
          text: `**CHK — College of Human Kinetics:**\n- **Programs:** Bachelor of Physical Education (BPEd), BS Exercise and Sports Sciences, and home to the **UMak Herons Varsity** athletic programs.\n- **Facilities:** UMak Track & Field Oval and Multi-Purpose Gymnasium.`,
          followUps: ['UMak Herons Varsity & Orgs', 'UMak Campus Buildings', 'List all UMak colleges'],
        };
      }
      if (/\b(graduate|masters|mba|mpa|phd)\b/i.test(lower)) {
        return {
          text: `**UMak Graduate Programs (Master's & Doctorate):**\n- UMak offers graduate degrees across its colleges including **MBA**, **MPA**, **MAEd**, **MAN (Nursing)**, **MIT/MSCS**, and Doctorate programs (**DBA, DPA, EdD, PhD**).\n- **Inquiries & Schedule:** Visit [umak.edu.ph](${CAMPUS_INFO.websiteUrl}) or email **CAS** (\`cas@umak.edu.ph\`) / **OVPAA** (\`ovpaa@umak.edu.ph\`).`,
          followUps: ['All UMak offices', 'Admission Requirements', 'Fees & Tuition FAQ'],
        };
      }
      return {
        text: `**UMak Academic Colleges & Specialized Programs:**\n- Besides **CCIS/CCS, CBFS, IoA, IoN, IoP, COAHS, CAL, IIHS, ITEST, and HSU**, UMak also operates **SOL (School of Law)**, **CITE (Teacher Education)**, **CTHM (Tourism & Hospitality)**, **CGPP (Governance & Public Policy)**, **CHK (Human Kinetics)**, **CCSE (Construction Sciences & Engineering)**, **CS (College of Science)**, and **Graduate Programs**.\n- **Official Program List:** [umak.edu.ph](${CAMPUS_INFO.websiteUrl}) · [OLCA Admissions](https://www.umak.edu.ph/?p=531)`,
        followUps: ['Tell me about CCIS', 'Tell me about School of Law', 'Admission Requirements'],
      };
    },
  },
  {
    id: 'checklists-guide',
    phrases: [
      'enrollment checklist', 'freshman checklist', 'ojt checklist', 'pre-deployment checklist',
      'post-deployment checklist', 'graduation checklist', 'exam checklist', 'transferee checklist',
      'make a checklist', 'give me a checklist', 'ano mga kailangan i-prepare',
    ],
    keywords: ['checklist', 'prepare', 'list', 'pre-deployment', 'post-deployment'],
    requiredAny: ['checklist'],
    respond: ({ isFil, query, brainContext }) => {
      const lower = query.toLowerCase();
      const email = brainContext?.student?.signedInGoogleEmail;

      if (/\b(ojt|internship|clp|pre-?deployment|post-?deployment)\b/i.test(lower)) {
        const preForms = UMAK_DOWNLOADABLE_FORMS.filter((f) => f.group === 'clp-pre')
          .map((f) => formatFormBullet(f, email))
          .join('\n');
        const postForms = UMAK_DOWNLOADABLE_FORMS.filter((f) => f.group === 'clp-post')
          .slice(0, 4)
          .map((f) => formatFormBullet(f, email))
          .join('\n');
        return {
          text:
            `**UMak OJT / Internship Checklist (CLP)**\n` +
            `**1. Pre-Deployment:**\n${preForms}\n` +
            `**2. Post-Deployment:**\n${postForms}\n` +
            `- **CLP Office:** ${CLP_OFFICE_INFO.address} (\`${CLP_OFFICE_INFO.email}\` · \`${CLP_OFFICE_INFO.telephone}\`)`,
          followUps: ['Show all CLP / OJT forms', 'Draft an OJT email to CLP', 'CLP-QF-05 Internship MOA Template'],
        };
      }

      if (/\b(exam|midterm|final)\b/i.test(lower)) {
        return {
          text: isFil
            ? `**UMak Midterm / Final Exam Checklist:**\n- 1. Tapusin ang [Online Faculty Evaluation (OLF)](https://umak.edu.ph/olf) para sa lahat ng iyong professors.\n- 2. Siguraduhing settled ang tuition sa [Scan to Pay](http://umak.edu.ph/scantopay) (Mon–Fri, 8:00 AM–3:00 PM) o may approved Promissory Note.\n- 3. I-download at i-print ang **Exam Permit** sa [OLFP](https://umak.edu.ph/olfp).\n- 4. Dalhin ang iyong **UMak Student ID**, Exam Permit, at ballpen/calculator sa exam room.`
            : `**UMak Midterm / Final Exam Checklist:**\n- 1. Complete [Online Faculty Evaluation (OLF)](https://umak.edu.ph/olf) for all enrolled subjects.\n- 2. Settle tuition via [Scan to Pay](http://umak.edu.ph/scantopay) (Mon–Fri, 8:00 AM–3:00 PM) or file a Promissory Note early.\n- 3. Download and print your Exam Permit at [OLFP](https://umak.edu.ph/olfp).\n- 4. Bring your **UMak Student ID**, printed Exam Permit, and required exam supplies.`,
          followUps: ['Online Faculty Evaluation & Permit', 'Draft a promissory note request letter', 'Academic Calendar'],
        };
      }

      if (/\b(graduation|graduate|clearing)\b/i.test(lower)) {
        return {
          text:
            `**UMak Graduation & Clearance Checklist:**\n` +
            `- 1. Verify all completed subjects, zero INC grades, and GWA on [OLROG](https://umak.edu.ph/olrog).\n` +
            `- 2. Complete OJT/Internship clearance (\`CLP-QF-14\`), Library clearance, Accounting balance settlement, and CSFD clearance.\n` +
            `- 3. File your Application for Graduation with your College Dean and the **Office of the University Registrar** via [OLTRA](https://umak.edu.ph/appointment).\n` +
            `- 4. Confirm spelling of your legal name (matching PSA Birth Certificate) for your Diploma & TOR.`,
          followUps: ['How do I request a TOR?', 'INC Grade Completion Form (UMak-UR-QF-16)', 'How to compute GWA & Latin Honors'],
        };
      }

      // Default: Enrollment / Freshman Checklist
      const medDental = UMAK_DOWNLOADABLE_FORMS.find((f) => f.id === 'clinic-medical-dental-form');
      const erar = UMAK_DOWNLOADABLE_FORMS.find((f) => f.id === 'registrar-erar');
      const rvf = UMAK_DOWNLOADABLE_FORMS.find((f) => f.id === 'accounting-rvf');
      return {
        text:
          `**UMak Enrollment & Clearance Checklist:**\n` +
          `- 1. **Enlistment:** Sign in to [OLEA](https://umak.edu.ph/olea) with your OLROG credentials during your college's scheduled window.\n` +
          `- 2. **Residency (Makati Residents):** Submit [${rvf?.title ?? 'RVF'}](${rvf ? resolveHeronFormUrl(rvf, email) : 'https://umak.edu.ph/assets/pdf/RVForm.pdf'}) to \`accounting_rvf@umak.edu.ph\`.\n` +
          `- 3. **Medical Clearance:** Download [${medDental?.title ?? 'Medical & Dental Form'}](${medDental ? resolveHeronFormUrl(medDental, email) : UMAK_STUDENT_FORMS_URL}) (print back-to-back on long bond paper) & Medical Referral Slip.\n` +
          `- 4. **Registrar Credentials:** Prepare [${erar?.title ?? 'ERAR Form'}](${erar ? resolveHeronFormUrl(erar, email) : UMAK_STUDENT_FORMS_URL}) with PSA Birth Certificate, Form 138/TOR, and Good Moral.\n` +
          `- 5. **Payment & COR:** Pay via [Scan to Pay](http://umak.edu.ph/scantopay) (Mon–Fri, 8:00 AM–3:00 PM) and print your COR from OLEA.`,
        followUps: ['Show all Clinic forms', 'Show all Registrar forms', 'How do I log in to OLEA?'],
      };
    },
  },
  {
    id: 'umak-one-app-guide',
    phrases: [
      'what can you do', 'what can heron do', 'what can umak one do', 'features of umak one',
      'how to use ask heron', 'help me', 'ano mga kaya mong gawin', 'tulong',
    ],
    keywords: ['features', 'capabilities', 'commands', 'help'],
    requiredAny: ['features', 'capabilities', 'commands'],
    respond: ({ isFil }) => ({
      text: isFil
        ? `**Ano ang mga Kaya kong Gawin para sa Iyo (100% Offline & Instant):**\n- **Lahat ng 35 UMak Forms (Direct Links):** Humingi lang ng anumang form (hal. \`CLP-QF-06\`, \`Medical and Dental Form\`, \`LOA 2025\`, \`ERAR\`, \`UMak-UR-QF-16\`, \`RVF\`) at ibibigay ko agad ang direct Google Drive/Docs link gamit ang naka-login mong Google account.\n- **UMak GWA Calculator:** I-type lang ang grades mo (hal. \`Compute my GWA: 1.25 (3), 1.5 (3), 1.75 (3)\`) at kukuwentahin ko agad kasama ang honors standing!\n- **Email & Letter Drafter:** Sabihin lang \`Draft an excuse letter\`, \`Draft an email to ITC\`, \`Draft promissory note\`, o \`Draft LOA letter\` — naka-fill na ang pangalan at student number mo!\n- **Portals, Colleges, Offices, Commute & Live News:** Itanong ang kahit ano tungkol sa OLEA, OLROG, Scan to Pay (live Manila time), TBL Hub, CCIS/colleges, history, checklists, at pinakabagong UMak announcements.`
        : `**Everything Ask Heron Can Do for You (Instant & 100% Offline):**\n- **All 35 UMak Downloadable Forms:** Ask for any form code or name (e.g., \`CLP-QF-06\`, \`Medical and Dental Form\`, \`LOA 2025\`, \`ERAR\`, \`UMak-UR-QF-16\`, \`RVF\`) for the direct Google Drive/Docs link bound to your signed-in Google account.\n- **Instant UMak GWA Calculator:** Send grades like \`Compute my GWA: 1.25 (3), 1.5 (3), 1.75 (3)\` for exact weighted GWA & Latin Honors range.\n- **Official UMak Letter & Email Drafter:** Ask me to draft an **ITC password reset email**, **excuse letter**, **promissory note**, **LOA letter**, **INC completion email**, **shifting letter**, or **CLP/OJT email** — pre-filled with your student info!\n- **Complete UMak Encyclopedia & Live Synced News:** Ask about any portal (OLEA, OLROG, TBL Hub, OLTRA, Scan to Pay), college (CCIS, IoN, IoA, CBFS, SOL, CTHM, HSU, etc.), checklist, commute, or latest UMak updates.`,
      followUps: [
        'Compute my GWA: 1.25 (3), 1.5 (3), 1.75 (3)',
        'Draft an email to ITC for password reset',
        'Show all downloadable UMak forms',
      ],
    }),
  },
];

/**
 * Answers questions about the user's saved COR schedule, next class, today's classes,
 * or saved semester GWA right inside Ask Heron (100% offline).
 */
export function tryHandleAcademicScheduleQuery(
  query: string,
  isFil: boolean,
  academicData?: AcademicData | null,
  now: Date = new Date()
): HeronQuickReply | null {
  const lower = query.toLowerCase();
  const asksSchedule =
    /\b(my next class|next class|my schedule|class today|classes today|my classes|what class|do i have class|schedule today|cor schedule|timetable|klase ko|susunod na klase|may pasok ba ako)\b/.test(
      lower
    );
  const asksSavedGwa =
    /\b(my gwa so far|my current gwa|my saved gwa|what is my gwa|what's my gwa|gwa ko)\b/.test(lower) &&
    !/\d+\.\d+/.test(lower);

  if (!asksSchedule && !asksSavedGwa) return null;

  const courses = academicData?.courses ?? [];
  if (courses.length === 0) {
    return {
      text: isFil
        ? 'Wala pang naka-save na COR schedule sa **Academics** tab. Buksan ang **Academics** at i-upload ang malinaw na screenshot o photo ng iyong COR para masagot ko agad ang susunod mong klase at GWA!'
        : 'You have not uploaded a COR yet. Open the **Academics** tab and upload a clear screenshot or photo of your COR so I can track your next class, daily schedule, and GWA.',
      intent: 'academics:empty',
      followUps: ['What can Heron do?', 'Show all downloadable UMak forms'],
      confidence: 0.92,
    };
  }

  if (asksSavedGwa) {
    const summary = computeSemesterGwa(courses);
    if (summary.gwa === null) {
      return {
        text: `You have **${courses.length} saved classes (${summary.totalUnits} units)**, but no grades entered yet. Open **Academics → Grades & GWA** to enter your grades and compute your exact GWA.`,
        intent: 'academics:gwa-empty',
        followUps: ['What is my next class?', 'Compute my GWA: 1.25 (3), 1.5 (3), 1.75 (3)'],
        confidence: 0.92,
      };
    }
    return {
      text: `**Your Current Semester GWA:** \`${summary.gwa.toFixed(4)}\`\n- Standing: **${summary.standing}**\n- Graded units: **${summary.gradedUnits} / ${summary.totalUnits}** (${summary.ungradedUnits} remaining)`,
      intent: 'academics:gwa',
      followUps: ['What is my next class?', 'Show my classes today'],
      confidence: 0.96,
    };
  }

  const { dayKey } = getManilaNowParts(now);
  const { current, next } = getCurrentAndNextClass(courses, now);

  if (/\b(today|ngayon|pasok)\b/.test(lower) && dayKey !== 'SUN') {
    const todaySlots = courses
      .flatMap((c) =>
        c.slots
          .filter((s) => s.days.includes(dayKey))
          .map((s) => ({ c, s }))
      )
      .sort((a, b) => (a.s.startMinutes ?? 9999) - (b.s.startMinutes ?? 9999));

    if (todaySlots.length === 0) {
      return {
        text: `You have **no classes scheduled today (${DAY_LABELS[dayKey].full})**.${
          next ? `\nYour next class is **${next.course.code}** on **${DAY_LABELS[next.dayKey].full}** at **${formatMinutesTo12h(next.slot.startMinutes)}** (${next.slot.room || 'TBA'}).` : ''
        }`,
        intent: 'academics:today-free',
        followUps: ['What is my next class?', 'What is my GWA so far?'],
        confidence: 0.95,
      };
    }

    const lines = todaySlots.map(
      ({ c, s }) =>
        `- **${c.code}** (${formatMinutesTo12h(s.startMinutes)}–${formatMinutesTo12h(s.endMinutes)}) · ${s.room || 'TBA'} — ${c.title}`
    );
    return {
      text: `**Your Classes Today (${DAY_LABELS[dayKey].full}):**\n${lines.join('\n')}`,
      intent: 'academics:today',
      followUps: ['What is my GWA so far?', 'What is the weather update at UMak?'],
      confidence: 0.96,
    };
  }

  const lines: string[] = [];
  if (current) {
    lines.push(
      `**Ongoing right now:** **${current.course.code}** — ${current.course.title} (${formatMinutesTo12h(current.slot.startMinutes)}–${formatMinutesTo12h(current.slot.endMinutes)}, ${current.slot.room || 'TBA'}) · **${current.minutesDelta} min left**.`
    );
  }
  if (next) {
    const when =
      next.status === 'upcoming-today'
        ? `Today at **${formatMinutesTo12h(next.slot.startMinutes)}** (in **${next.minutesDelta < 60 ? `${next.minutesDelta}m` : `${Math.floor(next.minutesDelta / 60)}h ${next.minutesDelta % 60}m`}**)`
        : `**${DAY_LABELS[next.dayKey].full}** at **${formatMinutesTo12h(next.slot.startMinutes)}**`;
    lines.push(
      `**Next class:** **${next.course.code}** — ${next.course.title}\n- When: ${when}\n- Room: **${next.slot.room || 'TBA'}**${next.course.instructor ? `\n- Instructor: ${next.course.instructor}` : ''}`
    );
  }
  if (lines.length === 0) {
    lines.push(
      `You have **${courses.length} saved classes** in **Academics**, with no timed slot currently set.`
    );
  }

  return {
    text: lines.join('\n\n'),
    intent: 'academics:next-class',
    followUps: ['Show my classes today', 'What is my GWA so far?', 'What is the weather update at UMak?'],
    confidence: 0.96,
  };
}

