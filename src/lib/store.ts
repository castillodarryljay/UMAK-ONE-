import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import type { Language } from '../data/i18n';
import { INITIAL_NOTIFICATIONS, type AppNotification } from '../data/news';
import { deriveStudentIdentity } from './umakLogic';

export type ThemeMode = 'system' | 'light' | 'dark';
export type TabKey = 'home' | 'services' | 'campus' | 'news' | 'profile' | 'admin';
export type AuthMode = 'firebase' | 'guest' | null;

export interface NotificationPrefs {
  enrollmentAlerts: boolean;
  scanToPayReminders: boolean;
  campusAdvisories: boolean;
}

export interface VirtualIdVaultPayload {
  customIdFrontImage: string | null;
  customQrPayload: string | null;
  customQrSourceLabel: string | null;
  usePhotoIdAsFront: boolean;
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
  customQrPayload: string | null;
  customQrSourceLabel: string | null;
  customIdUpdatedAt: string | null;
  usePhotoIdAsFront: boolean;

  // Preferences
  theme: ThemeMode;
  language: Language;
  notificationPrefs: NotificationPrefs;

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
  clearVirtualIdVault: () => void;
  signOut: () => void;
  setTheme: (theme: ThemeMode) => void;
  setLanguage: (language: Language) => void;
  toggleFavorite: (linkId: string) => void;
  recordRecent: (linkId: string) => void;
  clearRecents: () => void;
  toggleNotificationPref: (key: keyof NotificationPrefs) => void;
  markAllNotificationsRead: () => void;
  markNotificationRead: (id: string) => void;
}

const DEFAULT_FAVORITES = ['olea', 'scantopay', 'tbl-hub', 'olrog'];
const PHOTO_VAULT_KEY = 'umak-one-id-photo-v1';

function readLocalPhotoVault(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const dedicated = window.localStorage.getItem(PHOTO_VAULT_KEY);
    if (dedicated) return dedicated;
    // One-time migration fallback from legacy combined storage key
    const legacyRaw = window.localStorage.getItem('umak-one-storage-v2');
    if (legacyRaw) {
      const parsed = JSON.parse(legacyRaw) as { state?: { customIdFrontImage?: string | null } };
      const legacyImg = parsed?.state?.customIdFrontImage ?? null;
      if (legacyImg) {
        try {
          window.localStorage.setItem(PHOTO_VAULT_KEY, legacyImg);
        } catch {
          // ignore quota error
        }
        return legacyImg;
      }
    }
  } catch {
    // ignore restricted storage
  }
  return null;
}

function writeLocalPhotoVault(imageDataUrl: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (imageDataUrl) {
      window.localStorage.setItem(PHOTO_VAULT_KEY, imageDataUrl);
    } else {
      window.localStorage.removeItem(PHOTO_VAULT_KEY);
    }
  } catch (err) {
    console.warn('Local ID photo write skipped (quota or restricted mode):', err);
  }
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
      customQrPayload: null,
      customQrSourceLabel: null,
      customIdUpdatedAt: null,
      usePhotoIdAsFront: true,
      theme: 'system',
      language: 'en',
      notificationPrefs: {
        enrollmentAlerts: true,
        scanToPayReminders: true,
        campusAdvisories: true,
      },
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
        set({
          customIdFrontImage: payload.customIdFrontImage,
          customQrPayload: payload.customQrPayload,
          customQrSourceLabel: payload.customQrSourceLabel,
          usePhotoIdAsFront: payload.usePhotoIdAsFront,
          customIdUpdatedAt: new Date().toISOString(),
        });
      },

      setUsePhotoIdAsFront: (enabled) => set({ usePhotoIdAsFront: enabled }),

      clearVirtualIdVault: () => {
        writeLocalPhotoVault(null);
        set({
          customIdFrontImage: null,
          customQrPayload: null,
          customQrSourceLabel: null,
          customIdUpdatedAt: null,
          usePhotoIdAsFront: true,
        });
      },

      signOut: () => {
        writeLocalPhotoVault(null);
        set({
          authMode: null,
          firebaseUid: null,
          email: null,
          photoURL: '',
          isUmakAccount: false,
          studentNumber: null,
          customIdFrontImage: null,
          customQrPayload: null,
          customQrSourceLabel: null,
          customIdUpdatedAt: null,
          usePhotoIdAsFront: true,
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
    }),
    {
      name: 'umak-one-storage-v2',
      storage: createJSONStorage(() => safeLocalStorage),
      // Exclude heavy base64 School ID photo from frequent state serialization
      partialize: (state) => {
        const { customIdFrontImage: _photo, ...rest } = state;
        return rest;
      },
      onRehydrateStorage: () => (state) => {
        if (state && !state.customIdFrontImage) {
          const photo = readLocalPhotoVault();
          if (photo) {
            state.customIdFrontImage = photo;
          }
        }
      },
    }
  )
);
