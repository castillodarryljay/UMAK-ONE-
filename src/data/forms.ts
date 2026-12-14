export const UMAK_STUDENT_FORMS_URL = 'https://www.umak.edu.ph/student/forms/';
export const UMAK_CLP_FORMS_URL = 'https://www.umak.edu.ph/centers/clp/ojt-forms/';
export const UMAK_REGISTRAR_DOWNLOADS_URL =
  'https://www.umak.edu.ph/about/offices/registrar/registrar-downloads/';
export const UMAK_CLINIC_URL = 'https://www.umak.edu.ph/about/offices/clinic/';

export type FormGroupKey =
  | 'all'
  | 'clinic'
  | 'registrar'
  | 'accounting'
  | 'clp-flowcharts'
  | 'clp-moa'
  | 'clp-pre'
  | 'clp-post'
  | 'clp-other';

export type FormFileFormat =
  | 'PDF'
  | 'PNG'
  | 'JPG'
  | 'Doc / Template'
  | 'Google Form'
  | 'Flowchart'
  | 'Portal';

export interface UmakDownloadableForm {
  id: string;
  code?: string;
  title: string;
  group: Exclude<FormGroupKey, 'all'>;
  groupLabel: string;
  format: FormFileFormat;
  actionLabel: string;
  note?: string;
  importantNotice?: string;
  requiresUmakGmail?: boolean;
  isNew?: boolean;
  /** Verified direct file URL when publicly hosted without portal framing */
  directUrl?: string;
  /** Official UMak website page hosting this form */
  officialPageUrl: string;
  /** Exact visible phrase on the UMak page for browser #:~:text= auto-scroll & highlight */
  highlightText: string;
  /** Tokens used by the live /api/forms resolver to match real links from umak.edu.ph */
  matchKeywords: string[];
  office: string;
  contactEmail?: string;
  contactPhone?: string;
  instructions: string[];
}

export const FORM_GROUPS: Array<{ key: FormGroupKey; label: string; shortLabel: string }> = [
  { key: 'all', label: 'All Forms', shortLabel: 'All' },
  { key: 'clinic', label: 'Clinic Forms', shortLabel: 'Clinic' },
  { key: 'registrar', label: 'Registrar Forms', shortLabel: 'Registrar' },
  { key: 'accounting', label: 'Accounting & Residency', shortLabel: 'Accounting' },
  { key: 'clp-flowcharts', label: 'CLP Flowcharts', shortLabel: 'Flowcharts' },
  { key: 'clp-moa', label: 'Internship MOA', shortLabel: 'MOA' },
  { key: 'clp-pre', label: 'Pre-Deployment', shortLabel: 'Pre-Deploy' },
  { key: 'clp-post', label: 'Post-Deployment', shortLabel: 'Post-Deploy' },
  { key: 'clp-other', label: 'Other CLP Forms', shortLabel: 'Other CLP' },
];

export const CLP_OFFICE_INFO = {
  name: 'Center for Linkages and Placement (CLP)',
  address: '4th Floor, Administrative Building, University of Makati, JP Rizal Ext., West Rembo, Makati City',
  email: 'clp@umak.edu.ph',
  facebook: 'https://www.facebook.com/UMakCLP',
  facebookLabel: 'facebook.com/UMakCLP',
  telephone: '+63 2 8883 1876',
  pageUrl: UMAK_CLP_FORMS_URL,
  studentFormsUpdatedLabel: 'Updated Aug 22, 2025',
  clpUpdatedLabel: 'Updated Dec 2, 2026',
};

export const UMAK_DOWNLOADABLE_FORMS: UmakDownloadableForm[] = [
  // =========================================================================
  // CLINIC DOWNLOADABLE FORMS (umak.edu.ph/student/forms/)
  // =========================================================================
  {
    id: 'clinic-medical-dental-form',
    title: 'Medical and Dental Form',
    group: 'clinic',
    groupLabel: 'Clinic Downloadable Forms',
    format: 'PDF',
    actionLabel: 'View | PDF',
    note: 'Please print back to back on long bond paper.',
    officialPageUrl: UMAK_STUDENT_FORMS_URL,
    highlightText: 'Medical and Dental Form',
    matchKeywords: ['medical and dental', 'medical-and-dental', 'dental form'],
    office: 'UMak Medical and Dental Clinic',
    contactEmail: 'medical.requirements@umak.edu.ph',
    instructions: [
      'Open the official UMak Student Forms page and download the Medical and Dental Form PDF.',
      'Print back-to-back on long bond paper (8.5" x 13").',
      'Accomplish all health history sections completely and bring it to the UMak Clinic for validation.',
    ],
  },
  {
    id: 'clinic-referral-grade11',
    title: 'Medical Referral Slip — Grade 11 Students (X-ray only)',
    group: 'clinic',
    groupLabel: 'Clinic Downloadable Forms',
    format: 'PNG',
    actionLabel: 'View | PNG',
    note: 'For incoming Higher School ng UMak (HSU) Grade 11 students (X-ray only).',
    officialPageUrl: UMAK_STUDENT_FORMS_URL,
    highlightText: 'for Grade 11 Students (X-ray only)',
    matchKeywords: ['grade 11', 'x-ray only', 'xray', 'g11'],
    office: 'UMak Medical and Dental Clinic',
    contactEmail: 'medical.requirements@umak.edu.ph',
    instructions: [
      'Download the Medical Referral Slip (PNG) for Grade 11 Students.',
      'Present the slip at your accredited diagnostic clinic for chest X-ray screening.',
      'Submit the result together with your enrollment medical clearance.',
    ],
  },
  {
    id: 'clinic-referral-firstyear',
    title: 'Medical Referral Slip — First Year Students',
    group: 'clinic',
    groupLabel: 'Clinic Downloadable Forms',
    format: 'PDF',
    actionLabel: 'View | PDF',
    note: 'Standard medical referral slip for incoming first-year college students.',
    officialPageUrl: UMAK_STUDENT_FORMS_URL,
    highlightText: 'for First Year Students',
    matchKeywords: ['first year students', '1st year', 'first-year'],
    office: 'UMak Medical and Dental Clinic',
    contactEmail: 'medical.requirements@umak.edu.ph',
    instructions: [
      'Download the First Year Medical Referral Slip PDF from the UMak Student Forms page.',
      'Print and bring the slip to your laboratory/diagnostic clinic for required exams.',
      'Submit results to the UMak Medical and Dental Clinic during clearance.',
    ],
  },
  {
    id: 'clinic-referral-law',
    title: 'Medical Referral Slip — School of Law Students',
    group: 'clinic',
    groupLabel: 'Clinic Downloadable Forms',
    format: 'JPG',
    actionLabel: 'View | JPG',
    note: 'Dedicated medical referral slip for School of Law (SOL) applicants and students.',
    officialPageUrl: UMAK_STUDENT_FORMS_URL,
    highlightText: 'for School of Law Students',
    matchKeywords: ['school of law', 'law students'],
    office: 'UMak Medical and Dental Clinic',
    contactEmail: 'medical.requirements@umak.edu.ph',
    instructions: [
      'Download the School of Law Medical Referral Slip (JPG).',
      'Print clearly and complete the listed medical laboratory procedures.',
      'Submit your medical results to the UMak Clinic for School of Law clearance.',
    ],
  },
  {
    id: 'clinic-referral-allied-health',
    title: 'Medical Referral Slip — Nursing, Pharmacy & Rad Tech First Year',
    group: 'clinic',
    groupLabel: 'Clinic Downloadable Forms',
    format: 'PDF',
    actionLabel: 'View | PDF',
    note: 'Specialized referral slip for ION, IOP, and Radiologic Technology first-year students.',
    officialPageUrl: UMAK_STUDENT_FORMS_URL,
    highlightText: 'for Nursing, Pharmacy and Rad Tech First Year Students',
    matchKeywords: ['nursing, pharmacy', 'rad tech', 'pharmacy'],
    office: 'UMak Medical and Dental Clinic',
    contactEmail: 'medical.requirements@umak.edu.ph',
    instructions: [
      'Download the Nursing, Pharmacy, and Rad Tech First Year Medical Referral Slip PDF.',
      'Complete all allied-health clinical laboratory and vaccination screening requirements.',
      'Submit cleared results to the UMak Medical and Dental Clinic.',
    ],
  },
  {
    id: 'clinic-medical-disclosure',
    title: 'Medical Condition Disclosure Form',
    group: 'clinic',
    groupLabel: 'Clinic Downloadable Forms',
    format: 'PDF',
    actionLabel: 'Download PDF',
    note: 'Required medical condition disclosure form for enrollment & clinic clearance.',
    directUrl: 'https://umak.edu.ph/assets/pdf/DISCLOSURE-OF-MEDICAL-CONDITION.pdf',
    officialPageUrl: UMAK_STUDENT_FORMS_URL,
    highlightText: 'Medical and Dental Form',
    matchKeywords: ['disclosure', 'medical condition'],
    office: 'UMak Medical and Dental Clinic',
    contactEmail: 'medical.requirements@umak.edu.ph',
    instructions: [
      'Download the Medical Condition Disclosure Form PDF directly.',
      'Fill out all fields accurately and affix your signature (and parent/guardian signature if minor).',
      'Email the accomplished form to medical.requirements@umak.edu.ph with your student number.',
    ],
  },

  // =========================================================================
  // OFFICE OF THE UNIVERSITY REGISTRAR FORMS (umak.edu.ph/student/forms/)
  // =========================================================================
  {
    id: 'registrar-inc-completion',
    code: 'UMak-UR-QF-16',
    title: 'INC Grade Completion Form',
    group: 'registrar',
    groupLabel: 'Office of the University Registrar',
    format: 'PDF',
    actionLabel: 'View | PDF',
    note: 'Official form to process and record completion of an Incomplete (INC) grade.',
    officialPageUrl: UMAK_STUDENT_FORMS_URL,
    highlightText: 'INC Grade Completion Form (UMak-UR-QF-16)',
    matchKeywords: ['umak-ur-qf-16', 'inc grade completion', 'inc-grade'],
    office: 'Office of the University Registrar (OUR)',
    instructions: [
      'Download and print the INC Grade Completion Form (UMak-UR-QF-16).',
      'Have your subject professor record your final grade and sign the completion form.',
      'Secure College Dean endorsement and submit to the Office of the University Registrar within the 1-year completion period.',
    ],
  },
  {
    id: 'registrar-loa-2025',
    code: 'LOA-2025',
    title: 'Leave of Absence (LOA) Form (2025)',
    group: 'registrar',
    groupLabel: 'Office of the University Registrar',
    format: 'PDF',
    actionLabel: 'View | PDF',
    note: 'Updated 2025 Leave of Absence application form for students pausing enrollment.',
    officialPageUrl: UMAK_STUDENT_FORMS_URL,
    highlightText: 'Leave of Absence (LOA) FORM (2025)',
    matchKeywords: ['leave of absence', 'loa form', 'loa-form'],
    office: 'Office of the University Registrar (OUR)',
    instructions: [
      'Download and accomplish the Leave of Absence (LOA) Form (2025).',
      'State your reason and intended semester of return, then secure adviser and College Dean approval.',
      'File the approved form at the Office of the University Registrar before the LOA deadline.',
    ],
  },
  {
    id: 'registrar-erar',
    code: 'ERAR',
    title: 'Enrolment Requirements and Acknowledgement Receipt Form (ERAR)',
    group: 'registrar',
    groupLabel: 'Office of the University Registrar',
    format: 'PDF',
    actionLabel: 'View | PDF',
    note: 'Checklist and acknowledgement receipt for submitted enrollment credentials.',
    officialPageUrl: UMAK_STUDENT_FORMS_URL,
    highlightText: 'Enrolment Requirements and Acknowledgement Receipt Form (ERAR)',
    matchKeywords: ['erar', 'acknowledgement receipt', 'enrolment requirements'],
    office: 'Office of the University Registrar (OUR)',
    instructions: [
      'Download and print the ERAR PDF form.',
      'List all submitted and pending admission/enrollment credentials (Form 138, PSA, Good Moral, etc.).',
      'Present to the Registrar window during document submission and keep your signed acknowledgement copy.',
    ],
  },
  {
    id: 'registrar-downloads-portal',
    title: 'Registrar Downloads & Clearance Archive',
    group: 'registrar',
    groupLabel: 'Office of the University Registrar',
    format: 'Portal',
    actionLabel: 'Open Portal',
    note: 'Additional Registrar downloadable forms, shifting/readmission forms, and OLTRA links.',
    officialPageUrl: UMAK_REGISTRAR_DOWNLOADS_URL,
    highlightText: 'Registrar',
    matchKeywords: ['registrar-downloads'],
    office: 'Office of the University Registrar (OUR)',
    instructions: [
      'Open the official Office of the University Registrar Downloads page.',
      'Select any additional Registrar form needed for shifting, readmission, or credential requests.',
      'Book document pickup appointments via OLTRA (umak.edu.ph/appointment).',
    ],
  },

  // =========================================================================
  // ACCOUNTING & RESIDENCY FORMS
  // =========================================================================
  {
    id: 'accounting-rvf',
    code: 'RVF',
    title: 'Residency Verification Form (RVF)',
    group: 'accounting',
    groupLabel: 'Accounting & Residency Forms',
    format: 'PDF',
    actionLabel: 'Download PDF',
    note: 'Verify Makati City residency status to qualify for subsidized tuition rates.',
    directUrl: 'https://umak.edu.ph/assets/pdf/RVForm.pdf',
    officialPageUrl: 'https://www.umak.edu.ph/?p=3808',
    highlightText: 'Residency Verification',
    matchKeywords: ['rvform', 'residency verification'],
    office: 'UMak Accounting Office',
    contactEmail: 'accounting_rvf@umak.edu.ph',
    contactPhone: '8882-0684',
    instructions: [
      'Download the Residency Verification Form (RVF) PDF directly.',
      'Attach proof of Makati residency (Voter’s Certification, Barangay Certificate, or valid Makati ID).',
      'Email the completed packet to accounting_rvf@umak.edu.ph for verification.',
    ],
  },
  {
    id: 'accounting-promissory-note',
    title: 'Promissory Note Request & Guidelines',
    group: 'accounting',
    groupLabel: 'Accounting & Residency Forms',
    format: 'Portal',
    actionLabel: 'Open Guide',
    note: 'Official Accounting Office procedure for requesting tuition payment promissory notes.',
    officialPageUrl: 'https://www.umak.edu.ph/?p=3808',
    highlightText: 'Promissory',
    matchKeywords: ['promissory'],
    office: 'UMak Accounting Office',
    contactEmail: 'accounting@umak.edu.ph',
    contactPhone: '8882-0684',
    instructions: [
      'Open the UMak Accounting Office portal and review current Promissory Note filing deadlines.',
      'Prepare a signed letter of request and parent/guardian ID before midterm or final exam week.',
      'Coordinate via accounting@umak.edu.ph or call 8882-0684.',
    ],
  },

  // =========================================================================
  // CLP PROCESS FLOWCHARTS (umak.edu.ph/centers/clp/ojt-forms/)
  // =========================================================================
  {
    id: 'clp-flowchart-templated-moa',
    title: 'Processing of Templated Internship Partnership Contract',
    group: 'clp-flowcharts',
    groupLabel: 'CLP Process Flowcharts',
    format: 'Flowchart',
    actionLabel: 'View here',
    note: 'Step-by-step flowchart for standard UMak templated internship MOA processing.',
    requiresUmakGmail: true,
    officialPageUrl: UMAK_CLP_FORMS_URL,
    highlightText: 'Processing of Templated Internship Partnership Contract',
    matchKeywords: ['templated internship partnership', 'templated'],
    office: CLP_OFFICE_INFO.name,
    contactEmail: CLP_OFFICE_INFO.email,
    contactPhone: CLP_OFFICE_INFO.telephone,
    instructions: [
      'Sign in with your official @umak.edu.ph Gmail account if prompted.',
      'Review every approval office and turnaround time before submitting your MOA packet.',
    ],
  },
  {
    id: 'clp-flowchart-non-internship',
    title: 'Processing of Non-Internship Partnership Contract',
    group: 'clp-flowcharts',
    groupLabel: 'CLP Process Flowcharts',
    format: 'Flowchart',
    actionLabel: 'View here',
    note: 'Process flowchart for non-internship institutional partnership agreements.',
    requiresUmakGmail: true,
    officialPageUrl: UMAK_CLP_FORMS_URL,
    highlightText: 'Processing of Non-Internship Partnership Contract',
    matchKeywords: ['non-internship partnership', 'non-internship'],
    office: CLP_OFFICE_INFO.name,
    contactEmail: CLP_OFFICE_INFO.email,
    contactPhone: CLP_OFFICE_INFO.telephone,
    instructions: [
      'Sign in with your @umak.edu.ph Gmail account to open the flowchart.',
      'Follow the CLP review and signatory workflow for non-internship partnerships.',
    ],
  },
  {
    id: 'clp-flowchart-deployment',
    title: 'Internship Deployment Process',
    group: 'clp-flowcharts',
    groupLabel: 'CLP Process Flowcharts',
    format: 'Flowchart',
    actionLabel: 'View here',
    note: 'Complete OJT/internship deployment workflow from endorsement to clearance.',
    requiresUmakGmail: true,
    officialPageUrl: UMAK_CLP_FORMS_URL,
    highlightText: 'Internship Deployment Process',
    matchKeywords: ['internship deployment process', 'deployment process'],
    office: CLP_OFFICE_INFO.name,
    contactEmail: CLP_OFFICE_INFO.email,
    contactPhone: CLP_OFFICE_INFO.telephone,
    instructions: [
      'Open the Internship Deployment Process flowchart using your UMak Gmail.',
      'Confirm all pre-deployment requirements before your first day at the Host Training Establishment (HTE).',
    ],
  },

  // =========================================================================
  // CLP PROCESSING OF INTERNSHIP MOA REQUIREMENTS
  // =========================================================================
  {
    id: 'clp-qf-04',
    code: 'CLP-QF-04',
    title: 'Partnership Review Form',
    group: 'clp-moa',
    groupLabel: 'Processing of Internship MOA Requirements',
    format: 'Doc / Template',
    actionLabel: 'Download',
    note: 'To edit, sign in with your UMak Gmail and click FILE > Make a copy or Download.',
    requiresUmakGmail: true,
    officialPageUrl: UMAK_CLP_FORMS_URL,
    highlightText: 'CLP-QF-04 Partnership Review Form',
    matchKeywords: ['clp-qf-04', 'partnership review form'],
    office: CLP_OFFICE_INFO.name,
    contactEmail: CLP_OFFICE_INFO.email,
    contactPhone: CLP_OFFICE_INFO.telephone,
    instructions: [
      'Sign in using your official @umak.edu.ph Google account.',
      'Open CLP-QF-04 and click FILE > Make a copy or Download before editing.',
      'Submit with your Internship MOA package to CLP (4th Floor, Admin Bldg).',
    ],
  },
  {
    id: 'clp-qf-05',
    code: 'CLP-QF-05',
    title: 'Internship MOA Template',
    group: 'clp-moa',
    groupLabel: 'Processing of Internship MOA Requirements',
    format: 'Doc / Template',
    actionLabel: 'Download',
    note: 'Official UMak Memorandum of Agreement template for Host Training Establishments.',
    requiresUmakGmail: true,
    officialPageUrl: UMAK_CLP_FORMS_URL,
    highlightText: 'CLP-QF-05 Internship MOA Template',
    matchKeywords: ['clp-qf-05', 'internship moa template'],
    office: CLP_OFFICE_INFO.name,
    contactEmail: CLP_OFFICE_INFO.email,
    contactPhone: CLP_OFFICE_INFO.telephone,
    instructions: [
      'Open using your @umak.edu.ph email and click FILE > Make a copy or Download.',
      'Coordinate with your Host Training Establishment (HTE) legal/HR team and College Internship Coordinator.',
      'Submit for CLP review and university notarization/signing.',
    ],
  },
  {
    id: 'clp-qf-16',
    code: 'CLP-QF-16',
    title: 'Partnership Feedback Form (in gForm)',
    group: 'clp-moa',
    groupLabel: 'Processing of Internship MOA Requirements',
    format: 'Google Form',
    actionLabel: 'Get Link',
    note: 'For renewal contracts.',
    requiresUmakGmail: true,
    officialPageUrl: UMAK_CLP_FORMS_URL,
    highlightText: 'CLP-QF-16 Partnership Feedback Form',
    matchKeywords: ['clp-qf-16', 'partnership feedback form'],
    office: CLP_OFFICE_INFO.name,
    contactEmail: CLP_OFFICE_INFO.email,
    contactPhone: CLP_OFFICE_INFO.telephone,
    instructions: [
      'Required when renewing an existing UMak internship partnership contract.',
      'Open the Google Form link using your UMak Gmail account and submit feedback.',
    ],
  },
  {
    id: 'clp-qf-017',
    code: 'CLP-QF-017',
    title: 'SIPP Internship Contract Template',
    group: 'clp-moa',
    groupLabel: 'Processing of Internship MOA Requirements',
    format: 'Doc / Template',
    actionLabel: 'Download',
    note: 'To be prepared by College Internship Coordinator.',
    requiresUmakGmail: true,
    officialPageUrl: UMAK_CLP_FORMS_URL,
    highlightText: 'CLP-QF-017 SIPP Internship Contract Template',
    matchKeywords: ['clp-qf-017', 'sipp internship contract'],
    office: CLP_OFFICE_INFO.name,
    contactEmail: CLP_OFFICE_INFO.email,
    contactPhone: CLP_OFFICE_INFO.telephone,
    instructions: [
      'Prepared by your College Internship Coordinator for Student Internship Program in the Philippines (SIPP).',
      'Use UMak Gmail and click FILE > Make a copy or Download to edit.',
    ],
  },
  {
    id: 'clp-qf-018',
    code: 'CLP-QF-018',
    title: 'SIPP Internship Training Plan Template',
    group: 'clp-moa',
    groupLabel: 'Processing of Internship MOA Requirements',
    format: 'Doc / Template',
    actionLabel: 'Download',
    note: 'To be prepared by College Internship Coordinator.',
    requiresUmakGmail: true,
    officialPageUrl: UMAK_CLP_FORMS_URL,
    highlightText: 'CLP-QF-018 SIPP Internship Training Plan Template',
    matchKeywords: ['clp-qf-018', 'sipp internship training plan'],
    office: CLP_OFFICE_INFO.name,
    contactEmail: CLP_OFFICE_INFO.email,
    contactPhone: CLP_OFFICE_INFO.telephone,
    instructions: [
      'Prepared by your College Internship Coordinator together with the Host Training Establishment.',
      'Use UMak Gmail and click FILE > Make a copy or Download to edit.',
    ],
  },

  // =========================================================================
  // CLP PRE-DEPLOYMENT REQUIREMENTS
  // =========================================================================
  {
    id: 'clp-qf-06',
    code: 'CLP-QF-06',
    title: 'Internship Endorsement and Approval Form',
    group: 'clp-pre',
    groupLabel: 'Pre-Deployment Requirements',
    format: 'Doc / Template',
    actionLabel: 'Download',
    note: 'New updated form. Use UMak Gmail and click FILE > Make a copy or Download.',
    isNew: true,
    requiresUmakGmail: true,
    officialPageUrl: UMAK_CLP_FORMS_URL,
    highlightText: 'CLP-QF-06 Internship Endorsement and Approval Form',
    matchKeywords: ['clp-qf-06', 'endorsement and approval'],
    office: CLP_OFFICE_INFO.name,
    contactEmail: CLP_OFFICE_INFO.email,
    contactPhone: CLP_OFFICE_INFO.telephone,
    instructions: [
      'Open the latest [NEW] CLP-QF-06 template using your UMak Gmail.',
      'Click FILE > Make a copy or Download, fill in your internship details, and secure coordinator/dean signatures.',
    ],
  },
  {
    id: 'clp-qf-19',
    code: 'CLP-QF-19',
    title: 'Internship Endorsement Letter (Makati City Hall Deployment)',
    group: 'clp-pre',
    groupLabel: 'Pre-Deployment Requirements',
    format: 'Doc / Template',
    actionLabel: 'View',
    note: 'Makati City Hall Deployment Template.',
    requiresUmakGmail: true,
    officialPageUrl: UMAK_CLP_FORMS_URL,
    highlightText: 'CLP-QF-19 Internship Endorsement Letter',
    matchKeywords: ['clp-qf-19', 'makati city hall deployment', 'endorsement letter'],
    office: CLP_OFFICE_INFO.name,
    contactEmail: CLP_OFFICE_INFO.email,
    contactPhone: CLP_OFFICE_INFO.telephone,
    instructions: [
      'Use this template specifically if you are deployed to a Makati City Hall office or department.',
      'Sign in with your UMak Gmail and click FILE > Make a copy or Download.',
    ],
  },
  {
    id: 'clp-qf-07',
    code: 'CLP-QF-07',
    title: 'Medical Endorsement Slip',
    group: 'clp-pre',
    groupLabel: 'Pre-Deployment Requirements',
    format: 'Doc / Template',
    actionLabel: 'Download',
    note: 'Pre-deployment medical clearance endorsement slip for OJT students.',
    requiresUmakGmail: true,
    officialPageUrl: UMAK_CLP_FORMS_URL,
    highlightText: 'CLP-QF-07 Medical Endorsement Slip',
    matchKeywords: ['clp-qf-07', 'medical endorsement slip'],
    office: CLP_OFFICE_INFO.name,
    contactEmail: CLP_OFFICE_INFO.email,
    contactPhone: CLP_OFFICE_INFO.telephone,
    instructions: [
      'Download CLP-QF-07 using your UMak Gmail account.',
      'Bring this slip to the UMak Medical & Dental Clinic for pre-deployment fit-to-work clearance.',
    ],
  },
  {
    id: 'clp-qf-08',
    code: 'CLP-QF-08',
    title: 'Consent and Agreement Form',
    group: 'clp-pre',
    groupLabel: 'Pre-Deployment Requirements',
    format: 'Doc / Template',
    actionLabel: 'Download',
    note: 'Parent/guardian and student internship consent and waiver agreement.',
    requiresUmakGmail: true,
    officialPageUrl: UMAK_CLP_FORMS_URL,
    highlightText: 'CLP-QF-08 Consent and Agreement Form',
    matchKeywords: ['clp-qf-08', 'consent and agreement'],
    office: CLP_OFFICE_INFO.name,
    contactEmail: CLP_OFFICE_INFO.email,
    contactPhone: CLP_OFFICE_INFO.telephone,
    instructions: [
      'Download CLP-QF-08 and fill in student and parent/guardian details completely.',
      'Have it signed (and notarized if required by your college/CLP) before deployment.',
    ],
  },
  {
    id: 'clp-qf-09',
    code: 'CLP-QF-09',
    title: 'Temporary Student Registration Information Form',
    group: 'clp-pre',
    groupLabel: 'Pre-Deployment Requirements',
    format: 'Doc / Template',
    actionLabel: 'Download',
    note: 'In cases COR (Certificate of Registration) is not yet available.',
    requiresUmakGmail: true,
    officialPageUrl: UMAK_CLP_FORMS_URL,
    highlightText: 'CLP-QF-09 Temporary Student Registration Information Form',
    matchKeywords: ['clp-qf-09', 'temporary student registration'],
    office: CLP_OFFICE_INFO.name,
    contactEmail: CLP_OFFICE_INFO.email,
    contactPhone: CLP_OFFICE_INFO.telephone,
    instructions: [
      'Use CLP-QF-09 if your official Certificate of Registration (COR) is still being processed.',
      'Download via UMak Gmail and have your college/registrar validate enrollment.',
    ],
  },
  {
    id: 'clp-nda-inhouse',
    code: 'UMAK-NDA',
    title: 'UMAK Confidentiality and Non-Disclosure Undertaking Agreement',
    group: 'clp-pre',
    groupLabel: 'Pre-Deployment Requirements',
    format: 'Doc / Template',
    actionLabel: 'Download',
    note: 'For in-house OJT (students deployed inside University of Makati offices).',
    requiresUmakGmail: true,
    officialPageUrl: UMAK_CLP_FORMS_URL,
    highlightText: 'UMAK-Confidentiality and Non-Disclosure Undertaking Agreement',
    matchKeywords: ['non-disclosure', 'confidentiality', 'in-house ojt'],
    office: CLP_OFFICE_INFO.name,
    contactEmail: CLP_OFFICE_INFO.email,
    contactPhone: CLP_OFFICE_INFO.telephone,
    instructions: [
      'Required for students taking in-house OJT within University of Makati offices or centers.',
      'Open with UMak Gmail, click FILE > Make a copy or Download, and submit signed copies to CLP.',
    ],
  },

  // =========================================================================
  // CLP POST-DEPLOYMENT REQUIREMENTS
  // =========================================================================
  {
    id: 'clp-cert-completion',
    title: 'Certificate of Completion (Template only)',
    group: 'clp-post',
    groupLabel: 'Post-Deployment Requirements',
    format: 'Doc / Template',
    actionLabel: 'Download',
    note: 'Send this template to your training supervisor.',
    requiresUmakGmail: true,
    officialPageUrl: UMAK_CLP_FORMS_URL,
    highlightText: 'Certificate of Completion (Template only)',
    matchKeywords: ['certificate of completion'],
    office: CLP_OFFICE_INFO.name,
    contactEmail: CLP_OFFICE_INFO.email,
    contactPhone: CLP_OFFICE_INFO.telephone,
    instructions: [
      'Download the Certificate of Completion template via your UMak Gmail.',
      'Send the template to your HTE training supervisor to issue on company letterhead with total rendered hours.',
    ],
  },
  {
    id: 'clp-qf-10',
    code: 'CLP-QF-10',
    title: 'Rating Form',
    group: 'clp-post',
    groupLabel: 'Post-Deployment Requirements',
    format: 'Doc / Template',
    actionLabel: 'Download',
    note: 'Send this form to your training supervisor.',
    requiresUmakGmail: true,
    officialPageUrl: UMAK_CLP_FORMS_URL,
    highlightText: 'CLP-QF-10 Rating Form',
    matchKeywords: ['clp-qf-10', 'rating form'],
    office: CLP_OFFICE_INFO.name,
    contactEmail: CLP_OFFICE_INFO.email,
    contactPhone: CLP_OFFICE_INFO.telephone,
    instructions: [
      'Download CLP-QF-10 Rating Form and forward it to your immediate training supervisor.',
      'Collect the sealed/signed performance rating for submission to your internship adviser.',
    ],
  },
  {
    id: 'clp-qf-11',
    code: 'CLP-QF-11',
    title: 'Evaluation Form (GFORM)',
    group: 'clp-post',
    groupLabel: 'Post-Deployment Requirements',
    format: 'Google Form',
    actionLabel: 'Open GForm',
    note: 'Online internship evaluation Google Form.',
    importantNotice:
      'Important Reminder: Although the evaluation form is now available via Google Forms, students are still required to print and accomplish the paper-based evaluation form.',
    requiresUmakGmail: true,
    officialPageUrl: UMAK_CLP_FORMS_URL,
    highlightText: 'CLP-QF-11 Evaluation Form (GFORM)',
    matchKeywords: ['clp-qf-11', 'evaluation form'],
    office: CLP_OFFICE_INFO.name,
    contactEmail: CLP_OFFICE_INFO.email,
    contactPhone: CLP_OFFICE_INFO.telephone,
    instructions: [
      'Complete CLP-QF-11 online via Google Forms using your UMak Gmail.',
      'Important: Also print and accomplish the paper-based evaluation form per CLP’s temporary filing requirement.',
    ],
  },
  {
    id: 'clp-tally-sheet',
    title: 'Tally Sheet (Accomplished Flexible Learning Modalities)',
    group: 'clp-post',
    groupLabel: 'Post-Deployment Requirements',
    format: 'Doc / Template',
    actionLabel: 'Download',
    note: 'For Accomplished Flexible Learning Modalities.',
    requiresUmakGmail: true,
    officialPageUrl: UMAK_CLP_FORMS_URL,
    highlightText: 'Tally Sheet',
    matchKeywords: ['tally sheet', 'flexible learning modalities'],
    office: CLP_OFFICE_INFO.name,
    contactEmail: CLP_OFFICE_INFO.email,
    contactPhone: CLP_OFFICE_INFO.telephone,
    instructions: [
      'Download the Tally Sheet template via UMak Gmail (FILE > Make a copy or Download).',
      'Log all accomplished flexible learning modalities and hours for coordinator validation.',
    ],
  },
  {
    id: 'clp-qf-13',
    code: 'CLP-QF-13',
    title: 'Internship Semestral Form',
    group: 'clp-post',
    groupLabel: 'Post-Deployment Requirements',
    format: 'Doc / Template',
    actionLabel: 'Download',
    note: 'To be prepared by College Internship Coordinator/Adviser.',
    requiresUmakGmail: true,
    officialPageUrl: UMAK_CLP_FORMS_URL,
    highlightText: 'CLP-QF-13 Internship Semestral Form',
    matchKeywords: ['clp-qf-13', 'semestral form'],
    office: CLP_OFFICE_INFO.name,
    contactEmail: CLP_OFFICE_INFO.email,
    contactPhone: CLP_OFFICE_INFO.telephone,
    instructions: [
      'Prepared by the College Internship Coordinator or Adviser at the end of the semester.',
      'Use UMak Gmail and click FILE > Make a copy or Download.',
    ],
  },
  {
    id: 'clp-qf-14',
    code: 'CLP-QF-14',
    title: 'Internship Clearance Form',
    group: 'clp-post',
    groupLabel: 'Post-Deployment Requirements',
    format: 'Doc / Template',
    actionLabel: 'Download',
    note: 'To be prepared by College Internship Coordinator/Adviser.',
    requiresUmakGmail: true,
    officialPageUrl: UMAK_CLP_FORMS_URL,
    highlightText: 'CLP-QF-14 Internship Clearance Form',
    matchKeywords: ['clp-qf-14', 'internship clearance'],
    office: CLP_OFFICE_INFO.name,
    contactEmail: CLP_OFFICE_INFO.email,
    contactPhone: CLP_OFFICE_INFO.telephone,
    instructions: [
      'Prepared by your College Internship Coordinator/Adviser upon completion of all post-deployment requirements.',
      'Submit with your completed post-deployment packet to finalize OJT clearance.',
    ],
  },

  // =========================================================================
  // CLP OTHER FORMS
  // =========================================================================
  {
    id: 'clp-qf-02',
    code: 'CLP-QF-02',
    title: 'CLP Document Request Form',
    group: 'clp-other',
    groupLabel: 'Other CLP Forms',
    format: 'Doc / Template',
    actionLabel: 'Download',
    note: 'Request official internship certifications or records from CLP.',
    requiresUmakGmail: true,
    officialPageUrl: UMAK_CLP_FORMS_URL,
    highlightText: 'CLP-QF-02 CLP Document Request Form',
    matchKeywords: ['clp-qf-02', 'document request form'],
    office: CLP_OFFICE_INFO.name,
    contactEmail: CLP_OFFICE_INFO.email,
    contactPhone: CLP_OFFICE_INFO.telephone,
    instructions: [
      'Download CLP-QF-02 using your UMak Gmail account.',
      'Specify the CLP document needed and submit to clp@umak.edu.ph or the CLP office (4th Floor, Admin Bldg).',
    ],
  },
  {
    id: 'clp-qf-20',
    code: 'CLP-QF-20',
    title: 'CLP Uniform Exception Request Form',
    group: 'clp-other',
    groupLabel: 'Other CLP Forms',
    format: 'Doc / Template',
    actionLabel: 'Download',
    note: 'Request approval for an internship uniform exemption or alternate attire.',
    requiresUmakGmail: true,
    officialPageUrl: UMAK_CLP_FORMS_URL,
    highlightText: 'CLP-QF-20 CLP Uniform Exception Request Form',
    matchKeywords: ['clp-qf-20', 'uniform exception'],
    office: CLP_OFFICE_INFO.name,
    contactEmail: CLP_OFFICE_INFO.email,
    contactPhone: CLP_OFFICE_INFO.telephone,
    instructions: [
      'Download CLP-QF-20 and indicate the HTE dress code requirement or reason for exception.',
      'Secure coordinator endorsement and submit to CLP.',
    ],
  },
  {
    id: 'clp-qf-21',
    code: 'CLP-QF-21',
    title: 'CLP Reconsideration Request for Certificate of Attendance',
    group: 'clp-other',
    groupLabel: 'Other CLP Forms',
    format: 'Doc / Template',
    actionLabel: 'Download',
    note: 'File a reconsideration request regarding a CLP orientation/seminar Certificate of Attendance.',
    requiresUmakGmail: true,
    officialPageUrl: UMAK_CLP_FORMS_URL,
    highlightText: 'CLP-QF-21 CLP Reconsideration Request for Certificate of Attendance',
    matchKeywords: ['clp-qf-21', 'reconsideration request', 'certificate of attendance'],
    office: CLP_OFFICE_INFO.name,
    contactEmail: CLP_OFFICE_INFO.email,
    contactPhone: CLP_OFFICE_INFO.telephone,
    instructions: [
      'Download CLP-QF-21 via UMak Gmail and attach supporting proof of attendance.',
      'Submit directly to CLP (4th Floor, Admin Bldg) or email clp@umak.edu.ph.',
    ],
  },
];

export function getFormById(id: string): UmakDownloadableForm | undefined {
  return UMAK_DOWNLOADABLE_FORMS.find((f) => f.id === id);
}
