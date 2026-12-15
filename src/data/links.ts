export type ServiceCategory =
  | 'Student Portals'
  | 'Admissions'
  | 'Offices'
  | 'Learning'
  | 'Forms';

export const SERVICE_CATEGORIES: ServiceCategory[] = [
  'Student Portals',
  'Admissions',
  'Offices',
  'Learning',
  'Forms',
];

export const STUDENT_PORTALS_HUB_URL =
  'https://www.umak.edu.ph/student/onlineportals/';

export const PORTAL_LOGIN_HELP =
  'OLEA credentials come from your OLROG; new/transferee students use registration number, last name and birth date; HSU graduates use their UMak email; returnees get their password from the Registrar.';

export interface ExtraLink {
  label: string;
  url: string;
}

export interface UmakLink {
  id: string;
  title: string;
  description: string;
  url: string;
  category: ServiceCategory;
  icon: string;
  verified: boolean;
  hours?: string;
  steps?: string[];
  loginHelp?: string;
  extraLinks?: ExtraLink[];
  contactEmail?: string;
  contactPhone?: string;
  requiresUmakAccount?: boolean;
  authType?: 'umak-google' | 'student-portal';
  authHint?: string;
}

export const UMAK_LINKS: UmakLink[] = [
  // ========================
  // STUDENT PORTALS (Verified)
  // ========================
  {
    id: 'olea',
    title: 'Online Enrollment (OLEA)',
    description:
      'Enroll in semester subjects, review your schedule, and confirm your Certificate of Registration.',
    url: 'https://umak.edu.ph/olea',
    category: 'Student Portals',
    icon: 'GraduationCap',
    verified: true,
    steps: [
      'Open the OLEA portal and sign in with your student credentials.',
      'Select your assigned curriculum section and verify your enlisted subjects.',
      'Submit assessment and save a copy of your enrollment confirmation.',
    ],
    loginHelp: PORTAL_LOGIN_HELP,
    requiresUmakAccount: true,
    authType: 'student-portal',
    authHint: 'Uses your OLROG student number credentials or @umak.edu.ph account for HSU graduates.',
    extraLinks: [
      { label: 'Student Portals Hub', url: STUDENT_PORTALS_HUB_URL },
      { label: 'Enrollment Procedure', url: 'https://www.umak.edu.ph/?p=11899' },
    ],
  },
  {
    id: 'scantopay',
    title: 'UMak Scan to Pay',
    description:
      'Pay tuition, miscellaneous, and school document fees online via QR Ph and partner banks.',
    url: 'http://umak.edu.ph/scantopay',
    category: 'Student Portals',
    icon: 'QrCode',
    verified: true,
    hours: 'Mon–Fri, 8:00 AM–3:00 PM',
    steps: [
      'Access UMak Scan to Pay during operating hours (Mon–Fri, 8:00 AM–3:00 PM).',
      'Enter your student number and verify the exact assessment amount.',
      'Generate your payment QR code and settle via GCash, Maya, or InstaPay.',
      'Keep your electronic receipt for Accounting verification.',
    ],
    extraLinks: [
      { label: 'Watch Video Tutorial', url: 'https://youtu.be/n8MsfS7nDnw' },
      { label: 'Accounting Office Info', url: 'https://www.umak.edu.ph/?p=3808' },
    ],
  },
  {
    id: 'olcmat',
    title: 'Online Change of Matriculation',
    description:
      'Request adding, dropping, or changing enrolled subjects within the official adjustment period.',
    url: 'https://umak.edu.ph/olcmat/',
    category: 'Student Portals',
    icon: 'ArrowLeftRight',
    verified: true,
    steps: [
      'Sign in to OLCMAT during the published Change of Matriculation window.',
      'Choose the subject(s) to add, drop, or switch sections.',
      'Wait for your College Dean and Registrar approval before downloading your updated COR.',
    ],
    loginHelp: PORTAL_LOGIN_HELP,
    requiresUmakAccount: true,
    authType: 'student-portal',
    authHint: 'Requires your UMak student portal login credentials.',
  },
  {
    id: 'oltra',
    title: 'Online Transactions & School Records (OLTRA)',
    description:
      'Book Registrar appointments and request Transcript of Records (TOR), Certifications, and Diploma.',
    url: 'https://umak.edu.ph/appointment',
    category: 'Student Portals',
    icon: 'FileCheck2',
    verified: true,
    steps: [
      'Log in to OLTRA and select the school record or transaction you need.',
      'Pick an available appointment slot and review required clearances.',
      'Pay applicable fees via Scan to Pay and bring your confirmation slip on pickup.',
    ],
    extraLinks: [
      { label: 'OLTRA Step-by-Step Guide', url: 'https://www.umak.edu.ph/?p=7246' },
      {
        label: 'Registrar Services',
        url: 'https://www.umak.edu.ph/about/offices/registrar/registrar-services/',
      },
    ],
  },
  {
    id: 'olca',
    title: 'Online College Admission (OLCA)',
    description:
      'Submit new college applications, upload required documents, and track admission status.',
    url: 'https://umak.edu.ph/olca/registration/new',
    category: 'Student Portals',
    icon: 'UserPlus',
    verified: true,
    steps: [
      'Create a new applicant profile on OLCA with an active email address.',
      'Upload clear scans of your academic records and Makati residency proof (if applicable).',
      'Track your exam schedule and results via the Admissions Results page.',
    ],
    loginHelp: PORTAL_LOGIN_HELP,
  },
  {
    id: 'handbook-portal',
    title: 'Student Handbook',
    description:
      'Official University of Makati policies, academic regulations, grading system, and student code of conduct.',
    url: 'https://umak.edu.ph/handbook/site/login',
    category: 'Student Portals',
    icon: 'BookOpen',
    verified: true,
    steps: [
      'Open the Student Handbook login page.',
      'Sign in with your UMak student account to read the full PDF and policy chapters.',
    ],
    requiresUmakAccount: true,
    authType: 'umak-google',
    authHint: 'Requires your official @umak.edu.ph student account.',
  },

  // ========================
  // STUDENT PORTALS (Unverified - Verify badge + Hub fallback)
  // ========================
  {
    id: 'olrog',
    title: 'Online Report of Grades (OLROG)',
    description:
      'View your official semestral grades, GWA, and credential sync used for OLEA enrollment.',
    url: 'https://umak.edu.ph/olrog',
    category: 'Student Portals',
    icon: 'Award',
    verified: false,
    steps: [
      'Open OLROG using your student number and password.',
      'Select the academic year and semester to view posted faculty grades.',
      'If the direct link is under maintenance, open the Student Portals hub fallback.',
    ],
    loginHelp: PORTAL_LOGIN_HELP,
    requiresUmakAccount: true,
    authType: 'student-portal',
    authHint: 'Sign in with your student number and OLROG password.',
  },
  {
    id: 'olf',
    title: 'Online Faculty Evaluation',
    description:
      'Complete required end-of-term faculty evaluations before viewing final permits or grades.',
    url: 'https://umak.edu.ph/olf',
    category: 'Student Portals',
    icon: 'ClipboardCheck',
    verified: false,
    steps: [
      'Sign in during the announced faculty evaluation period.',
      'Evaluate each enrolled instructor honestly and submit to clear your record.',
    ],
    extraLinks: [
      {
        label: 'Faculty Evaluation Advisories',
        url: 'https://www.umak.edu.ph/category/admissions-advisories/faculty-evaluation/',
      },
    ],
  },
  {
    id: 'olfp',
    title: 'Online Final Permit',
    description:
      'Generate and download your examination permit prior to midterm or final exam week.',
    url: 'https://umak.edu.ph/olfp',
    category: 'Student Portals',
    icon: 'Ticket',
    verified: false,
    steps: [
      'Ensure tuition balances and faculty evaluations are settled.',
      'Log in to OLFP and download or print your exam permit.',
    ],
    loginHelp: PORTAL_LOGIN_HELP,
  },
  {
    id: 'obe',
    title: 'Student O.B.E. Resources',
    description:
      'Access Outcomes-Based Education course syllabi, learning outcomes, and academic modules.',
    url: 'https://umak.edu.ph/obe',
    category: 'Student Portals',
    icon: 'Layers',
    verified: false,
    steps: [
      'Open the Student O.B.E. portal and choose your college or program.',
      'Download course learning plans and competency checklists.',
    ],
  },
  {
    id: 'de',
    title: 'Departmental Examination',
    description:
      'Portal for college departmental exams, qualifying assessments, and exam schedules.',
    url: 'https://umak.edu.ph/de',
    category: 'Student Portals',
    icon: 'FileSpreadsheet',
    verified: false,
    steps: [
      'Confirm your departmental exam schedule with your college coordinator.',
      'Sign in using your UMak student credentials before the scheduled slot.',
    ],
  },
  {
    id: 'virtual-id',
    title: 'Student Virtual ID',
    description:
      'Request or verify your official UMak Student Virtual ID through the Student Portals hub.',
    url: STUDENT_PORTALS_HUB_URL,
    category: 'Student Portals',
    icon: 'IdCard',
    verified: false,
    steps: [
      'Open the Student Portals hub and locate the Student Virtual ID tile.',
      'Follow the verification instructions using your official UMak email.',
    ],
    requiresUmakAccount: true,
    authType: 'umak-google',
    authHint: 'Verified using your official @umak.edu.ph Google account.',
  },
  {
    id: 'hsu-cor',
    title: 'HSU COR Printing',
    description:
      'Print your Higher School ng UMak Certificate of Registration via the Student Portals hub.',
    url: STUDENT_PORTALS_HUB_URL,
    category: 'Student Portals',
    icon: 'Printer',
    verified: false,
    steps: [
      'Visit the Student Portals hub and choose HSU COR Printing.',
      'Sign in with your HSU student credentials to download your COR.',
    ],
  },
  {
    id: 'hsu-exam',
    title: 'HSU Entrance Exam',
    description:
      'Check Higher School ng UMak entrance exam access and updates via the Student Portals hub.',
    url: STUDENT_PORTALS_HUB_URL,
    category: 'Student Portals',
    icon: 'PenTool',
    verified: false,
    steps: [
      'Go to the Student Portals hub and select HSU Entrance Exam.',
      'Prepare your applicant number and valid ID before starting.',
    ],
  },

  // ========================
  // ADMISSIONS
  // ========================
  {
    id: 'admissions-overview',
    title: 'Admissions Overview',
    description:
      'General guidelines, eligibility rules, and pathways for entering the University of Makati.',
    url: 'https://www.umak.edu.ph/?p=531',
    category: 'Admissions',
    icon: 'Compass',
    verified: true,
    steps: [
      'Review eligibility for Makati residents and non-Makati applicants.',
      'Check current application timelines before starting your online form.',
    ],
  },
  {
    id: 'admission-requirements',
    title: 'Admission Requirements',
    description:
      'Complete checklist of academic, medical, and residency documents needed to apply.',
    url: 'https://www.umak.edu.ph/admissions/apply-college/admission-requirements/',
    category: 'Admissions',
    icon: 'ListChecks',
    verified: true,
    steps: [
      'Prepare Form 138 / Grade 12 report card and Certificate of Good Moral Character.',
      'Gather PSA Birth Certificate and Makati voter/residency documents if applicable.',
    ],
  },
  {
    id: 'admissions-freshmen',
    title: 'Freshmen Application',
    description:
      'Online College Admission portal specifically for incoming first-year college freshmen.',
    url: 'https://umak.edu.ph/olca/registration/new',
    category: 'Admissions',
    icon: 'Sparkles',
    verified: true,
    steps: [
      'Fill in your personal and senior high school academic details accurately.',
      'Upload required documents and wait for your admission test permit via email.',
    ],
  },
  {
    id: 'admissions-transferee',
    title: 'Transferee / 2nd Courser',
    description:
      'Apply as a college transferee or second-degree seeker through the dedicated OLCA route.',
    url: 'https://umak.edu.ph/olca/registration/new/transferee',
    category: 'Admissions',
    icon: 'Repeat',
    verified: true,
    steps: [
      'Prepare your Honorable Dismissal / Transfer Credentials and Transcript of Records.',
      'Complete the transferee registration form and monitor CAS updates.',
    ],
  },
  {
    id: 'admissions-shs',
    title: 'SHS Application (HSU)',
    description:
      'Online application for incoming Grade 11 students applying to Higher School ng UMak.',
    url: 'https://umak.edu.ph/olca/SeniorHighSchool/new',
    category: 'Admissions',
    icon: 'School',
    verified: true,
    steps: [
      'Choose your preferred Senior High School track and strand.',
      'Upload your Junior High School report card and complete registration.',
    ],
  },
  {
    id: 'admissions-shs-home',
    title: 'SHS Portal Home',
    description:
      'Main landing page for Senior High School (HSU) applicants to check status and notices.',
    url: 'https://umak.edu.ph/olca/home/',
    category: 'Admissions',
    icon: 'Home',
    verified: true,
  },
  {
    id: 'admissions-results',
    title: 'Admissions Results',
    description:
      'Check official lists of qualifiers, interview schedules, and confirmation instructions.',
    url: 'https://www.umak.edu.ph/admissions-results',
    category: 'Admissions',
    icon: 'CheckCircle2',
    verified: true,
  },
  {
    id: 'admissions-fees-faq',
    title: 'Fees & Tuition FAQ',
    description:
      'Answers on Makati resident subsidies, non-Makati tuition rates, and miscellaneous fees.',
    url: 'https://www.umak.edu.ph/admissions/admissions-faqs/fees/',
    category: 'Admissions',
    icon: 'HelpCircle',
    verified: true,
  },
  {
    id: 'enrollment-procedure',
    title: 'Enrollment Procedure',
    description:
      'Official step-by-step enrollment procedures for continuing, incoming, and returning students.',
    url: 'https://www.umak.edu.ph/?p=11899',
    category: 'Admissions',
    icon: 'Route',
    verified: true,
    extraLinks: [
      { label: 'Alternate Enrollment Guide', url: 'https://www.umak.edu.ph/?p=7169' },
    ],
  },
  {
    id: 'scholarships',
    title: 'Scholarships & Tuition Exemption',
    description:
      'Explore UMak academic scholarships, student assistance, and tuition exemption grants.',
    url: 'https://sites.google.com/umak.edu.ph/admission',
    category: 'Admissions',
    icon: 'Medal',
    verified: true,
    contactEmail: 'cas@umak.edu.ph',
  },
  {
    id: 'filpass-programs',
    title: 'Program Offerings & Verify Documents (FilPass)',
    description:
      'Browse official UMak college degree program offerings and verify digital credentials via FilPass.',
    url: 'https://www.umak.edu.ph/admissions/programofferings/',
    category: 'Admissions',
    icon: 'ShieldCheck',
    verified: true,
    extraLinks: [
      { label: 'UMak Colleges & Institutes', url: 'https://www.umak.edu.ph/academics/college/' },
      { label: 'UMak Homepage (FilPass)', url: 'https://www.umak.edu.ph/' },
    ],
  },

  // ========================
  // OFFICES
  // ========================
  {
    id: 'office-registrar',
    title: 'Office of the University Registrar',
    description:
      'Student records, TOR, certifications, honorable dismissal, and enrollment clearances.',
    url: 'https://www.umak.edu.ph/about/offices/registrar/registrar-services/',
    category: 'Offices',
    icon: 'FileText',
    verified: true,
    hours: 'Mon–Fri, 8:00 AM–5:00 PM',
  },
  {
    id: 'office-accounting',
    title: 'Accounting Office',
    description:
      'Assessment inquiries, Scan to Pay validation, promissory notes, and residency verification.',
    url: 'https://www.umak.edu.ph/?p=3808',
    category: 'Offices',
    icon: 'Calculator',
    verified: true,
    hours: 'Mon–Fri, 8:00 AM–5:00 PM',
    contactPhone: '8882-0684',
    contactEmail: 'accounting@umak.edu.ph',
  },
  {
    id: 'office-ovpaa',
    title: 'VP for Academic Affairs (OVPAA)',
    description:
      'Academic policy oversight, college coordination, and curriculum concerns.',
    url: 'https://www.umak.edu.ph/?p=1089',
    category: 'Offices',
    icon: 'Building2',
    verified: true,
    hours: 'Mon–Fri, 8:00 AM–5:00 PM',
    contactPhone: '8882-0683',
    contactEmail: 'ovpaa@umak.edu.ph',
  },
  {
    id: 'office-cas',
    title: 'Center for Admission & Scholarship',
    description:
      'College admissions processing, entrance examinations, and scholarship applications.',
    url: 'https://sites.google.com/umak.edu.ph/admission',
    category: 'Offices',
    icon: 'BadgeCheck',
    verified: true,
    hours: 'Mon–Fri, 8:00 AM–5:00 PM',
    contactEmail: 'cas@umak.edu.ph',
  },
  {
    id: 'office-itc',
    title: 'Information Technology Center (ITC)',
    description:
      'UMak email password resets, TBL Hub login support, and campus portal troubleshooting.',
    url: 'https://www.umak.edu.ph/about/visitumak/',
    category: 'Offices',
    icon: 'Cpu',
    verified: true,
    hours: 'Mon–Fri, 8:00 AM–5:00 PM',
    contactEmail: 'itc_support@umak.edu.ph',
    steps: [
      'Email itc_support@umak.edu.ph (or itc@umak.edu.ph) using your full name and student number.',
      'Attach a screenshot of the login issue or a copy of your COR/ID for account resets.',
    ],
  },
  {
    id: 'office-ufmo',
    title: 'Facilities Management (UFMO)',
    description:
      'Campus buildings, classrooms, auditoriums, sports oval, and facility booking guidelines.',
    url: 'https://www.umak.edu.ph/about/offices/ufmo/facilities/',
    category: 'Offices',
    icon: 'Landmark',
    verified: true,
    hours: 'Mon–Fri, 8:00 AM–5:00 PM',
  },
  {
    id: 'office-campus-map',
    title: 'UMak Campus Map',
    description:
      'Official University of Makati campus map showing buildings, floors, laboratories, offices, and facilities.',
    url: 'https://www.umak.edu.ph/about/campus-map/',
    category: 'Offices',
    icon: 'MapPin',
    verified: true,
    hours: 'Mon–Fri, 8:00 AM–5:00 PM',
    steps: [
      'Open the official UMak Campus Map page on umak.edu.ph to view buildings, floors, and room allocations.',
    ],
    extraLinks: [
      { label: 'Visit UMak Directory', url: 'https://www.umak.edu.ph/about/visitumak/' },
    ],
  },
  {
    id: 'office-visit',
    title: 'Visit UMak & Campus Directory',
    description:
      'Campus location guide, visitor protocols, and official university contact directory.',
    url: 'https://www.umak.edu.ph/about/visitumak/',
    category: 'Offices',
    icon: 'MapPin',
    verified: true,
    hours: 'Mon–Fri, 8:00 AM–5:00 PM',
    extraLinks: [
      { label: 'Official Campus Map', url: 'https://www.umak.edu.ph/about/campus-map/' },
    ],
  },
  {
    id: 'office-president',
    title: 'Office of the President',
    description: 'Executive office of the University of Makati administration.',
    url: 'https://www.umak.edu.ph/',
    category: 'Offices',
    icon: 'Shield',
    verified: true,
    hours: 'Mon–Fri, 8:00 AM–5:00 PM',
    contactPhone: '8882-0679',
    contactEmail: 'president@umak.edu.ph',
  },
  {
    id: 'office-general',
    title: 'General University Inquiries',
    description:
      'Official University of Makati information desk for general questions and routing.',
    url: 'https://www.umak.edu.ph/',
    category: 'Offices',
    icon: 'Mail',
    verified: true,
    contactEmail: 'info@umak.edu.ph',
  },

  // ========================
  // LEARNING
  // ========================
  {
    id: 'tbl-hub',
    title: 'TBL Hub (LMS & e-Library)',
    description:
      'Technology-Based Learning Hub for online classes, assignments, quizzes, and digital library.',
    url: 'https://tbl.umak.edu.ph/',
    category: 'Learning',
    icon: 'BookMarked',
    verified: true,
    requiresUmakAccount: true,
    authType: 'umak-google',
    authHint: 'Sign in using your official @umak.edu.ph Google Workspace account.',
    steps: [
      'Sign in with your official @umak.edu.ph Google Workspace account.',
      'Open enrolled courses to view announcements, modules, and digital library links.',
    ],
  },
  {
    id: 'learning-handbook',
    title: 'UMak Student Handbook',
    description:
      'Reference grading policies, retention rules, Latin honors, and student organizations.',
    url: 'https://umak.edu.ph/handbook/site/login',
    category: 'Learning',
    icon: 'BookOpen',
    verified: true,
    requiresUmakAccount: true,
    authType: 'umak-google',
    authHint: 'Sign in with your @umak.edu.ph student account.',
  },
  {
    id: 'academic-calendar',
    title: 'Academic Calendar',
    description:
      'Official semester dates, enrollment windows, examination weeks, and university holidays.',
    url: 'https://www.umak.edu.ph/?p=1195',
    category: 'Learning',
    icon: 'CalendarDays',
    verified: true,
  },
  {
    id: 'umak-email',
    title: 'UMak Email (Gmail)',
    description:
      'Access your official @umak.edu.ph student inbox via Google Workspace.',
    url: 'https://mail.google.com',
    category: 'Learning',
    icon: 'Inbox',
    verified: true,
    requiresUmakAccount: true,
    authType: 'umak-google',
    authHint: 'Opens directly into your connected @umak.edu.ph Gmail inbox.',
    steps: [
      'Sign in using your full firstname.lastname or assigned @umak.edu.ph address.',
      'Contact itc_support@umak.edu.ph if you need a password reset.',
    ],
  },

  // ========================
  // FORMS
  // ========================
  {
    id: 'form-medical',
    title: 'Medical Condition Disclosure Form (PDF)',
    description:
      'Downloadable medical disclosure PDF required for enrollment and health clearance.',
    url: 'https://umak.edu.ph/assets/pdf/DISCLOSURE-OF-MEDICAL-CONDITION.pdf',
    category: 'Forms',
    icon: 'HeartPulse',
    verified: true,
    contactEmail: 'medical.requirements@umak.edu.ph',
    steps: [
      'Download and fill out the Medical Condition Disclosure Form PDF accurately.',
      'Email the accomplished form to medical.requirements@umak.edu.ph with your student number.',
    ],
  },
  {
    id: 'form-rvf',
    title: 'Residency Verification Form (PDF)',
    description:
      'Required PDF form to verify Makati residency status for subsidized tuition rates.',
    url: 'https://umak.edu.ph/assets/pdf/RVForm.pdf',
    category: 'Forms',
    icon: 'Home',
    verified: true,
    contactEmail: 'accounting_rvf@umak.edu.ph',
    steps: [
      'Download the Residency Verification Form (RVF) PDF and attach supporting IDs.',
      'Send the completed form to accounting_rvf@umak.edu.ph for verification.',
    ],
  },
  {
    id: 'form-promissory',
    title: 'Promissory Note',
    description:
      'Guidelines and Accounting Office portal for requesting a tuition payment promissory note.',
    url: 'https://www.umak.edu.ph/?p=3808',
    category: 'Forms',
    icon: 'ScrollText',
    verified: true,
    contactPhone: '8882-0684',
    contactEmail: 'accounting@umak.edu.ph',
    steps: [
      'Check the Accounting Office requirements for Promissory Note filing.',
      'Coordinate with accounting@umak.edu.ph or call 8882-0684 before exam week.',
    ],
  },
];

export function getLinkById(id: string): UmakLink | undefined {
  return UMAK_LINKS.find((item) => item.id === id);
}
