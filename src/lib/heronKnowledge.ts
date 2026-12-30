import { CAMPUS_INFO } from '../data/campus';
import {
  CLP_OFFICE_INFO,
  UMAK_CLP_FORMS_URL,
  UMAK_DOWNLOADABLE_FORMS,
  UMAK_STUDENT_FORMS_URL,
  type UmakDownloadableForm,
} from '../data/forms';
import type { NewsItem } from '../data/news';
import type { AcademicCourse, AcademicData, DayKey } from './academics';
import {
  DAY_LABELS,
  DAY_ORDER,
  computeCumulativeGwa,
  computeSemesterGwa,
  computeTargetGradeNeeded,
  detectScheduleConflicts,
  findFreeGaps,
  formatDeadlineCountdown,
  formatMinutesTo12h,
  getCurrentAndNextClass,
  getManilaNowParts,
  getWeatherAlertsForSchedule,
  summarizeAttendance,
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
  student?: HeronStudentContext,
  academicData?: AcademicData | null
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

  const matchedCourse = findMatchingStudentCourses(query, academicData?.courses ?? [])[0];
  const profLabel = matchedCourse?.instructor?.trim() || "[Professor's Last Name]";
  const subjectLabel = matchedCourse
    ? `${matchedCourse.code} (${matchedCourse.title}${
        matchedCourse.section ? `, ${matchedCourse.section}` : ''
      })`
    : '[Subject Code & Schedule]';
  const incSubjectLabel = matchedCourse
    ? `${matchedCourse.code} — ${matchedCourse.title}`
    : '[Subject Code & Title]';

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
        `- **Subject:** \`Excuse Letter — ${name} (${num})${matchedCourse ? ` · ${matchedCourse.code}` : ''}\`\n\n` +
        `Dear ${profLabel.startsWith('Prof') || profLabel.startsWith('Dr') || profLabel.startsWith('Mr') || profLabel.startsWith('Ms') ? profLabel : `Prof. ${profLabel}`},\n\n` +
        `Good day! I am ${name} (Student No. ${num}), from ${program}${year} (${college}), enrolled in your ${subjectLabel} class.\n\n` +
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
        `- **To:** ${profLabel.startsWith('Prof') ? profLabel : `Prof. ${profLabel}`} (cc: College Dean)\n` +
        `- **Subject:** \`INC Grade Completion Request — ${name} (${num}) — ${incSubjectLabel}\`\n\n` +
        `Dear ${profLabel.startsWith('Prof') ? profLabel : `Prof. ${profLabel}`},\n\n` +
        `Good day! I am ${name} (Student No. ${num}), from ${program}${year} (${college}). I took your ${incSubjectLabel} class during [Semester & AY] and received an Incomplete (INC) mark.\n\n` +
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
    /\b(form|forms|slip|slips|template|templates|download|downloadable|gdrive|drive\s+link|pdf|flowchart|flowcharts|tally\s+sheet|moa\s+template|endorsement\s+(?:letter|form|template)|nda|consent\s+and\s+agreement|rating\s+form|evaluation\s+form|medical\s+clearance\s+slip)\b/i.test(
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
      'school of law', 'does umak have school of law', 'umak law', 'juris doctor',
      'does umak have law', 'graduate school', 'masters in umak', 'mba in umak', 'phd in umak',
      'specialized colleges in umak',
    ],
    keywords: [
      'sol', 'law', 'juris', 'graduate', 'masters', 'mba', 'mpa', 'phd',
    ],
    requiredAny: [
      'sol', 'law', 'juris', 'graduate', 'masters', 'mba', 'mpa', 'phd',
    ],
    respond: ({ isFil, query, brainContext }) => {
      const lower = query.toLowerCase();
      const email = brainContext?.student?.signedInGoogleEmail;
      if (/\b(sol|law|juris)\b/i.test(lower)) {
        const lawSlip = UMAK_DOWNLOADABLE_FORMS.find((f) => f.id === 'clinic-referral-law');
        const lawSlipUrl = lawSlip ? resolveHeronFormUrl(lawSlip, email) : UMAK_STUDENT_FORMS_URL;
        return {
          text: isFil
            ? `**SOL — School of Law (University of Makati):**\n- **Lokasyon:** Health & Physical Science Building (HPSB · 5th Floor & Moot Court)\n- Nag-aalok ng **Juris Doctor (JD)** program na may strong bar-readiness training at merit-based Makati scholarship support.\n- **Medical Requirement:** [Medical Referral Slip — School of Law Students (JPG)](${lawSlipUrl})\n- **Admissions & Updates:** [UMak School of Law](https://www.umak.edu.ph/academics/college/school-of-law/) · \`cas@umak.edu.ph\``
            : `**SOL — School of Law (University of Makati):**\n- **Building:** Health & Physical Science Building (HPSB · 5th Floor & Moot Court)\n- Offers the **Juris Doctor (JD)** degree program anchored on public service, rule of law, and merit-based Makati City scholarship support.\n- **Clinic Requirement:** [Medical Referral Slip — School of Law Students (JPG)](${lawSlipUrl})\n- **Admissions & Inquiries:** [UMak School of Law](https://www.umak.edu.ph/academics/college/school-of-law/) · \`cas@umak.edu.ph\``,
          followUps: ['Admission Requirements', 'Show all Clinic forms', 'List all UMak colleges'],
        };
      }
      if (/\b(graduate|masters|mba|mpa|phd)\b/i.test(lower)) {
        return {
          text: `**UMak Graduate Programs (CCAPS — formerly SCOPE):**\n- **Building:** Administration Building\n- **Programs:** Master's degrees (**MBA**, **MPA**, **MAEd**, **MAN in Nursing**, **MIT/MSCS**), Executive Certificates, and Doctorate degrees (**DBA, DPA, EdD, PhD**).\n- **Inquiries & Schedule:** Visit [CCAPS Webpage](https://www.umak.edu.ph/academics/college/ccaps/) or email **CAS** (\`cas@umak.edu.ph\`) / **OVPAA** (\`ovpaa@umak.edu.ph\`).`,
          followUps: ['All UMak offices', 'Admission Requirements', 'Fees & Tuition FAQ'],
        };
      }
      return {
        text: `**UMak Colleges, Schools & Specialized Institutes:**\n- **Colleges:** CCIS, COS, CBFS, CITE, CGPP, CHK, CTHM, CET (formerly CCSE/CTM), CLASS, CAL, COAHS, CCAPS (formerly SCOPE).\n- **School & Institutes:** SOL (School of Law), IoA (Accountancy), IAD (Arts & Design), IoN (Nursing), IoP (Pharmacy), IIHS (Radiologic Tech), ITEST (Tech-Voc), ISDNB (NSTP), IDEM (Social Work, DRRM, Paramedicine), and **HSU** (Senior High).\n- **Official Program List:** [Program Offerings](${CAMPUS_INFO.programOfferingsUrl})`,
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

function normalizeCourseKey(val: string): string {
  return val.toLowerCase().replace(/[^a-z0-9]/g, '');
}

const TITLE_STOP_WORDS = new Set([
  'with', 'from', 'that', 'this', 'into', 'your', 'about', 'what', 'when', 'where',
  'class', 'classes', 'course', 'courses', 'subject', 'subjects', 'prof', 'professor',
  'instructor', 'teacher', 'room', 'schedule', 'time', 'grade', 'grades', 'units',
  'absences', 'absence', 'attendance', 'deadline', 'deadlines', 'quiz', 'exam',
  'introduction', 'principles', 'fundamentals', 'basic', 'advanced', 'applied', 'and', 'for', 'the',
]);

/**
 * Matches the student's saved COR subjects against a user question by exact/compact
 * course code (e.g. "MODPHY", "PE4", "PE 4", "NETW2") or significant title words.
 */
export function findMatchingStudentCourses(
  query: string,
  courses: AcademicCourse[]
): AcademicCourse[] {
  if (!courses || courses.length === 0) return [];
  const lower = query.toLowerCase();
  const compactQuery = normalizeCourseKey(query);
  const queryWords = lower
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !TITLE_STOP_WORDS.has(w));

  const scored = courses
    .map((course) => {
      let score = 0;
      const codeNorm = normalizeCourseKey(course.code);
      const codeRawLower = course.code.trim().toLowerCase();

      if (codeRawLower && new RegExp(`\\b${codeRawLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(lower)) {
        score += 120;
      } else if (codeNorm.length >= 3 && compactQuery.includes(codeNorm)) {
        score += 95;
      }

      const titleWords = course.title
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 4 && !TITLE_STOP_WORDS.has(w));
      let titleHits = 0;
      for (const tw of titleWords) {
        if (queryWords.includes(tw) || (tw.length >= 5 && lower.includes(tw))) {
          titleHits++;
        }
      }
      if (titleHits >= 2) {
        score += 80 + titleHits * 10;
      } else if (titleHits === 1 && titleWords.length === 1) {
        score += 65;
      } else if (titleHits === 1 && queryWords.some((q) => titleWords.includes(q))) {
        score += 36;
      }

      return { course, score };
    })
    .filter((item) => item.score >= 36)
    .sort((a, b) => b.score - a.score);

  return scored.map((s) => s.course);
}

function detectRequestedDayKey(lower: string, now: Date): {
  kind: 'today' | 'tomorrow' | 'weekday' | 'week' | null;
  dayKey?: DayKey | 'SUN';
  label?: string;
} {
  if (/\b(weekly|week|whole\s+week|buong\s+linggo)\b/i.test(lower)) {
    return { kind: 'week', label: 'Weekly Schedule' };
  }
  if (/\b(tomorrow|bukas)\b/i.test(lower)) {
    const manilaToday = getManilaNowParts(now).dayKey;
    const order: Array<DayKey | 'SUN'> = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
    const nextIdx = (order.indexOf(manilaToday) + 1) % 7;
    const d = order[nextIdx];
    return {
      kind: 'tomorrow',
      dayKey: d,
      label: d === 'SUN' ? 'Sunday' : DAY_LABELS[d].full,
    };
  }
  if (/\b(today|ngayon|pasok)\b/i.test(lower)) {
    const d = getManilaNowParts(now).dayKey;
    return {
      kind: 'today',
      dayKey: d,
      label: d === 'SUN' ? 'Sunday' : DAY_LABELS[d].full,
    };
  }

  const dayPatterns: Array<[RegExp, DayKey | 'SUN', string]> = [
    [/\b(monday|mon|lunes)\b/i, 'MON', 'Monday'],
    [/\b(tuesday|tue|tues|martes)\b/i, 'TUE', 'Tuesday'],
    [/\b(wednesday|wed|weds|miyerkules)\b/i, 'WED', 'Wednesday'],
    [/\b(thursday|thu|thur|thurs|huwebes)\b/i, 'THU', 'Thursday'],
    [/\b(friday|fri|biyernes)\b/i, 'FRI', 'Friday'],
    [/\b(saturday|sat|sabado)\b/i, 'SAT', 'Saturday'],
    [/\b(sunday|sun|linggo)\b/i, 'SUN', 'Sunday'],
  ];
  for (const [re, dk, label] of dayPatterns) {
    if (re.test(lower)) {
      return { kind: 'weekday', dayKey: dk, label };
    }
  }
  return { kind: null };
}

function formatCourseSlotsLine(course: AcademicCourse): string {
  if (!course.slots.length) return 'Schedule TBA';
  return course.slots
    .map((s) => {
      const days = s.days.length ? s.days.map((d) => DAY_LABELS[d].short).join('/') : 'TBA';
      const time =
        s.startMinutes !== null && s.endMinutes !== null
          ? `${formatMinutesTo12h(s.startMinutes)}–${formatMinutesTo12h(s.endMinutes)}`
          : 'Time TBA';
      return `${days} ${time} (${s.room || 'Room TBA'})`;
    })
    .join(' · ');
}

/**
 * Answers live UMak campus weather, heat index, rain chance, 3-day outlook, and
 * schedule-aware weather warnings (while letting explicit suspension questions route cleanly).
 */
export function tryHandleLiveWeatherQuery(
  query: string,
  isFil: boolean,
  weather?: UmakWeatherPayload | null,
  academicData?: AcademicData | null,
  now: Date = new Date()
): HeronQuickReply | null {
  const lower = query.toLowerCase();
  if (/\b(suspend|suspended|suspension|walang\s+pasok|may\s+pasok|bagyo|typhoon)\b/i.test(lower)) {
    return null;
  }

  const asksWeather =
    /\b(weather|forecast|temperature|temp|heat\s*index|init|mainit|rain|raining|umbrella|payong|ulan|pagasa|climate|panahon|humidity)\b/i.test(
      lower
    );
  if (!asksWeather) return null;

  if (!weather) {
    return {
      text: isFil
        ? `Hindi pa na-load ang live weather snapshot. Buksan ang **News → Weather** tab o i-check ang [PAGASA](https://www.pagasa.dost.gov.ph/) para sa pinakabagong ulat sa Makati / West Rembo.`
        : `Live weather data is currently refreshing. Open the **News → Weather** tab or check [PAGASA](https://www.pagasa.dost.gov.ph/) for the latest West Rembo / Metro Manila forecast.`,
      intent: 'weather:unavailable',
      followUps: ['Class suspension & advisories', 'What is my next class?'],
      confidence: 0.85,
    };
  }

  const peakRain = weather.hourly
    .slice(0, 6)
    .reduce((max, h) => Math.max(max, h.precipitationProbPct), 0);
  const dailySnippet = weather.daily
    .slice(0, 3)
    .map(
      (d) =>
        `- **${d.dayLabel}:** ${d.conditionLabel} (${Math.round(d.tempMinC)}°–${Math.round(d.tempMaxC)}°C · ${d.precipitationProbMaxPct}% rain)`
    )
    .join('\n');
  const bulletins = weather.advisories
    .slice(0, 2)
    .map((b) => `- **${b.title}** *(${b.sourceLabel})* — [${b.date}](${b.url})`)
    .join('\n');

  const classAlerts = getWeatherAlertsForSchedule(academicData?.courses ?? [], weather, now);
  const classAlertSection =
    classAlerts.length > 0
      ? `\n\n**${isFil ? 'Paalala sa Mga Klase Mo Ngayon:' : 'Weather Alerts for Your Classes Today:'}**\n${classAlerts
          .map((a) => `- ${a.message}`)
          .join('\n')}`
      : '';

  return {
    text:
      `**${isFil ? 'Live UMak Campus Weather (West Rembo)' : 'Live UMak Campus Weather (West Rembo)'}:**\n` +
      `- **Now:** ${weather.current.temperatureC.toFixed(1)}°C (${
        isFil ? weather.current.conditionLabelFil : weather.current.conditionLabel
      }) · Wind ${Math.round(weather.current.windSpeedKmh)} km/h · Humidity ${Math.round(weather.current.humidityPct)}%\n` +
      `- **PAGASA Heat Index:** **${weather.current.heatIndexC.toFixed(1)}°C (${
        isFil ? weather.advisory.heatLabelFil : weather.advisory.heatLabel
      })**\n` +
      `- **Rain Chance (Next 6h):** ${peakRain}%\n` +
      `- **Campus Advisory:** ${isFil ? weather.advisory.titleFil : weather.advisory.title} — ${
        isFil ? weather.advisory.tipFil : weather.advisory.tip
      }` +
      classAlertSection +
      (dailySnippet ? `\n\n**3-Day Outlook:**\n${dailySnippet}` : '') +
      (bulletins ? `\n\n**Live PAGASA / Metro Manila Bulletins:**\n${bulletins}` : ''),
    intent: 'weather:live',
    followUps: ['Class suspension & advisories', 'Show my classes today', 'Latest UMak announcements'],
    confidence: 0.97,
  };
}

/**
 * Super-trained Student Academics & Subject Assistant:
 * Answers questions about all enrolled COR subjects, individual subject details
 * (professor, room, time, units, grade, absences, tasks, vault links), specific days,
 * free gaps, schedule conflicts, attendance risk, deadlines/exams, cumulative/target GWA,
 * course vault notes/links, and class weather warnings (100% offline).
 */
export function tryHandleAcademicScheduleQuery(
  query: string,
  isFil: boolean,
  academicData?: AcademicData | null,
  now: Date = new Date(),
  weather?: UmakWeatherPayload | null
): HeronQuickReply | null {
  const lower = query.toLowerCase();
  const courses = academicData?.courses ?? [];
  const deadlines = academicData?.deadlines ?? [];
  const attendance = academicData?.attendance ?? [];
  const vaultItems = academicData?.vaultItems ?? [];
  const corMeta = academicData?.corMeta ?? null;

  const matchedCourses = findMatchingStudentCourses(query, courses);

  const asksEnrolledSubjectsList =
    /\b(my\s+(?:enrolled\s+)?(?:subjects|courses|classes|load|units|cor)|all\s+my\s+(?:subjects|courses)|list\s+(?:of\s+)?my\s+(?:subjects|courses)|what\s+(?:subjects|courses)\s+(?:do\s+i\s+have|am\s+i\s+taking)|enrolled\s+(?:subjects|courses)|show\s+my\s+cor|how\s+many\s+units\s+am\s+i\s+taking|anong\s+(?:mga\s+)?(?:subjects|kurso)\s+ko|ilang\s+units\s+ako|mga\s+subject\s+ko)\b/i.test(
      lower
    );
  const asksSchedule =
    /\b(my\s+next\s+class|next\s+class|my\s+schedule|class\s+today|classes\s+today|classes\s+tomorrow|my\s+classes|what\s+class|do\s+i\s+have\s+class|schedule\s+today|schedule\s+tomorrow|weekly\s+schedule|cor\s+schedule|timetable|klase\s+ko|susunod\s+na\s+klase|may\s+pasok\s+ba\s+ako|schedule\s+ko|sched\s+ko)\b/i.test(
      lower
    ) ||
    /\b(?:schedule|classes|class|klase)\s+(?:on|for|every|sa|tuwing)\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|wed|thu|fri|sat|sun|lunes|martes|miyerkules|huwebes|biyernes|sabado|linggo|today|tomorrow|ngayon|bukas)\b/i.test(
      lower
    ) ||
    /\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|lunes|martes|miyerkules|huwebes|biyernes|sabado|linggo)\s+(?:schedule|classes)\b/i.test(
      lower
    );
  const asksFreeGaps =
    /\b(free\s*gaps?|vacant\s*(?:time|hours?|slots?|period)?|break\s*time|my\s+free\s+time|libre\s+ako|bakante)\b/i.test(
      lower
    );
  const asksConflicts =
    /\b(schedule\s+conflicts?|any\s+conflicts?|overlapping\s+class|may\s+conflict)\b/i.test(lower);
  const asksAttendance =
    /\b(my\s+attendance|attendance\s+(?:record|summary|status)|how\s+many\s+absences|my\s+absences|absences\s+left|drop\s+limit|ilang\s+absent|absent\s+ko|attendance\s+ko)\b/i.test(
      lower
    );
  const asksDeadlines =
    /\b(my\s+(?:tasks?|deadlines?|assignments?|quizzes|quiz|exams?|midterms?|finals?|projects?)|upcoming\s+(?:deadlines?|tasks?|quizzes|exams?)|pending\s+(?:tasks?|assignments?|deadlines?)|do\s+i\s+have\s+(?:any\s+)?(?:quiz|quizzes|assignment|assignments|deadline|deadlines|task|tasks|exam|exams)|may\s+(?:quiz|exam|assignment|deadline|task)\s+ba)\b/i.test(
      lower
    );
  const asksVault =
    /\b(my\s+(?:course\s+)?(?:vault|notes|links)|saved\s+(?:course\s+)?(?:links|notes)|course\s+vault)\b/i.test(
      lower
    );
  const asksSavedGwa =
    /\b(my\s+(?:cumulative\s+|current\s+|saved\s+|target\s+)?(?:gwa|grades?)|what\s+(?:is|'s)\s+my\s+(?:cumulative\s+)?gwa|what\s+grade\s+do\s+i\s+need|dean'?s?\s*list\s+standing|am\s+i\s+(?:a\s+)?dean'?s?\s*lister|gwa\s+ko|grado\s+ko)\b/i.test(
      lower
    ) && !/\d+\.\d+/.test(lower);
  const asksScheduleWeather =
    /\b(weather\s+(?:for|during)\s+my\s+class|rain\s+during\s+my\s+class|weather\s+alerts?\s+for\s+(?:my\s+)?schedule)\b/i.test(
      lower
    );

  const isPersonalAcademicQuery =
    matchedCourses.length > 0 ||
    asksEnrolledSubjectsList ||
    asksSchedule ||
    asksFreeGaps ||
    asksConflicts ||
    asksAttendance ||
    asksDeadlines ||
    asksVault ||
    asksSavedGwa ||
    asksScheduleWeather;

  if (!isPersonalAcademicQuery) return null;

  // Handle tasks/deadlines even if COR courses aren't uploaded yet
  if (asksDeadlines && deadlines.length > 0 && matchedCourses.length === 0) {
    const pending = deadlines
      .filter((d) => !d.completed)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    const completedCount = deadlines.length - pending.length;

    if (pending.length === 0) {
      return {
        text: isFil
          ? `Walang pending tasks o exams! Natapos mo na ang lahat ng **${completedCount}** saved items sa **Academics → Tasks & Exams**.`
          : `You have **0 pending tasks or exams** right now! All **${completedCount}** saved items in **Academics → Tasks & Exams** are marked complete.`,
        intent: 'academics:deadlines-clear',
        followUps: ['Show all my enrolled subjects', 'What is my next class?'],
        confidence: 0.96,
      };
    }

    const lines = pending.slice(0, 8).map((d) => {
      const course = courses.find((c) => c.id === d.courseId);
      const cd = formatDeadlineCountdown(d.dueDate, now);
      const coursePrefix = course ? `**${course.code}** · ` : '';
      return `- ${coursePrefix}**${d.title}** (${d.kind.toUpperCase()}) — ${d.dueDate}${d.dueTime ? ` ${d.dueTime}` : ''} · *${cd.label}*`;
    });
    return {
      text: `**${isFil ? 'Mga Paparating na Tasks, Quizzes & Exams' : 'Your Pending Tasks, Quizzes & Exams'} (${pending.length}):**\n${lines.join('\n')}${
        completedCount > 0 ? `\n\n- *Completed so far:* ${completedCount}` : ''
      }`,
      intent: 'academics:deadlines',
      followUps: ['Show all my enrolled subjects', 'How many absences do I have?', 'What is my GWA so far?'],
      confidence: 0.97,
    };
  }

  if (courses.length === 0) {
    return {
      text: isFil
        ? 'Wala pang naka-save na COR schedule sa **Academics** tab. Buksan ang **Academics → Upload COR** at i-upload ang malinaw na photo ng iyong COR para makilala ko ang lahat ng subjects, professors, rooms, grades, attendance, at free gaps mo!'
        : 'You have not uploaded your COR yet. Open the **Academics** tab and upload a clear photo of your COR so I can know all your subjects, professors, rooms, grades, attendance, tasks, and free gaps.',
      intent: 'academics:empty',
      followUps: ['What can Heron do?', 'List all UMak colleges', 'Show all downloadable UMak forms'],
      confidence: 0.93,
    };
  }

  // 1. Specific Enrolled Course / Subject Detail Lookup
  if (matchedCourses.length > 0 && !asksEnrolledSubjectsList) {
    const course = matchedCourses[0];
    const courseAttendance = attendance.filter((r) => r.courseId === course.id);
    const attSummary = summarizeAttendance(courseAttendance, course.maxAbsences || 3);
    const courseDeadlines = deadlines
      .filter((d) => d.courseId === course.id && !d.completed)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    const courseVault = vaultItems.filter((v) => v.courseId === course.id);

    const asksProf = /\b(prof|professor|instructor|teacher|faculty|sino\s+(?:nag|ang\s+)?turo)\b/i.test(lower);
    const asksRoom = /\b(room|building|bldg|where|saan|floor)\b/i.test(lower);
    const asksTime = /\b(when|time|schedule|day|days|kailan|oras)\b/i.test(lower);
    const asksCourseGrade = /\b(grade|grado|score|mark)\b/i.test(lower);
    const asksCourseAttendance = /\b(absen|attendance|late|present)\b/i.test(lower);

    const headerLines: string[] = [
      `**${course.code} — ${course.title}**`,
      `- **Units & Section:** ${course.units} units · ${course.section || 'No section set'}`,
      `- **Schedule & Room:** ${formatCourseSlotsLine(course)}`,
      `- **Instructor:** ${course.instructor || 'Not set yet in COR'}`,
      `- **Current Grade:** ${course.grade ? `\`${course.grade}\`` : 'Not entered yet'}`,
      `- **Attendance:** ${attSummary.present} present, ${attSummary.late} late, ${attSummary.absent} absent, ${attSummary.excused} excused (**${attSummary.remaining} of ${course.maxAbsences || 3} absences remaining**${attSummary.riskLevel !== 'safe' ? ` · ${attSummary.riskLevel.toUpperCase()}` : ''})`,
    ];

    if (courseDeadlines.length > 0) {
      const dlText = courseDeadlines
        .slice(0, 4)
        .map((d) => `${d.title} (${d.dueDate})`)
        .join('; ');
      headerLines.push(`- **Pending Tasks/Exams (${courseDeadlines.length}):** ${dlText}`);
    }
    if (courseVault.length > 0) {
      const vText = courseVault
        .slice(0, 4)
        .map((v) => (v.url ? `[${v.label}](${v.url})` : `${v.label}${v.note ? `: ${v.note}` : ''}`))
        .join(' · ');
      headerLines.push(`- **Saved Links & Notes:** ${vText}`);
    }

    let lead = '';
    if (asksProf) {
      lead = course.instructor
        ? `Your instructor for **${course.code}** is **${course.instructor}**.\n\n`
        : `No instructor is saved for **${course.code}** yet — you can edit it in **Academics**.\n\n`;
    } else if (asksRoom) {
      const rooms = Array.from(new Set(course.slots.map((s) => s.room).filter(Boolean)));
      lead = rooms.length
        ? `**${course.code}** meets at **${rooms.join(' / ')}**.\n\n`
        : `Room for **${course.code}** is currently **TBA**.\n\n`;
    } else if (asksTime) {
      lead = `**${course.code}** schedule: **${formatCourseSlotsLine(course)}**.\n\n`;
    } else if (asksCourseGrade) {
      lead = course.grade
        ? `Your current grade in **${course.code}** is **\`${course.grade}\`**.\n\n`
        : `No grade is entered for **${course.code}** yet.\n\n`;
    } else if (asksCourseAttendance) {
      lead = `Attendance for **${course.code}**: **${attSummary.equivalentAbsences} equivalent absence(s)** (${attSummary.remaining} left before your ${course.maxAbsences || 3}-absence limit).\n\n`;
    }

    return {
      text: `${lead}${headerLines.join('\n')}`,
      intent: 'academics:course-detail',
      followUps: [
        `Draft an excuse letter for ${course.code}`,
        'Show all my enrolled subjects',
        'What is my next class?',
      ],
      confidence: 0.98,
    };
  }

  // 2. All Enrolled Subjects / COR Overview
  if (asksEnrolledSubjectsList) {
    const summary = computeSemesterGwa(courses);
    const metaParts = [
      corMeta?.program,
      corMeta?.yearLevel,
      corMeta?.semester,
      corMeta?.schoolYear,
    ].filter(Boolean);
    const subjectLines = courses.map((c) => {
      const gradeBadge = c.grade ? ` · Grade: \`${c.grade}\`` : '';
      const profBadge = c.instructor ? ` · ${c.instructor}` : '';
      return `- **${c.code}** (${c.units}u${c.section ? ` · ${c.section}` : ''}) — ${c.title}\n  ${formatCourseSlotsLine(c)}${profBadge}${gradeBadge}`;
    });

    return {
      text:
        `**${isFil ? 'Mga Enrolled Subjects Mo' : 'Your Enrolled Subjects'} (${courses.length} courses · ${summary.totalUnits} units):**` +
        (metaParts.length ? `\n*${metaParts.join(' · ')}*` : '') +
        `\n${subjectLines.join('\n')}` +
        (summary.gwa !== null ? `\n\n- **Current Semester GWA:** \`${summary.gwa.toFixed(4)}\` (${summary.standing})` : ''),
      intent: 'academics:subjects-list',
      followUps: ['What are my upcoming deadlines?', 'Do I have free gaps today?', 'How many absences do I have?'],
      confidence: 0.98,
    };
  }

  // 3. Schedule Conflicts
  if (asksConflicts) {
    const conflicts = detectScheduleConflicts(courses);
    if (conflicts.length === 0) {
      return {
        text: isFil
          ? `Walang schedule conflict sa iyong **${courses.length} enrolled subjects**!`
          : `No schedule conflicts found across your **${courses.length} enrolled courses**!`,
        intent: 'academics:conflicts-none',
        followUps: ['Show all my enrolled subjects', 'Do I have free gaps today?'],
        confidence: 0.97,
      };
    }
    const list = conflicts
      .map(
        (cf) =>
          `- **${DAY_LABELS[cf.dayKey].full}:** **${cf.courseA.code}** overlaps with **${cf.courseB.code}** (${formatMinutesTo12h(cf.overlapStart)}–${formatMinutesTo12h(cf.overlapEnd)})`
      )
      .join('\n');
    return {
      text: `**Schedule Conflicts Detected (${conflicts.length}):**\n${list}\n\n- Consider adjusting via [OLCMAT](https://umak.edu.ph/olcmat/) or editing slots in **Academics**.`,
      intent: 'academics:conflicts',
      followUps: ['How to add or drop subjects (OLCMAT)?', 'Show all my enrolled subjects'],
      confidence: 0.97,
    };
  }

  // 4. Free Gaps / Vacant Periods
  if (asksFreeGaps) {
    const requested = detectRequestedDayKey(lower, now);
    if (requested.dayKey === 'SUN') {
      return {
        text: 'You have no classes scheduled on **Sunday** — your whole day is free!',
        intent: 'academics:gaps-sunday',
        followUps: ['Show my weekly free gaps', 'What is my next class?'],
        confidence: 0.95,
      };
    }

    if (requested.dayKey) {
      const gaps = findFreeGaps(courses, requested.dayKey);
      if (gaps.length === 0) {
        return {
          text: `You have no long (45m+) free gaps between classes on **${DAY_LABELS[requested.dayKey].full}**.`,
          intent: 'academics:gaps-none',
          followUps: ['Show my classes today', 'Show all my enrolled subjects'],
          confidence: 0.95,
        };
      }
      const list = gaps
        .map(
          (g) =>
            `- **${formatMinutesTo12h(g.startMinutes)}–${formatMinutesTo12h(g.endMinutes)}** (${g.durationMinutes} min vacant)`
        )
        .join('\n');
      return {
        text: `**Your Free Gaps on ${DAY_LABELS[requested.dayKey].full}:**\n${list}`,
        intent: 'academics:gaps-day',
        followUps: ['Show my classes today', 'What are my upcoming deadlines?'],
        confidence: 0.96,
      };
    }

    // Default: today if not Sunday, plus weekly summary
    const todayKey = getManilaNowParts(now).dayKey;
    const targetDays: DayKey[] =
      requested.kind === 'week' || todayKey === 'SUN' ? [...DAY_ORDER] : [todayKey];
    const gapBlocks = targetDays
      .map((dk) => {
        const gaps = findFreeGaps(courses, dk);
        if (gaps.length === 0) return null;
        return `- **${DAY_LABELS[dk].full}:** ${gaps
          .map((g) => `${formatMinutesTo12h(g.startMinutes)}–${formatMinutesTo12h(g.endMinutes)} (${g.durationMinutes}m)`)
          .join(', ')}`;
      })
      .filter(Boolean);

    if (gapBlocks.length === 0) {
      return {
        text: `No 45-minute+ free gaps found between back-to-back classes for ${
          targetDays.length === 1 ? DAY_LABELS[targetDays[0]].full : 'your week'
        }.`,
        intent: 'academics:gaps-none',
        followUps: ['Show my weekly schedule', 'Show all my enrolled subjects'],
        confidence: 0.95,
      };
    }

    return {
      text: `**Your Free / Vacant Time${targetDays.length === 1 ? ` (${DAY_LABELS[targetDays[0]].full})` : ' This Week'}:**\n${gapBlocks.join('\n')}`,
      intent: 'academics:gaps',
      followUps: ['Show all my enrolled subjects', 'What is my next class?'],
      confidence: 0.96,
    };
  }

  // 5. Attendance & Absence Tracker
  if (asksAttendance) {
    const lines = courses.map((c) => {
      const recs = attendance.filter((r) => r.courseId === c.id);
      const sum = summarizeAttendance(recs, c.maxAbsences || 3);
      const tag =
        sum.riskLevel === 'danger'
          ? ' ⚠️ LIMIT REACHED'
          : sum.riskLevel === 'caution'
            ? ' ⚠️ 1 left'
            : '';
      return `- **${c.code}:** ${sum.absent} absent, ${sum.late} late, ${sum.present} present · **${sum.remaining}/${c.maxAbsences || 3} absences left**${tag}`;
    });
    return {
      text: `**${isFil ? 'Buod ng Attendance at Absences Mo' : 'Your Attendance & Absence Summary'}:**\n${lines.join('\n')}\n\n*Tip:* 3 lates count as 1 equivalent absence in UMak One's drop-limit tracker.`,
      intent: 'academics:attendance',
      followUps: ['Draft an excuse letter for absence', 'Show all my enrolled subjects'],
      confidence: 0.97,
    };
  }

  // 6. Pending Tasks & Deadlines (when COR exists & none matched earlier)
  if (asksDeadlines) {
    return {
      text: isFil
        ? 'Wala ka pang naka-save na tasks, quizzes, o exam dates sa **Academics → Tasks & Exams**.'
        : 'You have no deadlines saved yet in **Academics → Tasks & Exams**. Add assignments, quizzes, or exams there so I can track your countdowns!',
      intent: 'academics:deadlines-empty',
      followUps: ['Show all my enrolled subjects', 'Midterm & Final Exam policy'],
      confidence: 0.93,
    };
  }

  // 7. Course Vault (Notes & Links)
  if (asksVault) {
    if (vaultItems.length === 0) {
      return {
        text: 'Your **Course Vault** is currently empty. Add TBL Hub links, Google Classrooms, or subject notes in **Academics → Links & Notes**!',
        intent: 'academics:vault-empty',
        followUps: ['Show all my enrolled subjects', 'How do I access TBL Hub?'],
        confidence: 0.93,
      };
    }
    const lines = vaultItems.slice(0, 10).map((item) => {
      const c = courses.find((x) => x.id === item.courseId);
      const prefix = c ? `**${c.code}** · ` : '';
      const linkPart = item.url ? `[${item.label}](${item.url})` : `**${item.label}**`;
      return `- ${prefix}${linkPart}${item.note ? ` — ${item.note}` : ''}`;
    });
    return {
      text: `**Your Saved Course Links & Notes (${vaultItems.length}):**\n${lines.join('\n')}`,
      intent: 'academics:vault',
      followUps: ['Show all my enrolled subjects', 'What are my upcoming deadlines?'],
      confidence: 0.96,
    };
  }

  // 8. Saved Grades, Cumulative GWA & Target GWA
  if (asksSavedGwa) {
    const summary = computeSemesterGwa(courses);
    if (summary.gwa === null) {
      return {
        text: `You have **${courses.length} saved classes (${summary.totalUnits} units)**, but no grades entered yet. Open **Academics → Grades & GWA** to enter grades per subject, or ask me \`Compute my GWA: 1.25 (3), 1.5 (3), 1.75 (3)\` right here!`,
        intent: 'academics:gwa-empty',
        followUps: ['Show all my enrolled subjects', 'Compute my GWA: 1.25 (3), 1.5 (3), 1.75 (3)'],
        confidence: 0.94,
      };
    }

    const cumulative = computeCumulativeGwa(
      academicData?.previousCumulativeUnits ?? 0,
      academicData?.previousCumulativeGwa ?? null,
      summary
    );
    const targetGwa = academicData?.targetGwa ?? 1.5;
    const targetNeeded = computeTargetGradeNeeded(
      summary.weightedSum,
      summary.gradedUnits,
      summary.ungradedUnits,
      targetGwa
    );
    const gradedList = courses
      .filter((c) => c.grade.trim().length > 0)
      .map((c) => `${c.code}: \`${c.grade}\``)
      .join(' · ');

    const extraLines = [
      `- **Standing:** ${summary.standing}`,
      `- **Graded Units:** ${summary.gradedUnits} / ${summary.totalUnits} (${summary.ungradedUnits} remaining)`,
    ];
    if (cumulative !== null && (academicData?.previousCumulativeUnits ?? 0) > 0) {
      extraLines.push(`- **Cumulative GWA:** \`${cumulative.toFixed(4)}\``);
    }
    if (targetNeeded.requiredAvg !== null && targetNeeded.status !== 'none') {
      const targetMsg =
        targetNeeded.status === 'achieved'
          ? `Already within target \`${targetGwa.toFixed(2)}\` (can average up to \`${targetNeeded.requiredAvg.toFixed(2)}\`)`
          : targetNeeded.status === 'impossible'
            ? `Needs \`${targetNeeded.requiredAvg.toFixed(2)}\` (< 1.00) on remaining units to hit \`${targetGwa.toFixed(2)}\``
            : `Need **\`${targetNeeded.requiredAvg.toFixed(2)}\`** average on remaining ${summary.ungradedUnits}u to reach **\`${targetGwa.toFixed(2)}\`**`;
      extraLines.push(`- **Target GWA Guide:** ${targetMsg}`);
    }
    if (gradedList) extraLines.push(`- **Entered Grades:** ${gradedList}`);

    return {
      text: `**Your Current Semester GWA:** \`${summary.gwa.toFixed(4)}\`\n${extraLines.join('\n')}`,
      intent: 'academics:gwa',
      followUps: ['What is my next class?', 'Show all my enrolled subjects', "Dean's List & Latin Honors rules"],
      confidence: 0.97,
    };
  }

  // 9. Weather Briefing for Today's Schedule
  if (asksScheduleWeather) {
    const alerts = getWeatherAlertsForSchedule(courses, weather, now);
    if (!weather) {
      return {
        text: 'Live weather is still syncing — check **News → Weather** in a moment for class rain/heat advisories.',
        intent: 'academics:weather-unavailable',
        followUps: ['Show my classes today'],
        confidence: 0.85,
      };
    }
    if (alerts.length === 0) {
      return {
        text: `No severe rain or outdoor-heat alerts for your remaining classes today (${weather.current.temperatureC.toFixed(1)}°C, Heat Index ${weather.current.heatIndexC.toFixed(1)}°C).`,
        intent: 'academics:weather-clear',
        followUps: ['What is the weather update at UMak?', 'Show my classes today'],
        confidence: 0.95,
      };
    }
    return {
      text: `**Weather Alerts for Your Classes Today:**\n${alerts.map((a) => `- ${a.message}`).join('\n')}`,
      intent: 'academics:weather-alerts',
      followUps: ['Class suspension & advisories', 'Show my classes today'],
      confidence: 0.96,
    };
  }

  // 10. Day-specific, Weekly, Today, Tomorrow, or Next Class Schedule
  const requestedDay = detectRequestedDayKey(lower, now);
  const { dayKey } = getManilaNowParts(now);
  const { current, next } = getCurrentAndNextClass(courses, now);

  if (requestedDay.kind === 'week') {
    const dayBlocks = DAY_ORDER.map((dk) => {
      const daySlots = courses
        .flatMap((c) => c.slots.filter((s) => s.days.includes(dk)).map((s) => ({ c, s })))
        .sort((a, b) => (a.s.startMinutes ?? 9999) - (b.s.startMinutes ?? 9999));
      if (daySlots.length === 0) return null;
      const items = daySlots
        .map(
          ({ c, s }) =>
            `  - **${c.code}** (${formatMinutesTo12h(s.startMinutes)}–${formatMinutesTo12h(s.endMinutes)}) · ${s.room || 'TBA'}`
        )
        .join('\n');
      return `**${DAY_LABELS[dk].full}:**\n${items}`;
    }).filter(Boolean);

    return {
      text: dayBlocks.length
        ? `**Your Weekly Class Schedule:**\n${dayBlocks.join('\n\n')}`
        : `You have **${courses.length} saved classes** with no timed weekly slots set yet.`,
      intent: 'academics:weekly',
      followUps: ['Do I have free gaps this week?', 'Show all my enrolled subjects'],
      confidence: 0.97,
    };
  }

  if (requestedDay.kind === 'today' || requestedDay.kind === 'tomorrow' || requestedDay.kind === 'weekday') {
    const targetDay = requestedDay.dayKey ?? dayKey;
    const label = requestedDay.label ?? (targetDay === 'SUN' ? 'Sunday' : DAY_LABELS[targetDay].full);

    if (targetDay === 'SUN') {
      return {
        text: `You have **no classes scheduled on ${label}**.${
          next
            ? `\nYour next class is **${next.course.code}** on **${DAY_LABELS[next.dayKey].full}** at **${formatMinutesTo12h(next.slot.startMinutes)}** (${next.slot.room || 'TBA'}).`
            : ''
        }`,
        intent: requestedDay.kind === 'today' ? 'academics:today-free' : 'academics:day-free',
        followUps: ['What is my next class?', 'Show all my enrolled subjects'],
        confidence: 0.95,
      };
    }

    const daySlots = courses
      .flatMap((c) => c.slots.filter((s) => s.days.includes(targetDay)).map((s) => ({ c, s })))
      .sort((a, b) => (a.s.startMinutes ?? 9999) - (b.s.startMinutes ?? 9999));

    if (daySlots.length === 0) {
      return {
        text: `You have **no classes scheduled ${requestedDay.kind === 'today' ? `today (${label})` : `on ${label}`}**.${
          next
            ? `\nYour next class is **${next.course.code}** on **${DAY_LABELS[next.dayKey].full}** at **${formatMinutesTo12h(next.slot.startMinutes)}** (${next.slot.room || 'TBA'}).`
            : ''
        }`,
        intent: requestedDay.kind === 'today' ? 'academics:today-free' : 'academics:day-free',
        followUps: ['What is my next class?', 'What is my GWA so far?'],
        confidence: 0.95,
      };
    }

    const gaps = findFreeGaps(courses, targetDay);
    const lines = daySlots.map(
      ({ c, s }) =>
        `- **${c.code}** (${formatMinutesTo12h(s.startMinutes)}–${formatMinutesTo12h(s.endMinutes)}) · ${s.room || 'TBA'}${c.instructor ? ` · ${c.instructor}` : ''} — ${c.title}`
    );
    const gapLine =
      gaps.length > 0
        ? `\n\n- **Free Gaps:** ${gaps
            .map((g) => `${formatMinutesTo12h(g.startMinutes)}–${formatMinutesTo12h(g.endMinutes)} (${g.durationMinutes}m)`)
            .join(', ')}`
        : '';

    return {
      text: `**${
        requestedDay.kind === 'today'
          ? `Your Classes Today (${label})`
          : requestedDay.kind === 'tomorrow'
            ? `Your Classes Tomorrow (${label})`
            : `Your ${label} Classes`
      }:**\n${lines.join('\n')}${gapLine}`,
      intent: requestedDay.kind === 'today' ? 'academics:today' : 'academics:day',
      followUps: ['What is my GWA so far?', 'What are my upcoming deadlines?', 'What is the weather update at UMak?'],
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
    followUps: ['Show my classes today', 'Show all my enrolled subjects', 'What is my GWA so far?'],
    confidence: 0.96,
  };
}


