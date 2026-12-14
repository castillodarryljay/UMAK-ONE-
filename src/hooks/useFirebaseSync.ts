import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { isAdminSession, mapFirebaseAuthError } from '../lib/authHelpers';
import {
  auth,
  buildImmediateProfileFromUser,
  deleteCloudDigitalIdVault,
  fetchCloudDigitalIdVault,
  flushPendingOfflineFeedback,
  saveCloudDigitalIdVault,
  signInWithUmakGoogle,
  signOutFirebase,
  syncUserProfileSafely,
  updateCloudFavoritesAndRecents,
  updateCloudPreferences,
  updateCloudStudentIdentity,
  type LocalProfileFallback,
} from '../lib/firebase';
import { hasConfiguredDigitalId } from '../lib/idVaultStorage';
import { useUmakStore } from '../lib/store';

function getLocalFallbackSnapshot(): LocalProfileFallback {
  const state = useUmakStore.getState();
  return {
    studentNumber: state.studentNumber,
    studentName: state.studentName,
    college: state.college,
    program: state.program,
    yearLevel: state.yearLevel,
    theme: state.theme,
    language: state.language,
    favorites: state.favorites,
    recents: state.recents,
    enrollmentAlerts: state.notificationPrefs.enrollmentAlerts,
    scanToPayReminders: state.notificationPrefs.scanToPayReminders,
    campusAdvisories: state.notificationPrefs.campusAdvisories,
  };
}

export function useFirebaseSync(
  onToast?: (text: string, tone?: 'default' | 'success' | 'info') => void
) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const isSigningInRef = useRef(false);
  const syncingUidRef = useRef<string | null>(null);
  const mountedRef = useRef(true);

  const hydrateFromCloud = useUmakStore((s) => s.hydrateFromCloud);
  const storeSignOut = useUmakStore((s) => s.signOut);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const hydrateAndSyncUser = useCallback(
    async (user: User, showWelcomeToast = false) => {
      const localSnapshot = getLocalFallbackSnapshot();
      const immediateProfile = buildImmediateProfileFromUser(user, localSnapshot);

      // Hydrate UI immediately (and restore any saved per-account Digital ID on this device right away)
      const currentState = useUmakStore.getState();
      if (
        showWelcomeToast ||
        currentState.firebaseUid !== user.uid ||
        !currentState.studentNumber
      ) {
        hydrateFromCloud({
          ...immediateProfile,
          isImmediateFallback: true,
        });
      }

      if (showWelcomeToast) {
        onToast?.(
          immediateProfile.isUmakAccount
            ? `Signed in with UMak account (${immediateProfile.email})`
            : `Signed in as ${immediateProfile.email}`,
          'success'
        );
      }

      // Deduplicate concurrent Firestore profile syncs between onAuthStateChanged and handleGoogleSignIn
      if (syncingUidRef.current === user.uid) {
        return;
      }
      syncingUidRef.current = user.uid;

      try {
        const [cloudProfile, cloudDigitalId] = await Promise.all([
          syncUserProfileSafely(user, localSnapshot),
          user.emailVerified ? fetchCloudDigitalIdVault(user.uid) : Promise.resolve(null),
        ]);

        // Only apply cloud profile if this user is still the active authenticated session
        if (mountedRef.current && auth.currentUser?.uid === user.uid) {
          hydrateFromCloud({
            ...cloudProfile,
            cloudDigitalId,
            isImmediateFallback: false,
          });

          // If this device holds a configured Digital ID not yet backed up to cloud, push metadata backup
          const postHydrate = useUmakStore.getState();
          const localUpdatedMs = postHydrate.customIdUpdatedAt
            ? Date.parse(postHydrate.customIdUpdatedAt) || 0
            : 0;
          if (
            user.emailVerified &&
            hasConfiguredDigitalId(postHydrate) &&
            (!cloudDigitalId || localUpdatedMs > cloudDigitalId.updatedAtMs + 2000)
          ) {
            void saveCloudDigitalIdVault(user.uid, {
              studentNumber: postHydrate.studentNumber || cloudProfile.studentNumber,
              studentName: postHydrate.studentName,
              college: postHydrate.college,
              program: postHydrate.program,
              yearLevel: postHydrate.yearLevel,
              customCollegeAcronym: postHydrate.customCollegeAcronym,
              emergencyContactName: postHydrate.emergencyContactName,
              emergencyContactAddress: postHydrate.emergencyContactAddress,
              emergencyContactPhone: postHydrate.emergencyContactPhone,
              customQrPayload: postHydrate.customQrPayload,
              customQrSourceLabel: postHydrate.customQrSourceLabel,
              idDisplayMode: postHydrate.idDisplayMode,
            }).catch(() => {});
          }

          if (user.emailVerified) {
            void flushPendingOfflineFeedback(user.uid, {
              senderName: postHydrate.studentName || cloudProfile.displayName,
              senderEmail: cloudProfile.email,
              studentNumber: postHydrate.studentNumber || cloudProfile.studentNumber,
            });
          }
        }
      } catch (err) {
        console.error('Background UMak profile sync deferred:', err);
      } finally {
        if (syncingUidRef.current === user.uid) {
          syncingUidRef.current = null;
        }
      }
    },
    [hydrateFromCloud, onToast]
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (!mountedRef.current) return;
      setFirebaseUser(user);
      setAuthReady(true);

      if (user) {
        void hydrateAndSyncUser(user, false);
      }
    });

    return () => unsubscribe();
  }, [hydrateAndSyncUser]);

  const handleGoogleSignIn = useCallback(
    async (preferUmakDomain = true): Promise<boolean> => {
      if (isSigningInRef.current) return false;
      isSigningInRef.current = true;
      setIsSigningIn(true);
      setAuthError(null);

      try {
        const user = await signInWithUmakGoogle(preferUmakDomain);
        if (mountedRef.current) {
          setFirebaseUser(user);
        }
        // Enter app immediately and kick off deduplicated background Firestore sync
        void hydrateAndSyncUser(user, true);
        return true;
      } catch (err) {
        const mapped = mapFirebaseAuthError(err);
        if (mountedRef.current && !mapped.isCancelled) {
          setAuthError(mapped.message);
        }
        onToast?.(mapped.message, mapped.tone);
        return false;
      } finally {
        isSigningInRef.current = false;
        if (mountedRef.current) {
          setIsSigningIn(false);
        }
      }
    },
    [hydrateAndSyncUser, onToast]
  );

  const handleSignOutAll = useCallback(async () => {
    syncingUidRef.current = null;
    setAuthError(null);
    try {
      if (auth.currentUser) {
        await signOutFirebase();
      }
    } catch (err) {
      console.error('Sign out error:', err);
    } finally {
      storeSignOut();
      onToast?.('Signed out of UMak One', 'info');
    }
  }, [onToast, storeSignOut]);

  const syncFavoritesAndRecents = useCallback(async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const { favorites, recents } = useUmakStore.getState();
    try {
      await updateCloudFavoritesAndRecents(uid, favorites, recents);
    } catch (err) {
      console.error('Could not sync favorites to cloud:', err);
    }
  }, []);

  const syncPreferences = useCallback(async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const { theme, language, notificationPrefs } = useUmakStore.getState();
    try {
      await updateCloudPreferences(uid, {
        theme,
        language,
        enrollmentAlerts: notificationPrefs.enrollmentAlerts,
        scanToPayReminders: notificationPrefs.scanToPayReminders,
        campusAdvisories: notificationPrefs.campusAdvisories,
      });
    } catch (err) {
      console.error('Could not sync preferences to cloud:', err);
    }
  }, []);

  const syncStudentIdentity = useCallback(async () => {
    const user = auth.currentUser;
    if (!user?.uid) return;
    const s = useUmakStore.getState();
    try {
      await updateCloudStudentIdentity(user.uid, {
        displayName: s.studentName,
        studentNumber: s.studentNumber || 'K12345678',
        college: s.college,
        program: s.program,
        yearLevel: s.yearLevel,
        email: s.email || user.email || 'student@umak.edu.ph',
        isUmakAccount: s.isUmakAccount,
        photoURL: s.photoURL,
        theme: s.theme,
        language: s.language,
        favorites: s.favorites,
        recents: s.recents,
        enrollmentAlerts: s.notificationPrefs.enrollmentAlerts,
        scanToPayReminders: s.notificationPrefs.scanToPayReminders,
        campusAdvisories: s.notificationPrefs.campusAdvisories,
      });

      if (user.emailVerified && hasConfiguredDigitalId(s)) {
        await saveCloudDigitalIdVault(user.uid, {
          studentNumber: s.studentNumber || 'K12345678',
          studentName: s.studentName,
          college: s.college,
          program: s.program,
          yearLevel: s.yearLevel,
          customCollegeAcronym: s.customCollegeAcronym,
          emergencyContactName: s.emergencyContactName,
          emergencyContactAddress: s.emergencyContactAddress,
          emergencyContactPhone: s.emergencyContactPhone,
          customQrPayload: s.customQrPayload,
          customQrSourceLabel: s.customQrSourceLabel,
          idDisplayMode: s.idDisplayMode,
        });
      }
    } catch (err) {
      console.error('Could not sync student identity to cloud:', err);
    }
  }, []);

  const clearCloudDigitalId = useCallback(async () => {
    const user = auth.currentUser;
    if (!user?.uid || !user.emailVerified) return;
    try {
      await deleteCloudDigitalIdVault(user.uid);
    } catch (err) {
      console.error('Could not clear cloud Digital ID backup:', err);
    }
  }, []);

  const isAdmin = isAdminSession(firebaseUser);

  return {
    authReady,
    firebaseUser,
    isAdmin,
    isSigningIn,
    authError,
    clearAuthError,
    handleGoogleSignIn,
    handleSignOutAll,
    syncFavoritesAndRecents,
    syncPreferences,
    syncStudentIdentity,
    clearCloudDigitalId,
  };
}

