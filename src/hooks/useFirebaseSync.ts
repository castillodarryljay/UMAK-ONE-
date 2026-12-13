import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  fetchOrCreateUserProfile,
  signInWithUmakGoogle,
  signOutFirebase,
  updateCloudFavoritesAndRecents,
  updateCloudPreferences,
  updateCloudStudentIdentity,
} from '../lib/firebase';
import { useUmakStore } from '../lib/store';

export function useFirebaseSync(
  onToast?: (text: string, tone?: 'default' | 'success' | 'info') => void
) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const hydrateFromCloud = useUmakStore((s) => s.hydrateFromCloud);
  const storeSignOut = useUmakStore((s) => s.signOut);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user && user.emailVerified) {
        try {
          const state = useUmakStore.getState();
          const profile = await fetchOrCreateUserProfile(user, {
            studentNumber: state.studentNumber,
            studentName: state.studentName,
            theme: state.theme,
            language: state.language,
            favorites: state.favorites,
            recents: state.recents,
            enrollmentAlerts: state.notificationPrefs.enrollmentAlerts,
            scanToPayReminders: state.notificationPrefs.scanToPayReminders,
            campusAdvisories: state.notificationPrefs.campusAdvisories,
          });
          hydrateFromCloud(profile);
        } catch (err) {
          console.error('Failed to sync UMak profile from Firestore:', err);
        }
      }
      setAuthReady(true);
    });

    return () => unsubscribe();
  }, [hydrateFromCloud]);

  const handleGoogleSignIn = useCallback(
    async (preferUmakDomain = true): Promise<boolean> => {
      setIsSigningIn(true);
      try {
        const user = await signInWithUmakGoogle(preferUmakDomain);
        const state = useUmakStore.getState();
        const profile = await fetchOrCreateUserProfile(user, {
          studentNumber: state.studentNumber,
          studentName: state.studentName,
          theme: state.theme,
          language: state.language,
          favorites: state.favorites,
          recents: state.recents,
          enrollmentAlerts: state.notificationPrefs.enrollmentAlerts,
          scanToPayReminders: state.notificationPrefs.scanToPayReminders,
          campusAdvisories: state.notificationPrefs.campusAdvisories,
        });
        hydrateFromCloud(profile);
        onToast?.(
          profile.isUmakAccount
            ? `Signed in with UMak account (${profile.email})`
            : `Signed in as ${profile.email}`,
          'success'
        );
        return true;
      } catch (err) {
        const code = (err as { code?: string })?.code ?? '';
        if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
          onToast?.('Google sign-in was cancelled.', 'info');
        } else if (code === 'auth/popup-blocked') {
          onToast?.('Please allow popups in your browser to sign in with Google.', 'info');
        } else {
          const message = err instanceof Error ? err.message : 'Unable to sign in with Google.';
          onToast?.(message, 'info');
        }
        return false;
      } finally {
        setIsSigningIn(false);
      }
    },
    [hydrateFromCloud, onToast]
  );

  const handleSignOutAll = useCallback(async () => {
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

  return {
    authReady,
    firebaseUser,
    isSigningIn,
    handleGoogleSignIn,
    handleSignOutAll,
    syncFavoritesAndRecents,
    syncPreferences,
    syncStudentIdentity,
  };
}
