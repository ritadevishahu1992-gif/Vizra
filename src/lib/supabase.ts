import {
  createClient,
  type AuthChangeEvent,
  type Session,
  type SupabaseClient,
  type User as SupabaseUser,
  type UserIdentity,
} from '@supabase/supabase-js';

/**
 * Centralized Supabase Browser Client & Authentication Helpers for VIZRA.
 *
 * Security boundaries:
 * - Reads ONLY public browser-safe environment variables (URL + Publishable/Anon Key).
 * - Never reads or embeds service_role, secret, JWT secret, or Postgres credentials.
 * - Uses PKCE flow with persistent browser sessions and automatic token refresh.
 */

type EnvRecord = Record<string, string | undefined>;

function readPublicEnv(key: string): string {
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
    // Fall through to Node process.env
  }

  try {
    if (typeof process !== 'undefined' && process.env) {
      const fromNode = process.env[key];
      if (typeof fromNode === 'string' && fromNode.trim()) {
        return fromNode.trim();
      }
    }
  } catch {
    // Ignore non-Node runtimes
  }

  return '';
}

export const DEFAULT_SUPABASE_PROJECT_URL = 'https://vuhgmnqwlysoeesuecfg.supabase.co';
export const SUPABASE_OAUTH_CALLBACK_PATH = '/auth/v1/callback';

export const SUPABASE_PUBLISHABLE_KEY: string =
  readPublicEnv('VITE_SUPABASE_PUBLISHABLE_KEY') ||
  readPublicEnv('VITE_SUPABASE_ANON_KEY') ||
  readPublicEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY') ||
  readPublicEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY') ||
  readPublicEnv('SUPABASE_PUBLISHABLE_KEY') ||
  readPublicEnv('SUPABASE_ANON_KEY');

const CONFIGURED_SUPABASE_URL: string =
  readPublicEnv('VITE_SUPABASE_URL') ||
  readPublicEnv('NEXT_PUBLIC_SUPABASE_URL') ||
  readPublicEnv('SUPABASE_URL');

export const SUPABASE_URL: string =
  CONFIGURED_SUPABASE_URL || (SUPABASE_PUBLISHABLE_KEY ? DEFAULT_SUPABASE_PROJECT_URL : '');

export const isSupabaseConfigured: boolean = Boolean(
  SUPABASE_URL &&
    SUPABASE_PUBLISHABLE_KEY &&
    /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(SUPABASE_URL)
);

export const SUPABASE_AUTH_STORAGE_KEY = 'vizra_supabase_auth_session_v1';
export const OAUTH_RETURN_PATH_STORAGE_KEY = 'vizra_oauth_return_path_v1';
export const OAUTH_POPUP_MESSAGE_TYPE = 'VIZRA_SUPABASE_OAUTH_CALLBACK';

let singletonClient: SupabaseClient | null = null;
const inflightPkceExchanges = new Map<
  string,
  Promise<{
    data: { user: SupabaseUser | null; session: Session | null };
    error: Error | null;
  }>
>();

function createCentralizedSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) {
    return null;
  }

  const isBrowser = typeof window !== 'undefined';

  return createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      persistSession: isBrowser,
      autoRefreshToken: isBrowser,
      detectSessionInUrl: isBrowser,
      flowType: 'pkce',
      storageKey: SUPABASE_AUTH_STORAGE_KEY,
    },
  });
}

export const supabase: SupabaseClient | null = (() => {
  if (!singletonClient) {
    singletonClient = createCentralizedSupabaseClient();
  }
  return singletonClient;
})();

export function getSupabaseClient(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'Supabase is not configured. Ensure SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY (or SUPABASE_ANON_KEY) are configured.'
    );
  }
  return supabase;
}

export function getSupabaseOAuthCallbackUrl(): string {
  const baseUrl = (SUPABASE_URL || DEFAULT_SUPABASE_PROJECT_URL).replace(/\/+$/, '');
  return `${baseUrl}${SUPABASE_OAUTH_CALLBACK_PATH}`;
}

export function getAuthActionRedirectUrl(
  mode?: 'signup' | 'recovery' | 'oauth' | 'email_change'
): string | undefined {
  if (typeof window === 'undefined' || !window.location?.origin) {
    return undefined;
  }
  const params = new URLSearchParams({ provider: 'supabase' });
  if (mode) {
    params.set('mode', mode);
  }
  return `${window.location.origin}/auth/action?${params.toString()}`;
}

export function getOAuthPopupCallbackUrl(): string | undefined {
  if (typeof window === 'undefined' || !window.location?.origin) {
    return undefined;
  }
  return `${window.location.origin}/auth/callback`;
}

export function isTrustedSupabaseAuthorizeUrl(candidateUrl: string): boolean {
  try {
    const parsed = new URL(candidateUrl);
    if (parsed.protocol !== 'https:') return false;
    const expectedOrigin = new URL(SUPABASE_URL || DEFAULT_SUPABASE_PROJECT_URL).origin;
    return parsed.origin === expectedOrigin;
  } catch {
    return false;
  }
}

export function savePostOAuthReturnPath(pathname?: string): void {
  if (typeof window === 'undefined') return;
  try {
    const raw =
      typeof pathname === 'string' && pathname.trim()
        ? pathname.trim()
        : `${window.location.pathname || '/ai'}${window.location.search || ''}`;
    if (raw.startsWith('/') && !raw.startsWith('//') && !raw.startsWith('/auth/')) {
      sessionStorage.setItem(OAUTH_RETURN_PATH_STORAGE_KEY, raw);
    }
  } catch {
    // Ignore sessionStorage restrictions
  }
}

export function consumePostOAuthReturnPath(fallback = '/ai'): string {
  if (typeof window === 'undefined') return fallback;
  try {
    const stored = sessionStorage.getItem(OAUTH_RETURN_PATH_STORAGE_KEY);
    sessionStorage.removeItem(OAUTH_RETURN_PATH_STORAGE_KEY);
    if (stored && stored.startsWith('/') && !stored.startsWith('//') && !stored.startsWith('/auth/')) {
      return stored;
    }
  } catch {
    // Ignore sessionStorage restrictions
  }
  return fallback;
}

/**
 * Race-safe, single-flight PKCE authorization code exchange.
 * Handles React StrictMode double-mounts and avoids conflicts when Supabase's
 * built-in `detectSessionInUrl` already consumed the single-use PKCE verifier.
 */
export async function exchangeSupabaseOAuthCode(code: string): Promise<{
  data: { user: SupabaseUser | null; session: Session | null };
  error: Error | null;
}> {
  const client = getSupabaseClient();
  const cleanCode = code.trim();
  if (!cleanCode) {
    return {
      data: { user: null, session: null },
      error: new Error('Missing OAuth authorization code.'),
    };
  }

  const existingPromise = inflightPkceExchanges.get(cleanCode);
  if (existingPromise) {
    return existingPromise;
  }

  const promise = (async () => {
    try {
      // If Supabase detectSessionInUrl already established a session, reuse it
      const existing = await client.auth.getSession();
      if (existing.data.session?.user) {
        return {
          data: {
            user: existing.data.session.user,
            session: existing.data.session,
          },
          error: null,
        };
      }

      const { data, error } = await client.auth.exchangeCodeForSession(cleanCode);
      if (!error && data.session) {
        return {
          data: {
            user: data.user ?? data.session.user ?? null,
            session: data.session,
          },
          error: null,
        };
      }

      // If detectSessionInUrl raced ahead and consumed the verifier, confirm session now
      const fallback = await client.auth.getSession();
      if (fallback.data.session?.user) {
        return {
          data: {
            user: fallback.data.session.user,
            session: fallback.data.session,
          },
          error: null,
        };
      }

      return {
        data: { user: null, session: null },
        error: error ? new Error(error.message) : new Error('Could not complete GitHub sign-in.'),
      };
    } catch (err) {
      const fallback = await client.auth.getSession().catch(() => ({ data: { session: null } }));
      if (fallback.data.session?.user) {
        return {
          data: {
            user: fallback.data.session.user,
            session: fallback.data.session,
          },
          error: null,
        };
      }
      return {
        data: { user: null, session: null },
        error: err instanceof Error ? err : new Error(String(err || 'OAuth code exchange failed.')),
      };
    } finally {
      setTimeout(() => {
        inflightPkceExchanges.delete(cleanCode);
      }, 5000);
    }
  })();

  inflightPkceExchanges.set(cleanCode, promise);
  return promise;
}

export async function getActiveSupabaseAccessToken(
  forceRefresh = false
): Promise<string | null> {
  if (!supabase) return null;
  try {
    if (forceRefresh) {
      const { data } = await supabase.auth.refreshSession();
      if (data.session?.access_token) {
        return data.session.access_token;
      }
    }
    const { data } = await supabase.auth.getSession();
    const session = data.session;
    if (!session?.access_token) return null;

    // Proactively refresh if token expires within 45 seconds
    const nowSec = Math.floor(Date.now() / 1000);
    if (typeof session.expires_at === 'number' && session.expires_at <= nowSec + 45) {
      const { data: refreshed } = await supabase.auth.refreshSession();
      if (refreshed.session?.access_token) {
        return refreshed.session.access_token;
      }
    }
    return session.access_token;
  } catch {
    return null;
  }
}

export async function getCurrentSupabaseUserSnapshot(): Promise<SupabaseUser | null> {
  if (!supabase) return null;
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.user ?? null;
  } catch {
    return null;
  }
}

export function formatSupabaseAuthError(err: unknown): string {
  const message =
    typeof err === 'object' && err !== null && 'message' in err
      ? String((err as { message?: unknown }).message || '')
      : typeof err === 'string'
      ? err
      : '';

  const lower = message.toLowerCase();

  if (lower.includes('invalid login credentials')) {
    return 'Invalid email or password. Please verify your credentials.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Please verify your email address before signing in. Check your inbox for the confirmation link.';
  }
  if (lower.includes('user already registered') || lower.includes('already been registered')) {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (lower.includes('password should be at least') || lower.includes('weak password')) {
    return 'Password is too weak. Please use at least 8 characters with numbers and symbols.';
  }
  if (
    lower.includes('rate limit') ||
    lower.includes('too many requests') ||
    lower.includes('over_email_send_rate_limit')
  ) {
    return 'Too many authentication requests. Please wait a moment and try again.';
  }
  if (lower.includes('invalid email') || lower.includes('unable to validate email')) {
    return 'Please enter a valid email address.';
  }
  if (lower.includes('same password') || lower.includes('different from the old password')) {
    return 'New password must be different from your current password.';
  }
  if (lower.includes('provider is not enabled') || lower.includes('unsupported provider')) {
    return 'GitHub Sign-In is not yet enabled in Supabase Authentication → Providers → GitHub.';
  }
  if (lower.includes('access_denied') || lower.includes('cancelled') || lower.includes('canceled')) {
    return 'GitHub Sign-In was cancelled before completion. You can try again anytime.';
  }
  if (lower.includes('redirect_uri_mismatch')) {
    return 'GitHub OAuth callback URL mismatch. Verify https://vuhgmnqwlysoeesuecfg.supabase.co/auth/v1/callback is configured in your GitHub OAuth App.';
  }
  if (lower.includes('bad_oauth_state') || lower.includes('code verifier') || lower.includes('invalid flow state')) {
    return 'Your GitHub Sign-In session expired or was opened in a different window. Please try signing in again.';
  }
  if (lower.includes('manual linking') || lower.includes('identity')) {
    return message;
  }
  if (lower.includes('network') || lower.includes('failed to fetch')) {
    return 'Network error while communicating with authentication servers. Check your connection and try again.';
  }
  if (lower.includes('signups not allowed')) {
    return 'Registrations are currently disabled in Supabase Auth settings.';
  }

  return message || 'Authentication failed. Please try again.';
}

/**
 * Provider-agnostic VIZRA Auth User interface backed by Supabase Auth.
 */
export interface VizraAuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
  isAnonymous: boolean;
  providerData: Array<{
    providerId: string;
    uid: string;
    identityId?: string;
    displayName: string | null;
    email: string | null;
    photoURL: string | null;
  }>;
  metadata?: {
    creationTime?: string;
    lastSignInTime?: string;
  };
  authProvider: 'supabase';
  getIdToken: (forceRefresh?: boolean) => Promise<string>;
}

/**
 * Maps a Supabase User + Session into the VIZRA AuthUser contract
 * so existing UI components work seamlessly without redesign.
 */
export function mapSupabaseUserToVizraUser(
  sbUser: SupabaseUser,
  session?: Session | null
): VizraAuthUser {
  const meta = (sbUser.user_metadata || {}) as Record<string, unknown>;
  const displayName =
    (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
    (typeof meta.display_name === 'string' && meta.display_name.trim()) ||
    (typeof meta.name === 'string' && meta.name.trim()) ||
    (typeof meta.user_name === 'string' && meta.user_name.trim()) ||
    (typeof meta.preferred_username === 'string' && meta.preferred_username.trim()) ||
    null;
  const photoURL =
    (typeof meta.avatar_url === 'string' && meta.avatar_url.trim()) ||
    (typeof meta.picture === 'string' && meta.picture.trim()) ||
    null;

  const identities = Array.isArray(sbUser.identities) ? sbUser.identities : [];
  const providerData =
    identities.length > 0
      ? identities.map((identity) => ({
          providerId:
            identity.provider === 'email'
              ? 'password'
              : identity.provider === 'github'
              ? 'github.com'
              : identity.provider === 'google'
              ? 'google.com'
              : identity.provider,
          uid: identity.id || sbUser.id,
          identityId: identity.identity_id,
          displayName,
          email: sbUser.email ?? null,
          photoURL,
        }))
      : [
          {
            providerId:
              sbUser.app_metadata?.provider === 'github'
                ? 'github.com'
                : sbUser.app_metadata?.provider === 'google'
                ? 'google.com'
                : 'password',
            uid: sbUser.id,
            displayName,
            email: sbUser.email ?? null,
            photoURL,
          },
        ];

  return {
    uid: sbUser.id,
    email: sbUser.email ?? null,
    displayName,
    photoURL,
    emailVerified: Boolean(
      !sbUser.is_anonymous && (sbUser.email_confirmed_at || sbUser.confirmed_at)
    ),
    isAnonymous: Boolean(sbUser.is_anonymous),
    providerData,
    metadata: {
      creationTime: sbUser.created_at,
      lastSignInTime: sbUser.last_sign_in_at,
    },
    authProvider: 'supabase',
    getIdToken: async (forceRefresh?: boolean): Promise<string> => {
      const active = await getActiveSupabaseAccessToken(Boolean(forceRefresh));
      return active || session?.access_token || '';
    },
  };
}

export async function supabaseRegisterWithEmail(
  name: string,
  email: string,
  password: string
) {
  const client = getSupabaseClient();
  const cleanName = name.trim();
  const cleanEmail = email.trim().toLowerCase();

  return client.auth.signUp({
    email: cleanEmail,
    password,
    options: {
      emailRedirectTo: getAuthActionRedirectUrl('signup'),
      data: cleanName
        ? {
            full_name: cleanName,
            display_name: cleanName,
          }
        : undefined,
    },
  });
}

export async function supabaseLoginWithEmail(email: string, password: string) {
  const client = getSupabaseClient();
  return client.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
}

export interface GitHubOAuthOptions {
  skipBrowserRedirect?: boolean;
  redirectTo?: string;
}

export async function supabaseLoginWithGitHub(options?: GitHubOAuthOptions) {
  const client = getSupabaseClient();
  const redirectTo = options?.redirectTo || getAuthActionRedirectUrl('oauth');
  return client.auth.signInWithOAuth({
    provider: 'github',
    options: {
      redirectTo,
      skipBrowserRedirect: Boolean(options?.skipBrowserRedirect),
      scopes: 'read:user user:email',
    },
  });
}

export async function supabaseLogout() {
  if (!supabase) return { error: null };
  return supabase.auth.signOut();
}

export async function supabaseRequestPasswordReset(email: string) {
  const client = getSupabaseClient();
  return client.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
    redirectTo: getAuthActionRedirectUrl('recovery'),
  });
}

export async function supabaseUpdatePassword(newPassword: string) {
  const client = getSupabaseClient();
  return client.auth.updateUser({ password: newPassword });
}

export async function supabaseUpdateEmail(newEmail: string) {
  const client = getSupabaseClient();
  return client.auth.updateUser(
    { email: newEmail.trim().toLowerCase() },
    { emailRedirectTo: getAuthActionRedirectUrl('email_change') }
  );
}

export async function supabaseResendConfirmationEmail(email: string) {
  const client = getSupabaseClient();
  return client.auth.resend({
    type: 'signup',
    email: email.trim().toLowerCase(),
    options: {
      emailRedirectTo: getAuthActionRedirectUrl('signup'),
    },
  });
}

export async function supabaseGetUserIdentities(): Promise<UserIdentity[]> {
  const client = getSupabaseClient();
  const { data, error } = await client.auth.getUserIdentities();
  if (error || !data?.identities) return [];
  return data.identities;
}

export async function supabaseLinkGitHubIdentity(options?: GitHubOAuthOptions) {
  const client = getSupabaseClient();
  const redirectTo = options?.redirectTo || getAuthActionRedirectUrl('oauth');
  return client.auth.linkIdentity({
    provider: 'github',
    options: {
      redirectTo,
      skipBrowserRedirect: Boolean(options?.skipBrowserRedirect),
      scopes: 'read:user user:email',
    },
  });
}

export async function supabaseUnlinkIdentity(identity: UserIdentity) {
  const client = getSupabaseClient();
  return client.auth.unlinkIdentity(identity);
}

export type { AuthChangeEvent, Session, SupabaseClient, SupabaseUser, UserIdentity };
