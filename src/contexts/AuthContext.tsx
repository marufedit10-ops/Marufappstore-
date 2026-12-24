import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  sendEmailVerification,
  signOut as firebaseSignOut,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import {
  firebaseAuth,
  firebaseDb,
  firebaseProjectId,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from '../config/firebase';
import type { UserProfile } from '../types/user';

const ADMIN_EMAIL = 'marufonrage8@gmail.com';

interface AuthContextValue {
  user: UserProfile | null;
  authReady: boolean;
  loading: boolean;
  projectId: string;
  signIn: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signUp: (name: string, email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signInWithGoogle: () => Promise<{ ok: boolean; error?: string }>;
  signOut: () => Promise<void>;
  resendVerificationEmail: () => Promise<{ ok: boolean; error?: string }>;
  refreshProfile: (updated: UserProfile) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    void testFirestoreConnection();

    const unsubscribe = onAuthStateChanged(firebaseAuth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setAuthReady(true);
        return;
      }

      const path = `users/${fbUser.uid}`;
      try {
        const ref = doc(firebaseDb, 'users', fbUser.uid);
        const snap = await getDoc(ref);
        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          // Ensure verified bootstrapped admin retains admin role in UI state.
          if (fbUser.emailVerified && fbUser.email?.toLowerCase() === ADMIN_EMAIL && data.role !== 'admin') {
            const promoted: UserProfile = {
              ...data,
              role: 'admin',
              developerStatus: 'approved',
              emailVerified: true,
              updatedAt: new Date().toISOString(),
            };
            await setDoc(ref, promoted);
            setUser(promoted);
          } else {
            setUser(data);
          }
        } else {
          const now = new Date().toISOString();
          const isBootAdmin =
            fbUser.emailVerified && fbUser.email?.toLowerCase() === ADMIN_EMAIL;
          const profile: UserProfile = {
            uid: fbUser.uid,
            displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Member',
            email: fbUser.email || '',
            role: isBootAdmin ? 'admin' : 'user',
            developerStatus: isBootAdmin ? 'approved' : 'none',
            emailVerified: fbUser.emailVerified,
            createdAt: now,
            updatedAt: now,
          };
          await setDoc(ref, profile);
          setUser(profile);
        }
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.GET, path);
        } catch {
          // Keep user null safely if profile cannot be read yet.
          setUser(null);
        }
      } finally {
        setAuthReady(true);
      }
    });

    return unsubscribe;
  }, []);

  const signInWithGoogle = useCallback(async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(firebaseAuth, provider);
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In was cancelled or failed.';
      if (msg.includes('unauthorized-domain')) {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        return {
          ok: false,
          error: `Domain "${host}" is not authorized for Google Sign-In yet. Add "${host}" in Firebase Console → marufappstore → Authentication → Settings → Authorized domains.`,
        };
      }
      return { ok: false, error: msg };
    }
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      return { ok: false, error: 'Enter both email and password.' };
    }
    try {
      await signInWithEmailAndPassword(firebaseAuth, cleanEmail, password);
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in.';
      if (msg.includes('operation-not-allowed')) {
        return {
          ok: false,
          error:
            'Email/Password sign-in is not enabled yet in Firebase Console. Use Google Sign-In above, or enable Email/Password under Authentication → Sign-in method.',
        };
      }
      return { ok: false, error: msg };
    }
  }, []);

  const signUp = useCallback(async (name: string, email: string, password: string) => {
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (cleanName.length < 2) {
      return { ok: false, error: 'Enter your full name (at least 2 characters).' };
    }
    if (!cleanEmail.includes('@')) {
      return { ok: false, error: 'Enter a valid email address.' };
    }
    if (password.length < 6) {
      return { ok: false, error: 'Password must be at least 6 characters.' };
    }

    try {
      const cred = await createUserWithEmailAndPassword(firebaseAuth, cleanEmail, password);
      await updateProfile(cred.user, { displayName: cleanName });
      await sendEmailVerification(cred.user).catch(() => {});
      const now = new Date().toISOString();
      const profile: UserProfile = {
        uid: cred.user.uid,
        displayName: cleanName,
        email: cleanEmail,
        role: 'user',
        developerStatus: 'none',
        emailVerified: false,
        createdAt: now,
        updatedAt: now,
      };
      await setDoc(doc(firebaseDb, 'users', cred.user.uid), profile);
      setUser(profile);
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to create account.';
      if (msg.includes('operation-not-allowed')) {
        return {
          ok: false,
          error:
            'Email/Password signup is not enabled yet in Firebase Console. Use Google Sign-In above, or enable Email/Password under Authentication → Sign-in method.',
        };
      }
      return { ok: false, error: msg };
    }
  }, []);

  const signOut = useCallback(async () => {
    await firebaseSignOut(firebaseAuth);
    setUser(null);
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    const current = firebaseAuth.currentUser;
    if (!current) return { ok: false, error: 'Sign in required.' };
    if (current.emailVerified) return { ok: true };
    try {
      await sendEmailVerification(current);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to send verification email right now.',
      };
    }
  }, []);

  const refreshProfile = useCallback((updated: UserProfile) => {
    setUser((prev) => (prev && prev.uid === updated.uid ? updated : prev));
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        loading: !authReady,
        projectId: firebaseProjectId,
        signIn,
        signUp,
        signInWithGoogle,
        signOut,
        resendVerificationEmail,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
