export type NewsCategory =
  | 'All'
  | 'Weather'
  | 'Announcements'
  | 'Admissions'
  | 'Academic'
  | 'Campus Life';

export interface NewsItem {
  id: string;
  title: string;
  summary: string;
  category: Exclude<NewsCategory, 'All'>;
  date: string;
  readTime: string;
  sourceLabel: string;
  url: string;
  featured?: boolean;
}

export const NEWS_SOURCES = {
  officialHome: 'https://www.umak.edu.ph/',
  announcements: 'https://www.umak.edu.ph/category/announcements/',
  admissionsAdvisories: 'https://www.umak.edu.ph/category/admissions-advisories/',
};

export const INITIAL_NEWS_ITEMS: NewsItem[] = [
  {
    id: 'news-olea-enrollment',
    title: 'Online Enrollment (OLEA) & Assessment Schedule for Continuing Herons',
    summary:
      'Continuing college students are reminded to verify OLROG credentials ahead of their scheduled OLEA enlistment window and settle fees via Scan to Pay (Mon–Fri, 8AM–3PM).',
    category: 'Announcements',
    date: 'Dec 10, 2026',
    readTime: '2 min read',
    sourceLabel: 'UMak Announcements',
    url: 'https://www.umak.edu.ph/category/announcements/',
    featured: true,
  },
  {
    id: 'news-olca-admission',
    title: 'College & Senior High School (HSU) Online Admission Advisories',
    summary:
      'Incoming freshmen, transferees, and Grade 11 HSU applicants can review updated document checklists, Makati residency verification steps, and OLCA timelines.',
    category: 'Admissions',
    date: 'Dec 08, 2026',
    readTime: '3 min read',
    sourceLabel: 'Admissions Advisories',
    url: 'https://www.umak.edu.ph/category/admissions-advisories/',
  },
  {
    id: 'news-faculty-eval',
    title: 'Reminder: Complete Online Faculty Evaluation Prior to Final Permits',
    summary:
      'All undergraduate and HSU students must complete faculty evaluations on the OLF portal before downloading their Online Final Permit (OLFP).',
    category: 'Academic',
    date: 'Dec 05, 2026',
    readTime: '2 min read',
    sourceLabel: 'Admissions Advisories',
    url: 'https://www.umak.edu.ph/category/admissions-advisories/faculty-evaluation/',
  },
  {
    id: 'news-scantopay-window',
    title: 'UMak Scan to Pay Operating Hours & Official Receipt Guidelines',
    summary:
      'Digital fee payments via UMak Scan to Pay are processed Monday to Friday, 8:00 AM to 3:00 PM. Always save your confirmation reference for Accounting verification.',
    category: 'Announcements',
    date: 'Dec 02, 2026',
    readTime: '2 min read',
    sourceLabel: 'Accounting Advisory',
    url: 'http://umak.edu.ph/scantopay',
  },
  {
    id: 'news-oltra-records',
    title: 'OLTRA Appointment Slots Open for TOR, Certifications & Clearances',
    summary:
      'Graduating students and alumni requesting official school records can book Registrar appointments online through OLTRA and review requirements in advance.',
    category: 'Academic',
    date: 'Nov 28, 2026',
    readTime: '2 min read',
    sourceLabel: 'Office of the Registrar',
    url: 'https://www.umak.edu.ph/?p=7246',
  },
  {
    id: 'news-rvf-medical',
    title: 'Submission Guidelines for Residency Verification & Medical Disclosure Forms',
    summary:
      'Download the latest RVF and Medical Condition PDF forms from UMak One and email accomplished copies directly to accounting_rvf@umak.edu.ph and medical.requirements@umak.edu.ph.',
    category: 'Campus Life',
    date: 'Nov 24, 2026',
    readTime: '3 min read',
    sourceLabel: 'UMak Announcements',
    url: 'https://www.umak.edu.ph/category/announcements/',
  },
];

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  timeAgo: string;
  unread: boolean;
  linkId?: string;
  externalUrl?: string;
}

export const INITIAL_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'notif-1',
    title: 'Scan to Pay Window Reminder',
    body: 'UMak Scan to Pay accepts online fee payments Mon–Fri from 8:00 AM to 3:00 PM.',
    timeAgo: '2h ago',
    unread: true,
    linkId: 'scantopay',
  },
  {
    id: 'notif-2',
    title: 'OLROG & OLEA Login Sync',
    body: 'Use your OLROG credentials when logging into OLEA for upcoming semester enlistment.',
    timeAgo: 'Yesterday',
    unread: true,
    linkId: 'olea',
  },
  {
    id: 'notif-3',
    title: 'TBL Hub & e-Library Ready',
    body: 'Access your course modules and online readings anytime using your @umak.edu.ph account.',
    timeAgo: '3d ago',
    unread: false,
    linkId: 'tbl-hub',
  },
];
