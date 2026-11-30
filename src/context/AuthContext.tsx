import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { setMonitoringUser } from '../lib/monitoring';
import {
  supabase,
  isSupabaseConfigured,
  formatSupabaseAuthError,
  getActiveSupabaseAccessToken,
  mapSupabaseUserToVizraUser,
  supabaseRegisterWithEmail,
  supabaseLoginWithEmail,
  supabaseLoginWithGoogle,
  supabaseLogout,
  supabaseRequestPasswordReset,
  supabaseUpdatePassword,
  supabaseUpdateEmail,
  supabaseResendConfirmationEmail,
  supabaseGetUserIdentities,
  supabaseLinkGoogleIdentity,
  supabaseUnlinkIdentity,
  type Session as SupabaseSession,
  type SupabaseUser,
  type VizraAuthUser,
} from '../lib/supabase';

export type AuthUser = VizraAuthUser;
export type AuthProviderType = 'supabase' | null;

export interface PersistedAuthSessionSnapshot {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
  restoredFromStorageAt: number;
}

interface AuthContextType {
  user: AuthUser | null;
  authProvider: AuthProviderType;
  supabaseSession: SupabaseSession | null;
  supabaseUser: SupabaseUser | null;
  isPasswordRecovery: boolean;
  isSupabaseReady: boolean;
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
  resendVerificationEmail: () => Promise<{
    ok: boolean;
    message: string;
    retryAfterSec?: number;
    alreadyVerified?: boolean;
  }>;
  refreshUserVerificationStatus: () => Promise<{ verified: boolean; message: string }>;
  updateUserPassword: (newPassword: string) => Promise<{ ok: boolean; message: string }>;
  updateUserEmail: (newEmail: string) => Promise<{ ok: boolean; message: string }>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  authProvider: null,
  supabaseSession: null,
  supabaseUser: null,
  isPasswordRecovery: false,
  isSupabaseReady: isSupabaseConfigured,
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

function recordActiveUserUid(uid: string): void {
  try {
    localStorage.setItem(ACTIVE_USER_UID_STORAGE_KEY, uid);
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

function isEmbeddedIframe(): boolean {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [supabaseSession, setSupabaseSession] = useState<SupabaseSession | null>(null);
  const [supabaseUser, setSupabaseUser] = useState<SupabaseUser | null>(null);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(() => isSupabaseConfigured);
  const [, setSessionRevision] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState<boolean>(false);

  const supabaseSessionRef = useRef<SupabaseSession | null>(null);

  const authProvider: AuthProviderType = supabaseUser ? 'supabase' : null;
  const user: AuthUser | null = supabaseUser
    ? mapSupabaseUserToVizraUser(supabaseUser, supabaseSession)
    : null;
  const isVerificationPending = Boolean(user && !user.emailVerified);

  useEffect(() => {
    supabaseSessionRef.current = supabaseSession;
  }, [supabaseSession]);

  // Supabase Auth session restoration, automatic refresh, and live auth state listener
  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let isMounted = true;

    supabase.auth
      .getSession()
      .then(({ data, error: sessionErr }) => {
        if (!isMounted) return;
        if (sessionErr) {
          console.warn('[Supabase Auth] Session restoration warning:', sessionErr.message);
        }
        const restoredSession = data.session ?? null;
        setSupabaseSession(restoredSession);
        setSupabaseUser(restoredSession?.user ?? null);
        if (restoredSession?.user?.id) {
          recordActiveUserUid(restoredSession.user.id);
          setMonitoringUser(restoredSession.user.id);
        }
        setLoading(false);
      })
      .catch(() => {
        if (isMounted) setLoading(false);
      });

    const { data: authSubscription } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!isMounted) return;

      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      } else if (event === 'SIGNED_OUT') {
        setIsPasswordRecovery(false);
      }

      const nextUser = nextSession?.user ?? null;
      setSupabaseSession(nextSession);
      setSupabaseUser(nextUser);
      setLoading(false);
      setSessionRevision((n) => n + 1);

      try {
        const previousUid = localStorage.getItem(ACTIVE_USER_UID_STORAGE_KEY);
        if (nextUser) {
          if (previousUid && previousUid !== nextUser.id) {
            purgeUserSessionStorage();
          }
          recordActiveUserUid(nextUser.id);
          setMonitoringUser(nextUser.id);
        } else if (event === 'SIGNED_OUT' && previousUid) {
          purgeUserSessionStorage();
          setMonitoringUser(null);
        }
      } catch {
        // Ignore localStorage errors
      }
    });

    return () => {
      isMounted = false;
      authSubscription.subscription.unsubscribe();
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
    accessToken?: string | null,
    options?: { isNewUser?: boolean }
  ) => {
    try {
      const token = accessToken || (await getActiveSupabaseAccessToken());
      if (!token) return;
      fetch('/api/auth/login-notification', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          isNewUser: Boolean(options?.isNewUser),
        }),
      }).catch((notifyErr) => {
        console.warn('[Notification] Non-blocking dispatch warning:', notifyErr);
      });
    } catch (tokenErr) {
      console.warn('[Notification] Could not retrieve session token for notification:', tokenErr);
    }
  };

  const refreshUserVerificationStatus = async (): Promise<{
    verified: boolean;
    message: string;
  }> => {
    if (!supabase) {
      return { verified: false, message: 'Authentication service is not configured.' };
    }

    try {
      const { data: refreshData } = await supabase.auth.refreshSession();
      const { data: userData, error: userErr } = await supabase.auth.getUser();
      const latestSession = refreshData.session ?? supabaseSessionRef.current;
      const latestUser = userData.user ?? refreshData.user ?? supabaseUser;

      if (userErr && !latestUser) {
        return {
          verified: false,
          message:
            'Email verification is still pending. Open the confirmation link sent to your inbox, then sign in.',
        };
      }

      if (latestUser) {
        const isConfirmed = Boolean(latestUser.email_confirmed_at || latestUser.confirmed_at);
        setSupabaseSession(latestSession);
        setSupabaseUser(latestUser);
        setSessionRevision((n) => n + 1);

        if (isConfirmed) {
          const token = latestSession?.access_token || (await getActiveSupabaseAccessToken());
          if (token) {
            fetch('/api/auth/verification-status', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
              },
            }).catch(() => {});
          }
          setStatusMessage('Email verified. Your VIZRA Studio access is now active.');
          setIsLoginModalOpen(false);
          return { verified: true, message: 'Email verified. Access granted.' };
        }
      }

      return {
        verified: false,
        message: 'Email verification is still pending. Open the confirmation link sent to your inbox first.',
      };
    } catch (err) {
      return {
        verified: false,
        message: formatSupabaseAuthError(err),
      };
    }
  };

  const signInWithGoogle = async () => {
    clearAuthMessages();
    if (!isSupabaseConfigured || !supabase) {
      setError('Supabase authentication is not configured in this environment.');
      return;
    }

    try {
      const { data, error: oauthErr } = await supabaseLoginWithGoogle();
      if (oauthErr) {
        setError(formatSupabaseAuthError(oauthErr));
        return;
      }
      if (data?.url && isEmbeddedIframe()) {
        setStatusMessage(
          'Redirecting to Google Sign-In. If your browser blocks sign-in inside an embedded preview, open VIZRA in a full browser tab.'
        );
      }
    } catch (err) {
      console.error('Google Sign-in failed:', err);
      setError(formatSupabaseAuthError(err));
    }
  };

  const signInWithEmail = async (email: string, password: string): Promise<boolean> => {
    clearAuthMessages();
    if (!isSupabaseConfigured || !supabase) {
      setError('Supabase authentication is not configured in this environment.');
      return false;
    }

    try {
      const { data, error: sbError } = await supabaseLoginWithEmail(email, password);
      if (sbError) {
        setError(formatSupabaseAuthError(sbError));
        return false;
      }

      if (data.session && data.user) {
        recordActiveUserUid(data.user.id);
        setSupabaseSession(data.session);
        setSupabaseUser(data.user);
        setSessionRevision((n) => n + 1);
        setIsLoginModalOpen(false);
        await dispatchServerLoginNotification(data.session.access_token, { isNewUser: false });
        return true;
      }

      if (data.user && !data.user.email_confirmed_at) {
        setSupabaseUser(data.user);
        setStatusMessage(
          'Your account requires email verification before accessing protected VIZRA Studio features.'
        );
        return true;
      }

      setError('Unable to establish an authenticated session. Please try again.');
      return false;
    } catch (err) {
      setError(formatSupabaseAuthError(err));
      return false;
    }
  };

  const signUpWithEmail = async (
    name: string,
    email: string,
    password: string
  ): Promise<boolean> => {
    clearAuthMessages();
    if (!isSupabaseConfigured || !supabase) {
      setError('Supabase authentication is not configured in this environment.');
      return false;
    }

    try {
      const { data, error: sbError } = await supabaseRegisterWithEmail(name, email, password);
      if (sbError) {
        setError(formatSupabaseAuthError(sbError));
        return false;
      }

      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setError('An account with this email already exists. Try signing in instead.');
        return false;
      }

      if (data.session && data.user) {
        recordActiveUserUid(data.user.id);
        setSupabaseSession(data.session);
        setSupabaseUser(data.user);
        setSessionRevision((n) => n + 1);
        setStatusMessage('Account created and signed in.');
        setIsLoginModalOpen(false);
        await dispatchServerLoginNotification(data.session.access_token, { isNewUser: true });
        return true;
      }

      if (data.user) {
        setSupabaseSession(null);
        setSupabaseUser(data.user);
        setSessionRevision((n) => n + 1);
        setStatusMessage(
          'Account created. Please check your inbox and confirm your email address to activate your VIZRA account.'
        );
        return true;
      }

      setError('Registration did not return a user record. Please try again.');
      return false;
    } catch (err) {
      setError(formatSupabaseAuthError(err));
      return false;
    }
  };

  const resetPassword = async (email: string): Promise<boolean> => {
    clearAuthMessages();
    if (!isSupabaseConfigured || !supabase) {
      setError('Supabase authentication is not configured in this environment.');
      return false;
    }

    try {
      const { error: sbError } = await supabaseRequestPasswordReset(email);
      if (sbError) {
        setError(formatSupabaseAuthError(sbError));
        return false;
      }
      setStatusMessage(
        'If an account exists for that email address, password reset instructions have been sent.'
      );
      return true;
    } catch (err) {
      setError(formatSupabaseAuthError(err));
      return false;
    }
  };

  const signOutUser = async () => {
    try {
      clearAuthMessages();
      purgeUserSessionStorage();
      setSupabaseSession(null);
      setSupabaseUser(null);
      setIsPasswordRecovery(false);
      setMonitoringUser(null);
      setSessionRevision((n) => n + 1);

      if (isSupabaseConfigured && supabase) {
        await supabaseLogout().catch((sbErr) =>
          console.warn('[Supabase Auth] Sign-out warning:', sbErr)
        );
      }
    } catch (err: any) {
      console.error('Sign-out failed:', err);
      setError(err?.message || 'Failed to sign out.');
    }
  };

  const linkGoogleProvider = async (): Promise<{ ok: boolean; message: string }> => {
    if (!supabase || !supabaseUser) {
      return { ok: false, message: 'Sign in first to link Google to your account.' };
    }
    try {
      clearAuthMessages();
      const { error: linkErr } = await supabaseLinkGoogleIdentity();
      if (linkErr) {
        const msg = formatSupabaseAuthError(linkErr);
        setError(msg);
        return { ok: false, message: msg };
      }
      return { ok: true, message: 'Redirecting to Google to complete account linking…' };
    } catch (err) {
      const msg = formatSupabaseAuthError(err);
      setError(msg);
      return { ok: false, message: msg };
    }
  };

  const linkEmailPasswordProvider = async (
    _email: string,
    password: string
  ): Promise<{ ok: boolean; message: string }> => {
    if (!supabase || !supabaseUser) {
      return { ok: false, message: 'Sign in first to add Email & Password login.' };
    }
    if (password.length < 8) {
      return { ok: false, message: 'Password must be at least 8 characters long.' };
    }
    try {
      clearAuthMessages();
      const { data, error: updateErr } = await supabaseUpdatePassword(password);
      if (updateErr) {
        const msg = formatSupabaseAuthError(updateErr);
        setError(msg);
        return { ok: false, message: msg };
      }
      if (data.user) {
        setSupabaseUser(data.user);
        setSessionRevision((n) => n + 1);
      }
      const token = await getActiveSupabaseAccessToken();
      if (token) {
        fetch('/api/auth/notify-event', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            eventType: 'security_alert',
            title: 'Email & Password Sign-In Added',
            summary: 'An email and password credential was configured on your VIZRA account.',
            eventKey: `link_password_${Math.floor(Date.now() / 60000)}`,
          }),
        }).catch(() => {});
      }
      return { ok: true, message: 'Email & Password sign-in linked to your account.' };
    } catch (err) {
      const msg = formatSupabaseAuthError(err);
      setError(msg);
      return { ok: false, message: msg };
    }
  };

  const unlinkAuthProvider = async (
    providerId: string
  ): Promise<{ ok: boolean; message: string }> => {
    if (!supabase || !supabaseUser) {
      return { ok: false, message: 'Sign in first to manage linked providers.' };
    }
    try {
      clearAuthMessages();
      const identities = await supabaseGetUserIdentities();
      if (identities.length <= 1) {
        return {
          ok: false,
          message: 'You cannot unlink your only remaining sign-in method.',
        };
      }
      const targetProvider =
        providerId === 'google.com' ? 'google' : providerId === 'password' ? 'email' : providerId;
      const targetIdentity = identities.find((id) => id.provider === targetProvider);
      if (!targetIdentity) {
        return {
          ok: false,
          message: 'Selected sign-in method is not linked to this account.',
        };
      }
      const { error: unlinkErr } = await supabaseUnlinkIdentity(targetIdentity);
      if (unlinkErr) {
        const msg = formatSupabaseAuthError(unlinkErr);
        setError(msg);
        return { ok: false, message: msg };
      }
      const { data: userData } = await supabase.auth.getUser();
      if (userData.user) {
        setSupabaseUser(userData.user);
        setSessionRevision((n) => n + 1);
      }
      const token = await getActiveSupabaseAccessToken();
      if (token) {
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
      }
      return { ok: true, message: 'Sign-in method unlinked successfully.' };
    } catch (err) {
      const msg = formatSupabaseAuthError(err);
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
    if (!supabase || !supabaseUser?.email) {
      return { ok: false, message: 'Sign in first to verify your email address.' };
    }
    if (supabaseUser.email_confirmed_at || supabaseUser.confirmed_at) {
      return { ok: true, alreadyVerified: true, message: 'Email address is already verified.' };
    }
    clearAuthMessages();
    const { error: resendErr } = await supabaseResendConfirmationEmail(supabaseUser.email);
    if (resendErr) {
      const msg = formatSupabaseAuthError(resendErr);
      setError(msg);
      return { ok: false, message: msg };
    }
    const msg = 'Confirmation email dispatched. Please check your inbox and spam folder.';
    setStatusMessage(msg);
    return { ok: true, retryAfterSec: 60, message: msg };
  };

  const updateUserPassword = async (
    newPassword: string
  ): Promise<{ ok: boolean; message: string }> => {
    if (newPassword.length < 8) {
      return { ok: false, message: 'New password must be at least 8 characters long.' };
    }
    if (!supabase || (!supabaseUser && !isPasswordRecovery)) {
      return { ok: false, message: 'Sign in first to update your password.' };
    }

    try {
      const { data, error: updateErr } = await supabaseUpdatePassword(newPassword);
      if (updateErr) {
        return { ok: false, message: formatSupabaseAuthError(updateErr) };
      }
      if (data.user) {
        setSupabaseUser(data.user);
      }
      setIsPasswordRecovery(false);

      const token = await getActiveSupabaseAccessToken(true);
      if (token) {
        fetch('/api/auth/notify-event', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ eventType: 'password_changed' }),
        }).catch(() => {});
      }

      return { ok: true, message: 'Password updated successfully.' };
    } catch (err) {
      return { ok: false, message: formatSupabaseAuthError(err) };
    }
  };

  const updateUserEmail = async (
    newEmail: string
  ): Promise<{ ok: boolean; message: string }> => {
    const cleanEmail = newEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, message: 'Please enter a valid email address.' };
    }
    if (!supabase || !supabaseUser) {
      return { ok: false, message: 'Sign in first to update your email address.' };
    }

    const previousEmail = supabaseUser.email || undefined;
    try {
      const { error: updateErr } = await supabaseUpdateEmail(cleanEmail);
      if (updateErr) {
        return { ok: false, message: formatSupabaseAuthError(updateErr) };
      }

      const token = await getActiveSupabaseAccessToken();
      if (token) {
        fetch('/api/auth/notify-event', {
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
      }

      return {
        ok: true,
        message: `Confirmation dispatched. Verify ${cleanEmail} to finalize your email change.`,
      };
    } catch (err) {
      return { ok: false, message: formatSupabaseAuthError(err) };
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        authProvider,
        supabaseSession,
        supabaseUser,
        isPasswordRecovery,
        isSupabaseReady: isSupabaseConfigured,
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
