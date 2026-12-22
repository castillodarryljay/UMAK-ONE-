import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import type { Language } from '../data/i18n';
import { INITIAL_NOTIFICATIONS, type AppNotification, type NewsItem } from '../data/news';
import {
  clearLegacyPhotoVaultKeys,
  deleteAccountDigitalIdVault,
  hasConfiguredDigitalId,
  loadAccountDigitalIdVault,
  readLegacyLocalPhotoVault,
  readLegacyLocalPortraitVault,
  saveAccountDigitalIdVault,
  type StoredDigitalIdVault,
} from './idVaultStorage';
import { deriveStudentIdentity, type AccountRole } from './umakLogic';

export type ThemeMode = 'system' | 'light' | 'dark';
export type TabKey = 'home' | 'academics' | 'services' | 'campus' | 'news' | 'profile' | 'admin';
export type AuthMode = 'firebase' | 'guest' | null;

export interface NotificationPrefs {
  enrollmentAlerts: boolean;
  scanToPayReminders: boolean;
  campusAdvisories: boolean;
}

export type IdDisplayMode = 'preset' | 'photo' | 'pass';

export interface VirtualIdVaultPayload {
  customIdFrontImage: string | null;
  customPortraitPhoto?: string | null;
  customCollegeAcronym?: string | null;
  emergencyContactName?: string;
  emergencyContactAddress?: string;
  emergencyContactPhone?: string;
  customQrPayload: string | null;
  customQrSourceLabel: string | null;
  usePhotoIdAsFront: boolean;
  idDisplayMode?: IdDisplayMode;
  profileOverride?: {
    studentName?: string;
    studentNumber?: string;
    college?: string;
    program?: string;
    yearLevel?: string;
  };
}

export interface CloudDigitalIdMetaPayload {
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

export interface UmakState {
  // Onboarding & Auth
  hasCompletedOnboarding: boolean;
  authMode: AuthMode;
  firebaseUid: string | null;
  email: string | null;
  photoURL: string;
  isUmakAccount: boolean;
  studentNumber: string | null;
  studentName: string;
  college: string;
  program: string;
  yearLevel: string;

  // Per-account Private Virtual School ID Vault (photos strictly on-device, never uploaded)
  customIdFrontImage: string | null;
  customPortraitPhoto: string | null;
  customCollegeAcronym: string | null;
  emergencyContactName: string;
  emergencyContactAddress: string;
  emergencyContactPhone: string;
  customQrPayload: string | null;
  customQrSourceLabel: string | null;
  customIdUpdatedAt: string | null;
  usePhotoIdAsFront: boolean;
  idDisplayMode: IdDisplayMode;

  // Preferences & Release Notes tracking
  theme: ThemeMode;
  language: Language;
  notificationPrefs: NotificationPrefs;
  lastSeenUpdateId: string | null;

  // Saved offline student data
  favorites: string[];
  recents: string[];
  notifications: AppNotification[];

  // Actions
  completeOnboarding: () => void;
  signIn: (studentNumber: string, studentName?: string, role?: AccountRole) => void;
  hydrateFromCloud: (payload: {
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
    isImmediateFallback?: boolean;
    cloudDigitalId?: CloudDigitalIdMetaPayload | null;
  }) => void;
  updateStudentProfileLocal: (details: {
    studentNumber: string;
    studentName: string;
    college: string;
    program: string;
    yearLevel: string;
  }) => void;
  saveVirtualIdVault: (payload: VirtualIdVaultPayload) => void;
  setUsePhotoIdAsFront: (enabled: boolean) => void;
  setIdDisplayMode: (mode: IdDisplayMode) => void;
  clearVirtualIdVault: () => void;
  markUpdateSeen: (updateId: string) => void;
  signOut: () => void;
  setTheme: (theme: ThemeMode) => void;
  setLanguage: (language: Language) => void;
  toggleFavorite: (linkId: string) => void;
  recordRecent: (linkId: string) => void;
  clearRecents: () => void;
  toggleNotificationPref: (key: keyof NotificationPrefs) => void;
  markAllNotificationsRead: () => void;
  markNotificationRead: (id: string) => void;
  syncLiveNotifications: (items: NewsItem[]) => void;
}

const DEFAULT_FAVORITES = ['olea', 'scantopay', 'tbl-hub', 'olrog'];

const EMPTY_VAULT_FIELDS = {
  customIdFrontImage: null as string | null,
  customPortraitPhoto: null as string | null,
  customCollegeAcronym: null as string | null,
  emergencyContactName: '',
  emergencyContactAddress: '',
  emergencyContactPhone: '',
  customQrPayload: null as string | null,
  customQrSourceLabel: null as string | null,
  customIdUpdatedAt: null as string | null,
  usePhotoIdAsFront: true,
  idDisplayMode: 'preset' as IdDisplayMode,
};

function buildVaultSnapshotFromState(
  state: Pick<
    UmakState,
    | 'studentName'
    | 'studentNumber'
    | 'college'
    | 'program'
    | 'yearLevel'
    | 'customCollegeAcronym'
    | 'emergencyContactName'
    | 'emergencyContactAddress'
    | 'emergencyContactPhone'
    | 'customQrPayload'
    | 'customQrSourceLabel'
    | 'usePhotoIdAsFront'
    | 'idDisplayMode'
    | 'customIdUpdatedAt'
    | 'customIdFrontImage'
    | 'customPortraitPhoto'
  >
): StoredDigitalIdVault {
  return {
    studentName: state.studentName,
    studentNumber: state.studentNumber || '',
    college: state.college,
    program: state.program,
    yearLevel: state.yearLevel,
    customCollegeAcronym: state.customCollegeAcronym,
    emergencyContactName: state.emergencyContactName,
    emergencyContactAddress: state.emergencyContactAddress,
    emergencyContactPhone: state.emergencyContactPhone,
    customQrPayload: state.customQrPayload,
    customQrSourceLabel: state.customQrSourceLabel,
    usePhotoIdAsFront: state.usePhotoIdAsFront,
    idDisplayMode: state.idDisplayMode,
    customIdUpdatedAt: state.customIdUpdatedAt,
    customIdFrontImage: state.customIdFrontImage,
    customPortraitPhoto: state.customPortraitPhoto,
  };
}

function parseIsoMs(iso: string | null | undefined): number {
  if (!iso) return 0;
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : 0;
}

const safeLocalStorage: StateStorage = {
  getItem: (name) => {
    try {
      return window.localStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    try {
      window.localStorage.setItem(name, value);
    } catch (err) {
      console.warn('Local storage write skipped (quota or restricted mode):', err);
    }
  },
  removeItem: (name) => {
    try {
      window.localStorage.removeItem(name);
    } catch {
      // ignore
    }
  },
};

export const useUmakStore = create<UmakState>()(
  persist(
    (set) => ({
      hasCompletedOnboarding: false,
      authMode: null,
      firebaseUid: null,
      email: null,
      photoURL: '',
      isUmakAccount: false,
      studentNumber: null,
      studentName: 'Makati Heron',
      college: 'College of Computer Science',
      program: 'BS Computer Science',
      yearLevel: '3rd Year',
      ...EMPTY_VAULT_FIELDS,
      theme: 'system',
      language: 'en',
      notificationPrefs: {
        enrollmentAlerts: true,
        scanToPayReminders: true,
        campusAdvisories: true,
      },
      lastSeenUpdateId: null,
      favorites: DEFAULT_FAVORITES,
      recents: ['olea', 'scantopay'],
      notifications: INITIAL_NOTIFICATIONS,

      completeOnboarding: () => set({ hasCompletedOnboarding: true }),

      signIn: (studentNumber, studentName, role = 'student') => {
        const normalized = studentNumber.trim().toUpperCase();
        const derived = deriveStudentIdentity(normalized, studentName, role);
        const savedVault = loadAccountDigitalIdVault({ studentNumber: normalized });
        const explicitName = studentName?.trim() || '';

        if (savedVault && hasConfiguredDigitalId(savedVault)) {
          set({
            hasCompletedOnboarding: true,
            authMode: 'guest',
            firebaseUid: null,
            email: null,
            photoURL: '',
            isUmakAccount: false,
            studentNumber: savedVault.studentNumber || derived.studentNumber,
            studentName: explicitName || savedVault.studentName || derived.displayName,
            college: savedVault.college || derived.college,
            program: savedVault.program || derived.program,
            yearLevel: savedVault.yearLevel || derived.yearLevel,
            customIdFrontImage: savedVault.customIdFrontImage,
            customPortraitPhoto: savedVault.customPortraitPhoto,
            customCollegeAcronym: savedVault.customCollegeAcronym,
            emergencyContactName: savedVault.emergencyContactName,
            emergencyContactAddress: savedVault.emergencyContactAddress,
            emergencyContactPhone: savedVault.emergencyContactPhone,
            customQrPayload: savedVault.customQrPayload,
            customQrSourceLabel: savedVault.customQrSourceLabel,
            customIdUpdatedAt: savedVault.customIdUpdatedAt,
            usePhotoIdAsFront: savedVault.usePhotoIdAsFront,
            idDisplayMode: savedVault.idDisplayMode,
          });
          return;
        }

        set({
          hasCompletedOnboarding: true,
          authMode: 'guest',
          firebaseUid: null,
          email: null,
          photoURL: '',
          isUmakAccount: false,
          studentNumber: derived.studentNumber,
          studentName: derived.displayName,
          college: derived.college,
          program: derived.program,
          yearLevel: derived.yearLevel,
          ...EMPTY_VAULT_FIELDS,
        });
      },

      hydrateFromCloud: (payload) =>
        set((state) => {
          const isSameUser = state.firebaseUid === payload.uid;
          const localVault = loadAccountDigitalIdVault({
            firebaseUid: payload.uid,
            email: payload.email,
            studentNumber: payload.studentNumber,
          });

          const cloudId = payload.cloudDigitalId ?? null;
          const localHasId = hasConfiguredDigitalId(localVault);
          const localMs = parseIsoMs(localVault?.customIdUpdatedAt);
          const cloudMs = cloudId?.updatedAtMs ?? 0;
          // Prefer whichever configured Digital ID record is newer; fall back to whichever exists
          const preferCloudOverLocal = Boolean(cloudId && (!localHasId || cloudMs > localMs));

          const activePortrait =
            localVault?.customPortraitPhoto ??
            (isSameUser ? state.customPortraitPhoto : null);
          const activeFrontImage =
            localVault?.customIdFrontImage ??
            (isSameUser ? state.customIdFrontImage : null);

          const mergedAcronym = preferCloudOverLocal
            ? cloudId?.customCollegeAcronym ?? localVault?.customCollegeAcronym ?? null
            : localVault?.customCollegeAcronym ??
              cloudId?.customCollegeAcronym ??
              (isSameUser ? state.customCollegeAcronym : null);

          const mergedEmergencyName = preferCloudOverLocal
            ? cloudId?.emergencyContactName || localVault?.emergencyContactName || ''
            : localVault?.emergencyContactName ||
              cloudId?.emergencyContactName ||
              (isSameUser ? state.emergencyContactName : '');

          const mergedEmergencyAddress = preferCloudOverLocal
            ? cloudId?.emergencyContactAddress || localVault?.emergencyContactAddress || ''
            : localVault?.emergencyContactAddress ||
              cloudId?.emergencyContactAddress ||
              (isSameUser ? state.emergencyContactAddress : '');

          const mergedEmergencyPhone = preferCloudOverLocal
            ? cloudId?.emergencyContactPhone || localVault?.emergencyContactPhone || ''
            : localVault?.emergencyContactPhone ||
              cloudId?.emergencyContactPhone ||
              (isSameUser ? state.emergencyContactPhone : '');

          const mergedQrPayload = preferCloudOverLocal
            ? cloudId?.customQrPayload ?? localVault?.customQrPayload ?? null
            : localVault?.customQrPayload ??
              cloudId?.customQrPayload ??
              (isSameUser ? state.customQrPayload : null);

          const mergedQrSourceLabel = preferCloudOverLocal
            ? cloudId?.customQrSourceLabel ?? localVault?.customQrSourceLabel ?? null
            : localVault?.customQrSourceLabel ??
              cloudId?.customQrSourceLabel ??
              (isSameUser ? state.customQrSourceLabel : null);

          const mergedDisplayMode: IdDisplayMode = preferCloudOverLocal
            ? cloudId?.idDisplayMode ?? localVault?.idDisplayMode ?? 'preset'
            : localVault?.idDisplayMode ??
              cloudId?.idDisplayMode ??
              (isSameUser ? state.idDisplayMode : 'preset');

          const mergedUpdatedAt = preferCloudOverLocal
            ? cloudId?.updatedAtMs
              ? new Date(cloudId.updatedAtMs).toISOString()
              : localVault?.customIdUpdatedAt ?? null
            : localVault?.customIdUpdatedAt ??
              (cloudId?.updatedAtMs ? new Date(cloudId.updatedAtMs).toISOString() : null) ??
              (isSameUser ? state.customIdUpdatedAt : null);

          // Prevent immediate-fallback login flash or stale cloud defaults from overwriting a saved Digital ID
          const useLocalIdentity = Boolean(
            localHasId && (payload.isImmediateFallback || !preferCloudOverLocal)
          );
          const mergedStudentNumber = preferCloudOverLocal
            ? cloudId?.studentNumber || payload.studentNumber
            : useLocalIdentity && localVault?.studentNumber
            ? localVault.studentNumber
            : payload.studentNumber;
          const mergedStudentName = preferCloudOverLocal
            ? cloudId?.studentName || payload.displayName
            : useLocalIdentity && localVault?.studentName
            ? localVault.studentName
            : payload.displayName;
          const mergedCollege = preferCloudOverLocal
            ? cloudId?.college || payload.college
            : useLocalIdentity && localVault?.college
            ? localVault.college
            : payload.college;
          const mergedProgram = preferCloudOverLocal
            ? cloudId?.program || payload.program
            : useLocalIdentity && localVault?.program
            ? localVault.program
            : payload.program;
          const mergedYearLevel = preferCloudOverLocal
            ? cloudId?.yearLevel || payload.yearLevel
            : useLocalIdentity && localVault?.yearLevel
            ? localVault.yearLevel
            : payload.yearLevel;

          const nextVault: StoredDigitalIdVault = {
            studentName: mergedStudentName,
            studentNumber: mergedStudentNumber,
            college: mergedCollege,
            program: mergedProgram,
            yearLevel: mergedYearLevel,
            customCollegeAcronym: mergedAcronym,
            emergencyContactName: mergedEmergencyName,
            emergencyContactAddress: mergedEmergencyAddress,
            emergencyContactPhone: mergedEmergencyPhone,
            customQrPayload: mergedQrPayload,
            customQrSourceLabel: mergedQrSourceLabel,
            usePhotoIdAsFront: mergedDisplayMode !== 'pass',
            idDisplayMode: mergedDisplayMode,
            customIdUpdatedAt: mergedUpdatedAt,
            customIdFrontImage: activeFrontImage,
            customPortraitPhoto: activePortrait,
          };

          if (hasConfiguredDigitalId(nextVault)) {
            saveAccountDigitalIdVault(
              {
                firebaseUid: payload.uid,
                email: payload.email,
                studentNumber: mergedStudentNumber,
              },
              nextVault
            );
          }

          return {
            hasCompletedOnboarding: true,
            authMode: 'firebase',
            firebaseUid: payload.uid,
            email: payload.email,
            photoURL: payload.photoURL,
            isUmakAccount: payload.isUmakAccount,
            studentNumber: mergedStudentNumber,
            studentName: mergedStudentName,
            college: mergedCollege,
            program: mergedProgram,
            yearLevel: mergedYearLevel,
            customIdFrontImage: activeFrontImage,
            customPortraitPhoto: activePortrait,
            customCollegeAcronym: mergedAcronym,
            emergencyContactName: mergedEmergencyName,
            emergencyContactAddress: mergedEmergencyAddress,
            emergencyContactPhone: mergedEmergencyPhone,
            customQrPayload: mergedQrPayload,
            customQrSourceLabel: mergedQrSourceLabel,
            customIdUpdatedAt: mergedUpdatedAt,
            usePhotoIdAsFront: mergedDisplayMode !== 'pass',
            idDisplayMode: mergedDisplayMode,
            theme: payload.theme,
            language: payload.language,
            favorites: payload.favorites,
            recents: payload.recents,
            notificationPrefs: {
              enrollmentAlerts: payload.enrollmentAlerts,
              scanToPayReminders: payload.scanToPayReminders,
              campusAdvisories: payload.campusAdvisories,
            },
          };
        }),

      updateStudentProfileLocal: (details) =>
        set((state) => {
          const nextNum = details.studentNumber.trim().toUpperCase();
          const nextName = details.studentName.trim() || 'Makati Heron';
          const nextCollege = details.college.trim() || 'College of Computer Science';
          const nextProgram = details.program.trim() || 'BS Computer Science';
          const nextYear = details.yearLevel.trim() || '1st Year';

          const nextSnapshot = buildVaultSnapshotFromState({
            ...state,
            studentNumber: nextNum,
            studentName: nextName,
            college: nextCollege,
            program: nextProgram,
            yearLevel: nextYear,
          });

          if (hasConfiguredDigitalId(nextSnapshot)) {
            saveAccountDigitalIdVault(
              {
                firebaseUid: state.firebaseUid,
                email: state.email,
                studentNumber: nextNum,
              },
              nextSnapshot
            );
          }

          return {
            studentNumber: nextNum,
            studentName: nextName,
            college: nextCollege,
            program: nextProgram,
            yearLevel: nextYear,
          };
        }),

      saveVirtualIdVault: (payload) =>
        set((state) => {
          const nextStudentNumber = (
            payload.profileOverride?.studentNumber ||
            state.studentNumber ||
            ''
          )
            .trim()
            .toUpperCase();
          const nextStudentName =
            payload.profileOverride?.studentName?.trim() || state.studentName;
          const nextCollege = payload.profileOverride?.college?.trim() || state.college;
          const nextProgram = payload.profileOverride?.program?.trim() || state.program;
          const nextYearLevel = payload.profileOverride?.yearLevel?.trim() || state.yearLevel;

          const nextPortrait =
            payload.customPortraitPhoto !== undefined
              ? payload.customPortraitPhoto
              : state.customPortraitPhoto;
          const nextAcronym =
            payload.customCollegeAcronym !== undefined
              ? payload.customCollegeAcronym
              : state.customCollegeAcronym;
          const nextEmergencyName =
            payload.emergencyContactName !== undefined
              ? payload.emergencyContactName
              : state.emergencyContactName;
          const nextEmergencyAddress =
            payload.emergencyContactAddress !== undefined
              ? payload.emergencyContactAddress
              : state.emergencyContactAddress;
          const nextEmergencyPhone =
            payload.emergencyContactPhone !== undefined
              ? payload.emergencyContactPhone
              : state.emergencyContactPhone;
          const nextMode = payload.idDisplayMode ?? state.idDisplayMode ?? 'preset';
          const nowIso = new Date().toISOString();

          const vaultRecord: StoredDigitalIdVault = {
            studentName: nextStudentName,
            studentNumber: nextStudentNumber,
            college: nextCollege,
            program: nextProgram,
            yearLevel: nextYearLevel,
            customCollegeAcronym: nextAcronym,
            emergencyContactName: nextEmergencyName,
            emergencyContactAddress: nextEmergencyAddress,
            emergencyContactPhone: nextEmergencyPhone,
            customQrPayload: payload.customQrPayload,
            customQrSourceLabel: payload.customQrSourceLabel,
            usePhotoIdAsFront: payload.usePhotoIdAsFront,
            idDisplayMode: nextMode,
            customIdUpdatedAt: nowIso,
            customIdFrontImage: payload.customIdFrontImage,
            customPortraitPhoto: nextPortrait,
          };

          // Save strictly under this user's account keys (UID, email, and student number)
          saveAccountDigitalIdVault(
            {
              firebaseUid: state.firebaseUid,
              email: state.email,
              studentNumber: nextStudentNumber || state.studentNumber,
            },
            vaultRecord
          );
          clearLegacyPhotoVaultKeys();

          return {
            studentNumber: nextStudentNumber || state.studentNumber,
            studentName: nextStudentName,
            college: nextCollege,
            program: nextProgram,
            yearLevel: nextYearLevel,
            customIdFrontImage: payload.customIdFrontImage,
            customPortraitPhoto: nextPortrait,
            customCollegeAcronym: nextAcronym,
            emergencyContactName: nextEmergencyName,
            emergencyContactAddress: nextEmergencyAddress,
            emergencyContactPhone: nextEmergencyPhone,
            customQrPayload: payload.customQrPayload,
            customQrSourceLabel: payload.customQrSourceLabel,
            usePhotoIdAsFront: payload.usePhotoIdAsFront,
            idDisplayMode: nextMode,
            customIdUpdatedAt: nowIso,
          };
        }),

      setUsePhotoIdAsFront: (enabled) =>
        set((state) => {
          const nextMode: IdDisplayMode = enabled ? 'preset' : 'pass';
          const snapshot = buildVaultSnapshotFromState({
            ...state,
            usePhotoIdAsFront: enabled,
            idDisplayMode: nextMode,
          });
          if (hasConfiguredDigitalId(snapshot)) {
            saveAccountDigitalIdVault(
              {
                firebaseUid: state.firebaseUid,
                email: state.email,
                studentNumber: state.studentNumber,
              },
              snapshot
            );
          }
          return {
            usePhotoIdAsFront: enabled,
            idDisplayMode: nextMode,
          };
        }),

      setIdDisplayMode: (mode) =>
        set((state) => {
          const snapshot = buildVaultSnapshotFromState({
            ...state,
            idDisplayMode: mode,
            usePhotoIdAsFront: mode !== 'pass',
          });
          if (hasConfiguredDigitalId(snapshot)) {
            saveAccountDigitalIdVault(
              {
                firebaseUid: state.firebaseUid,
                email: state.email,
                studentNumber: state.studentNumber,
              },
              snapshot
            );
          }
          return {
            idDisplayMode: mode,
            usePhotoIdAsFront: mode !== 'pass',
          };
        }),

      clearVirtualIdVault: () =>
        set((state) => {
          // Explicit user "Reset ID" deletes their saved per-account vault
          deleteAccountDigitalIdVault({
            firebaseUid: state.firebaseUid,
            email: state.email,
            studentNumber: state.studentNumber,
          });
          clearLegacyPhotoVaultKeys();
          return {
            ...EMPTY_VAULT_FIELDS,
          };
        }),

      markUpdateSeen: (updateId) => set({ lastSeenUpdateId: updateId }),

      signOut: () =>
        set((state) => {
          // Preserve this account's configured Digital ID vault on-device BEFORE clearing active session
          const snapshot = buildVaultSnapshotFromState(state);
          if (hasConfiguredDigitalId(snapshot)) {
            saveAccountDigitalIdVault(
              {
                firebaseUid: state.firebaseUid,
                email: state.email,
                studentNumber: state.studentNumber,
              },
              snapshot
            );
          }
          // Remove any legacy unscoped global photo keys so another user cannot inherit them
          clearLegacyPhotoVaultKeys();

          return {
            authMode: null,
            firebaseUid: null,
            email: null,
            photoURL: '',
            isUmakAccount: false,
            studentNumber: null,
            ...EMPTY_VAULT_FIELDS,
          };
        }),

      setTheme: (theme) => set({ theme }),

      setLanguage: (language) => set({ language }),

      toggleFavorite: (linkId) =>
        set((state) => {
          const exists = state.favorites.includes(linkId);
          return {
            favorites: exists
              ? state.favorites.filter((id) => id !== linkId)
              : [linkId, ...state.favorites].slice(0, 40),
          };
        }),

      recordRecent: (linkId) =>
        set((state) => {
          const filtered = state.recents.filter((id) => id !== linkId);
          return {
            recents: [linkId, ...filtered].slice(0, 12),
          };
        }),

      clearRecents: () => set({ recents: [] }),

      toggleNotificationPref: (key) =>
        set((state) => ({
          notificationPrefs: {
            ...state.notificationPrefs,
            [key]: !state.notificationPrefs[key],
          },
        })),

      markAllNotificationsRead: () =>
        set((state) => ({
          notifications: state.notifications.map((n) => ({ ...n, unread: false })),
        })),

      markNotificationRead: (id) =>
        set((state) => ({
          notifications: state.notifications.map((n) =>
            n.id === id ? { ...n, unread: false } : n
          ),
        })),

      syncLiveNotifications: (items) =>
        set((state) => {
          const liveItems = items
            .filter(
              (item) =>
                item.id.startsWith('live-') ||
                item.id.startsWith('umak-wp-') ||
                item.id.startsWith('umak-rss-')
            )
            .slice(0, 3);
          if (liveItems.length === 0) return state;

          const existingById = new Map(state.notifications.map((n) => [n.id, n]));
          const liveNotifs: AppNotification[] = liveItems.map((item) => {
            const notifId = `umak-live-${item.id}`;
            const prev = existingById.get(notifId);
            return {
              id: notifId,
              title: item.title,
              body: item.summary.slice(0, 140),
              timeAgo: `${item.category} · ${item.date}`,
              unread: prev ? prev.unread : true,
              externalUrl: item.url,
            };
          });

          const staticNotifs = state.notifications.filter(
            (n) => !n.id.startsWith('umak-live-')
          );
          return {
            notifications: [...liveNotifs, ...staticNotifs].slice(0, 8),
          };
        }),
    }),
    {
      name: 'umak-one-storage-v2',
      storage: createJSONStorage(() => safeLocalStorage),
      // Exclude heavy base64 School ID photos from frequent Zustand JSON serialization
      partialize: (state) => {
        const {
          customIdFrontImage: _photo,
          customPortraitPhoto: _portrait,
          ...rest
        } = state;
        return rest;
      },
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        const hasSession = Boolean(state.firebaseUid || state.studentNumber);
        if (!hasSession) return;

        // 1. Restore from per-account vault (primary)
        const saved = loadAccountDigitalIdVault({
          firebaseUid: state.firebaseUid,
          email: state.email,
          studentNumber: state.studentNumber,
        });
        if (saved) {
          if (!state.customIdFrontImage && saved.customIdFrontImage) {
            state.customIdFrontImage = saved.customIdFrontImage;
          }
          if (!state.customPortraitPhoto && saved.customPortraitPhoto) {
            state.customPortraitPhoto = saved.customPortraitPhoto;
          }
          return;
        }

        // 2. Seamless one-time migration for existing users who saved photos in legacy v1 keys
        const legacyPhoto = readLegacyLocalPhotoVault();
        const legacyPortrait = readLegacyLocalPortraitVault();
        if (legacyPhoto) state.customIdFrontImage = legacyPhoto;
        if (legacyPortrait) state.customPortraitPhoto = legacyPortrait;

        const snapshot = buildVaultSnapshotFromState(state);
        if (hasConfiguredDigitalId(snapshot)) {
          saveAccountDigitalIdVault(
            {
              firebaseUid: state.firebaseUid,
              email: state.email,
              studentNumber: state.studentNumber,
            },
            snapshot
          );
          clearLegacyPhotoVaultKeys();
        }
      },
    }
  )
);

