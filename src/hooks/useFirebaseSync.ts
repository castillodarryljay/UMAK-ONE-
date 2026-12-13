import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { isAdminSession, mapFirebaseAuthError } from '../lib/authHelpers';
import {
  auth,
  buildImmediateProfileFromUser,
  flushPendingOfflineFeedback,
  signInWithUmakGoogle,
  signOutFirebase,
  syncUserProfileSafely,
  updateCloudFavoritesAndRecents,
  updateCloudPreferences,
  updateCloudStudentIdentity,
  type LocalProfileFallback,
} from '../lib/firebase';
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

      // Hydrate UI immediately so login transitions with zero delay even if Firestore is slow/offline
      const currentState = useUmakStore.getState();
      if (
        showWelcomeToast ||
        currentState.firebaseUid !== user.uid ||
        !currentState.studentNumber
      ) {
        hydrateFromCloud(immediateProfile);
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
        const cloudProfile = await syncUserProfileSafely(user, localSnapshot);
        // Only apply cloud profile if this user is still the active authenticated session
        if (mountedRef.current && auth.currentUser?.uid === user.uid) {
          hydrateFromCloud(cloudProfile);
          if (user.emailVerified) {
            void flushPendingOfflineFeedback(user.uid, {
              senderName: cloudProfile.displayName,
              senderEmail: cloudProfile.email,
              studentNumber: cloudProfile.studentNumber,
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
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const s = useUmakStore.getState();
    try {
      await updateCloudStudentIdentity(uid, {
        displayName: s.studentName,
        studentNumber: s.studentNumber || 'K12345678',
        college: s.college,
        program: s.program,
        yearLevel: s.yearLevel,
        email: s.email || auth.currentUser?.email || 'student@umak.edu.ph',
        isUmakAccount: s.isUmakAccount,
        photoURL: s.photoURL,
      });
    } catch (err) {
      console.error('Could not sync student identity to cloud:', err);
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
  };
}
