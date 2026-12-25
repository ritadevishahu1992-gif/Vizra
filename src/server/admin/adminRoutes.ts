import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { Express, Request, Response } from 'express';
import type { GoogleGenAI } from '@google/genai';
import {
  getAdminAllowlistEmails,
  getConfiguredAdminKey,
  getEmailConfig,
  getGeminiApiKey,
  getGroqApiKey,
  getOpenRouterApiKey,
  getSystemConfigurationSnapshot,
} from '../config/envConfig';
import {
  adminRateLimiter,
  authBruteForceRateLimiter,
} from '../security';
import {
  getFirebaseAdminFirestore,
  getFirebaseAdminStatus,
  getFirebaseDatabaseId,
} from '../firebaseAdmin';
import {
  getSupabaseAdminClient,
  getSupabaseAdminStatus,
} from '../supabaseAdmin';
import { isUpstashRedisConfigured, upstashPipeline } from '../redisStore';
import { getObservabilityMetrics, getRecentApiLogs } from '../observability';
import {
  getMultiProviderModelCatalog,
  getProviderHealthSnapshot,
  getRecentAiDiagnosticEvents,
  runProviderDiagnosticsProbe,
  testSingleModelConnectivity,
  type AIProviderId,
} from '../ai/multiProviderRouter';
import { buildPlatformComponentsRegistry } from './platformRegistry';
import {
  getAllPublishedBlogPosts,
  getTranslationDashboardStats,
  publishNewBlogArticle,
} from '../blog/translationStore';
import { getTranslationWorkerStatus } from '../blog/translationEngine';
import {
  loadKnowledgeDatabase,
  runKnowledgeIntegrityCheck,
  upsertAnnouncementAdmin,
} from '../knowledge/knowledgeStore';
import { getEngageAnalyticsSummary, getEngageConfig } from '../engage/engageStore';
import {
  requireAdminSession,
  requirePermission,
  resolveAdminContext,
} from './adminAuth';
import {
  appendAdminAuditLog,
  canonicalModelKey,
  getAdminStore,
  getEffectiveAIRoutingPolicy,
  hydrateAdminStoreFromRedis,
  isValidAdminRole,
  persistAdminStore,
  pushAdminNotification,
  recordConfigSnapshot,
  rollbackConfigSnapshot,
  sanitizePlainText,
  sanitizeSafeHttpUrl,
} from './adminStore';
import {
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  ROLE_PERMISSIONS_MATRIX,
  type AdminRole,
  type AnnouncementStatus,
  type ProjectModerationStatus,
  type TicketPriority,
  type TicketStatus,
} from './adminTypes';

const SUBMISSIONS_STORE_PATH = path.resolve(process.cwd(), 'data', 'submissions_store.json');
const CREDIT_LEDGER_STORE_PATH = path.resolve(process.cwd(), 'data', 'credit_ledger_store.json');

interface SubmissionsStoreData {
  contacts: Array<{
    id: string;
    name: string;
    email: string;
    topic: string;
    message: string;
    createdAt: string;
  }>;
  earlyAccess: Array<{
    id: string;
    email: string;
    interest: string;
    createdAt: string;
  }>;
  safetyReports: Array<{
    id: string;
    messageId: string;
    category: string;
    reason: string;
    details: string;
    modelId: string;
    sessionHash?: string;
    createdAt: string;
    status: string;
    reviewerNotes?: string;
    reviewedAt?: string;
    reviewedBy?: string;
  }>;
  projectSubmissions: Array<{
    id: string;
    ownerUid: string;
    sourceProjectId?: string;
    title: string;
    category: string;
    description: string;
    notes?: string;
    status: string;
    submittedAt: string;
  }>;
}

const DEFAULT_PLAN_CATALOG: Record<
  'starter' | 'pro' | 'studio',
  { name: string; description: string; limit: number; monthlyPriceUsd: number; yearlyPriceUsd: number; available: boolean }
> = {
  starter: {
    name: 'Creator Free',
    description: 'Essential access for exploring Omnia Studio and creative workflows.',
    limit: 60,
    monthlyPriceUsd: 0,
    yearlyPriceUsd: 0,
    available: true,
  },
  pro: {
    name: 'Omnia Pro',
    description: 'Expanded AI reasoning, search grounding, and priority generation capacity.',
    limit: 240,
    monthlyPriceUsd: 24,
    yearlyPriceUsd: 19,
    available: true,
  },
  studio: {
    name: 'VIZRA Studio',
    description: 'High-volume production workspace for studios and professional creators.',
    limit: 1000,
    monthlyPriceUsd: 79,
    yearlyPriceUsd: 64,
    available: true,
  },
};

function readSubmissionsStore(): SubmissionsStoreData {
  try {
    if (fs.existsSync(SUBMISSIONS_STORE_PATH)) {
      const raw = JSON.parse(fs.readFileSync(SUBMISSIONS_STORE_PATH, 'utf-8'));
      return {
        contacts: Array.isArray(raw?.contacts) ? raw.contacts : [],
        earlyAccess: Array.isArray(raw?.earlyAccess) ? raw.earlyAccess : [],
        safetyReports: Array.isArray(raw?.safetyReports) ? raw.safetyReports : [],
        projectSubmissions: Array.isArray(raw?.projectSubmissions) ? raw.projectSubmissions : [],
      };
    }
  } catch {
    // Return empty verified store
  }
  return { contacts: [], earlyAccess: [], safetyReports: [], projectSubmissions: [] };
}

function writeSubmissionsStore(data: SubmissionsStoreData): void {
  try {
    const dir = path.dirname(SUBMISSIONS_STORE_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(SUBMISSIONS_STORE_PATH, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.warn('[AdminRoutes] Failed writing submissions_store.json:', err);
  }
}

interface RawCreditLedgerEntry {
  planId?: string;
  used?: number;
  categories?: {
    reasoning?: number;
    grounding?: number;
    visuals?: number;
    audio?: number;
  };
  recentEvents?: Array<{
    id?: string;
    timestamp?: number;
    category?: string;
    delta?: number;
    balanceAfter?: number;
    description?: string;
  }>;
}

function readCreditLedgers(): Record<string, RawCreditLedgerEntry> {
  try {
    if (fs.existsSync(CREDIT_LEDGER_STORE_PATH)) {
      const raw = JSON.parse(fs.readFileSync(CREDIT_LEDGER_STORE_PATH, 'utf-8'));
      if (raw && typeof raw === 'object') return raw as Record<string, RawCreditLedgerEntry>;
    }
  } catch {
    // Return empty store
  }
  return {};
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

function rangeToDays(range: unknown): number {
  const r = String(range || '30d').toLowerCase();
  if (r === '24h' || r === '1d') return 1;
  if (r === '7d') return 7;
  if (r === '90d') return 90;
  return 30;
}

function getBucketSeries(days: number) {
  const store = getAdminStore();
  const keys = Object.keys(store.dailyBuckets).sort();
  if (keys.length === 0) return [];
  const cutoff = new Date(Date.now() - days * 86400_000).toISOString().slice(0, 10);
  return keys
    .filter((k) => k >= cutoff)
    .map((k) => store.dailyBuckets[k]);
}

function requireConfirmationReason(
  req: Request,
  res: Response,
  actionLabel: string
): string | null {
  const confirmed = req.body?.confirmed === true || req.headers['x-admin-confirm'] === 'true';
  const reason = sanitizePlainText(req.body?.reason, 400);
  if (!confirmed) {
    res.status(400).json({
      error: {
        code: 'CONFIRMATION_REQUIRED',
        message: `Explicit confirmation is required before ${actionLabel}.`,
      },
    });
    return null;
  }
  if (reason.length < 4) {
    res.status(400).json({
      error: {
        code: 'REASON_REQUIRED',
        message: 'Please provide an audit reason (at least 4 characters).',
      },
    });
    return null;
  }
  return reason;
}

async function runLiveHealthChecks(ai: GoogleGenAI | null) {
  const startedAt = new Date().toISOString();
  const services: Array<{
    id: string;
    name: string;
    category: string;
    status: 'online' | 'degraded' | 'offline' | 'unknown';
    latencyMs: number | null;
    lastCheckedAt: string;
    detail: string;
  }> = [];

  // 1. Express Gateway / Frontend API
  services.push({
    id: 'gateway',
    name: 'VIZRA API Gateway',
    category: 'platform',
    status: 'online',
    latencyMs: 1,
    lastCheckedAt: startedAt,
    detail: `Process uptime ${Math.floor(process.uptime())}s (${process.env.VERCEL ? 'vercel-serverless' : 'node-server'}).`,
  });

  // 2. Cloud Firestore probe (real network check with short timeout)
  const fbStatus = getFirebaseAdminStatus();
  let fbResult: { status: 'online' | 'degraded' | 'offline' | 'unknown'; latencyMs: number | null; detail: string } = {
    status: 'unknown',
    latencyMs: null,
    detail: 'Database status not checked.',
  };
  try {
    const t0 = Date.now();
    const db = getFirebaseAdminFirestore();
    await Promise.race([
      db.collection('test').doc('connection').get(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 3500)),
    ]);
    fbResult = {
      status: 'online',
      latencyMs: Date.now() - t0,
      detail: `Connected to ${getFirebaseDatabaseId()} (${fbStatus.credentialMode}).`,
    };
  } catch (err: any) {
    const msg = String(err?.message || '');
    if (msg.includes('PERMISSION_DENIED') || msg.includes('7 ')) {
      fbResult = {
        status: 'unknown',
        latencyMs: null,
        detail: 'Server IAM credentials do not have Firestore Admin access on this project. Client SDK rules remain active.',
      };
    } else if (msg === 'timeout') {
      fbResult = {
        status: 'degraded',
        latencyMs: 3500,
        detail: 'Firestore admin health probe timed out after 3.5s.',
      };
    } else {
      fbResult = {
        status: 'unknown',
        latencyMs: null,
        detail: `Firestore admin probe unavailable (${fbStatus.projectId}).`,
      };
    }
  }
  services.push({
    id: 'firestore',
    name: 'Cloud Firestore',
    category: 'database',
    lastCheckedAt: startedAt,
    ...fbResult,
  });

  // 3. Upstash Redis
  if (isUpstashRedisConfigured()) {
    const t0 = Date.now();
    const ping = await upstashPipeline([['PING']], 2500);
    const ok = Boolean(ping && !ping[0]?.error);
    services.push({
      id: 'redis',
      name: 'Upstash Redis Cache',
      category: 'database',
      status: ok ? 'online' : 'degraded',
      latencyMs: Date.now() - t0,
      lastCheckedAt: startedAt,
      detail: ok ? 'Distributed rate limiting and state cache reachable.' : 'Redis ping failed; falling back to local memory store.',
    });
  } else {
    services.push({
      id: 'redis',
      name: 'Upstash Redis Cache',
      category: 'database',
      status: 'unknown',
      latencyMs: null,
      lastCheckedAt: startedAt,
      detail: 'UPSTASH_REDIS_REST_URL / TOKEN not configured (using local store).',
    });
  }

  // 4. Supabase Auth
  const sbStatus = getSupabaseAdminStatus();
  if (sbStatus.urlConfigured && sbStatus.publicKeyConfigured) {
    const supabase = getSupabaseAdminClient();
    if (supabase) {
      try {
        const t0 = Date.now();
        const { error } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1 });
        services.push({
          id: 'supabase_auth',
          name: 'Supabase Auth',
          category: 'auth',
          status: error ? 'degraded' : 'online',
          latencyMs: Date.now() - t0,
          lastCheckedAt: startedAt,
          detail: error
            ? `Supabase Auth admin API returned: ${error.message}`
            : 'Service role connected; user directory and account management active.',
        });
      } catch {
        services.push({
          id: 'supabase_auth',
          name: 'Supabase Auth',
          category: 'auth',
          status: 'degraded',
          latencyMs: null,
          lastCheckedAt: startedAt,
          detail: 'Supabase Auth admin endpoint unreachable.',
        });
      }
    } else {
      services.push({
        id: 'supabase_auth',
        name: 'Supabase Auth',
        category: 'auth',
        status: 'online',
        latencyMs: null,
        lastCheckedAt: startedAt,
        detail: 'JWT verification active. Set SUPABASE_SERVICE_ROLE_KEY for full user directory listing.',
      });
    }
  } else {
    services.push({
      id: 'supabase_auth',
      name: 'Supabase Auth',
      category: 'auth',
      status: 'unknown',
      latencyMs: null,
      lastCheckedAt: startedAt,
      detail: 'Supabase Auth URL or public key not configured in server environment.',
    });
  }

  // 5. AI Providers (from live runtime health tracker — never claims online just for having a key!)
  const providerSnap = getProviderHealthSnapshot({ geminiConfigured: Boolean(ai || getGeminiApiKey()) });
  const providerList = [
    { id: 'ai_gemini', label: 'Google Gemini AI', entry: providerSnap.gemini, keySet: Boolean(ai || getGeminiApiKey()) },
    { id: 'ai_groq', label: 'Groq LPU Inference', entry: providerSnap.groq, keySet: Boolean(getGroqApiKey()) },
    { id: 'ai_openrouter', label: 'OpenRouter Free Models', entry: providerSnap.openrouter, keySet: Boolean(getOpenRouterApiKey()) },
  ];
  for (const p of providerList) {
    let status: 'online' | 'degraded' | 'offline' | 'unknown' = 'unknown';
    let detail = 'API key not configured.';
    if (p.keySet) {
      if (p.entry.status === 'auth_error' || p.entry.status === 'billing_error') {
        status = 'offline';
        detail = `Provider reported ${p.entry.status} (HTTP ${p.entry.lastHttpStatus || 'error'}).`;
      } else if (p.entry.status === 'degraded') {
        status = 'degraded';
        detail = `${p.entry.consecutiveFailures} consecutive failures. Run live probe to verify.`;
      } else if (p.entry.successCount > 0) {
        status = 'online';
        detail = `${p.entry.successCount} successful requests recorded. Last success ${p.entry.lastSuccessAt || 'recently'}.`;
      } else {
        status = 'unknown';
        detail = 'Configured; awaiting first live request or manual connectivity probe.';
      }
    }
    services.push({
      id: p.id,
      name: p.label,
      category: 'ai',
      status,
      latencyMs: null,
      lastCheckedAt: startedAt,
      detail,
    });
  }

  // 6. Email (AgentMail)
  const emailCfg = getEmailConfig();
  services.push({
    id: 'email',
    name: 'AgentMail Notifications',
    category: 'platform',
    status: emailCfg.configured ? 'unknown' : 'offline',
    latencyMs: null,
    lastCheckedAt: startedAt,
    detail: emailCfg.configured
      ? 'API key configured; live delivery verified on dispatch.'
      : 'AGENTMAIL_API_KEY not configured in runtime environment.',
  });

  // 7. Payment Integration
  const paymentWebhookConfigured = Boolean((process.env.PAYMENT_WEBHOOK_SECRET || '').trim());
  services.push({
    id: 'payments',
    name: 'Payment Webhook',
    category: 'monetization',
    status: paymentWebhookConfigured ? 'unknown' : 'offline',
    latencyMs: null,
    lastCheckedAt: startedAt,
    detail: paymentWebhookConfigured
      ? 'PAYMENT_WEBHOOK_SECRET configured; HMAC-SHA256 verification active.'
      : 'PAYMENT_WEBHOOK_SECRET not configured. Paid webhook upgrades fail closed.',
  });

  // 8. CDN / Vercel
  services.push({
    id: 'cdn',
    name: 'CDN & Edge Delivery',
    category: 'platform',
    status: process.env.VERCEL ? 'online' : 'unknown',
    latencyMs: null,
    lastCheckedAt: startedAt,
    detail: process.env.VERCEL
      ? `Running on Vercel Edge/Serverless (${process.env.VERCEL_REGION || 'auto'}).`
      : 'Running in local Node.js server runtime (Vercel Edge active in production).',
  });

  const onlineCount = services.filter((s) => s.status === 'online').length;
  const offlineCount = services.filter((s) => s.status === 'offline').length;
  const degradedCount = services.filter((s) => s.status === 'degraded').length;
  const overall: 'online' | 'degraded' | 'offline' =
    offlineCount >= 2 && onlineCount <= 1
      ? 'offline'
      : degradedCount > 0 || offlineCount > 0
      ? 'degraded'
      : 'online';

  return { overall, checkedAt: startedAt, services };
}

export function setupAdminControlCenterRoutes(
  app: Express,
  deps: { getAiClient: () => GoogleGenAI | null }
): void {
  void hydrateAdminStoreFromRedis().catch(() => {});

  // Apply brute-force rate limiting on /api/admin auth & mutations
  app.use('/api/admin', authBruteForceRateLimiter);

  // ==========================================================================
  // 1. AUTHENTICATION & SESSION
  // ==========================================================================

  app.get('/api/admin/auth/config', (_req: Request, res: Response) => {
    const adminKey = getConfiguredAdminKey();
    const allowlist = getAdminAllowlistEmails();
    const sb = getSupabaseAdminStatus();
    res.json({
      supabaseAuthEnabled: sb.urlConfigured && sb.publicKeyConfigured,
      passkeyAuthEnabled: Boolean(adminKey.key),
      allowlistConfigured: allowlist.length > 0,
      publicRegistrationAllowed: false,
    });
  });

  app.post('/api/admin/auth/verify', adminRateLimiter.getMiddleware(), async (req: Request, res: Response) => {
    const result = await resolveAdminContext(req);
    if (!result.ok) {
      if (result.retryAfterSeconds) res.setHeader('Retry-After', String(result.retryAfterSeconds));
      res.status(result.status).json({
        error: { code: result.code, message: result.message },
      });
      return;
    }

    appendAdminAuditLog({
      adminId: result.context.adminId,
      adminEmail: result.context.email,
      role: result.context.role,
      action: 'admin_login_success',
      resourceType: 'auth',
      resourceId: result.context.adminId,
      result: 'success',
      metadata: { authSource: result.context.authSource },
    });

    res.json({
      success: true,
      admin: result.context,
    });
  });

  app.post('/api/admin/auth/logout', requireAdminSession, (req: Request, res: Response) => {
    const ctx = req.adminContext!;
    appendAdminAuditLog({
      adminId: ctx.adminId,
      adminEmail: ctx.email,
      role: ctx.role,
      action: 'admin_logout',
      resourceType: 'auth',
      resourceId: ctx.adminId,
      result: 'success',
    });
    res.json({ success: true });
  });

  app.get('/api/admin/me', requireAdminSession, (req: Request, res: Response) => {
    const ctx = req.adminContext!;
    const store = getAdminStore();
    res.json({
      success: true,
      admin: ctx,
      sessionTimeoutMinutes: store.platformSettings.sessionTimeoutMinutes,
      unreadNotifications: store.notifications.filter((n) => !n.read).length,
    });
  });

  // ==========================================================================
  // 2. DASHBOARD OVERVIEW (REAL VERIFIED DATA ONLY)
  // ==========================================================================

  app.get(
    '/api/admin/dashboard',
    requireAdminSession,
    requirePermission('dashboard:read'),
    async (req: Request, res: Response) => {
      const days = rangeToDays(req.query.range);
      const store = getAdminStore();
      const submissions = readSubmissionsStore();
      const ledgers = readCreditLedgers();
      const obs = getObservabilityMetrics();
      const series = getBucketSeries(days);
      const health = await runLiveHealthChecks(deps.getAiClient());

      // Real registered users count (Supabase Service Role when available)
      let totalRegisteredUsers: number | null = null;
      let newRegistrations: number | null = null;
      let usersSource = 'Unavailable (SUPABASE_SERVICE_ROLE_KEY not configured)';
      const supabase = getSupabaseAdminClient();
      if (supabase) {
        try {
          const { data, error } = await supabase.auth.admin.listUsers({ page: 1, perPage: 200 });
          if (!error && Array.isArray(data?.users)) {
            totalRegisteredUsers = (data as { total?: number }).total ?? data.users.length;
            const cutoffMs = Date.now() - days * 86400_000;
            newRegistrations = data.users.filter((u) => Date.parse(u.created_at) >= cutoffMs).length;
            usersSource = 'Supabase Auth (live)';
          }
        } catch {
          usersSource = 'Supabase Auth unreachable';
        }
      }

      // Real projects count from submissions_store.json
      const pendingStatuses = new Set(['submitted', 'in_review', 'received']);
      const projectCounts = {
        total: submissions.projectSubmissions.length,
        pending: 0,
        approved: 0,
        rejected: 0,
        changesRequested: 0,
        archived: 0,
      };
      for (const p of submissions.projectSubmissions) {
        const mod = store.projectModeration[p.id];
        const status = mod?.status || p.status;
        if (pendingStatuses.has(status)) projectCounts.pending += 1;
        else if (status === 'approved') projectCounts.approved += 1;
        else if (status === 'rejected') projectCounts.rejected += 1;
        else if (status === 'changes_requested') projectCounts.changesRequested += 1;
        else if (status === 'archived') projectCounts.archived += 1;
      }

      // Real API/AI requests from observability + daily buckets
      const bucketApiTotal = series.reduce((acc, b) => acc + b.apiRequests, 0);
      const bucketAiTotal = series.reduce((acc, b) => acc + b.aiRequests, 0);
      const bucketChatTotal = series.reduce((acc, b) => acc + b.chatRequests, 0);
      const bucketMusicTotal = series.reduce((acc, b) => acc + b.musicRequests, 0);
      const bucketScienceTotal = series.reduce((acc, b) => acc + b.scienceRequests, 0);
      const bucketResearchTotal = series.reduce((acc, b) => acc + b.researchRequests, 0);
      const bucketErrorsTotal = series.reduce((acc, b) => acc + b.errors, 0);

      // Aggregate real credit ledger usage categories
      let ledgerReasoning = 0;
      let ledgerGrounding = 0;
      let ledgerVisuals = 0;
      let ledgerAudio = 0;
      for (const entry of Object.values(ledgers)) {
        ledgerReasoning += Number(entry?.categories?.reasoning || 0);
        ledgerGrounding += Number(entry?.categories?.grounding || 0);
        ledgerVisuals += Number(entry?.categories?.visuals || 0);
        ledgerAudio += Number(entry?.categories?.audio || 0);
      }

      // Build Recent Activity strictly from real persisted events
      const recentActivity: Array<{
        id: string;
        type: 'audit' | 'project' | 'support' | 'safety';
        title: string;
        subtitle: string;
        timestamp: string;
        section: string;
      }> = [];

      for (const p of submissions.projectSubmissions.slice(0, 4)) {
        recentActivity.push({
          id: `prj_${p.id}`,
          type: 'project',
          title: 'Project submitted',
          subtitle: p.title,
          timestamp: p.submittedAt,
          section: 'projects',
        });
      }
      for (const c of submissions.contacts.slice(0, 4)) {
        recentActivity.push({
          id: `cnt_${c.id}`,
          type: 'support',
          title: 'Support inquiry received',
          subtitle: `${c.topic} · ${c.name}`,
          timestamp: c.createdAt,
          section: 'support',
        });
      }
      for (const s of submissions.safetyReports.slice(0, 3)) {
        recentActivity.push({
          id: `saf_${s.id}`,
          type: 'safety',
          title: 'Safety report logged',
          subtitle: s.reason,
          timestamp: s.createdAt,
          section: 'support',
        });
      }
      for (const a of store.auditLogs.slice(0, 5)) {
        recentActivity.push({
          id: a.eventId,
          type: 'audit',
          title: a.action.replace(/_/g, ' '),
          subtitle: `${a.adminEmail} · ${a.result}`,
          timestamp: a.timestamp,
          section: 'audit-logs',
        });
      }
      recentActivity.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));

      const blogPosts = getAllPublishedBlogPosts();
      const totalRequestsObserved = Math.max(obs.totalRequests, bucketApiTotal);
      const totalAiObserved = Math.max(obs.modelCalls.total, bucketAiTotal);

      res.json({
        success: true,
        rangeDays: days,
        generatedAt: new Date().toISOString(),
        kpis: {
          visitors: {
            value: null,
            label: 'Platform Visitors',
            status: 'unavailable',
            source: 'External GA4 / Vercel Web Analytics API not connected to server',
          },
          pageViews: {
            value: totalRequestsObserved > 0 ? totalRequestsObserved : null,
            label: 'API Requests Observed',
            status: totalRequestsObserved > 0 ? 'verified' : 'unavailable',
            source: 'Express observability middleware',
          },
          registeredUsers: {
            value: totalRegisteredUsers,
            newInRange: newRegistrations,
            label: 'Registered Users',
            status: totalRegisteredUsers !== null ? 'verified' : 'unavailable',
            source: usersSource,
          },
          projects: {
            value: projectCounts.total,
            pending: projectCounts.pending,
            approved: projectCounts.approved,
            rejected: projectCounts.rejected,
            label: 'Submitted Projects',
            status: 'verified',
            source: 'data/submissions_store.json',
          },
          aiUsage: {
            totalRequests: totalAiObserved,
            successfulRequests: obs.modelCalls.successful,
            failedRequests: obs.modelCalls.failed,
            fallbacksTriggered: obs.modelCalls.fallbacksTriggered,
            chatRequests: bucketChatTotal,
            musicRequests: bucketMusicTotal,
            scienceRequests: bucketScienceTotal,
            researchRequests: bucketResearchTotal,
            estimatedTokens: obs.tokenUsage.totalEstimatedTokens,
            byModel: obs.modelCalls.byModel,
            status: 'verified',
            source: 'Omnia server observability & daily request buckets',
          },
          reliability: {
            uptimeSeconds: obs.uptimeSeconds,
            successRatePct: obs.reliability.successRatePct,
            avgLatencyMs: obs.averageLatencyMs,
            p95LatencyMs: obs.p95LatencyMs,
            errorsInRange: bucketErrorsTotal,
            overallStatus: health.overall,
            status: 'verified',
          },
        },
        topFeatures: [
          {
            id: 'ai_chat',
            name: 'AI Chat',
            value: bucketChatTotal || ledgerReasoning,
            unit: bucketChatTotal > 0 ? 'requests' : 'credits',
            status: 'live',
            source: bucketChatTotal > 0 ? 'daily_buckets' : 'credit_ledger',
          },
          {
            id: 'search_grounding',
            name: 'Search Grounding',
            value: bucketResearchTotal || ledgerGrounding,
            unit: bucketResearchTotal > 0 ? 'requests' : 'credits',
            status: 'live',
            source: bucketResearchTotal > 0 ? 'daily_buckets' : 'credit_ledger',
          },
          {
            id: 'music_generator',
            name: 'Music Generator',
            value: bucketMusicTotal || ledgerAudio,
            unit: bucketMusicTotal > 0 ? 'requests' : 'credits',
            status: 'live',
            source: bucketMusicTotal > 0 ? 'daily_buckets' : 'credit_ledger',
          },
          {
            id: 'science_query',
            name: 'Science Workbench',
            value: bucketScienceTotal || ledgerVisuals,
            unit: bucketScienceTotal > 0 ? 'requests' : 'credits',
            status: 'live',
            source: bucketScienceTotal > 0 ? 'daily_buckets' : 'credit_ledger',
          },
        ],
        trafficSeries: series,
        recentActivity: recentActivity.slice(0, 8),
        systemHealth: health,
        counts: {
          blogArticles: blogPosts.length,
          openTickets:
            submissions.contacts.filter(
              (c) => (store.supportWorkflows[c.id]?.status || 'open') !== 'resolved' &&
                     (store.supportWorkflows[c.id]?.status || 'open') !== 'closed'
            ).length +
            submissions.safetyReports.filter((r) => {
              const effectiveStatus = store.supportWorkflows[r.id]?.status;
              if (effectiveStatus) {
                return effectiveStatus === 'open' || effectiveStatus === 'in_progress';
              }
              return r.status === 'open' || r.status === 'under_review';
            }).length,
          earlyAccessSignups: submissions.earlyAccess.length,
          unreadNotifications: store.notifications.filter((n) => !n.read).length,
          publishedAnnouncements: store.announcements.filter((a) => a.status === 'published').length,
        },
      });
    }
  );

  // ==========================================================================
  // 3. USER MANAGEMENT CENTER
  // ==========================================================================

  app.get(
    '/api/admin/users',
    requireAdminSession,
    requirePermission('users:read'),
    async (req: Request, res: Response) => {
      const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
      const perPage = Math.min(100, Math.max(1, parseInt(String(req.query.perPage || '25'), 10) || 25));
      const search = sanitizePlainText(req.query.search, 120).toLowerCase();
      const statusFilter = String(req.query.status || 'all').toLowerCase();
      const supabase = getSupabaseAdminClient();

      if (!supabase) {
        res.json({
          success: true,
          available: false,
          reason: 'SUPABASE_SERVICE_ROLE_KEY is not configured on the server. Live user directory listing requires the Supabase Service Role key.',
          users: [],
          pagination: { page, perPage, total: 0, totalPages: 0 },
        });
        return;
      }

      try {
        const { data, error } = await supabase.auth.admin.listUsers({ page, perPage });
        if (error) {
          res.status(502).json({
            error: {
              code: 'USER_DIRECTORY_ERROR',
              message: `Supabase Auth returned an error: ${error.message}`,
            },
          });
          return;
        }

        const store = getAdminStore();
        const submissions = readSubmissionsStore();
        const ledgers = readCreditLedgers();
        const rawUsers = data?.users || [];

        const mapped = rawUsers
          .map((u) => {
            const meta = (u.user_metadata || {}) as Record<string, unknown>;
            const bannedUntil = (u as { banned_until?: string | null }).banned_until;
            const isBanned = Boolean(bannedUntil && Date.parse(bannedUntil) > Date.now());
            const overlay = store.userOverlays[u.id];
            const status = overlay?.status || (isBanned ? 'suspended' : 'active');
            const ledger = ledgers[`uid:${u.id}`];
            const projectCount = submissions.projectSubmissions.filter((p) => p.ownerUid === u.id).length;
            const displayName =
              (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
              (typeof meta.display_name === 'string' && meta.display_name.trim()) ||
              (typeof meta.name === 'string' && meta.name.trim()) ||
              'VIZRA User';
            const adminProfile = u.email
              ? store.adminProfiles.find((p) => p.email.toLowerCase() === u.email!.toLowerCase())
              : undefined;

            return {
              uid: u.id,
              email: u.email || null,
              displayName,
              emailVerified: Boolean(!u.is_anonymous && (u.email_confirmed_at || u.confirmed_at)),
              providers: Array.isArray(u.identities)
                ? u.identities.map((i) => i.provider).filter(Boolean)
                : [],
              status,
              planId: ledger?.planId || 'starter',
              creditsUsed: ledger?.used || 0,
              projectSubmissionsCount: projectCount,
              adminRole: adminProfile?.role || null,
              createdAt: u.created_at,
              lastSignInAt: u.last_sign_in_at || null,
            };
          })
          .filter((u) => {
            if (statusFilter !== 'all' && u.status !== statusFilter) return false;
            if (search) {
              return (
                u.uid.toLowerCase().includes(search) ||
                (u.email || '').toLowerCase().includes(search) ||
                u.displayName.toLowerCase().includes(search)
              );
            }
            return true;
          });

        const total = (data as { total?: number })?.total ?? mapped.length;
        res.json({
          success: true,
          available: true,
          users: mapped,
          pagination: {
            page,
            perPage,
            total,
            totalPages: Math.max(1, Math.ceil(total / perPage)),
          },
        });
      } catch (err: any) {
        res.status(502).json({
          error: {
            code: 'USER_DIRECTORY_UNREACHABLE',
            message: 'Unable to reach Supabase Auth admin directory.',
          },
        });
      }
    }
  );

  app.get(
    '/api/admin/users/:id',
    requireAdminSession,
    requirePermission('users:read'),
    async (req: Request, res: Response) => {
      const uid = sanitizePlainText(req.params.id, 128);
      const supabase = getSupabaseAdminClient();
      if (!supabase) {
        res.status(503).json({
          error: {
            code: 'SERVICE_ROLE_UNAVAILABLE',
            message: 'SUPABASE_SERVICE_ROLE_KEY is required to fetch live user details.',
          },
        });
        return;
      }
      const { data, error } = await supabase.auth.admin.getUserById(uid);
      if (error || !data?.user) {
        res.status(404).json({
          error: { code: 'USER_NOT_FOUND', message: 'User record not found.' },
        });
        return;
      }

      const u = data.user;
      const store = getAdminStore();
      const submissions = readSubmissionsStore();
      const ledgers = readCreditLedgers();
      const userProjects = submissions.projectSubmissions.filter((p) => p.ownerUid === uid);
      const userTickets = u.email
        ? submissions.contacts.filter((c) => c.email.toLowerCase() === u.email!.toLowerCase())
        : [];
      const ledger = ledgers[`uid:${uid}`];

      res.json({
        success: true,
        user: {
          uid: u.id,
          email: u.email || null,
          emailVerified: Boolean(!u.is_anonymous && (u.email_confirmed_at || u.confirmed_at)),
          createdAt: u.created_at,
          lastSignInAt: u.last_sign_in_at || null,
          status: store.userOverlays[u.id]?.status || 'active',
          statusReason: store.userOverlays[u.id]?.reason || null,
          planId: ledger?.planId || 'starter',
          creditsUsed: ledger?.used || 0,
          projects: userProjects.map((p) => ({
            id: p.id,
            title: p.title,
            category: p.category,
            status: store.projectModeration[p.id]?.status || p.status,
            submittedAt: p.submittedAt,
          })),
          supportHistory: userTickets.map((t) => ({
            id: t.id,
            topic: t.topic,
            status: store.supportWorkflows[t.id]?.status || 'open',
            createdAt: t.createdAt,
          })),
        },
      });
    }
  );

  app.post(
    '/api/admin/users/:id/action',
    adminRateLimiter.getMiddleware(),
    requireAdminSession,
    requirePermission('users:manage'),
    async (req: Request, res: Response) => {
      const ctx = req.adminContext!;
      const uid = sanitizePlainText(req.params.id, 128);
      const action = String(req.body?.action || '').toLowerCase();
      if (!['suspend', 'restore', 'disable'].includes(action)) {
        res.status(400).json({
          error: { code: 'INVALID_USER_ACTION', message: 'Action must be suspend, restore, or disable.' },
        });
        return;
      }

      const reason = requireConfirmationReason(req, res, `${action} user account`);
      if (!reason) return;

      const nextStatus = action === 'restore' ? 'active' : action === 'disable' ? 'disabled' : 'suspended';
      const supabase = getSupabaseAdminClient();
      let remoteSynced = false;

      if (supabase) {
        const banDuration = nextStatus === 'active' ? 'none' : '87600h';
        const { error } = await supabase.auth.admin.updateUserById(uid, {
          ban_duration: banDuration,
        });
        if (error) {
          appendAdminAuditLog({
            adminId: ctx.adminId,
            adminEmail: ctx.email,
            role: ctx.role,
            action: `user_${action}`,
            resourceType: 'user',
            resourceId: uid,
            result: 'failed',
            reason,
            metadata: { error: error.message },
          });
          res.status(502).json({
            error: { code: 'REMOTE_UPDATE_FAILED', message: error.message },
          });
          return;
        }
        remoteSynced = true;
      }

      const store = getAdminStore();
      store.userOverlays[uid] = {
        uid,
        status: nextStatus,
        reason,
        updatedBy: ctx.email,
        updatedAt: new Date().toISOString(),
      };
      persistAdminStore();

      appendAdminAuditLog({
        adminId: ctx.adminId,
        adminEmail: ctx.email,
        role: ctx.role,
        action: `user_${action}`,
        resourceType: 'user',
        resourceId: uid,
        result: 'success',
        reason,
        metadata: { remoteSynced, status: nextStatus },
      });

      res.json({
        success: true,
        uid,
        status: nextStatus,
        remoteSynced,
      });
    }
  );

  // ==========================================================================
  // 4. PROJECT MANAGEMENT (REUSES data/submissions_store.json DIRECTLY)
  // ==========================================================================

  app.get(
    '/api/admin/projects',
    requireAdminSession,
    requirePermission('projects:read'),
    (req: Request, res: Response) => {
      const store = getAdminStore();
      const submissions = readSubmissionsStore();
      const statusFilter = String(req.query.status || 'all').toLowerCase();
      const search = sanitizePlainText(req.query.search, 120).toLowerCase();

      const enriched = submissions.projectSubmissions
        .map((p) => {
          const mod = store.projectModeration[p.id];
          const status = (mod?.status || p.status) as ProjectModerationStatus;
          return {
            id: p.id,
            ownerUid: p.ownerUid,
            sourceProjectId: p.sourceProjectId || null,
            title: p.title,
            category: p.category,
            description: p.description,
            notes: p.notes || '',
            status,
            submittedAt: p.submittedAt,
            moderatorNotes: mod?.moderatorNotes || [],
            reviewHistory: mod?.reviewHistory || [],
            updatedAt: mod?.updatedAt || p.submittedAt,
          };
        })
        .filter((p) => {
          if (statusFilter !== 'all' && p.status !== statusFilter) return false;
          if (search) {
            return (
              p.title.toLowerCase().includes(search) ||
              p.description.toLowerCase().includes(search) ||
              p.id.toLowerCase().includes(search) ||
              p.ownerUid.toLowerCase().includes(search)
            );
          }
          return true;
        });

      res.json({
        success: true,
        count: enriched.length,
        projects: enriched,
      });
    }
  );

  app.patch(
    '/api/admin/projects/:id',
    adminRateLimiter.getMiddleware(),
    requireAdminSession,
    requirePermission('projects:moderate'),
    (req: Request, res: Response) => {
      const ctx = req.adminContext!;
      const id = sanitizePlainText(req.params.id, 128);
      const submissions = readSubmissionsStore();
      const target = submissions.projectSubmissions.find((p) => p.id === id);
      if (!target) {
        res.status(404).json({
          error: { code: 'PROJECT_NOT_FOUND', message: 'Project submission not found.' },
        });
        return;
      }

      const validStatuses = new Set<ProjectModerationStatus>([
        'submitted',
        'in_review',
        'approved',
        'rejected',
        'changes_requested',
        'archived',
      ]);
      const rawStatus = req.body?.status ? String(req.body.status).toLowerCase() : undefined;
      const comment = sanitizePlainText(req.body?.comment, 1000);
      const reason = sanitizePlainText(req.body?.reason, 400);

      if (rawStatus && !validStatuses.has(rawStatus as ProjectModerationStatus)) {
        res.status(400).json({
          error: { code: 'INVALID_STATUS', message: 'Invalid project moderation status.' },
        });
        return;
      }

      const store = getAdminStore();
      const existingMod = store.projectModeration[id] || {
        submissionId: id,
        status: (target.status as ProjectModerationStatus) || 'submitted',
        moderatorNotes: [],
        reviewHistory: [],
        updatedAt: target.submittedAt,
      };

      const prevStatus = existingMod.status;
      const now = new Date().toISOString();

      if (rawStatus && rawStatus !== prevStatus) {
        existingMod.status = rawStatus as ProjectModerationStatus;
        existingMod.reviewHistory.unshift({
          id: `rev_${crypto.randomBytes(4).toString('hex')}`,
          action: `status_changed`,
          fromStatus: prevStatus,
          toStatus: rawStatus,
          actor: ctx.email,
          ...(reason ? { reason } : {}),
          timestamp: now,
        });
        // Sync directly back to the existing submissions_store.json!
        target.status = rawStatus;
        writeSubmissionsStore(submissions);
      }

      if (comment) {
        existingMod.moderatorNotes.unshift({
          id: `note_${crypto.randomBytes(4).toString('hex')}`,
          author: ctx.email,
          text: comment,
          createdAt: now,
        });
      }

      existingMod.updatedAt = now;
      store.projectModeration[id] = existingMod;
      persistAdminStore();

      appendAdminAuditLog({
        adminId: ctx.adminId,
        adminEmail: ctx.email,
        role: ctx.role,
        action: `project_${rawStatus || 'comment'}`,
        resourceType: 'project',
        resourceId: id,
        result: 'success',
        reason: reason || comment || undefined,
        metadata: { fromStatus: prevStatus, toStatus: existingMod.status },
      });

      res.json({
        success: true,
        project: {
          ...target,
          status: existingMod.status,
          moderatorNotes: existingMod.moderatorNotes,
          reviewHistory: existingMod.reviewHistory,
          updatedAt: existingMod.updatedAt,
        },
      });
    }
  );

  // ==========================================================================
  // 5. CONTENT MANAGEMENT (BLOG, SEO/GEO, KNOWLEDGE) & ANNOUNCEMENTS
  // ==========================================================================

  app.get(
    '/api/admin/content/articles',
    requireAdminSession,
    requirePermission('content:read'),
    (req: Request, res: Response) => {
      const search = sanitizePlainText(req.query.search, 120).toLowerCase();
      const posts = getAllPublishedBlogPosts()
        .map((post) => ({
          slug: post.slug,
          title: post.title,
          category: post.category,
          description: post.description,
          publishedAt: post.publishedAt,
          author: post.author || 'VIZRA Editorial',
          readTime: `${post.readTimeMinutes || 5} min read`,
          seoTitle: post.seoTitle || post.title,
          metaDescription: post.description,
          canonicalUrl: `https://vizra.vercel.app/blog/${post.slug}`,
          status: post.status || 'published',
        }))
        .filter((p) =>
          !search ||
          p.title.toLowerCase().includes(search) ||
          p.slug.toLowerCase().includes(search) ||
          p.category.toLowerCase().includes(search)
        );

      const translationStats = getTranslationDashboardStats(getTranslationWorkerStatus());
      res.json({
        success: true,
        count: posts.length,
        articles: posts,
        translationSummary: {
          totalArticles: translationStats.totalArticles,
          totalLanguages: translationStats.totalLanguages,
          totalCompleted: translationStats.completedCount,
          totalPublished: translationStats.publishedCount,
          totalPending: translationStats.pendingCount,
          totalFailed: translationStats.failedCount,
        },
      });
    }
  );

  app.post(
    '/api/admin/content/articles',
    adminRateLimiter.getMiddleware(),
    requireAdminSession,
    requirePermission('content:manage'),
    (req: Request, res: Response) => {
      const ctx = req.adminContext!;
      const title = sanitizePlainText(req.body?.title, 180);
      const description = sanitizePlainText(req.body?.description, 400);
      const category = sanitizePlainText(req.body?.category, 80) || 'AI Foundations';
      const body = sanitizePlainText(req.body?.body, 25000);

      if (title.length < 5 || description.length < 15 || body.length < 30) {
        res.status(400).json({
          error: {
            code: 'INVALID_ARTICLE',
            message: 'Title (5+ chars), description (15+ chars), and body (30+ chars) are required.',
          },
        });
        return;
      }

      try {
        const result = publishNewBlogArticle({
          title,
          description,
          excerpt: description,
          category,
          sections: [
            {
              id: 'overview',
              heading: 'Overview',
              level: 2,
              blocks: body
                .split(/\n{2,}/)
                .map((p) => p.trim())
                .filter(Boolean)
                .slice(0, 40)
                .map((text) => ({ type: 'paragraph' as const, text })),
            },
          ],
          author: ctx.displayName || ctx.email,
        });

        appendAdminAuditLog({
          adminId: ctx.adminId,
          adminEmail: ctx.email,
          role: ctx.role,
          action: 'blog_article_published',
          resourceType: 'article',
          resourceId: result.article.slug,
          result: 'success',
        });

        res.status(201).json({ success: true, article: result.article });
      } catch (err: any) {
        res.status(400).json({
          error: { code: 'ARTICLE_CREATE_FAILED', message: err?.message || 'Unable to publish article.' },
        });
      }
    }
  );

  app.get(
    '/api/admin/content/knowledge',
    requireAdminSession,
    requirePermission('content:read'),
    (_req: Request, res: Response) => {
      const db = loadKnowledgeDatabase();
      const integrity = runKnowledgeIntegrityCheck();
      res.json({
        success: true,
        integrity,
        counts: {
          products: db.products.length,
          achievements: db.achievements.length,
          announcements: db.announcements.length,
          providers: db.providers.length,
          models: db.models.length,
          faqs: db.faqs.length,
        },
      });
    }
  );

  app.get(
    '/api/admin/announcements',
    requireAdminSession,
    requirePermission('announcements:read'),
    (_req: Request, res: Response) => {
      const store = getAdminStore();
      res.json({
        success: true,
        announcements: store.announcements,
      });
    }
  );

  app.post(
    '/api/admin/announcements',
    adminRateLimiter.getMiddleware(),
    requireAdminSession,
    requirePermission('announcements:manage'),
    (req: Request, res: Response) => {
      const ctx = req.adminContext!;
      const title = sanitizePlainText(req.body?.title, 140);
      const summary = sanitizePlainText(req.body?.summary, 320);
      const body = sanitizePlainText(req.body?.body, 4000) || summary;
      const category = ['feature', 'update', 'maintenance', 'security', 'general'].includes(req.body?.category)
        ? req.body.category
        : 'general';
      const status: AnnouncementStatus = ['draft', 'scheduled', 'published', 'archived'].includes(req.body?.status)
        ? req.body.status
        : 'draft';
      const targetAudience = ['all', 'authenticated', 'pro', 'admins'].includes(req.body?.targetAudience)
        ? req.body.targetAudience
        : 'all';
      const isNewFeature = Boolean(req.body?.isNewFeature);
      const ctaLabel = sanitizePlainText(req.body?.ctaLabel, 40) || undefined;
      const ctaUrl = sanitizeSafeHttpUrl(req.body?.ctaUrl);
      const scheduledAt = sanitizePlainText(req.body?.scheduledAt, 40) || undefined;
      const expiresAt = sanitizePlainText(req.body?.expiresAt, 40) || undefined;

      if (title.length < 3 || summary.length < 8) {
        res.status(400).json({
          error: { code: 'INVALID_ANNOUNCEMENT', message: 'Title and summary are required.' },
        });
        return;
      }

      const now = new Date().toISOString();
      const record = {
        id: `ann_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
        title,
        summary,
        body,
        category,
        status,
        targetAudience,
        isNewFeature,
        ...(scheduledAt ? { scheduledAt } : {}),
        ...(status === 'published' ? { publishedAt: now } : {}),
        ...(expiresAt ? { expiresAt } : {}),
        ...(ctaLabel ? { ctaLabel } : {}),
        ...(ctaUrl ? { ctaUrl } : {}),
        createdBy: ctx.email,
        createdAt: now,
        updatedAt: now,
      };

      const store = getAdminStore();
      store.announcements.unshift(record);
      persistAdminStore();

      // Mirror published announcements into the existing Knowledge Store as well
      if (status === 'published') {
        try {
          upsertAnnouncementAdmin({
            id: record.id,
            headline: record.title,
            summary: record.summary,
            category: category === 'feature' ? 'product_launch' : 'company_announcement',
            source: 'VIZRA Admin Control Center',
            verificationStatus: 'verified',
            publicationStatus: 'approved_published',
            approvedBy: ctx.email,
          });
        } catch {
          // Non-fatal mirror
        }
      }

      appendAdminAuditLog({
        adminId: ctx.adminId,
        adminEmail: ctx.email,
        role: ctx.role,
        action: 'announcement_created',
        resourceType: 'announcement',
        resourceId: record.id,
        result: 'success',
        metadata: { status, category, isNewFeature },
      });

      res.status(201).json({ success: true, announcement: record });
    }
  );

  app.patch(
    '/api/admin/announcements/:id',
    adminRateLimiter.getMiddleware(),
    requireAdminSession,
    requirePermission('announcements:manage'),
    (req: Request, res: Response) => {
      const ctx = req.adminContext!;
      const id = sanitizePlainText(req.params.id, 128);
      const store = getAdminStore();
      const target = store.announcements.find((a) => a.id === id);
      if (!target) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Announcement not found.' } });
        return;
      }

      if (typeof req.body?.title === 'string') target.title = sanitizePlainText(req.body.title, 140) || target.title;
      if (typeof req.body?.summary === 'string') target.summary = sanitizePlainText(req.body.summary, 320) || target.summary;
      if (typeof req.body?.body === 'string') target.body = sanitizePlainText(req.body.body, 4000);
      if (['draft', 'scheduled', 'published', 'archived'].includes(req.body?.status)) {
        target.status = req.body.status;
        if (target.status === 'published' && !target.publishedAt) {
          target.publishedAt = new Date().toISOString();
        }
      }
      if (['all', 'authenticated', 'pro', 'admins'].includes(req.body?.targetAudience)) {
        target.targetAudience = req.body.targetAudience;
      }
      if (typeof req.body?.isNewFeature === 'boolean') target.isNewFeature = req.body.isNewFeature;
      if (typeof req.body?.expiresAt === 'string') target.expiresAt = sanitizePlainText(req.body.expiresAt, 40) || undefined;
      target.updatedAt = new Date().toISOString();
      persistAdminStore();

      appendAdminAuditLog({
        adminId: ctx.adminId,
        adminEmail: ctx.email,
        role: ctx.role,
        action: 'announcement_updated',
        resourceType: 'announcement',
        resourceId: target.id,
        result: 'success',
        metadata: { status: target.status },
      });

      res.json({ success: true, announcement: target });
    }
  );

  app.delete(
    '/api/admin/announcements/:id',
    adminRateLimiter.getMiddleware(),
    requireAdminSession,
    requirePermission('announcements:manage'),
    (req: Request, res: Response) => {
      const ctx = req.adminContext!;
      const id = sanitizePlainText(req.params.id, 128);
      const store = getAdminStore();
      const idx = store.announcements.findIndex((a) => a.id === id);
      if (idx === -1) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Announcement not found.' } });
        return;
      }
      const [removed] = store.announcements.splice(idx, 1);
      persistAdminStore();

      appendAdminAuditLog({
        adminId: ctx.adminId,
        adminEmail: ctx.email,
        role: ctx.role,
        action: 'announcement_deleted',
        resourceType: 'announcement',
        resourceId: id,
        result: 'success',
        metadata: { title: removed.title },
      });
      res.json({ success: true, deletedId: id });
    }
  );

  // ==========================================================================
  // 6. FEATURE USAGE & FEATURE FLAGS
  // ==========================================================================

  app.get(
    '/api/admin/features',
    requireAdminSession,
    requirePermission('features:read'),
    (_req: Request, res: Response) => {
      const store = getAdminStore();
      const obs = getObservabilityMetrics();
      const ledgers = readCreditLedgers();
      const series = getBucketSeries(30);

      let reasoningCredits = 0;
      let groundingCredits = 0;
      let audioCredits = 0;
      let visualsCredits = 0;
      for (const l of Object.values(ledgers)) {
        reasoningCredits += Number(l?.categories?.reasoning || 0);
        groundingCredits += Number(l?.categories?.grounding || 0);
        audioCredits += Number(l?.categories?.audio || 0);
        visualsCredits += Number(l?.categories?.visuals || 0);
      }

      const routeUsageMap: Record<string, number> = {
        ai_chat: (obs.routes['/api/chat'] || 0) + (obs.routes['/api/chat/stream'] || 0),
        search_grounding: obs.routes['/api/research'] || 0,
        music_generator: obs.routes['/api/music/generate'] || 0,
        science_query: obs.routes['/api/science/query'] || 0,
        project_submissions: obs.routes['/api/projects/submit'] || 0,
      };

      const bucketTotals = {
        ai_chat: series.reduce((a, b) => a + b.chatRequests, 0),
        search_grounding: series.reduce((a, b) => a + b.researchRequests, 0),
        music_generator: series.reduce((a, b) => a + b.musicRequests, 0),
        science_query: series.reduce((a, b) => a + b.scienceRequests, 0),
        project_submissions: series.reduce((a, b) => a + b.projectSubmissions, 0),
      };

      const creditMap: Record<string, number> = {
        ai_chat: reasoningCredits,
        search_grounding: groundingCredits,
        music_generator: audioCredits,
        omnia_studio: visualsCredits,
      };

      const features = store.featureFlags.map((flag) => ({
        ...flag,
        usageRequests30d:
          flag.status === 'planned'
            ? null
            : Math.max(routeUsageMap[flag.key] || 0, (bucketTotals as Record<string, number>)[flag.key] || 0),
        creditsConsumed: flag.status === 'planned' ? null : creditMap[flag.key] ?? 0,
      }));

      res.json({
        success: true,
        features,
      });
    }
  );

  app.patch(
    '/api/admin/features/:id',
    adminRateLimiter.getMiddleware(),
    requireAdminSession,
    requirePermission('features:manage'),
    (req: Request, res: Response) => {
      const ctx = req.adminContext!;
      const id = sanitizePlainText(req.params.id, 128);
      const store = getAdminStore();
      const target = store.featureFlags.find((f) => f.id === id);
      if (!target) {
        res.status(404).json({ error: { code: 'FEATURE_NOT_FOUND', message: 'Feature flag not found.' } });
        return;
      }

      const previousState = { enabled: target.enabled, status: target.status, description: target.description };
      if (typeof req.body?.enabled === 'boolean') target.enabled = req.body.enabled;
      if (['live', 'beta', 'paused', 'planned'].includes(req.body?.status)) target.status = req.body.status;
      if (typeof req.body?.description === 'string') {
        target.description = sanitizePlainText(req.body.description, 400);
      }
      const now = new Date().toISOString();
      target.updatedBy = ctx.email;
      target.updatedAt = now;

      // Single source of truth: keep search_grounding flag synchronized with AI routing config
      if (target.key === 'search_grounding' && typeof req.body?.enabled === 'boolean') {
        store.aiRoutingConfig.searchGroundingEnabled = target.enabled;
        store.aiRoutingConfig.updatedBy = ctx.email;
        store.aiRoutingConfig.updatedAt = now;
      }

      persistAdminStore();

      recordConfigSnapshot({
        scope: 'feature_flag',
        resourceId: target.id,
        summary: `Feature flag "${target.name}" set to ${target.enabled ? 'enabled' : 'disabled'} (${target.status})`,
        previousValue: previousState,
        newValue: { enabled: target.enabled, status: target.status, description: target.description },
        changedBy: ctx.email,
        reason: sanitizePlainText(req.body?.reason, 300) || `Updated feature flag ${target.key}`,
      });

      appendAdminAuditLog({
        adminId: ctx.adminId,
        adminEmail: ctx.email,
        role: ctx.role,
        action: 'feature_flag_updated',
        resourceType: 'feature_flag',
        resourceId: target.key,
        result: 'success',
        metadata: { enabled: target.enabled, status: target.status },
      });

      res.json({ success: true, feature: target });
    }
  );

  // ==========================================================================
  // 7. ANALYTICS & REPORTING (+ SAFE CSV EXPORT)
  // ==========================================================================

  app.get(
    '/api/admin/analytics',
    requireAdminSession,
    requirePermission('analytics:read'),
    (req: Request, res: Response) => {
      const days = rangeToDays(req.query.range);
      const series = getBucketSeries(days);
      const obs = getObservabilityMetrics();
      const engage = getEngageAnalyticsSummary();
      const submissions = readSubmissionsStore();

      const totals = series.reduce(
        (acc, b) => {
          acc.apiRequests += b.apiRequests;
          acc.aiRequests += b.aiRequests;
          acc.chatRequests += b.chatRequests;
          acc.musicRequests += b.musicRequests;
          acc.scienceRequests += b.scienceRequests;
          acc.researchRequests += b.researchRequests;
          acc.errors += b.errors;
          acc.projectSubmissions += b.projectSubmissions;
          acc.contactTickets += b.contactTickets;
          acc.safetyReports += b.safetyReports;
          return acc;
        },
        {
          apiRequests: 0,
          aiRequests: 0,
          chatRequests: 0,
          musicRequests: 0,
          scienceRequests: 0,
          researchRequests: 0,
          errors: 0,
          projectSubmissions: 0,
          contactTickets: 0,
          safetyReports: 0,
        }
      );

      const store = getAdminStore();
      const milestones = [...(store.reportedTrafficMilestones || [])].sort((a, b) =>
        a.date.localeCompare(b.date)
      );
      const latestMilestone = milestones[milestones.length - 1] || null;
      const previousMilestone = milestones.length > 1 ? milestones[milestones.length - 2] : null;
      const visitorsGrowthPct =
        latestMilestone && previousMilestone && previousMilestone.visitorsMillions > 0
          ? Number(
              (
                ((latestMilestone.visitorsMillions - previousMilestone.visitorsMillions) /
                  previousMilestone.visitorsMillions) *
                100
              ).toFixed(1)
            )
          : null;
      const pageViewsGrowthPct =
        latestMilestone && previousMilestone && previousMilestone.pageViewsMillions > 0
          ? Number(
              (
                ((latestMilestone.pageViewsMillions - previousMilestone.pageViewsMillions) /
                  previousMilestone.pageViewsMillions) *
                100
              ).toFixed(1)
            )
          : null;

      res.json({
        success: true,
        rangeDays: days,
        dataSource: {
          traffic: 'Express observability daily buckets (real observed server traffic only)',
          externalGa4Connected: Boolean(process.env.VITE_GA4_MEASUREMENT_ID),
          externalGa4Note: process.env.VITE_GA4_MEASUREMENT_ID
            ? 'GA4 measurement ID configured client-side; server Reporting API is not connected.'
            : 'Google Analytics Reporting API not connected.',
          engageStore: 'data/vizra_engage_store.json',
          submissionsStore: 'data/submissions_store.json',
          reportedTraffic: 'VIZRA internal traffic milestones (self-reported, distinct from live API telemetry)',
        },
        reportedTraffic: {
          latest: latestMilestone,
          previous: previousMilestone,
          visitorsGrowthPct,
          pageViewsGrowthPct,
          milestones,
        },
        totals,
        series,
        runtimeSnapshot: {
          totalRequestsSinceBoot: obs.totalRequests,
          avgLatencyMs: obs.averageLatencyMs,
          p95LatencyMs: obs.p95LatencyMs,
          modelCalls: obs.modelCalls,
          rateLimitHits: obs.rateLimitHits,
          ssrfBlocks: obs.ssrfBlocks,
          routes: obs.routes,
          statusCodes: obs.statusCodes,
        },
        engageSummary: engage,
        submissionsTotals: {
          projects: submissions.projectSubmissions.length,
          contacts: submissions.contacts.length,
          earlyAccess: submissions.earlyAccess.length,
          safetyReports: submissions.safetyReports.length,
        },
      });
    }
  );

  app.post(
    '/api/admin/analytics/milestones',
    adminRateLimiter.getMiddleware(),
    requireAdminSession,
    requirePermission('settings:manage'),
    (req: Request, res: Response) => {
      const ctx = req.adminContext!;
      const rawDate = sanitizePlainText(req.body?.date, 20);
      const visitorsMillions = Number(req.body?.visitorsMillions);
      const pageViewsMillions = Number(req.body?.pageViewsMillions);
      const notes = sanitizePlainText(req.body?.notes, 300);

      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(rawDate) ||
        !Number.isFinite(visitorsMillions) ||
        visitorsMillions < 0 ||
        !Number.isFinite(pageViewsMillions) ||
        pageViewsMillions < 0
      ) {
        res.status(400).json({
          error: {
            code: 'INVALID_MILESTONE',
            message: 'Provide a valid YYYY-MM-DD date and non-negative numeric values (in millions).',
          },
        });
        return;
      }

      const d = new Date(`${rawDate}T00:00:00Z`);
      const label = Number.isNaN(d.getTime())
        ? rawDate.slice(5)
        : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

      const formatDisplay = (m: number) => `${Number(m.toFixed(2)).toString()}M+`;

      const store = getAdminStore();
      if (!Array.isArray(store.reportedTrafficMilestones)) {
        store.reportedTrafficMilestones = [];
      }
      const existingIdx = store.reportedTrafficMilestones.findIndex((m) => m.date === rawDate);
      const record = {
        id: `tm-${rawDate}`,
        date: rawDate,
        label,
        visitorsMillions: Number(visitorsMillions.toFixed(2)),
        visitorsDisplay: formatDisplay(visitorsMillions),
        pageViewsMillions: Number(pageViewsMillions.toFixed(2)),
        pageViewsDisplay: formatDisplay(pageViewsMillions),
        source: 'VIZRA Internal Traffic Analytics (Admin-reported milestone)',
        verificationStatus: 'reported_internal' as const,
        ...(notes ? { notes } : {}),
        recordedBy: ctx.email,
        recordedAt: new Date().toISOString(),
      };

      if (existingIdx >= 0) {
        store.reportedTrafficMilestones[existingIdx] = record;
      } else {
        store.reportedTrafficMilestones.push(record);
      }
      store.reportedTrafficMilestones.sort((a, b) => a.date.localeCompare(b.date));
      persistAdminStore();

      appendAdminAuditLog({
        adminId: ctx.adminId,
        adminEmail: ctx.email,
        role: ctx.role,
        action: 'analytics_milestone_recorded',
        resourceType: 'traffic_milestone',
        resourceId: rawDate,
        result: 'success',
        metadata: {
          visitorsMillions: record.visitorsMillions,
          pageViewsMillions: record.pageViewsMillions,
        },
      });

      res.status(201).json({ success: true, milestone: record });
    }
  );

  app.get(
    '/api/admin/analytics/export',
    requireAdminSession,
    requirePermission('analytics:export'),
    (req: Request, res: Response) => {
      const days = rangeToDays(req.query.range);
      const series = getBucketSeries(days);
      const headers = [
        'date',
        'apiRequests',
        'aiRequests',
        'chatRequests',
        'musicRequests',
        'scienceRequests',
        'researchRequests',
        'errors',
        'projectSubmissions',
        'contactTickets',
        'safetyReports',
      ];
      const rows = [
        headers.join(','),
        ...series.map((b) => headers.map((h) => escapeCsvCell((b as any)[h])).join(',')),
      ];
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="vizra-analytics-${days}d.csv"`);
      res.send(rows.join('\n'));
    }
  );

  // ==========================================================================
  // 8. AI MODEL & API CONTROL CENTER
  // ==========================================================================

  app.get(
    '/api/admin/ai',
    requireAdminSession,
    requirePermission('ai:read'),
    async (req: Request, res: Response) => {
      const store = getAdminStore();
      const ai = deps.getAiClient();
      const forceRefresh = req.query.refresh === 'true' || req.query.refresh === '1';
      const catalog = await getMultiProviderModelCatalog({
        forceRefresh,
        geminiClientOverride: ai,
        includeDisabled: true,
      });
      const health = getProviderHealthSnapshot({ geminiConfigured: Boolean(ai || getGeminiApiKey()) });
      const recentEvents = getRecentAiDiagnosticEvents(40);
      const obs = getObservabilityMetrics();
      const routingConfig = getEffectiveAIRoutingPolicy();

      const providerEndpoints: Record<AIProviderId, { endpoint: string; envVarName: string }> = {
        gemini: {
          endpoint: 'https://generativelanguage.googleapis.com',
          envVarName: 'GEMINI_API_KEY',
        },
        groq: {
          endpoint: 'https://api.groq.com/openai/v1',
          envVarName: 'GROQ_API_KEY',
        },
        openrouter: {
          endpoint: 'https://openrouter.ai/api/v1',
          envVarName: 'OPENROUTER_API_KEY',
        },
      };

      const aiHistory = (store.configSnapshots || [])
        .filter((s) => s.scope === 'ai_routing')
        .slice(0, 20);

      res.json({
        success: true,
        routingConfig,
        providerHealth: health,
        providers: catalog.providers.map((p) => {
          const meta = providerEndpoints[p.provider];
          const providerEnabled = routingConfig.enabledProviders[p.provider] !== false;
          return {
            provider: p.provider,
            label: p.label,
            configured: p.configured,
            apiKeyConfigured: p.configured,
            envVarName: meta.envVarName,
            endpoint: meta.endpoint,
            enabled: providerEnabled,
            defaultModelId: p.defaultModelId,
            modelCount: p.models.length,
            enabledModelCount: p.models.filter((m) => m.adminEnabled !== false).length,
            lastFetchedAt: p.lastFetchedAt,
            cached: p.cached,
            error: p.error || null,
            models: p.models.map((m) => ({
              id: m.id,
              apiModelId: m.apiModelId,
              name: m.name,
              shortName: m.shortName,
              provider: m.provider,
              description: m.description,
              badge: m.badge || null,
              isFree: m.isFree,
              supportsStreaming: m.supportsStreaming,
              supportsWebSearch: m.supportsWebSearch,
              supportsVision: m.supportsVision,
              contextLength: m.contextLength || null,
              capabilities: m.capabilities || ['chat'],
              inputModalities: m.inputModalities || ['text'],
              outputModalities: m.outputModalities || ['text'],
              adminEnabled: m.adminEnabled !== false,
              isAdminDefault: Boolean(m.isAdminDefault),
              fallbackPriority: m.fallbackPriority ?? null,
              isCustom: Boolean(m.isCustom),
              providerConfigured: m.providerConfigured,
            })),
          };
        }),
        usage: {
          totalModelCalls: obs.modelCalls.total,
          successful: obs.modelCalls.successful,
          failed: obs.modelCalls.failed,
          fallbacksTriggered: obs.modelCalls.fallbacksTriggered,
          estimatedTokens: obs.tokenUsage.totalEstimatedTokens,
          byModel: obs.modelCalls.byModel,
        },
        recentEvents,
        configHistory: aiHistory,
      });
    }
  );

  app.post(
    '/api/admin/ai/catalog/refresh',
    adminRateLimiter.getMiddleware(),
    requireAdminSession,
    requirePermission('ai:read'),
    async (req: Request, res: Response) => {
      const ctx = req.adminContext!;
      const catalog = await getMultiProviderModelCatalog({
        forceRefresh: true,
        geminiClientOverride: deps.getAiClient(),
        includeDisabled: true,
      });
      appendAdminAuditLog({
        adminId: ctx.adminId,
        adminEmail: ctx.email,
        role: ctx.role,
        action: 'ai_catalog_refreshed',
        resourceType: 'ai_catalog',
        resourceId: 'all',
        result: 'success',
        metadata: { totalModels: catalog.allModels.length },
      });
      res.json({
        success: true,
        refreshedAt: catalog.cachedAt,
        totalModels: catalog.allModels.length,
        providers: catalog.providers.map((p) => ({
          provider: p.provider,
          modelCount: p.models.length,
          error: p.error || null,
        })),
      });
    }
  );

  app.patch(
    '/api/admin/ai/config',
    adminRateLimiter.getMiddleware(),
    requireAdminSession,
    requirePermission('ai:manage'),
    (req: Request, res: Response) => {
      const ctx = req.adminContext!;
      const store = getAdminStore();
      const cfg = store.aiRoutingConfig;
      const body = req.body || {};

      const previousSnapshot = JSON.parse(JSON.stringify(cfg)) as Record<string, unknown>;
      const changedKeys: string[] = [];

      if (typeof body.defaultModelId === 'string' && body.defaultModelId.trim()) {
        const next = sanitizePlainText(body.defaultModelId, 140);
        if (next !== cfg.defaultModelId) {
          cfg.defaultModelId = next;
          changedKeys.push('defaultModelId');
        }
      }
      if (['gemini', 'groq', 'openrouter'].includes(body.defaultProvider)) {
        if (body.defaultProvider !== cfg.defaultProvider) {
          cfg.defaultProvider = body.defaultProvider;
          changedKeys.push('defaultProvider');
        }
      }
      if (body.enabledProviders && typeof body.enabledProviders === 'object') {
        for (const p of ['gemini', 'groq', 'openrouter'] as const) {
          if (typeof body.enabledProviders[p] === 'boolean' && body.enabledProviders[p] !== cfg.enabledProviders[p]) {
            cfg.enabledProviders[p] = body.enabledProviders[p];
            changedKeys.push(`enabledProviders.${p}`);
          }
        }
      }
      // Prevent disabling every single provider at once without explicit override
      const anyEnabled = Object.values(cfg.enabledProviders).some(Boolean);
      if (!anyEnabled) {
        Object.assign(cfg, previousSnapshot);
        res.status(400).json({
          error: {
            code: 'ALL_PROVIDERS_DISABLED',
            message: 'At least one AI provider must remain enabled.',
          },
        });
        return;
      }

      if (typeof body.searchGroundingEnabled === 'boolean' && body.searchGroundingEnabled !== cfg.searchGroundingEnabled) {
        cfg.searchGroundingEnabled = body.searchGroundingEnabled;
        changedKeys.push('searchGroundingEnabled');
        // Keep feature flag synchronized as single source of truth
        const sf = store.featureFlags.find((f) => f.key === 'search_grounding');
        if (sf) {
          sf.enabled = body.searchGroundingEnabled;
          sf.updatedBy = ctx.email;
          sf.updatedAt = new Date().toISOString();
        }
      }
      if (typeof body.failoverEnabled === 'boolean' && body.failoverEnabled !== cfg.failoverEnabled) {
        cfg.failoverEnabled = body.failoverEnabled;
        changedKeys.push('failoverEnabled');
      }
      if (typeof body.maxFailoverAttempts === 'number' && Number.isFinite(body.maxFailoverAttempts)) {
        const clamped = Math.max(0, Math.min(5, Math.round(body.maxFailoverAttempts)));
        if (clamped !== cfg.maxFailoverAttempts) {
          cfg.maxFailoverAttempts = clamped;
          changedKeys.push('maxFailoverAttempts');
        }
      }
      if (typeof body.retryLimit === 'number' && Number.isFinite(body.retryLimit)) {
        const clamped = Math.max(0, Math.min(3, Math.round(body.retryLimit)));
        if (clamped !== cfg.retryLimit) {
          cfg.retryLimit = clamped;
          changedKeys.push('retryLimit');
        }
      }
      if (typeof body.requestTimeoutMs === 'number' && Number.isFinite(body.requestTimeoutMs)) {
        const clamped = Math.max(10_000, Math.min(60_000, Math.round(body.requestTimeoutMs)));
        if (clamped !== cfg.requestTimeoutMs) {
          cfg.requestTimeoutMs = clamped;
          changedKeys.push('requestTimeoutMs');
        }
      }
      if (typeof body.perAttemptTimeoutMs === 'number' && Number.isFinite(body.perAttemptTimeoutMs)) {
        const clamped = Math.max(4_000, Math.min(30_000, Math.round(body.perAttemptTimeoutMs)));
        if (clamped !== cfg.perAttemptTimeoutMs) {
          cfg.perAttemptTimeoutMs = clamped;
          changedKeys.push('perAttemptTimeoutMs');
        }
      }
      if (Array.isArray(body.failoverOrder)) {
        const valid = body.failoverOrder.filter((p: unknown) =>
          p === 'gemini' || p === 'groq' || p === 'openrouter'
        ) as AIProviderId[];
        if (valid.length > 0) {
          cfg.failoverOrder = Array.from(new Set(valid));
          changedKeys.push('failoverOrder');
        }
      }
      if (Array.isArray(body.fallbackModels)) {
        const cleaned = body.fallbackModels
          .filter(
            (s: any) =>
              s &&
              ['gemini', 'groq', 'openrouter'].includes(s.provider) &&
              typeof s.modelId === 'string' &&
              s.modelId.trim()
          )
          .slice(0, 6)
          .map((s: any, idx: number) => ({
            provider: s.provider as AIProviderId,
            modelId: sanitizePlainText(s.modelId, 140),
            priority: typeof s.priority === 'number' && Number.isFinite(s.priority) ? Math.round(s.priority) : idx + 1,
          }));
        cfg.fallbackModels = cleaned;
        changedKeys.push('fallbackModels');
      }
      if (Array.isArray(body.disabledModels)) {
        cfg.disabledModels = Array.from(
          new Set(
            body.disabledModels
              .filter((k: unknown): k is string => typeof k === 'string' && k.includes(':'))
              .map((k: string) => k.trim().toLowerCase())
          )
        );
        changedKeys.push('disabledModels');
      }

      const now = new Date().toISOString();
      cfg.updatedBy = ctx.email;
      cfg.updatedAt = now;
      persistAdminStore();

      const snapshot =
        changedKeys.length > 0
          ? recordConfigSnapshot({
              scope: 'ai_routing',
              resourceId: 'global',
              summary: `Updated AI routing: ${changedKeys.slice(0, 4).join(', ')}${changedKeys.length > 4 ? ` (+${changedKeys.length - 4})` : ''}`,
              previousValue: previousSnapshot,
              newValue: JSON.parse(JSON.stringify(cfg)) as Record<string, unknown>,
              changedBy: ctx.email,
              reason: sanitizePlainText(body.reason, 300) || 'Updated AI routing configuration',
            })
          : null;

      appendAdminAuditLog({
        adminId: ctx.adminId,
        adminEmail: ctx.email,
        role: ctx.role,
        action: 'ai_routing_config_updated',
        resourceType: 'ai_config',
        resourceId: cfg.defaultModelId,
        result: 'success',
        metadata: {
          defaultProvider: cfg.defaultProvider,
          failoverEnabled: cfg.failoverEnabled,
          searchGroundingEnabled: cfg.searchGroundingEnabled,
          changedCount: changedKeys.length,
        },
      });

      res.json({ success: true, routingConfig: getEffectiveAIRoutingPolicy(), snapshot });
    }
  );

  app.post(
    '/api/admin/ai/models/toggle',
    adminRateLimiter.getMiddleware(),
    requireAdminSession,
    requirePermission('ai:manage'),
    (req: Request, res: Response) => {
      const ctx = req.adminContext!;
      const provider = req.body?.provider;
      const modelId = sanitizePlainText(req.body?.modelId, 160);
      const enabled = req.body?.enabled;

      if (!['gemini', 'groq', 'openrouter'].includes(provider) || !modelId || typeof enabled !== 'boolean') {
        res.status(400).json({
          error: { code: 'INVALID_MODEL_TOGGLE', message: 'Valid provider, modelId, and enabled boolean are required.' },
        });
        return;
      }

      const store = getAdminStore();
      const cfg = store.aiRoutingConfig;
      const previousSnapshot = JSON.parse(JSON.stringify(cfg)) as Record<string, unknown>;
      const key = canonicalModelKey(provider as AIProviderId, modelId);
      const set = new Set((cfg.disabledModels || []).map((k) => k.toLowerCase()));
      if (enabled) {
        set.delete(key);
        set.delete(modelId.toLowerCase());
      } else {
        set.add(key);
      }
      cfg.disabledModels = Array.from(set);
      cfg.updatedBy = ctx.email;
      cfg.updatedAt = new Date().toISOString();
      persistAdminStore();

      const snapshot = recordConfigSnapshot({
        scope: 'ai_routing',
        resourceId: 'global',
        summary: `${enabled ? 'Enabled' : 'Disabled'} model ${provider}:${modelId}`,
        previousValue: previousSnapshot,
        newValue: JSON.parse(JSON.stringify(cfg)) as Record<string, unknown>,
        changedBy: ctx.email,
        reason: sanitizePlainText(req.body?.reason, 300) || `Toggled model ${modelId}`,
      });

      appendAdminAuditLog({
        adminId: ctx.adminId,
        adminEmail: ctx.email,
        role: ctx.role,
        action: enabled ? 'ai_model_enabled' : 'ai_model_disabled',
        resourceType: 'ai_model',
        resourceId: key,
        result: 'success',
      });

      res.json({ success: true, key, enabled, routingConfig: getEffectiveAIRoutingPolicy(), snapshot });
    }
  );

  app.post(
    '/api/admin/ai/models/custom',
    adminRateLimiter.getMiddleware(),
    requireAdminSession,
    requirePermission('ai:manage'),
    (req: Request, res: Response) => {
      const ctx = req.adminContext!;
      const provider = req.body?.provider;
      const id = sanitizePlainText(req.body?.id, 140);
      const name = sanitizePlainText(req.body?.name, 100) || id;
      const description = sanitizePlainText(req.body?.description, 240);
      const contextLength = Number(req.body?.contextLength);
      const supportsVision = Boolean(req.body?.supportsVision);
      const supportsWebSearch = Boolean(req.body?.supportsWebSearch && provider === 'gemini');

      if (!['gemini', 'groq', 'openrouter'].includes(provider) || !/^[a-zA-Z0-9._:/-]{2,140}$/.test(id)) {
        res.status(400).json({
          error: { code: 'INVALID_MODEL_ID', message: 'Valid provider and model identifier required.' },
        });
        return;
      }

      const store = getAdminStore();
      const cfg = store.aiRoutingConfig;
      const previousSnapshot = JSON.parse(JSON.stringify(cfg)) as Record<string, unknown>;
      cfg.customModels = Array.isArray(cfg.customModels) ? cfg.customModels : [];

      if (cfg.customModels.some((m) => m.provider === provider && m.id.toLowerCase() === id.toLowerCase())) {
        res.status(409).json({
          error: { code: 'MODEL_EXISTS', message: 'This model identifier is already registered.' },
        });
        return;
      }

      const entry = {
        id,
        apiModelId: id,
        provider: provider as AIProviderId,
        name,
        ...(description ? { description } : {}),
        ...(Number.isFinite(contextLength) && contextLength > 0 ? { contextLength: Math.round(contextLength) } : {}),
        supportsVision,
        supportsWebSearch,
        addedBy: ctx.email,
        addedAt: new Date().toISOString(),
      };
      cfg.customModels.push(entry);
      cfg.updatedBy = ctx.email;
      cfg.updatedAt = entry.addedAt;
      persistAdminStore();

      recordConfigSnapshot({
        scope: 'ai_routing',
        resourceId: 'global',
        summary: `Added custom model ${provider}:${id}`,
        previousValue: previousSnapshot,
        newValue: JSON.parse(JSON.stringify(cfg)) as Record<string, unknown>,
        changedBy: ctx.email,
        reason: sanitizePlainText(req.body?.reason, 300) || `Registered model ${id}`,
      });

      appendAdminAuditLog({
        adminId: ctx.adminId,
        adminEmail: ctx.email,
        role: ctx.role,
        action: 'ai_custom_model_added',
        resourceType: 'ai_model',
        resourceId: `${provider}:${id}`,
        result: 'success',
      });

      res.status(201).json({ success: true, model: entry });
    }
  );

  app.delete(
    '/api/admin/ai/models/custom/:id',
    adminRateLimiter.getMiddleware(),
    requireAdminSession,
    requirePermission('ai:manage'),
    (req: Request, res: Response) => {
      const ctx = req.adminContext!;
      const modelId = decodeURIComponent(String(req.params.id || '')).trim();
      const store = getAdminStore();
      const cfg = store.aiRoutingConfig;
      const previousSnapshot = JSON.parse(JSON.stringify(cfg)) as Record<string, unknown>;
      const idx = (cfg.customModels || []).findIndex(
        (m) => m.id.toLowerCase() === modelId.toLowerCase() || `${m.provider}:${m.id}`.toLowerCase() === modelId.toLowerCase()
      );
      if (idx === -1) {
        res.status(404).json({ error: { code: 'CUSTOM_MODEL_NOT_FOUND', message: 'Custom model not found.' } });
        return;
      }
      const [removed] = cfg.customModels.splice(idx, 1);
      cfg.fallbackModels = (cfg.fallbackModels || []).filter(
        (f) => !(f.provider === removed.provider && f.modelId.toLowerCase() === removed.id.toLowerCase())
      );
      cfg.updatedBy = ctx.email;
      cfg.updatedAt = new Date().toISOString();
      persistAdminStore();

      recordConfigSnapshot({
        scope: 'ai_routing',
        resourceId: 'global',
        summary: `Removed custom model ${removed.provider}:${removed.id}`,
        previousValue: previousSnapshot,
        newValue: JSON.parse(JSON.stringify(cfg)) as Record<string, unknown>,
        changedBy: ctx.email,
        reason: `Removed custom model ${removed.id}`,
      });

      appendAdminAuditLog({
        adminId: ctx.adminId,
        adminEmail: ctx.email,
        role: ctx.role,
        action: 'ai_custom_model_removed',
        resourceType: 'ai_model',
        resourceId: `${removed.provider}:${removed.id}`,
        result: 'success',
      });

      res.json({ success: true, removed });
    }
  );

  app.post(
    '/api/admin/ai/models/test',
    adminRateLimiter.getMiddleware(),
    requireAdminSession,
    requirePermission('ai:probe'),
    async (req: Request, res: Response) => {
      const ctx = req.adminContext!;
      const provider = req.body?.provider;
      const modelId = sanitizePlainText(req.body?.modelId, 160);
      if (!['gemini', 'groq', 'openrouter'].includes(provider) || !modelId) {
        res.status(400).json({ error: { code: 'INVALID_PROBE_PARAMS', message: 'Valid provider and modelId required.' } });
        return;
      }
      const result = await testSingleModelConnectivity({
        provider: provider as AIProviderId,
        modelId,
        geminiClient: deps.getAiClient(),
      });
      appendAdminAuditLog({
        adminId: ctx.adminId,
        adminEmail: ctx.email,
        role: ctx.role,
        action: 'ai_model_probe',
        resourceType: 'ai_model',
        resourceId: `${provider}:${modelId}`,
        result: result.ok ? 'success' : 'failed',
        metadata: { status: result.status, latencyMs: result.latencyMs },
      });
      res.json({ success: true, result });
    }
  );

  app.post(
    '/api/admin/ai/probe',
    adminRateLimiter.getMiddleware(),
    requireAdminSession,
    requirePermission('ai:probe'),
    async (req: Request, res: Response) => {
      const ctx = req.adminContext!;
      const probes = await runProviderDiagnosticsProbe();

      // Alert admin notifications if any configured provider fails
      for (const p of probes) {
        if (p.configured && !p.reachable) {
          pushAdminNotification({
            type: 'provider_outage',
            severity: p.failureOrigin === 'provider_auth' || p.failureOrigin === 'provider_billing' ? 'critical' : 'warning',
            title: `${p.provider.toUpperCase()} health probe failed`,
            message: p.detail,
            linkSection: 'ai-models',
          });
        }
      }

      appendAdminAuditLog({
        adminId: ctx.adminId,
        adminEmail: ctx.email,
        role: ctx.role,
        action: 'ai_provider_probe',
        resourceType: 'ai_providers',
        resourceId: 'all',
        result: 'success',
      });

      res.json({
        success: true,
        probedAt: new Date().toISOString(),
        probes,
      });
    }
  );

  // ==========================================================================
  // 9. SYSTEM HEALTH & API MONITORING
  // ==========================================================================

  app.get(
    '/api/admin/monitoring/health',
    requireAdminSession,
    requirePermission('monitoring:read'),
    async (_req: Request, res: Response) => {
      const health = await runLiveHealthChecks(deps.getAiClient());
      const obs = getObservabilityMetrics();
      const apiLogs = getRecentApiLogs({ limit: 80, includeAllTenants: true });
      const configSnapshot = getSystemConfigurationSnapshot();
      res.json({
        success: true,
        health,
        metrics: {
          totalRequests: obs.totalRequests,
          avgLatencyMs: obs.averageLatencyMs,
          p95LatencyMs: obs.p95LatencyMs,
          rateLimitHits: obs.rateLimitHits,
          ssrfBlocks: obs.ssrfBlocks,
          uptimeSeconds: obs.uptimeSeconds,
          startedAt: obs.startedAt,
          statusCodes: obs.statusCodes,
        },
        recentApiLogs: apiLogs,
        integrationsSummary: configSnapshot.integrations.map((i) => ({
          id: i.id,
          label: i.label,
          configured: i.configured,
          status: i.status,
          classification: i.classification,
        })),
      });
    }
  );

  // ==========================================================================
  // 10. MONETIZATION & SUBSCRIPTIONS
  // ==========================================================================

  app.get(
    '/api/admin/monetization',
    requireAdminSession,
    requirePermission('monetization:read'),
    (_req: Request, res: Response) => {
      const store = getAdminStore();
      const ledgers = readCreditLedgers();
      const ledgerEntries = Object.entries(ledgers);

      const planCounts: Record<string, number> = { starter: 0, pro: 0, studio: 0 };
      const paymentRecords: Array<{
        id: string;
        tenantKey: string;
        planId: string;
        description: string;
        delta: number;
        timestamp: string;
      }> = [];

      for (const [key, entry] of ledgerEntries) {
        const pid = entry?.planId && ['starter', 'pro', 'studio'].includes(entry.planId)
          ? entry.planId
          : 'starter';
        planCounts[pid] += 1;
        if (Array.isArray(entry?.recentEvents)) {
          for (const ev of entry.recentEvents) {
            if (ev?.id?.startsWith('bill-') || ev?.category === 'refill') {
              paymentRecords.push({
                id: String(ev.id || crypto.randomBytes(4).toString('hex')),
                tenantKey: key.startsWith('uid:') ? `User ${key.slice(4, 12)}…` : 'Client ledger',
                planId: pid,
                description: String(ev.description || 'Verified billing event'),
                delta: Number(ev.delta || 0),
                timestamp: ev.timestamp ? new Date(ev.timestamp).toISOString() : new Date().toISOString(),
              });
            }
          }
        }
      }

      const plans = (['starter', 'pro', 'studio'] as const).map((id) => {
        const base = DEFAULT_PLAN_CATALOG[id];
        const ov = store.planOverrides[id];
        return {
          planId: id,
          name: ov?.name || base.name,
          description: ov?.description || base.description,
          limit: ov?.limit ?? base.limit,
          monthlyPriceUsd: ov?.monthlyPriceUsd ?? base.monthlyPriceUsd,
          yearlyPriceUsd: ov?.yearlyPriceUsd ?? base.yearlyPriceUsd,
          available: ov?.available ?? base.available,
          promoLabel: ov?.promoLabel || '',
          activeLedgers: planCounts[id] || 0,
        };
      });

      const paymentWebhookConfigured = Boolean((process.env.PAYMENT_WEBHOOK_SECRET || '').trim());
      const verifiedPaymentCount = paymentRecords.filter((r) => r.id.startsWith('bill-')).length;

      res.json({
        success: true,
        paymentProvider: {
          configured: paymentWebhookConfigured,
          status: paymentWebhookConfigured ? 'webhook_configured' : 'not_configured',
          note: paymentWebhookConfigured
            ? 'HMAC-SHA256 verified billing webhook is active at /api/billing/webhook.'
            : 'No live payment processor webhook secret configured. Revenue figures remain unavailable until verified payment events are received.',
        },
        revenue: {
          verifiedTotalUsd: null,
          status: verifiedPaymentCount > 0 ? 'partial' : 'unavailable',
          verifiedEventsCount: verifiedPaymentCount,
          note: 'Historical USD revenue is not invented; only verified server-to-server billing events are counted.',
        },
        subscriptionsSummary: {
          totalLedgers: ledgerEntries.length,
          starter: planCounts.starter,
          pro: planCounts.pro,
          studio: planCounts.studio,
        },
        plans,
        paymentRecords: paymentRecords.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp)).slice(0, 50),
        engageConfig: getEngageConfig(),
      });
    }
  );

  app.patch(
    '/api/admin/monetization/plans/:id',
    adminRateLimiter.getMiddleware(),
    requireAdminSession,
    requirePermission('monetization:manage'),
    (req: Request, res: Response) => {
      const ctx = req.adminContext!;
      const id = String(req.params.id || '') as 'starter' | 'pro' | 'studio';
      if (!DEFAULT_PLAN_CATALOG[id]) {
        res.status(404).json({ error: { code: 'PLAN_NOT_FOUND', message: 'Unknown subscription plan.' } });
        return;
      }

      const store = getAdminStore();
      const base = DEFAULT_PLAN_CATALOG[id];
      const existing = store.planOverrides[id];
      const updated = {
        planId: id,
        name: sanitizePlainText(req.body?.name, 80) || existing?.name || base.name,
        description: sanitizePlainText(req.body?.description, 280) || existing?.description || base.description,
        monthlyPriceUsd:
          typeof req.body?.monthlyPriceUsd === 'number' && req.body.monthlyPriceUsd >= 0
            ? Math.round(req.body.monthlyPriceUsd * 100) / 100
            : existing?.monthlyPriceUsd ?? base.monthlyPriceUsd,
        yearlyPriceUsd:
          typeof req.body?.yearlyPriceUsd === 'number' && req.body.yearlyPriceUsd >= 0
            ? Math.round(req.body.yearlyPriceUsd * 100) / 100
            : existing?.yearlyPriceUsd ?? base.yearlyPriceUsd,
        limit:
          typeof req.body?.limit === 'number' && req.body.limit >= 10
            ? Math.round(req.body.limit)
            : existing?.limit ?? base.limit,
        available: typeof req.body?.available === 'boolean' ? req.body.available : existing?.available ?? base.available,
        promoLabel: sanitizePlainText(req.body?.promoLabel, 60) || '',
        updatedBy: ctx.email,
        updatedAt: new Date().toISOString(),
      };

      store.planOverrides[id] = updated;
      persistAdminStore();

      appendAdminAuditLog({
        adminId: ctx.adminId,
        adminEmail: ctx.email,
        role: ctx.role,
        action: 'plan_updated',
        resourceType: 'monetization_plan',
        resourceId: id,
        result: 'success',
        metadata: { monthlyPriceUsd: updated.monthlyPriceUsd, available: updated.available },
      });

      res.json({ success: true, plan: updated });
    }
  );

  // ==========================================================================
  // 11. SUPPORT & MODERATION (REUSES contacts + safetyReports + earlyAccess)
  // ==========================================================================

  app.get(
    '/api/admin/support',
    requireAdminSession,
    requirePermission('support:read'),
    (req: Request, res: Response) => {
      const store = getAdminStore();
      const submissions = readSubmissionsStore();
      const statusFilter = String(req.query.status || 'all').toLowerCase();
      const priorityFilter = String(req.query.priority || 'all').toLowerCase();
      const search = sanitizePlainText(req.query.search, 120).toLowerCase();

      const tickets = [
        ...submissions.contacts.map((c) => {
          const wf = store.supportWorkflows[c.id];
          return {
            id: c.id,
            sourceType: 'contact' as const,
            subject: c.topic || 'General inquiry',
            summary: c.message,
            requesterName: c.name,
            requesterEmail: c.email,
            status: (wf?.status || 'open') as TicketStatus,
            priority: (wf?.priority || 'medium') as TicketPriority,
            assignedTo: wf?.assignedTo || null,
            internalNotes: wf?.internalNotes || [],
            resolution: wf?.resolution || null,
            createdAt: c.createdAt,
            updatedAt: wf?.updatedAt || c.createdAt,
          };
        }),
        ...submissions.safetyReports.map((r) => {
          const wf = store.supportWorkflows[r.id];
          const mappedStatus: TicketStatus =
            wf?.status ||
            (r.status === 'resolved'
              ? 'resolved'
              : r.status === 'dismissed'
              ? 'closed'
              : r.status === 'under_review'
              ? 'in_progress'
              : 'open');
          return {
            id: r.id,
            sourceType: 'safety_report' as const,
            subject: `Safety Report: ${r.category}`,
            summary: `${r.reason}${r.details ? ` — ${r.details}` : ''}`,
            requesterName: 'Trust & Safety Report',
            requesterEmail: null,
            status: mappedStatus,
            priority: (wf?.priority || 'high') as TicketPriority,
            assignedTo: wf?.assignedTo || null,
            internalNotes: wf?.internalNotes || [],
            resolution: wf?.resolution || r.reviewerNotes || null,
            createdAt: r.createdAt,
            updatedAt: wf?.updatedAt || r.reviewedAt || r.createdAt,
          };
        }),
      ]
        .filter((t) => {
          if (statusFilter !== 'all' && t.status !== statusFilter) return false;
          if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
          if (search) {
            return (
              t.id.toLowerCase().includes(search) ||
              t.subject.toLowerCase().includes(search) ||
              t.summary.toLowerCase().includes(search) ||
              t.requesterName.toLowerCase().includes(search)
            );
          }
          return true;
        })
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

      res.json({
        success: true,
        count: tickets.length,
        tickets,
        earlyAccessCount: submissions.earlyAccess.length,
      });
    }
  );

  app.patch(
    '/api/admin/support/:id',
    adminRateLimiter.getMiddleware(),
    requireAdminSession,
    requirePermission('support:manage'),
    (req: Request, res: Response) => {
      const ctx = req.adminContext!;
      const id = sanitizePlainText(req.params.id, 128);
      const submissions = readSubmissionsStore();
      const contact = submissions.contacts.find((c) => c.id === id);
      const report = submissions.safetyReports.find((r) => r.id === id);
      if (!contact && !report) {
        res.status(404).json({ error: { code: 'TICKET_NOT_FOUND', message: 'Support ticket not found.' } });
        return;
      }

      const store = getAdminStore();
      const wf = store.supportWorkflows[id] || {
        ticketId: id,
        sourceType: contact ? ('contact' as const) : ('safety_report' as const),
        status: 'open' as TicketStatus,
        priority: contact ? ('medium' as TicketPriority) : ('high' as TicketPriority),
        internalNotes: [],
        updatedAt: new Date().toISOString(),
      };

      if (['open', 'in_progress', 'waiting', 'resolved', 'closed'].includes(req.body?.status)) {
        wf.status = req.body.status;
      }
      if (['low', 'medium', 'high', 'urgent'].includes(req.body?.priority)) {
        wf.priority = req.body.priority;
      }
      if (typeof req.body?.assignedTo === 'string') {
        wf.assignedTo = sanitizePlainText(req.body.assignedTo, 120) || undefined;
      }
      if (typeof req.body?.resolution === 'string') {
        wf.resolution = sanitizePlainText(req.body.resolution, 1000) || undefined;
      }
      const note = sanitizePlainText(req.body?.note, 1000);
      if (note) {
        wf.internalNotes.unshift({
          id: `tn_${crypto.randomBytes(3).toString('hex')}`,
          author: ctx.email,
          text: note,
          createdAt: new Date().toISOString(),
        });
      }
      wf.updatedAt = new Date().toISOString();
      store.supportWorkflows[id] = wf;
      persistAdminStore();

      // Sync safety report status back to submissions_store.json
      if (report && wf.status) {
        report.status =
          wf.status === 'resolved'
            ? 'resolved'
            : wf.status === 'closed'
            ? 'dismissed'
            : wf.status === 'in_progress'
            ? 'under_review'
            : 'open';
        report.reviewedAt = wf.updatedAt;
        report.reviewedBy = ctx.email;
        if (wf.resolution) report.reviewerNotes = wf.resolution;
        writeSubmissionsStore(submissions);
      }

      appendAdminAuditLog({
        adminId: ctx.adminId,
        adminEmail: ctx.email,
        role: ctx.role,
        action: 'support_ticket_updated',
        resourceType: wf.sourceType,
        resourceId: id,
        result: 'success',
        metadata: { status: wf.status, priority: wf.priority },
      });

      res.json({ success: true, ticket: wf });
    }
  );

  // ==========================================================================
  // 12. SECURITY, AUDIT LOGS & NOTIFICATIONS
  // ==========================================================================

  app.get(
    '/api/admin/security',
    requireAdminSession,
    requirePermission('security:read'),
    (_req: Request, res: Response) => {
      const store = getAdminStore();
      const obs = getObservabilityMetrics();
      const failedLogins = store.auditLogs.filter(
        (l) => l.action === 'admin_login_failed' || l.action === 'admin_access_denied'
      );
      const roleChanges = store.auditLogs.filter((l) => l.action.includes('role'));

      res.json({
        success: true,
        summary: {
          rateLimitHits: obs.rateLimitHits,
          ssrfBlocks: obs.ssrfBlocks,
          failedAdminLogins: failedLogins.length,
          totalAuditEvents: store.auditLogs.length,
          roleChangesCount: roleChanges.length,
          adminKeyConfigured: Boolean(getConfiguredAdminKey().key),
          allowlistCount: getAdminAllowlistEmails().length,
          sessionTimeoutMinutes: store.platformSettings.sessionTimeoutMinutes,
          maintenanceMode: store.platformSettings.maintenanceMode,
        },
        controls: [
          { name: 'Server-side RBAC Enforcement', status: 'active', detail: 'Every /api/admin/* route validates credentials and granular role permissions.' },
          { name: 'Admin Brute-Force Lockout', status: 'active', detail: '5 failed attempts trigger a 15-minute lockout via Upstash Redis / memory.' },
          { name: 'Constant-Time Key Verification', status: 'active', detail: 'ADMIN_API_KEY checks use crypto.timingSafeEqual.' },
          { name: 'Immutable Audit Trail', status: 'active', detail: 'Audit logs are append-only with no edit/delete endpoints.' },
          { name: 'No Public Admin Registration', status: 'active', detail: 'Admins must be explicitly provisioned via allowlist or Super Admin.' },
          { name: 'CORS & CSRF Protections', status: 'active', detail: 'Strict origin allowlist and sec-fetch-site validation active.' },
        ],
        recentSecurityEvents: failedLogins.slice(0, 20),
      });
    }
  );

  app.get(
    '/api/admin/audit-logs',
    requireAdminSession,
    requirePermission('audit:read'),
    (req: Request, res: Response) => {
      const store = getAdminStore();
      const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
      const perPage = Math.min(100, Math.max(1, parseInt(String(req.query.perPage || '30'), 10) || 30));
      const search = sanitizePlainText(req.query.search, 120).toLowerCase();
      const resultFilter = String(req.query.result || 'all').toLowerCase();

      const filtered = store.auditLogs.filter((l) => {
        if (resultFilter !== 'all' && l.result !== resultFilter) return false;
        if (search) {
          return (
            l.action.toLowerCase().includes(search) ||
            l.adminEmail.toLowerCase().includes(search) ||
            l.resourceType.toLowerCase().includes(search) ||
            l.resourceId.toLowerCase().includes(search)
          );
        }
        return true;
      });

      const start = (page - 1) * perPage;
      res.json({
        success: true,
        logs: filtered.slice(start, start + perPage),
        pagination: {
          page,
          perPage,
          total: filtered.length,
          totalPages: Math.max(1, Math.ceil(filtered.length / perPage)),
        },
      });
    }
  );

  app.get(
    '/api/admin/notifications',
    requireAdminSession,
    requirePermission('notifications:read'),
    (_req: Request, res: Response) => {
      const store = getAdminStore();
      res.json({
        success: true,
        unreadCount: store.notifications.filter((n) => !n.read).length,
        notifications: store.notifications,
      });
    }
  );

  app.post(
    '/api/admin/notifications/:id/read',
    requireAdminSession,
    requirePermission('notifications:manage'),
    (req: Request, res: Response) => {
      const store = getAdminStore();
      const target = store.notifications.find((n) => n.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Notification not found.' } });
        return;
      }
      target.read = true;
      persistAdminStore();
      res.json({ success: true, notification: target });
    }
  );

  app.post(
    '/api/admin/notifications/read-all',
    requireAdminSession,
    requirePermission('notifications:manage'),
    (_req: Request, res: Response) => {
      const store = getAdminStore();
      for (const n of store.notifications) n.read = true;
      persistAdminStore();
      res.json({ success: true });
    }
  );

  // ==========================================================================
  // 13. PLATFORM SETTINGS & ROLES & PERMISSIONS
  // ==========================================================================

  app.get(
    '/api/admin/settings',
    requireAdminSession,
    requirePermission('settings:read'),
    (_req: Request, res: Response) => {
      const store = getAdminStore();
      const emailCfg = getEmailConfig();
      const sb = getSupabaseAdminStatus();
      res.json({
        success: true,
        settings: store.platformSettings,
        history: store.settingsHistory,
        envStatus: {
          emailConfigured: emailCfg.configured,
          emailProvider: emailCfg.provider,
          geminiConfigured: Boolean(getGeminiApiKey()),
          groqConfigured: Boolean(getGroqApiKey()),
          openRouterConfigured: Boolean(getOpenRouterApiKey()),
          supabaseConfigured: sb.urlConfigured && sb.publicKeyConfigured,
          supabaseServiceRoleConfigured: sb.serviceRoleConfigured,
          redisConfigured: isUpstashRedisConfigured(),
          adminKeyConfigured: Boolean(getConfiguredAdminKey().key),
        },
      });
    }
  );

  app.patch(
    '/api/admin/settings',
    adminRateLimiter.getMiddleware(),
    requireAdminSession,
    requirePermission('settings:manage'),
    (req: Request, res: Response) => {
      const ctx = req.adminContext!;
      const store = getAdminStore();
      const current = store.platformSettings;
      const body = req.body || {};

      // Enabling maintenance mode strictly requires explicit confirmation + reason
      if (body.maintenanceMode === true && !current.maintenanceMode) {
        const reason = requireConfirmationReason(req, res, 'enabling maintenance mode');
        if (!reason) return;
      }

      const previousSettingsSnapshot = JSON.parse(JSON.stringify(current)) as Record<string, unknown>;
      const changedKeys: string[] = [];
      const setField = <K extends keyof typeof current>(key: K, value: (typeof current)[K]) => {
        if (JSON.stringify(current[key]) !== JSON.stringify(value)) {
          current[key] = value;
          changedKeys.push(String(key));
        }
      };

      if (typeof body.platformName === 'string' && body.platformName.trim().length >= 2) {
        setField('platformName', sanitizePlainText(body.platformName, 100));
      }
      if (typeof body.tagline === 'string') {
        setField('tagline', sanitizePlainText(body.tagline, 180));
      }
      if (typeof body.supportEmail === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.supportEmail.trim())) {
        setField('supportEmail', body.supportEmail.trim().toLowerCase());
      }
      if (typeof body.maintenanceMode === 'boolean') {
        setField('maintenanceMode', body.maintenanceMode);
      }
      if (typeof body.maintenanceMessage === 'string') {
        setField('maintenanceMessage', sanitizePlainText(body.maintenanceMessage, 400));
      }
      if (typeof body.sessionTimeoutMinutes === 'number' && Number.isFinite(body.sessionTimeoutMinutes)) {
        setField('sessionTimeoutMinutes', Math.max(15, Math.min(480, Math.round(body.sessionTimeoutMinutes))));
      }
      if (typeof body.allowProjectSubmissions === 'boolean') {
        setField('allowProjectSubmissions', body.allowProjectSubmissions);
      }
      if (typeof body.allowNewsletterSignups === 'boolean') {
        setField('allowNewsletterSignups', body.allowNewsletterSignups);
      }
      if (typeof body.requireEmailVerification === 'boolean') {
        setField('requireEmailVerification', body.requireEmailVerification);
      }
      if (typeof body.publicAnnouncementsBanner === 'boolean') {
        setField('publicAnnouncementsBanner', body.publicAnnouncementsBanner);
      }

      const now = new Date().toISOString();
      current.updatedBy = ctx.email;
      current.updatedAt = now;

      if (changedKeys.length > 0) {
        store.settingsHistory.unshift({
          id: `cfg_${crypto.randomBytes(3).toString('hex')}`,
          changedBy: ctx.email,
          changedAt: now,
          reason: sanitizePlainText(body.reason, 300) || 'Updated platform settings',
          changedKeys,
        });
        if (store.settingsHistory.length > 100) store.settingsHistory = store.settingsHistory.slice(0, 100);
        recordConfigSnapshot({
          scope: 'platform_settings',
          resourceId: 'global',
          summary: `Updated settings: ${changedKeys.join(', ')}`,
          previousValue: previousSettingsSnapshot,
          newValue: JSON.parse(JSON.stringify(current)) as Record<string, unknown>,
          changedBy: ctx.email,
          reason: sanitizePlainText(body.reason, 300) || 'Updated platform settings',
        });
      }

      persistAdminStore();

      appendAdminAuditLog({
        adminId: ctx.adminId,
        adminEmail: ctx.email,
        role: ctx.role,
        action: 'platform_settings_updated',
        resourceType: 'settings',
        resourceId: 'global',
        result: 'success',
        reason: sanitizePlainText(body.reason, 300) || undefined,
        metadata: { changedCount: changedKeys.length, maintenanceMode: current.maintenanceMode },
      });

      res.json({ success: true, settings: current, history: store.settingsHistory });
    }
  );

  app.get(
    '/api/admin/roles',
    requireAdminSession,
    requirePermission('roles:read'),
    (_req: Request, res: Response) => {
      const store = getAdminStore();
      const allowlist = getAdminAllowlistEmails().map((email) => ({
        id: `env_${crypto.createHash('sha256').update(email).digest('hex').slice(0, 10)}`,
        email,
        displayName: email.split('@')[0],
        role: 'super_admin' as AdminRole,
        status: 'active' as const,
        source: 'env_allowlist' as const,
        createdAt: 'Environment variable',
        createdBy: 'ADMIN_ALLOWLIST_EMAILS',
      }));

      const roleDefinitions = (Object.keys(ROLE_PERMISSIONS_MATRIX) as AdminRole[]).map((role) => ({
        role,
        label: ROLE_LABELS[role],
        description: ROLE_DESCRIPTIONS[role],
        permissions: ROLE_PERMISSIONS_MATRIX[role],
      }));

      res.json({
        success: true,
        admins: [...allowlist, ...store.adminProfiles],
        roleDefinitions,
      });
    }
  );

  app.post(
    '/api/admin/roles/assign',
    adminRateLimiter.getMiddleware(),
    requireAdminSession,
    requirePermission('roles:manage'),
    (req: Request, res: Response) => {
      const ctx = req.adminContext!;
      const email = sanitizePlainText(req.body?.email, 160).toLowerCase();
      const displayName = sanitizePlainText(req.body?.displayName, 80) || email.split('@')[0];
      const role = req.body?.role;

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: { code: 'INVALID_EMAIL', message: 'Valid email address required.' } });
        return;
      }
      if (!isValidAdminRole(role)) {
        res.status(400).json({ error: { code: 'INVALID_ROLE', message: 'Invalid administrator role.' } });
        return;
      }
      if (email === ctx.email.toLowerCase() && role !== 'super_admin') {
        res.status(400).json({
          error: { code: 'SELF_DEMOTION_BLOCKED', message: 'You cannot demote your own Super Admin account.' },
        });
        return;
      }

      const reason = requireConfirmationReason(req, res, 'assigning an administrator role');
      if (!reason) return;

      const store = getAdminStore();
      const existing = store.adminProfiles.find((p) => p.email.toLowerCase() === email);
      const now = new Date().toISOString();

      if (existing) {
        existing.role = role;
        existing.displayName = displayName;
        existing.status = 'active';
      } else {
        store.adminProfiles.push({
          id: `adm_${crypto.randomBytes(4).toString('hex')}`,
          email,
          displayName,
          role,
          status: 'active',
          source: 'provisioned',
          createdAt: now,
          createdBy: ctx.email,
        });
      }
      persistAdminStore();

      appendAdminAuditLog({
        adminId: ctx.adminId,
        adminEmail: ctx.email,
        role: ctx.role,
        action: 'admin_role_assigned',
        resourceType: 'admin_profile',
        resourceId: email,
        result: 'success',
        reason,
        metadata: { assignedRole: role },
      });

      res.status(201).json({ success: true, email, role });
    }
  );

  app.delete(
    '/api/admin/roles/:id',
    adminRateLimiter.getMiddleware(),
    requireAdminSession,
    requirePermission('roles:manage'),
    (req: Request, res: Response) => {
      const ctx = req.adminContext!;
      const id = sanitizePlainText(req.params.id, 128);
      const store = getAdminStore();
      const idx = store.adminProfiles.findIndex((p) => p.id === id);
      if (idx === -1) {
        res.status(404).json({
          error: {
            code: 'ROLE_NOT_FOUND',
            message: 'Provisioned admin record not found (env allowlist entries must be edited in environment variables).',
          },
        });
        return;
      }
      const removed = store.adminProfiles[idx];
      if (removed.email.toLowerCase() === ctx.email.toLowerCase()) {
        res.status(400).json({
          error: { code: 'SELF_REVOKE_BLOCKED', message: 'You cannot revoke your own administrator access.' },
        });
        return;
      }
      store.adminProfiles.splice(idx, 1);
      persistAdminStore();

      appendAdminAuditLog({
        adminId: ctx.adminId,
        adminEmail: ctx.email,
        role: ctx.role,
        action: 'admin_role_revoked',
        resourceType: 'admin_profile',
        resourceId: removed.email,
        result: 'success',
        metadata: { previousRole: removed.role },
      });

      res.json({ success: true, revokedEmail: removed.email });
    }
  );

  // ==========================================================================
  // 13. PLATFORM COMPONENTS REGISTRY & UNIFIED CONFIG HISTORY / ROLLBACK
  // ==========================================================================

  app.get(
    '/api/admin/components',
    requireAdminSession,
    requirePermission('monitoring:read'),
    async (_req: Request, res: Response) => {
      const registry = await buildPlatformComponentsRegistry({
        geminiClient: deps.getAiClient(),
      });
      res.json({ success: true, ...registry });
    }
  );

  app.get(
    '/api/admin/components/:id',
    requireAdminSession,
    requirePermission('monitoring:read'),
    async (req: Request, res: Response) => {
      const id = sanitizePlainText(req.params.id, 64);
      const registry = await buildPlatformComponentsRegistry({
        geminiClient: deps.getAiClient(),
      });
      const component = registry.components.find((c) => c.id === id);
      if (!component) {
        res.status(404).json({
          error: { code: 'COMPONENT_NOT_FOUND', message: `Platform component "${id}" not found.` },
        });
        return;
      }
      const dependencyDetails = component.dependencies
        .map((depId) => registry.components.find((c) => c.id === depId))
        .filter(Boolean)
        .map((c) => ({
          id: c!.id,
          name: c!.name,
          integrationStatus: c!.integrationStatus,
          operationalHealth: c!.operationalHealth,
        }));
      const dependentDetails = component.dependents
        .map((depId) => registry.components.find((c) => c.id === depId))
        .filter(Boolean)
        .map((c) => ({
          id: c!.id,
          name: c!.name,
          integrationStatus: c!.integrationStatus,
          operationalHealth: c!.operationalHealth,
        }));
      res.json({
        success: true,
        evaluatedAt: registry.evaluatedAt,
        component,
        dependencyDetails,
        dependentDetails,
      });
    }
  );

  app.get(
    '/api/admin/config/history',
    requireAdminSession,
    requirePermission('settings:read'),
    (req: Request, res: Response) => {
      const store = getAdminStore();
      const scope = sanitizePlainText(req.query.scope, 40);
      const list = (store.configSnapshots || []).filter((s) => !scope || scope === 'all' || s.scope === scope);
      res.json({
        success: true,
        total: list.length,
        snapshots: list.slice(0, 120),
      });
    }
  );

  app.post(
    '/api/admin/config/rollback/:snapshotId',
    adminRateLimiter.getMiddleware(),
    requireAdminSession,
    requirePermission('settings:manage'),
    (req: Request, res: Response) => {
      const ctx = req.adminContext!;
      const snapshotId = sanitizePlainText(req.params.snapshotId, 120);
      const reason = requireConfirmationReason(req, res, 'rolling back a configuration snapshot');
      if (!reason) return;

      const outcome = rollbackConfigSnapshot(snapshotId, ctx.email, reason);
      if (outcome.ok === false) {
        appendAdminAuditLog({
          adminId: ctx.adminId,
          adminEmail: ctx.email,
          role: ctx.role,
          action: 'config_rollback_failed',
          resourceType: 'config_snapshot',
          resourceId: snapshotId,
          result: 'failed',
          reason: outcome.error,
        });
        res.status(outcome.status).json({
          error: { code: 'ROLLBACK_FAILED', message: outcome.error },
        });
        return;
      }

      appendAdminAuditLog({
        adminId: ctx.adminId,
        adminEmail: ctx.email,
        role: ctx.role,
        action: 'config_rollback_applied',
        resourceType: 'config_snapshot',
        resourceId: snapshotId,
        result: 'success',
        reason,
        metadata: {
          scope: outcome.snapshot.scope,
          rolledBackVersion: outcome.snapshot.version,
          newVersion: outcome.restoredSnapshot.version,
        },
      });

      res.json({
        success: true,
        rolledBackSnapshot: outcome.snapshot,
        restoredSnapshot: outcome.restoredSnapshot,
      });
    }
  );
}

