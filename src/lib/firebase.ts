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
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  initializeFirestore,
  limit,
  orderBy,
  persistentLocalCache,
  persistentMultipleTabManager,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  updateDoc,
  where,
  type DocumentData,
  type Firestore,
  type QueryConstraint,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { Language } from '../data/i18n';
import {
  sanitizeAnnouncementDraft,
  sanitizeAppUpdateDraft,
  type AdminAppUpdateRecord,
  type AdminFeedbackTicket,
  type AdminUserCounts,
  type AdminUserRecord,
  type AnnouncementCategory,
  type AnnouncementDraftInput,
  type AppUpdateDraftInput,
  type CampusAnnouncementRecord,
  type FeedbackCategory,
  type FeedbackStatus,
} from './adminLogic';
import {
  buildImmediateProfileFromUser,
  isAdminEmail,
  isAdminSession,
  isRetryableAuthStorageError,
  isUmakEmail,
  sanitizeBoundedString,
  sanitizeStringList,
  sanitizeStudentNumber,
  withTimeout,
  type CloudUserProfile,
  type LocalProfileFallback,
} from './authHelpers';
import type { IdDisplayMode, ThemeMode } from './store';

export {
  buildImmediateProfileFromUser,
  isAdminEmail,
  isAdminSession,
  isUmakEmail,
  sanitizeBoundedString,
  sanitizeStringList,
  sanitizeStudentNumber,
  type CloudUserProfile,
  type FeedbackCategory,
  type FeedbackStatus,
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
    160,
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

export interface CloudDigitalIdVault {
  studentNumber: string;
  studentName: string;
  college: string;
  program: string;
  yearLevel: string;
  customCollegeAcronym: string | null;
  emergencyContactName: string;
  emergencyContactAddress: string;
  emergencyContactPhone: string;
  customQrPayload: string | null;
  customQrSourceLabel: string | null;
  idDisplayMode: IdDisplayMode;
  updatedAtMs: number;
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
    theme?: ThemeMode;
    language?: Language;
    favorites?: string[];
    recents?: string[];
    enrollmentAlerts?: boolean;
    scanToPayReminders?: boolean;
    campusAdvisories?: boolean;
  }
): Promise<void> {
  const path = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  const identityFields = {
    displayName: sanitizeBoundedString(details.displayName, 80, 'Makati Heron'),
    studentNumber: sanitizeStudentNumber(details.studentNumber),
    college: sanitizeBoundedString(details.college, 120, 'College of Computer Science'),
    program: sanitizeBoundedString(details.program, 120, 'BS Computer Science'),
    yearLevel: sanitizeBoundedString(details.yearLevel, 32, '1st Year'),
    email: sanitizeBoundedString(details.email, 160, 'student@umak.edu.ph'),
    isUmakAccount: details.isUmakAccount,
    photoURL: (details.photoURL || '').slice(0, 500),
  };

  try {
    await updateDoc(userRef, {
      ...identityFields,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code ?? '')
        : '';
    if (code === 'not-found') {
      try {
        await setDoc(userRef, {
          uid,
          ...identityFields,
          theme: details.theme ?? 'system',
          language: details.language ?? 'en',
          favorites: sanitizeStringList(details.favorites ?? ['olea', 'scantopay', 'tbl-hub', 'olrog'], 40),
          recents: sanitizeStringList(details.recents ?? ['olea', 'scantopay'], 12),
          enrollmentAlerts: details.enrollmentAlerts ?? true,
          scanToPayReminders: details.scanToPayReminders ?? true,
          campusAdvisories: details.campusAdvisories ?? true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return;
      } catch (createErr) {
        handleFirestoreError(createErr, OperationType.CREATE, path);
      }
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchCloudDigitalIdVault(uid: string): Promise<CloudDigitalIdVault | null> {
  const path = `users/${uid}/privateVault/digitalId`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'privateVault', 'digitalId'));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    const rawMode = String(data.idDisplayMode || 'preset');
    const idDisplayMode: IdDisplayMode =
      rawMode === 'photo' || rawMode === 'pass' ? rawMode : 'preset';
    const rawAcronym = typeof data.customCollegeAcronym === 'string' ? data.customCollegeAcronym.trim() : '';
    const rawQr = typeof data.customQrPayload === 'string' ? data.customQrPayload.trim() : '';
    const rawQrLabel = typeof data.customQrSourceLabel === 'string' ? data.customQrSourceLabel.trim() : '';

    return {
      studentNumber: sanitizeStudentNumber(String(data.studentNumber || 'K12345678')),
      studentName: sanitizeBoundedString(String(data.studentName || ''), 80, 'Makati Heron'),
      college: sanitizeBoundedString(String(data.college || ''), 120, 'College of Computer Science'),
      program: sanitizeBoundedString(String(data.program || ''), 120, 'BS Computer Science'),
      yearLevel: sanitizeBoundedString(String(data.yearLevel || ''), 32, '1st Year'),
      customCollegeAcronym: rawAcronym ? rawAcronym.slice(0, 24) : null,
      emergencyContactName: String(data.emergencyContactName || '').trim().slice(0, 100),
      emergencyContactAddress: String(data.emergencyContactAddress || '').trim().slice(0, 240),
      emergencyContactPhone: String(data.emergencyContactPhone || '').trim().slice(0, 40),
      customQrPayload: rawQr ? rawQr.slice(0, 512) : null,
      customQrSourceLabel: rawQrLabel ? rawQrLabel.slice(0, 100) : null,
      idDisplayMode,
      updatedAtMs: timestampToMs(data.updatedAt),
    };
  } catch (error) {
    // Graceful fallback if offline or vault has not been created yet
    console.warn(`Private Digital ID cloud read skipped (${path}):`, error);
    return null;
  }
}

export async function saveCloudDigitalIdVault(
  uid: string,
  payload: Omit<CloudDigitalIdVault, 'updatedAtMs'>
): Promise<void> {
  const path = `users/${uid}/privateVault/digitalId`;
  const vaultRef = doc(db, 'users', uid, 'privateVault', 'digitalId');
  const fields = {
    studentNumber: sanitizeStudentNumber(payload.studentNumber),
    studentName: sanitizeBoundedString(payload.studentName, 80, 'Makati Heron'),
    college: sanitizeBoundedString(payload.college, 120, 'College of Computer Science'),
    program: sanitizeBoundedString(payload.program, 120, 'BS Computer Science'),
    yearLevel: sanitizeBoundedString(payload.yearLevel, 32, '1st Year'),
    customCollegeAcronym: (payload.customCollegeAcronym || '').trim().slice(0, 24),
    emergencyContactName: (payload.emergencyContactName || '').trim().slice(0, 100),
    emergencyContactAddress: (payload.emergencyContactAddress || '').trim().slice(0, 240),
    emergencyContactPhone: (payload.emergencyContactPhone || '').trim().slice(0, 40),
    customQrPayload: (payload.customQrPayload || '').trim().slice(0, 512),
    customQrSourceLabel: (payload.customQrSourceLabel || '').trim().slice(0, 100),
    idDisplayMode:
      payload.idDisplayMode === 'photo' || payload.idDisplayMode === 'pass'
        ? payload.idDisplayMode
        : 'preset',
  };

  try {
    const existing = await getDoc(vaultRef);
    if (existing.exists()) {
      await updateDoc(vaultRef, {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(vaultRef, {
        uid,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudDigitalIdVault(uid: string): Promise<void> {
  const path = `users/${uid}/privateVault/digitalId`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'privateVault', 'digitalId'));
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code ?? '')
        : '';
    if (code === 'not-found') return;
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface FeedbackSubmissionMeta {
  senderName?: string;
  senderEmail?: string;
  studentNumber?: string;
}

const PENDING_FEEDBACK_KEY = 'umak-one-pending-feedback-v1';

interface QueuedFeedbackItem {
  id: string;
  message: string;
  category: FeedbackCategory;
  createdAtMs: number;
}

export function queueOfflineFeedback(
  message: string,
  category: FeedbackCategory
): void {
  if (typeof window === 'undefined') return;
  const cleanMessage = message.trim().slice(0, 1000);
  if (cleanMessage.length < 3) return;
  try {
    const raw = window.localStorage.getItem(PENDING_FEEDBACK_KEY);
    const existing: QueuedFeedbackItem[] = raw ? JSON.parse(raw) : [];
    const next: QueuedFeedbackItem[] = [
      ...existing.slice(-9),
      {
        id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        message: cleanMessage,
        category,
        createdAtMs: Date.now(),
      },
    ];
    window.localStorage.setItem(PENDING_FEEDBACK_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

export async function flushPendingOfflineFeedback(
  uid: string,
  meta: FeedbackSubmissionMeta
): Promise<number> {
  if (typeof window === 'undefined' || !navigator.onLine) return 0;
  let queued: QueuedFeedbackItem[] = [];
  try {
    const raw = window.localStorage.getItem(PENDING_FEEDBACK_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return 0;
    queued = parsed;
  } catch {
    return 0;
  }

  let sentCount = 0;
  const remaining: QueuedFeedbackItem[] = [];
  for (const item of queued) {
    try {
      await submitCloudFeedback(uid, item.message, item.category, meta);
      sentCount += 1;
    } catch {
      remaining.push(item);
    }
  }

  try {
    if (remaining.length === 0) {
      window.localStorage.removeItem(PENDING_FEEDBACK_KEY);
    } else {
      window.localStorage.setItem(PENDING_FEEDBACK_KEY, JSON.stringify(remaining));
    }
  } catch {
    // ignore
  }
  return sentCount;
}

export async function submitCloudFeedback(
  uid: string,
  message: string,
  category: FeedbackCategory,
  meta: FeedbackSubmissionMeta = {}
): Promise<void> {
  const cleanMessage = message.trim().slice(0, 1000);
  if (cleanMessage.length < 3) {
    throw new Error('Feedback must be at least 3 characters.');
  }
  const senderName = sanitizeBoundedString(
    meta.senderName || auth.currentUser?.displayName || 'UMak Student',
    80,
    'UMak Student'
  );
  const authEmail = (auth.currentUser?.email || '').trim().slice(0, 160);
  const senderEmail = authEmail || (meta.senderEmail || '').trim().slice(0, 160);
  const studentNumber = (meta.studentNumber || '').trim().toUpperCase().slice(0, 32);

  const feedbackRef = doc(collection(db, 'feedback'));
  const path = `feedback/${feedbackRef.id}`;
  try {
    await setDoc(feedbackRef, {
      uid,
      senderName,
      senderEmail,
      studentNumber,
      category,
      message: cleanMessage,
      status: 'open',
      adminNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

function timestampToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  return Date.now();
}

function mapAnnouncementDoc(id: string, data: Record<string, unknown>): CampusAnnouncementRecord {
  const rawCat = String(data.category || 'Announcements');
  const category: AnnouncementCategory =
    rawCat === 'Admissions' || rawCat === 'Academic' || rawCat === 'Campus Life'
      ? rawCat
      : 'Announcements';

  return {
    id,
    title: String(data.title || ''),
    summary: String(data.summary || ''),
    category,
    dateLabel: String(data.dateLabel || ''),
    readTime: String(data.readTime || '2 min read'),
    sourceLabel: String(data.sourceLabel || 'UMak One Advisory'),
    url: String(data.url || 'https://www.umak.edu.ph/category/announcements/'),
    featured: Boolean(data.featured),
    active: data.active !== false,
    authorUid: String(data.authorUid || ''),
    createdAtMs: timestampToMs(data.createdAt),
    updatedAtMs: timestampToMs(data.updatedAt),
  };
}

/**
 * Fetches active live announcements published by the admin (readable by all users).
 * Uses where('active', '==', true) to satisfy Firestore Query Trust rules without needing composite indexes.
 */
export async function fetchLiveAnnouncements(
  maxItems = 30
): Promise<CampusAnnouncementRecord[]> {
  try {
    const q = query(
      collection(db, 'announcements'),
      where('active', '==', true),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) =>
      mapAnnouncementDoc(d.id, d.data() as Record<string, unknown>)
    );
  } catch {
    // Graceful fallback when offline or cache empty
    return [];
  }
}

// ============================================================================
// ADMIN-ONLY FIRESTORE OPERATIONS (Server-enforced by firestore.rules isAdmin())
// ============================================================================

export async function fetchAdminFeedback(
  maxItems = 100
): Promise<AdminFeedbackTicket[]> {
  const path = 'feedback';
  try {
    const q = query(
      collection(db, 'feedback'),
      orderBy('createdAt', 'desc'),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      const rawCat = String(data.category || 'other');
      const category: FeedbackCategory =
        rawCat === 'broken-link' || rawCat === 'suggestion' || rawCat === 'bug'
          ? rawCat
          : 'other';
      const rawStatus = String(data.status || 'open');
      const status: FeedbackStatus =
        rawStatus === 'reviewed' || rawStatus === 'resolved' ? rawStatus : 'open';

      return {
        id: d.id,
        uid: String(data.uid || ''),
        senderName: String(data.senderName || 'UMak Student'),
        senderEmail: String(data.senderEmail || ''),
        studentNumber: String(data.studentNumber || ''),
        category,
        message: String(data.message || ''),
        status,
        adminNote: String(data.adminNote || ''),
        createdAtMs: timestampToMs(data.createdAt),
        updatedAtMs: timestampToMs(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateAdminFeedbackTicket(
  ticketId: string,
  status: FeedbackStatus,
  adminNote: string
): Promise<void> {
  const path = `feedback/${ticketId}`;
  try {
    await updateDoc(doc(db, 'feedback', ticketId), {
      status,
      adminNote: adminNote.trim().slice(0, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAdminFeedbackTicket(ticketId: string): Promise<void> {
  const path = `feedback/${ticketId}`;
  try {
    await deleteDoc(doc(db, 'feedback', ticketId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export type AdminUsersCursor = QueryDocumentSnapshot<DocumentData>;

export interface AdminUsersPageResult {
  users: AdminUserRecord[];
  lastDoc: AdminUsersCursor | null;
  hasMore: boolean;
}

function mapAdminUserDoc(d: QueryDocumentSnapshot<DocumentData>): AdminUserRecord {
  const data = d.data() as Record<string, unknown>;
  return {
    uid: d.id,
    email: String(data.email || ''),
    isUmakAccount: Boolean(data.isUmakAccount),
    displayName: String(data.displayName || 'Makati Heron'),
    photoURL: String(data.photoURL || ''),
    studentNumber: String(data.studentNumber || ''),
    college: String(data.college || ''),
    program: String(data.program || ''),
    yearLevel: String(data.yearLevel || ''),
    favoritesCount: Array.isArray(data.favorites) ? data.favorites.length : 0,
    createdAtMs: timestampToMs(data.createdAt),
    updatedAtMs: timestampToMs(data.updatedAt),
  };
}

/**
 * Fetches exact server-side registered user counts via Firestore aggregation
 * (`getCountFromServer`), so Admin KPIs never cap at a query `limit(...)`.
 */
export async function fetchAdminUserCounts(): Promise<AdminUserCounts> {
  const path = 'users';
  try {
    const usersCol = collection(db, 'users');
    const [totalSnap, umakSnap] = await Promise.all([
      getCountFromServer(usersCol),
      getCountFromServer(query(usersCol, where('isUmakAccount', '==', true))),
    ]);
    const totalUsers = totalSnap.data().count;
    const umakVerifiedUsers = umakSnap.data().count;
    return {
      totalUsers,
      umakVerifiedUsers,
      externalUsers: Math.max(0, totalUsers - umakVerifiedUsers),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Fetches a paginated slice of registered student profiles ordered by most recently active.
 * Requests `pageSize + 1` rows to determine `hasMore` accurately without an extra round-trip.
 */
export async function fetchAdminUsersPage(options?: {
  pageSize?: number;
  cursor?: AdminUsersCursor | null;
}): Promise<AdminUsersPageResult> {
  const path = 'users';
  const pageSize = Math.max(1, Math.min(options?.pageSize ?? 100, 200));
  try {
    const constraints: QueryConstraint[] = [orderBy('updatedAt', 'desc')];
    if (options?.cursor) {
      constraints.push(startAfter(options.cursor));
    }
    constraints.push(limit(pageSize + 1));

    const q = query(collection(db, 'users'), ...constraints);
    const snap = await getDocs(q);
    const hasMore = snap.docs.length > pageSize;
    const pageDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    const lastDoc = pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null;

    return {
      users: pageDocs.map(mapAdminUserDoc),
      lastDoc,
      hasMore,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAdminUsers(maxItems = 100): Promise<AdminUserRecord[]> {
  const page = await fetchAdminUsersPage({ pageSize: maxItems });
  return page.users;
}

export async function fetchAdminAnnouncements(
  maxItems = 50
): Promise<CampusAnnouncementRecord[]> {
  const path = 'announcements';
  try {
    const q = query(
      collection(db, 'announcements'),
      orderBy('createdAt', 'desc'),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) =>
      mapAnnouncementDoc(d.id, d.data() as Record<string, unknown>)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createAdminAnnouncement(
  authorUid: string,
  draft: AnnouncementDraftInput
): Promise<string> {
  const result = sanitizeAnnouncementDraft(draft);
  if (!result.valid) {
    throw new Error(result.error);
  }
  const ref = doc(collection(db, 'announcements'));
  const path = `announcements/${ref.id}`;
  try {
    await setDoc(ref, {
      ...result.data,
      authorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAdminAnnouncement(
  announcementId: string,
  draft: AnnouncementDraftInput
): Promise<void> {
  const result = sanitizeAnnouncementDraft(draft);
  if (!result.valid) {
    throw new Error(result.error);
  }
  const path = `announcements/${announcementId}`;
  try {
    await updateDoc(doc(db, 'announcements', announcementId), {
      ...result.data,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAdminAnnouncement(announcementId: string): Promise<void> {
  const path = `announcements/${announcementId}`;
  try {
    await deleteDoc(doc(db, 'announcements', announcementId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function mapAppUpdateDoc(id: string, data: Record<string, unknown>): AdminAppUpdateRecord {
  const rawHighlights = Array.isArray(data.highlights) ? data.highlights : [];
  return {
    id,
    version: String(data.version || 'v2.4'),
    title: String(data.title || ''),
    summary: String(data.summary || ''),
    highlights: rawHighlights
      .map((item) => String(item).trim())
      .filter((item) => item.length > 0)
      .slice(0, 8),
    dateLabel: String(data.dateLabel || ''),
    active: data.active !== false,
    authorUid: String(data.authorUid || ''),
    createdAtMs: timestampToMs(data.createdAt),
    updatedAtMs: timestampToMs(data.updatedAt),
  };
}

/**
 * Fetches active What's New app updates published by the admin (readable by all users).
 */
export async function fetchLiveAppUpdates(maxItems = 15): Promise<AdminAppUpdateRecord[]> {
  try {
    const q = query(
      collection(db, 'appUpdates'),
      where('active', '==', true),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapAppUpdateDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch {
    return [];
  }
}

export async function fetchAdminAppUpdates(maxItems = 30): Promise<AdminAppUpdateRecord[]> {
  const path = 'appUpdates';
  try {
    const q = query(
      collection(db, 'appUpdates'),
      orderBy('createdAt', 'desc'),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapAppUpdateDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createAdminAppUpdate(
  authorUid: string,
  draft: AppUpdateDraftInput
): Promise<string> {
  const result = sanitizeAppUpdateDraft(draft);
  if (!result.valid) {
    throw new Error(result.error);
  }
  const ref = doc(collection(db, 'appUpdates'));
  const path = `appUpdates/${ref.id}`;
  try {
    await setDoc(ref, {
      ...result.data,
      authorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAdminAppUpdate(
  updateId: string,
  draft: AppUpdateDraftInput
): Promise<void> {
  const result = sanitizeAppUpdateDraft(draft);
  if (!result.valid) {
    throw new Error(result.error);
  }
  const path = `appUpdates/${updateId}`;
  try {
    await updateDoc(doc(db, 'appUpdates', updateId), {
      ...result.data,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAdminAppUpdate(updateId: string): Promise<void> {
  const path = `appUpdates/${updateId}`;
  try {
    await deleteDoc(doc(db, 'appUpdates', updateId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

