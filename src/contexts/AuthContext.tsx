import { createContext, useContext, useState, useEffect, useCallback, useRef, type ReactNode } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  reauthenticateWithPopup,
  reauthenticateWithCredential,
  EmailAuthProvider,
  multiFactor,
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
import {
  createActionRateLimiter,
  mapAuthErrorMessage,
  recordLocalSecurityEvent,
  validateStrongPassword,
} from '../utils/securityAudit';

const ADMIN_EMAIL = 'marufonrage8@gmail.com';
const ADMIN_AUTH_AUDIT_SESSION_KEY = 'maruf_admin_auth_audit_uid_v1';
const LOGIN_RATE_LIMITER = createActionRateLimiter(5, 60_000);
const RESET_RATE_LIMITER = createActionRateLimiter(3, 120_000);

interface AuthContextValue {
  user: UserProfile | null;
  authReady: boolean;
  loading: boolean;
  projectId: string;
  mfaEnrolled: boolean;
  authProviderIds: string[];
  lastSignInTime: string | null;
  signIn: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signUp: (name: string, email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signInWithGoogle: () => Promise<{ ok: boolean; error?: string }>;
  sendPasswordReset: (email: string) => Promise<{ ok: boolean; error?: string }>;
  reauthenticateCurrentUser: (password?: string) => Promise<{ ok: boolean; error?: string }>;
  signOut: () => Promise<void>;
  resendVerificationEmail: () => Promise<{ ok: boolean; error?: string }>;
  refreshEmailVerification: () => Promise<{ ok: boolean; verified: boolean; error?: string }>;
  refreshProfile: (updated: UserProfile) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function writeAdminAuthAudit(
  uid: string,
  displayName: string,
  action: string,
  summary: string,
  result: 'success' | 'warning' = 'success',
): Promise<void> {
  try {
    const id = `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    await setDoc(doc(firebaseDb, 'auditLogs', id), {
      id,
      actorId: uid,
      actorName: (displayName || 'Admin').slice(0, 80),
      action,
      targetType: 'user',
      targetId: uid,
      summary: summary.slice(0, 400),
      result,
      createdAt: new Date().toISOString(),
    });
  } catch {
    // Non-fatal if rules reject or network is momentarily unavailable
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [mfaEnrolled, setMfaEnrolled] = useState(false);
  const [authProviderIds, setAuthProviderIds] = useState<string[]>([]);
  const [lastSignInTime, setLastSignInTime] = useState<string | null>(null);
  const loggedAdminSessionUidRef = useRef<string | null>(null);

  useEffect(() => {
    void testFirestoreConnection();

    const unsubscribe = onAuthStateChanged(firebaseAuth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setMfaEnrolled(false);
        setAuthProviderIds([]);
        setLastSignInTime(null);
        loggedAdminSessionUidRef.current = null;
        setAuthReady(true);
        return;
      }

      setAuthProviderIds(fbUser.providerData.map((p) => p.providerId));
      setLastSignInTime(fbUser.metadata?.lastSignInTime || null);
      try {
        setMfaEnrolled(multiFactor(fbUser).enrolledFactors.length > 0);
      } catch {
        setMfaEnrolled(false);
      }

      const path = `users/${fbUser.uid}`;
      try {
        const ref = doc(firebaseDb, 'users', fbUser.uid);
        const snap = await getDoc(ref);
        let activeProfile: UserProfile;
        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          // Ensure verified bootstrapped admin retains admin role in UI state.
          if (fbUser.emailVerified && fbUser.email?.toLowerCase() === ADMIN_EMAIL && data.role !== 'admin') {
            const safeDisplayName =
              (data.displayName || fbUser.displayName || fbUser.email?.split('@')[0] || 'Admin')
                .trim()
                .slice(0, 80) || 'Admin';
            const safeEmail = (data.email || fbUser.email || '').trim().slice(0, 160);
            const promoted: UserProfile = {
              uid: fbUser.uid,
              displayName: safeDisplayName,
              email: safeEmail,
              role: 'admin',
              developerStatus: 'approved',
              emailVerified: true,
              ...(data.developerProfile ? { developerProfile: data.developerProfile } : {}),
              ...(data.privacySettings ? { privacySettings: data.privacySettings } : {}),
              createdAt: data.createdAt || new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            };
            await setDoc(ref, promoted);
            activeProfile = promoted;
          } else if (fbUser.emailVerified && !data.emailVerified) {
            const synced: UserProfile = {
              ...data,
              emailVerified: true,
              updatedAt: new Date().toISOString(),
            };
            try {
              await setDoc(ref, synced);
            } catch {
              // Non-fatal: keep verified state in memory even if doc update retries later
            }
            activeProfile = synced;
          } else {
            activeProfile = data;
          }
        } else {
          const now = new Date().toISOString();
          const isBootAdmin =
            fbUser.emailVerified && fbUser.email?.toLowerCase() === ADMIN_EMAIL;
          const safeDisplayName =
            (fbUser.displayName || fbUser.email?.split('@')[0] || 'Member').trim().slice(0, 80) ||
            'Member';
          const safeEmail = (fbUser.email || '').trim().slice(0, 160);
          const profile: UserProfile = {
            uid: fbUser.uid,
            displayName: safeDisplayName,
            email: safeEmail,
            role: isBootAdmin ? 'admin' : 'user',
            developerStatus: isBootAdmin ? 'approved' : 'none',
            emailVerified: fbUser.emailVerified,
            createdAt: now,
            updatedAt: now,
          };
          await setDoc(ref, profile);
          activeProfile = profile;
        }
        setUser(activeProfile);

        // Track admin sign-in events once per browser session (prevents duplicate writes on page reloads)
        let alreadyLoggedThisSession = loggedAdminSessionUidRef.current === fbUser.uid;
        if (!alreadyLoggedThisSession && typeof window !== 'undefined') {
          try {
            alreadyLoggedThisSession =
              window.sessionStorage.getItem(ADMIN_AUTH_AUDIT_SESSION_KEY) === fbUser.uid;
          } catch {
            alreadyLoggedThisSession = false;
          }
        }
        if (activeProfile.role === 'admin' && !alreadyLoggedThisSession) {
          loggedAdminSessionUidRef.current = fbUser.uid;
          if (typeof window !== 'undefined') {
            try {
              window.sessionStorage.setItem(ADMIN_AUTH_AUDIT_SESSION_KEY, fbUser.uid);
            } catch {
              // ignore storage errors
            }
          }
          recordLocalSecurityEvent({
            kind: 'auth.admin_signin',
            actorId: fbUser.uid,
            actorLabel: activeProfile.displayName,
            result: 'success',
            summary: `Admin session active for ${activeProfile.email || fbUser.uid}.`,
          });
          void writeAdminAuthAudit(
            fbUser.uid,
            activeProfile.displayName,
            'auth.admin_signin',
            `Admin signed in (${fbUser.providerData.map((p) => p.providerId).join(', ') || 'session'}).`,
            'success',
          );
        } else if (activeProfile.role === 'admin') {
          loggedAdminSessionUidRef.current = fbUser.uid;
        }
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.GET, path);
        } catch {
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
      provider.setCustomParameters({ prompt: 'select_account' });
      const cred = await signInWithPopup(firebaseAuth, provider);
      recordLocalSecurityEvent({
        kind: 'auth.signin_success',
        actorId: cred.user.uid,
        actorLabel: cred.user.displayName || cred.user.email || 'Google user',
        result: 'success',
        summary: 'Signed in via Google OAuth.',
      });
      return { ok: true };
    } catch (err) {
      recordLocalSecurityEvent({
        kind: 'auth.signin_failed',
        actorId: 'anonymous',
        actorLabel: 'Google Sign-In',
        result: 'warning',
        summary: 'Google Sign-In attempt failed or was cancelled.',
      });
      return { ok: false, error: mapAuthErrorMessage(err, 'Google Sign-In was cancelled or failed.') };
    }
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      return { ok: false, error: 'Enter both email and password.' };
    }
    const check = LOGIN_RATE_LIMITER.check(cleanEmail);
    if (!check.allowed) {
      recordLocalSecurityEvent({
        kind: 'auth.rate_limited',
        actorId: 'anonymous',
        actorLabel: cleanEmail.slice(0, 64),
        result: 'denied',
        summary: `Login throttled in browser for ${cleanEmail.slice(0, 64)} (retry in ${check.retryAfterSec}s).`,
      });
      return {
        ok: false,
        error: `Too many failed attempts. Please wait ${check.retryAfterSec} seconds and try again.`,
      };
    }

    try {
      const cred = await signInWithEmailAndPassword(firebaseAuth, cleanEmail, password);
      LOGIN_RATE_LIMITER.reset(cleanEmail);
      recordLocalSecurityEvent({
        kind: 'auth.signin_success',
        actorId: cred.user.uid,
        actorLabel: cred.user.displayName || cleanEmail,
        result: 'success',
        summary: 'Signed in with email and password.',
      });
      return { ok: true };
    } catch (err) {
      LOGIN_RATE_LIMITER.record(cleanEmail);
      recordLocalSecurityEvent({
        kind: 'auth.signin_failed',
        actorId: 'anonymous',
        actorLabel: cleanEmail.slice(0, 64),
        result: 'denied',
        summary: `Failed email sign-in attempt for ${cleanEmail.slice(0, 64)}.`,
      });
      return { ok: false, error: mapAuthErrorMessage(err, 'Invalid email or password.') };
    }
  }, []);

  const signUp = useCallback(async (name: string, email: string, password: string) => {
    const cleanName = name.trim().slice(0, 80);
    const cleanEmail = email.trim().toLowerCase().slice(0, 160);
    if (cleanName.length < 2) {
      return { ok: false, error: 'Enter your full name (at least 2 characters).' };
    }
    if (!cleanEmail.includes('@')) {
      return { ok: false, error: 'Enter a valid email address.' };
    }
    const pwCheck = validateStrongPassword(password);
    if (!pwCheck.valid) {
      return { ok: false, error: pwCheck.error || 'Choose a stronger password.' };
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
      return { ok: false, error: mapAuthErrorMessage(err, 'Unable to create account.') };
    }
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, error: 'Enter a valid email address to reset your password.' };
    }
    const check = RESET_RATE_LIMITER.record(cleanEmail);
    if (!check.allowed) {
      return {
        ok: false,
        error: `Reset email recently requested. Please wait ${check.retryAfterSec} seconds.`,
      };
    }
    try {
      await sendPasswordResetEmail(firebaseAuth, cleanEmail);
      recordLocalSecurityEvent({
        kind: 'auth.password_reset_requested',
        actorId: 'anonymous',
        actorLabel: cleanEmail.slice(0, 64),
        result: 'success',
        summary: `Password reset email requested for ${cleanEmail.slice(0, 64)}.`,
      });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: mapAuthErrorMessage(err, 'Unable to send reset email right now.') };
    }
  }, []);

  const reauthenticateCurrentUser = useCallback(async (password?: string) => {
    const current = firebaseAuth.currentUser;
    if (!current) return { ok: false, error: 'Sign in required.' };

    const providers = current.providerData.map((p) => p.providerId);
    try {
      if (password && current.email && providers.includes('password')) {
        const credential = EmailAuthProvider.credential(current.email, password);
        await reauthenticateWithCredential(current, credential);
      } else if (providers.includes('google.com')) {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        await reauthenticateWithPopup(current, provider);
      } else {
        return {
          ok: false,
          error: 'Enter your current password to re-authenticate before continuing.',
        };
      }
      recordLocalSecurityEvent({
        kind: 'auth.reauth_success',
        actorId: current.uid,
        actorLabel: current.displayName || current.email || 'User',
        result: 'success',
        summary: 'User re-authenticated for sensitive operation.',
      });
      return { ok: true };
    } catch (err) {
      recordLocalSecurityEvent({
        kind: 'auth.reauth_failed',
        actorId: current.uid,
        actorLabel: current.displayName || current.email || 'User',
        result: 'denied',
        summary: 'Re-authentication failed for sensitive operation.',
      });
      return { ok: false, error: mapAuthErrorMessage(err, 'Re-authentication failed. Please try again.') };
    }
  }, []);

  const signOut = useCallback(async () => {
    const current = firebaseAuth.currentUser;
    if (current) {
      recordLocalSecurityEvent({
        kind: 'auth.signout',
        actorId: current.uid,
        actorLabel: user?.displayName || current.email || 'User',
        result: 'success',
        summary: 'User signed out.',
      });
      if (user?.role === 'admin') {
        await writeAdminAuthAudit(
          current.uid,
          user.displayName,
          'auth.admin_signout',
          'Admin signed out of console session.',
          'success',
        );
      }
    }
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.removeItem(ADMIN_AUTH_AUDIT_SESSION_KEY);
      } catch {
        // ignore
      }
    }
    loggedAdminSessionUidRef.current = null;
    await firebaseSignOut(firebaseAuth);
    setUser(null);
  }, [user]);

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
        error: mapAuthErrorMessage(err, 'Unable to send verification email right now.'),
      };
    }
  }, []);

  const refreshEmailVerification = useCallback(async () => {
    const current = firebaseAuth.currentUser;
    if (!current) {
      return { ok: false, verified: false, error: 'Sign in required.' };
    }
    try {
      await current.reload();
      await current.getIdToken(true);
      const verified = Boolean(firebaseAuth.currentUser?.emailVerified);
      if (verified) {
        const now = new Date().toISOString();
        setUser((prev) => {
          if (!prev || prev.uid !== current.uid) return prev;
          const next: UserProfile = {
            ...prev,
            emailVerified: true,
            updatedAt: now,
          };
          void setDoc(doc(firebaseDb, 'users', current.uid), next).catch(() => {});
          return next;
        });
      }
      return { ok: true, verified };
    } catch (err) {
      return {
        ok: false,
        verified: Boolean(current.emailVerified),
        error: mapAuthErrorMessage(err, 'Unable to refresh verification status.'),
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
        mfaEnrolled,
        authProviderIds,
        lastSignInTime,
        signIn,
        signUp,
        signInWithGoogle,
        sendPasswordReset,
        reauthenticateCurrentUser,
        signOut,
        resendVerificationEmail,
        refreshEmailVerification,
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
