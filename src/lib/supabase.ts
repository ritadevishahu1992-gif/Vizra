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

export const SUPABASE_URL: string =
  readPublicEnv('VITE_SUPABASE_URL') ||
  readPublicEnv('NEXT_PUBLIC_SUPABASE_URL') ||
  readPublicEnv('SUPABASE_URL');

export const SUPABASE_PUBLISHABLE_KEY: string =
  readPublicEnv('VITE_SUPABASE_PUBLISHABLE_KEY') ||
  readPublicEnv('VITE_SUPABASE_ANON_KEY') ||
  readPublicEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY') ||
  readPublicEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY') ||
  readPublicEnv('SUPABASE_PUBLISHABLE_KEY') ||
  readPublicEnv('SUPABASE_ANON_KEY');

export const isSupabaseConfigured: boolean = Boolean(
  SUPABASE_URL &&
    SUPABASE_PUBLISHABLE_KEY &&
    /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(SUPABASE_URL)
);

export const SUPABASE_AUTH_STORAGE_KEY = 'vizra_supabase_auth_session_v1';

let singletonClient: SupabaseClient | null = null;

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
    return 'Google sign-in provider is not yet enabled in Supabase Authentication → Providers.';
  }
  if (lower.includes('manual linking') || lower.includes('identity')) {
    return message;
  }
  if (lower.includes('network') || lower.includes('failed to fetch')) {
    return 'Network error while communicating with authentication servers. Check your connection and try again.';
  }
  if (lower.includes('signups not allowed')) {
    return 'Email registrations are currently disabled in Supabase Auth settings.';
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
              sbUser.app_metadata?.provider === 'google' ? 'google.com' : 'password',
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

export async function supabaseLoginWithGoogle() {
  const client = getSupabaseClient();
  return client.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: getAuthActionRedirectUrl('oauth'),
      queryParams: {
        access_type: 'offline',
        prompt: 'select_account',
      },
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

export async function supabaseLinkGoogleIdentity() {
  const client = getSupabaseClient();
  return client.auth.linkIdentity({
    provider: 'google',
    options: {
      redirectTo: getAuthActionRedirectUrl('oauth'),
      queryParams: {
        prompt: 'select_account',
      },
    },
  });
}

export async function supabaseUnlinkIdentity(identity: UserIdentity) {
  const client = getSupabaseClient();
  return client.auth.unlinkIdentity(identity);
}

export type { AuthChangeEvent, Session, SupabaseClient, SupabaseUser, UserIdentity };
