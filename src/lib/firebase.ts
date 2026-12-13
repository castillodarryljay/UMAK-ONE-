import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { Language } from '../data/i18n';
import type { ThemeMode } from './store';
import { deriveStudentIdentity } from './umakLogic';

const app = initializeApp(firebaseConfig);

function createOfflineReadyFirestore(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createOfflineReadyFirestore();
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Startup connectivity validation (skipped when starting offline)
async function testConnection() {
  if (typeof window === 'undefined' || !navigator.onLine) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function isUmakEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.trim().toLowerCase().endsWith('@umak.edu.ph');
}

export async function signInWithUmakGoogle(preferUmakDomain = true): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.addScope('email');
  provider.addScope('profile');
  provider.setCustomParameters(
    preferUmakDomain
      ? { hd: 'umak.edu.ph', prompt: 'select_account' }
      : { prompt: 'select_account' }
  );
  const credential = await signInWithPopup(auth, provider);
  return credential.user;
}

export async function signOutFirebase(): Promise<void> {
  await firebaseSignOut(auth);
}

// Validation synchronicity helpers matching firebase-blueprint.json & firestore.rules
const STUDENT_NUM_REGEX = /^[A-Za-z0-9-]+$/;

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

export async function fetchOrCreateUserProfile(
  user: User,
  localFallback: {
    studentNumber?: string | null;
    studentName?: string;
    theme: ThemeMode;
    language: Language;
    favorites: string[];
    recents: string[];
    enrollmentAlerts: boolean;
    scanToPayReminders: boolean;
    campusAdvisories: boolean;
  }
): Promise<CloudUserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);

  let existingSnap;
  try {
    existingSnap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  const email = sanitizeBoundedString(user.email || 'student@umak.edu.ph', 200, 'student@umak.edu.ph');
  const umakVerified = isUmakEmail(email);

  if (existingSnap.exists()) {
    const data = existingSnap.data() as Partial<CloudUserProfile>;
    return {
      uid: user.uid,
      email: data.email || email,
      isUmakAccount: typeof data.isUmakAccount === 'boolean' ? data.isUmakAccount : umakVerified,
      displayName: data.displayName || user.displayName || 'Makati Heron',
      photoURL: data.photoURL ?? (user.photoURL || ''),
      studentNumber: sanitizeStudentNumber(data.studentNumber || localFallback.studentNumber || 'K12345678'),
      college: data.college || 'College of Computer Science',
      program: data.program || 'BS Computer Science',
      yearLevel: data.yearLevel || '1st Year',
      theme: data.theme === 'dark' || data.theme === 'light' || data.theme === 'system' ? data.theme : 'system',
      language: data.language === 'fil' ? 'fil' : 'en',
      favorites: Array.isArray(data.favorites) ? sanitizeStringList(data.favorites, 40) : localFallback.favorites,
      recents: Array.isArray(data.recents) ? sanitizeStringList(data.recents, 12) : localFallback.recents,
      enrollmentAlerts: typeof data.enrollmentAlerts === 'boolean' ? data.enrollmentAlerts : true,
      scanToPayReminders: typeof data.scanToPayReminders === 'boolean' ? data.scanToPayReminders : true,
      campusAdvisories: typeof data.campusAdvisories === 'boolean' ? data.campusAdvisories : true,
    };
  }

  // Derive clean defaults matching blueprint constraints
  const defaultStudentNum = sanitizeStudentNumber(
    localFallback.studentNumber || `K${user.uid.replace(/[^A-Za-z0-9]/g, '').slice(0, 8).toUpperCase()}`
  );
  const derived = deriveStudentIdentity(
    defaultStudentNum,
    user.displayName || localFallback.studentName || 'Makati Heron'
  );

  const newProfile: CloudUserProfile = {
    uid: user.uid,
    email,
    isUmakAccount: umakVerified,
    displayName: sanitizeBoundedString(user.displayName || derived.displayName, 80, 'Makati Heron'),
    photoURL: (user.photoURL || '').slice(0, 500),
    studentNumber: defaultStudentNum,
    college: sanitizeBoundedString(derived.college, 120, 'College of Computer Science'),
    program: sanitizeBoundedString(derived.program, 120, 'BS Computer Science'),
    yearLevel: sanitizeBoundedString(derived.yearLevel, 40, '1st Year'),
    theme: localFallback.theme,
    language: localFallback.language,
    favorites: sanitizeStringList(localFallback.favorites, 40),
    recents: sanitizeStringList(localFallback.recents, 12),
    enrollmentAlerts: localFallback.enrollmentAlerts,
    scanToPayReminders: localFallback.scanToPayReminders,
    campusAdvisories: localFallback.campusAdvisories,
  };

  try {
    await setDoc(ref, {
      ...newProfile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return newProfile;
}

export async function updateCloudFavoritesAndRecents(
  uid: string,
  favorites: string[],
  recents: string[]
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      favorites: sanitizeStringList(favorites, 40),
      recents: sanitizeStringList(recents, 12),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudPreferences(
  uid: string,
  prefs: {
    theme: ThemeMode;
    language: Language;
    enrollmentAlerts: boolean;
    scanToPayReminders: boolean;
    campusAdvisories: boolean;
  }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      theme: prefs.theme,
      language: prefs.language,
      enrollmentAlerts: prefs.enrollmentAlerts,
      scanToPayReminders: prefs.scanToPayReminders,
      campusAdvisories: prefs.campusAdvisories,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudStudentIdentity(
  uid: string,
  details: {
    displayName: string;
    studentNumber: string;
    college: string;
    program: string;
    yearLevel: string;
    email: string;
    isUmakAccount: boolean;
    photoURL: string;
  }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: sanitizeBoundedString(details.displayName, 80, 'Makati Heron'),
      studentNumber: sanitizeStudentNumber(details.studentNumber),
      college: sanitizeBoundedString(details.college, 120, 'College of Computer Science'),
      program: sanitizeBoundedString(details.program, 120, 'BS Computer Science'),
      yearLevel: sanitizeBoundedString(details.yearLevel, 40, '1st Year'),
      email: sanitizeBoundedString(details.email, 200, 'student@umak.edu.ph'),
      isUmakAccount: details.isUmakAccount,
      photoURL: (details.photoURL || '').slice(0, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export type FeedbackCategory = 'broken-link' | 'suggestion' | 'bug' | 'other';

export async function submitCloudFeedback(
  uid: string,
  message: string,
  category: FeedbackCategory
): Promise<void> {
  const cleanMessage = message.trim().slice(0, 1000);
  if (cleanMessage.length < 3) {
    throw new Error('Feedback must be at least 3 characters.');
  }
  const feedbackRef = doc(collection(db, 'users', uid, 'feedback'));
  const path = `users/${uid}/feedback/${feedbackRef.id}`;
  try {
    await setDoc(feedbackRef, {
      uid,
      message: cleanMessage,
      category,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
