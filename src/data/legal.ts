export type LegalDocTab = 'terms' | 'privacy';

export interface LegalSection {
  id: string;
  heading: string;
  body: string;
  bullets?: string[];
}

export const APP_CREATOR = {
  name: 'SHIRO',
  role: 'Creator & Lead Developer',
  tagline: 'Built for University of Makati Herons',
  version: 'v2.6 · AY 2026–2027',
  effectiveDate: 'December 2026',
} as const;

export const TERMS_SECTIONS: LegalSection[] = [
  {
    id: 'acceptance',
    heading: '1. Acceptance of Terms',
    body: 'By accessing, installing, or using UMak One (the "Application"), created and maintained by SHIRO, you agree to be bound by these Terms and Conditions and our Privacy Policy. If you do not agree with any part of these terms, please discontinue use of the Application.',
  },
  {
    id: 'unofficial-status',
    heading: '2. Independent Student Companion',
    body: 'UMak One is an independent, unofficial student companion Progressive Web App created by SHIRO to help University of Makati (UMak) students navigate official university portals, forms, offices, and campus directories more conveniently. UMak One is not formally endorsed by, affiliated with, or operated by the University of Makati administration.',
  },
  {
    id: 'accounts-access',
    heading: '3. Sign-In & Student Accounts',
    body: 'You may access UMak One either by signing in with your Google account (@umak.edu.ph recommended) via Firebase Authentication, or by continuing offline with your Student Number.',
    bullets: [
      'UMak One never asks for, views, or stores your OLROG, OLEA, TBL Hub, or UMak Google password.',
      'You are responsible for keeping your device and Google account secure when using cloud sync.',
      'The Digital Student ID displayed inside UMak One is a personal convenience pass and does not replace your official University of Makati physical ID card for campus security or examinations.',
    ],
  },
  {
    id: 'external-portals',
    heading: '4. Official UMak Portals & External Links',
    body: 'UMak One provides curated shortcuts to official University of Makati websites, portals (such as OLEA, OLROG, Scan to Pay, and TBL Hub), downloadable PDF forms, and campus advisories. All external portals open directly in your browser and remain governed by the official policies, availability, and schedules of the University of Makati.',
  },
  {
    id: 'heron-ai',
    heading: '5. Ask Heron Offline Assistant',
    body: 'Ask Heron is a built-in, offline-trained UMak student guide designed to answer common questions about enrollment, portals, offices, and campus procedures. While carefully maintained for accuracy, always confirm official deadlines, tuition fees, and academic policies directly with the Office of the University Registrar or your respective college.',
  },
  {
    id: 'acceptable-use',
    heading: '6. Acceptable Use',
    body: 'You agree to use UMak One strictly for lawful academic and student-support purposes. You may not attempt to reverse-engineer protected services, abuse feedback submissions, impersonate university officials, or disrupt the Application for other students.',
  },
  {
    id: 'disclaimer',
    heading: '7. Disclaimer & Limitation of Liability',
    body: 'UMak One is provided on an "as is" and "as available" basis without warranties of any kind. Neither SHIRO nor contributors shall be liable for missed enrollment windows, portal downtime on external university servers, or data loss caused by clearing browser storage while using offline-only mode.',
  },
  {
    id: 'credits',
    heading: '8. Intellectual Property & Creator Attribution',
    body: 'The UMak One interface, offline assistant training dataset, and application code are created by SHIRO. All University of Makati trademarks, office names, official links, and university seal references belong solely to the University of Makati.',
  },
];

export const PRIVACY_SECTIONS: LegalSection[] = [
  {
    id: 'commitment',
    heading: '1. Privacy Commitment (RA 10173)',
    body: 'UMak One respects your privacy and is designed in accordance with the principles of transparency, legitimate purpose, and proportionality under the Philippine Data Privacy Act of 2012 (Republic Act No. 10173).',
  },
  {
    id: 'data-collected',
    heading: '2. Information We Collect',
    body: 'We collect only the minimum information required to personalize your student companion experience:',
    bullets: [
      'When using Google Sign-In (Firebase Auth): your name, email address (e.g., @umak.edu.ph), Google profile photo URL, and unique Firebase User ID.',
      'Student Profile Details you provide: your Student Number, College/Institute, Degree Program, Year Level, favorite portals, recently viewed services, theme, language, and notification preferences.',
      'Optional Feedback: any bug report or suggestion you voluntarily submit through Help & Feedback.',
    ],
  },
  {
    id: 'never-collected',
    heading: '3. What We Never Collect',
    body: 'UMak One never collects, intercepts, or stores your university portal passwords (OLEA, OLROG, TBL Hub, or Gmail passwords), academic grades, payment card numbers, GCash/bank credentials, or background GPS location.',
  },
  {
    id: 'storage-offline',
    heading: '4. Local Device Storage & Cloud Sync',
    body: 'UMak One is built offline-first so it remains fast and reliable anywhere on campus:',
    bullets: [
      'Virtual School ID Vault (On-Device Only): any physical school ID photo you upload or capture—and any QR code extracted from it—is processed strictly inside your browser and saved only on your device. It is NEVER uploaded to Firebase, cloud storage, or any external server.',
      'Offline / Guest Mode: all data (Digital ID details, favorites, theme, and cached advisories) stays exclusively on your device using browser local storage and PWA caches.',
      'Google Sign-In Mode: your profile and preferences are securely synced to Google Cloud Firestore under strict owner-only security rules so only your authenticated account can read or update your record.',
    ],
  },
  {
    id: 'data-sharing',
    heading: '5. No Selling or Third-Party Advertising',
    body: 'We do not sell, rent, or trade your personal information to advertisers or third parties. Infrastructure services are limited strictly to Google Firebase (Authentication and Firestore) for account sign-in and cross-device sync.',
  },
  {
    id: 'user-rights',
    heading: '6. Your Controls & Data Rights',
    body: 'You stay in full control of your information at all times:',
    bullets: [
      'Edit your Digital ID details, favorites, and preferences anytime from the Profile tab.',
      'Sign out anytime to immediately disconnect your active Google session from this device.',
      'Clear your browser or installed PWA site storage to erase all locally cached data immediately.',
    ],
  },
  {
    id: 'contact',
    heading: '7. Updates & Creator Contact',
    body: 'This Privacy Policy may be updated as UMak One introduces new student features. For privacy inquiries, takedown requests, or app feedback, please reach out via the in-app Help & Feedback form directed to creator SHIRO.',
  },
];
