/**
 * VIZRA SUPABASE SERVER-SIDE CLIENT & ADMIN AUTH HELPERS
 *
 * Security boundaries:
 * - Server-side ONLY. Never import this module in frontend browser bundles.
 * - Reads Vercel Marketplace / server environment variables:
 *   SUPABASE_URL, SUPABASE_ANON_KEY / SUPABASE_PUBLISHABLE_KEY,
 *   SUPABASE_SERVICE_ROLE_KEY / SUPABASE_SECRET_KEY, SUPABASE_JWT_SECRET.
 * - Service-role / secret keys never leave the server.
 */

import { createClient, type SupabaseClient, type User as SupabaseUser } from '@supabase/supabase-js';
import { isRealEnvValue } from './config/envConfig';

function readServerEnv(...names: string[]): string | null {
  if (typeof process === 'undefined' || !process.env) return null;
  for (const name of names) {
    const raw = process.env[name];
    if (isRealEnvValue(raw)) {
      return raw!.trim();
    }
  }
  return null;
}

export function getSupabaseServerUrl(): string | null {
  return readServerEnv('SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL', 'VITE_SUPABASE_URL');
}

export function getSupabasePublicServerKey(): string | null {
  return readServerEnv(
    'SUPABASE_PUBLISHABLE_KEY',
    'SUPABASE_ANON_KEY',
    'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
    'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    'VITE_SUPABASE_PUBLISHABLE_KEY',
    'VITE_SUPABASE_ANON_KEY'
  );
}

export function getSupabaseServiceRoleKey(): string | null {
  return readServerEnv('SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEY');
}

export function getSupabaseJwtSecret(): string | null {
  return readServerEnv('SUPABASE_JWT_SECRET');
}

let cachedAdminClient: SupabaseClient | null = null;
let cachedPublicClient: SupabaseClient | null = null;

export interface SupabaseAdminTestAdapter {
  getUserById?: (uid: string) => Promise<SupabaseAdminUserSnapshot | null>;
  getUserByEmail?: (email: string) => Promise<SupabaseAdminUserSnapshot | null>;
  deleteUser?: (uid: string) => Promise<{ ok: boolean; deleted: boolean; reason?: string }>;
  generateLink?: (params: {
    type: 'signup' | 'recovery';
    email: string;
    redirectTo: string;
  }) => Promise<{
    ok: boolean;
    actionUrl?: string;
    code?: 'GENERATED' | 'SERVICE_ROLE_UNAVAILABLE' | 'GENERATION_FAILED';
    error?: string;
  }>;
}

let testAdapter: SupabaseAdminTestAdapter | null = null;

export function setSupabaseAdminTestAdapter(adapter: SupabaseAdminTestAdapter | null): void {
  testAdapter = adapter;
}

/**
 * Returns a server-side Supabase client authenticated with the Service Role / Secret key
 * for administrative operations (user deletion, live user lookup, admin action link generation).
 * Returns null if SUPABASE_SERVICE_ROLE_KEY / SUPABASE_SECRET_KEY is not configured.
 */
export function getSupabaseAdminClient(): SupabaseClient | null {
  const url = getSupabaseServerUrl();
  const serviceKey = getSupabaseServiceRoleKey();
  if (!url || !serviceKey) return null;

  if (!cachedAdminClient) {
    cachedAdminClient = createClient(url, serviceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  }
  return cachedAdminClient;
}

/**
 * Returns a stateless server-side Supabase client using the public anon/publishable key
 * suitable for calling `auth.getUser(jwt)` against Supabase GoTrue `/auth/v1/user`.
 */
export function getSupabasePublicServerClient(): SupabaseClient | null {
  const url = getSupabaseServerUrl();
  const publicKey = getSupabasePublicServerKey() || getSupabaseServiceRoleKey();
  if (!url || !publicKey) return null;

  if (!cachedPublicClient) {
    cachedPublicClient = createClient(url, publicKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  }
  return cachedPublicClient;
}

export function getSupabaseAdminStatus(): {
  urlConfigured: boolean;
  publicKeyConfigured: boolean;
  serviceRoleConfigured: boolean;
  jwtSecretConfigured: boolean;
} {
  return {
    urlConfigured: Boolean(getSupabaseServerUrl()),
    publicKeyConfigured: Boolean(getSupabasePublicServerKey()),
    serviceRoleConfigured: Boolean(getSupabaseServiceRoleKey()),
    jwtSecretConfigured: Boolean(getSupabaseJwtSecret()),
  };
}

export interface SupabaseAdminUserSnapshot {
  checkedViaAdminSdk: boolean;
  serviceRoleUnavailable?: boolean;
  uid?: string;
  email?: string;
  displayName?: string;
  emailVerified?: boolean;
  disabled?: boolean;
  providers?: string[];
  creationTime?: string;
  lastSignInTime?: string;
}

function mapAdminUserSnapshot(user: SupabaseUser): SupabaseAdminUserSnapshot {
  const meta = (user.user_metadata || {}) as Record<string, unknown>;
  const displayName =
    (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
    (typeof meta.display_name === 'string' && meta.display_name.trim()) ||
    (typeof meta.name === 'string' && meta.name.trim()) ||
    undefined;

  const providers = Array.isArray(user.identities)
    ? user.identities.map((i) => i.provider).filter(Boolean)
    : typeof user.app_metadata?.provider === 'string'
    ? [user.app_metadata.provider]
    : [];

  const bannedUntil = (user as { banned_until?: string | null }).banned_until;
  const disabled = Boolean(bannedUntil && Date.parse(bannedUntil) > Date.now());

  return {
    checkedViaAdminSdk: true,
    uid: user.id,
    email: user.email,
    displayName,
    emailVerified: Boolean(
      !user.is_anonymous && (user.email_confirmed_at || user.confirmed_at)
    ),
    disabled,
    providers,
    creationTime: user.created_at,
    lastSignInTime: user.last_sign_in_at,
  };
}

export async function getSupabaseAdminUserById(
  uid: string
): Promise<SupabaseAdminUserSnapshot> {
  if (testAdapter?.getUserById) {
    const mocked = await testAdapter.getUserById(uid);
    return mocked || { checkedViaAdminSdk: true };
  }
  const admin = getSupabaseAdminClient();
  if (!admin) {
    return { checkedViaAdminSdk: false, serviceRoleUnavailable: true };
  }
  try {
    const { data, error } = await admin.auth.admin.getUserById(uid);
    if (error || !data?.user) {
      return { checkedViaAdminSdk: false };
    }
    return mapAdminUserSnapshot(data.user);
  } catch {
    return { checkedViaAdminSdk: false };
  }
}

export async function getSupabaseAdminUserByEmail(
  email: string
): Promise<SupabaseAdminUserSnapshot> {
  if (testAdapter?.getUserByEmail) {
    const mocked = await testAdapter.getUserByEmail(email);
    return mocked || { checkedViaAdminSdk: true };
  }
  const admin = getSupabaseAdminClient();
  if (!admin) {
    return { checkedViaAdminSdk: false, serviceRoleUnavailable: true };
  }
  const cleanEmail = email.trim().toLowerCase();
  try {
    let page = 1;
    const perPage = 200;
    while (page <= 10) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
      if (error || !data?.users?.length) break;
      const match = data.users.find(
        (u) => (u.email || '').trim().toLowerCase() === cleanEmail
      );
      if (match) {
        return mapAdminUserSnapshot(match);
      }
      if (data.users.length < perPage) break;
      page += 1;
    }
    return { checkedViaAdminSdk: true };
  } catch {
    return { checkedViaAdminSdk: false };
  }
}

export async function deleteSupabaseAuthUser(uid: string): Promise<{
  ok: boolean;
  deleted: boolean;
  reason?: string;
}> {
  if (testAdapter?.deleteUser) {
    return testAdapter.deleteUser(uid);
  }
  const admin = getSupabaseAdminClient();
  if (!admin) {
    return {
      ok: false,
      deleted: false,
      reason: 'SUPABASE_SERVICE_ROLE_KEY is not configured on the server.',
    };
  }
  try {
    const { error } = await admin.auth.admin.deleteUser(uid);
    if (error) {
      return {
        ok: false,
        deleted: false,
        reason: error.message || 'Failed to delete Supabase Auth user.',
      };
    }
    return { ok: true, deleted: true };
  } catch (err: any) {
    return {
      ok: false,
      deleted: false,
      reason: err?.message || 'Unexpected error deleting Supabase Auth user.',
    };
  }
}

export async function generateSupabaseActionLink(params: {
  type: 'signup' | 'recovery';
  email: string;
  redirectTo: string;
}): Promise<{
  ok: boolean;
  actionUrl?: string;
  code?: 'GENERATED' | 'SERVICE_ROLE_UNAVAILABLE' | 'GENERATION_FAILED';
  error?: string;
}> {
  if (testAdapter?.generateLink) {
    return testAdapter.generateLink(params);
  }
  const admin = getSupabaseAdminClient();
  if (!admin) {
    return {
      ok: false,
      code: 'SERVICE_ROLE_UNAVAILABLE',
      error: 'SUPABASE_SERVICE_ROLE_KEY is not configured for server-side action link generation.',
    };
  }

  try {
    const { data, error } = await admin.auth.admin.generateLink(
      params.type === 'recovery'
        ? {
            type: 'recovery',
            email: params.email.trim().toLowerCase(),
            options: { redirectTo: params.redirectTo },
          }
        : {
            type: 'magiclink',
            email: params.email.trim().toLowerCase(),
            options: { redirectTo: params.redirectTo },
          }
    );

    if (error || !data?.properties?.action_link) {
      return {
        ok: false,
        code: 'GENERATION_FAILED',
        error: error?.message || 'Failed to generate Supabase action link.',
      };
    }

    return {
      ok: true,
      code: 'GENERATED',
      actionUrl: data.properties.action_link,
    };
  } catch (err: any) {
    return {
      ok: false,
      code: 'GENERATION_FAILED',
      error: err?.message || 'Failed to generate Supabase action link.',
    };
  }
}
