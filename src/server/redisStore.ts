import crypto from 'crypto';
import type { Store as ExpressRateLimitStore, Options as RateLimitOptions, IncrementResponse } from 'express-rate-limit';
import { getSessionHashSecret, getSessionHashSecretKeys, isRealEnvValue } from './config/envConfig';

export interface UpstashConfig {
  url: string;
  token: string;
}

export function resolveUpstashRedisConfig(): UpstashConfig | null {
  const rawUrl = process.env.UPSTASH_REDIS_REST_URL;
  const rawToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!isRealEnvValue(rawUrl) || !isRealEnvValue(rawToken)) {
    return null;
  }
  const url = rawUrl!.trim().replace(/\/+$/, '');
  const token = rawToken!.trim();
  if (!/^https:\/\//i.test(url)) {
    return null;
  }
  return { url, token };
}

export function isUpstashRedisConfigured(): boolean {
  return resolveUpstashRedisConfig() !== null;
}

interface UpstashPipelineResult {
  result?: any;
  error?: string;
}

export async function upstashPipeline(
  commands: Array<Array<string | number>>,
  timeoutMs = 1500
): Promise<UpstashPipelineResult[] | null> {
  const cfg = resolveUpstashRedisConfig();
  if (!cfg || commands.length === 0) return null;

  try {
    const res = await fetch(`${cfg.url}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(commands),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data) ? (data as UpstashPipelineResult[]) : null;
  } catch {
    return null;
  }
}

export async function upstashGetJson<T>(key: string): Promise<T | null> {
  const res = await upstashPipeline([['GET', key]]);
  const raw = res?.[0]?.result;
  if (typeof raw !== 'string' || !raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function upstashSetJson(key: string, value: unknown, ttlMs?: number): Promise<boolean> {
  const serialized = JSON.stringify(value);
  const cmd: Array<string | number> =
    typeof ttlMs === 'number' && ttlMs > 0
      ? ['SET', key, serialized, 'PX', Math.max(1000, Math.round(ttlMs))]
      : ['SET', key, serialized];
  const res = await upstashPipeline([cmd]);
  return Boolean(res && !res[0]?.error);
}

export async function upstashDelete(key: string): Promise<boolean> {
  const res = await upstashPipeline([['DEL', key]]);
  return Boolean(res && !res[0]?.error);
}

/**
 * Atomically consumes a single-use JSON payload in Redis via GETDEL (preventing replay races
 * across concurrent Vercel serverless instances).
 */
export async function upstashConsumeSingleUseJson<T>(key: string): Promise<T | null> {
  const res = await upstashPipeline([['GETDEL', key]]);
  const raw = res?.[0]?.result;
  if (typeof raw !== 'string' || !raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/**
 * Distributed atomic sliding-window rate check backed by Upstash Redis ZSET.
 * Returns null if Upstash is unconfigured or unreachable so callers can cleanly
 * fall back to local sliding-window enforcement without breaking availability.
 */
export async function distributedSlidingWindowCheck(params: {
  name: string;
  key: string;
  windowMs: number;
  maxRequests: number;
}): Promise<{
  allowed: boolean;
  remaining: number;
  limit: number;
  resetMs: number;
} | null> {
  const cfg = resolveUpstashRedisConfig();
  if (!cfg) return null;

  const now = Date.now();
  const windowStart = now - params.windowMs;
  const redisKey = `vizra:rl:${params.name}:${params.key}`;
  const member = `${now}:${crypto.randomBytes(6).toString('hex')}`;

  const res = await upstashPipeline([
    ['ZREMRANGEBYSCORE', redisKey, 0, windowStart],
    ['ZADD', redisKey, now, member],
    ['ZCARD', redisKey],
    ['PEXPIRE', redisKey, params.windowMs],
  ]);

  if (!res || res.some((item) => item?.error)) {
    return null;
  }

  const count = Number(res[2]?.result ?? 0);
  if (!Number.isFinite(count)) return null;

  if (count > params.maxRequests) {
    // Do not let rejected spam fill future sliding-window capacity
    void upstashPipeline([['ZREM', redisKey, member]]);
    return {
      allowed: false,
      remaining: 0,
      limit: params.maxRequests,
      resetMs: Math.min(params.windowMs, 15_000),
    };
  }

  return {
    allowed: true,
    remaining: Math.max(0, params.maxRequests - count),
    limit: params.maxRequests,
    resetMs: params.windowMs,
  };
}

/**
 * Express-rate-limit v8 compatible distributed Store backed by Upstash Redis REST
 * with automatic local MemoryStore fallback when Upstash is not configured.
 */
export function createDistributedExpressRateLimitStore(prefix: string): ExpressRateLimitStore {
  let windowMs = 60_000;
  const localBuckets = new Map<string, { totalHits: number; resetTimeMs: number }>();

  const localIncrement = (key: string): IncrementResponse => {
    const now = Date.now();
    const existing = localBuckets.get(key);
    if (!existing || existing.resetTimeMs <= now) {
      const resetTimeMs = now + windowMs;
      localBuckets.set(key, { totalHits: 1, resetTimeMs });
      if (localBuckets.size > 5000) {
        for (const [k, v] of localBuckets.entries()) {
          if (v.resetTimeMs <= now) localBuckets.delete(k);
        }
      }
      return { totalHits: 1, resetTime: new Date(resetTimeMs) };
    }
    existing.totalHits += 1;
    return { totalHits: existing.totalHits, resetTime: new Date(existing.resetTimeMs) };
  };

  return {
    init(options: RateLimitOptions) {
      windowMs = options.windowMs;
    },
    async increment(key: string): Promise<IncrementResponse> {
      const cfg = resolveUpstashRedisConfig();
      if (!cfg) {
        return localIncrement(key);
      }
      const bucket = Math.floor(Date.now() / windowMs);
      const redisKey = `vizra:erl:${prefix}:${bucket}:${key}`;
      const res = await upstashPipeline([
        ['INCR', redisKey],
        ['PTTL', redisKey],
      ]);
      if (!res || res[0]?.error) {
        return localIncrement(key);
      }
      const totalHits = Number(res[0]?.result ?? 1);
      let pttl = Number(res[1]?.result ?? -1);
      if (pttl < 0) {
        pttl = windowMs;
        void upstashPipeline([['PEXPIRE', redisKey, windowMs]]);
      }
      return {
        totalHits: Number.isFinite(totalHits) ? totalHits : 1,
        resetTime: new Date(Date.now() + Math.max(1000, pttl)),
      };
    },
    async decrement(key: string): Promise<void> {
      const cfg = resolveUpstashRedisConfig();
      if (!cfg) {
        const existing = localBuckets.get(key);
        if (existing && existing.totalHits > 0) existing.totalHits -= 1;
        return;
      }
      const bucket = Math.floor(Date.now() / windowMs);
      await upstashPipeline([['DECR', `vizra:erl:${prefix}:${bucket}:${key}`]]);
    },
    async resetKey(key: string): Promise<void> {
      localBuckets.delete(key);
      const cfg = resolveUpstashRedisConfig();
      if (cfg) {
        const bucket = Math.floor(Date.now() / windowMs);
        await upstashPipeline([['DEL', `vizra:erl:${prefix}:${bucket}:${key}`]]);
      }
    },
  };
}

// ============================================================================
// HMAC-SIGNED CAPABILITY TOKENS (STATELESS OWNERSHIP PROOF ACROSS INSTANCES)
// ============================================================================

interface CapabilityClaims {
  sc: string;
  sub: string;
  exp: number;
}

export function signCapabilityToken(scope: string, subject: string, ttlMs = 30 * 24 * 60 * 60 * 1000): string {
  const claims: CapabilityClaims = {
    sc: scope,
    sub: subject,
    exp: Date.now() + ttlMs,
  };
  const payloadB64 = Buffer.from(JSON.stringify(claims), 'utf8').toString('base64url');
  const secret = getSessionHashSecret().secret;
  const sigB64 = crypto
    .createHmac('sha256', secret)
    .update(`cap:v1:${payloadB64}`)
    .digest('base64url');
  return `v1.${payloadB64}.${sigB64}`;
}

export function verifyCapabilityToken(
  token: string | undefined | null,
  expectedScope: string,
  expectedSubject?: string
): { valid: boolean; subject?: string; scope?: string } {
  if (typeof token !== 'string') return { valid: false };
  const parts = token.trim().split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') return { valid: false };
  const [, payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return { valid: false };

  const { primary, previous } = getSessionHashSecretKeys();
  const candidateSecrets = [primary.secret, ...previous];

  let sigValid = false;
  const providedSigBuf = Buffer.from(sigB64);
  for (const secret of candidateSecrets) {
    const expectedSig = crypto
      .createHmac('sha256', secret)
      .update(`cap:v1:${payloadB64}`)
      .digest('base64url');
    const expectedBuf = Buffer.from(expectedSig);
    if (expectedBuf.length === providedSigBuf.length && crypto.timingSafeEqual(expectedBuf, providedSigBuf)) {
      sigValid = true;
      break;
    }
  }
  if (!sigValid) return { valid: false };

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as CapabilityClaims;
    if (
      !parsed ||
      typeof parsed.sc !== 'string' ||
      typeof parsed.sub !== 'string' ||
      typeof parsed.exp !== 'number'
    ) {
      return { valid: false };
    }
    if (parsed.sc !== expectedScope) return { valid: false };
    if (Date.now() > parsed.exp) return { valid: false };
    if (expectedSubject && parsed.sub !== expectedSubject) return { valid: false };
    return { valid: true, subject: parsed.sub, scope: parsed.sc };
  } catch {
    return { valid: false };
  }
}

export function parseCookiesFromHeader(cookieHeader: string | string[] | undefined): Record<string, string> {
  const raw = Array.isArray(cookieHeader) ? cookieHeader.join('; ') : cookieHeader || '';
  const out: Record<string, string> = {};
  if (!raw) return out;
  for (const segment of raw.split(';')) {
    const idx = segment.indexOf('=');
    if (idx <= 0) continue;
    const key = segment.slice(0, idx).trim();
    const val = segment.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}
