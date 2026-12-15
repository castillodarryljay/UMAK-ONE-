export type CampusUnitType = 'College' | 'School' | 'Institute' | 'Senior High';

export interface CampusUnit {
  id: string;
  acronym: string;
  name: string;
  type: CampusUnitType;
  summary: string;
  programs: string[];
  aliases?: string[];
  /** Optional path to an official UMak CIC-issued college seal image (never auto-generated) */
  logoUrl?: string;
  url: string;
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
  campusMapUrl: 'https://www.umak.edu.ph/about/campus-map/',
  programOfferingsUrl: 'https://www.umak.edu.ph/admissions/programofferings/',
};

export const CAMPUS_UNITS: CampusUnit[] = [
  {
    id: 'ccs',
    acronym: 'CCIS',
    name: 'College of Computing and Information Sciences',
    type: 'College',
    aliases: ['CCS', 'College of Computer Science'],
    summary:
      'Formerly College of Computer Science (CCS). Drives innovation in software engineering, information technology, networks, and applied computing.',
    programs: [
      'BS Computer Science',
      'BS Information Technology',
      'Associate in Application Development',
    ],
    logoUrl: '/college-logos/ccis.png',
    url: 'https://www.umak.edu.ph/academics/college/ccis/',
    building: 'Health & Physical Science Building (HPSB)',
  },
  {
    id: 'cos',
    acronym: 'COS',
    name: 'College of Science',
    type: 'College',
    aliases: ['CS', 'College of Science'],
    summary:
      'Focuses on holistic scientific instruction, empirical research, psychological assessment, and evidence-based laboratory and community practice.',
    programs: [
      'BS Psychology',
      'Natural & Behavioral Sciences Foundations',
    ],
    logoUrl: '/college-logos/cos.png',
    url: 'https://www.umak.edu.ph/academics/college/science/',
    building: 'Health & Physical Science Building (HPSB)',
  },
  {
    id: 'cbfs',
    acronym: 'CBFS',
    name: 'College of Business and Financial Science',
    type: 'College',
    aliases: ['CBA', 'College of Business Administration'],
    summary:
      'Also known as the College of Business Administration (CBA). Equips Makati business leaders in financial management, marketing, entrepreneurship, and office administration.',
    programs: [
      'BSBA Financial Management',
      'BSBA Marketing Management',
      'BS Entrepreneurship',
      'BS Office Administration',
    ],
    logoUrl: '/college-logos/cbfs.png',
    url: 'https://www.umak.edu.ph/academics/college/business/',
    email: 'cbfs@umak.edu.ph',
    building: 'Academic Building I',
  },
  {
    id: 'cite',
    acronym: 'CITE',
    name: 'College of Innovative Teacher Education',
    type: 'College',
    aliases: ['CTED', 'College of Education'],
    summary:
      'Prepares future-ready educators and instructional innovators across elementary, secondary, and technical-vocational teaching tracks.',
    programs: [
      'Bachelor of Elementary Education (BEEd)',
      'BSEd Major in English',
      'BSEd Major in Mathematics',
      'BSEd Major in Social Studies',
    ],
    logoUrl: '/college-logos/cite.png',
    url: 'https://www.umak.edu.ph/academics/college/cite/',
    building: 'Academic Building II',
  },
  {
    id: 'cgpp',
    acronym: 'CGPP',
    name: 'College of Governance and Public Policy',
    type: 'College',
    aliases: ['Governance', 'Political Science', 'Public Policy'],
    summary:
      'Trains ethical public servants, paralegals, and policy analysts committed to local governance and accountable civic leadership.',
    programs: [
      'BA Political Science major in Paralegal Studies',
      'BA Political Science major in Policy Management',
      'BA Political Science major in Local Government Administration',
    ],
    logoUrl: '/college-logos/cgpp.png',
    url: 'https://www.umak.edu.ph/academics/college/cgpp/',
    building: 'Academic Building II',
  },
  {
    id: 'chk',
    acronym: 'CHK',
    name: 'College of Human Kinetics',
    type: 'College',
    aliases: ['Sports Science', 'Physical Education', 'Herons Varsity'],
    summary:
      'Advances sports science, physical wellness, coaching, and athletic excellence as home of the UMak Herons Varsity programs.',
    programs: [
      'BS Exercise and Sports Science (BSESS)',
      'Physical Education & Athletics Foundations',
    ],
    logoUrl: '/college-logos/chk.png',
    url: 'https://www.umak.edu.ph/academics/college/chk/',
    building: 'UMak Track Oval & Gymnasium Wing',
  },
  {
    id: 'cthm',
    acronym: 'CTHM',
    name: 'College of Tourism and Hospitality Management',
    type: 'College',
    aliases: ['Hospitality', 'Tourism', 'BSHM', 'BSTM'],
    summary:
      'Prepares globally competitive professionals in hotel operations, culinary arts, events, and sustainable tourism management.',
    programs: [
      'BS Hospitality Management (BSHM)',
      'BS Tourism Management (BSTM)',
    ],
    logoUrl: '/college-logos/cthm.png',
    url: 'https://www.umak.edu.ph/academics/college/cthm/',
    building: 'Academic Building I',
  },
  {
    id: 'cet',
    acronym: 'CET',
    name: 'College of Engineering and Technology',
    type: 'College',
    aliases: ['CCSE', 'CTM', 'COE', 'College of Construction Sciences and Engineering'],
    summary:
      'Formerly CCSE and CTM. Develops industry-ready civil engineers, engineering technologists, and industrial mechanics through applied labs.',
    programs: [
      'BS Civil Engineering (Construction Engineering & Management)',
      'BS Engineering Technology major in Electrical Technology',
      'BS Engineering Technology major in Electronics Technology',
      'Diploma in Electrical & Industrial Facilities Technology',
    ],
    logoUrl: '/college-logos/cet.png',
    url: 'https://www.umak.edu.ph/academics/college/cet/',
    building: 'Technology & Engineering Wing',
  },
  {
    id: 'class',
    acronym: 'CLASS',
    name: 'College of Liberal Arts and Social Sciences',
    type: 'College',
    aliases: ['CLAS', 'Liberal Arts', 'Social Sciences'],
    summary:
      'Grounds UMak Herons in critical thinking, humanities, social inquiry, and interdisciplinary general education.',
    programs: [
      'Liberal Arts & Social Sciences Core',
      'General Education & Humanities Tracks',
    ],
    url: 'https://www.umak.edu.ph/academics/college/liberal-arts/',
    building: 'Academic Building II',
  },
  {
    id: 'cal',
    acronym: 'CAL',
    name: 'College of Arts and Letters',
    type: 'College',
    summary:
      'Restructured into the Institute of Arts and Design (IAD) and CLASS. Cultivates critical thinkers, communicators, performers, and creative storytellers grounded in humanities.',
    programs: [
      'BA Communication and Service Management',
      'BA Multimedia Arts',
      'Theater & Performing Arts',
    ],
    url: 'https://www.umak.edu.ph/academics/college/iad/',
    email: 'cal@umak.edu.ph',
    building: 'Academic Building II',
  },
  {
    id: 'coahs',
    acronym: 'COAHS',
    name: 'College of Allied Health Studies',
    type: 'College',
    summary:
      'Restructured into UMak’s specialized health institutes (IoN, IoP, and IIHS), preparing compassionate healthcare professionals through clinical training and community health immersion.',
    programs: [
      'BS Radiologic Technology',
      'BS Pharmacy',
      'Allied Health Sciences Foundations',
    ],
    url: 'https://www.umak.edu.ph/admissions/programofferings/',
    building: 'Health & Physical Science Building (HPSB)',
  },
  {
    id: 'ccaps',
    acronym: 'CCAPS',
    name: 'College of Continuing, Advanced and Professional Studies',
    type: 'College',
    aliases: ['SCOPE', 'School of Continuing, Open and Professional Education', 'Graduate School'],
    summary:
      'Formerly SCOPE. Administers flexible open-learning pathways, graduate degrees, executive certificates, and continuing education for working professionals.',
    programs: [
      'Graduate & Executive Degree Programs',
      'Open Learning & Continuing Education',
      'Professional Certificate Courses',
    ],
    logoUrl: '/college-logos/ccaps.png',
    url: 'https://www.umak.edu.ph/academics/college/ccaps/',
    building: 'Administration Building',
  },
  {
    id: 'sol',
    acronym: 'SOL',
    name: 'School of Law',
    type: 'School',
    aliases: ['UMak Law', 'Juris Doctor', 'UMakLSAT'],
    summary:
      'Delivers rigorous legal education anchored on public service, rule of law, and merit-based full scholarship support funded by the City Government of Makati.',
    programs: [
      'Juris Doctor (J.D.) Program',
      'Bar Preparation & Legal Aid Clinic',
    ],
    logoUrl: '/college-logos/sol.png',
    url: 'https://www.umak.edu.ph/academics/college/school-of-law/',
    building: 'Health & Physical Science Building (HPSB · 5F)',
  },
  {
    id: 'ioa',
    acronym: 'IoA',
    name: 'Institute of Accountancy',
    type: 'Institute',
    aliases: ['IAF', 'Institute of Accountancy and Finance', 'BSA'],
    summary:
      'Also recognized as the Institute of Accountancy and Finance (IAF). Develops ethical Certified Public Accountants and financial analysts with rigorous audit and taxation training.',
    programs: [
      'BS Accountancy',
      'BS Management Accounting',
    ],
    logoUrl: '/college-logos/ioa.png',
    url: 'https://www.umak.edu.ph/academics/college/accountancy/',
    email: 'ioa@umak.edu.ph',
    building: 'Academic Building I',
  },
  {
    id: 'iad',
    acronym: 'IAD',
    name: 'Institute of Arts and Design',
    type: 'Institute',
    aliases: ['Arts and Design', 'Multimedia Arts', 'Animation', 'Film'],
    summary:
      'Nurtures visual storytellers, animators, filmmakers, and communication specialists through studio-driven creative production.',
    programs: [
      'Bachelor in Multimedia Arts (Animation Track)',
      'Bachelor in Multimedia Arts (Film Production Track)',
      'BA Communication',
      'Associate in Customer Service Communication',
    ],
    logoUrl: '/college-logos/iad.png',
    url: 'https://www.umak.edu.ph/academics/college/iad/',
    building: 'Academic Building II',
  },
  {
    id: 'ion',
    acronym: 'IoN',
    name: 'Institute of Nursing',
    type: 'Institute',
    aliases: ['CON', 'College of Nursing', 'BSN'],
    summary:
      'Trains globally competitive nurses through simulation labs and hospital clinical rotations.',
    programs: ['BS Nursing'],
    logoUrl: '/college-logos/ion.png',
    url: 'https://www.umak.edu.ph/academics/college/ion/',
    building: 'Health & Physical Science Building (HPSB)',
  },
  {
    id: 'iop',
    acronym: 'IoP',
    name: 'Institute of Pharmacy',
    type: 'Institute',
    aliases: ['Pharmacy', 'BS Pharmacy'],
    summary:
      'Focuses on pharmaceutical sciences, clinical dispensing, and community medication safety.',
    programs: ['BS Pharmacy'],
    logoUrl: '/college-logos/iop.png',
    url: 'https://www.umak.edu.ph/academics/college/iop/',
    email: 'iop@umak.edu.ph',
    building: 'Health & Physical Science Building (HPSB)',
  },
  {
    id: 'iihs',
    acronym: 'IIHS',
    name: 'Institute of Imaging Health Sciences',
    type: 'Institute',
    aliases: ['Radiologic Technology', 'RadTech', 'Institute of Imaging and Health Sciences'],
    summary:
      'Specializes in medical imaging technology, radiation safety, and diagnostic healthcare support.',
    programs: ['BS Radiologic Technology'],
    logoUrl: '/college-logos/iihs.png',
    url: 'https://www.umak.edu.ph/academics/college/iihs/',
    building: 'Health & Physical Science Building (HPSB)',
  },
  {
    id: 'itest',
    acronym: 'ITEST',
    name: 'Institute of Technical Education and Skills Training',
    type: 'Institute',
    aliases: ['Tech-Voc', 'Skills Training'],
    summary:
      'Delivers hands-on technical-vocational training and industry-certified skills programs.',
    programs: [
      'Technical-Vocational Diploma Tracks',
      'Industry Competency Certifications',
    ],
    url: 'https://www.umak.edu.ph/academics/college/itest/',
    building: 'Technical Skills Annex',
  },
  {
    id: 'isdnb',
    acronym: 'ISDNB',
    name: 'Institute for Social Development and Nation Building',
    type: 'Institute',
    aliases: ['NSTP', 'CWTS', 'LTS', 'ROTC'],
    summary:
      'Administers the National Service Training Program (NSTP) across CWTS, LTS, and ROTC alongside civic engagement and nation-building initiatives.',
    programs: [
      'NSTP — Civic Welfare Training Service (CWTS)',
      'NSTP — Literacy Training Service (LTS)',
      'NSTP — Reserve Officers’ Training Corps (ROTC)',
    ],
    url: 'https://www.umak.edu.ph/academics/college/isdnb/',
    building: 'Academic Building',
  },
  {
    id: 'idem',
    acronym: 'IDEM',
    name: 'Institute for Disaster and Emergency Management',
    type: 'Institute',
    aliases: ['ISW', 'Social Work', 'Paramedicine', 'Disaster Risk Management'],
    summary:
      'Pioneers disaster resilience, emergency medical response, and community social work programs for Makati and Metro Manila.',
    programs: [
      'BS Social Work (BSSW)',
      'BS Disaster Risk Management (BSDRM)',
      'Diploma in Emergency Medical Services (Paramedicine)',
    ],
    logoUrl: '/college-logos/idem.png',
    url: 'https://www.umak.edu.ph/academics/college/idem/',
    building: 'Health & Physical Science Building (HPSB)',
  },
  {
    id: 'hsu',
    acronym: 'HSU',
    name: 'Higher School ng UMak',
    type: 'Senior High',
    aliases: ['CITE-HSU', 'Senior High School', 'SHS'],
    summary:
      'UMak Senior High School (CITE-HSU) preparing Grade 11 and 12 Herons across Academic, Arts, Sports, and Tech-Voc strands.',
    programs: [
      'STEM, ABM, HUMSS Academic Strands',
      'Arts & Design Track',
      'Technical-Vocational-Livelihood Track',
    ],
    logoUrl: '/college-logos/hsu.png',
    url: 'https://www.umak.edu.ph/academics/college/cite/hsu/',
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
