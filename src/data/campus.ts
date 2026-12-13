export type CampusUnitType = 'College' | 'Institute' | 'Senior High';

export interface CampusUnit {
  id: string;
  acronym: string;
  name: string;
  type: CampusUnitType;
  summary: string;
  programs: string[];
  url?: string;
  email?: string;
  building: string;
}

export interface CampusOffice {
  id: string;
  name: string;
  role: string;
  phone?: string;
  emails?: string[];
  url: string;
  hours: string;
}

export const CAMPUS_INFO = {
  name: 'University of Makati',
  motto: 'Aim High, UMak',
  mascot: 'Heron',
  address: 'J. P. Rizal Extension, West Rembo, Taguig',
  hours: 'Mon–Fri, 8:00 AM–5:00 PM',
  mapsUrl:
    'https://www.google.com/maps/search/?api=1&query=University+of+Makati+J.P.+Rizal+Extension+West+Rembo+Taguig',
  websiteUrl: 'https://www.umak.edu.ph/',
  directoryUrl: 'https://www.umak.edu.ph/about/visitumak/',
};

export const CAMPUS_UNITS: CampusUnit[] = [
  {
    id: 'coahs',
    acronym: 'COAHS',
    name: 'College of Allied Health Studies',
    type: 'College',
    summary:
      'Prepares compassionate healthcare professionals through clinical training and community health immersion.',
    programs: [
      'BS Radiologic Technology',
      'BS Pharmacy',
      'Allied Health Sciences Foundations',
    ],
    building: 'Health & Physical Science Building',
  },
  {
    id: 'cal',
    acronym: 'CAL',
    name: 'College of Arts and Letters',
    type: 'College',
    summary:
      'Cultivates critical thinkers, communicators, performers, and creative storytellers grounded in humanities.',
    programs: [
      'BA Communication and Service Management',
      'BA Multimedia Arts',
      'Theater & Performing Arts',
    ],
    url: 'https://www.umak.edu.ph/?p=870',
    email: 'cal@umak.edu.ph',
    building: 'Academic Building II',
  },
  {
    id: 'cbfs',
    acronym: 'CBFS',
    name: 'College of Business and Financial Science',
    type: 'College',
    summary:
      'Equips future Makati business leaders in financial management, marketing, entrepreneurship, and office administration.',
    programs: [
      'BSBA Financial Management',
      'BSBA Marketing Management',
      'BS Entrepreneurship',
      'BS Office Administration',
    ],
    url: 'https://www.umak.edu.ph/?p=873',
    building: 'Academic Building I',
  },
  {
    id: 'ccs',
    acronym: 'CCS',
    name: 'College of Computer Science',
    type: 'College',
    summary:
      'Drives innovation in software engineering, information technology, networks, and applied computing.',
    programs: [
      'BS Computer Science',
      'BS Information Technology',
      'Associate in Application Development',
    ],
    building: 'Academic Building III (IT Wing)',
  },
  {
    id: 'scope',
    acronym: 'SCOPE',
    name: 'School of Continuing, Open and Professional Education',
    type: 'College',
    summary:
      'Offers flexible open-learning pathways, executive certificates, and professional upskilling for working learners.',
    programs: [
      'Open Learning Degree Programs',
      'Professional Continuing Education',
      'Executive Certificate Courses',
    ],
    building: 'Administration Building',
  },
  {
    id: 'ioa',
    acronym: 'IoA',
    name: 'Institute of Accountancy',
    type: 'Institute',
    summary:
      'Develops ethical Certified Public Accountants and financial analysts with rigorous audit and taxation training.',
    programs: [
      'BS Accountancy',
      'BS Management Accounting',
    ],
    url: 'https://www.umak.edu.ph/?p=7419',
    email: 'ioa@umak.edu.ph',
    building: 'Academic Building I',
  },
  {
    id: 'ion',
    acronym: 'IoN',
    name: 'Institute of Nursing',
    type: 'Institute',
    summary:
      'Trains globally competitive nurses through simulation labs and hospital clinical rotations.',
    programs: ['BS Nursing'],
    url: 'https://www.umak.edu.ph/?p=2185',
    building: 'Health & Physical Science Building',
  },
  {
    id: 'iop',
    acronym: 'IoP',
    name: 'Institute of Pharmacy',
    type: 'Institute',
    summary:
      'Focuses on pharmaceutical sciences, clinical dispensing, and community medication safety.',
    programs: ['BS Pharmacy'],
    building: 'Health & Physical Science Building',
  },
  {
    id: 'iihs',
    acronym: 'IIHS',
    name: 'Institute of Imaging and Health Sciences',
    type: 'Institute',
    summary:
      'Specializes in medical imaging technology, radiation safety, and diagnostic healthcare support.',
    programs: ['BS Radiologic Technology'],
    building: 'Health & Physical Science Building',
  },
  {
    id: 'itest',
    acronym: 'ITEST',
    name: 'Institute of Technical Education and Skills Training',
    type: 'Institute',
    summary:
      'Delivers hands-on technical-vocational training and industry-certified skills programs.',
    programs: [
      'Technical-Vocational Diploma Tracks',
      'Industry Competency Certifications',
    ],
    building: 'Technical Skills Annex',
  },
  {
    id: 'hsu',
    acronym: 'HSU',
    name: 'Higher School ng UMak',
    type: 'Senior High',
    summary:
      'UMak Senior High School preparing Grade 11 and 12 Herons across Academic, Arts, Sports, and Tech-Voc strands.',
    programs: [
      'STEM, ABM, HUMSS Academic Strands',
      'Arts & Design Track',
      'Technical-Vocational-Livelihood Track',
    ],
    url: 'https://umak.edu.ph/olca/home/',
    building: 'HSU Campus Wing',
  },
];

export const CAMPUS_OFFICES: CampusOffice[] = [
  {
    id: 'registrar',
    name: 'Office of the University Registrar',
    role: 'Records, TOR, COR, clearances, and OLTRA appointments',
    url: 'https://www.umak.edu.ph/about/offices/registrar/registrar-services/',
    hours: 'Mon–Fri, 8:00 AM–5:00 PM',
  },
  {
    id: 'accounting',
    name: 'Accounting Office',
    role: 'Tuition assessment, Scan to Pay validation, RVF, and Promissory Notes',
    phone: '8882-0684',
    emails: ['accounting@umak.edu.ph', 'accounting_rvf@umak.edu.ph'],
    url: 'https://www.umak.edu.ph/?p=3808',
    hours: 'Mon–Fri, 8:00 AM–5:00 PM',
  },
  {
    id: 'ovpaa',
    name: 'VP for Academic Affairs (OVPAA)',
    role: 'Academic policies, faculty coordination, and college affairs',
    phone: '8882-0683',
    emails: ['ovpaa@umak.edu.ph'],
    url: 'https://www.umak.edu.ph/?p=1089',
    hours: 'Mon–Fri, 8:00 AM–5:00 PM',
  },
  {
    id: 'cas',
    name: 'Center for Admission and Scholarship (CAS)',
    role: 'Freshmen, transferee, HSU admissions, and scholarships',
    emails: ['cas@umak.edu.ph'],
    url: 'https://sites.google.com/umak.edu.ph/admission',
    hours: 'Mon–Fri, 8:00 AM–5:00 PM',
  },
  {
    id: 'itc',
    name: 'Information Technology Center (ITC)',
    role: 'UMak Gmail support, TBL Hub login, and portal assistance',
    emails: ['itc_support@umak.edu.ph', 'itc@umak.edu.ph'],
    url: 'https://www.umak.edu.ph/about/visitumak/',
    hours: 'Mon–Fri, 8:00 AM–5:00 PM',
  },
  {
    id: 'ufmo',
    name: 'University Facilities Management Office (UFMO)',
    role: 'Campus spaces, facilities, and event venue guidelines',
    url: 'https://www.umak.edu.ph/about/offices/ufmo/facilities/',
    hours: 'Mon–Fri, 8:00 AM–5:00 PM',
  },
  {
    id: 'president',
    name: 'Office of the President',
    role: 'University executive administration',
    phone: '8882-0679',
    emails: ['president@umak.edu.ph'],
    url: 'https://www.umak.edu.ph/',
    hours: 'Mon–Fri, 8:00 AM–5:00 PM',
  },
  {
    id: 'general',
    name: 'UMak Information Desk',
    role: 'General inquiries, visitor info, and campus directory',
    emails: ['info@umak.edu.ph'],
    url: 'https://www.umak.edu.ph/about/visitumak/',
    hours: 'Mon–Fri, 8:00 AM–5:00 PM',
  },
];
