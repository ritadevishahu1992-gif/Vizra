import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type { Express, Request, Response } from 'express';
import {
  SlidingWindowRateLimiter,
  safeFetchExternalUrl,
  validateExternalUrlForSSRF,
  isProductionEnv,
} from '../security';
import { getGoogleSheetsConsentConfig } from '../config/envConfig';
import { verifySupabaseAccessToken } from '../authVerification';
import {
  isUpstashRedisConfigured,
  parseCookiesFromHeader,
  signCapabilityToken,
  upstashGetJson,
  upstashSetJson,
  verifyCapabilityToken,
} from '../redisStore';

export const CURRENT_CONSENT_VERSION = '2.0';
export const CURRENT_POLICY_VERSION = '2026-12-06';
export const CURRENT_CONSENT_INTERFACE_VERSION = 'v1.0-banner-modal';
export const CONSENT_RETENTION_DAYS = 365;

export type ConsentActionType =
  | 'ACCEPT_ALL'
  | 'REJECT_OPTIONAL'
  | 'REJECT_NON_ESSENTIAL'
  | 'CUSTOMIZE'
  | 'WITHDRAW';

export type ConsentSourceType =
  | 'Cookie Banner'
  | 'Settings'
  | 'Privacy Request Center'
  | 'Cookie Policy Page'
  | 'Footer Settings'
  | 'Omnia Workspace'
  | 'Advertising Disclosure';

export interface ConsentRecord {
  consentVersion: string;
  policyVersion: string;
  consentInterfaceVersion: string;
  necessary: true;
  analytics: boolean;
  functional: boolean;
  advertising: boolean;
  marketing: boolean;
  action: ConsentActionType;
  timestamp: string;
  withdrawnAt: string | null;
  retentionExpiresAt: string;
  consentId: string;
  source: ConsentSourceType;
  ownerUid?: string;
}

export interface ConsentAuditEvent extends ConsentRecord {
  eventId: string;
  region: string;
  sheetsSyncStatus: 'synced' | 'skipped_unconfigured' | 'failed_gracefully';
}

export type PrivacyRequestType =
  | 'DATA_ACCESS'
  | 'DATA_CORRECTION'
  | 'CONSENT_INQUIRY'
  | 'ACCOUNT_DELETION_ASSISTANCE';

export interface PrivacyRequestRecord {
  requestId: string;
  uid: string;
  emailMasked: string;
  type: PrivacyRequestType;
  field?: string;
  requestedValue?: string;
  details: string;
  status: 'COMPLETED' | 'RECEIVED' | 'QUEUED_FOR_VERIFICATION';
  submittedAt: string;
  confirmedAt: string;
}

interface ConsentStoreData {
  version: string;
  recordsByConsentId: Record<string, ConsentRecord>;
  auditHistory: ConsentAuditEvent[];
}

interface PrivacyRequestStoreData {
  requests: PrivacyRequestRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const CONSENT_STORE_PATH = path.join(DATA_DIR, 'consent_store.json');
const PRIVACY_REQUESTS_STORE_PATH = path.join(DATA_DIR, 'privacy_requests_store.json');

// Dedicated rate limiter for consent & privacy request endpoints (30 req / minute per client key)
export const consentRateLimiter = new SlidingWindowRateLimiter({
  windowMs: 60 * 1000,
  max: 30,
  name: 'consent_api',
});

// In-memory deduplication cache (prevents duplicate submissions within 5 seconds)
const recentSubmissionHashes = new Map<string, { timestamp: number; event: ConsentAuditEvent }>();

function pruneExpiredConsentData(store: ConsentStoreData): void {
  const cutoffMs = Date.now() - CONSENT_RETENTION_DAYS * 24 * 60 * 60 * 1000;
  for (const [id, rec] of Object.entries(store.recordsByConsentId)) {
    const recMs = Date.parse(rec.timestamp || '');
    if (Number.isFinite(recMs) && recMs < cutoffMs) {
      delete store.recordsByConsentId[id];
    }
  }
  store.auditHistory = store.auditHistory.filter((evt) => {
    const evtMs = Date.parse(evt.timestamp || '');
    return !Number.isFinite(evtMs) || evtMs >= cutoffMs;
  });
}

function ensureStoreLoaded(): ConsentStoreData {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(CONSENT_STORE_PATH)) {
      const raw = fs.readFileSync(CONSENT_STORE_PATH, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        const loaded: ConsentStoreData = {
          version: CURRENT_CONSENT_VERSION,
          recordsByConsentId: parsed.recordsByConsentId || {},
          auditHistory: Array.isArray(parsed.auditHistory) ? parsed.auditHistory : [],
        };
        pruneExpiredConsentData(loaded);
        return loaded;
      }
    }
  } catch {
    // Fallback to clean in-memory store if disk read fails
  }
  return {
    version: CURRENT_CONSENT_VERSION,
    recordsByConsentId: {},
    auditHistory: [],
  };
}

let memoryStore: ConsentStoreData = ensureStoreLoaded();

function persistStore(store: ConsentStoreData): void {
  try {
    pruneExpiredConsentData(store);
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    // Bound audit history to most recent 2,000 events to prevent unbounded disk growth
    if (store.auditHistory.length > 2000) {
      store.auditHistory = store.auditHistory.slice(-2000);
    }
    fs.writeFileSync(CONSENT_STORE_PATH, JSON.stringify(store, null, 2), 'utf-8');
  } catch {
    // Non-fatal in read-only serverless environments; in-memory state remains authoritative for instance lifetime
  }
}

function loadPrivacyRequestsStore(): PrivacyRequestStoreData {
  try {
    if (fs.existsSync(PRIVACY_REQUESTS_STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(PRIVACY_REQUESTS_STORE_PATH, 'utf-8'));
      if (parsed && Array.isArray(parsed.requests)) {
        return { requests: parsed.requests };
      }
    }
  } catch {
    // Fallback to clean store
  }
  return { requests: [] };
}

let privacyRequestMemoryStore: PrivacyRequestStoreData = loadPrivacyRequestsStore();

function persistPrivacyRequestsStore(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (privacyRequestMemoryStore.requests.length > 1000) {
      privacyRequestMemoryStore.requests = privacyRequestMemoryStore.requests.slice(-1000);
    }
    fs.writeFileSync(
      PRIVACY_REQUESTS_STORE_PATH,
      JSON.stringify(privacyRequestMemoryStore, null, 2),
      'utf-8'
    );
  } catch {
    // Non-fatal in read-only serverless environments
  }
}

export function getConsentRecordsForOwner(uid: string): {
  records: ConsentRecord[];
  history: ConsentAuditEvent[];
} {
  if (!uid) return { records: [], history: [] };
  const records = Object.values(memoryStore.recordsByConsentId).filter(
    (rec) => rec.ownerUid === uid
  );
  const ownedIds = new Set(records.map((r) => r.consentId));
  const history = memoryStore.auditHistory.filter(
    (evt) => evt.ownerUid === uid || ownedIds.has(evt.consentId)
  );
  return { records, history };
}

export function purgeConsentRecordsForOwner(uid: string): number {
  if (!uid) return 0;
  let removed = 0;
  const ownedIds = new Set<string>();
  for (const [id, rec] of Object.entries(memoryStore.recordsByConsentId)) {
    if (rec.ownerUid === uid) {
      ownedIds.add(id);
      delete memoryStore.recordsByConsentId[id];
      removed += 1;
    }
  }
  if (ownedIds.size > 0) {
    memoryStore.auditHistory = memoryStore.auditHistory.filter(
      (evt) => evt.ownerUid !== uid && !ownedIds.has(evt.consentId)
    );
    persistStore(memoryStore);
  }
  return removed;
}

export function purgePrivacyRequestsForUser(uid: string): number {
  if (!uid) return 0;
  const before = privacyRequestMemoryStore.requests.length;
  privacyRequestMemoryStore.requests = privacyRequestMemoryStore.requests.filter(
    (req) => req.uid !== uid
  );
  const removed = before - privacyRequestMemoryStore.requests.length;
  if (removed > 0) {
    persistPrivacyRequestsStore();
  }
  return removed;
}

export function isValidConsentId(id: unknown): id is string {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{8,80}$/.test(id.trim());
}

export function isValidConsentAction(action: unknown): action is ConsentActionType {
  return (
    action === 'ACCEPT_ALL' ||
    action === 'REJECT_OPTIONAL' ||
    action === 'REJECT_NON_ESSENTIAL' ||
    action === 'CUSTOMIZE' ||
    action === 'WITHDRAW'
  );
}

export function normalizeConsentSource(source: unknown): ConsentSourceType {
  if (source === 'Settings' || source === 'settings') return 'Settings';
  if (source === 'Privacy Request Center' || source === 'privacy_center') {
    return 'Privacy Request Center';
  }
  if (source === 'Cookie Policy Page' || source === 'cookie_policy') return 'Cookie Policy Page';
  if (source === 'Footer Settings' || source === 'footer') return 'Footer Settings';
  if (source === 'Omnia Workspace' || source === 'omnia') return 'Omnia Workspace';
  if (source === 'Advertising Disclosure' || source === 'advertising_disclosure') {
    return 'Advertising Disclosure';
  }
  return 'Cookie Banner';
}

/**
 * Extracts only a 2-letter ISO country/region header if reliably provided by the edge network
 * (e.g. Vercel `x-vercel-ip-country`). Never reads or logs raw IP addresses.
 */
export function extractLawfulRegionHeader(req: Request): string {
  const vercelCountry = req.headers['x-vercel-ip-country'];
  if (typeof vercelCountry === 'string' && /^[A-Z]{2}$/i.test(vercelCountry.trim())) {
    return vercelCountry.trim().toUpperCase();
  }
  const cfCountry = req.headers['cf-ipcountry'];
  if (
    typeof cfCountry === 'string' &&
    /^[A-Z]{2}$/i.test(cfCountry.trim()) &&
    cfCountry.trim().toUpperCase() !== 'XX'
  ) {
    return cfCountry.trim().toUpperCase();
  }
  return 'N/A';
}

/**
 * Checks whether Google Sheets audit export is configured via environment variables.
 */
export function isGoogleSheetsConsentConfigured(): {
  configured: boolean;
  mode: 'service_account' | 'webhook' | 'none';
} {
  const cfg = getGoogleSheetsConsentConfig();
  return { configured: cfg.configured, mode: cfg.mode };
}

/**
 * Generates a short-lived Google OAuth2 access token using Node's native crypto module
 * for Service Account authentication to Google Sheets API v4.
 */
async function getGoogleServiceAccountAccessToken(
  clientEmail: string,
  rawPrivateKey: string
): Promise<string> {
  const privateKey = rawPrivateKey.replace(/\\n/g, '\n');
  const nowSec = Math.floor(Date.now() / 1000);

  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const claimSet = Buffer.from(
    JSON.stringify({
      iss: clientEmail,
      scope: 'https://www.googleapis.com/auth/spreadsheets',
      aud: 'https://oauth2.googleapis.com/token',
      exp: nowSec + 3600,
      iat: nowSec,
    })
  ).toString('base64url');

  const unsignedJwt = `${header}.${claimSet}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(unsignedJwt);
  signer.end();
  const signature = signer.sign(privateKey, 'base64url');
  const jwt = `${unsignedJwt}.${signature}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }).toString(),
  });

  if (!tokenRes.ok) {
    throw new Error(`Google OAuth token exchange failed with HTTP ${tokenRes.status}`);
  }
  const tokenJson = (await tokenRes.json()) as { access_token?: string };
  if (!tokenJson.access_token) {
    throw new Error('Missing access_token in Google OAuth response');
  }
  return tokenJson.access_token;
}

/**
 * Formats a consent event into the 12-column row specification for Google Sheets.
 */
export function formatConsentRowForSheets(event: ConsentAuditEvent): (string | boolean)[] {
  return [
    event.eventId,           // 1. Consent Event ID
    event.timestamp,         // 2. Timestamp (UTC)
    event.consentVersion,    // 3. Consent Version
    event.consentId,         // 4. Anonymous Consent ID
    event.action,            // 5. Action: ACCEPT_ALL / REJECT_OPTIONAL / CUSTOMIZE / WITHDRAW
    true,                    // 6. Necessary: true
    event.analytics,         // 7. Analytics: true/false
    event.functional,        // 8. Functional: true/false
    event.marketing,         // 9. Marketing: true/false
    event.policyVersion,     // 10. Policy Version
    event.source,            // 11. Source: Cookie Banner / Settings / etc.
    event.region,            // 12. Country or region (only if lawfully available via edge header)
  ];
}

/**
 * Sends the consent audit record to Google Sheets if configured.
 * Never throws or blocks user consent persistence if Google Sheets fails or is unconfigured.
 */
export async function exportConsentEventToGoogleSheets(
  event: ConsentAuditEvent,
  customFetcher?: typeof fetch
): Promise<'synced' | 'skipped_unconfigured' | 'failed_gracefully'> {
  const config = getGoogleSheetsConsentConfig();
  if (!config.configured) {
    return 'skipped_unconfigured';
  }

  const fetchImpl = customFetcher || fetch;
  const rowValues = formatConsentRowForSheets(event);

  try {
    if (config.mode === 'webhook' && config.webhookUrl) {
      const webhookUrl = config.webhookUrl;
      const secret = config.webhookSecret || '';
      const payloadBody = JSON.stringify({
        row: rowValues,
        event: {
          eventId: event.eventId,
          timestamp: event.timestamp,
          consentVersion: event.consentVersion,
          consentId: event.consentId,
          action: event.action,
          necessary: true,
          analytics: event.analytics,
          functional: event.functional,
          marketing: event.marketing,
          policyVersion: event.policyVersion,
          source: event.source,
          region: event.region,
        },
      });

      if (customFetcher) {
        const ssrfCheck = await validateExternalUrlForSSRF(webhookUrl);
        if (!ssrfCheck.safe) {
          return 'failed_gracefully';
        }
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 4500);
        try {
          const res = await customFetcher(webhookUrl, {
            method: 'POST',
            redirect: 'error',
            headers: {
              'Content-Type': 'application/json',
              ...(secret ? { 'X-Consent-Webhook-Secret': secret } : {}),
            },
            body: payloadBody,
            signal: controller.signal,
          });
          clearTimeout(timeout);
          return res.ok ? 'synced' : 'failed_gracefully';
        } catch {
          clearTimeout(timeout);
          return 'failed_gracefully';
        }
      }

      try {
        const safeRes = await safeFetchExternalUrl(webhookUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(secret ? { 'X-Consent-Webhook-Secret': secret } : {}),
          },
          body: payloadBody,
          timeoutMs: 4500,
          maxRedirects: 0,
        });
        return safeRes.ok ? 'synced' : 'failed_gracefully';
      } catch {
        return 'failed_gracefully';
      }
    }

    if (
      config.mode === 'service_account' &&
      config.spreadsheetId &&
      config.clientEmail &&
      config.privateKey
    ) {
      const accessToken = await getGoogleServiceAccountAccessToken(
        config.clientEmail,
        config.privateKey
      );
      const endpoint = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        config.spreadsheetId
      )}/values/${encodeURIComponent(config.sheetRange)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`;

      const res = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          values: [rowValues],
        }),
      });

      return res.ok ? 'synced' : 'failed_gracefully';
    }
  } catch {
    // Graceful degradation: never expose internal errors or block consent saving
    return 'failed_gracefully';
  }

  return 'skipped_unconfigured';
}

/**
 * Core deterministic processor for recording and updating user consent state.
 */
export async function processConsentSubmission(
  input: {
    consentId: unknown;
    action: unknown;
    analytics?: unknown;
    functional?: unknown;
    advertising?: unknown;
    marketing?: unknown;
    consentVersion?: unknown;
    policyVersion?: unknown;
    consentInterfaceVersion?: unknown;
    withdrawnAt?: unknown;
    source?: unknown;
    region?: string;
  },
  options?: {
    customFetcher?: typeof fetch;
    bypassDedupWindow?: boolean;
  }
): Promise<{
  ok: boolean;
  status: number;
  error?: string;
  isDuplicate?: boolean;
  record?: ConsentRecord;
  auditEvent?: ConsentAuditEvent;
}> {
  if (!isValidConsentId(input.consentId)) {
    return {
      ok: false,
      status: 400,
      error: 'Invalid or missing anonymous consentId (must be 8-80 alphanumeric/hyphen characters).',
    };
  }

  if (!isValidConsentAction(input.action)) {
    return {
      ok: false,
      status: 400,
      error:
        'Invalid consent action. Must be ACCEPT_ALL, REJECT_OPTIONAL, REJECT_NON_ESSENTIAL, CUSTOMIZE, or WITHDRAW.',
    };
  }

  const consentId = input.consentId.trim();
  const action = input.action;
  const source = normalizeConsentSource(input.source);
  const consentVersion =
    typeof input.consentVersion === 'string' && input.consentVersion.trim().length <= 16
      ? input.consentVersion.trim()
      : CURRENT_CONSENT_VERSION;
  const policyVersion =
    typeof input.policyVersion === 'string' && input.policyVersion.trim().length <= 24
      ? input.policyVersion.trim()
      : CURRENT_POLICY_VERSION;

  // Enforce deterministic category states based on action
  let analytics = false;
  let functional = false;
  let advertising = false;

  if (action === 'ACCEPT_ALL') {
    analytics = true;
    functional = true;
    advertising = true;
  } else if (
    action === 'REJECT_OPTIONAL' ||
    action === 'REJECT_NON_ESSENTIAL' ||
    action === 'WITHDRAW'
  ) {
    analytics = false;
    functional = false;
    advertising = false;
  } else if (action === 'CUSTOMIZE') {
    analytics = Boolean(input.analytics);
    functional = Boolean(input.functional);
    advertising =
      typeof input.advertising === 'boolean'
        ? input.advertising
        : Boolean(input.marketing);
  }

  const marketing = advertising;

  // Deduplication check (5-second window for identical state + action from same consentId)
  const dedupKey = `${consentId}:${action}:${analytics}:${functional}:${advertising}:${consentVersion}:${policyVersion}`;
  const nowMs = Date.now();

  if (!options?.bypassDedupWindow) {
    const existingDedup = recentSubmissionHashes.get(dedupKey);
    if (existingDedup && nowMs - existingDedup.timestamp < 5000) {
      return {
        ok: true,
        status: 200,
        isDuplicate: true,
        record: memoryStore.recordsByConsentId[consentId],
        auditEvent: existingDedup.event,
      };
    }
  }

  const timestamp = new Date(nowMs).toISOString();
  const retentionExpiresAt = new Date(
    nowMs + CONSENT_RETENTION_DAYS * 24 * 60 * 60 * 1000
  ).toISOString();
  const eventId = `evt_cns_${nowMs.toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
  const region = input.region || 'N/A';

  const consentInterfaceVersion =
    typeof input.consentInterfaceVersion === 'string' &&
    /^[a-zA-Z0-9._-]{1,40}$/.test(input.consentInterfaceVersion.trim())
      ? input.consentInterfaceVersion.trim()
      : CURRENT_CONSENT_INTERFACE_VERSION;

  const previous = memoryStore.recordsByConsentId[consentId];
  const revokedPreviousCategory =
    Boolean(previous) &&
    ((previous.analytics && !analytics) ||
      (previous.functional && !functional) ||
      (previous.advertising && !advertising));

  const withdrawnAt =
    action === 'WITHDRAW' || revokedPreviousCategory ? timestamp : null;

  const record: ConsentRecord = {
    consentVersion,
    policyVersion,
    consentInterfaceVersion,
    necessary: true,
    analytics,
    functional,
    advertising,
    marketing,
    action,
    timestamp,
    withdrawnAt,
    retentionExpiresAt,
    consentId,
    source,
    ...(previous?.ownerUid ? { ownerUid: previous.ownerUid } : {}),
  };

  const auditEvent: ConsentAuditEvent = {
    ...record,
    eventId,
    region,
    sheetsSyncStatus: 'skipped_unconfigured',
  };

  // Attempt optional Google Sheets export (non-blocking on failure)
  auditEvent.sheetsSyncStatus = await exportConsentEventToGoogleSheets(
    auditEvent,
    options?.customFetcher
  );

  // Update authoritative state and append to audit trail
  memoryStore.recordsByConsentId[consentId] = record;
  memoryStore.auditHistory.push(auditEvent);
  recentSubmissionHashes.set(dedupKey, { timestamp: nowMs, event: auditEvent });

  // Prune old deduplication entries
  if (recentSubmissionHashes.size > 500) {
    for (const [k, v] of recentSubmissionHashes.entries()) {
      if (nowMs - v.timestamp > 10000) {
        recentSubmissionHashes.delete(k);
      }
    }
  }

  persistStore(memoryStore);

  if (isUpstashRedisConfigured()) {
    const history = memoryStore.auditHistory
      .filter((e) => e.consentId === consentId)
      .slice(-25);
    void upstashSetJson(
      `vizra:consent:${consentId}`,
      { record, history },
      365 * 24 * 60 * 60 * 1000
    );
  }

  return {
    ok: true,
    status: 200,
    isDuplicate: false,
    record,
    auditEvent,
  };
}

export function getStoredConsentById(consentId: string): {
  record: ConsentRecord | null;
  history: ConsentAuditEvent[];
} {
  if (!isValidConsentId(consentId)) {
    return { record: null, history: [] };
  }
  const cleanId = consentId.trim();
  const record = memoryStore.recordsByConsentId[cleanId] || null;
  const history = memoryStore.auditHistory.filter((e) => e.consentId === cleanId);
  return { record, history };
}

async function getStoredConsentByIdDurable(consentId: string): Promise<{
  record: ConsentRecord | null;
  history: ConsentAuditEvent[];
}> {
  const local = getStoredConsentById(consentId);
  if (local.record) return local;
  if (isValidConsentId(consentId) && isUpstashRedisConfigured()) {
    const remote = await upstashGetJson<{ record: ConsentRecord; history: ConsentAuditEvent[] }>(
      `vizra:consent:${consentId.trim()}`
    );
    if (remote?.record) {
      return {
        record: remote.record,
        history: Array.isArray(remote.history) ? remote.history : [],
      };
    }
  }
  return local;
}

const CONSENT_CAPABILITY_COOKIE = 'vizra_consent_cap';

async function resolveOptionalVerifiedUid(req: Request): Promise<string | undefined> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return undefined;
  const verified = await verifySupabaseAccessToken(authHeader.slice(7).trim());
  return verified.valid && verified.uid ? verified.uid : undefined;
}

function maskEmailAddress(email: string | null | undefined): string {
  if (!email || !email.includes('@')) return 'hidden';
  const [local, domain] = email.split('@');
  const prefix = local.slice(0, Math.min(2, local.length));
  return `${prefix}***@${domain}`;
}

function sanitizePrivacyInput(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

function setConsentCapabilityCookie(req: Request, res: Response, token: string): void {
  const isHttps =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    isProductionEnv();
  const parts = [
    `${CONSENT_CAPABILITY_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/api/privacy/consent',
    'HttpOnly',
    isHttps ? 'SameSite=None' : 'SameSite=Lax',
    `Max-Age=${CONSENT_RETENTION_DAYS * 24 * 60 * 60}`,
  ];
  if (isHttps) {
    parts.push('Secure');
    parts.push('Partitioned');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export interface PrivacyExportProviderContext {
  uid: string;
  email: string | null;
}

export interface SetupConsentRoutesOptions {
  collectAccountExportData?: (
    ctx: PrivacyExportProviderContext
  ) => Promise<Record<string, unknown>> | Record<string, unknown>;
}

/**
 * Registers the server-side Consent Management and Privacy Request Center routes on Express.
 */
export function setupConsentRoutes(
  app: Express,
  options?: SetupConsentRoutesOptions
): void {
  // 1. Get consent configuration & current policy version
  app.get('/api/privacy/consent-config', (_req: Request, res: Response) => {
    const sheetsConfig = isGoogleSheetsConsentConfigured();
    res.json({
      success: true,
      consentVersion: CURRENT_CONSENT_VERSION,
      policyVersion: CURRENT_POLICY_VERSION,
      consentInterfaceVersion: CURRENT_CONSENT_INTERFACE_VERSION,
      retentionDays: CONSENT_RETENTION_DAYS,
      googleSheetsIntegration: {
        enabled: sheetsConfig.configured,
        mode: sheetsConfig.mode,
      },
      categories: {
        necessary: { required: true, default: true },
        analytics: { required: false, default: false },
        advertising: { required: false, default: false },
        functional: { required: false, default: false },
        marketing: { required: false, default: false },
      },
    });
  });

  // 2. Record or update a consent decision
  app.post(
    '/api/privacy/consent',
    consentRateLimiter.getMiddleware(),
    async (req: Request, res: Response) => {
      const region = extractLawfulRegionHeader(req);
      const callerUid = await resolveOptionalVerifiedUid(req);
      const cleanId = typeof req.body?.consentId === 'string' ? req.body.consentId.trim() : '';

      if (cleanId && isValidConsentId(cleanId)) {
        const existing = await getStoredConsentByIdDurable(cleanId);
        if (existing.record?.ownerUid && existing.record.ownerUid !== callerUid) {
          res.status(403).json({
            success: false,
            error: 'Forbidden: consent record belongs to another authenticated account.',
          });
          return;
        }
      }

      const result = await processConsentSubmission({
        consentId: req.body?.consentId,
        action: req.body?.action,
        analytics: req.body?.analytics,
        functional: req.body?.functional,
        advertising: req.body?.advertising,
        marketing: req.body?.marketing,
        consentVersion: req.body?.consentVersion,
        policyVersion: req.body?.policyVersion,
        consentInterfaceVersion: req.body?.consentInterfaceVersion,
        withdrawnAt: req.body?.withdrawnAt,
        source: req.body?.source,
        region,
      });

      if (!result.ok) {
        res.status(result.status).json({
          success: false,
          error: result.error,
        });
        return;
      }

      if (callerUid && result.record) {
        result.record.ownerUid = callerUid;
        if (result.auditEvent) {
          result.auditEvent.ownerUid = callerUid;
        }
        persistStore(memoryStore);
        if (isUpstashRedisConfigured()) {
          const hist = memoryStore.auditHistory
            .filter((e) => e.consentId === result.record!.consentId)
            .slice(-25);
          void upstashSetJson(
            `vizra:consent:${result.record.consentId}`,
            { record: result.record, history: hist },
            CONSENT_RETENTION_DAYS * 24 * 60 * 60 * 1000
          );
        }
      }

      const capabilityToken = signCapabilityToken(
        'consent',
        result.record!.consentId,
        CONSENT_RETENTION_DAYS * 24 * 60 * 60 * 1000
      );
      setConsentCapabilityCookie(req, res, capabilityToken);
      res.setHeader('X-Consent-Capability', capabilityToken);

      res.status(200).json({
        success: true,
        isDuplicate: Boolean(result.isDuplicate),
        capabilityToken,
        record: result.record,
        audit: {
          eventId: result.auditEvent?.eventId,
          timestamp: result.auditEvent?.timestamp,
          withdrawnAt: result.auditEvent?.withdrawnAt ?? null,
          consentInterfaceVersion: result.auditEvent?.consentInterfaceVersion,
          action: result.auditEvent?.action,
          sheetsSyncStatus: result.auditEvent?.sheetsSyncStatus,
        },
      });
    }
  );

  // 3. Retrieve authoritative consent record and audit history (IDOR-protected via capability token or verified UID)
  app.get(
    '/api/privacy/consent/:consentId',
    consentRateLimiter.getMiddleware(),
    async (req: Request, res: Response) => {
      const { consentId } = req.params;
      if (!isValidConsentId(consentId)) {
        res.status(400).json({
          success: false,
          error: 'Invalid consentId format.',
        });
        return;
      }

      const cleanId = consentId.trim();
      const cookies = parseCookiesFromHeader(req.headers.cookie);
      const headerCap =
        typeof req.headers['x-consent-capability'] === 'string'
          ? req.headers['x-consent-capability'].trim()
          : '';
      const cookieCap = cookies[CONSENT_CAPABILITY_COOKIE] || '';
      const capCheck =
        verifyCapabilityToken(headerCap, 'consent', cleanId).valid ||
        verifyCapabilityToken(cookieCap, 'consent', cleanId).valid;

      const callerUid = await resolveOptionalVerifiedUid(req);
      const { record, history } = await getStoredConsentByIdDurable(cleanId);

      const uidAuthorized = Boolean(
        callerUid && record?.ownerUid && record.ownerUid === callerUid
      );

      if (!capCheck && !uidAuthorized) {
        res.status(403).json({
          success: false,
          error: {
            code: 'CONSENT_AUTHORIZATION_REQUIRED',
            message: 'A valid consent capability proof or owning authenticated session is required.',
          },
        });
        return;
      }

      if (!record) {
        res.status(404).json({
          success: false,
          error: 'No consent record found for this consentId.',
        });
        return;
      }

      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.json({
        success: true,
        record,
        auditCount: history.length,
        recentEvents: history.slice(-10).map((e) => ({
          eventId: e.eventId,
          timestamp: e.timestamp,
          withdrawnAt: e.withdrawnAt ?? null,
          action: e.action,
          consentVersion: e.consentVersion,
          policyVersion: e.policyVersion,
          consentInterfaceVersion: e.consentInterfaceVersion,
          necessary: e.necessary,
          analytics: e.analytics,
          functional: e.functional,
          advertising: Boolean(e.advertising ?? e.marketing),
          marketing: Boolean(e.marketing ?? e.advertising),
          source: e.source,
          sheetsSyncStatus: e.sheetsSyncStatus,
        })),
      });
    }
  );

  // 4. Delete a consent record by ID (strictly authorized via capability token or owning verified UID)
  app.delete(
    '/api/privacy/consent/:consentId',
    consentRateLimiter.getMiddleware(),
    async (req: Request, res: Response) => {
      const { consentId } = req.params;
      if (!isValidConsentId(consentId)) {
        res.status(400).json({ success: false, error: 'Invalid consentId format.' });
        return;
      }
      const cleanId = consentId.trim();
      const cookies = parseCookiesFromHeader(req.headers.cookie);
      const headerCap =
        typeof req.headers['x-consent-capability'] === 'string'
          ? req.headers['x-consent-capability'].trim()
          : '';
      const cookieCap = cookies[CONSENT_CAPABILITY_COOKIE] || '';
      const capCheck =
        verifyCapabilityToken(headerCap, 'consent', cleanId).valid ||
        verifyCapabilityToken(cookieCap, 'consent', cleanId).valid;

      const callerUid = await resolveOptionalVerifiedUid(req);
      const existing = memoryStore.recordsByConsentId[cleanId];
      const uidAuthorized = Boolean(callerUid && existing?.ownerUid && existing.ownerUid === callerUid);

      if (!capCheck && !uidAuthorized) {
        res.status(403).json({
          success: false,
          error: {
            code: 'CONSENT_AUTHORIZATION_REQUIRED',
            message: 'Authorization required to delete this consent record.',
          },
        });
        return;
      }

      delete memoryStore.recordsByConsentId[cleanId];
      memoryStore.auditHistory = memoryStore.auditHistory.filter(
        (evt) => evt.consentId !== cleanId
      );
      persistStore(memoryStore);

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        success: true,
        deletedConsentId: cleanId,
        deletedAt: new Date().toISOString(),
      });
    }
  );

  // 5. Privacy Request Center: List authenticated user's own privacy requests
  app.get(
    '/api/privacy/requests',
    consentRateLimiter.getMiddleware(),
    async (req: Request, res: Response) => {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({
          success: false,
          error: { code: 'AUTHENTICATION_REQUIRED', message: 'Sign in to view your privacy requests.' },
        });
        return;
      }
      const verified = await verifySupabaseAccessToken(authHeader.slice(7).trim());
      if (!verified.valid || !verified.uid) {
        res.status(401).json({
          success: false,
          error: { code: 'INVALID_AUTH_TOKEN', message: 'Valid authentication session required.' },
        });
        return;
      }

      const userRequests = privacyRequestMemoryStore.requests
        .filter((r) => r.uid === verified.uid)
        .slice(-25)
        .reverse();

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        success: true,
        requests: userRequests,
      });
    }
  );

  // 6. Privacy Request Center: Submit a verified privacy request (access, correction, consent inquiry)
  app.post(
    '/api/privacy/requests',
    consentRateLimiter.getMiddleware(),
    async (req: Request, res: Response) => {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({
          success: false,
          error: { code: 'AUTHENTICATION_REQUIRED', message: 'Sign in to submit a privacy request.' },
        });
        return;
      }
      const verified = await verifySupabaseAccessToken(authHeader.slice(7).trim());
      if (!verified.valid || !verified.uid) {
        res.status(401).json({
          success: false,
          error: { code: 'INVALID_AUTH_TOKEN', message: 'Valid authentication session required.' },
        });
        return;
      }

      const allowedTypes: PrivacyRequestType[] = [
        'DATA_ACCESS',
        'DATA_CORRECTION',
        'CONSENT_INQUIRY',
        'ACCOUNT_DELETION_ASSISTANCE',
      ];
      const rawType = req.body?.type;
      if (!allowedTypes.includes(rawType)) {
        res.status(400).json({
          success: false,
          error: 'Invalid privacy request type.',
        });
        return;
      }

      const details = sanitizePrivacyInput(req.body?.details, 1000);
      if (details.length < 5) {
        res.status(400).json({
          success: false,
          error: 'Please provide at least 5 characters describing your privacy request.',
        });
        return;
      }

      const nowIso = new Date().toISOString();
      const record: PrivacyRequestRecord = {
        requestId: `prv_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
        uid: verified.uid,
        emailMasked: maskEmailAddress(verified.email),
        type: rawType,
        details,
        status: 'RECEIVED',
        submittedAt: nowIso,
        confirmedAt: nowIso,
      };

      privacyRequestMemoryStore.requests.push(record);
      persistPrivacyRequestsStore();

      res.setHeader('Cache-Control', 'no-store');
      res.status(201).json({
        success: true,
        request: record,
      });
    }
  );

  // 7. Privacy Request Center: Authenticated Personal Data Access / Export (GDPR Art. 15 / DPDP Sec. 11)
  app.post(
    '/api/privacy/data-export',
    consentRateLimiter.getMiddleware(),
    async (req: Request, res: Response) => {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({
          success: false,
          error: { code: 'AUTHENTICATION_REQUIRED', message: 'Sign in to export your personal data.' },
        });
        return;
      }
      const verified = await verifySupabaseAccessToken(authHeader.slice(7).trim());
      if (!verified.valid || !verified.uid) {
        res.status(401).json({
          success: false,
          error: { code: 'INVALID_AUTH_TOKEN', message: 'Valid authentication session required.' },
        });
        return;
      }

      const exportedAt = new Date().toISOString();
      const consentData = getConsentRecordsForOwner(verified.uid);
      const requestHistory = privacyRequestMemoryStore.requests.filter(
        (r) => r.uid === verified.uid
      );

      let serverAccountData: Record<string, unknown> = {};
      if (options?.collectAccountExportData) {
        try {
          serverAccountData = await options.collectAccountExportData({
            uid: verified.uid,
            email: verified.email || null,
          });
        } catch {
          serverAccountData = {};
        }
      }

      // Record completed data access receipt for auditability
      const exportReceipt: PrivacyRequestRecord = {
        requestId: `exp_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
        uid: verified.uid,
        emailMasked: maskEmailAddress(verified.email),
        type: 'DATA_ACCESS',
        details: 'Authenticated self-service JSON personal data export.',
        status: 'COMPLETED',
        submittedAt: exportedAt,
        confirmedAt: exportedAt,
      };
      privacyRequestMemoryStore.requests.push(exportReceipt);
      persistPrivacyRequestsStore();

      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.json({
        success: true,
        exportId: exportReceipt.requestId,
        exportedAt,
        policyVersion: CURRENT_POLICY_VERSION,
        account: {
          uid: verified.uid,
          email: verified.email || null,
          emailVerified: Boolean(verified.emailVerified),
        },
        consentRecords: consentData.records,
        consentAuditHistory: consentData.history.slice(-50),
        privacyRequests: [...requestHistory, exportReceipt],
        serverRecords: serverAccountData,
        note: 'Browser-local chats, drafts, and client-synced Firestore workspace documents can also be exported directly from /history and Settings.',
      });
    }
  );

  // 8. Privacy Request Center: Authenticated Personal Data Correction Request (GDPR Art. 16 / DPDP Sec. 12)
  app.post(
    '/api/privacy/data-correction',
    consentRateLimiter.getMiddleware(),
    async (req: Request, res: Response) => {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({
          success: false,
          error: { code: 'AUTHENTICATION_REQUIRED', message: 'Sign in to request personal data correction.' },
        });
        return;
      }
      const verified = await verifySupabaseAccessToken(authHeader.slice(7).trim());
      if (!verified.valid || !verified.uid) {
        res.status(401).json({
          success: false,
          error: { code: 'INVALID_AUTH_TOKEN', message: 'Valid authentication session required.' },
        });
        return;
      }

      const allowedFields = ['displayName', 'contactEmail', 'other'] as const;
      const field = allowedFields.includes(req.body?.field) ? req.body.field : 'displayName';
      const requestedValue = sanitizePrivacyInput(req.body?.requestedValue, 120);
      const details = sanitizePrivacyInput(req.body?.details, 500);

      if (!requestedValue && details.length < 5) {
        res.status(400).json({
          success: false,
          error: 'Please provide the corrected value or details for your correction request.',
        });
        return;
      }

      const nowIso = new Date().toISOString();
      const record: PrivacyRequestRecord = {
        requestId: `cor_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
        uid: verified.uid,
        emailMasked: maskEmailAddress(verified.email),
        type: 'DATA_CORRECTION',
        field,
        requestedValue: requestedValue || undefined,
        details: details || `Correction requested for ${field}.`,
        status: 'RECEIVED',
        submittedAt: nowIso,
        confirmedAt: nowIso,
      };

      privacyRequestMemoryStore.requests.push(record);
      persistPrivacyRequestsStore();

      res.setHeader('Cache-Control', 'no-store');
      res.status(201).json({
        success: true,
        request: record,
        note: 'Your correction request has been recorded and confirmed by VIZRA backend servers.',
      });
    }
  );
}
