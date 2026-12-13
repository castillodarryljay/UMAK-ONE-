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
