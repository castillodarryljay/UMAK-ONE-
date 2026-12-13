import type { Language } from '../data/i18n';
import type { ThemeMode } from './store';
import { deriveStudentIdentity } from './umakLogic';

const STUDENT_NUM_REGEX = /^[A-Za-z0-9-]+$/;

export interface CloudUserProfile {
  uid: string;
  email: string;
  isUmakAccount: boolean;
  displayName: string;
  photoURL: string;
  studentNumber: string;
  college: string;
  program: string;
  yearLevel: string;
  theme: ThemeMode;
  language: Language;
  favorites: string[];
  recents: string[];
  enrollmentAlerts: boolean;
  scanToPayReminders: boolean;
  campusAdvisories: boolean;
}

export interface AuthUserLike {
  uid: string;
  email?: string | null;
  emailVerified?: boolean;
  displayName?: string | null;
  photoURL?: string | null;
}

export interface LocalProfileFallback {
  studentNumber?: string | null;
  studentName?: string;
  college?: string;
  program?: string;
  yearLevel?: string;
  theme: ThemeMode;
  language: Language;
  favorites: string[];
  recents: string[];
  enrollmentAlerts: boolean;
  scanToPayReminders: boolean;
  campusAdvisories: boolean;
}

export interface MappedAuthError {
  message: string;
  tone: 'info' | 'default';
  isCancelled: boolean;
}

const VERIFIED_ADMIN_EMAIL = 'castillodarryljay5@gmail.com';

export function isUmakEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.trim().toLowerCase().endsWith('@umak.edu.ph');
}

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === VERIFIED_ADMIN_EMAIL;
}

/**
 * Verifies admin status strictly against a live Firebase Auth user object
 * with a verified email address. Offline/guest sessions and spoofed localStorage
 * values can never satisfy this check.
 */
export function isAdminSession(user: AuthUserLike | null | undefined): boolean {
  if (!user || !user.uid) return false;
  if (user.emailVerified !== true) return false;
  return isAdminEmail(user.email);
}

export function sanitizeStudentNumber(raw: string): string {
  const cleaned = raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 32);
  if (cleaned.length >= 2 && STUDENT_NUM_REGEX.test(cleaned)) {
    return cleaned;
  }
  return 'K12345678';
}

export function sanitizeBoundedString(val: string, maxLen: number, fallback: string): string {
  const trimmed = val.trim().slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : fallback;
}

export function sanitizeStringList(list: string[], maxItems: number): string[] {
  return Array.from(
    new Set(
      list
        .filter((s) => typeof s === 'string' && s.trim().length > 0)
        .map((s) => s.trim().slice(0, 64))
    )
  ).slice(0, maxItems);
}

/**
 * Detects transient Firebase Auth IndexedDB / localStorage lock errors such as
 * `Firebase: An internal AuthError has occurred: DB_TIMEOUT (auth/internal-error).`
 * that occur on Android Chrome & standalone installed PWAs.
 */
export function isRetryableAuthStorageError(err: unknown): boolean {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';
  const message =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && err !== null && 'message' in err
      ? String((err as { message?: unknown }).message ?? '')
      : String(err ?? '');

  const normalized = `${code} ${message}`.toLowerCase();
  return (
    normalized.includes('db_timeout') ||
    normalized.includes('indexeddb') ||
    code === 'auth/internal-error' ||
    normalized.includes('auth/internal-error') ||
    normalized.includes('web-storage-unsupported')
  );
}

/**
 * Translates Firebase Auth error codes/messages into clean, actionable messages
 * for UMak students (never exposing raw DB_TIMEOUT internal stack strings).
 */
export function mapFirebaseAuthError(err: unknown): MappedAuthError {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';
  const rawMessage =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && err !== null && 'message' in err
      ? String((err as { message?: unknown }).message ?? '')
      : '';
  const combined = `${code} ${rawMessage}`.toLowerCase();

  if (
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request' ||
    code === 'auth/user-cancelled'
  ) {
    return {
      message: 'Google sign-in was cancelled. Tap again whenever you are ready.',
      tone: 'info',
      isCancelled: true,
    };
  }

  if (code === 'auth/offline' || code === 'auth/network-request-failed') {
    return {
      message:
        'You appear to be offline. Connect to the internet for Google sign-in, or enter your Student Number below to continue offline.',
      tone: 'info',
      isCancelled: false,
    };
  }

  if (code === 'auth/popup-blocked') {
    return {
      message:
        'Your browser blocked the Google sign-in popup. Please allow popups for UMak One and try again.',
      tone: 'info',
      isCancelled: false,
    };
  }

  if (code === 'auth/unauthorized-domain') {
    return {
      message:
        'This domain is not yet authorized in Firebase Authentication. Add this host to Authorized Domains in Firebase Console, or use Student Number login below.',
      tone: 'info',
      isCancelled: false,
    };
  }

  if (code === 'auth/too-many-requests') {
    return {
      message:
        'Too many sign-in attempts right now. Please wait a moment and try again.',
      tone: 'info',
      isCancelled: false,
    };
  }

  if (code === 'auth/account-exists-with-different-credential') {
    return {
      message:
        'An account already exists with this email using a different sign-in method.',
      tone: 'info',
      isCancelled: false,
    };
  }

  if (isRetryableAuthStorageError(err) || combined.includes('timeout')) {
    return {
      message:
        'Google sign-in hit a temporary browser storage timeout. Please tap Sign in again, or continue offline with your Student Number below.',
      tone: 'info',
      isCancelled: false,
    };
  }

  return {
    message:
      'Unable to complete Google sign-in right now. Please try again or continue offline with your Student Number below.',
    tone: 'info',
    isCancelled: false,
  };
}

/**
 * Builds a complete profile synchronously from Firebase Auth user claims + local state
 * so Google sign-in transitions immediately into the app even if Firestore is slow or offline.
 */
export function buildImmediateProfileFromUser(
  user: AuthUserLike,
  localFallback: LocalProfileFallback
): CloudUserProfile {
  const email = sanitizeBoundedString(
    user.email || 'student@umak.edu.ph',
    160,
    'student@umak.edu.ph'
  );
  const umakVerified = isUmakEmail(email);

  const fallbackUidNumber = `K${user.uid
    .replace(/[^A-Za-z0-9]/g, '')
    .slice(0, 8)
    .toUpperCase()}`;
  const studentNumber = sanitizeStudentNumber(
    localFallback.studentNumber && localFallback.studentNumber.trim().length >= 2
      ? localFallback.studentNumber
      : fallbackUidNumber
  );

  const derived = deriveStudentIdentity(
    studentNumber,
    user.displayName || localFallback.studentName || 'Makati Heron'
  );

  return {
    uid: user.uid,
    email,
    isUmakAccount: umakVerified,
    displayName: sanitizeBoundedString(
      user.displayName || derived.displayName,
      80,
      'Makati Heron'
    ),
    photoURL: (user.photoURL || '').slice(0, 500),
    studentNumber,
    college: sanitizeBoundedString(
      localFallback.college || derived.college,
      120,
      'College of Computer Science'
    ),
    program: sanitizeBoundedString(
      localFallback.program || derived.program,
      120,
      'BS Computer Science'
    ),
    yearLevel: sanitizeBoundedString(
      localFallback.yearLevel || derived.yearLevel,
      32,
      '1st Year'
    ),
    theme: localFallback.theme,
    language: localFallback.language,
    favorites: sanitizeStringList(localFallback.favorites, 40),
    recents: sanitizeStringList(localFallback.recents, 12),
    enrollmentAlerts: localFallback.enrollmentAlerts,
    scanToPayReminders: localFallback.scanToPayReminders,
    campusAdvisories: localFallback.campusAdvisories,
  };
}

export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  fallbackValue: T
): Promise<T> {
  let timerId: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<T>((resolve) => {
    timerId = setTimeout(() => resolve(fallbackValue), timeoutMs);
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timerId !== undefined) {
      clearTimeout(timerId);
    }
  }
}
