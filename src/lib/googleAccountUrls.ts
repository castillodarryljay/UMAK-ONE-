import type { AuthMode } from './store';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const GOOGLE_AUTHUSER_HOSTS = [
  'mail.google.com',
  'drive.google.com',
  'docs.google.com',
  'sites.google.com',
  'classroom.google.com',
  'calendar.google.com',
];

const ALL_GOOGLE_SERVICE_HOSTS = [
  ...GOOGLE_AUTHUSER_HOSTS,
  'forms.gle',
  'accounts.google.com',
];

/**
 * Returns the user's real signed-in Google account email ONLY when they are
 * authenticated via Firebase Google Sign-In (`authMode === 'firebase'`).
 * Never returns synthetic offline guest emails like `k12345678@umak.edu.ph`.
 */
export function getSignedInGoogleEmail(
  authMode: AuthMode | undefined,
  email: string | null | undefined
): string | null {
  if (authMode !== 'firebase') return null;
  const trimmed = email?.trim() ?? '';
  if (!trimmed || !EMAIL_PATTERN.test(trimmed)) return null;
  return trimmed;
}

/**
 * Returns true when `rawUrl` points to a Google service domain that supports
 * Google account session routing (`authuser` or `AccountChooser`).
 */
export function isGoogleHostedServiceUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    return ALL_GOOGLE_SERVICE_HOSTS.some(
      (allowed) => host === allowed || host.endsWith(`.${allowed}`)
    );
  } catch {
    return false;
  }
}

/**
 * Automatically binds a Google-hosted URL (Gmail, Google Drive, Google Docs/Sheets/Slides,
 * Google Sites, Google Forms) to the Google account currently logged into UMak One.
 *
 * Non-Google URLs (such as umak.edu.ph web portals) are returned unchanged.
 */
export function appendGoogleAuthUser(
  rawUrl: string,
  googleEmail: string | null | undefined
): string {
  const email = googleEmail?.trim() ?? '';
  if (!email || !EMAIL_PATTERN.test(email)) return rawUrl;

  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return rawUrl;
    const host = parsed.hostname.toLowerCase();

    // Gmail inbox -> direct /mail/u/?authuser=<email>
    if (host === 'mail.google.com') {
      const targetPath = parsed.pathname === '/' ? '/mail/u/' : parsed.pathname;
      const out = new URL(targetPath, 'https://mail.google.com');
      parsed.searchParams.forEach((value, key) => out.searchParams.set(key, value));
      out.searchParams.set('authuser', email);
      out.hash = parsed.hash;
      return out.toString();
    }

    // Google AccountChooser -> pre-select the signed-in account
    if (host === 'accounts.google.com' && parsed.pathname.toLowerCase().includes('accountchooser')) {
      parsed.searchParams.set('Email', email);
      return parsed.toString();
    }

    // forms.gle short links don't forward ?authuser= reliably; route via AccountChooser with Email
    if (host === 'forms.gle') {
      const chooser = new URL('https://accounts.google.com/AccountChooser');
      chooser.searchParams.set('Email', email);
      chooser.searchParams.set('continue', rawUrl);
      return chooser.toString();
    }

    // Google Drive, Docs, Sheets, Slides, Sites, Classroom, Calendar support ?authuser=<email>
    const supportsAuthUser = GOOGLE_AUTHUSER_HOSTS.some(
      (allowed) => host === allowed || host.endsWith(`.${allowed}`)
    );
    if (supportsAuthUser) {
      parsed.searchParams.set('authuser', email);
      return parsed.toString();
    }

    return rawUrl;
  } catch {
    return rawUrl;
  }
}

/**
 * Builds the launch URL for any UMak service link so any Google-hosted service
 * automatically opens with the user's logged-in UMak One Google account.
 */
export function buildSmartServiceUrl(
  rawUrl: string,
  googleEmail: string | null | undefined
): string {
  return appendGoogleAuthUser(rawUrl, googleEmail);
}
