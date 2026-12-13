# UMak One — University of Makati Student Companion PWA

> **Aim High, UMak.** UMak One is an unofficial, offline-capable Progressive Web App (PWA) built for University of Makati students. It brings student portals, **UMak Google (`@umak.edu.ph`) Sign-In & Firebase Cloud Sync**, a customizable Digital ID with QR code, Scan to Pay status, campus colleges & offices, advisories, and the **Ask Heron** streaming AI assistant into a responsive app that adapts seamlessly from 320px phones to ultrawide desktops.

## Features
- **UMak Google Sign-In & Firebase Cloud Sync**: Sign in with your `@umak.edu.ph` Google Workspace account via Firebase Authentication to sync your Digital ID details, pinned favorites, recents, and preferences across devices, plus 1-tap helpers for account-gated portals like **TBL Hub** and **UMak Gmail**. Also supports offline guest sign-in with your student number.
- **Installable PWA**: Full Web App Manifest (`standalone`, `en-PH`), custom royal-blue & yellow Heron SVG/PNG icons (`192×192`, `512×512`, maskable `512×512`, `180×180` Apple touch icon), app shortcuts (Enrollment, Scan to Pay, Grades, TBL Hub), Workbox service worker, offline banner, and prompt-based update toast.
- **Responsive Native-App Feel**: Adaptive navigation (floating glass bottom tab bar on mobile/tablet, sleek persistent left sidebar on desktop `>=1024px`), collapsing headers with scroll-linked blur, spring bottom sheets, 3D-flip Digital ID card with offline QR matrix, pull-to-refresh, dark mode, English/Filipino switcher, and `prefers-reduced-motion` support.
- **Ask Heron Offline-Ready AI**: Built-in, multi-intent trained UMak AI brain (`src/lib/heronBrain.ts`) with English & Filipino/Taglish understanding, fuzzy typo recovery, live Philippine Time Scan to Pay status, clickable official links, and contextual follow-up suggestions. Runs 100% locally with zero external API keys — works instantaneously both online and completely offline.
- **Full Offline PWA Support**: Precached app shell via Workbox, offline IndexedDB Firestore persistence, cached advisories in localStorage, offline Digital ID QR code, offline Ask Heron, and automatic offline status banner.

---

## How to Edit Links & Campus Data

All official portals, forms, admissions, offices, and learning links live in **`src/data/links.ts`**.

1. Open `src/data/links.ts`.
2. Add or edit any entry inside `UMAK_LINKS` following the `UmakLink` interface (`verified`, `requiresUmakAccount`, `authType`, `authHint`, `hours`, `steps`, `loginHelp`).
3. To update colleges, institutes, office phone numbers, or campus hours, edit **`src/data/campus.ts`**.
4. To update announcements or advisories, edit **`src/data/news.ts`**.
5. Because both `server.ts` (local dev) and `api/heron.ts` (Vercel) import `src/data/*` directly, **Ask Heron** automatically picks up every link and office update you make.

---

## Deploy to Vercel (Turnkey Setup)

This repository includes ready-to-deploy Vercel serverless functions (`/api/heron.ts`, `/api/news.ts`) and `/vercel.json` (SPA fallback rewrites + PWA manifest/service worker headers).

### 1. Push & Import on Vercel
1. Push this repository to GitHub.
2. Import the project at [vercel.com/new](https://vercel.com/new).
3. Framework Preset: **Vite** (`Build Command: npm run build`, `Output Directory: dist`).

### 2. Zero External AI API Keys Needed
Ask Heron runs entirely on UMak One's built-in trained knowledge engine (`src/lib/heronBrain.ts`) with no external LLM keys required, so deployment on Vercel works out of the box without configuring `GEMINI_API_KEY`.

### 3. Authorize Your Vercel Domain in Firebase (Required for Google Sign-In)
After Vercel assigns your production URL (e.g. `umak-one.vercel.app` or your custom domain):
1. Open the [Firebase Console](https://console.firebase.google.com/) and select your project.
2. Go to **Authentication → Settings → Authorized domains**.
3. Click **Add domain** and enter your Vercel hostname (e.g. `umak-one.vercel.app`).
4. Review your `firestore.rules` before sharing the app broadly.

### Run Locally
```bash
npm install
npm run dev
```
Open `http://localhost:3000`.

---

## How to Install on iOS & Android

### iOS (iPhone / iPad — Safari)
1. Open **UMak One** in **Safari**.
2. Tap the **Share** button in Safari's bottom toolbar (square with upward arrow).
3. Scroll down and tap **Add to Home Screen**, then tap **Add**.

### Android (Chrome / Edge)
1. Open **UMak One** in **Chrome**.
2. Tap the **Install UMak One** banner on the Home screen (or go to **Profile → Install UMak One**).
3. Long-press the **UMak One** home screen icon anytime to use quick App Shortcuts (Enrollment, Scan to Pay, Grades, TBL Hub).

---

*Disclaimer: UMak One is an unofficial student project and is not officially affiliated with or endorsed by the University of Makati.*
