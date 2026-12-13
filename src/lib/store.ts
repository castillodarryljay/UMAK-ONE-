import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import type { Language } from '../data/i18n';
import { INITIAL_NOTIFICATIONS, type AppNotification, type NewsItem } from '../data/news';
import { deriveStudentIdentity } from './umakLogic';

export type ThemeMode = 'system' | 'light' | 'dark';
export type TabKey = 'home' | 'services' | 'campus' | 'news' | 'profile' | 'admin';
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

  // Local-only Private Virtual School ID Vault (NEVER synced to cloud)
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
  signIn: (studentNumber: string, studentName?: string) => void;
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
const PHOTO_VAULT_KEY = 'umak-one-id-photo-v1';
const PORTRAIT_VAULT_KEY = 'umak-one-id-portrait-v1';

function readLocalKey(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeLocalKey(key: string, value: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (value) {
      window.localStorage.setItem(key, value);
    } else {
      window.localStorage.removeItem(key);
    }
  } catch (err) {
    console.warn(`Local vault write skipped (${key}):`, err);
  }
}

function readLocalPhotoVault(): string | null {
  const dedicated = readLocalKey(PHOTO_VAULT_KEY);
  if (dedicated) return dedicated;
  try {
    const legacyRaw = window.localStorage.getItem('umak-one-storage-v2');
    if (legacyRaw) {
      const parsed = JSON.parse(legacyRaw) as { state?: { customIdFrontImage?: string | null } };
      const legacyImg = parsed?.state?.customIdFrontImage ?? null;
      if (legacyImg) {
        writeLocalKey(PHOTO_VAULT_KEY, legacyImg);
        return legacyImg;
      }
    }
  } catch {
    // ignore restricted storage
  }
  return null;
}

function writeLocalPhotoVault(imageDataUrl: string | null): void {
  writeLocalKey(PHOTO_VAULT_KEY, imageDataUrl);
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
      customIdFrontImage: readLocalPhotoVault(),
      customPortraitPhoto: readLocalKey(PORTRAIT_VAULT_KEY),
      customCollegeAcronym: null,
      emergencyContactName: '',
      emergencyContactAddress: '',
      emergencyContactPhone: '',
      customQrPayload: null,
      customQrSourceLabel: null,
      customIdUpdatedAt: null,
      usePhotoIdAsFront: true,
      idDisplayMode: 'preset',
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

      signIn: (studentNumber, studentName) => {
        const normalized = studentNumber.trim().toUpperCase();
        const derived = deriveStudentIdentity(normalized, studentName);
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
        });
      },

      hydrateFromCloud: (payload) =>
        set({
          hasCompletedOnboarding: true,
          authMode: 'firebase',
          firebaseUid: payload.uid,
          email: payload.email,
          photoURL: payload.photoURL,
          isUmakAccount: payload.isUmakAccount,
          studentNumber: payload.studentNumber,
          studentName: payload.displayName,
          college: payload.college,
          program: payload.program,
          yearLevel: payload.yearLevel,
          theme: payload.theme,
          language: payload.language,
          favorites: payload.favorites,
          recents: payload.recents,
          notificationPrefs: {
            enrollmentAlerts: payload.enrollmentAlerts,
            scanToPayReminders: payload.scanToPayReminders,
            campusAdvisories: payload.campusAdvisories,
          },
        }),

      updateStudentProfileLocal: (details) =>
        set({
          studentNumber: details.studentNumber.trim().toUpperCase(),
          studentName: details.studentName.trim() || 'Makati Heron',
          college: details.college.trim() || 'College of Computer Science',
          program: details.program.trim() || 'BS Computer Science',
          yearLevel: details.yearLevel.trim() || '1st Year',
        }),

      saveVirtualIdVault: (payload) => {
        writeLocalPhotoVault(payload.customIdFrontImage);
        if (payload.customPortraitPhoto !== undefined) {
          writeLocalKey(PORTRAIT_VAULT_KEY, payload.customPortraitPhoto);
        }
        set((state) => ({
          customIdFrontImage: payload.customIdFrontImage,
          customPortraitPhoto:
            payload.customPortraitPhoto !== undefined
              ? payload.customPortraitPhoto
              : state.customPortraitPhoto,
          customCollegeAcronym:
            payload.customCollegeAcronym !== undefined
              ? payload.customCollegeAcronym
              : state.customCollegeAcronym,
          emergencyContactName:
            payload.emergencyContactName !== undefined
              ? payload.emergencyContactName
              : state.emergencyContactName,
          emergencyContactAddress:
            payload.emergencyContactAddress !== undefined
              ? payload.emergencyContactAddress
              : state.emergencyContactAddress,
          emergencyContactPhone:
            payload.emergencyContactPhone !== undefined
              ? payload.emergencyContactPhone
              : state.emergencyContactPhone,
          customQrPayload: payload.customQrPayload,
          customQrSourceLabel: payload.customQrSourceLabel,
          usePhotoIdAsFront: payload.usePhotoIdAsFront,
          idDisplayMode: payload.idDisplayMode ?? state.idDisplayMode ?? 'preset',
          customIdUpdatedAt: new Date().toISOString(),
        }));
      },

      setUsePhotoIdAsFront: (enabled) =>
        set({
          usePhotoIdAsFront: enabled,
          idDisplayMode: enabled ? 'preset' : 'pass',
        }),

      setIdDisplayMode: (mode) =>
        set({
          idDisplayMode: mode,
          usePhotoIdAsFront: mode !== 'pass',
        }),

      clearVirtualIdVault: () => {
        writeLocalPhotoVault(null);
        writeLocalKey(PORTRAIT_VAULT_KEY, null);
        set({
          customIdFrontImage: null,
          customPortraitPhoto: null,
          customCollegeAcronym: null,
          emergencyContactName: '',
          emergencyContactAddress: '',
          emergencyContactPhone: '',
          customQrPayload: null,
          customQrSourceLabel: null,
          customIdUpdatedAt: null,
          usePhotoIdAsFront: true,
          idDisplayMode: 'preset',
        });
      },

      markUpdateSeen: (updateId) => set({ lastSeenUpdateId: updateId }),

      signOut: () => {
        writeLocalPhotoVault(null);
        writeLocalKey(PORTRAIT_VAULT_KEY, null);
        set({
          authMode: null,
          firebaseUid: null,
          email: null,
          photoURL: '',
          isUmakAccount: false,
          studentNumber: null,
          customIdFrontImage: null,
          customPortraitPhoto: null,
          customCollegeAcronym: null,
          emergencyContactName: '',
          emergencyContactAddress: '',
          emergencyContactPhone: '',
          customQrPayload: null,
          customQrSourceLabel: null,
          customIdUpdatedAt: null,
          usePhotoIdAsFront: true,
          idDisplayMode: 'preset',
        });
      },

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
      // Exclude heavy base64 School ID photos from frequent state serialization
      partialize: (state) => {
        const {
          customIdFrontImage: _photo,
          customPortraitPhoto: _portrait,
          ...rest
        } = state;
        return rest;
      },
      onRehydrateStorage: () => (state) => {
        if (state) {
          if (!state.customIdFrontImage) {
            const photo = readLocalPhotoVault();
            if (photo) state.customIdFrontImage = photo;
          }
          if (!state.customPortraitPhoto) {
            const portrait = readLocalKey(PORTRAIT_VAULT_KEY);
            if (portrait) state.customPortraitPhoto = portrait;
          }
        }
      },
    }
  )
);
