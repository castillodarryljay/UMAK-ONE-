import { CAMPUS_INFO, type CampusUnit } from '../data/campus';

export interface UnitCurriculumDetails {
  /** Tracks, specializations, and major programs */
  tracks: string[];
  /** Representative core/major subjects students study in this college/institute */
  coreSubjects: string[];
  /** Licensure, practicum, or career pathways */
  highlights: string;
}

/**
 * Rich, accurate academic details for every UMak college, school, and institute,
 * aligned with official UMak offerings and campus building placements.
 */
export const UMAK_UNIT_CURRICULA: Record<string, UnitCurriculumDetails> = {
  ccs: {
    tracks: [
      'BS Computer Science (Application Development / Computational & Data Sciences)',
      'BS Information Technology (Information & Network Security / Systems Administration)',
      'Associate in Application Development',
    ],
    coreSubjects: [
      'Computer Programming (1 & 2), Data Structures & Algorithms, Object-Oriented Programming',
      'Applications Development & Emerging Technologies (APPDET), Integrative Programming (INTPT)',
      'Networking (NETW1 & NETW2), Information Assurance & Cybersecurity, Database Management Systems',
      'Software Engineering, Automata / Algorithms, Web & Mobile Development, Capstone / Thesis',
    ],
    highlights:
      'Houses computing laboratories in HPSB; requires OJT / industry internship via CLP and Capstone/Thesis defense.',
  },
  cos: {
    tracks: [
      'BS Psychology (Clinical, Industrial/Organizational, Educational tracks)',
      'Natural & Behavioral Sciences Foundation Courses',
    ],
    coreSubjects: [
      'General & Developmental Psychology, Theories of Personality, Abnormal Psychology',
      'Psychological Assessment & Testing, Experimental Psychology, Physiological/Biological Psychology',
      'Industrial/Organizational Psychology, Psychological Research & Statistics, Practicum',
    ],
    highlights:
      'Prepares graduates for the Psychometrician (RPm) board exam, HR, clinical/guidance support, or medical/graduate study.',
  },
  cbfs: {
    tracks: [
      'BSBA Major in Financial Management',
      'BSBA Major in Marketing Management',
      'BS Entrepreneurship',
      'BS Office Administration',
    ],
    coreSubjects: [
      'Financial Accounting & Analysis, Corporate Finance, Investment & Banking, Risk Management',
      'Marketing Research, Consumer Behavior, Brand & Digital Marketing, Strategic Management',
      'Business Plan & Venture Creation, Operations Management, Business Law & Taxation, Office Systems',
    ],
    highlights:
      'Also known as CBA; includes business simulation rooms in Academic Building III and corporate/startup practicum.',
  },
  cite: {
    tracks: [
      'Bachelor of Elementary Education (BEEd)',
      'BSEd Major in English, Mathematics, or Social Studies',
      'Early Childhood / Special Needs & Technical-Vocational Teacher Education tracks',
    ],
    coreSubjects: [
      'Child & Adolescent Development, Facilitating Learner-Centered Teaching, Curriculum Development',
      'Assessment of Learning, Technology for Teaching & Learning, Major Content Pedagogies',
      'Field Study (Observations) & Practice Teaching (Student Teaching Internship)',
    ],
    highlights:
      'Prepares future licensed professional teachers for the Licensure Examination for Teachers (LET).',
  },
  cgpp: {
    tracks: [
      'BA Political Science major in Paralegal Studies',
      'BA Political Science major in Policy Management',
      'BA Political Science major in Local Government Administration',
    ],
    coreSubjects: [
      'Introduction to Political Science, Philippine Constitution & Government, Political Theory',
      'Local Government Administration, Public Policy Analysis, Legal Research & Paralegal Writing',
      'Comparative Politics, International Relations, Public Fiscal Administration, Internship',
    ],
    highlights:
      'Strong pre-law, Makati LGU governance, policy research, and paralegal internship pathways.',
  },
  chk: {
    tracks: [
      'BS Exercise and Sports Science (BSESS)',
      'Physical Education (PATHFIT / PE 1–4) & Athletics Foundations',
    ],
    coreSubjects: [
      'Human Anatomy & Exercise Physiology, Biomechanics, Motor Learning & Skill Acquisition',
      'Sports Coaching & Officiating, Strength & Conditioning, Fitness Assessment & Wellness',
      'First Aid & Sports Injury Management, Recreational Leadership, Sports Practicum',
    ],
    highlights:
      'Utilizes the UMak Track & Field Oval and HPSB 11F–12F gym/fitness facilities; home of the UMak Herons Varsity.',
  },
  cthm: {
    tracks: [
      'BS Hospitality Management (BSHM)',
      'BS Tourism Management (BSTM)',
    ],
    coreSubjects: [
      'Macro Perspective of Tourism & Hospitality, Culinary Fundamentals, Food & Beverage Operations',
      'Front Office & Housekeeping Operations, Tour Guiding & Travel Operations, MICE Management',
      'Hospitality Law, Sustainable Tourism Planning, Hotel/Airline/Travel Practicum (OJT)',
    ],
    highlights:
      'Features culinary kitchens, mock hotel/travel labs in Academic Building III, and local/international OJT placements.',
  },
  cet: {
    tracks: [
      'BS Civil Engineering (Construction Engineering & Management)',
      'BS Engineering Technology major in Electrical Technology',
      'BS Engineering Technology major in Electronics Technology',
      'Diploma in Electrical & Industrial Facilities Technology',
    ],
    coreSubjects: [
      'Engineering Calculus, Differential Equations, Engineering Mechanics (Statics & Dynamics)',
      'Strength of Materials, Structural Theory & Design, Geotechnical & Construction Engineering',
      'Circuit Analysis, Digital Electronics, Industrial Motor Controls, CAD & Workshop Labs',
    ],
    highlights:
      'Formerly CCSE & CTM; prepares BSCE students for the Civil Engineer Licensure Exam and technologists for TESDA/industry certifications.',
  },
  class: {
    tracks: [
      'Liberal Arts & Social Sciences Core',
      'General Education & Interdisciplinary Humanities Tracks',
    ],
    coreSubjects: [
      'Understanding the Self (GEUS), Readings in Philippine History, The Contemporary World',
      'Purposive Communication, Ethics, Art Appreciation, Science Technology & Society (STS)',
      'Life & Works of Rizal, Critical Thinking, Philippine Literature & Social Inquiry',
    ],
    highlights:
      'Delivers the foundational CHED General Education (GE) courses taken across almost all UMak degree programs.',
  },
  cal: {
    tracks: [
      'BA Communication & Service Management (transitioned to IAD / CLASS)',
      'BA Multimedia Arts & Performing Arts Foundations',
    ],
    coreSubjects: [
      'Communication Theory, Media Ethics, Creative Writing, Journalism & Broadcasting',
      'Digital Media Production, Speech & Theater Performance, Philippine Arts & Culture',
    ],
    highlights:
      'Restructured into the Institute of Arts and Design (IAD) and College of Liberal Arts and Social Sciences (CLASS).',
  },
  coahs: {
    tracks: [
      'Allied Health Sciences Foundations (restructured into IoN, IoP, and IIHS)',
      'BS Nursing, BS Pharmacy, BS Radiologic Technology pathways',
    ],
    coreSubjects: [
      'Human Anatomy & Physiology, Biochemistry, Microbiology & Parasitology',
      'Pharmacology, Health Ethics, Community & Public Health, Clinical Hospital Rotations',
    ],
    highlights:
      'Allied health degrees are now administered under specialized UMak institutes (IoN, IoP, and IIHS) inside HPSB.',
  },
  ccaps: {
    tracks: [
      'Graduate Degrees (MBA, MPA, MAEd, MIT/MSCS, Doctorate tracks)',
      'Open Learning & Continuing Education / Executive Certificate Courses',
    ],
    coreSubjects: [
      'Organizational Leadership, Strategic & Public Policy Management, Advanced Research Methods',
      'Graduate Seminars, Capstone / Thesis / Dissertation, Professional Competency Modules',
    ],
    highlights:
      'Formerly SCOPE; built for working professionals, LGU personnel, and graduate-level advancement.',
  },
  sol: {
    tracks: [
      'Juris Doctor (J.D.) Program',
      'Legal Aid Clinic & Bar Review Preparation',
    ],
    coreSubjects: [
      'Persons & Family Relations, Constitutional Law (I & II), Criminal Law (I & II)',
      'Obligations & Contracts, Civil Procedure, Evidence, Commercial, Labor & Remedial Law',
      'Legal Ethics, Legal Writing, Moot Court & Practice Court',
    ],
    highlights:
      'Located on HPSB 5F (with Moot Court); offers Makati City merit scholarship support and bar-focused training.',
  },
  ioa: {
    tracks: [
      'BS Accountancy (BSA)',
      'BS Management Accounting (BSMA)',
    ],
    coreSubjects: [
      'Financial Accounting & Reporting (FAR), Conceptual Framework, Cost Accounting & Control',
      'Intermediate Accounting (1–3), Auditing & Assurance, Management Advisory Services (MAS)',
      'Income & Business Taxation, Regulatory Framework for Business Transactions (RFBT)',
    ],
    highlights:
      'Requires qualifying/retention standards for BSA students preparing for the Certified Public Accountant Licensure Examination (CPALE).',
  },
  iad: {
    tracks: [
      'Bachelor in Multimedia Arts (Animation Track)',
      'Bachelor in Multimedia Arts (Film Production Track)',
      'BA Communication & Associate in Customer Service Communication',
    ],
    coreSubjects: [
      'Elements & Principles of Design, Digital Illustration, Typography & Layout',
      '2D/3D Animation, Storyboarding, Cinematography, Video Editing & Sound Design',
      'Communication Theory, Scriptwriting, Media Production & Portfolio Capstone',
    ],
    highlights:
      'Studio-driven creative production housed in Academic Building II with multimedia labs and portfolio showcases.',
  },
  ion: {
    tracks: ['Bachelor of Science in Nursing (BSN)'],
    coreSubjects: [
      'Anatomy & Physiology, Microbiology, Theoretical Foundations & Fundamentals of Nursing',
      'Health Assessment, Pharmacology, Maternal & Child Health, Medical-Surgical Nursing',
      'Community Health Nursing (CHN), Psychiatric Nursing, Related Learning Experience (RLE) Rotations',
    ],
    highlights:
      'Features simulated hospital wards in HPSB and clinical hospital rotations preparing for the Philippine Nurse Licensure Exam (PNLE).',
  },
  iop: {
    tracks: ['Bachelor of Science in Pharmacy (BS Pharmacy)'],
    coreSubjects: [
      'Pharmaceutical Inorganic & Organic Chemistry, Pharmaceutical Botany, Pharmacognosy',
      'Pharmacology & Toxicology, Pharmaceutics & Compounding, Clinical & Hospital Pharmacy',
      'Medication Dispensing, Pharmaceutical Quality Control, Pharmacy Law & Ethics, Internship',
    ],
    highlights:
      'Trains future licensed pharmacists (PhLE) across community, hospital, and industrial pharmacy practicums.',
  },
  iihs: {
    tracks: ['Bachelor of Science in Radiologic Technology (BSRT)'],
    coreSubjects: [
      'Radiologic Physics & Equipment, Radiographic Anatomy & Positioning, Radiation Protection',
      'Computed Tomography (CT), MRI, Ultrasound & Special Imaging Procedures, Patient Care',
      'Image Processing & Quality Assurance, Hospital Radiologic Clinical Internship',
    ],
    highlights:
      'Prepares students for the Radiologic Technologist Licensure Examination with HPSB imaging labs and hospital rotations.',
  },
  itest: {
    tracks: [
      'Technical-Vocational Diploma Tracks',
      'Industry Competency & TESDA-Aligned Certifications',
    ],
    coreSubjects: [
      'Occupational Safety & Health, Applied Technical Drafting / Shop Mathematics',
      'Hands-On Trade Practicum, Tool Calibration, Servicing & Competency Assessments',
    ],
    highlights:
      'Focused on practical skills mastery, national competency assessments, and rapid employment readiness.',
  },
  isdnb: {
    tracks: [
      'NSTP — Civic Welfare Training Service (CWTS)',
      'NSTP — Literacy Training Service (LTS)',
      'NSTP — Reserve Officers’ Training Corps (ROTC)',
    ],
    coreSubjects: [
      'NSTP 1: Citizenship Training, Drug Education, Disaster Awareness & Community Needs',
      'NSTP 2: Community Immersion, Civic Literacy, Social Outreach & Service Projects',
    ],
    highlights:
      'Mandatory 2-semester graduation requirement (6 units total, NSTP 1 & 2) usually taken in 1st Year.',
  },
  idem: {
    tracks: [
      'BS Social Work (BSSW)',
      'BS Disaster Risk Management (BSDRM)',
      'Diploma in Emergency Medical Services (Paramedicine)',
    ],
    coreSubjects: [
      'Human Behavior & Social Environment, Social Work Casework & Community Organizing',
      'Disaster Risk Reduction & Management (DRRM), Incident Command System, Climate Resilience',
      'Pre-Hospital Emergency Care, Trauma & Basic/Advanced Life Support, Field Practicum',
    ],
    highlights:
      'Prepares licensed Social Workers (SWLE), DRRM specialists, and emergency paramedics for Makati and Metro Manila.',
  },
  hsu: {
    tracks: [
      'Academic Track: STEM, ABM, and HUMSS Strands',
      'Arts & Design Track',
      'Technical-Vocational-Livelihood (TVL) Track',
    ],
    coreSubjects: [
      'SHS Core: Oral Communication, Komunikasyon, General Math, Statistics, Earth & Life Science, Philosophy',
      'Specialized Strand Subjects: Calculus/Physics/Chem (STEM), Accounting/Business Math (ABM), Politics/Social Sciences (HUMSS)',
      'Practical Research 1 & 2, Work Immersion (Grade 12)',
    ],
    highlights:
      'UMak’s Senior High School (Grades 11–12); HSU graduates use their @umak.edu.ph account for OLEA college enlistment.',
  },
};

export function getUnitCurriculumDetails(unitId: string): UnitCurriculumDetails | null {
  return UMAK_UNIT_CURRICULA[unitId] ?? null;
}

export function formatEnrichedUnitReply(unit: CampusUnit, isFil: boolean): string {
  const details = getUnitCurriculumDetails(unit.id);
  const lines: string[] = [
    `**${unit.name} (${unit.acronym})** — ${unit.type}`,
    unit.summary,
    `- **${isFil ? 'Lokasyon / Gusali' : 'Building'}:** ${unit.building}`,
    `- **${isFil ? 'Mga Programa' : 'Programs Offered'}:** ${
      details ? details.tracks.join(' · ') : unit.programs.join(', ')
    }`,
  ];

  if (details) {
    lines.push(
      `- **${isFil ? 'Mga Karaniwang Subjects / Kurso' : 'Core & Major Subjects'}:** ${details.coreSubjects.join(' · ')}`
    );
    lines.push(`- **${isFil ? 'Paalala at Career Path' : 'Highlights'}:** ${details.highlights}`);
  }
  if (unit.email) {
    lines.push(`- **Email:** \`${unit.email}\``);
  }
  lines.push(
    unit.url
      ? `- **Official Page:** [${unit.acronym} Webpage](${unit.url})`
      : `- **Website:** [University of Makati](${CAMPUS_INFO.websiteUrl})`
  );
  return lines.join('\n');
}

export interface RoomLookupReply {
  text: string;
  intent: string;
  followUps: string[];
}

/**
 * Resolves specific UMak building/room codes (e.g. "HPSB 1016", "HPSB - 906",
 * "B2 106", "Admin Mezzanine", "Tagak Cafe", "UMak Coop", "Food Hub") into floor & building guidance.
 */
export function tryHandleRoomOrBuildingLookup(
  rawQuery: string,
  isFil: boolean
): RoomLookupReply | null {
  const lower = rawQuery.toLowerCase();

  // Only fire on explicit location/where/room/building questions
  const hasLocationIntent =
    /\b(where|saan|san|find|locate|floor|room|rm|bldg|building|pano\s+pumunta|directions)\b/i.test(lower) ||
    /\b(hpsb|ab1|ab2|ab3|b1|b2|b3)\s*[-–#]?\s*\d{3,4}\b/i.test(lower);
  if (!hasLocationIntent) return null;

  // 1. Named campus landmarks & offices
  if (/\b(tagak\s*caf[eé]|umak\s*coop|co-?op)\b/i.test(lower)) {
    return {
      text: isFil
        ? `**UMak Coop & Tagak Café (Academic Building III · Ground Floor):**\n- **UMak Coop:** Academic Building III, **Room 108** (school supplies, uniforms, snacks).\n- **Tagak Café:** Academic Building III, **Room 111** (student café & tambayan).\n- **Map:** [Official UMak Campus Map](${CAMPUS_INFO.campusMapUrl})`
        : `**UMak Coop & Tagak Café (Academic Building III · Ground Floor):**\n- **UMak Coop:** Academic Building III, **Room 108** (supplies, uniforms, snacks).\n- **Tagak Café:** Academic Building III, **Room 111** (campus café near kitchen & CTHM labs).\n- **Map:** [Official UMak Campus Map](${CAMPUS_INFO.campusMapUrl})`,
      intent: 'room:ab3-landmarks',
      followUps: ['UMak Campus Buildings', 'Campus parking & canteen'],
    };
  }

  if (/\b(food\s*hub|chaplain|chapel)\b/i.test(lower)) {
    return {
      text: isFil
        ? `**UMak Food Hub & Chaplaincy:** Matatagpuan sa **Basement Floor ng Administration Building (ADMIN)**.\n- **Ground Floor (ADMIN):** Accounting, Cash Office, Clinic, Auditorium.\n- **Map:** [Official UMak Campus Map](${CAMPUS_INFO.campusMapUrl})`
        : `**UMak Food Hub & Chaplaincy:** Located at the **Basement Floor of the Administration Building (ADMIN)**.\n- **Right above on Ground Floor:** Accounting Office, Cash Office, Medical/Dental Clinic, and Mini-Auditorium.\n- **Map:** [Official UMak Campus Map](${CAMPUS_INFO.campusMapUrl})`,
      intent: 'room:admin-basement',
      followUps: ['UMak Campus Buildings', 'Campus parking & canteen'],
    };
  }

  if (/\b(moot\s*court|heron'?s?\s*hostel|grand\s*theater)\b/i.test(lower)) {
    return {
      text:
        `**Campus Landmark Locations:**\n` +
        `- **School of Law & Moot Court:** **HPSB 5th Floor (5F)**\n` +
        `- **UMak Grand Theater:** **Administration Building (ADMIN), 3rd Floor+**\n` +
        `- **Heron's Hostel:** **Academic Building I (B1), 4th Floor**\n` +
        `- **Campus Map:** [Official UMak Campus Map](${CAMPUS_INFO.campusMapUrl})`,
      intent: 'room:special-venues',
      followUps: ['UMak Campus Buildings', 'Tell me about School of Law'],
    };
  }

  // 2. Room pattern like "HPSB - 1016", "HPSB 906", "B2 106", "AB3 204"
  const hpsbMatch = lower.match(/\bhpsb\s*[-–#]?\s*(\d{3,4}[a-z]?)\b/i);
  if (hpsbMatch) {
    const code = hpsbMatch[1].toUpperCase();
    const digits = code.replace(/\D/g, '');
    const floor = digits.length === 4 ? Number(digits.slice(0, 2)) : Number(digits.slice(0, 1));
    let floorContext = 'Lecture classrooms & academic laboratories';
    if (floor === 5) floorContext = 'School of Law (SOL) & Moot Court';
    else if (floor >= 6 && floor <= 10) floorContext = 'Lecture halls, CCIS Computer Labs, Nursing/Pharmacy/Science Labs';
    else if (floor === 11) floorContext = 'Fitness Gym, Dance Studio & 11F Café';
    else if (floor === 12) floorContext = 'Indoor Basketball & Volleyball Courts';
    else if (floor <= 4) floorContext = 'Lower HPSB administrative, clinical, and lobby areas';

    return {
      text: isFil
        ? `**Lokasyon ng Room HPSB - ${code}:**\n- **Gusali:** Health & Physical Science Building (HPSB)\n- **Palapag:** **${floor}th Floor** — *${floorContext}*\n- **Tip:** Masikip ang HPSB elevators 10 minuto bago magsimula ang klase (hal. 7:20 AM o 10:20 AM), kaya maglaan ng dagdag na oras sa pag-akyat.\n- **Campus Map:** [Official UMak Campus Map](${CAMPUS_INFO.campusMapUrl})`
        : `**Room HPSB - ${code} Location Guide:**\n- **Building:** Health & Physical Science Building (HPSB)\n- **Floor:** **Floor ${floor}** — *${floorContext}*\n- **Tip:** HPSB elevators get busy ~10 minutes before top-of-hour periods (e.g. 7:20 AM / 10:20 AM), so allow a 5–10 min buffer.\n- **Map:** [Official UMak Campus Map](${CAMPUS_INFO.campusMapUrl})`,
      intent: 'room:hpsb',
      followUps: ['UMak Campus Buildings', 'What is my next class?'],
    };
  }

  const abMatch = lower.match(/\b(?:ab|b|building|acad(?:emic)?\s*(?:bldg|building)?)\s*([1-3])\s*[-–#]?\s*(\d{3}[a-z]?)\b/i);
  if (abMatch) {
    const bldgNum = abMatch[1];
    const roomNum = abMatch[2].toUpperCase();
    const floor = Number(roomNum[0]) || 1;
    const wingInfo =
      bldgNum === '1'
        ? 'UFMO, 240th NROTC, ITEST Labs, and Heron’s Hostel (4F)'
        : bldgNum === '2'
          ? 'CAS (Rm 106–108), Computer & Psych Labs (1F), Guidance Office & Accounting Lab (2F)'
          : 'UMak Coop (Rm 108), Tagak Café (Rm 111), Kitchen Labs, CBFS Sim Room & CTHM Offices (2F), Lecture Rooms (2F–4F)';

    return {
      text: isFil
        ? `**Lokasyon ng Room B${bldgNum} - ${roomNum}:**\n- **Gusali:** Academic Building ${bldgNum} (B${bldgNum})\n- **Palapag:** **Floor ${floor}**\n- **Mga Nasa Gusaling Ito:** ${wingInfo}\n- **Campus Map:** [Official UMak Campus Map](${CAMPUS_INFO.campusMapUrl})`
        : `**Room B${bldgNum} - ${roomNum} Location Guide:**\n- **Building:** Academic Building ${bldgNum} (B${bldgNum})\n- **Floor:** **Floor ${floor}**\n- **Nearby Facilities:** ${wingInfo}\n- **Map:** [Official UMak Campus Map](${CAMPUS_INFO.campusMapUrl})`,
      intent: `room:ab${bldgNum}`,
      followUps: ['UMak Campus Buildings', 'All UMak offices'],
    };
  }

  const adminFloorMatch = lower.match(/\badmin(?:istration)?\s*(?:bldg|building)?\s*(basement|ground|mezzanine|2f|3f|4f|\d{3})\b/i);
  if (adminFloorMatch) {
    return {
      text:
        `**Administration Building (ADMIN) Floor Guide:**\n` +
        `- **Basement:** UMak Food Hub, Chaplaincy, UFMO, GSO\n` +
        `- **Ground Floor:** Accounting Office, Cash Office, Medical & Dental Clinic, Mini-Auditorium\n` +
        `- **Mezzanine:** **Office of the University Registrar (OUR)**\n` +
        `- **2F:** Library Learning Commons, ITC & TBL Hub\n` +
        `- **3F–4F+:** Office of the President, OVPAA, CLP Office (4F), and UMak Grand Theater\n` +
        `- **Map:** [Official UMak Campus Map](${CAMPUS_INFO.campusMapUrl})`,
      intent: 'room:admin',
      followUps: ['UMak Campus Buildings', 'All UMak offices'],
    };
  }

  return null;
}
