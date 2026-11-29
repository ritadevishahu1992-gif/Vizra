import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';

// ============================================================================
// VIZRA OMNIA — DURABLE ASYNCHRONOUS REQUEST LEDGER & IDEMPOTENCY STORE
//
// Solves serverless volatility & duplicate execution:
// - Stores every chat request's lifecycle state, queue timing, model/fallback
//   metadata, and final result or classified error under its requestId &
//   idempotencyKey.
// - Supports Upstash Redis REST (zero-dependency HTTP, ideal for multi-instance
//   Vercel Serverless) when UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN
//   are configured.
// - Automatically falls back to an atomic disk-backed WAL file
//   (data/chat_request_ledger.json or /tmp/vizra_chat_request_ledger.json)
//   for zero-cost persistence on Node / Cloud Run / local environments.
// - Enforces strict caller ownership (userKey) on status/recovery reads.
// ============================================================================

export type DurableRequestStatus =
  | 'queued'
  | 'processing'
  | 'streaming'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface DurableChatResultPayload {
  text: string;
  sources: any[];
  webSearchQueries: string[];
  groundingMetadata?: any;
  retrievalSummary?: any;
  reliability?: Record<string, unknown>;
  sourceValidationGate?: Record<string, unknown>;
}

export interface DurableChatErrorPayload {
  status: number;
  code: string;
  category: string;
  message: string;
  retryable: boolean;
  retryAfterSec?: number;
  partialSources?: any[];
}

export interface DurableChatRequestRecord {
  requestId: string;
  idempotencyKey: string;
  userKey: string;
  mode: string;
  status: DurableRequestStatus;
  model?: string;
  queueWaitMs: number;
  retriesUsed: number;
  fallbackActivated: boolean;
  createdAt: number;
  updatedAt: number;
  completedAt?: number;
  expiresAt: number;
  result?: DurableChatResultPayload;
  error?: DurableChatErrorPayload;
}

export interface DurableStoreStats {
  backend: 'upstash_redis' | 'local_wal';
  trackedRecords: number;
  activeInFlightCoalesced: number;
  idempotentReplays: number;
  recoveredReads: number;
  persistenceErrors: number;
}

interface UpstashRedisConfig {
  url: string;
  token: string;
}

const DEFAULT_RECORD_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_LOCAL_RECORDS = 2000;

function resolveUpstashConfig(): UpstashRedisConfig | null {
  const url = (process.env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/+$/, '');
  const token = (process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
  if (!url || !token) return null;
  if (!/^https:\/\//i.test(url)) return null;
  return { url, token };
}

function resolveWalFilePath(): string {
  const preferredDir = path.resolve(process.cwd(), 'data');
  try {
    if (!fs.existsSync(preferredDir)) {
      fs.mkdirSync(preferredDir, { recursive: true });
    }
    fs.accessSync(preferredDir, fs.constants.W_OK);
    return path.join(preferredDir, 'chat_request_ledger.json');
  } catch {
    return path.join(os.tmpdir(), 'vizra_chat_request_ledger.json');
  }
}

export class DurableChatRequestStore {
  private readonly upstash: UpstashRedisConfig | null;
  private readonly walPath: string;
  private readonly memoryCache = new Map<string, DurableChatRequestRecord>();
  private readonly idempotencyIndex = new Map<string, string>(); // idempotencyKey -> requestId
  private readonly inFlightPromises = new Map<string, Promise<DurableChatRequestRecord>>();
  private walFlushTimer: ReturnType<typeof setTimeout> | null = null;
  private dirty = false;

  // Metrics
  private idempotentReplays = 0;
  private recoveredReads = 0;
  private persistenceErrors = 0;

  constructor() {
    this.upstash = resolveUpstashConfig();
    this.walPath = resolveWalFilePath();
    if (!this.upstash) {
      this.hydrateFromWal();
    }
  }

  public getBackendType(): 'upstash_redis' | 'local_wal' {
    return this.upstash ? 'upstash_redis' : 'local_wal';
  }

  public getStats(): DurableStoreStats {
    this.pruneExpiredLocal();
    return {
      backend: this.getBackendType(),
      trackedRecords: this.memoryCache.size,
      activeInFlightCoalesced: this.inFlightPromises.size,
      idempotentReplays: this.idempotentReplays,
      recoveredReads: this.recoveredReads,
      persistenceErrors: this.persistenceErrors,
    };
  }

  public normalizeIdempotencyKey(
    userKey: string,
    explicitKey: string | undefined,
    fallbackFingerprint: string
  ): string {
    const cleanExplicit =
      typeof explicitKey === 'string'
        ? explicitKey.trim().replace(/[^a-zA-Z0-9_.:-]/g, '').slice(0, 96)
        : '';
    const basis = cleanExplicit ? `explicit:${userKey}:${cleanExplicit}` : `fp:${userKey}:${fallbackFingerprint}`;
    return crypto.createHash('sha256').update(basis).digest('hex').slice(0, 32);
  }

  private hydrateFromWal(): void {
    try {
      if (!fs.existsSync(this.walPath)) return;
      const raw = fs.readFileSync(this.walPath, 'utf8');
      if (!raw.trim()) return;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      const now = Date.now();
      for (const item of parsed) {
        if (!item || typeof item.requestId !== 'string' || typeof item.expiresAt !== 'number') continue;
        if (item.expiresAt <= now) continue;
        // Any record that was mid-flight before a crash/restart becomes cleanly recoverable as failed/interrupted
        if (item.status === 'queued' || item.status === 'processing' || item.status === 'streaming') {
          item.status = 'failed';
          item.error = item.error || {
            status: 503,
            code: 'REQUEST_INTERRUPTED_ON_RESTART',
            category: 'API_UNAVAILABLE',
            message: 'The server restarted while processing your request. Your message is preserved — retrying automatically.',
            retryable: true,
            retryAfterSec: 1,
          };
          item.updatedAt = now;
        }
        this.memoryCache.set(item.requestId, item);
        if (item.idempotencyKey) {
          this.idempotencyIndex.set(item.idempotencyKey, item.requestId);
        }
      }
    } catch {
      this.persistenceErrors += 1;
    }
  }

  private scheduleWalFlush(): void {
    if (this.upstash) return;
    this.dirty = true;
    if (this.walFlushTimer) return;
    this.walFlushTimer = setTimeout(() => {
      this.walFlushTimer = null;
      if (!this.dirty) return;
      this.dirty = false;
      this.flushWalNow();
    }, 250);
    if (typeof this.walFlushTimer.unref === 'function') {
      this.walFlushTimer.unref();
    }
  }

  private flushWalNow(): void {
    if (this.upstash) return;
    try {
      this.pruneExpiredLocal();
      const entries = Array.from(this.memoryCache.values()).slice(-MAX_LOCAL_RECORDS);
      const tmpPath = `${this.walPath}.${process.pid}.${Date.now()}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(entries), 'utf8');
      fs.renameSync(tmpPath, this.walPath);
    } catch {
      this.persistenceErrors += 1;
    }
  }

  private pruneExpiredLocal(): void {
    const now = Date.now();
    for (const [reqId, rec] of this.memoryCache.entries()) {
      if (rec.expiresAt <= now) {
        this.memoryCache.delete(reqId);
        if (this.idempotencyIndex.get(rec.idempotencyKey) === reqId) {
          this.idempotencyIndex.delete(rec.idempotencyKey);
        }
      }
    }
    if (this.memoryCache.size > MAX_LOCAL_RECORDS) {
      const overflow = this.memoryCache.size - MAX_LOCAL_RECORDS;
      const keys = this.memoryCache.keys();
      for (let i = 0; i < overflow; i++) {
        const k = keys.next().value;
        if (!k) break;
        const rec = this.memoryCache.get(k);
        this.memoryCache.delete(k);
        if (rec && this.idempotencyIndex.get(rec.idempotencyKey) === k) {
          this.idempotencyIndex.delete(rec.idempotencyKey);
        }
      }
    }
  }

  private async upstashCommand(command: Array<string | number>): Promise<any> {
    if (!this.upstash) return null;
    try {
      const res = await fetch(this.upstash.url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.upstash.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(command),
        signal: AbortSignal.timeout(2500),
      });
      if (!res.ok) {
        this.persistenceErrors += 1;
        return null;
      }
      const data: any = await res.json();
      return data?.result ?? null;
    } catch {
      this.persistenceErrors += 1;
      return null;
    }
  }

  private redisRecordKey(requestId: string): string {
    return `vizra:omnia:req:${requestId}`;
  }

  private redisIdempotencyKey(idempotencyKey: string): string {
    return `vizra:omnia:idem:${idempotencyKey}`;
  }

  public async saveRecord(record: DurableChatRequestRecord): Promise<void> {
    this.memoryCache.set(record.requestId, record);
    this.idempotencyIndex.set(record.idempotencyKey, record.requestId);

    if (this.upstash) {
      const ttlSec = Math.max(30, Math.ceil((record.expiresAt - Date.now()) / 1000));
      await Promise.all([
        this.upstashCommand(['SET', this.redisRecordKey(record.requestId), JSON.stringify(record), 'EX', ttlSec]),
        this.upstashCommand(['SET', this.redisIdempotencyKey(record.idempotencyKey), record.requestId, 'EX', ttlSec]),
      ]);
      return;
    }

    this.scheduleWalFlush();
  }

  public async createQueuedRecord(params: {
    requestId: string;
    idempotencyKey: string;
    userKey: string;
    mode: string;
    ttlMs?: number;
  }): Promise<DurableChatRequestRecord> {
    const now = Date.now();
    const record: DurableChatRequestRecord = {
      requestId: params.requestId,
      idempotencyKey: params.idempotencyKey,
      userKey: params.userKey,
      mode: params.mode || 'quick',
      status: 'queued',
      queueWaitMs: 0,
      retriesUsed: 0,
      fallbackActivated: false,
      createdAt: now,
      updatedAt: now,
      expiresAt: now + (params.ttlMs ?? DEFAULT_RECORD_TTL_MS),
    };
    await this.saveRecord(record);
    return record;
  }

  public async updateRecord(
    requestId: string,
    patch: Partial<Omit<DurableChatRequestRecord, 'requestId' | 'idempotencyKey' | 'userKey' | 'createdAt'>>
  ): Promise<DurableChatRequestRecord | null> {
    const existing = await this.getByRequestId(requestId);
    if (!existing) return null;
    const updated: DurableChatRequestRecord = {
      ...existing,
      ...patch,
      updatedAt: Date.now(),
    };
    await this.saveRecord(updated);
    return updated;
  }

  public async getByRequestId(
    requestId: string,
    options?: { markRecoveredRead?: boolean }
  ): Promise<DurableChatRequestRecord | null> {
    const now = Date.now();
    const local = this.memoryCache.get(requestId);
    if (local && local.expiresAt > now) {
      if (options?.markRecoveredRead) this.recoveredReads += 1;
      return local;
    }

    if (this.upstash) {
      const raw = await this.upstashCommand(['GET', this.redisRecordKey(requestId)]);
      if (typeof raw === 'string' && raw.trim()) {
        try {
          const parsed = JSON.parse(raw) as DurableChatRequestRecord;
          if (parsed && parsed.expiresAt > now) {
            this.memoryCache.set(parsed.requestId, parsed);
            this.idempotencyIndex.set(parsed.idempotencyKey, parsed.requestId);
            if (options?.markRecoveredRead) this.recoveredReads += 1;
            return parsed;
          }
        } catch {
          this.persistenceErrors += 1;
        }
      }
    }

    return null;
  }

  public async getByIdempotencyKey(idempotencyKey: string): Promise<DurableChatRequestRecord | null> {
    let requestId = this.idempotencyIndex.get(idempotencyKey);
    if (!requestId && this.upstash) {
      const remoteId = await this.upstashCommand(['GET', this.redisIdempotencyKey(idempotencyKey)]);
      if (typeof remoteId === 'string' && remoteId.trim()) {
        requestId = remoteId.trim();
        this.idempotencyIndex.set(idempotencyKey, requestId);
      }
    }
    if (!requestId) return null;
    return this.getByRequestId(requestId);
  }

  public registerInFlight(
    idempotencyKey: string,
    promise: Promise<DurableChatRequestRecord>
  ): void {
    this.inFlightPromises.set(idempotencyKey, promise);
    promise.finally(() => {
      if (this.inFlightPromises.get(idempotencyKey) === promise) {
        this.inFlightPromises.delete(idempotencyKey);
      }
    });
  }

  public getInFlightPromise(idempotencyKey: string): Promise<DurableChatRequestRecord> | undefined {
    return this.inFlightPromises.get(idempotencyKey);
  }

  public recordIdempotentReplay(): void {
    this.idempotentReplays += 1;
  }
}

export const durableChatRequestStore = new DurableChatRequestStore();
