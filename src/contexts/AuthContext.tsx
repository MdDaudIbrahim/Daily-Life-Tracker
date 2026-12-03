import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
} from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { AuthContext } from './auth-context';

interface FirebaseErrorLike {
  code?: string;
  message?: string;
}

function getFirebaseError(err: unknown): FirebaseErrorLike {
  if (err && typeof err === 'object') {
    const record = err as Record<string, unknown>;
    return {
      code: typeof record.code === 'string' ? record.code : undefined,
      message: typeof record.message === 'string' ? record.message : undefined,
    };
  }
  return {};
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('dlt-demo-mode') === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    getRedirectResult(auth).catch((err: unknown) => {
      const { message } = getFirebaseError(err);
      if (message) setAuthError(message);
    });

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        setIsDemoMode(false);
        try {
          sessionStorage.removeItem('dlt-demo-mode');
        } catch {
          // ignore storage access issues
        }
      }
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const enterDemoMode = useCallback(() => {
    setAuthError(null);
    setIsDemoMode(true);
    try {
      sessionStorage.setItem('dlt-demo-mode', 'true');
    } catch {
      // ignore
    }
  }, []);

  const exitDemoMode = useCallback(() => {
    setIsDemoMode(false);
    try {
      sessionStorage.removeItem('dlt-demo-mode');
    } catch {
      // ignore
    }
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const { code, message } = getFirebaseError(err);
      if (code === 'auth/popup-blocked') {
        setAuthError('Pop-up was blocked by your browser. Try redirect sign-in or allow pop-ups.');
      } else if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setAuthError(message || 'Google sign-in failed. Please try again.');
      }
      throw err;
    }
  }, []);

  const signInWithGoogleRedirect = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithRedirect(auth, googleProvider);
    } catch (err: unknown) {
      const { message } = getFirebaseError(err);
      setAuthError(message || 'Redirect sign-in failed.');
      throw err;
    }
  }, []);

  const logout = useCallback(async () => {
    setAuthError(null);
    if (isDemoMode) {
      exitDemoMode();
      return;
    }
    await signOut(auth);
  }, [exitDemoMode, isDemoMode]);

  const value = useMemo(
    () => ({
      user,
      loading,
      isDemoMode,
      authError,
      clearAuthError,
      enterDemoMode,
      exitDemoMode,
      signInWithGoogle,
      signInWithGoogleRedirect,
      logout,
    }),
    [
      user,
      loading,
      isDemoMode,
      authError,
      clearAuthError,
      enterDemoMode,
      exitDemoMode,
      signInWithGoogle,
      signInWithGoogleRedirect,
      logout,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
