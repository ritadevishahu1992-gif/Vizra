import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { setMonitoringUser } from '../lib/monitoring';
import type {
  Session as SupabaseSession,
  SupabaseUser,
  VizraAuthUser,
} from '../lib/supabase';

type SupabaseModule = typeof import('../lib/supabase');

type EnvRecord = Record<string, string | undefined>;
function readPublicEnvFast(key: string): string {
  try {
    const metaEnv =
      typeof import.meta !== 'undefined'
        ? (import.meta as { env?: EnvRecord }).env
        : undefined;
    const fromVite = metaEnv?.[key];
    if (typeof fromVite === 'string' && fromVite.trim()) {
      return fromVite.trim();
    }
  } catch {
    // Ignore
  }
  return '';
}

const DEFAULT_SUPABASE_PROJECT_URL = 'https://vuhgmnqwlysoeesuecfg.supabase.co';
const FAST_SUPABASE_KEY =
  readPublicEnvFast('VITE_SUPABASE_PUBLISHABLE_KEY') ||
  readPublicEnvFast('VITE_SUPABASE_ANON_KEY') ||
  readPublicEnvFast('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY') ||
  readPublicEnvFast('NEXT_PUBLIC_SUPABASE_ANON_KEY') ||
  readPublicEnvFast('SUPABASE_PUBLISHABLE_KEY') ||
  readPublicEnvFast('SUPABASE_ANON_KEY');
const FAST_SUPABASE_URL =
  readPublicEnvFast('VITE_SUPABASE_URL') ||
  readPublicEnvFast('NEXT_PUBLIC_SUPABASE_URL') ||
  readPublicEnvFast('SUPABASE_URL') ||
  (FAST_SUPABASE_KEY ? DEFAULT_SUPABASE_PROJECT_URL : '');

const isSupabaseConfiguredFast = Boolean(
  FAST_SUPABASE_URL &&
    FAST_SUPABASE_KEY &&
    /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(FAST_SUPABASE_URL)
);

const SUPABASE_AUTH_STORAGE_KEY = 'vizra_supabase_auth_session_v1';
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

function shouldHydrateSupabaseImmediately(): boolean {
  if (!isSupabaseConfiguredFast || typeof window === 'undefined') return false;
  try {
    if (
      localStorage.getItem(SUPABASE_AUTH_STORAGE_KEY) ||
      localStorage.getItem(ACTIVE_USER_UID_STORAGE_KEY)
    ) {
      return true;
    }
  } catch {
    // Ignore storage access errors
  }

  const search = window.location.search || '';
  const hash = window.location.hash || '';
  if (
    /[?&#](code|access_token|refresh_token|token_hash|type=recovery|type=signup|type=email_change|error_description)=/i.test(
      `${search}${hash}`
    )
  ) {
    return true;
  }

  const pathname = window.location.pathname || '/';
  return /^\/(ai|workspace|settings|history|auth|parental-consent|admin)(\/|$)/.test(
    pathname
  );
}

let cachedSupabaseModulePromise: Promise<SupabaseModule> | null = null;
function loadSupabaseModule(): Promise<SupabaseModule> {
  if (!cachedSupabaseModulePromise) {
    cachedSupabaseModulePromise = import('../lib/supabase');
  }
  return cachedSupabaseModulePromise;
}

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

export type LoginModalReason = 'default' | 'project_submission';

export interface LoginModalOptions {
  reason?: LoginModalReason;
  initialMode?: 'signin' | 'signup';
  onAuthenticated?: () => void;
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
  loginModalReason: LoginModalReason;
  loginModalInitialMode: 'signin' | 'signup';
  openLoginModal: (options?: LoginModalOptions | React.MouseEvent<HTMLElement>) => void;
  closeLoginModal: () => void;
  clearAuthMessages: () => void;
  signInWithGitHub: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<boolean>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<boolean>;
  resetPassword: (email: string) => Promise<boolean>;
  signOutUser: () => Promise<void>;
  linkGitHubProvider: () => Promise<{ ok: boolean; message: string }>;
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
  isSupabaseReady: isSupabaseConfiguredFast,
  loading: false,
  isVerificationPending: false,
  error: null,
  statusMessage: null,
  isLoginModalOpen: false,
  loginModalReason: 'default',
  loginModalInitialMode: 'signin',
  openLoginModal: () => {},
  closeLoginModal: () => {},
  clearAuthMessages: () => {},
  signInWithGitHub: async () => {},
  signInWithEmail: async () => false,
  signUpWithEmail: async () => false,
  resetPassword: async () => false,
  signOutUser: async () => {},
  linkGitHubProvider: async () => ({ ok: false, message: 'Not signed in.' }),
  linkEmailPasswordProvider: async () => ({ ok: false, message: 'Not signed in.' }),
  unlinkAuthProvider: async () => ({ ok: false, message: 'Not signed in.' }),
  resendVerificationEmail: async () => ({ ok: false, message: 'Not signed in.' }),
  refreshUserVerificationStatus: async () => ({ verified: false, message: 'Not signed in.' }),
  updateUserPassword: async () => ({ ok: false, message: 'Not signed in.' }),
  updateUserEmail: async () => ({ ok: false, message: 'Not signed in.' }),
});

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
  const [mappedUser, setMappedUser] = useState<AuthUser | null>(null);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(() => shouldHydrateSupabaseImmediately());
  const [isSupabaseReady, setIsSupabaseReady] = useState<boolean>(isSupabaseConfiguredFast);
  const [, setSessionRevision] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState<boolean>(false);
  const [loginModalReason, setLoginModalReason] = useState<LoginModalReason>('default');
  const [loginModalInitialMode, setLoginModalInitialMode] = useState<'signin' | 'signup'>('signin');

  const supabaseSessionRef = useRef<SupabaseSession | null>(null);
  const supabaseModRef = useRef<SupabaseModule | null>(null);
  const authSubscriptionRef = useRef<{ unsubscribe: () => void } | null>(null);
  const mountedRef = useRef(true);
  const pendingAuthCallbackRef = useRef<(() => void) | null>(null);

  const authProvider: AuthProviderType = supabaseUser ? 'supabase' : null;
  const user: AuthUser | null = mappedUser;
  const isVerificationPending = Boolean(user && !user.emailVerified);

  useEffect(() => {
    supabaseSessionRef.current = supabaseSession;
  }, [supabaseSession]);

  // Run any context-triggered post-auth callback (e.g. resuming project submission) once verified
  useEffect(() => {
    if (user && user.emailVerified && pendingAuthCallbackRef.current) {
      const cb = pendingAuthCallbackRef.current;
      pendingAuthCallbackRef.current = null;
      setLoginModalReason('default');
      setLoginModalInitialMode('signin');
      setIsLoginModalOpen(false);
      cb();
    }
  }, [user]);

  const applySupabaseState = (
    mod: SupabaseModule,
    nextUser: SupabaseUser | null,
    nextSession: SupabaseSession | null
  ) => {
    setSupabaseSession(nextSession);
    setSupabaseUser(nextUser);
    setMappedUser(nextUser ? mod.mapSupabaseUserToVizraUser(nextUser, nextSession) : null);
  };

  const ensureSupabaseInitialized = async (): Promise<SupabaseModule | null> => {
    if (!isSupabaseConfiguredFast) {
      setLoading(false);
      return null;
    }
    const mod = supabaseModRef.current ?? (await loadSupabaseModule());
    supabaseModRef.current = mod;
    if (mountedRef.current) {
      setIsSupabaseReady(mod.isSupabaseConfigured);
    }
    if (!mod.supabase) {
      if (mountedRef.current) setLoading(false);
      return mod;
    }

    if (!authSubscriptionRef.current) {
      const { data: authSubscription } = mod.supabase.auth.onAuthStateChange(
        (event, nextSession) => {
          if (!mountedRef.current) return;

          if (event === 'PASSWORD_RECOVERY') {
            setIsPasswordRecovery(true);
          } else if (event === 'SIGNED_OUT') {
            setIsPasswordRecovery(false);
          } else if (event === 'SIGNED_IN' && nextSession?.user) {
            setIsLoginModalOpen(false);
            // Scrub any stray OAuth code query parameter when returning to site root
            try {
              if (
                typeof window !== 'undefined' &&
                window.location.pathname !== '/auth/action' &&
                window.location.search.includes('code=') &&
                window.history?.replaceState
              ) {
                const cleanUrl = new URL(window.location.href);
                cleanUrl.searchParams.delete('code');
                window.history.replaceState(
                  {},
                  document.title,
                  `${cleanUrl.pathname}${cleanUrl.search}${cleanUrl.hash}`
                );
              }
            } catch {
              // Ignore history errors
            }
          }

          const nextUser = nextSession?.user ?? null;
          applySupabaseState(mod, nextUser, nextSession);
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
        }
      );
      authSubscriptionRef.current = authSubscription.subscription;
    }

    return mod;
  };

  // Restore session immediately ONLY when stored session, auth callback, or workspace route is detected.
  // Anonymous public marketing visitors skip loading the ~213 KB Supabase SDK until auth is needed.
  useEffect(() => {
    mountedRef.current = true;
    if (!shouldHydrateSupabaseImmediately()) {
      setLoading(false);
      return () => {
        mountedRef.current = false;
        authSubscriptionRef.current?.unsubscribe();
        authSubscriptionRef.current = null;
      };
    }

    void ensureSupabaseInitialized()
      .then((mod) => {
        if (!mountedRef.current || !mod?.supabase) {
          if (mountedRef.current) setLoading(false);
          return;
        }
        return mod.supabase.auth
          .getSession()
          .then(({ data, error: sessionErr }) => {
            if (!mountedRef.current) return;
            if (sessionErr) {
              console.warn('[Supabase Auth] Session restoration warning:', sessionErr.message);
            }
            const restoredSession = data.session ?? null;
            applySupabaseState(mod, restoredSession?.user ?? null, restoredSession);
            if (restoredSession?.user?.id) {
              recordActiveUserUid(restoredSession.user.id);
              setMonitoringUser(restoredSession.user.id);
            }
            setLoading(false);
          })
          .catch(() => {
            if (mountedRef.current) setLoading(false);
          });
      })
      .catch(() => {
        if (mountedRef.current) setLoading(false);
      });

    return () => {
      mountedRef.current = false;
      authSubscriptionRef.current?.unsubscribe();
      authSubscriptionRef.current = null;
    };
  }, []);

  const clearAuthMessages = () => {
    setError(null);
    setStatusMessage(null);
  };

  const openLoginModal = (options?: LoginModalOptions | React.MouseEvent<HTMLElement>) => {
    const resolvedOptions =
      options && !('nativeEvent' in options) ? options : undefined;
    clearAuthMessages();
    setLoginModalReason(resolvedOptions?.reason || 'default');
    setLoginModalInitialMode(resolvedOptions?.initialMode || 'signin');
    pendingAuthCallbackRef.current = resolvedOptions?.onAuthenticated || null;
    setIsLoginModalOpen(true);
    void ensureSupabaseInitialized();
  };

  const closeLoginModal = () => {
    setIsLoginModalOpen(false);
    setLoginModalReason('default');
    setLoginModalInitialMode('signin');
    pendingAuthCallbackRef.current = null;
  };

  const dispatchServerLoginNotification = async (
    accessToken?: string | null,
    options?: { isNewUser?: boolean }
  ) => {
    try {
      const mod = await ensureSupabaseInitialized();
      const token = accessToken || (mod ? await mod.getActiveSupabaseAccessToken() : null);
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
    const mod = await ensureSupabaseInitialized();
    if (!mod?.supabase) {
      return { verified: false, message: 'Authentication service is not configured.' };
    }

    try {
      const { data: refreshData } = await mod.supabase.auth.refreshSession();
      const { data: userData, error: userErr } = await mod.supabase.auth.getUser();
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
        applySupabaseState(mod, latestUser, latestSession);
        setSessionRevision((n) => n + 1);

        if (isConfirmed) {
          const token = latestSession?.access_token || (await mod.getActiveSupabaseAccessToken());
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
        message: mod.formatSupabaseAuthError(err),
      };
    }
  };

  const openSupabaseGitHubOAuthPopup = async (
    mod: SupabaseModule,
    authorizeUrl: string,
    mode: 'signin' | 'link'
  ): Promise<{ ok: boolean; message: string }> => {
    if (!mod.isTrustedSupabaseAuthorizeUrl(authorizeUrl)) {
      const msg = 'Blocked untrusted OAuth redirect URL.';
      setError(msg);
      return { ok: false, message: msg };
    }

    const width = 520;
    const height = 680;
    const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
    const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));

    const popup = window.open(
      authorizeUrl,
      'vizra_supabase_github_oauth',
      `width=${width},height=${height},left=${left},top=${top},popup=yes,resizable=yes,scrollbars=yes`
    );

    if (!popup) {
      const msg =
        'Your browser blocked the GitHub Sign-In popup. Please allow popups for this site or open VIZRA in a full browser tab.';
      setError(msg);
      return { ok: false, message: msg };
    }

    setStatusMessage(
      mode === 'link'
        ? 'Complete GitHub account linking in the popup window…'
        : 'Complete GitHub Sign-In in the popup window…'
    );

    return new Promise((resolve) => {
      let settled = false;

      const cleanup = () => {
        window.removeEventListener('message', handleMessage);
        window.clearInterval(closedPoll);
        window.clearTimeout(timeoutId);
      };

      const finish = (result: { ok: boolean; message: string }) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(result);
      };

      const handleMessage = async (event: MessageEvent) => {
        if (event.origin !== window.location.origin) return;
        const payload = event.data as {
          type?: unknown;
          code?: unknown;
          error?: unknown;
          errorDescription?: unknown;
        } | null;

        if (!payload || payload.type !== mod.OAUTH_POPUP_MESSAGE_TYPE) return;

        const oauthError =
          typeof payload.errorDescription === 'string' && payload.errorDescription.trim()
            ? payload.errorDescription.trim()
            : typeof payload.error === 'string' && payload.error.trim()
            ? payload.error.trim()
            : '';

        if (oauthError) {
          const msg = mod.formatSupabaseAuthError(oauthError);
          if (mountedRef.current) {
            setStatusMessage(null);
            setError(msg);
          }
          finish({ ok: false, message: msg });
          return;
        }

        const code = typeof payload.code === 'string' ? payload.code.trim() : '';
        if (!code) {
          const msg = 'GitHub Sign-In did not return an authorization code. Please try again.';
          if (mountedRef.current) {
            setStatusMessage(null);
            setError(msg);
          }
          finish({ ok: false, message: msg });
          return;
        }

        try {
          const { data, error: exchangeErr } = await mod.exchangeSupabaseOAuthCode(code);
          if (exchangeErr || !data.session || !data.user) {
            const msg = mod.formatSupabaseAuthError(
              exchangeErr || 'Failed to finalize GitHub Sign-In session.'
            );
            if (mountedRef.current) {
              setStatusMessage(null);
              setError(msg);
            }
            finish({ ok: false, message: msg });
            return;
          }

          if (mountedRef.current) {
            recordActiveUserUid(data.user.id);
            applySupabaseState(mod, data.user, data.session);
            setSessionRevision((n) => n + 1);
            setError(null);
            setStatusMessage(
              mode === 'link'
                ? 'GitHub account linked successfully.'
                : 'Signed in with GitHub.'
            );
            setIsLoginModalOpen(false);
          }

          await dispatchServerLoginNotification(data.session.access_token, { isNewUser: false });
          finish({
            ok: true,
            message:
              mode === 'link'
                ? 'GitHub account linked successfully.'
                : 'Signed in with GitHub.',
          });
        } catch (err) {
          const msg = mod.formatSupabaseAuthError(err);
          if (mountedRef.current) {
            setStatusMessage(null);
            setError(msg);
          }
          finish({ ok: false, message: msg });
        }
      };

      window.addEventListener('message', handleMessage);

      const closedPoll = window.setInterval(() => {
        if (popup.closed) {
          if (mountedRef.current) {
            setStatusMessage(null);
          }
          finish({ ok: false, message: 'GitHub Sign-In window was closed before completion.' });
        }
      }, 500);

      const timeoutId = window.setTimeout(() => {
        try {
          if (!popup.closed) popup.close();
        } catch {
          // Ignore cross-origin close restrictions
        }
        const msg = 'GitHub Sign-In timed out. Please try again.';
        if (mountedRef.current) {
          setStatusMessage(null);
          setError(msg);
        }
        finish({ ok: false, message: msg });
      }, 3 * 60 * 1000);
    });
  };

  const signInWithGitHub = async () => {
    clearAuthMessages();
    const mod = await ensureSupabaseInitialized();
    if (!mod?.isSupabaseConfigured || !mod.supabase) {
      setError('Supabase authentication is not configured in this environment.');
      return;
    }

    try {
      mod.savePostOAuthReturnPath();
      const embedded = isEmbeddedIframe();

      if (embedded) {
        const { data, error: oauthErr } = await mod.supabaseLoginWithGitHub({
          skipBrowserRedirect: true,
          redirectTo: mod.getOAuthPopupCallbackUrl(),
        });
        if (oauthErr) {
          setError(mod.formatSupabaseAuthError(oauthErr));
          return;
        }
        if (!data?.url) {
          setError('Supabase did not return a GitHub OAuth authorization URL.');
          return;
        }
        await openSupabaseGitHubOAuthPopup(mod, data.url, 'signin');
        return;
      }

      const { error: oauthErr } = await mod.supabaseLoginWithGitHub({
        skipBrowserRedirect: false,
        redirectTo: mod.getAuthActionRedirectUrl('oauth'),
      });
      if (oauthErr) {
        setError(mod.formatSupabaseAuthError(oauthErr));
      }
    } catch (err) {
      console.error('GitHub Sign-in failed:', err);
      setError(mod.formatSupabaseAuthError(err));
    }
  };

  const signInWithEmail = async (email: string, password: string): Promise<boolean> => {
    clearAuthMessages();
    const mod = await ensureSupabaseInitialized();
    if (!mod?.isSupabaseConfigured || !mod.supabase) {
      setError('Supabase authentication is not configured in this environment.');
      return false;
    }

    try {
      const { data, error: sbError } = await mod.supabaseLoginWithEmail(email, password);
      if (sbError) {
        setError(mod.formatSupabaseAuthError(sbError));
        return false;
      }

      if (data.session && data.user) {
        recordActiveUserUid(data.user.id);
        applySupabaseState(mod, data.user, data.session);
        setSessionRevision((n) => n + 1);
        setIsLoginModalOpen(false);
        await dispatchServerLoginNotification(data.session.access_token, { isNewUser: false });
        return true;
      }

      if (data.user && !data.user.email_confirmed_at) {
        applySupabaseState(mod, data.user, null);
        setStatusMessage(
          'Your account requires email verification before accessing protected VIZRA Studio features.'
        );
        return true;
      }

      setError('Unable to establish an authenticated session. Please try again.');
      return false;
    } catch (err) {
      setError(mod.formatSupabaseAuthError(err));
      return false;
    }
  };

  const signUpWithEmail = async (
    name: string,
    email: string,
    password: string
  ): Promise<boolean> => {
    clearAuthMessages();
    const mod = await ensureSupabaseInitialized();
    if (!mod?.isSupabaseConfigured || !mod.supabase) {
      setError('Supabase authentication is not configured in this environment.');
      return false;
    }

    try {
      const { data, error: sbError } = await mod.supabaseRegisterWithEmail(name, email, password);
      if (sbError) {
        setError(mod.formatSupabaseAuthError(sbError));
        return false;
      }

      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setError('An account with this email already exists. Try signing in instead.');
        return false;
      }

      if (data.session && data.user) {
        recordActiveUserUid(data.user.id);
        applySupabaseState(mod, data.user, data.session);
        setSessionRevision((n) => n + 1);
        setStatusMessage('Account created and signed in.');
        setIsLoginModalOpen(false);
        await dispatchServerLoginNotification(data.session.access_token, { isNewUser: true });
        return true;
      }

      if (data.user) {
        applySupabaseState(mod, data.user, null);
        setSessionRevision((n) => n + 1);
        setStatusMessage(
          'Account created. Please check your inbox and confirm your email address to activate your VIZRA account.'
        );
        return true;
      }

      setError('Registration did not return a user record. Please try again.');
      return false;
    } catch (err) {
      setError(mod.formatSupabaseAuthError(err));
      return false;
    }
  };

  const resetPassword = async (email: string): Promise<boolean> => {
    clearAuthMessages();
    const mod = await ensureSupabaseInitialized();
    if (!mod?.isSupabaseConfigured || !mod.supabase) {
      setError('Supabase authentication is not configured in this environment.');
      return false;
    }

    try {
      const { error: sbError } = await mod.supabaseRequestPasswordReset(email);
      if (sbError) {
        setError(mod.formatSupabaseAuthError(sbError));
        return false;
      }
      setStatusMessage(
        'If an account exists for that email address, password reset instructions have been sent.'
      );
      return true;
    } catch (err) {
      setError(mod.formatSupabaseAuthError(err));
      return false;
    }
  };

  const signOutUser = async () => {
    try {
      clearAuthMessages();
      purgeUserSessionStorage();
      setSupabaseSession(null);
      setSupabaseUser(null);
      setMappedUser(null);
      setIsPasswordRecovery(false);
      setMonitoringUser(null);
      setSessionRevision((n) => n + 1);

      const mod = supabaseModRef.current;
      if (mod?.isSupabaseConfigured && mod.supabase) {
        await mod.supabaseLogout().catch((sbErr) =>
          console.warn('[Supabase Auth] Sign-out warning:', sbErr)
        );
      }
    } catch (err: unknown) {
      console.error('Sign-out failed:', err);
      const message = err instanceof Error ? err.message : 'Failed to sign out.';
      setError(message);
    }
  };

  const linkGitHubProvider = async (): Promise<{ ok: boolean; message: string }> => {
    const mod = await ensureSupabaseInitialized();
    if (!mod?.supabase || !supabaseUser) {
      return { ok: false, message: 'Sign in first to link GitHub to your account.' };
    }
    try {
      clearAuthMessages();
      mod.savePostOAuthReturnPath('/settings');
      const embedded = isEmbeddedIframe();

      if (embedded) {
        const { data, error: linkErr } = await mod.supabaseLinkGitHubIdentity({
          skipBrowserRedirect: true,
          redirectTo: mod.getOAuthPopupCallbackUrl(),
        });
        if (linkErr) {
          const msg = mod.formatSupabaseAuthError(linkErr);
          setError(msg);
          return { ok: false, message: msg };
        }
        if (!data?.url) {
          const msg = 'Supabase did not return a GitHub OAuth linking URL.';
          setError(msg);
          return { ok: false, message: msg };
        }
        return await openSupabaseGitHubOAuthPopup(mod, data.url, 'link');
      }

      const { error: linkErr } = await mod.supabaseLinkGitHubIdentity({
        skipBrowserRedirect: false,
        redirectTo: mod.getAuthActionRedirectUrl('oauth'),
      });
      if (linkErr) {
        const msg = mod.formatSupabaseAuthError(linkErr);
        setError(msg);
        return { ok: false, message: msg };
      }
      return { ok: true, message: 'Redirecting to GitHub to complete account linking…' };
    } catch (err) {
      const msg = mod.formatSupabaseAuthError(err);
      setError(msg);
      return { ok: false, message: msg };
    }
  };

  const linkEmailPasswordProvider = async (
    _email: string,
    password: string
  ): Promise<{ ok: boolean; message: string }> => {
    const mod = await ensureSupabaseInitialized();
    if (!mod?.supabase || !supabaseUser) {
      return { ok: false, message: 'Sign in first to add Email & Password login.' };
    }
    if (password.length < 8) {
      return { ok: false, message: 'Password must be at least 8 characters long.' };
    }
    try {
      clearAuthMessages();
      const { data, error: updateErr } = await mod.supabaseUpdatePassword(password);
      if (updateErr) {
        const msg = mod.formatSupabaseAuthError(updateErr);
        setError(msg);
        return { ok: false, message: msg };
      }
      if (data.user) {
        applySupabaseState(mod, data.user, supabaseSessionRef.current);
        setSessionRevision((n) => n + 1);
      }
      const token = await mod.getActiveSupabaseAccessToken();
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
      const msg = mod.formatSupabaseAuthError(err);
      setError(msg);
      return { ok: false, message: msg };
    }
  };

  const unlinkAuthProvider = async (
    providerId: string
  ): Promise<{ ok: boolean; message: string }> => {
    const mod = await ensureSupabaseInitialized();
    if (!mod?.supabase || !supabaseUser) {
      return { ok: false, message: 'Sign in first to manage linked providers.' };
    }
    try {
      clearAuthMessages();
      const identities = await mod.supabaseGetUserIdentities();
      if (identities.length <= 1) {
        return {
          ok: false,
          message: 'You cannot unlink your only remaining sign-in method.',
        };
      }
      const targetProvider =
        providerId === 'github.com'
          ? 'github'
          : providerId === 'google.com'
          ? 'google'
          : providerId === 'password'
          ? 'email'
          : providerId;
      const targetIdentity = identities.find((id) => id.provider === targetProvider);
      if (!targetIdentity) {
        return {
          ok: false,
          message: 'Selected sign-in method is not linked to this account.',
        };
      }
      const { error: unlinkErr } = await mod.supabaseUnlinkIdentity(targetIdentity);
      if (unlinkErr) {
        const msg = mod.formatSupabaseAuthError(unlinkErr);
        setError(msg);
        return { ok: false, message: msg };
      }
      const { data: userData } = await mod.supabase.auth.getUser();
      if (userData.user) {
        applySupabaseState(mod, userData.user, supabaseSessionRef.current);
        setSessionRevision((n) => n + 1);
      }
      const token = await mod.getActiveSupabaseAccessToken();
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
      const msg = mod.formatSupabaseAuthError(err);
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
    const mod = await ensureSupabaseInitialized();
    if (!mod?.supabase || !supabaseUser?.email) {
      return { ok: false, message: 'Sign in first to verify your email address.' };
    }
    if (supabaseUser.email_confirmed_at || supabaseUser.confirmed_at) {
      return { ok: true, alreadyVerified: true, message: 'Email address is already verified.' };
    }
    clearAuthMessages();
    const { error: resendErr } = await mod.supabaseResendConfirmationEmail(supabaseUser.email);
    if (resendErr) {
      const msg = mod.formatSupabaseAuthError(resendErr);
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
    const mod = await ensureSupabaseInitialized();
    if (!mod?.supabase || (!supabaseUser && !isPasswordRecovery)) {
      return { ok: false, message: 'Sign in first to update your password.' };
    }

    try {
      const { data, error: updateErr } = await mod.supabaseUpdatePassword(newPassword);
      if (updateErr) {
        return { ok: false, message: mod.formatSupabaseAuthError(updateErr) };
      }
      if (data.user) {
        applySupabaseState(mod, data.user, supabaseSessionRef.current);
      }
      setIsPasswordRecovery(false);

      const token = await mod.getActiveSupabaseAccessToken(true);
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
      return { ok: false, message: mod.formatSupabaseAuthError(err) };
    }
  };

  const updateUserEmail = async (
    newEmail: string
  ): Promise<{ ok: boolean; message: string }> => {
    const cleanEmail = newEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, message: 'Please enter a valid email address.' };
    }
    const mod = await ensureSupabaseInitialized();
    if (!mod?.supabase || !supabaseUser) {
      return { ok: false, message: 'Sign in first to update your email address.' };
    }

    const previousEmail = supabaseUser.email || undefined;
    try {
      const { error: updateErr } = await mod.supabaseUpdateEmail(cleanEmail);
      if (updateErr) {
        return { ok: false, message: mod.formatSupabaseAuthError(updateErr) };
      }

      const token = await mod.getActiveSupabaseAccessToken();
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
      return { ok: false, message: mod.formatSupabaseAuthError(err) };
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
        isSupabaseReady,
        loading,
        isVerificationPending,
        error,
        statusMessage,
        isLoginModalOpen,
        loginModalReason,
        loginModalInitialMode,
        openLoginModal,
        closeLoginModal,
        clearAuthMessages,
        signInWithGitHub,
        signInWithEmail,
        signUpWithEmail,
        resetPassword,
        signOutUser,
        linkGitHubProvider,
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
