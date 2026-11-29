import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  reload,
  updateProfile,
  updatePassword,
  verifyBeforeUpdateEmail,
  getAdditionalUserInfo,
  signOut,
  linkWithPopup,
  linkWithRedirect,
  linkWithCredential,
  unlink,
  EmailAuthProvider,
  FirebaseUser,
  auth,
  googleProvider,
  ensureAuthPersistence,
} from '../lib/firebase';
import { syncUserProfile } from '../services/firestoreService';
import { setMonitoringUser } from '../lib/monitoring';

export interface PersistedAuthSessionSnapshot {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
  restoredFromStorageAt: number;
}

interface AuthContextType {
  user: FirebaseUser | null;
  loading: boolean;
  isVerificationPending: boolean;
  error: string | null;
  statusMessage: string | null;
  isLoginModalOpen: boolean;
  openLoginModal: () => void;
  closeLoginModal: () => void;
  clearAuthMessages: () => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<boolean>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<boolean>;
  resetPassword: (email: string) => Promise<boolean>;
  signOutUser: () => Promise<void>;
  linkGoogleProvider: () => Promise<{ ok: boolean; message: string }>;
  linkEmailPasswordProvider: (email: string, password: string) => Promise<{ ok: boolean; message: string }>;
  unlinkAuthProvider: (providerId: string) => Promise<{ ok: boolean; message: string }>;
  resendVerificationEmail: () => Promise<{ ok: boolean; message: string; retryAfterSec?: number; alreadyVerified?: boolean }>;
  refreshUserVerificationStatus: () => Promise<{ verified: boolean; message: string }>;
  updateUserPassword: (newPassword: string) => Promise<{ ok: boolean; message: string }>;
  updateUserEmail: (newEmail: string) => Promise<{ ok: boolean; message: string }>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  isVerificationPending: false,
  error: null,
  statusMessage: null,
  isLoginModalOpen: false,
  openLoginModal: () => {},
  closeLoginModal: () => {},
  clearAuthMessages: () => {},
  signInWithGoogle: async () => {},
  signInWithEmail: async () => false,
  signUpWithEmail: async () => false,
  resetPassword: async () => false,
  signOutUser: async () => {},
  linkGoogleProvider: async () => ({ ok: false, message: 'Not signed in.' }),
  linkEmailPasswordProvider: async () => ({ ok: false, message: 'Not signed in.' }),
  unlinkAuthProvider: async () => ({ ok: false, message: 'Not signed in.' }),
  resendVerificationEmail: async () => ({ ok: false, message: 'Not signed in.' }),
  refreshUserVerificationStatus: async () => ({ verified: false, message: 'Not signed in.' }),
  updateUserPassword: async () => ({ ok: false, message: 'Not signed in.' }),
  updateUserEmail: async () => ({ ok: false, message: 'Not signed in.' }),
});

function isEmbeddedIframe(): boolean {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
}

function getCurrentAuthHostname(): string {
  try {
    return typeof window !== 'undefined' && window.location?.hostname
      ? window.location.hostname
      : 'this domain';
  } catch {
    return 'this domain';
  }
}

function formatFirebaseAuthError(err: any): string {
  const code = err?.code || '';
  if (code === 'auth/popup-closed-by-user') {
    return 'Sign-in popup was closed before completing authentication. Please try again.';
  }
  if (code === 'auth/cancelled-popup-request') {
    return 'A sign-in popup is already open. Complete that window or try again once.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Browser blocked the Google sign-in popup. Please allow popups for this site and click Continue with Google again.';
  }
  if (code === 'auth/unauthorized-domain' || code === 'auth/unauthorized-continue-uri') {
    const currentHost = getCurrentAuthHostname();
    return `Domain "${currentHost}" is not authorized in Firebase Authentication. Add "${currentHost}" under Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  if (code === 'auth/user-disabled') {
    return 'This account has been disabled. Contact VIZRA support for assistance.';
  }
  if (code === 'auth/invalid-email') {
    return 'Please enter a valid email address.';
  }
  if (code === 'auth/redirect-cancelled-by-user') {
    return 'Google redirect sign-in was cancelled. Please try again.';
  }
  if (code === 'auth/redirect-operation-pending') {
    return 'Another sign-in redirect is already in progress.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error during authentication. Check your internet connection.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Invalid email or password. Please verify your credentials.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many failed sign-in attempts. Access is temporarily locked—please wait a few minutes or reset your password.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (code === 'auth/credential-already-in-use') {
    return 'This sign-in credential is already linked to a different VIZRA account. Accounts are never merged silently—sign in to the original account to manage linked methods.';
  }
  if (code === 'auth/account-exists-with-different-credential') {
    return 'An account already exists for this email under another sign-in provider. Sign in with your original method first, then link additional providers in Settings.';
  }
  if (code === 'auth/provider-already-linked') {
    return 'This sign-in provider is already linked to your account.';
  }
  if (code === 'auth/requires-recent-login') {
    return 'For security, please sign out and sign back in recently before modifying authentication methods or deleting your account.';
  }
  if (code === 'auth/weak-password') {
    return 'Password is too weak. Please use at least 8 characters with numbers and symbols.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Email/password sign-in is not enabled on this Firebase project. Please use Continue with Google.';
  }
  return err?.message || 'Authentication failed. Please try again.';
}

const ACTIVE_USER_UID_STORAGE_KEY = 'vizra_active_user_uid_v1';
const PERSISTED_AUTH_SESSION_STORAGE_KEY = 'vizra_persisted_auth_session_v1';
const USER_SCOPED_LOCAL_KEYS = [
  'omnia_conversations_v1',
  'omnia_active_conv_id',
  'omnia_draft_prompt',
  'vizra_omnia_projects_v1',
  'vizra_omnia_active_project_id_v1',
  'vizra_omnia_personal_memories_v1',
  'vizra_workspace_uploaded_assets_v1',
  'vizra_workspace_client_tokens_v1',
];

function recordActiveUserUid(firebaseUser: FirebaseUser): void {
  try {
    localStorage.setItem(ACTIVE_USER_UID_STORAGE_KEY, firebaseUser.uid);
    localStorage.removeItem(PERSISTED_AUTH_SESSION_STORAGE_KEY);
  } catch {
    // Ignore localStorage quota or private-browsing errors
  }
}

export function purgeUserSessionStorage(): void {
  try {
    for (const key of USER_SCOPED_LOCAL_KEYS) {
      localStorage.removeItem(key);
    }
    localStorage.removeItem(ACTIVE_USER_UID_STORAGE_KEY);
    localStorage.removeItem(PERSISTED_AUTH_SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
  try {
    sessionStorage.removeItem('vizra_admin_key');
  } catch {
    // Ignore sessionStorage access errors
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Never spoof auth.currentUser with a synthetic localStorage proxy; rely strictly on Firebase SDK persistence
  const [user, setUser] = useState<FirebaseUser | null>(() => auth.currentUser);
  const [, setSessionRevision] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(() => auth.currentUser === null);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState<boolean>(false);

  const isVerificationPending = Boolean(user && !user.emailVerified);

  useEffect(() => {
    let isMounted = true;
    let unsubscribe: (() => void) | null = null;

    const initializeSessionRestoration = async () => {
      await ensureAuthPersistence();

      try {
        localStorage.removeItem(PERSISTED_AUTH_SESSION_STORAGE_KEY);
      } catch {
        // Ignore storage cleanup errors
      }

      // Complete any pending signInWithRedirect / linkWithRedirect flow in top-level windows
      if (!isEmbeddedIframe()) {
        try {
          const redirectResult = await getRedirectResult(auth);
          if (redirectResult?.user && isMounted) {
            try {
              await reload(redirectResult.user);
              await redirectResult.user.getIdToken(true);
            } catch {
              // Non-fatal
            }
            const additionalInfo = getAdditionalUserInfo(redirectResult);
            const isNewUser = Boolean(additionalInfo?.isNewUser);
            recordActiveUserUid(redirectResult.user);
            setUser(redirectResult.user);
            setSessionRevision((n) => n + 1);

            if (redirectResult.user.emailVerified) {
              try {
                await syncUserProfile({
                  uid: redirectResult.user.uid,
                  email: redirectResult.user.email,
                  displayName: redirectResult.user.displayName,
                  photoURL: redirectResult.user.photoURL,
                });
              } catch (syncErr) {
                console.warn('Redirect profile sync warning:', syncErr);
              }
              await dispatchServerLoginNotification(redirectResult.user, { isNewUser });
              setIsLoginModalOpen(false);
            } else {
              setStatusMessage('Please verify your email address to unlock full VIZRA access.');
            }
          }
        } catch (redirectErr: any) {
          if (isMounted && redirectErr?.code) {
            console.error('Google redirect completion failed:', redirectErr);
            setError(formatFirebaseAuthError(redirectErr));
          }
        }
      }

      if (typeof (auth as any).authStateReady === 'function') {
        try {
          await (auth as any).authStateReady();
        } catch {
          // Proceed to onAuthStateChanged listener
        }
      }

      if (!isMounted) return;

      unsubscribe = onAuthStateChanged(auth, async (currentUser: FirebaseUser | null) => {
        if (!isMounted) return;
        setMonitoringUser(currentUser?.uid ?? null);

        try {
          const previousUid = localStorage.getItem(ACTIVE_USER_UID_STORAGE_KEY);
          if (currentUser) {
            if (previousUid && previousUid !== currentUser.uid) {
              purgeUserSessionStorage();
            }
            recordActiveUserUid(currentUser);
          } else if (previousUid) {
            purgeUserSessionStorage();
          }
        } catch {
          // Ignore localStorage access errors
        }

        setUser(currentUser);
        setSessionRevision((n) => n + 1);
        setLoading(false);

        if (currentUser && currentUser.emailVerified) {
          try {
            await currentUser.getIdToken().catch(() => '');
            await syncUserProfile({
              uid: currentUser.uid,
              email: currentUser.email,
              displayName: currentUser.displayName,
              photoURL: currentUser.photoURL,
            });
          } catch (err) {
            console.error('Failed to sync user profile to Firestore:', err);
          }
        }
      });
    };

    initializeSessionRestoration();

    return () => {
      isMounted = false;
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, []);

  const clearAuthMessages = () => {
    setError(null);
    setStatusMessage(null);
  };

  const openLoginModal = () => {
    clearAuthMessages();
    setIsLoginModalOpen(true);
  };

  const closeLoginModal = () => {
    setIsLoginModalOpen(false);
  };

  const dispatchServerLoginNotification = async (
    firebaseUser: FirebaseUser,
    options?: { isNewUser?: boolean }
  ) => {
    try {
      const idToken = await firebaseUser.getIdToken();
      fetch('/api/auth/login-notification', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          isNewUser: Boolean(options?.isNewUser),
        }),
      }).catch((notifyErr) => {
        console.warn('[Notification] Non-blocking dispatch warning:', notifyErr);
      });
    } catch (tokenErr) {
      console.warn('[Notification] Could not retrieve ID token for notification:', tokenErr);
    }
  };

  const requestServerVerificationEmail = async (
    firebaseUser: FirebaseUser,
    displayNameOverride?: string
  ): Promise<{ ok: boolean; message: string; retryAfterSec?: number; alreadyVerified?: boolean }> => {
    try {
      const idToken = await firebaseUser.getIdToken(true);
      const response = await fetch('/api/auth/send-verification', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          ...(displayNameOverride ? { displayName: displayNameOverride } : {}),
        }),
      });
      const data = await response.json().catch(() => null);
      if (response.ok && data?.ok) {
        return {
          ok: true,
          alreadyVerified: Boolean(data.alreadyVerified),
          retryAfterSec: typeof data.retryAfterSec === 'number' ? data.retryAfterSec : 60,
          message:
            data.message ||
            'Verification email dispatched via VIZRA mail. Please check your inbox and spam folder.',
        };
      }
      return {
        ok: false,
        retryAfterSec: typeof data?.retryAfterSec === 'number' ? data.retryAfterSec : undefined,
        message:
          data?.message ||
          data?.error?.message ||
          'Could not dispatch verification email right now. Please try again shortly.',
      };
    } catch {
      return {
        ok: false,
        message: 'Network error while requesting verification email. Please try again.',
      };
    }
  };

  const refreshUserVerificationStatus = async (): Promise<{
    verified: boolean;
    message: string;
  }> => {
    const activeUser = auth.currentUser;
    if (!activeUser) {
      return { verified: false, message: 'No active session found. Please sign in.' };
    }
    try {
      await reload(activeUser);
      const refreshedToken = await activeUser.getIdToken(true);
      const res = await fetch('/api/auth/verification-status', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${refreshedToken}`,
        },
      });
      const data = await res.json().catch(() => null);
      const isVerified = Boolean(activeUser.emailVerified || data?.verified === true);

      recordActiveUserUid(activeUser);
      setUser(activeUser);
      setSessionRevision((n) => n + 1);

      if (isVerified) {
        try {
          await syncUserProfile({
            uid: activeUser.uid,
            email: activeUser.email,
            displayName: activeUser.displayName,
            photoURL: activeUser.photoURL,
          });
        } catch {
          // Non-fatal
        }
        setStatusMessage('Email verified. Your VIZRA Studio access is now active.');
        setIsLoginModalOpen(false);
        return { verified: true, message: 'Email verified. Access granted.' };
      }

      return {
        verified: false,
        message: 'Email verification is still pending. Open the verification link sent to your inbox first.',
      };
    } catch (err: any) {
      return {
        verified: false,
        message: formatFirebaseAuthError(err),
      };
    }
  };

  const signInWithGoogle = async () => {
    try {
      clearAuthMessages();
      await ensureAuthPersistence();
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user) {
        await result.user.getIdToken(true);
        const additionalInfo = getAdditionalUserInfo(result);
        const isNewUser = Boolean(additionalInfo?.isNewUser);
        recordActiveUserUid(result.user);
        setUser(result.user);
        setSessionRevision((n) => n + 1);

        if (result.user.emailVerified) {
          try {
            await syncUserProfile({
              uid: result.user.uid,
              email: result.user.email,
              displayName: result.user.displayName,
              photoURL: result.user.photoURL,
            });
          } catch (syncErr) {
            console.warn('Profile sync non-fatal warning:', syncErr);
          }
          await dispatchServerLoginNotification(result.user, { isNewUser });
          setIsLoginModalOpen(false);
        } else {
          setStatusMessage('Please verify your email address to unlock full VIZRA access.');
        }
      }
    } catch (err: any) {
      const code = err?.code || '';
      if (
        !isEmbeddedIframe() &&
        (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment')
      ) {
        try {
          setStatusMessage('Popup unavailable in this browser. Redirecting to Google Sign-In…');
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr: any) {
          console.error('Google Redirect Sign-in failed:', redirectErr);
          setError(formatFirebaseAuthError(redirectErr));
          return;
        }
      }
      console.error('Google Sign-in failed:', err);
      setError(formatFirebaseAuthError(err));
    }
  };

  const signInWithEmail = async (email: string, password: string): Promise<boolean> => {
    try {
      clearAuthMessages();
      await ensureAuthPersistence();
      const result = await signInWithEmailAndPassword(auth, email.trim(), password);
      if (result.user) {
        try {
          await reload(result.user);
        } catch {
          // Proceed with returned user state
        }
        await result.user.getIdToken(true);
        recordActiveUserUid(result.user);
        setUser(result.user);
        setSessionRevision((n) => n + 1);

        if (!result.user.emailVerified) {
          setStatusMessage(
            'Your account requires email verification before accessing protected VIZRA Studio features.'
          );
          return true;
        }

        try {
          await syncUserProfile({
            uid: result.user.uid,
            email: result.user.email,
            displayName: result.user.displayName,
            photoURL: result.user.photoURL,
          });
        } catch {
          // Non-fatal
        }
        await dispatchServerLoginNotification(result.user, { isNewUser: false });
        setIsLoginModalOpen(false);
        return true;
      }
      return false;
    } catch (err: any) {
      setError(formatFirebaseAuthError(err));
      return false;
    }
  };

  const signUpWithEmail = async (
    name: string,
    email: string,
    password: string
  ): Promise<boolean> => {
    try {
      clearAuthMessages();
      await ensureAuthPersistence();
      const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (result.user) {
        const cleanName = name.trim();
        if (cleanName) {
          await updateProfile(result.user, { displayName: cleanName });
        }
        await result.user.getIdToken(true);
        recordActiveUserUid(result.user);
        setUser(result.user);
        setSessionRevision((n) => n + 1);

        // Send verification link exclusively via Firebase Admin SDK + AgentMail (never Firebase default mail)
        const dispatchRes = await requestServerVerificationEmail(result.user, cleanName);
        if (dispatchRes.ok) {
          setStatusMessage(dispatchRes.message);
        } else {
          setError(dispatchRes.message);
        }

        // Keep modal open on the verification-pending view until emailVerified is confirmed
        return true;
      }
      return false;
    } catch (err: any) {
      setError(formatFirebaseAuthError(err));
      return false;
    }
  };

  const resetPassword = async (email: string): Promise<boolean> => {
    try {
      clearAuthMessages();
      const response = await fetch('/api/auth/password-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setError(data?.error?.message || 'Unable to process password reset request.');
        return false;
      }
      setStatusMessage(
        data?.message ||
          'If an account exists for that email address, password reset instructions have been sent.'
      );
      return true;
    } catch {
      setError('Network error while requesting password reset. Please try again.');
      return false;
    }
  };

  const signOutUser = async () => {
    try {
      clearAuthMessages();
      purgeUserSessionStorage();
      setUser(null);
      setSessionRevision((n) => n + 1);
      await signOut(auth);
    } catch (err: any) {
      console.error('Sign-out failed:', err);
      setError(err.message || 'Failed to sign out.');
    }
  };

  const linkGoogleProvider = async (): Promise<{ ok: boolean; message: string }> => {
    if (!auth.currentUser) {
      return { ok: false, message: 'Sign in first to link Google to your account.' };
    }
    try {
      clearAuthMessages();
      const result = await linkWithPopup(auth.currentUser, googleProvider);
      if (result.user) {
        recordActiveUserUid(result.user);
        setUser(result.user);
        setSessionRevision((n) => n + 1);
        const token = await result.user.getIdToken();
        fetch('/api/auth/notify-event', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            eventType: 'security_alert',
            title: 'Google Sign-In Linked to Your Account',
            summary: 'Google Single Sign-In was linked as an authentication method on your VIZRA account.',
            eventKey: `link_google_${Math.floor(Date.now() / 60000)}`,
          }),
        }).catch(() => {});
      }
      return { ok: true, message: 'Google sign-in linked to your account.' };
    } catch (err: any) {
      const code = err?.code || '';
      if (
        !isEmbeddedIframe() &&
        (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment')
      ) {
        try {
          await linkWithRedirect(auth.currentUser, googleProvider);
          return { ok: true, message: 'Redirecting to Google to complete account linking…' };
        } catch (redirectErr: any) {
          const msg = formatFirebaseAuthError(redirectErr);
          setError(msg);
          return { ok: false, message: msg };
        }
      }
      const msg = formatFirebaseAuthError(err);
      setError(msg);
      return { ok: false, message: msg };
    }
  };

  const linkEmailPasswordProvider = async (
    email: string,
    password: string
  ): Promise<{ ok: boolean; message: string }> => {
    if (!auth.currentUser) {
      return { ok: false, message: 'Sign in first to add Email & Password login.' };
    }
    if (password.length < 8) {
      return { ok: false, message: 'Password must be at least 8 characters long.' };
    }
    try {
      clearAuthMessages();
      const cred = EmailAuthProvider.credential(email.trim(), password);
      const result = await linkWithCredential(auth.currentUser, cred);
      if (result.user) {
        recordActiveUserUid(result.user);
        setUser(result.user);
        setSessionRevision((n) => n + 1);
        const token = await result.user.getIdToken();
        fetch('/api/auth/notify-event', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            eventType: 'security_alert',
            title: 'Email & Password Sign-In Added',
            summary: 'An email and password credential was linked to your VIZRA account.',
            eventKey: `link_password_${Math.floor(Date.now() / 60000)}`,
          }),
        }).catch(() => {});
      }
      return { ok: true, message: 'Email & Password sign-in linked to your account.' };
    } catch (err: any) {
      const msg = formatFirebaseAuthError(err);
      setError(msg);
      return { ok: false, message: msg };
    }
  };

  const unlinkAuthProvider = async (
    providerId: string
  ): Promise<{ ok: boolean; message: string }> => {
    if (!auth.currentUser) {
      return { ok: false, message: 'Sign in first to manage linked providers.' };
    }
    const providers = auth.currentUser.providerData || [];
    if (providers.length <= 1) {
      return {
        ok: false,
        message: 'You cannot unlink your only remaining sign-in method.',
      };
    }
    try {
      clearAuthMessages();
      const updated = await unlink(auth.currentUser, providerId);
      recordActiveUserUid(updated);
      setUser(updated);
      setSessionRevision((n) => n + 1);
      const token = await updated.getIdToken();
      fetch('/api/auth/notify-event', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          eventType: 'security_alert',
          title: 'Sign-In Method Unlinked',
          summary: `Authentication provider (${providerId}) was removed from your VIZRA account.`,
          eventKey: `unlink_${providerId}_${Math.floor(Date.now() / 60000)}`,
        }),
      }).catch(() => {});
      return { ok: true, message: 'Sign-in method unlinked successfully.' };
    } catch (err: any) {
      const msg = formatFirebaseAuthError(err);
      setError(msg);
      return { ok: false, message: msg };
    }
  };

  const resendVerificationEmail = async (): Promise<{
    ok: boolean;
    message: string;
    retryAfterSec?: number;
    alreadyVerified?: boolean;
  }> => {
    if (!auth.currentUser) {
      return { ok: false, message: 'Sign in first to verify your email address.' };
    }
    clearAuthMessages();
    const res = await requestServerVerificationEmail(auth.currentUser);
    if (res.alreadyVerified) {
      await refreshUserVerificationStatus();
      return res;
    }
    if (res.ok) {
      setStatusMessage(res.message);
    } else {
      setError(res.message);
    }
    return res;
  };

  const updateUserPassword = async (
    newPassword: string
  ): Promise<{ ok: boolean; message: string }> => {
    if (!auth.currentUser) {
      return { ok: false, message: 'Sign in first to update your password.' };
    }
    if (newPassword.length < 8) {
      return { ok: false, message: 'New password must be at least 8 characters long.' };
    }
    try {
      await updatePassword(auth.currentUser, newPassword);
      const token = await auth.currentUser.getIdToken(true);
      await fetch('/api/auth/notify-event', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ eventType: 'password_changed' }),
      }).catch(() => {});
      return { ok: true, message: 'Password updated successfully.' };
    } catch (err: any) {
      return { ok: false, message: formatFirebaseAuthError(err) };
    }
  };

  const updateUserEmail = async (
    newEmail: string
  ): Promise<{ ok: boolean; message: string }> => {
    if (!auth.currentUser) {
      return { ok: false, message: 'Sign in first to update your email address.' };
    }
    const cleanEmail = newEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, message: 'Please enter a valid email address.' };
    }
    const previousEmail = auth.currentUser.email || undefined;
    try {
      await verifyBeforeUpdateEmail(auth.currentUser, cleanEmail);
      const token = await auth.currentUser.getIdToken();
      await fetch('/api/auth/notify-event', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          eventType: 'email_changed',
          previousEmail,
          newEmail: cleanEmail,
        }),
      }).catch(() => {});
      return {
        ok: true,
        message: `Confirmation dispatched. Verify ${cleanEmail} to finalize your email change.`,
      };
    } catch (err: any) {
      return { ok: false, message: formatFirebaseAuthError(err) };
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isVerificationPending,
        error,
        statusMessage,
        isLoginModalOpen,
        openLoginModal,
        closeLoginModal,
        clearAuthMessages,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        resetPassword,
        signOutUser,
        linkGoogleProvider,
        linkEmailPasswordProvider,
        unlinkAuthProvider,
        resendVerificationEmail,
        refreshUserVerificationStatus,
        updateUserPassword,
        updateUserEmail,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
