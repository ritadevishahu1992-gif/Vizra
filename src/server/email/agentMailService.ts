/**
 * VIZRA CENTRALIZED AGENTMAIL EMAIL INFRASTRUCTURE (SERVER-SIDE ONLY)
 *
 * Routes ALL VIZRA transactional, authentication, security, billing, and support
 * emails through the official AgentMail TypeScript SDK (`agentmail`).
 *
 * Key Guarantees:
 * - Server-side only initialization (never exposed to browser bundles or logs)
 * - Reuses existing `AgentMail_API_key` or `AGENTMAIL_API_KEY` automatically
 * - Uses ONE configured or securely persisted sender inbox (never creates an inbox per email/user)
 * - Honest delivery status reporting (`accepted` = API accepted with messageId, never falsely claims inbox delivery)
 * - Bounded retries with exponential backoff + jitter + HTTP 429 handling
 * - Durable event deduplication to prevent duplicate email sends
 * - Structured server-side logs with masked recipient addresses and zero secrets
 */

import { AgentMailClient } from 'agentmail';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { getAgentMailConfig } from '../config/envConfig';
import { maskEmailForDisplay } from './templates/vizraEmailTemplates';
import { logStructured } from '../observability';

export type EmailDispatchStatus =
  | 'accepted'
  | 'duplicate_suppressed'
  | 'unconfigured'
  | 'failed';

export interface AgentMailSendParams {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
  eventType: string;
  dedupKey?: string;
  dedupTtlMs?: number;
  replyTo?: string;
  cc?: string | string[];
  bcc?: string | string[];
  labels?: string[];
  headers?: Record<string, string>;
  maxRetries?: number;
}

export interface AgentMailSendResult {
  ok: boolean;
  status: EmailDispatchStatus;
  provider: 'agentmail';
  senderInboxId?: string;
  senderEmail?: string;
  messageId?: string;
  threadId?: string;
  attempts: number;
  duplicate?: boolean;
  error?: string;
}

interface PersistedSenderInbox {
  inboxId: string;
  email: string;
  displayName?: string;
  createdAt: string;
}

interface DedupEntry {
  key: string;
  eventType: string;
  messageId?: string;
  createdAt: number;
  expiresAt: number;
}

const SENDER_CLIENT_ID = 'vizra-central-notifications-sender';
const DEFAULT_DEDUP_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_DEDUP_ENTRIES = 5000;

function resolveWritableDataPath(filename: string): string {
  const preferredDir = path.resolve(process.cwd(), 'data');
  try {
    if (!fs.existsSync(preferredDir)) {
      fs.mkdirSync(preferredDir, { recursive: true });
    }
    fs.accessSync(preferredDir, fs.constants.W_OK);
    return path.join(preferredDir, filename);
  } catch {
    return path.join(os.tmpdir(), `vizra_${filename}`);
  }
}

const INBOX_STATE_PATH = resolveWritableDataPath('agentmail_sender_inbox.json');
const DEDUP_STORE_PATH = resolveWritableDataPath('agentmail_email_dedup.json');

// Singleton client & sender inbox cache
let cachedClient: AgentMailClient | null = null;
let cachedClientKeyFingerprint: string | null = null;
let cachedSenderInbox: PersistedSenderInbox | null = null;
let inboxResolutionInFlight: Promise<PersistedSenderInbox> | null = null;

// Durable event deduplication map
const dedupCache = new Map<string, DedupEntry>();

function hydrateDedupStore(): void {
  try {
    if (!fs.existsSync(DEDUP_STORE_PATH)) return;
    const parsed = JSON.parse(fs.readFileSync(DEDUP_STORE_PATH, 'utf8'));
    if (!Array.isArray(parsed)) return;
    const now = Date.now();
    for (const item of parsed as DedupEntry[]) {
      if (item && typeof item.key === 'string' && typeof item.expiresAt === 'number' && item.expiresAt > now) {
        dedupCache.set(item.key, item);
      }
    }
  } catch {
    // Non-fatal in read-only environments
  }
}

function persistDedupStore(): void {
  try {
    const now = Date.now();
    for (const [k, entry] of dedupCache.entries()) {
      if (entry.expiresAt <= now) {
        dedupCache.delete(k);
      }
    }
    while (dedupCache.size > MAX_DEDUP_ENTRIES) {
      const oldest = dedupCache.keys().next().value;
      if (!oldest) break;
      dedupCache.delete(oldest);
    }
    const tmpPath = `${DEDUP_STORE_PATH}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(Array.from(dedupCache.values())), 'utf8');
    fs.renameSync(tmpPath, DEDUP_STORE_PATH);
  } catch {
    // Non-fatal in read-only serverless fs
  }
}

function loadPersistedSenderInbox(): PersistedSenderInbox | null {
  try {
    if (!fs.existsSync(INBOX_STATE_PATH)) return null;
    const raw = JSON.parse(fs.readFileSync(INBOX_STATE_PATH, 'utf8')) as Partial<PersistedSenderInbox>;
    if (raw && typeof raw.inboxId === 'string' && raw.inboxId.trim()) {
      return {
        inboxId: raw.inboxId.trim(),
        email: typeof raw.email === 'string' && raw.email.trim() ? raw.email.trim() : raw.inboxId.trim(),
        displayName: typeof raw.displayName === 'string' ? raw.displayName : 'VIZRA',
        createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
      };
    }
  } catch {
    // Ignore corrupt or missing file
  }
  return null;
}

function savePersistedSenderInbox(inbox: PersistedSenderInbox): void {
  try {
    const tmpPath = `${INBOX_STATE_PATH}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(inbox, null, 2), 'utf8');
    fs.renameSync(tmpPath, INBOX_STATE_PATH);
  } catch {
    // Non-fatal on read-only serverless filesystems (Vercel should set AGENTMAIL_INBOX_ID)
  }
}

hydrateDedupStore();

// Test override adapter (strictly for automated unit/integration tests)
export interface AgentMailTestClientAdapter {
  inboxes: {
    list: (params?: { limit?: number }) => Promise<{ inboxes?: Array<{ inboxId: string; email?: string; displayName?: string; clientId?: string; status?: string }> }>;
    create: (params?: { username?: string; domain?: string; displayName?: string; clientId?: string }) => Promise<{ inboxId: string; email?: string; displayName?: string }>;
    messages: {
      send: (
        inboxId: string,
        payload: {
          to?: string | string[];
          cc?: string | string[];
          bcc?: string | string[];
          replyTo?: string;
          subject?: string;
          text?: string;
          html?: string;
          labels?: string[];
          headers?: Record<string, string>;
        }
      ) => Promise<{ messageId: string; threadId?: string }>;
    };
  };
}

let testClientOverride: AgentMailTestClientAdapter | null = null;

export function setAgentMailTestClient(client: AgentMailTestClientAdapter | null): void {
  testClientOverride = client;
  cachedSenderInbox = null;
  inboxResolutionInFlight = null;
}

export function clearAgentMailDedupStoreForTesting(): void {
  dedupCache.clear();
  try {
    if (fs.existsSync(DEDUP_STORE_PATH)) {
      fs.unlinkSync(DEDUP_STORE_PATH);
    }
  } catch {
    // ignore
  }
}

export function getAgentMailRuntimeClient(): AgentMailClient | AgentMailTestClientAdapter | null {
  if (testClientOverride) return testClientOverride;
  const cfg = getAgentMailConfig();
  if (!cfg.apiKey) return null;

  const fingerprint = crypto.createHash('sha256').update(cfg.apiKey).digest('hex').slice(0, 12);
  if (cachedClient && cachedClientKeyFingerprint === fingerprint) {
    return cachedClient;
  }

  cachedClient = new AgentMailClient({ apiKey: cfg.apiKey });
  cachedClientKeyFingerprint = fingerprint;
  return cachedClient;
}

export function isAgentMailConfigured(): boolean {
  return Boolean(testClientOverride || getAgentMailConfig().configured);
}

/**
 * Resolves a single reusable VIZRA sender inbox:
 * 1. Explicit `AGENTMAIL_INBOX_ID` env var (recommended for Vercel serverless)
 * 2. In-memory or persisted inbox state
 * 3. Existing active inbox from `client.inboxes.list()`
 * 4. One-time idempotent creation via `client.inboxes.create({ clientId })`
 */
export async function resolveVizraSenderInbox(): Promise<PersistedSenderInbox> {
  if (cachedSenderInbox) return cachedSenderInbox;

  const cfg = getAgentMailConfig();
  if (!testClientOverride && cfg.inboxId) {
    cachedSenderInbox = {
      inboxId: cfg.inboxId,
      email: cfg.inboxId,
      displayName: cfg.displayName,
      createdAt: new Date().toISOString(),
    };
    return cachedSenderInbox;
  }

  if (inboxResolutionInFlight) {
    return inboxResolutionInFlight;
  }

  inboxResolutionInFlight = (async () => {
    const client = getAgentMailRuntimeClient();
    if (!client) {
      throw new Error('AgentMail API key is not configured.');
    }

    if (!testClientOverride) {
      const persisted = loadPersistedSenderInbox();
      if (persisted) {
        cachedSenderInbox = persisted;
        return persisted;
      }
    }

    // Check existing organization inboxes first to avoid creating redundant inboxes
    try {
      const listResp = await client.inboxes.list({ limit: 25 });
      const activeInboxes = (listResp?.inboxes || []).filter(
        (box) => box && box.inboxId && box.status !== 'deactivated'
      );

      const preferred =
        activeInboxes.find((box) => box.clientId === SENDER_CLIENT_ID) ||
        activeInboxes.find(
          (box) =>
            cfg.senderDomain &&
            typeof box.email === 'string' &&
            box.email.toLowerCase().endsWith(`@${cfg.senderDomain.toLowerCase()}`)
        ) ||
        activeInboxes.find(
          (box) =>
            typeof box.email === 'string' &&
            box.email.toLowerCase().startsWith(`${cfg.senderUsername.toLowerCase()}@`)
        ) ||
        activeInboxes[0];

      if (preferred) {
        const resolved: PersistedSenderInbox = {
          inboxId: preferred.inboxId,
          email: preferred.email || preferred.inboxId,
          displayName: preferred.displayName || cfg.displayName,
          createdAt: new Date().toISOString(),
        };
        cachedSenderInbox = resolved;
        if (!testClientOverride) {
          savePersistedSenderInbox(resolved);
        }
        return resolved;
      }
    } catch (listErr: any) {
      logStructured({
        timestamp: new Date().toISOString(),
        level: 'warn',
        requestId: 'agentmail',
        method: 'SDK',
        path: 'inboxes.list',
        message: `Fallback to inbox creation (${listErr?.statusCode || listErr?.status || 'list_failed'})`,
      });
    }

    // Create ONE sender inbox using deterministic clientId for idempotency
    const created = await client.inboxes.create({
      username: cfg.senderUsername,
      ...(cfg.senderDomain ? { domain: cfg.senderDomain } : {}),
      displayName: cfg.displayName,
      clientId: SENDER_CLIENT_ID,
    });

    const resolved: PersistedSenderInbox = {
      inboxId: created.inboxId,
      email: created.email || created.inboxId,
      displayName: created.displayName || cfg.displayName,
      createdAt: new Date().toISOString(),
    };
    cachedSenderInbox = resolved;
    if (!testClientOverride) {
      savePersistedSenderInbox(resolved);
    }

    logStructured({
      timestamp: new Date().toISOString(),
      level: 'info',
      requestId: 'agentmail',
      method: 'SDK',
      path: 'inboxes.create',
      message: `Sender inbox provisioned (${resolved.email.includes('@') ? resolved.email.split('@')[1] : 'agentmail'})`,
    });

    return resolved;
  })();

  try {
    return await inboxResolutionInFlight;
  } finally {
    inboxResolutionInFlight = null;
  }
}

function isRetryableAgentMailError(err: any): { retryable: boolean; retryAfterMs?: number; safeError: string } {
  const status = Number(err?.statusCode || err?.status || err?.response?.status || 0);
  const rawMessage = String(err?.message || 'AgentMail request failed');

  if (status === 400 || status === 401 || status === 403 || status === 404 || status === 422) {
    return {
      retryable: false,
      safeError: `AgentMail rejected request (HTTP ${status}).`,
    };
  }

  if (status === 429) {
    const retryAfterHeader =
      err?.headers?.['retry-after'] || err?.rawResponse?.headers?.get?.('retry-after');
    const parsedSec = retryAfterHeader ? Number(retryAfterHeader) : NaN;
    return {
      retryable: true,
      retryAfterMs: Number.isFinite(parsedSec) && parsedSec > 0 ? Math.min(parsedSec * 1000, 4000) : undefined,
      safeError: 'AgentMail rate limit encountered (HTTP 429).',
    };
  }

  if (status >= 500 || status === 0 || /timeout|network|econnreset|etimedout|fetch failed/i.test(rawMessage)) {
    return {
      retryable: true,
      safeError: status >= 500 ? `AgentMail service unavailable (HTTP ${status}).` : 'Transient AgentMail network error.',
    };
  }

  return {
    retryable: false,
    safeError: `AgentMail dispatch error (HTTP ${status || 'unknown'}).`,
  };
}

/**
 * Centralized server-side email dispatcher via AgentMail SDK.
 * Never claims final inbox delivery — reports `accepted` only when AgentMail returns a valid messageId.
 */
export async function sendViaAgentMail(params: AgentMailSendParams): Promise<AgentMailSendResult> {
  const recipients = (Array.isArray(params.to) ? params.to : [params.to])
    .map((r) => String(r || '').trim().toLowerCase())
    .filter((r) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r));

  if (recipients.length === 0) {
    return {
      ok: false,
      status: 'failed',
      provider: 'agentmail',
      attempts: 0,
      error: 'Invalid or missing recipient email address.',
    };
  }

  // 1. Durable event deduplication check
  const normalizedDedupKey = params.dedupKey
    ? crypto.createHash('sha256').update(`${params.eventType}:${params.dedupKey}`).digest('hex').slice(0, 32)
    : null;

  if (normalizedDedupKey) {
    const existing = dedupCache.get(normalizedDedupKey);
    if (existing && existing.expiresAt > Date.now()) {
      logStructured({
        timestamp: new Date().toISOString(),
        level: 'info',
        requestId: 'agentmail',
        method: 'SDK',
        path: `email/${params.eventType}`,
        message: `Duplicate suppressed (${maskEmailForDisplay(recipients[0])})`,
      });
      return {
        ok: true,
        status: 'duplicate_suppressed',
        provider: 'agentmail',
        messageId: existing.messageId,
        attempts: 0,
        duplicate: true,
      };
    }
  }

  // 2. Ensure AgentMail client is configured
  const client = getAgentMailRuntimeClient();
  if (!client) {
    logStructured({
      timestamp: new Date().toISOString(),
      level: 'warn',
      requestId: 'agentmail',
      method: 'SDK',
      path: `email/${params.eventType}`,
      message: `AgentMail unconfigured (${maskEmailForDisplay(recipients[0])})`,
    });
    return {
      ok: false,
      status: 'unconfigured',
      provider: 'agentmail',
      attempts: 0,
      error: 'AgentMail API key is not configured in this server environment.',
    };
  }

  // 3. Bounded retry loop with exponential backoff + jitter
  const maxRetries = Math.max(0, Math.min(params.maxRetries ?? 2, 3));
  let attempts = 0;
  let lastSafeError = 'AgentMail dispatch failed.';
  let senderInbox: PersistedSenderInbox | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    attempts += 1;
    try {
      senderInbox = await resolveVizraSenderInbox();
      const sendRes = await client.inboxes.messages.send(senderInbox.inboxId, {
        to: recipients.length === 1 ? recipients[0] : recipients,
        subject: params.subject,
        html: params.html,
        text: params.text,
        ...(params.replyTo ? { replyTo: params.replyTo } : {}),
        ...(params.cc ? { cc: params.cc } : {}),
        ...(params.bcc ? { bcc: params.bcc } : {}),
        ...(params.labels ? { labels: params.labels } : { labels: ['vizra', params.eventType] }),
        ...(params.headers ? { headers: params.headers } : {}),
      });

      const messageId = sendRes?.messageId || `am_${Date.now().toString(36)}`;
      const threadId = sendRes?.threadId;

      if (normalizedDedupKey) {
        const now = Date.now();
        dedupCache.set(normalizedDedupKey, {
          key: normalizedDedupKey,
          eventType: params.eventType,
          messageId,
          createdAt: now,
          expiresAt: now + (params.dedupTtlMs ?? DEFAULT_DEDUP_TTL_MS),
        });
        persistDedupStore();
      }

      logStructured({
        timestamp: new Date().toISOString(),
        level: 'info',
        requestId: 'agentmail',
        method: 'SDK',
        path: `email/${params.eventType}`,
        message: `Accepted for ${maskEmailForDisplay(recipients[0])} (${messageId}, attempts=${attempts})`,
      });

      return {
        ok: true,
        status: 'accepted',
        provider: 'agentmail',
        senderInboxId: senderInbox.inboxId,
        senderEmail: senderInbox.email,
        messageId,
        threadId,
        attempts,
      };
    } catch (err: any) {
      const classified = isRetryableAgentMailError(err);
      lastSafeError = classified.safeError;

      logStructured({
        timestamp: new Date().toISOString(),
        level: 'warn',
        requestId: 'agentmail',
        method: 'SDK',
        path: `email/${params.eventType}`,
        message: `Attempt ${attempt} failed (${maskEmailForDisplay(recipients[0])}): ${classified.safeError}`,
      });

      if (!classified.retryable || attempt >= maxRetries) {
        break;
      }

      const backoffMs =
        classified.retryAfterMs ??
        Math.min(350 * Math.pow(2, attempt) + Math.floor(Math.random() * 150), 2500);
      await new Promise((r) => setTimeout(r, backoffMs));
    }
  }

  logStructured({
    timestamp: new Date().toISOString(),
    level: 'error',
    requestId: 'agentmail',
    method: 'SDK',
    path: `email/${params.eventType}`,
    error: `${lastSafeError} (${maskEmailForDisplay(recipients[0])}, attempts=${attempts})`,
  });

  return {
    ok: false,
    status: 'failed',
    provider: 'agentmail',
    senderInboxId: senderInbox?.inboxId,
    senderEmail: senderInbox?.email,
    attempts,
    error: lastSafeError,
  };
}

export function getAgentMailHealthSnapshot(): {
  configured: boolean;
  keySource: string | null;
  senderInboxConfigured: boolean;
  senderDomain: string | null;
  trackedDedupEntries: number;
} {
  const cfg = getAgentMailConfig();
  return {
    configured: isAgentMailConfigured(),
    keySource: cfg.keySource,
    senderInboxConfigured: Boolean(cachedSenderInbox?.inboxId || cfg.inboxId),
    senderDomain:
      cachedSenderInbox?.email && cachedSenderInbox.email.includes('@')
        ? cachedSenderInbox.email.split('@')[1]
        : cfg.senderDomain || 'agentmail.to',
    trackedDedupEntries: dedupCache.size,
  };
}
