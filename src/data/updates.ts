export interface AppUpdateRecord {
  id: string;
  version: string;
  title: string;
  summary: string;
  highlights: string[];
  dateLabel: string;
  active: boolean;
  createdAtMs: number;
}

/**
 * Built-in release notes shipped with UMak One.
 * Merged with live admin-published updates from Firestore `/appUpdates` so students
 * automatically see "What's New" whenever new features or fixes roll out.
 */
export const BUILT_IN_APP_UPDATES: AppUpdateRecord[] = [
  {
    id: 'builtin-v2-6',
    version: 'v2.6',
    title: 'Higher-Accuracy COR Image Scanner & Live Weather Advisories',
    summary:
      'Upload a clear screenshot or photo of your UMak COR to automatically build your class schedule with higher accuracy, plus live Manila weather advisories and a full Academics toolkit.',
    highlights: [
      'Image-Only COR Upload for Higher Accuracy: Upload PNG, JPG, or WEBP COR screenshots and photos — PDFs are disabled so table detection stays sharp and reliable',
      'Adaptive UMak Table-Grid Scanning: Accurately extracts subject codes, sections, units, days, rooms, and per-cell verified class times directly into Day & Weekly schedules',
      'Full Academics Toolkit & One-Tap Clear COR: Includes GWA Calculator, Deadlines & Exams, Attendance Tracker, Course Vault, .ics export, and easy reset for new semesters',
      'Live Campus Weather Advisories: Real-time Makati weather, PAGASA heat index alerts, and storm updates inside Home & News',
    ],
    dateLabel: 'Dec 2026',
    active: true,
    createdAtMs: Date.UTC(2026, 11, 23, 9, 0, 0),
  },
  {
    id: 'builtin-v2-5',
    version: 'v2.5',
    title: 'All Official UMak Downloadable Forms & Persistent Digital ID',
    summary:
      'Access and download all 35 official University of Makati forms — Clinic, Registrar, Accounting, and CLP OJT/Internship documents — right inside Services → Forms, plus permanent Digital ID saving across logins.',
    highlights: [
      'Complete UMak Downloadable Forms Hub: Clinic Medical/Dental & Referral Slips, Registrar INC (UMak-UR-QF-16), LOA (2025), ERAR, and Accounting RVF',
      'Full CLP OJT & Internship forms: Process Flowcharts, MOA Templates (CLP-QF-04/05/16/017/018), Pre-Deployment ([NEW] CLP-QF-06 to 09, 19, UMAK-NDA), Post-Deployment (CLP-QF-10/11/13/14, Tally Sheet), and Other CLP Forms',
      'One-tap direct download/open links, instant search by form code, and offline printable checklists pre-filled with your student info',
      'Digitalized UMak ID now stays permanently saved to your account after logout and re-login (with live umak.edu.ph news auto-sync)',
    ],
    dateLabel: 'Dec 2026',
    active: true,
    createdAtMs: Date.UTC(2026, 11, 14, 9, 0, 0),
  },
  {
    id: 'builtin-v2-4',
    version: 'v2.4',
    title: 'Digitalized UMak ID Preset & App Updates',
    summary:
      'Scan or upload your University of Makati ID to automatically build a crisp Digitalized UMak ID (Front & Back) with your extracted details, 1x1 portrait photo, and live School ID QR.',
    highlights: [
      'Official vertical Digitalized UMak ID preset (Front & Back with Emergency Contact)',
      'Automatic detail, college, program, and 1x1 portrait photo extraction on capture or upload',
      'Instant What’s New release notes so you always see the latest improvements',
      'Fixed live preview connection issues and smoother mobile performance',
    ],
    dateLabel: 'Dec 2026',
    active: true,
    createdAtMs: Date.UTC(2026, 11, 13, 12, 0, 0),
  },
  {
    id: 'builtin-v2-3',
    version: 'v2.3',
    title: 'Smarter Ask Heron & Live Campus Advisories',
    summary:
      'Expanded offline UMak campus guide, faster tab transitions, and real-time campus announcements.',
    highlights: [
      'Upgraded Ask Heron AI knowledge for UMak enrollment, OLEA, Scan to Pay, and colleges',
      'Smoother zero-lag scrolling and instant tab switching on mobile',
      'Live campus advisories synced automatically when online',
    ],
    dateLabel: 'Dec 2026',
    active: true,
    createdAtMs: Date.UTC(2026, 11, 10, 12, 0, 0),
  },
];
