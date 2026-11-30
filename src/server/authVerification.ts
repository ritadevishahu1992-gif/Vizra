/**
 * SERVER-SIDE AUTHENTICATION & SUPABASE JWT VERIFICATION
 *
 * Cryptographically verifies Supabase Auth access tokens (JWTs).
 * Supports:
 * - Asymmetric JWKS verification (ES256 / RS256) from `<SUPABASE_URL>/auth/v1/.well-known/jwks.json`
 * - Symmetric HS256 verification via `SUPABASE_JWT_SECRET` when configured
 * - Live authoritative session verification via `supabase.auth.getUser(token)`
 *
 * Strictly fail-closed: rejects `alg: none`, expired tokens, wrong issuer/audience,
 * invalid signatures, and unverified/forged claims. Never trusts client-supplied UID/email.
 */

import crypto from 'crypto';
import {
  getSupabaseAdminUserById,
  getSupabaseJwtSecret,
  getSupabasePublicServerClient,
  getSupabaseServerUrl,
} from './supabaseAdmin';

export interface SupabaseJwk {
  kid?: string;
  kty: string;
  alg?: string;
  use?: string;
  crv?: string;
  x?: string;
  y?: string;
  n?: string;
  e?: string;
}

let cachedJwks: SupabaseJwk[] = [];
let cachedJwksExpiry = 0;
let testJwksOverride: SupabaseJwk[] | null = null;
let testJwtSecretOverride: string | null = null;

export function setSupabaseJwtKeysOverrideForTests(
  keys: SupabaseJwk[] | null,
  hs256Secret: string | null = null
): void {
  testJwksOverride = keys;
  testJwtSecretOverride = hs256Secret;
}

async function getSupabaseJwks(): Promise<SupabaseJwk[]> {
  if (testJwksOverride) {
    return testJwksOverride;
  }

  const now = Date.now();
  if (cachedJwks.length > 0 && now < cachedJwksExpiry) {
    return cachedJwks;
  }

  const supabaseUrl = getSupabaseServerUrl();
  if (!supabaseUrl) {
    return [];
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    const jwksUrl = `${supabaseUrl.replace(/\/+$/, '')}/auth/v1/.well-known/jwks.json`;
    const res = await fetch(jwksUrl, { signal: controller.signal });
    clearTimeout(timeout);

    if (res.ok) {
      const body = (await res.json()) as { keys?: SupabaseJwk[] };
      if (Array.isArray(body?.keys)) {
        cachedJwks = body.keys;
        const cacheControl = res.headers.get('cache-control');
        const maxAgeMatch = cacheControl?.match(/max-age=(\d+)/);
        const maxAgeSeconds = maxAgeMatch ? parseInt(maxAgeMatch[1], 10) : 600;
        cachedJwksExpiry = now + Math.max(60, maxAgeSeconds) * 1000;
        return cachedJwks;
      }
    }
  } catch (err: any) {
    console.warn('[AuthVerify] Failed to refresh Supabase JWKS:', err?.message || err);
  }

  return cachedJwks;
}

export interface VerifiedAuthEvent {
  valid: boolean;
  uid?: string;
  email?: string;
  displayName?: string;
  emailVerified?: boolean;
  authTime?: number;
  tokenIssuedAt?: number;
  tokenExpiresAt?: number;
  provider?: string;
  providers?: string[];
  adminVerified?: boolean;
  disabled?: boolean;
  error?: string;
}

function verifySignatureWithJwk(
  alg: string,
  signingInput: string,
  signatureBuf: Buffer,
  jwk: SupabaseJwk
): boolean {
  try {
    const publicKey = crypto.createPublicKey({
      key: jwk as crypto.JsonWebKey,
      format: 'jwk',
    });
    const inputBuf = Buffer.from(signingInput, 'utf8');

    if (alg === 'ES256') {
      return crypto.verify(
        'sha256',
        inputBuf,
        { key: publicKey, dsaEncoding: 'ieee-p1363' },
        signatureBuf
      );
    }
    if (alg === 'RS256') {
      return crypto.verify('sha256', inputBuf, publicKey, signatureBuf);
    }
    if (alg === 'EdDSA') {
      return crypto.verify(null, inputBuf, publicKey, signatureBuf);
    }
    return false;
  } catch {
    return false;
  }
}

function verifyHs256Signature(
  signingInput: string,
  signatureBuf: Buffer,
  secret: string
): boolean {
  try {
    const expected = crypto
      .createHmac('sha256', secret)
      .update(signingInput)
      .digest();
    if (expected.length !== signatureBuf.length) {
      return false;
    }
    return crypto.timingSafeEqual(expected, signatureBuf);
  } catch {
    return false;
  }
}

/**
 * Cryptographically verifies a Supabase Auth access token (JWT).
 * 1. Rejects missing/malformed tokens and insecure algorithms (`alg: none`).
 * 2. Validates `exp`, `iat`, `iss` (`<SUPABASE_URL>/auth/v1`), `aud` (`authenticated`), and `sub`.
 * 3. Verifies signature via Supabase JWKS (`ES256` / `RS256`), `SUPABASE_JWT_SECRET` (`HS256`),
 *    or authoritative live `supabase.auth.getUser(token)` verification when required.
 */
export async function verifySupabaseAccessToken(
  token: string,
  options: { checkLiveUserRecord?: boolean } = {}
): Promise<VerifiedAuthEvent> {
  if (!token || typeof token !== 'string') {
    return { valid: false, error: 'Token is missing or not a string' };
  }

  const trimmedToken = token.trim();
  const parts = trimmedToken.split('.');
  if (parts.length !== 3) {
    return {
      valid: false,
      error: 'Malformed JWT: must contain header, payload, and signature',
    };
  }

  try {
    const headerStr = Buffer.from(parts[0], 'base64url').toString('utf8');
    const payloadStr = Buffer.from(parts[1], 'base64url').toString('utf8');
    const header = JSON.parse(headerStr) as { alg?: string; kid?: string; typ?: string };
    const payload = JSON.parse(payloadStr) as Record<string, any>;

    const alg = String(header?.alg || '');
    if (!alg || alg.toLowerCase() === 'none') {
      return { valid: false, error: 'Insecure JWT algorithm rejected.' };
    }
    if (!['ES256', 'RS256', 'HS256', 'EdDSA'].includes(alg)) {
      return { valid: false, error: `Unsupported JWT algorithm: ${alg}` };
    }

    const nowSec = Math.floor(Date.now() / 1000);

    // 1. Validate expiration and issued-at claims
    if (typeof payload.exp !== 'number' || payload.exp < nowSec - 60) {
      return { valid: false, error: 'Session token has expired.' };
    }
    if (typeof payload.iat === 'number' && payload.iat > nowSec + 300) {
      return { valid: false, error: 'Token issued-at time (iat) is in the future.' };
    }

    // 2. Validate issuer against configured Supabase project URL (strictly fail closed)
    const supabaseUrl = getSupabaseServerUrl();
    if (!supabaseUrl) {
      return {
        valid: false,
        error: 'Supabase authentication server URL is not configured.',
      };
    }
    const expectedIssuer = `${supabaseUrl.replace(/\/+$/, '')}/auth/v1`;
    if (payload.iss !== expectedIssuer) {
      return {
        valid: false,
        error: `Issuer mismatch: expected ${expectedIssuer}, got ${payload.iss || 'none'}`,
      };
    }

    // 3. Validate audience claim
    const aud = payload.aud;
    const validAudience =
      aud === 'authenticated' || (Array.isArray(aud) && aud.includes('authenticated'));
    if (!validAudience) {
      return {
        valid: false,
        error: `Audience mismatch: expected authenticated, got ${String(aud)}`,
      };
    }

    // 4. Validate subject (Supabase Auth user UUID)
    if (
      !payload.sub ||
      typeof payload.sub !== 'string' ||
      payload.sub.length > 128 ||
      !/^[a-zA-Z0-9_-]+$/.test(payload.sub)
    ) {
      return { valid: false, error: 'Token missing or invalid subject (sub) claim' };
    }

    const signingInput = `${parts[0]}.${parts[1]}`;
    const signatureBuf = Buffer.from(parts[2], 'base64url');
    let signatureVerified = false;
    let liveUserChecked = false;
    let liveUserData: {
      email?: string;
      emailVerified?: boolean;
      displayName?: string;
      providers?: string[];
      disabled?: boolean;
    } | null = null;

    if (alg === 'HS256') {
      const jwtSecret = testJwtSecretOverride || getSupabaseJwtSecret();
      if (jwtSecret) {
        signatureVerified = verifyHs256Signature(signingInput, signatureBuf, jwtSecret);
        if (!signatureVerified) {
          return { valid: false, error: 'Cryptographic signature verification failed' };
        }
      }
    } else {
      const jwks = await getSupabaseJwks();
      const matchingKey = header.kid
        ? jwks.find((k) => k.kid === header.kid)
        : jwks.length === 1
        ? jwks[0]
        : undefined;

      if (matchingKey) {
        signatureVerified = verifySignatureWithJwk(
          alg,
          signingInput,
          signatureBuf,
          matchingKey
        );
        if (!signatureVerified) {
          return { valid: false, error: 'Cryptographic signature verification failed' };
        }
      } else if (testJwksOverride) {
        return {
          valid: false,
          error: `Public key kid '${header.kid || 'none'}' not recognized`,
        };
      }
    }

    // Fallback or live check via Supabase Auth `/auth/v1/user` when local key wasn't available
    // (or when `checkLiveUserRecord` is explicitly requested)
    if (!signatureVerified || options.checkLiveUserRecord) {
      const publicClient = testJwksOverride || testJwtSecretOverride
        ? null
        : getSupabasePublicServerClient();

      if (publicClient) {
        try {
          const { data, error } = await publicClient.auth.getUser(trimmedToken);
          if (error || !data?.user || data.user.id !== payload.sub) {
            return {
              valid: false,
              error: error?.message || 'Supabase session token is invalid or revoked.',
            };
          }
          signatureVerified = true;
          liveUserChecked = true;
          const u = data.user;
          const meta = (u.user_metadata || {}) as Record<string, unknown>;
          const bannedUntil = (u as { banned_until?: string | null }).banned_until;
          const isDisabled = Boolean(bannedUntil && Date.parse(bannedUntil) > Date.now());
          if (isDisabled) {
            return { valid: false, error: 'Account has been disabled.' };
          }
          liveUserData = {
            email: u.email,
            emailVerified: Boolean(!u.is_anonymous && (u.email_confirmed_at || u.confirmed_at)),
            displayName:
              (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
              (typeof meta.display_name === 'string' && meta.display_name.trim()) ||
              (typeof meta.name === 'string' && meta.name.trim()) ||
              undefined,
            providers: Array.isArray(u.identities)
              ? u.identities.map((i) => i.provider).filter(Boolean)
              : undefined,
            disabled: isDisabled,
          };
        } catch {
          if (!signatureVerified) {
            return {
              valid: false,
              error: 'Unable to verify Supabase token with authentication authority.',
            };
          }
        }
      }

      if (options.checkLiveUserRecord && !liveUserChecked) {
        const adminSnapshot = await getSupabaseAdminUserById(payload.sub);
        if (adminSnapshot.checkedViaAdminSdk) {
          if (adminSnapshot.disabled) {
            return { valid: false, error: 'Account has been disabled.' };
          }
          liveUserChecked = true;
          liveUserData = {
            email: adminSnapshot.email,
            emailVerified: adminSnapshot.emailVerified,
            displayName: adminSnapshot.displayName,
            providers: adminSnapshot.providers,
            disabled: adminSnapshot.disabled,
          };
        }
      }
    }

    if (!signatureVerified) {
      return {
        valid: false,
        error: 'Unable to verify Supabase token signature (JWKS / JWT secret unavailable).',
      };
    }

    const userMeta = (payload.user_metadata || {}) as Record<string, unknown>;
    const appMeta = (payload.app_metadata || {}) as Record<string, unknown>;
    const isAnonymous = payload.is_anonymous === true;

    const jwtDisplayName =
      (typeof userMeta.full_name === 'string' && userMeta.full_name.trim()) ||
      (typeof userMeta.display_name === 'string' && userMeta.display_name.trim()) ||
      (typeof userMeta.name === 'string' && userMeta.name.trim()) ||
      undefined;

    const jwtEmailVerified = Boolean(
      !isAnonymous &&
        (userMeta.email_verified === true ||
          payload.email_verified === true ||
          payload.email_confirmed_at)
    );

    const provider =
      typeof appMeta.provider === 'string' && appMeta.provider.trim()
        ? appMeta.provider.trim()
        : 'email';

    return {
      valid: true,
      uid: payload.sub,
      email:
        liveUserData?.email ||
        (typeof payload.email === 'string' ? payload.email : undefined),
      displayName: liveUserData?.displayName || jwtDisplayName,
      emailVerified:
        liveUserData?.emailVerified !== undefined
          ? liveUserData.emailVerified
          : jwtEmailVerified,
      authTime: payload.iat || nowSec,
      tokenIssuedAt: payload.iat,
      tokenExpiresAt: payload.exp,
      provider,
      providers: liveUserData?.providers || (Array.isArray(appMeta.providers) ? appMeta.providers : [provider]),
      adminVerified: liveUserChecked,
      disabled: liveUserData?.disabled,
    };
  } catch {
    return { valid: false, error: 'Token parsing failed' };
  }
}

/**
 * Extracts a concise device and client summary from User-Agent string.
 */
export function parseDeviceSummary(userAgent?: string): string {
  if (!userAgent) return 'Web Client';
  const ua = userAgent.toLowerCase();
  let os = 'Unknown OS';
  if (ua.includes('iphone')) os = 'iOS (iPhone)';
  else if (ua.includes('ipad')) os = 'iPadOS';
  else if (ua.includes('android')) os = 'Android';
  else if (ua.includes('macintosh') || ua.includes('mac os')) os = 'macOS';
  else if (ua.includes('windows')) os = 'Windows';
  else if (ua.includes('linux')) os = 'Linux';

  let browser = 'Browser';
  if (ua.includes('chrome') && !ua.includes('edg')) browser = 'Chrome';
  else if (ua.includes('safari') && !ua.includes('chrome')) browser = 'Safari';
  else if (ua.includes('firefox')) browser = 'Firefox';
  else if (ua.includes('edg')) browser = 'Edge';

  return `${browser} on ${os}`;
}
