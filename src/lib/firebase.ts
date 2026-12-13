import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  browserLocalPersistence,
  browserPopupRedirectResolver,
  browserSessionPersistence,
  getAuth,
  inMemoryPersistence,
  initializeAuth,
  setPersistence,
  signInWithPopup,
  signOut as firebaseSignOut,
  type Auth,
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
import {
  buildImmediateProfileFromUser,
  isRetryableAuthStorageError,
  isUmakEmail,
  sanitizeBoundedString,
  sanitizeStringList,
  sanitizeStudentNumber,
  withTimeout,
  type CloudUserProfile,
  type LocalProfileFallback,
} from './authHelpers';
import type { ThemeMode } from './store';

export {
  buildImmediateProfileFromUser,
  isUmakEmail,
  sanitizeBoundedString,
  sanitizeStringList,
  sanitizeStudentNumber,
  type CloudUserProfile,
  type LocalProfileFallback,
};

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

/**
 * Initialize Firebase Auth with synchronous browserLocalPersistence first instead of
 * indexedDBLocalPersistence. This prevents `DB_TIMEOUT (auth/internal-error)` locks
 * inside Android Chrome and installed standalone PWAs while preserving persistent
 * login sessions across restarts and offline launches.
 */
function createReliableAuth(): Auth {
  try {
    return initializeAuth(app, {
      persistence: [
        browserLocalPersistence,
        browserSessionPersistence,
        inMemoryPersistence,
      ],
      popupRedirectResolver: browserPopupRedirectResolver,
    });
  } catch {
    const existing = getAuth(app);
    void setPersistence(existing, browserLocalPersistence).catch(() => {});
    return existing;
  }
}

export const db = createOfflineReadyFirestore();
export const auth = createReliableAuth();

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

function buildGoogleProvider(preferUmakDomain: boolean): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.addScope('email');
  provider.addScope('profile');
  provider.setCustomParameters(
    preferUmakDomain
      ? { hd: 'umak.edu.ph', prompt: 'select_account' }
      : { prompt: 'select_account' }
  );
  return provider;
}

export async function signInWithUmakGoogle(preferUmakDomain = true): Promise<User> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    const offlineErr = new Error('Offline — internet connection required for Google sign-in.');
    (offlineErr as Error & { code: string }).code = 'auth/offline';
    throw offlineErr;
  }

  const provider = buildGoogleProvider(preferUmakDomain);

  try {
    const credential = await signInWithPopup(auth, provider, browserPopupRedirectResolver);
    return credential.user;
  } catch (err) {
    if (!isRetryableAuthStorageError(err)) {
      throw err;
    }

    // Automatic recovery from browser storage timeout/lock: step down persistence & retry once
    try {
      await setPersistence(auth, browserSessionPersistence);
    } catch {
      try {
        await setPersistence(auth, inMemoryPersistence);
      } catch {
        // Proceed with current persistence
      }
    }

    const retryCredential = await signInWithPopup(
      auth,
      buildGoogleProvider(preferUmakDomain),
      browserPopupRedirectResolver
    );
    return retryCredential.user;
  }
}

export async function signOutFirebase(): Promise<void> {
  await firebaseSignOut(auth);
}

export async function fetchOrCreateUserProfile(
  user: User,
  localFallback: LocalProfileFallback
): Promise<CloudUserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);

  let existingSnap;
  try {
    existingSnap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  const email = sanitizeBoundedString(
    user.email || 'student@umak.edu.ph',
    200,
    'student@umak.edu.ph'
  );
  const umakVerified = isUmakEmail(email);

  if (existingSnap.exists()) {
    const data = existingSnap.data() as Partial<CloudUserProfile>;
    return {
      uid: user.uid,
      email: data.email || email,
      isUmakAccount:
        typeof data.isUmakAccount === 'boolean' ? data.isUmakAccount : umakVerified,
      displayName: data.displayName || user.displayName || 'Makati Heron',
      photoURL: data.photoURL ?? (user.photoURL || ''),
      studentNumber: sanitizeStudentNumber(
        data.studentNumber || localFallback.studentNumber || 'K12345678'
      ),
      college: data.college || 'College of Computer Science',
      program: data.program || 'BS Computer Science',
      yearLevel: data.yearLevel || '1st Year',
      theme:
        data.theme === 'dark' || data.theme === 'light' || data.theme === 'system'
          ? data.theme
          : 'system',
      language: data.language === 'fil' ? 'fil' : 'en',
      favorites: Array.isArray(data.favorites)
        ? sanitizeStringList(data.favorites, 40)
        : localFallback.favorites,
      recents: Array.isArray(data.recents)
        ? sanitizeStringList(data.recents, 12)
        : localFallback.recents,
      enrollmentAlerts:
        typeof data.enrollmentAlerts === 'boolean' ? data.enrollmentAlerts : true,
      scanToPayReminders:
        typeof data.scanToPayReminders === 'boolean' ? data.scanToPayReminders : true,
      campusAdvisories:
        typeof data.campusAdvisories === 'boolean' ? data.campusAdvisories : true,
    };
  }

  const newProfile = buildImmediateProfileFromUser(user, localFallback);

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

/**
 * Syncs with Firestore in the background with a bounded timeout so login never hangs
 * or fails when Firestore is temporarily slow or offline.
 */
export async function syncUserProfileSafely(
  user: User,
  localFallback: LocalProfileFallback,
  timeoutMs = 7000
): Promise<CloudUserProfile> {
  const immediate = buildImmediateProfileFromUser(user, localFallback);
  try {
    return await withTimeout(
      fetchOrCreateUserProfile(user, localFallback).catch(() => immediate),
      timeoutMs,
      immediate
    );
  } catch {
    return immediate;
  }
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
