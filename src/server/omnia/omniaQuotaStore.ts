/**
 * VIZRA — OMNIA 1.0 FAIL-CLOSED UPSTASH REDIS QUOTA, LOCK & IDEMPOTENCY STORE
 *
 * Strictly serves as the server-controlled ephemeral coordination layer:
 * - Atomic daily/project quota reservations, settlements, and releases via Lua EVAL.
 * - Distributed execution step mutex (`SET NX PX` + token-checked Lua release).
 * - Idempotency key registry (`SET NX PX` / cached completion pointer).
 * - Sliding-window rate limiting.
 *
 * CRITICAL: ZERO local disk WAL or silent in-memory fallback in production.
 * If Upstash Redis is unconfigured or unreachable, operations fail closed with
 * HTTP 503 (`QUOTA_STORE_UNAVAILABLE`).
 */

import crypto from 'crypto';
import { resolveUpstashRedisConfig } from '../redisStore';
import {
  OMNIA_PER_TOOL_COSTS,
  getNextUtcMidnightIso,
  getUtcDayBucket,
  type QuotaSnapshot,
} from '../../shared/omniaAgentTypes';
import { getOmniaDailyQuotaLimit, getOmniaProjectQuotaLimit } from './omniaConfig';

const PREFIX = 'vizra:omnia:v1';
const DAY_TTL_SEC = 48 * 3600;
const PROJ_TTL_SEC = 30 * 24 * 3600;
const RESERVATION_TTL_SEC = 10 * 60;
const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000;
const LOCK_TTL_MS = 90_000;

export class OmniaQuotaStoreError extends Error {
  status: number;
  code: string;
  retryable: boolean;

  constructor(opts: { message: string; status: number; code: string; retryable?: boolean }) {
    super(opts.message);
    this.name = 'OmniaQuotaStoreError';
    this.status = opts.status;
    this.code = opts.code;
    this.retryable = Boolean(opts.retryable);
  }
}

export interface QuotaReservationResult {
  ok: boolean;
  reason?: 'DAILY_QUOTA_EXCEEDED' | 'PROJECT_QUOTA_EXCEEDED';
  reservationId: string;
  dailyBucket: string;
  dailyUsed: number;
  dailyReserved: number;
  projectUsed: number;
  projectReserved: number;
}

export interface QuotaSettleResult {
  ok: boolean;
  alreadyProcessed: boolean;
  dailyUsed: number;
  dailyReserved: number;
  projectUsed: number;
  projectReserved: number;
}

export interface IdempotencyRecord {
  status: 'completed';
  versionId: string;
  httpStatus: number;
  completedAt: string;
}

export interface OmniaQuotaStoreAdapter {
  getSnapshot(ownerUid: string, executionId?: string): Promise<QuotaSnapshot>;
  reserve(params: {
    ownerUid: string;
    executionId: string;
    stepId: string;
    units: number;
    reservationId?: string;
  }): Promise<QuotaReservationResult>;
  settle(params: {
    ownerUid: string;
    executionId: string;
    reservationId: string;
    dailyBucket: string;
    units: number;
  }): Promise<QuotaSettleResult>;
  release(params: {
    ownerUid: string;
    executionId: string;
    reservationId: string;
    dailyBucket: string;
    units: number;
    reason?: 'RELEASE' | 'EXPIRED_RELEASE';
  }): Promise<QuotaSettleResult>;
  acquireLock(executionId: string): Promise<{ token: string } | null>;
  releaseLock(executionId: string, token: string): Promise<void>;
  getIdempotency(ownerUid: string, key: string): Promise<IdempotencyRecord | null>;
  setIdempotency(ownerUid: string, key: string, record: IdempotencyRecord): Promise<void>;
  checkRateLimit(route: string, actorKey: string, maxRequests: number, windowMs: number): Promise<boolean>;
}

let testAdapterOverride: OmniaQuotaStoreAdapter | null = null;

/**
 * Strictly for automated unit tests — never used at runtime unless explicitly injected.
 */
export function setOmniaQuotaStoreTestAdapter(adapter: OmniaQuotaStoreAdapter | null): void {
  testAdapterOverride = adapter;
}

function getRequiredUpstashConfig(): { url: string; token: string } {
  const cfg = resolveUpstashRedisConfig();
  if (!cfg) {
    throw new OmniaQuotaStoreError({
      message: 'Quota store (Upstash Redis) is not configured. Failing closed to protect quotas.',
      status: 503,
      code: 'QUOTA_STORE_UNAVAILABLE',
      retryable: false,
    });
  }
  return cfg;
}

async function execUpstashCommand(
  command: Array<string | number>,
  timeoutMs = 2500
): Promise<any> {
  const cfg = getRequiredUpstashConfig();
  try {
    const res = await fetch(`${cfg.url}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([command]),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      throw new OmniaQuotaStoreError({
        message: `Quota store returned HTTP ${res.status}.`,
        status: 503,
        code: 'QUOTA_STORE_UNAVAILABLE',
        retryable: true,
      });
    }
    const data = await res.json();
    const first = Array.isArray(data) ? data[0] : null;
    if (!first || first.error) {
      throw new OmniaQuotaStoreError({
        message: `Quota store error: ${String(first?.error || 'malformed response')}`,
        status: 503,
        code: 'QUOTA_STORE_UNAVAILABLE',
        retryable: true,
      });
    }
    return first.result;
  } catch (err) {
    if (err instanceof OmniaQuotaStoreError) throw err;
    throw new OmniaQuotaStoreError({
      message: 'Quota store (Upstash Redis) is unreachable. Failing closed.',
      status: 503,
      code: 'QUOTA_STORE_UNAVAILABLE',
      retryable: true,
    });
  }
}

async function execUpstashBatch(
  commands: Array<Array<string | number>>,
  timeoutMs = 2500
): Promise<any[]> {
  const cfg = getRequiredUpstashConfig();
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
    if (!res.ok) {
      throw new OmniaQuotaStoreError({
        message: `Quota store returned HTTP ${res.status}.`,
        status: 503,
        code: 'QUOTA_STORE_UNAVAILABLE',
        retryable: true,
      });
    }
    const data = await res.json();
    if (!Array.isArray(data) || data.some((d) => d?.error)) {
      throw new OmniaQuotaStoreError({
        message: 'Quota store batch failed.',
        status: 503,
        code: 'QUOTA_STORE_UNAVAILABLE',
        retryable: true,
      });
    }
    return data.map((d) => d.result);
  } catch (err) {
    if (err instanceof OmniaQuotaStoreError) throw err;
    throw new OmniaQuotaStoreError({
      message: 'Quota store (Upstash Redis) is unreachable. Failing closed.',
      status: 503,
      code: 'QUOTA_STORE_UNAVAILABLE',
      retryable: true,
    });
  }
}

// Atomic Lua scripts executed single-threaded on Redis
const LUA_RESERVE = `
local dayKey = KEYS[1]
local projKey = KEYS[2]
local resKey = KEYS[3]
local units = tonumber(ARGV[1])
local dailyLimit = tonumber(ARGV[2])
local projectLimit = tonumber(ARGV[3])
local dayTtl = tonumber(ARGV[4])
local projTtl = tonumber(ARGV[5])
local resTtl = tonumber(ARGV[6])
local resPayload = ARGV[7]

local dUsed = tonumber(redis.call('HGET', dayKey, 'used') or '0')
local dRes = tonumber(redis.call('HGET', dayKey, 'reserved') or '0')
local pUsed = tonumber(redis.call('HGET', projKey, 'used') or '0')
local pRes = tonumber(redis.call('HGET', projKey, 'reserved') or '0')

if (dUsed + dRes + units) > dailyLimit then
  return {0, 'DAILY_QUOTA_EXCEEDED', dUsed, dRes, pUsed, pRes}
end
if (pUsed + pRes + units) > projectLimit then
  return {0, 'PROJECT_QUOTA_EXCEEDED', dUsed, dRes, pUsed, pRes}
end

dRes = redis.call('HINCRBY', dayKey, 'reserved', units)
pRes = redis.call('HINCRBY', projKey, 'reserved', units)
redis.call('EXPIRE', dayKey, dayTtl)
redis.call('EXPIRE', projKey, projTtl)
redis.call('SET', resKey, resPayload, 'EX', resTtl)
return {1, 'OK', dUsed, dRes, pUsed, pRes}
`;

const LUA_SETTLE = `
local dayKey = KEYS[1]
local projKey = KEYS[2]
local resKey = KEYS[3]
local units = tonumber(ARGV[1])

local status = redis.call('GET', resKey)
if not status then
  local dUsed = tonumber(redis.call('HGET', dayKey, 'used') or '0')
  local dRes = tonumber(redis.call('HGET', dayKey, 'reserved') or '0')
  local pUsed = tonumber(redis.call('HGET', projKey, 'used') or '0')
  local pRes = tonumber(redis.call('HGET', projKey, 'reserved') or '0')
  return {0, 'ALREADY_PROCESSED', dUsed, dRes, pUsed, pRes}
end
if string.find(status, '"status":"RESERVED"', 1, true) == nil then
  local dUsed = tonumber(redis.call('HGET', dayKey, 'used') or '0')
  local dRes = tonumber(redis.call('HGET', dayKey, 'reserved') or '0')
  local pUsed = tonumber(redis.call('HGET', projKey, 'used') or '0')
  local pRes = tonumber(redis.call('HGET', projKey, 'reserved') or '0')
  return {0, 'ALREADY_PROCESSED', dUsed, dRes, pUsed, pRes}
end

local dRes = tonumber(redis.call('HGET', dayKey, 'reserved') or '0')
local pRes = tonumber(redis.call('HGET', projKey, 'reserved') or '0')
local newDRes = math.max(0, dRes - units)
local newPRes = math.max(0, pRes - units)
redis.call('HSET', dayKey, 'reserved', newDRes)
redis.call('HSET', projKey, 'reserved', newPRes)
local dUsed = redis.call('HINCRBY', dayKey, 'used', units)
local pUsed = redis.call('HINCRBY', projKey, 'used', units)
redis.call('DEL', resKey)
return {1, 'SETTLED', dUsed, newDRes, pUsed, newPRes}
`;

const LUA_RELEASE = `
local dayKey = KEYS[1]
local projKey = KEYS[2]
local resKey = KEYS[3]
local units = tonumber(ARGV[1])

local status = redis.call('GET', resKey)
if not status or string.find(status, '"status":"RESERVED"', 1, true) == nil then
  local dUsed = tonumber(redis.call('HGET', dayKey, 'used') or '0')
  local dRes = tonumber(redis.call('HGET', dayKey, 'reserved') or '0')
  local pUsed = tonumber(redis.call('HGET', projKey, 'used') or '0')
  local pRes = tonumber(redis.call('HGET', projKey, 'reserved') or '0')
  return {0, 'ALREADY_PROCESSED', dUsed, dRes, pUsed, pRes}
end

local dRes = tonumber(redis.call('HGET', dayKey, 'reserved') or '0')
local pRes = tonumber(redis.call('HGET', projKey, 'reserved') or '0')
local newDRes = math.max(0, dRes - units)
local newPRes = math.max(0, pRes - units)
redis.call('HSET', dayKey, 'reserved', newDRes)
redis.call('HSET', projKey, 'reserved', newPRes)
local dUsed = tonumber(redis.call('HGET', dayKey, 'used') or '0')
local pUsed = tonumber(redis.call('HGET', projKey, 'used') or '0')
redis.call('DEL', resKey)
return {1, 'RELEASED', dUsed, newDRes, pUsed, newPRes}
`;

const LUA_RELEASE_LOCK = `
if redis.call('GET', KEYS[1]) == ARGV[1] then
  return redis.call('DEL', KEYS[1])
end
return 0
`;

function dayKey(ownerUid: string, bucket: string): string {
  return `${PREFIX}:quota:day:${ownerUid}:${bucket}`;
}

function projKey(ownerUid: string, executionId: string): string {
  return `${PREFIX}:quota:proj:${ownerUid}:${executionId}`;
}

function resKey(reservationId: string): string {
  return `${PREFIX}:quota:res:${reservationId}`;
}

function idemKey(ownerUid: string, key: string): string {
  return `${PREFIX}:idem:${ownerUid}:${key}`;
}

function lockKey(executionId: string): string {
  return `${PREFIX}:lock:exec:${executionId}`;
}

const upstashAdapter: OmniaQuotaStoreAdapter = {
  async getSnapshot(ownerUid: string, executionId?: string): Promise<QuotaSnapshot> {
    const dailyBucket = getUtcDayBucket();
    const dailyLimit = getOmniaDailyQuotaLimit();
    const projectLimit = getOmniaProjectQuotaLimit();

    const commands: Array<Array<string | number>> = [
      ['HGET', dayKey(ownerUid, dailyBucket), 'used'],
      ['HGET', dayKey(ownerUid, dailyBucket), 'reserved'],
    ];
    if (executionId) {
      commands.push(['HGET', projKey(ownerUid, executionId), 'used']);
      commands.push(['HGET', projKey(ownerUid, executionId), 'reserved']);
    }

    const results = await execUpstashBatch(commands);
    const dailyUsed = Math.max(0, Number(results[0] ?? 0) || 0);
    const dailyReserved = Math.max(0, Number(results[1] ?? 0) || 0);
    const projectUsed = executionId ? Math.max(0, Number(results[2] ?? 0) || 0) : 0;
    const projectReserved = executionId ? Math.max(0, Number(results[3] ?? 0) || 0) : 0;

    return {
      dailyLimit,
      dailyUsed,
      dailyReserved,
      dailyRemaining: Math.max(0, dailyLimit - dailyUsed - dailyReserved),
      projectLimit,
      projectUsed,
      projectReserved,
      projectRemaining: Math.max(0, projectLimit - projectUsed - projectReserved),
      perToolCosts: { ...OMNIA_PER_TOOL_COSTS },
      resetAtIso: getNextUtcMidnightIso(),
    };
  },

  async reserve(params): Promise<QuotaReservationResult> {
    const dailyBucket = getUtcDayBucket();
    const reservationId = params.reservationId || `res_${crypto.randomBytes(12).toString('hex')}`;
    const dailyLimit = getOmniaDailyQuotaLimit();
    const projectLimit = getOmniaProjectQuotaLimit();
    const payload = JSON.stringify({
      reservationId,
      ownerUid: params.ownerUid,
      executionId: params.executionId,
      stepId: params.stepId,
      units: params.units,
      dailyBucket,
      status: 'RESERVED',
      createdAt: new Date().toISOString(),
    });

    const result = await execUpstashCommand([
      'EVAL',
      LUA_RESERVE,
      3,
      dayKey(params.ownerUid, dailyBucket),
      projKey(params.ownerUid, params.executionId),
      resKey(reservationId),
      params.units,
      dailyLimit,
      projectLimit,
      DAY_TTL_SEC,
      PROJ_TTL_SEC,
      RESERVATION_TTL_SEC,
      payload,
    ]);

    const arr = Array.isArray(result) ? result : [];
    const ok = Number(arr[0]) === 1;
    const reasonStr = String(arr[1] || '');
    return {
      ok,
      reason: ok
        ? undefined
        : reasonStr === 'PROJECT_QUOTA_EXCEEDED'
        ? 'PROJECT_QUOTA_EXCEEDED'
        : 'DAILY_QUOTA_EXCEEDED',
      reservationId,
      dailyBucket,
      dailyUsed: Number(arr[2] ?? 0) || 0,
      dailyReserved: Number(arr[3] ?? 0) || 0,
      projectUsed: Number(arr[4] ?? 0) || 0,
      projectReserved: Number(arr[5] ?? 0) || 0,
    };
  },

  async settle(params): Promise<QuotaSettleResult> {
    const result = await execUpstashCommand([
      'EVAL',
      LUA_SETTLE,
      3,
      dayKey(params.ownerUid, params.dailyBucket),
      projKey(params.ownerUid, params.executionId),
      resKey(params.reservationId),
      params.units,
    ]);
    const arr = Array.isArray(result) ? result : [];
    return {
      ok: true,
      alreadyProcessed: Number(arr[0]) !== 1,
      dailyUsed: Number(arr[2] ?? 0) || 0,
      dailyReserved: Number(arr[3] ?? 0) || 0,
      projectUsed: Number(arr[4] ?? 0) || 0,
      projectReserved: Number(arr[5] ?? 0) || 0,
    };
  },

  async release(params): Promise<QuotaSettleResult> {
    const result = await execUpstashCommand([
      'EVAL',
      LUA_RELEASE,
      3,
      dayKey(params.ownerUid, params.dailyBucket),
      projKey(params.ownerUid, params.executionId),
      resKey(params.reservationId),
      params.units,
    ]);
    const arr = Array.isArray(result) ? result : [];
    return {
      ok: true,
      alreadyProcessed: Number(arr[0]) !== 1,
      dailyUsed: Number(arr[2] ?? 0) || 0,
      dailyReserved: Number(arr[3] ?? 0) || 0,
      projectUsed: Number(arr[4] ?? 0) || 0,
      projectReserved: Number(arr[5] ?? 0) || 0,
    };
  },

  async acquireLock(executionId: string): Promise<{ token: string } | null> {
    const token = crypto.randomBytes(16).toString('hex');
    const result = await execUpstashCommand([
      'SET',
      lockKey(executionId),
      token,
      'NX',
      'PX',
      LOCK_TTL_MS,
    ]);
    return result === 'OK' ? { token } : null;
  },

  async releaseLock(executionId: string, token: string): Promise<void> {
    try {
      await execUpstashCommand(['EVAL', LUA_RELEASE_LOCK, 1, lockKey(executionId), token]);
    } catch {
      // Lock will auto-expire after LOCK_TTL_MS
    }
  },

  async getIdempotency(ownerUid: string, key: string): Promise<IdempotencyRecord | null> {
    const raw = await execUpstashCommand(['GET', idemKey(ownerUid, key)]);
    if (typeof raw !== 'string' || !raw) return null;
    try {
      return JSON.parse(raw) as IdempotencyRecord;
    } catch {
      return null;
    }
  },

  async setIdempotency(ownerUid: string, key: string, record: IdempotencyRecord): Promise<void> {
    await execUpstashCommand([
      'SET',
      idemKey(ownerUid, key),
      JSON.stringify(record),
      'PX',
      IDEMPOTENCY_TTL_MS,
    ]);
  },

  async checkRateLimit(
    route: string,
    actorKey: string,
    maxRequests: number,
    windowMs: number
  ): Promise<boolean> {
    const now = Date.now();
    const windowStart = now - windowMs;
    const key = `${PREFIX}:rl:${route}:${actorKey}`;
    const member = `${now}:${crypto.randomBytes(6).toString('hex')}`;
    const results = await execUpstashBatch([
      ['ZREMRANGEBYSCORE', key, 0, windowStart],
      ['ZADD', key, now, member],
      ['ZCARD', key],
      ['PEXPIRE', key, windowMs],
    ]);
    const count = Number(results[2] ?? 0);
    if (count > maxRequests) {
      void execUpstashCommand(['ZREM', key, member]).catch(() => {});
      return false;
    }
    return true;
  },
};

export function getOmniaQuotaStore(): OmniaQuotaStoreAdapter {
  return testAdapterOverride || upstashAdapter;
}

export function isOmniaQuotaStoreConfigured(): boolean {
  return Boolean(testAdapterOverride) || resolveUpstashRedisConfig() !== null;
}
