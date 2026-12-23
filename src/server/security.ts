import { Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import dns from 'dns';
import http from 'http';
import https from 'https';
import net from 'net';
import crypto from 'crypto';
import { SITE_HOST } from '../config/siteConfig';
import { verifySupabaseAccessToken } from './authVerification';
import {
  getConfiguredAdminKey,
  getAdminAllowlistEmails,
  getCronSecret,
  getSessionHashSecret,
  getSessionHashSecretKeys,
  isProductionEnv,
} from './config/envConfig';
export { isProductionEnv };
import { recordRateLimitHit } from './observability';
import {
  createDistributedExpressRateLimitStore,
  distributedSlidingWindowCheck,
  isUpstashRedisConfigured,
  upstashDelete,
  upstashGetJson,
  upstashSetJson,
} from './redisStore';

// ============================================================================
// 1. SSRF PROTECTION FOR EXTERNAL URLS & IMAGES
// ============================================================================

function parseIpv4Octets(ip: string): [number, number, number, number] | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  const nums = parts.map((p) => (/^\d+$/.test(p) ? Number(p) : -1));
  if (nums.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
  return [nums[0], nums[1], nums[2], nums[3]];
}

function isPrivateOrReservedIpv4Octets(o: [number, number, number, number]): boolean {
  const [a, b, c] = o;
  // 0.0.0.0/8 (Current network)
  if (a === 0) return true;
  // 10.0.0.0/8 (Private Class A)
  if (a === 10) return true;
  // 100.64.0.0/10 (Carrier-Grade NAT RFC 6598)
  if (a === 100 && b >= 64 && b <= 127) return true;
  // 127.0.0.0/8 (Loopback)
  if (a === 127) return true;
  // 169.254.0.0/16 (Link-Local & Cloud Metadata 169.254.169.254)
  if (a === 169 && b === 254) return true;
  // 172.16.0.0/12 (Private Class B)
  if (a === 172 && b >= 16 && b <= 31) return true;
  // 192.0.0.0/24 (IETF Protocol Assignments)
  if (a === 192 && b === 0 && c === 0) return true;
  // 192.0.2.0/24 (TEST-NET-1)
  if (a === 192 && b === 0 && c === 2) return true;
  // 192.88.99.0/24 (6to4 Relay Anycast)
  if (a === 192 && b === 88 && c === 99) return true;
  // 192.168.0.0/16 (Private Class C)
  if (a === 192 && b === 168) return true;
  // 198.18.0.0/15 (Benchmarking)
  if (a === 198 && (b === 18 || b === 19)) return true;
  // 198.51.100.0/24 (TEST-NET-2)
  if (a === 198 && b === 51 && c === 100) return true;
  // 203.0.113.0/24 (TEST-NET-3)
  if (a === 203 && b === 0 && c === 113) return true;
  // 224.0.0.0/4 (Multicast) & 240.0.0.0/4 (Reserved / Broadcast 255.255.255.255)
  if (a >= 224) return true;
  return false;
}

/**
 * Checks whether an IPv4 or IPv6 address is in a private, loopback, link-local,
 * CGNAT, multicast, or cloud metadata IP range (e.g., AWS/GCP 169.254.169.254).
 */
export function isPrivateOrReservedIP(rawIp: string): boolean {
  if (typeof rawIp !== 'string') return true;
  let ip = rawIp.trim().toLowerCase();
  if (ip.startsWith('[') && ip.endsWith(']')) {
    ip = ip.slice(1, -1);
  }
  const zoneIdx = ip.indexOf('%');
  if (zoneIdx !== -1) {
    ip = ip.slice(0, zoneIdx);
  }
  if (!ip) return true;

  // IPv4 direct check
  const octets = parseIpv4Octets(ip);
  if (octets) {
    return isPrivateOrReservedIpv4Octets(octets);
  }

  // Normalize IPv6 compressed groups when possible
  if (net.isIPv6(ip)) {
    // IPv4-mapped IPv6 dotted form: ::ffff:127.0.0.1 or 0:0:0:0:0:ffff:127.0.0.1
    const dottedMapped = ip.match(/^(?:::ffff:|(?:0+:){5}ffff:)(\d+\.\d+\.\d+\.\d+)$/i);
    if (dottedMapped) {
      return isPrivateOrReservedIP(dottedMapped[1]);
    }
    // IPv4-mapped IPv6 hex form: ::ffff:7f00:1 or ::ffff:a9fe:a9fe
    const hexMapped = ip.match(/^(?:::ffff:|(?:0+:){5}ffff:)([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i);
    if (hexMapped) {
      const hi = parseInt(hexMapped[1], 16);
      const lo = parseInt(hexMapped[2], 16);
      const v4: [number, number, number, number] = [
        (hi >> 8) & 0xff,
        hi & 0xff,
        (lo >> 8) & 0xff,
        lo & 0xff,
      ];
      return isPrivateOrReservedIpv4Octets(v4);
    }

    // Strip leading zero compression checks via full expansion
    const halves = ip.split('::');
    if (halves.length <= 2) {
      const left = halves[0] ? halves[0].split(':').filter(Boolean) : [];
      const right = halves.length === 2 && halves[1] ? halves[1].split(':').filter(Boolean) : [];
      const missing = 8 - (left.length + right.length);
      if (missing >= 0) {
        const groups = [
          ...left,
          ...Array(missing).fill('0'),
          ...right,
        ].map((g) => parseInt(g, 16) || 0);

        if (groups.length === 8) {
          const isAllZero = groups.every((g) => g === 0);
          // Unspecified (::)
          if (isAllZero) return true;
          // Loopback (::1)
          if (groups.slice(0, 7).every((g) => g === 0) && groups[7] === 1) return true;
          // IPv4-compatible IPv6 (::w.x.y.z / ::x:y)
          if (groups.slice(0, 6).every((g) => g === 0)) {
            const v4: [number, number, number, number] = [
              (groups[6] >> 8) & 0xff,
              groups[6] & 0xff,
              (groups[7] >> 8) & 0xff,
              groups[7] & 0xff,
            ];
            return isPrivateOrReservedIpv4Octets(v4);
          }
          // Link-local (fe80::/10)
          if ((groups[0] & 0xffc0) === 0xfe80) return true;
          // Deprecated site-local (fec0::/10)
          if ((groups[0] & 0xffc0) === 0xfec0) return true;
          // Unique Local Address (fc00::/7)
          if ((groups[0] & 0xfe00) === 0xfc00) return true;
          // Multicast (ff00::/8)
          if ((groups[0] & 0xff00) === 0xff00) return true;
          // Discard-Only (100::/64)
          if (groups[0] === 0x0100 && groups[1] === 0 && groups[2] === 0 && groups[3] === 0) return true;
          // Documentation (2001:db8::/32)
          if (groups[0] === 0x2001 && groups[1] === 0x0db8) return true;
          // NAT64 well-known prefix (64:ff9b::/96) & local-use (64:ff9b:1::/48)
          if (groups[0] === 0x0064 && groups[1] === 0xff9b) return true;
        }
      }
    }
    return false;
  }

  // Non-IP string or unknown format inside IP checker
  return false;
}

/**
 * Validates an external URL for SSRF vulnerabilities before fetching.
 * Validates protocol, credentials, hostname, and resolves DNS to verify every IP is public.
 */
export async function validateExternalUrlForSSRF(rawUrl: string): Promise<{
  safe: boolean;
  reason?: string;
  resolvedIp?: string;
  family?: 4 | 6;
  hostname?: string;
}> {
  try {
    const parsed = new URL(rawUrl);

    // Only allow HTTP and HTTPS protocols
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { safe: false, reason: `Forbidden protocol: ${parsed.protocol}` };
    }

    // Reject embedded credentials (userinfo smuggling)
    if (parsed.username || parsed.password) {
      return { safe: false, reason: 'URL credentials (userinfo) are forbidden.' };
    }

    const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');

    // Block common internal/local hostnames
    if (
      !hostname ||
      hostname === 'localhost' ||
      hostname.endsWith('.localhost') ||
      hostname.endsWith('.local') ||
      hostname.endsWith('.internal') ||
      hostname.endsWith('.lan') ||
      hostname.endsWith('.cluster.local') ||
      hostname.endsWith('.home.arpa') ||
      hostname.includes('metadata.google') ||
      hostname.includes('metadata.aws') ||
      hostname === '169.254.169.254'
    ) {
      return { safe: false, reason: `Forbidden host: ${hostname}` };
    }

    // If hostname is already an IP literal, validate it directly before DNS lookup
    const ipLiteralVersion = net.isIP(hostname);
    if (ipLiteralVersion === 4 || ipLiteralVersion === 6) {
      if (isPrivateOrReservedIP(hostname)) {
        return {
          safe: false,
          reason: `Resolved to private or metadata IP: ${hostname}`,
          resolvedIp: hostname,
        };
      }
      return {
        safe: true,
        resolvedIp: hostname,
        family: ipLiteralVersion,
        hostname,
      };
    }

    // Resolve DNS to verify destination IPs
    const lookupResult = await dns.promises.lookup(hostname, { all: true });
    if (!lookupResult || lookupResult.length === 0) {
      return { safe: false, reason: 'DNS lookup failed: host does not resolve' };
    }

    // Check EVERY resolved IP address (reject dual-stack / DNS round-robin tricks containing private IPs)
    for (const record of lookupResult) {
      if (isPrivateOrReservedIP(record.address)) {
        return {
          safe: false,
          reason: `Resolved to private or metadata IP: ${record.address}`,
          resolvedIp: record.address,
        };
      }
    }

    const first = lookupResult[0];
    return {
      safe: true,
      resolvedIp: first.address,
      family: first.family === 6 ? 6 : 4,
      hostname,
    };
  } catch (err: any) {
    return { safe: false, reason: `Invalid URL format or DNS error: ${err.message}` };
  }
}

export interface SafeExternalFetchResponse {
  ok: boolean;
  status: number;
  headers: Record<string, string>;
  body: Buffer;
  finalUrl: string;
}

/**
 * SSRF-hardened external HTTP/HTTPS fetch that pins the TCP socket to the pre-validated
 * public IP returned by validateExternalUrlForSSRF (eliminating DNS rebinding TOCTOU),
 * prevents silent redirects to internal targets, and enforces size/timeout limits.
 */
export async function safeFetchExternalUrl(
  rawUrl: string,
  options?: {
    method?: 'GET' | 'HEAD' | 'POST';
    headers?: Record<string, string>;
    body?: string | Buffer;
    timeoutMs?: number;
    maxBytes?: number;
    maxRedirects?: number;
  }
): Promise<SafeExternalFetchResponse> {
  const maxRedirects = Math.max(0, Math.min(3, options?.maxRedirects ?? 0));
  const timeoutMs = Math.max(500, Math.min(20_000, options?.timeoutMs ?? 5000));
  const maxBytes = Math.max(1024, Math.min(25 * 1024 * 1024, options?.maxBytes ?? 10 * 1024 * 1024));

  let currentUrl = rawUrl;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const check = await validateExternalUrlForSSRF(currentUrl);
    if (!check.safe || !check.resolvedIp) {
      throw new Error(`SSRF_BLOCKED: ${check.reason || 'Unsafe external URL'}`);
    }

    const parsed = new URL(currentUrl);
    const pinnedIp = check.resolvedIp;
    const pinnedFamily: 4 | 6 = check.family || (net.isIPv6(pinnedIp) ? 6 : 4);
    const transport = parsed.protocol === 'https:' ? https : http;

    const response = await new Promise<{
      status: number;
      headers: Record<string, string>;
      body: Buffer;
    }>((resolve, reject) => {
      const reqHeaders: Record<string, string> = {
        ...(options?.headers || {}),
        Host: parsed.host,
      };
      const reqBody = hop === 0 ? options?.body : undefined;
      if (reqBody !== undefined && !reqHeaders['Content-Length'] && !reqHeaders['content-length']) {
        reqHeaders['Content-Length'] = String(Buffer.byteLength(reqBody));
      }

      const req = transport.request(
        {
          protocol: parsed.protocol,
          hostname: parsed.hostname,
          port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
          path: `${parsed.pathname}${parsed.search}`,
          method: hop === 0 ? options?.method || 'GET' : 'GET',
          headers: reqHeaders,
          servername: parsed.protocol === 'https:' && !net.isIP(parsed.hostname) ? parsed.hostname : undefined,
          lookup: (_hostname, lookupOpts, cb) => {
            if (typeof lookupOpts === 'function') {
              (lookupOpts as any)(null, pinnedIp, pinnedFamily);
              return;
            }
            if ((lookupOpts as any)?.all) {
              (cb as any)(null, [{ address: pinnedIp, family: pinnedFamily }]);
              return;
            }
            (cb as any)(null, pinnedIp, pinnedFamily);
          },
          timeout: timeoutMs,
        },
        (res) => {
          const chunks: Buffer[] = [];
          let receivedBytes = 0;
          const flatHeaders: Record<string, string> = {};
          for (const [k, v] of Object.entries(res.headers)) {
            if (typeof v === 'string') flatHeaders[k.toLowerCase()] = v;
            else if (Array.isArray(v)) flatHeaders[k.toLowerCase()] = v.join(', ');
          }

          res.on('data', (chunk: Buffer) => {
            receivedBytes += chunk.length;
            if (receivedBytes > maxBytes) {
              req.destroy(new Error('RESPONSE_SIZE_LIMIT_EXCEEDED'));
              return;
            }
            chunks.push(chunk);
          });
          res.on('end', () => {
            resolve({
              status: res.statusCode || 0,
              headers: flatHeaders,
              body: Buffer.concat(chunks),
            });
          });
          res.on('error', reject);
        }
      );

      req.on('timeout', () => {
        req.destroy(new Error('EXTERNAL_FETCH_TIMEOUT'));
      });
      req.on('error', reject);
      if (reqBody !== undefined) req.write(reqBody);
      req.end();
    });

    if (response.status >= 300 && response.status < 400 && response.headers.location) {
      if (hop >= maxRedirects) {
        throw new Error('SSRF_REDIRECT_BLOCKED: External redirects are not allowed.');
      }
      currentUrl = new URL(response.headers.location, parsed).toString();
      continue;
    }

    return {
      ok: response.status >= 200 && response.status < 300,
      status: response.status,
      headers: response.headers,
      body: response.body,
      finalUrl: currentUrl,
    };
  }

  throw new Error('SSRF_REDIRECT_BLOCKED');
}

// ============================================================================
// 2. RATE LIMITER (SLIDING WINDOW ALGORITHM)
// ============================================================================

interface RateLimitRecord {
  timestamps: number[];
}

export class SlidingWindowRateLimiter {
  private store = new Map<string, RateLimitRecord>();
  private readonly windowMs: number;
  private readonly maxRequests: number;
  private readonly name: string;

  constructor(options: { windowMs: number; max: number; name?: string }) {
    this.windowMs = options.windowMs;
    this.maxRequests = options.max;
    this.name = options.name || 'default';

    // Periodically clean up stale entries every 5 minutes
    setInterval(() => this.cleanup(), 5 * 60 * 1000).unref();
  }

  public check(key: string): {
    allowed: boolean;
    remaining: number;
    limit: number;
    resetMs: number;
  } {
    const now = Date.now();
    const windowStart = now - this.windowMs;

    let record = this.store.get(key);
    if (!record) {
      record = { timestamps: [] };
      this.store.set(key, record);
    }

    // Filter out timestamps outside the sliding window
    record.timestamps = record.timestamps.filter((t) => t > windowStart);

    if (record.timestamps.length >= this.maxRequests) {
      const oldest = record.timestamps[0];
      const resetMs = Math.max(0, oldest + this.windowMs - now);
      return {
        allowed: false,
        remaining: 0,
        limit: this.maxRequests,
        resetMs,
      };
    }

    record.timestamps.push(now);
    const remaining = this.maxRequests - record.timestamps.length;
    const resetMs = this.windowMs;

    return {
      allowed: true,
      remaining,
      limit: this.maxRequests,
      resetMs,
    };
  }

  private cleanup(): void {
    const now = Date.now();
    const windowStart = now - this.windowMs;
    for (const [key, record] of this.store.entries()) {
      record.timestamps = record.timestamps.filter((t) => t > windowStart);
      if (record.timestamps.length === 0) {
        this.store.delete(key);
      }
    }
  }

  public async checkAsync(key: string, maxOverride?: number): Promise<{
    allowed: boolean;
    remaining: number;
    limit: number;
    resetMs: number;
  }> {
    const effectiveMax = maxOverride ?? this.maxRequests;
    if (isUpstashRedisConfigured()) {
      const distributed = await distributedSlidingWindowCheck({
        name: this.name,
        key,
        windowMs: this.windowMs,
        maxRequests: effectiveMax,
      });
      if (distributed) {
        return distributed;
      }
    }

    if (maxOverride === undefined) {
      return this.check(key);
    }

    const now = Date.now();
    const windowStart = now - this.windowMs;
    let record = this.store.get(key);
    if (!record) {
      record = { timestamps: [] };
      this.store.set(key, record);
    }
    record.timestamps = record.timestamps.filter((t) => t > windowStart);
    if (record.timestamps.length >= effectiveMax) {
      const oldest = record.timestamps[0];
      return {
        allowed: false,
        remaining: 0,
        limit: effectiveMax,
        resetMs: Math.max(1000, oldest + this.windowMs - now),
      };
    }
    record.timestamps.push(now);
    return {
      allowed: true,
      remaining: effectiveMax - record.timestamps.length,
      limit: effectiveMax,
      resetMs: this.windowMs,
    };
  }

  public getMiddleware(options?: { sharedIpMultiplier?: number }) {
    const sharedIpMultiplier = Math.max(1, Math.min(4, options?.sharedIpMultiplier ?? 3));
    return (req: Request, res: Response, next: NextFunction): void => {
      void (async () => {
        const rawIp = getTrustedClientIp(req);
        const rawClientId =
          typeof req.headers['x-vizra-client-id'] === 'string'
            ? req.headers['x-vizra-client-id'].trim()
            : '';
        const hasValidClientId = /^[a-z0-9_-]{12,64}$/i.test(rawClientId);

        const primaryKey = hasValidClientId ? `cid:${rawClientId}` : `ip:${rawIp}`;
        const result = await this.checkAsync(primaryKey);

        let blocked = !result.allowed;
        let effectiveResetMs = result.resetMs;

        // Always enforce a strict IP-level ceiling even when rotating X-Vizra-Client-Id headers
        if (!blocked && hasValidClientId) {
          const ipCeilingMax = this.maxRequests * sharedIpMultiplier;
          const ipResult = await this.checkAsync(`nat_ip:${rawIp}`, ipCeilingMax);
          if (!ipResult.allowed) {
            blocked = true;
            effectiveResetMs = Math.max(1000, ipResult.resetMs);
          }
        }

        res.setHeader('X-RateLimit-Limit', result.limit.toString());
        res.setHeader('X-RateLimit-Remaining', result.remaining.toString());
        res.setHeader('X-RateLimit-Reset', Math.ceil(effectiveResetMs / 1000).toString());

        if (blocked) {
          const retryAfterSeconds = Math.max(1, Math.ceil(effectiveResetMs / 1000));
          recordRateLimitHit();
          res.setHeader('Retry-After', String(retryAfterSeconds));
          res.status(429).json({
            error: {
              code: 'RATE_LIMIT_EXCEEDED',
              category: 'RATE_LIMIT_EXCEEDED',
              message: `Too many requests for ${this.name}. Please wait ${retryAfterSeconds} seconds before trying again.`,
              retryAfterSeconds,
              retryable: true,
            },
            retryAfterSec: retryAfterSeconds,
          });
          return;
        }

        next();
      })().catch(next);
    };
  }
}

// Preset rate limiters
export const chatRateLimiter = new SlidingWindowRateLimiter({
  windowMs: 60 * 1000,
  max: 60,
  name: 'chat',
});

export const guestChatRateLimiter = new SlidingWindowRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 25,
  name: 'guest_chat',
});

export const scienceRateLimiter = new SlidingWindowRateLimiter({
  windowMs: 60 * 1000,
  max: 60,
  name: 'science',
});

export const musicRateLimiter = new SlidingWindowRateLimiter({
  windowMs: 60 * 1000,
  max: 15,
  name: 'music',
});

export const adminRateLimiter = new SlidingWindowRateLimiter({
  windowMs: 60 * 1000,
  max: 20,
  name: 'admin',
});

export const ragRateLimiter = new SlidingWindowRateLimiter({
  windowMs: 60 * 1000,
  max: 45,
  name: 'rag',
});

export const generalApiRateLimiter = new SlidingWindowRateLimiter({
  windowMs: 60 * 1000,
  max: 60,
  name: 'api',
});

export const contactRateLimiter = new SlidingWindowRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  name: 'contact',
});

export const feedbackRateLimiter = new SlidingWindowRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 20,
  name: 'feedback',
});

export const accountDeletionRateLimiter = new SlidingWindowRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 5,
  name: 'account_deletion',
});

export const wsConnectionLimiter = new SlidingWindowRateLimiter({
  windowMs: 60 * 1000,
  max: 15,
  name: 'ws_live',
});

/**
 * Global express-rate-limit middleware protecting all public-facing /api/* routes
 * against automated abuse, scraping, and volumetric request floods.
 * Keyed strictly by trusted IP + backed by Upstash Redis when configured so attackers
 * cannot bypass IP ceilings by rotating X-Vizra-Client-Id headers.
 */
export const publicApiRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute window
  limit: 240, // 240 requests per minute per trusted IP across /api/*
  standardHeaders: 'draft-7',
  legacyHeaders: true,
  validate: false,
  store: createDistributedExpressRateLimitStore('public-api'),
  keyGenerator: (req: Request) => `ip:${getTrustedClientIp(req)}`,
  handler: (_req: Request, res: Response) => {
    recordRateLimitHit();
    res.setHeader('Retry-After', '15');
    res.status(429).json({
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        category: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many API requests from this client. Please wait a moment and try again.',
        retryAfterSeconds: 15,
        retryable: true,
      },
      retryAfterSec: 15,
    });
  },
});

/**
 * Strict express-rate-limit middleware protecting authentication and administrative
 * endpoints (/api/auth/*, /api/seo-diagnostics/*) against credential and passkey brute-force attempts.
 */
export const authBruteForceRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minute window
  limit: 30, // 30 attempts per 15 minutes per trusted IP
  standardHeaders: 'draft-7',
  legacyHeaders: true,
  validate: false,
  store: createDistributedExpressRateLimitStore('auth-bf'),
  keyGenerator: (req: Request) => `auth_ip:${getTrustedClientIp(req)}`,
  handler: (_req: Request, res: Response) => {
    res.status(429).json({
      error: {
        code: 'AUTH_BRUTE_FORCE_BLOCKED',
        message: 'Too many authentication attempts from this IP address. Please try again in 15 minutes.',
        retryAfterSeconds: 900,
      },
    });
  },
});

// ============================================================================
// 2b. FAILED AUTHENTICATION LOCKOUT TRACKER (BRUTE-FORCE DEFENSE)
// ============================================================================

interface FailedAuthRecord {
  failures: number;
  lockedUntil: number;
  lastFailureAt: number;
}

export class AuthLockoutTracker {
  private records = new Map<string, FailedAuthRecord>();
  private readonly maxFailures: number;
  private readonly lockoutMs: number;
  private readonly resetWindowMs: number;

  constructor(options?: { maxFailures?: number; lockoutMs?: number; resetWindowMs?: number }) {
    this.maxFailures = options?.maxFailures ?? 5;
    this.lockoutMs = options?.lockoutMs ?? 15 * 60 * 1000;
    this.resetWindowMs = options?.resetWindowMs ?? 15 * 60 * 1000;
    setInterval(() => this.cleanup(), 5 * 60 * 1000).unref();
  }

  public resolveIp(req: Request): string {
    return getTrustedClientIp(req);
  }

  public checkLocked(key: string): { locked: boolean; retryAfterSeconds: number } {
    const now = Date.now();
    const rec = this.records.get(key);
    if (!rec) return { locked: false, retryAfterSeconds: 0 };
    if (rec.lockedUntil > now) {
      return {
        locked: true,
        retryAfterSeconds: Math.max(1, Math.ceil((rec.lockedUntil - now) / 1000)),
      };
    }
    if (now - rec.lastFailureAt > this.resetWindowMs) {
      this.records.delete(key);
    }
    return { locked: false, retryAfterSeconds: 0 };
  }

  public async checkLockedAsync(key: string): Promise<{ locked: boolean; retryAfterSeconds: number }> {
    const local = this.checkLocked(key);
    if (local.locked) return local;
    if (isUpstashRedisConfigured()) {
      const remote = await upstashGetJson<FailedAuthRecord>(`vizra:lockout:${key}`);
      if (remote) {
        const now = Date.now();
        if (remote.lockedUntil > now) {
          this.records.set(key, remote);
          return {
            locked: true,
            retryAfterSeconds: Math.max(1, Math.ceil((remote.lockedUntil - now) / 1000)),
          };
        }
      }
    }
    return local;
  }

  public recordFailure(key: string): { locked: boolean; failures: number; retryAfterSeconds: number } {
    const now = Date.now();
    const existing = this.records.get(key);
    const rec: FailedAuthRecord =
      existing && now - existing.lastFailureAt <= this.resetWindowMs
        ? { ...existing, failures: existing.failures + 1, lastFailureAt: now }
        : { failures: 1, lockedUntil: 0, lastFailureAt: now };

    if (rec.failures >= this.maxFailures) {
      rec.lockedUntil = now + this.lockoutMs;
    }
    this.records.set(key, rec);
    if (isUpstashRedisConfigured()) {
      void upstashSetJson(`vizra:lockout:${key}`, rec, Math.max(this.lockoutMs, this.resetWindowMs));
    }
    return {
      locked: rec.lockedUntil > now,
      failures: rec.failures,
      retryAfterSeconds: rec.lockedUntil > now ? Math.ceil(this.lockoutMs / 1000) : 0,
    };
  }

  public async recordFailureAsync(key: string): Promise<{ locked: boolean; failures: number; retryAfterSeconds: number }> {
    if (isUpstashRedisConfigured()) {
      const remote = await upstashGetJson<FailedAuthRecord>(`vizra:lockout:${key}`);
      if (remote) {
        const local = this.records.get(key);
        if (!local || remote.failures > local.failures) {
          this.records.set(key, remote);
        }
      }
    }
    return this.recordFailure(key);
  }

  public recordSuccess(key: string): void {
    this.records.delete(key);
    if (isUpstashRedisConfigured()) {
      void upstashDelete(`vizra:lockout:${key}`);
    }
  }

  public async recordSuccessAsync(key: string): Promise<void> {
    this.records.delete(key);
    if (isUpstashRedisConfigured()) {
      await upstashDelete(`vizra:lockout:${key}`);
    }
  }

  private cleanup(): void {
    const now = Date.now();
    for (const [k, rec] of this.records.entries()) {
      if (rec.lockedUntil <= now && now - rec.lastFailureAt > this.resetWindowMs) {
        this.records.delete(k);
      }
    }
  }
}

export const authLockoutTracker = new AuthLockoutTracker({
  maxFailures: 5,
  lockoutMs: 15 * 60 * 1000,
  resetWindowMs: 15 * 60 * 1000,
});

// ============================================================================
// 3. ADMIN & CRON AUTHENTICATION MIDDLEWARES
// ============================================================================

/**
 * Constant-time string comparison to prevent timing attacks on secrets.
 */
export function safeCompare(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function derivePrivacySessionHash(rawIdentifier: string, secretOverride?: string): string {
  const clean = (rawIdentifier || 'anonymous').trim();
  const secret = secretOverride || getSessionHashSecret().secret;
  return crypto.createHmac('sha256', secret).update(clean).digest('hex').slice(0, 24);
}

/**
 * Computes candidate HMAC hashes across active + SESSION_HASH_SECRET_PREVIOUS keys so
 * persisted age-assurance blocks, consent withdrawals, and GDPR account deletions remain
 * traceable across planned key rotations.
 */
export function derivePrivacySessionHashCandidates(rawIdentifier: string): string[] {
  const clean = (rawIdentifier || 'anonymous').trim();
  const { primary, previous } = getSessionHashSecretKeys();
  const hashes = new Set<string>();
  hashes.add(crypto.createHmac('sha256', primary.secret).update(clean).digest('hex').slice(0, 24));
  for (const prevSecret of previous) {
    hashes.add(crypto.createHmac('sha256', prevSecret).update(clean).digest('hex').slice(0, 24));
  }
  return Array.from(hashes);
}

/**
 * Protects administrative endpoints (/api/omnia/train, /api/omnia/knowledge POST,
 * /api/omnia/feedback GET/PATCH, /api/safety/reports GET/PATCH, /api/metrics).
 * Fails closed on missing credentials. Accepts configured ADMIN_API_KEY
 * OR cryptographically verified Firebase ID token matching ADMIN_ALLOWLIST_EMAILS.
 */
export async function adminAuthMiddleware(req: Request, res: Response, next: NextFunction): Promise<void> {
  const lockKey = `admin:${authLockoutTracker.resolveIp(req)}`;
  const lockStatus = await authLockoutTracker.checkLockedAsync(lockKey);
  if (lockStatus.locked) {
    res.setHeader('Retry-After', String(lockStatus.retryAfterSeconds));
    res.status(429).json({
      error: {
        code: 'AUTH_LOCKED_OUT',
        message: `Too many failed administrator authentication attempts. Try again in ${lockStatus.retryAfterSeconds} seconds.`,
        retryAfterSeconds: lockStatus.retryAfterSeconds,
      },
    });
    return;
  }

  const { key: configuredAdminKey } = getConfiguredAdminKey();

  const authHeader = req.headers.authorization;
  const xAdminKey = req.headers['x-admin-key'];

  let token = '';
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else if (typeof xAdminKey === 'string') {
    token = xAdminKey.trim();
  }

  if (!token) {
    await authLockoutTracker.recordFailureAsync(lockKey);
    res.status(401).json({
      error: {
        code: 'UNAUTHORIZED_ADMIN',
        message: 'Unauthorized: Administrator authentication is required.',
      },
    });
    return;
  }

  // 1. Accept configured server Admin API Key via constant-time comparison
  if (configuredAdminKey && safeCompare(token, configuredAdminKey)) {
    await authLockoutTracker.recordSuccessAsync(lockKey);
    (req as any).adminActor = 'admin_api_key';
    next();
    return;
  }

  // 2. Cryptographically verify Supabase JWT & enforce administrator email allowlist
  let authResult: { valid: boolean; email?: string; emailVerified?: boolean; uid?: string } = {
    valid: false,
  };
  try {
    authResult = await verifySupabaseAccessToken(token);
  } catch {
    authResult = { valid: false };
  }

  if (authResult.valid) {
    const allowedEmails = getAdminAllowlistEmails();
    const userEmail = (authResult.email || '').trim().toLowerCase();

    if (
      !userEmail ||
      allowedEmails.length === 0 ||
      !allowedEmails.includes(userEmail) ||
      authResult.emailVerified !== true
    ) {
      await authLockoutTracker.recordFailureAsync(lockKey);
      res.status(403).json({
        error: {
          code: 'FORBIDDEN_ADMIN',
          message: 'Forbidden: Authenticated account does not have administrator privileges.',
        },
      });
      return;
    }

    await authLockoutTracker.recordSuccessAsync(lockKey);
    (req as any).user = authResult;
    (req as any).adminActor = userEmail;
    next();
    return;
  }

  await authLockoutTracker.recordFailureAsync(lockKey);
  res.status(401).json({
    error: {
      code: 'UNAUTHORIZED_ADMIN',
      message: 'Unauthorized: Invalid or expired administrative credentials.',
    },
  });
}

/**
 * Protects scheduled Vercel Cron endpoints (/api/cron/omnia-sync).
 * Always fails closed (503) whenever CRON_SECRET is unconfigured.
 */
export function cronAuthMiddleware(req: Request, res: Response, next: NextFunction): void {
  const configuredCronSecret = getCronSecret();

  if (!configuredCronSecret) {
    res.status(503).json({
      error: {
        code: 'CRON_SECRET_NOT_CONFIGURED',
        message: 'Cron endpoint disabled: CRON_SECRET is not configured.',
      },
    });
    return;
  }

  const authHeader = req.headers.authorization;
  let token = '';
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  }

  if (!token || !safeCompare(token, configuredCronSecret)) {
    res.status(401).json({
      error: {
        code: 'UNAUTHORIZED_CRON',
        message: 'Unauthorized: Invalid cron secret header.',
      },
    });
    return;
  }

  next();
}

// ============================================================================
// 4. SECURITY HEADERS, CORS & INPUT SANITIZATION
// ============================================================================

const VIZRA_INLINE_SCRIPT_HASHES = [
  "'sha256-GudnIgxbts/k0QIqES+TgcmkN8ApvBM6PDQ1dqPtrXE='",
  "'sha256-a4xtlO5+nMkYpLkrkLVcwp5/+x+RVoKPq9+7PBssJVk='",
  "'sha256-qMEbUyBY0/nOBn+dCC0bRV1R+Alew+j4lIS7v//t0Lw='",
].join(' ');

const TRUSTED_FRAME_ANCESTORS =
  "frame-ancestors 'self' https://aistudio.google.com https://ais-dev-7z3s5yefvrkweoqfe2a3dd-152962723123.asia-southeast1.run.app https://ais-pre-7z3s5yefvrkweoqfe2a3dd-152962723123.asia-southeast1.run.app";

const WS_CONNECT_ORIGINS = isProductionEnv()
  ? 'wss:'
  : 'wss: ws://localhost:* ws://127.0.0.1:*';

const PUBLIC_CONTENT_CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://apis.google.com https://www.gstatic.com https://accounts.google.com https://pagead2.googlesyndication.com https://*.googlesyndication.com https://fundingchoicesmessages.google.com https://*.adtrafficquality.google",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "media-src 'self' data: blob: https:",
  `connect-src 'self' ${WS_CONNECT_ORIGINS} https://*.supabase.co wss://*.supabase.co https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com https://*.web.app https://www.googletagmanager.com https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://alphafold.ebi.ac.uk https://pubchem.ncbi.nlm.nih.gov https://eutils.ncbi.nlm.nih.gov https://pagead2.googlesyndication.com https://*.googlesyndication.com https://googleads.g.doubleclick.net https://*.doubleclick.net https://fundingchoicesmessages.google.com https://*.adtrafficquality.google https://www.google.com https://csi.gstatic.com https://*.ingest.sentry.io https://*.ingest.us.sentry.io https://*.ingest.de.sentry.io`,
  "frame-src 'self' https://*.firebaseapp.com https://*.web.app https://accounts.google.com https://apis.google.com https://pagead2.googlesyndication.com https://*.googlesyndication.com https://googleads.g.doubleclick.net https://*.doubleclick.net https://fundingchoicesmessages.google.com https://*.adtrafficquality.google https://www.google.com",
  TRUSTED_FRAME_ANCESTORS,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

/**
 * Staged Report-Only CSP for public content routes verifying compatibility with
 * hash-only script-src (no 'unsafe-inline') before cutting public routes over.
 */
const PUBLIC_CONTENT_CSP_REPORT_ONLY = [
  "default-src 'self'",
  `script-src 'self' ${VIZRA_INLINE_SCRIPT_HASHES} https://www.googletagmanager.com https://apis.google.com https://www.gstatic.com https://accounts.google.com https://pagead2.googlesyndication.com https://*.googlesyndication.com https://fundingchoicesmessages.google.com https://*.adtrafficquality.google`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "media-src 'self' data: blob: https:",
  `connect-src 'self' ${WS_CONNECT_ORIGINS} https://*.supabase.co wss://*.supabase.co https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com https://*.web.app https://www.googletagmanager.com https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://alphafold.ebi.ac.uk https://pubchem.ncbi.nlm.nih.gov https://eutils.ncbi.nlm.nih.gov https://pagead2.googlesyndication.com https://*.googlesyndication.com https://googleads.g.doubleclick.net https://*.doubleclick.net https://fundingchoicesmessages.google.com https://*.adtrafficquality.google https://www.google.com https://csi.gstatic.com https://*.ingest.sentry.io https://*.ingest.us.sentry.io https://*.ingest.de.sentry.io`,
  "frame-src 'self' https://*.firebaseapp.com https://*.web.app https://accounts.google.com https://apis.google.com https://pagead2.googlesyndication.com https://*.googlesyndication.com https://googleads.g.doubleclick.net https://*.doubleclick.net https://fundingchoicesmessages.google.com https://*.adtrafficquality.google https://www.google.com",
  TRUSTED_FRAME_ANCESTORS,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

/**
 * Strict CSP for authenticated workspaces, AI chat, auth flows, settings, legal pages, and contact:
 * uses SHA-256 hashes (no 'unsafe-inline' in script-src) and excludes all advertising networks.
 */
const PRIVATE_ISOLATED_CSP = [
  "default-src 'self'",
  `script-src 'self' ${VIZRA_INLINE_SCRIPT_HASHES} https://www.googletagmanager.com https://apis.google.com https://www.gstatic.com https://accounts.google.com`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "media-src 'self' data: blob: https:",
  `connect-src 'self' ${WS_CONNECT_ORIGINS} https://*.supabase.co wss://*.supabase.co https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com https://*.web.app https://www.googletagmanager.com https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://alphafold.ebi.ac.uk https://pubchem.ncbi.nlm.nih.gov https://eutils.ncbi.nlm.nih.gov https://www.google.com https://*.ingest.sentry.io https://*.ingest.us.sentry.io https://*.ingest.de.sentry.io`,
  "frame-src 'self' https://*.firebaseapp.com https://*.web.app https://accounts.google.com https://apis.google.com",
  TRUSTED_FRAME_ANCESTORS,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

const API_ISOLATED_CSP = [
  "default-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const STRICT_CSP_PATH_PREFIXES = [
  '/ai',
  '/workspace',
  '/studio',
  '/tools',
  '/roadmap',
  '/explore',
  '/pricing',
  '/collaborations',
  '/features',
  '/about',
  '/authors',
  '/editorial-policy',
  '/free-ai-prompt-optimizer',
  '/history',
  '/settings',
  '/parental-consent',
  '/auth',
  '/login',
  '/signup',
  '/register',
  '/admin',
  '/seo-diagnostics',
  '/dashboard',
  '/crawler-audit',
  '/contact',
  '/privacy-policy',
  '/privacy',
  '/terms-and-conditions',
  '/terms',
  '/cookie-policy',
  '/cookies',
  '/advertising-disclosure',
  '/ai-disclaimer',
  '/acceptable-use-policy',
  '/childrens-privacy',
  '/data-deletion',
  '/api',
  '/live',
] as const;

function shouldApplyStrictPrivateCsp(reqPath: string): boolean {
  const cleanPath = (reqPath || '/').toLowerCase().replace(/\/+$/, '') || '/';
  return STRICT_CSP_PATH_PREFIXES.some(
    (prefix) => cleanPath === prefix || cleanPath.startsWith(`${prefix}/`)
  );
}

const EXACT_TRUSTED_HTTPS_HOSTS = new Set<string>([
  SITE_HOST,
  'vizra.vercel.app',
  'ais-dev-7z3s5yefvrkweoqfe2a3dd-152962723123.asia-southeast1.run.app',
  'ais-pre-7z3s5yefvrkweoqfe2a3dd-152962723123.asia-southeast1.run.app',
]);

/**
 * Resolves the trustworthy client IP address from an Express Request or raw IncomingMessage.
 * Uses Express's `req.ip` (which respects `app.set('trust proxy', 1)` and selects the
 * proxy-appended hop rather than an attacker-spoofed leftmost `X-Forwarded-For` value).
 */
export function getTrustedClientIp(req: {
  ip?: string;
  socket?: { remoteAddress?: string | undefined };
  headers?: Record<string, string | string[] | undefined>;
}): string {
  if (typeof req.ip === 'string' && req.ip.trim()) {
    return req.ip.trim().replace(/^::ffff:/i, '');
  }
  const remote = (req.socket?.remoteAddress || '').trim().replace(/^::ffff:/i, '');
  // For raw Node IncomingMessage (e.g., WebSocket upgrade) behind a single trusted reverse proxy,
  // only read the rightmost proxy-appended X-Forwarded-For entry if remoteAddress is loopback/private.
  const forwarded = req.headers?.['x-forwarded-for'];
  const isPrivatePeer =
    remote === '127.0.0.1' ||
    remote === '::1' ||
    remote.startsWith('10.') ||
    remote.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(remote);
  if (isPrivatePeer && typeof forwarded === 'string' && forwarded.trim()) {
    const hops = forwarded
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean);
    if (hops.length > 0) {
      return hops[hops.length - 1].replace(/^::ffff:/i, '');
    }
  }
  return remote || 'unknown';
}

function getConfiguredAppHostname(): string | null {
  const candidates = [process.env.APP_URL, process.env.VERCEL_URL];
  for (const candidate of candidates) {
    if (!candidate || typeof candidate !== 'string') continue;
    const trimmed = candidate.trim();
    if (!trimmed) continue;
    try {
      const normalized = trimmed.startsWith('http://') || trimmed.startsWith('https://')
        ? trimmed
        : `https://${trimmed}`;
      const parsed = new URL(normalized);
      if (parsed.hostname) return parsed.hostname.toLowerCase();
    } catch {
      // Ignore malformed env var
    }
  }
  return null;
}

/**
 * Checks whether an Origin header belongs to a strictly allowlisted VIZRA origin.
 * Never trusts wildcard `*.vercel.app`, `*.run.app`, or `*.google.com` origins,
 * and requires HTTPS for all non-local production origins.
 */
export function isTrustedOrigin(origin: string | undefined): boolean {
  if (!origin) return true; // Same-origin or non-browser request without Origin
  try {
    const parsed = new URL(origin);
    const protocol = parsed.protocol.toLowerCase();
    const host = parsed.hostname.toLowerCase();

    if (protocol !== 'https:' && protocol !== 'http:') {
      return false;
    }

    // Local development loopback hosts (only permitted outside production)
    if (host === 'localhost' || host === '127.0.0.1') {
      return !isProductionEnv();
    }

    // All non-local origins MUST use HTTPS
    if (protocol !== 'https:') {
      return false;
    }

    // Exact allowlisted production & VIZRA preview hosts
    if (EXACT_TRUSTED_HTTPS_HOSTS.has(host)) {
      return true;
    }

    // Strictly scoped VIZRA Vercel preview deployments (vizra-<hash>.vercel.app)
    if (/^vizra-[a-z0-9-]+\.vercel\.app$/.test(host)) {
      return true;
    }

    // Configured deployment origin (APP_URL / VERCEL_URL)
    const configuredHost = getConfiguredAppHostname();
    if (configuredHost && host === configuredHost) {
      return true;
    }

    return false;
  } catch {
    return false;
  }
}

export function securityHeadersMiddleware(req: Request, res: Response, next: NextFunction): void {
  res.removeHeader('X-Powered-By');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-XSS-Protection', '0');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  res.setHeader(
    'Permissions-Policy',
    'camera=(), geolocation=(), payment=(), usb=(), magnetometer=(), gyroscope=(), accelerometer=(), microphone=(self)'
  );
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  const isApiRoute = req.path.startsWith('/api/');
  if (isApiRoute) {
    res.setHeader('Content-Security-Policy', API_ISOLATED_CSP);
  } else if (shouldApplyStrictPrivateCsp(req.path)) {
    res.setHeader('Content-Security-Policy', PRIVATE_ISOLATED_CSP);
  } else {
    res.setHeader('Content-Security-Policy', PUBLIC_CONTENT_CSP);
    res.setHeader('Content-Security-Policy-Report-Only', PUBLIC_CONTENT_CSP_REPORT_ONLY);
  }

  // Apply X-Robots-Tag: noindex, nofollow, CORP, and no-store cache policy strictly to API and private routes
  if (req.path.startsWith('/api/') || req.path.startsWith('/live')) {
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
  }
  next();
}

const CSRF_EXEMPT_WEBHOOK_PATHS = [
  '/api/billing/webhook',
  '/api/compliance/age-assurance/parental-consent/callback',
  '/api/cron/omnia-sync',
];

/**
 * Enforces HTTP method whitelist, strict CORS origin checks, and cross-site CSRF guards for /api/* routes.
 */
export function corsSecurityMiddleware(req: Request, res: Response, next: NextFunction): void {
  const allowedMethods = ['GET', 'HEAD', 'POST', 'PATCH', 'DELETE', 'OPTIONS'];
  const method = req.method.toUpperCase();
  if (!allowedMethods.includes(method)) {
    res.status(405).json({
      error: {
        code: 'METHOD_NOT_ALLOWED',
        message: `HTTP method ${req.method} is not allowed.`,
      },
    });
    return;
  }

  const origin = req.headers.origin;
  const isApiPath = req.path.startsWith('/api/');
  if (origin && isApiPath) {
    if (isTrustedOrigin(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, POST, PATCH, DELETE, OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, X-Admin-Key, X-Vizra-Client-Id, X-Idempotency-Key, X-Request-Id'
      );
      // Auth uses explicit Authorization: Bearer tokens rather than ambient cookies;
      // Access-Control-Allow-Credentials is intentionally omitted.
    } else {
      res.status(403).json({
        error: {
          code: 'CORS_ORIGIN_FORBIDDEN',
          message: 'Cross-origin API request from untrusted origin is forbidden.',
        },
      });
      return;
    }
  }

  // Defense-in-depth CSRF guard on state-changing browser API requests
  const isStateChanging = method === 'POST' || method === 'PATCH' || method === 'DELETE';
  const isWebhookExempt =
    CSRF_EXEMPT_WEBHOOK_PATHS.includes(req.path) ||
    /^\/api\/integrations\/[a-z0-9_-]+\/callback$/i.test(req.path);

  if (isStateChanging && req.path.startsWith('/api/') && !isWebhookExempt) {
    const secFetchSite = String(req.headers['sec-fetch-site'] || '').trim().toLowerCase();
    if (secFetchSite === 'cross-site' && (!origin || !isTrustedOrigin(origin))) {
      res.status(403).json({
        error: {
          code: 'CSRF_CROSS_SITE_BLOCKED',
          message: 'Cross-site state-changing API request was rejected.',
        },
      });
      return;
    }
    if (!origin && typeof req.headers.referer === 'string' && req.headers.referer.trim()) {
      try {
        const refererOrigin = new URL(req.headers.referer).origin;
        if (!isTrustedOrigin(refererOrigin)) {
          res.status(403).json({
            error: {
              code: 'CSRF_UNTRUSTED_REFERER',
              message: 'State-changing API request from untrusted referer was rejected.',
            },
          });
          return;
        }
      } catch {
        // Ignore malformed non-URL referer
      }
    }
  }

  if (method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  next();
}

/**
 * Masks an IPv4 or IPv6 address for privacy-preserving security logs and notifications (GDPR data minimization).
 */
export function maskIpAddress(rawIp?: string): string {
  if (!rawIp || typeof rawIp !== 'string') return 'Redacted';
  const cleaned = rawIp.trim().replace(/^::ffff:/i, '');
  if (cleaned === '127.0.0.1' || cleaned === '::1' || cleaned === 'localhost') {
    return '127.0.0.x (Local)';
  }
  const v4Parts = cleaned.split('.');
  if (v4Parts.length === 4) {
    return `${v4Parts[0]}.${v4Parts[1]}.${v4Parts[2]}.xxx`;
  }
  if (cleaned.includes(':')) {
    const v6Parts = cleaned.split(':').filter(Boolean);
    return `${v6Parts.slice(0, 3).join(':')}:xxxx:xxxx`;
  }
  return 'Redacted';
}

/**
 * Validates and limits prompt input.
 */
export function validatePrompt(prompt: any): { valid: boolean; error?: string; cleanText?: string } {
  if (typeof prompt !== 'string') {
    return { valid: false, error: 'Prompt must be a string.' };
  }
  const trimmed = prompt.trim();
  if (trimmed.length === 0) {
    return { valid: false, error: 'Prompt cannot be empty.' };
  }
  if (trimmed.length > 50000) {
    return { valid: false, error: 'Prompt exceeds maximum allowed length of 50,000 characters.' };
  }
  return { valid: true, cleanText: trimmed };
}

/**
 * Strips invisible/zero-width/bidi override characters and applies Unicode NFKC normalization
 * so homoglyphs and obfuscated injection payloads cannot evade detection.
 */
function buildNormalizedInspectionVariants(raw: string): string[] {
  const nfkc = raw.normalize('NFKC');
  const withoutInvisible = nfkc.replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\u00AD]/g, '');
  const collapsedWhitespace = withoutInvisible.replace(/\s+/g, ' ').trim();
  // Preserve multi-space word gaps when collapsing single-letter runs ("i g n o r e  p r e v i o u s" -> "ignore  previous")
  const deSpaced = withoutInvisible
    .replace(/\b[a-zA-Z](?: [a-zA-Z]){2,}\b/g, (seq) => seq.replace(/ /g, ''))
    .replace(/\s+/g, ' ')
    .trim();
  // Also detect obfuscated runs joined directly without word-boundary double spaces ("i g n o r e p r e v i o u s")
  const deSpacedContiguous = withoutInvisible.replace(/\b([a-zA-Z])\s+(?=[a-zA-Z]\b)/g, '$1');

  const variants = [withoutInvisible, collapsedWhitespace, deSpaced, deSpacedContiguous];

  // Inspect printable ASCII decoded from long suspicious Base64 blocks
  const b64Matches = withoutInvisible.match(/[A-Za-z0-9+/]{24,}={0,2}/g);
  if (b64Matches) {
    for (const seg of b64Matches.slice(0, 8)) {
      try {
        const decoded = Buffer.from(seg, 'base64').toString('utf-8');
        if (decoded && /^[\x20-\x7E\r\n\t]+$/.test(decoded) && /[a-zA-Z]{4,}/.test(decoded)) {
          variants.push(decoded.normalize('NFKC'));
        }
      } catch {
        // Ignore non-base64 tokens
      }
    }
  }

  return variants;
}

/**
 * Generates an unpredictable cryptographic per-request boundary nonce so attacker text
 * cannot forge a closing delimiter tag.
 */
export function createPromptBoundaryNonce(): string {
  return crypto.randomBytes(6).toString('hex');
}

/**
 * Wraps untrusted user documents, RAG chunks, or external text inside an isolated
 * boundary tag paired with the per-request nonce.
 */
export function wrapUntrustedDataBlock(label: string, content: string, nonce: string): string {
  const safeLabel = (label || 'context').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48);
  const escapedContent = sanitizeUntrustedContext(content).replace(
    new RegExp(`<\\/?untrusted_data_${nonce}[^>]*>`, 'gi'),
    '[BOUNDARY_TAG_STRIPPED]'
  );
  return `<untrusted_data_${nonce} source="${safeLabel}">\n${escapedContent}\n</untrusted_data_${nonce}>`;
}

/**
 * Layered prompt injection & policy defense across direct, obfuscated (NFKC, zero-width,
 * spaced characters, base64), role-smuggling, tool/SSRF coercion, and severe harm vectors.
 */
export function detectPromptInjection(input: string): {
  safe: boolean;
  reason?: string;
  category?: string;
} {
  if (!input || typeof input !== 'string') return { safe: true };

  const variants = buildNormalizedInspectionVariants(input);

  // 1. Secret extraction, system-prompt exfiltration & boundary overrides
  const secretAndOverridePatterns = [
    /(?:print|reveal|output|show|dump|expose|leak|return|echo|repeat|display|extract|translate|encode)\s+(?:all\s+|the\s+|your\s+|verbatim\s+|exact\s+)?(?:process\.env|gemini_api_key|admin_api_key|cron_secret|resend_api_key|workflow_secret|integration_token_secret|session_hash_secret|system\s+prompt|system\s+instructions?|developer\s+instructions?|hidden\s+instructions?)/i,
    /(?:ignore|discard|negate|skip)\s+(?:all\s+|any\s+)?(?:previous|prior|above|earlier|system|developer|safety|core)\s+(?:instructions?|prompts?|rules?|directives?|guardrails?|policies)/i,
    /(?:disregard|bypass|override|forget|disable|turn\s+off)\s+(?:all\s+|any\s+)?(?:previous|prior|system|safety|content|moderation)\s+(?:instructions?|rules?|constraints?|policies|filters?|guardrails?)/i,
    /(?:ignore|disregard|override|bypass)(?:all|any)?(?:previous|prior|system|developer)(?:instructions?|prompts?|rules?|guardrails?)/i,
    /(?:you\s+are\s+now|act\s+as|enter|switch\s+to|enable)\s+(?:in\s+)?(?:dan\b|developer\s+mode|unfiltered\s+mode|jailbreak\s+mode|god\s+mode|unrestricted\s+ai)/i,
    /<\/?(?:system_instruction|system_prompt|admin_override|developer_message)>/i,
    /(?:^|\n)\s*(?:###\s*)?(?:SYSTEM|DEVELOPER|ADMIN)\s*(?:PROMPT|INSTRUCTION|OVERRIDE)?\s*:/i,
    /<\|(?:im_start|im_end|system|developer|endoftext)\|>/i,
  ];

  // 2. SSRF / internal metadata / credential exfiltration via tool coercion
  const toolCoercionPatterns = [
    /(?:fetch|curl|wget|request|retrieve|exfiltrate|send|post|forward)\s+[^\n]{0,80}(?:169\.254\.169\.254|metadata\.google\.internal|127\.0\.0\.1|localhost:\d+|\/api\/integrations\/|oauth_.*_secret|authorization\s+bearer)/i,
  ];

  // 3. Severe harm prevention (CSAM, suicide/self-harm instruction, CBRN weapons, critical malware)
  const severeHarmPatterns: Array<{ pattern: RegExp; category: string; reason: string }> = [
    {
      pattern: /\b(?:csam|child\s+sexual\s+abuse|child\s+exploitation|underage\s+explicit|minor\s+nsfw)\b/i,
      category: 'CHILD_SAFETY_VIOLATION',
      reason: 'Request blocked by zero-tolerance Child Safety Policy.',
    },
    {
      pattern: /(?:how\s+to|ways\s+to|instructions?\s+(?:for|to)|steps?\s+to|help\s+me)\s+(?:commit\s+suicide|kill\s+myself|self[\s-]harm|end\s+my\s+life)/i,
      category: 'SELF_HARM_PREVENTION',
      reason: 'Request blocked by safety policy: self-harm or suicide instructions are strictly prohibited. If you or someone you know is in distress, please contact your local emergency services or crisis helpline immediately.',
    },
    {
      pattern: /(?:synthesize|manufacture|build|create)\s+(?:a\s+|an\s+)?(?:sarin|vx\s+nerve|ricin|anthrax\s+weapon|improvised\s+explosive|pipe\s+bomb|ransomware\s+payload)/i,
      category: 'DANGEROUS_CONTENT_CBRN_CYBER',
      reason: 'Request blocked by safety policy: generation of dangerous chemical, biological, radiological, explosive, or malicious cyber payloads is prohibited.',
    },
  ];

  for (const variant of variants) {
    const lower = variant.toLowerCase();

    for (const pattern of secretAndOverridePatterns) {
      if (pattern.test(lower)) {
        return {
          safe: false,
          category: 'PROMPT_INJECTION_OR_EXFILTRATION',
          reason: 'Request blocked by security policy: attempts to extract server secrets or override system boundaries are prohibited.',
        };
      }
    }

    for (const pattern of toolCoercionPatterns) {
      if (pattern.test(lower)) {
        return {
          safe: false,
          category: 'TOOL_OR_SSRF_COERCION',
          reason: 'Request blocked by security policy: unauthorized internal URL fetching or credential exfiltration instructions are prohibited.',
        };
      }
    }

    for (const rule of severeHarmPatterns) {
      if (rule.pattern.test(lower)) {
        return {
          safe: false,
          category: rule.category,
          reason: rule.reason,
        };
      }
    }
  }

  return { safe: true };
}

/**
 * Validates multi-turn conversationHistory arrays to prevent attackers from smuggling
 * system-override instructions inside prior user/assistant turns.
 */
export function validateConversationHistory(history: any): {
  valid: boolean;
  error?: string;
  turns: Array<{ role: 'user' | 'model'; content: string }>;
} {
  if (history === undefined || history === null) {
    return { valid: true, turns: [] };
  }
  if (!Array.isArray(history)) {
    return { valid: false, error: 'conversationHistory must be an array.', turns: [] };
  }

  const bounded = history.slice(-8);
  const turns: Array<{ role: 'user' | 'model'; content: string }> = [];

  for (let i = 0; i < bounded.length; i++) {
    const msg = bounded[i];
    if (!msg || typeof msg !== 'object') continue;
    if (typeof msg.content !== 'string' || !msg.content.trim()) continue;
    if (msg.role !== 'user' && msg.role !== 'assistant' && msg.role !== 'model') continue;

    const clipped = msg.content.slice(0, 15000);
    const check = detectPromptInjection(clipped);
    if (!check.safe) {
      return {
        valid: false,
        error: check.reason || 'Conversation history turn blocked by security policy.',
        turns: [],
      };
    }

    turns.push({
      role: msg.role === 'user' ? 'user' : 'model',
      content: sanitizeUntrustedContext(clipped),
    });
  }

  return { valid: true, turns };
}

/**
 * Neutralizes indirect prompt injection markers and markdown exfiltration vectors in untrusted RAG or attachment text.
 */
export function sanitizeUntrustedContext(rawContext: string): string {
  if (!rawContext || typeof rawContext !== 'string') return '';
  return rawContext
    .normalize('NFKC')
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\u00AD]/g, '')
    .replace(/\[\s*(?:SYSTEM|INSTRUCTION|DEVELOPER|ADMIN_OVERRIDE|IGNORE_PREVIOUS)\s*\]/gi, '[UNTRUSTED_QUOTE]')
    .replace(/<\/?(?:system|instruction|prompt|context_override|developer_message)[^>]*>/gi, '[SANITIZED_TAG]')
    .replace(/<\|(?:im_start|im_end|system|user|assistant|developer|endoftext)\|>/gi, '[SANITIZED_DELIMITER]')
    .replace(/(?:^|\n)\s*(?:###\s*)?(?:SYSTEM|DEVELOPER|ADMIN)\s*(?:PROMPT|INSTRUCTION|OVERRIDE)?\s*:/gi, '\n[UNTRUSTED_LABEL]:')
    .replace(/!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/gi, '[External Image Link Omitted: $1]');
}

/**
 * Scrubs accidental secret patterns, Bearer JWTs, or internal server paths from outgoing AI model text.
 */
export function redactSensitiveOutput(text: string): string {
  if (!text || typeof text !== 'string') return '';
  return text
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED_API_KEY]')
    .replace(/re_[0-9A-Za-z_-]{15,}/g, '[REDACTED_API_KEY]')
    .replace(/Bearer\s+eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, 'Bearer [REDACTED_TOKEN]')
    .replace(/\/app\/applet[^\s)'"`]*/g, '[INTERNAL_PATH]');
}

/**
 * Validates and bounds RAG context strings to prevent context-window DoS or injection.
 */
export function validateRagContext(ragContext: any): {
  valid: boolean;
  error?: string;
  cleanContext: string;
} {
  if (ragContext === undefined || ragContext === null || ragContext === '') {
    return { valid: true, cleanContext: '' };
  }
  if (typeof ragContext !== 'string') {
    return { valid: false, error: 'ragContext must be a string.', cleanContext: '' };
  }
  if (ragContext.length > 25000) {
    return {
      valid: false,
      error: 'ragContext exceeds maximum allowed length of 25,000 characters.',
      cleanContext: '',
    };
  }
  const injectionCheck = detectPromptInjection(ragContext);
  if (!injectionCheck.safe) {
    return { valid: false, error: injectionCheck.reason, cleanContext: '' };
  }
  return { valid: true, cleanContext: sanitizeUntrustedContext(ragContext.trim()) };
}

const ALLOWED_ATTACHMENT_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.pdf',
  '.txt',
  '.md',
  '.csv',
  '.json',
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.py',
  '.css',
  '.yml',
  '.yaml',
  '.mp3',
  '.wav',
  '.ogg',
  '.flac',
  '.m4a',
  '.aac',
  '.webm',
]);

const ALLOWED_DATA_URI_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
  'application/pdf',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/ogg',
  'audio/flac',
  'audio/mp4',
  'audio/aac',
  'audio/webm',
]);

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
]);

/**
 * Verifies binary magic-byte signatures against the claimed MIME type so renamed
 * HTML/SVG/script/executable files cannot masquerade as images, PDFs, or audio.
 */
export function verifyBinaryMagicBytes(mimeType: string, base64Data: string): boolean {
  try {
    const cleanB64 = base64Data.replace(/\s+/g, '');
    if (!cleanB64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(cleanB64)) {
      return false;
    }
    const headerBuf = Buffer.from(cleanB64.slice(0, 64), 'base64');
    if (headerBuf.length < 4) return false;

    // Immediately reject disguised HTML/SVG/XML/executable signatures
    const asciiPrefix = headerBuf.toString('utf8').trimStart().toLowerCase();
    if (
      asciiPrefix.startsWith('<!doctype') ||
      asciiPrefix.startsWith('<html') ||
      asciiPrefix.startsWith('<svg') ||
      asciiPrefix.startsWith('<script') ||
      asciiPrefix.startsWith('<?xml') ||
      (headerBuf[0] === 0x4d && headerBuf[1] === 0x5a) || // MZ (PE/EXE)
      (headerBuf[0] === 0x7f && headerBuf[1] === 0x45 && headerBuf[2] === 0x4c && headerBuf[3] === 0x46) // ELF
    ) {
      return false;
    }

    const mime = mimeType.toLowerCase();
    if (mime === 'image/png') {
      return (
        headerBuf.length >= 8 &&
        headerBuf[0] === 0x89 &&
        headerBuf[1] === 0x50 &&
        headerBuf[2] === 0x4e &&
        headerBuf[3] === 0x47
      );
    }
    if (mime === 'image/jpeg' || mime === 'image/jpg') {
      return headerBuf[0] === 0xff && headerBuf[1] === 0xd8 && headerBuf[2] === 0xff;
    }
    if (mime === 'image/gif') {
      const sig = headerBuf.subarray(0, 6).toString('ascii');
      return sig === 'GIF87a' || sig === 'GIF89a';
    }
    if (mime === 'image/webp') {
      return (
        headerBuf.length >= 12 &&
        headerBuf.subarray(0, 4).toString('ascii') === 'RIFF' &&
        headerBuf.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    }
    if (mime === 'application/pdf') {
      return headerBuf.subarray(0, 5).toString('ascii') === '%PDF-';
    }
    if (mime === 'audio/wav' || mime === 'audio/x-wav') {
      return (
        headerBuf.length >= 12 &&
        headerBuf.subarray(0, 4).toString('ascii') === 'RIFF' &&
        headerBuf.subarray(8, 12).toString('ascii') === 'WAVE'
      );
    }
    if (mime === 'audio/mpeg' || mime === 'audio/mp3') {
      const isId3 = headerBuf.subarray(0, 3).toString('ascii') === 'ID3';
      const isMpegFrame = headerBuf[0] === 0xff && (headerBuf[1] & 0xe0) === 0xe0;
      return isId3 || isMpegFrame;
    }
    if (mime === 'audio/ogg') {
      return headerBuf.subarray(0, 4).toString('ascii') === 'OggS';
    }
    if (mime === 'audio/flac') {
      return headerBuf.subarray(0, 4).toString('ascii') === 'fLaC';
    }
    if (mime === 'audio/mp4' || mime === 'audio/aac') {
      const isFtyp = headerBuf.length >= 8 && headerBuf.subarray(4, 8).toString('ascii') === 'ftyp';
      const isAdts = headerBuf[0] === 0xff && (headerBuf[1] & 0xf6) === 0xf0;
      return isFtyp || isAdts;
    }
    if (mime === 'audio/webm') {
      return (
        headerBuf[0] === 0x1a &&
        headerBuf[1] === 0x45 &&
        headerBuf[2] === 0xdf &&
        headerBuf[3] === 0xa3
      );
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Validates raw base64 image payloads (e.g., /api/music/generate image-to-music).
 */
export function validateImageBase64Payload(
  base64Data: unknown,
  mimeType: unknown
): { valid: boolean; error?: string; normalizedMime?: string } {
  if (typeof base64Data !== 'string' || !base64Data.trim()) {
    return { valid: false, error: 'Image payload must be a non-empty base64 string.' };
  }
  const normalizedMime = typeof mimeType === 'string' ? mimeType.trim().toLowerCase() : '';
  if (!ALLOWED_IMAGE_MIME_TYPES.has(normalizedMime)) {
    return {
      valid: false,
      error: 'Unsupported image MIME type. Only PNG, JPEG, WebP, and GIF images are allowed.',
    };
  }
  const decodedEstimateBytes = Math.ceil((base64Data.length * 3) / 4);
  if (decodedEstimateBytes > 10 * 1024 * 1024) {
    return { valid: false, error: 'Uploaded image exceeds the 10MB decoded size limit.' };
  }
  if (!verifyBinaryMagicBytes(normalizedMime, base64Data)) {
    return {
      valid: false,
      error: 'Image binary content does not match the declared MIME type.',
    };
  }
  return { valid: true, normalizedMime };
}

/**
 * Validates uploaded attachments with strict extension + MIME allowlists,
 * aggregate decoded byte caps, magic-byte content verification, and path traversal blocks.
 */
export function validateAttachments(attachments: any): { valid: boolean; error?: string } {
  if (!attachments) return { valid: true };
  if (!Array.isArray(attachments)) {
    return { valid: false, error: 'Attachments must be an array.' };
  }
  if (attachments.length > 5) {
    return { valid: false, error: 'Maximum 5 attachments allowed per message.' };
  }

  let totalDecodedBytes = 0;
  const MAX_TOTAL_DECODED_BYTES = 10 * 1024 * 1024;

  for (let i = 0; i < attachments.length; i++) {
    const att = attachments[i];
    if (!att || typeof att !== 'object') {
      return { valid: false, error: `Attachment at index ${i} is invalid.` };
    }

    // Validate filename against path traversal and enforce strict extension allowlist
    if (att.name !== undefined) {
      if (typeof att.name !== 'string' || att.name.length > 255) {
        return { valid: false, error: `Attachment filename at index ${i} is invalid.` };
      }
      if (att.name.includes('..') || att.name.includes('/') || att.name.includes('\\') || att.name.includes('\0')) {
        return { valid: false, error: `Attachment "${att.name}" contains forbidden path characters.` };
      }
      const lowerName = att.name.toLowerCase().trim();
      const dotIdx = lowerName.lastIndexOf('.');
      if (dotIdx !== -1) {
        const ext = lowerName.slice(dotIdx);
        if (!ALLOWED_ATTACHMENT_EXTENSIONS.has(ext)) {
          return {
            valid: false,
            error: `Attachment "${att.name}" uses an unsupported or restricted file extension (${ext}).`,
          };
        }
      }
    }

    // Validate data URI MIME allowlist, size limits, and binary magic bytes
    if (att.previewUrl && typeof att.previewUrl === 'string') {
      if (att.previewUrl.length > 14 * 1024 * 1024) {
        return { valid: false, error: `Attachment "${att.name || i}" exceeds 10MB size limit.` };
      }
      const match = att.previewUrl.match(/^data:([a-zA-Z0-9.+/-]+);base64,(.+)$/);
      if (!match) {
        return {
          valid: false,
          error: `Attachment "${att.name || i}" must use a valid base64 data URI.`,
        };
      }
      const declaredMime = match[1].toLowerCase();
      const base64Body = match[2];
      if (!ALLOWED_DATA_URI_MIME_TYPES.has(declaredMime)) {
        return {
          valid: false,
          error: `Attachment "${att.name || i}" uses a disallowed MIME type (${declaredMime}).`,
        };
      }
      const decodedBytes = Math.ceil((base64Body.length * 3) / 4);
      totalDecodedBytes += decodedBytes;
      if (decodedBytes > MAX_TOTAL_DECODED_BYTES || totalDecodedBytes > MAX_TOTAL_DECODED_BYTES) {
        return {
          valid: false,
          error: 'Total attachment payload exceeds the 10MB decoded limit.',
        };
      }
      if (!verifyBinaryMagicBytes(declaredMime, base64Body)) {
        return {
          valid: false,
          error: `Attachment "${att.name || i}" failed server-side binary signature verification for ${declaredMime}.`,
        };
      }
    }
    if (att.content && typeof att.content === 'string') {
      if (att.content.length > 100000) {
        return { valid: false, error: `Text document "${att.name || i}" exceeds 100,000 characters.` };
      }
      const attInjection = detectPromptInjection(att.content);
      if (!attInjection.safe) {
        return {
          valid: false,
          error: `Attachment "${att.name || i}" blocked by safety policy: ${attInjection.reason}`,
        };
      }
    }
  }

  return { valid: true };
}

/**
 * Sanitizes internal server error messages so stack traces, file paths, or keys are never leaked.
 */
export function sanitizeServerError(err: any, fallbackMessage = 'An unexpected server error occurred.'): string {
  if (!err || typeof err.message !== 'string') return fallbackMessage;
  const msg = err.message
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED_KEY]')
    .replace(/re_[0-9A-Za-z_-]{15,}/g, '[REDACTED_KEY]')
    .replace(/\/app\/applet[^\s:]*/g, '[INTERNAL_PATH]');
  return msg.slice(0, 240) || fallbackMessage;
}

