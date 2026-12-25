import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  isUpstashRedisConfigured,
  upstashGetJson,
  upstashSetJson,
} from '../redisStore';
import type {
  AIProviderKey,
  AIRoutingConfigRecord,
  AdminAuditLogEntry,
  AdminNotificationRecord,
  AdminProfileRecord,
  AdminRole,
  AdminUserOverlay,
  ConfigSnapshotRecord,
  ConfigSnapshotScope,
  DailyTrafficBucket,
  MonetizationPlanOverride,
  PlatformAnnouncementRecord,
  PlatformFeatureFlagRecord,
  PlatformSettingsRecord,
  ProjectModerationMeta,
  ReportedTrafficMilestone,
  SettingsHistoryEntry,
  SupportTicketWorkflow,
} from './adminTypes';

const ADMIN_STORE_PATH = path.resolve(process.cwd(), 'data', 'admin_control_store.json');
const REDIS_STORE_KEY = 'vizra:admin:control_store:v1';

const MAX_AUDIT_LOGS = 2000;
const MAX_NOTIFICATIONS = 200;
const MAX_DAILY_BUCKETS = 120;

export interface AdminControlStoreData {
  version: number;
  adminProfiles: AdminProfileRecord[];
  auditLogs: AdminAuditLogEntry[];
  announcements: PlatformAnnouncementRecord[];
  featureFlags: PlatformFeatureFlagRecord[];
  notifications: AdminNotificationRecord[];
  platformSettings: PlatformSettingsRecord;
  settingsHistory: SettingsHistoryEntry[];
  configSnapshots: ConfigSnapshotRecord[];
  aiRoutingConfig: AIRoutingConfigRecord;
  supportWorkflows: Record<string, SupportTicketWorkflow>;
  projectModeration: Record<string, ProjectModerationMeta>;
  userOverlays: Record<string, AdminUserOverlay>;
  planOverrides: Record<string, MonetizationPlanOverride>;
  dailyBuckets: Record<string, DailyTrafficBucket>;
  reportedTrafficMilestones: ReportedTrafficMilestone[];
}

const DEFAULT_FEATURE_FLAGS: PlatformFeatureFlagRecord[] = [
  {
    id: 'flag-omnia-studio',
    key: 'omnia_studio',
    name: 'Omnia Studio',
    description: 'Flagship multi-stage creative workspace and project pipeline.',
    category: 'studio',
    enabled: true,
    status: 'live',
    routePath: '/studio',
    updatedBy: 'system',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'flag-ai-chat',
    key: 'ai_chat',
    name: 'AI Chat (Omnia 1.0)',
    description: 'Multi-provider conversational reasoning across Gemini, Groq, and OpenRouter.',
    category: 'ai',
    enabled: true,
    status: 'live',
    routePath: '/ai',
    updatedBy: 'system',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'flag-search-grounding',
    key: 'search_grounding',
    name: 'Google Search Grounding',
    description: 'Live web-grounded citations for research and factual synthesis.',
    category: 'ai',
    enabled: true,
    status: 'live',
    routePath: '/ai',
    updatedBy: 'system',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'flag-music-generator',
    key: 'music_generator',
    name: 'Music Generator',
    description: 'AI soundtrack and procedural audio synthesis via /api/music/generate.',
    category: 'studio',
    enabled: true,
    status: 'live',
    routePath: '/tools',
    updatedBy: 'system',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'flag-science-query',
    key: 'science_query',
    name: 'Science Workbench',
    description: 'Bio/chemistry lookup and grounded scientific synthesis.',
    category: 'ai',
    enabled: true,
    status: 'live',
    routePath: '/tools',
    updatedBy: 'system',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'flag-prompt-library',
    key: 'prompt_optimizer',
    name: 'Free AI Prompt Optimizer',
    description: 'Public prompt refinement and optimization utility.',
    category: 'content',
    enabled: true,
    status: 'live',
    routePath: '/free-ai-prompt-optimizer',
    updatedBy: 'system',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'flag-blog-localization',
    key: 'blog_localization',
    name: 'Multilingual Blog Engine',
    description: '105-language translation pipeline and editorial governance.',
    category: 'content',
    enabled: true,
    status: 'live',
    routePath: '/blog',
    updatedBy: 'system',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'flag-project-submissions',
    key: 'project_submissions',
    name: 'Project Submissions',
    description: 'Authenticated creator submissions for editorial review.',
    category: 'platform',
    enabled: true,
    status: 'live',
    routePath: '/workspace',
    updatedBy: 'system',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'flag-image-generator',
    key: 'image_generator',
    name: 'Image Generator',
    description: 'Dedicated visual image generation endpoint (configured separately from chat).',
    category: 'studio',
    enabled: false,
    status: 'planned',
    routePath: '/tools',
    updatedBy: 'system',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'flag-video-workflows',
    key: 'video_workflows',
    name: 'Video Workflows',
    description: 'End-to-end video rendering workflow (storyboard/script stages live; cloud render pending).',
    category: 'studio',
    enabled: false,
    status: 'planned',
    routePath: '/studio',
    updatedBy: 'system',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

function createDefaultStore(): AdminControlStoreData {
  const now = new Date().toISOString();
  return {
    version: 1,
    adminProfiles: [],
    auditLogs: [],
    announcements: [],
    featureFlags: DEFAULT_FEATURE_FLAGS.map((f) => ({ ...f })),
    notifications: [],
    platformSettings: {
      platformName: 'VIZRA AI Creative Studio',
      tagline: 'Turn infinite ideas into finished reality.',
      supportEmail: 'support@vizra.ai',
      defaultLocale: 'en',
      maintenanceMode: false,
      maintenanceMessage: 'VIZRA is undergoing scheduled maintenance. Please check back shortly.',
      sessionTimeoutMinutes: 60,
      allowProjectSubmissions: true,
      allowNewsletterSignups: true,
      requireEmailVerification: true,
      publicAnnouncementsBanner: true,
      allowedAdminRoles: ['super_admin', 'admin', 'moderator', 'analyst', 'support'],
      updatedBy: 'system',
      updatedAt: now,
    },
    settingsHistory: [],
    configSnapshots: [],
    aiRoutingConfig: {
      defaultModelId: 'omnia-1.0',
      defaultProvider: 'gemini',
      enabledProviders: {
        gemini: true,
        groq: true,
        openrouter: true,
      },
      disabledModels: [],
      customModels: [],
      fallbackModels: [],
      searchGroundingEnabled: true,
      failoverEnabled: true,
      failoverOrder: ['gemini', 'groq', 'openrouter'],
      maxFailoverAttempts: 3,
      retryLimit: 2,
      requestTimeoutMs: 48_000,
      perAttemptTimeoutMs: 14_000,
      updatedBy: 'system',
      updatedAt: now,
    },
    supportWorkflows: {},
    projectModeration: {},
    userOverlays: {},
    planOverrides: {},
    dailyBuckets: {},
    reportedTrafficMilestones: [
      {
        id: 'tm-2026-11-24',
        date: '2026-11-24',
        label: 'Nov 24',
        visitorsMillions: 30,
        visitorsDisplay: '30M+',
        pageViewsMillions: 35,
        pageViewsDisplay: '35M+',
        source: 'VIZRA Internal Traffic Analytics (knowledgeStore milestone)',
        verificationStatus: 'reported_internal',
        notes: 'Early post-launch milestone (12–13 days after launch); awaits independent third-party audit.',
        recordedBy: 'system',
        recordedAt: '2026-11-24T00:00:00.000Z',
      },
      {
        id: 'tm-2026-12-24',
        date: '2026-12-24',
        label: 'Dec 24',
        visitorsMillions: 43.5,
        visitorsDisplay: '43.5M+',
        pageViewsMillions: 45,
        pageViewsDisplay: '45M+',
        source: 'VIZRA Internal Traffic Analytics (Admin-reported milestone)',
        verificationStatus: 'reported_internal',
        notes: 'Latest reported milestone; kept distinct from live Express API request logs and external GA4/Vercel APIs.',
        recordedBy: 'admin',
        recordedAt: now,
      },
    ],
  };
}

let inMemoryStore: AdminControlStoreData | null = null;
let lastDiskPersistAt = 0;

function mergeLoadedStore(parsed: Partial<AdminControlStoreData>): AdminControlStoreData {
  const base = createDefaultStore();
  return {
    version: 1,
    adminProfiles: Array.isArray(parsed.adminProfiles) ? parsed.adminProfiles : [],
    auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs.slice(0, MAX_AUDIT_LOGS) : [],
    announcements: Array.isArray(parsed.announcements) ? parsed.announcements : [],
    featureFlags:
      Array.isArray(parsed.featureFlags) && parsed.featureFlags.length > 0
        ? parsed.featureFlags
        : base.featureFlags,
    notifications: Array.isArray(parsed.notifications)
      ? parsed.notifications.slice(0, MAX_NOTIFICATIONS)
      : [],
    platformSettings: {
      ...base.platformSettings,
      ...(parsed.platformSettings || {}),
    },
    settingsHistory: Array.isArray(parsed.settingsHistory) ? parsed.settingsHistory.slice(0, 100) : [],
    configSnapshots: Array.isArray(parsed.configSnapshots) ? parsed.configSnapshots.slice(0, 150) : [],
    aiRoutingConfig: {
      ...base.aiRoutingConfig,
      ...(parsed.aiRoutingConfig || {}),
      enabledProviders: {
        ...base.aiRoutingConfig.enabledProviders,
        ...(parsed.aiRoutingConfig?.enabledProviders || {}),
      },
      disabledModels: Array.isArray(parsed.aiRoutingConfig?.disabledModels)
        ? parsed.aiRoutingConfig!.disabledModels.filter((x): x is string => typeof x === 'string')
        : [],
      customModels: Array.isArray(parsed.aiRoutingConfig?.customModels)
        ? parsed.aiRoutingConfig!.customModels
        : [],
      fallbackModels: Array.isArray(parsed.aiRoutingConfig?.fallbackModels)
        ? parsed.aiRoutingConfig!.fallbackModels
        : [],
      retryLimit:
        typeof parsed.aiRoutingConfig?.retryLimit === 'number' && Number.isFinite(parsed.aiRoutingConfig.retryLimit)
          ? Math.max(0, Math.min(3, Math.round(parsed.aiRoutingConfig.retryLimit)))
          : base.aiRoutingConfig.retryLimit,
      requestTimeoutMs:
        typeof parsed.aiRoutingConfig?.requestTimeoutMs === 'number' &&
        Number.isFinite(parsed.aiRoutingConfig.requestTimeoutMs)
          ? Math.max(10_000, Math.min(60_000, Math.round(parsed.aiRoutingConfig.requestTimeoutMs)))
          : base.aiRoutingConfig.requestTimeoutMs,
      perAttemptTimeoutMs:
        typeof parsed.aiRoutingConfig?.perAttemptTimeoutMs === 'number' &&
        Number.isFinite(parsed.aiRoutingConfig.perAttemptTimeoutMs)
          ? Math.max(4_000, Math.min(30_000, Math.round(parsed.aiRoutingConfig.perAttemptTimeoutMs)))
          : base.aiRoutingConfig.perAttemptTimeoutMs,
    },
    supportWorkflows:
      parsed.supportWorkflows && typeof parsed.supportWorkflows === 'object'
        ? parsed.supportWorkflows
        : {},
    projectModeration:
      parsed.projectModeration && typeof parsed.projectModeration === 'object'
        ? parsed.projectModeration
        : {},
    userOverlays:
      parsed.userOverlays && typeof parsed.userOverlays === 'object'
        ? parsed.userOverlays
        : {},
    planOverrides:
      parsed.planOverrides && typeof parsed.planOverrides === 'object'
        ? parsed.planOverrides
        : {},
    dailyBuckets:
      parsed.dailyBuckets && typeof parsed.dailyBuckets === 'object'
        ? parsed.dailyBuckets
        : {},
    reportedTrafficMilestones:
      Array.isArray(parsed.reportedTrafficMilestones) && parsed.reportedTrafficMilestones.length > 0
        ? parsed.reportedTrafficMilestones
        : base.reportedTrafficMilestones,
  };
}

export function getAdminStore(): AdminControlStoreData {
  if (inMemoryStore) return inMemoryStore;
  try {
    if (fs.existsSync(ADMIN_STORE_PATH)) {
      const raw = fs.readFileSync(ADMIN_STORE_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<AdminControlStoreData>;
      inMemoryStore = mergeLoadedStore(parsed);
      return inMemoryStore;
    }
  } catch (err) {
    console.warn('[AdminStore] Failed to load admin_control_store.json:', err);
  }
  inMemoryStore = createDefaultStore();
  return inMemoryStore;
}

export function persistAdminStore(options?: { skipRedis?: boolean }): void {
  const data = getAdminStore();
  lastDiskPersistAt = Date.now();
  try {
    const dir = path.dirname(ADMIN_STORE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tmpPath = `${ADMIN_STORE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
    fs.renameSync(tmpPath, ADMIN_STORE_PATH);
  } catch (err) {
    console.warn('[AdminStore] Disk persistence warning:', err);
  }
  if (!options?.skipRedis && isUpstashRedisConfigured()) {
    void upstashSetJson(REDIS_STORE_KEY, data);
  }
}

export async function hydrateAdminStoreFromRedis(): Promise<void> {
  if (!isUpstashRedisConfigured()) return;
  try {
    const remote = await upstashGetJson<Partial<AdminControlStoreData>>(REDIS_STORE_KEY);
    if (remote && typeof remote === 'object') {
      inMemoryStore = mergeLoadedStore(remote);
      persistAdminStore({ skipRedis: true });
    }
  } catch (err) {
    console.warn('[AdminStore] Redis hydration skipped:', err);
  }
}

function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Records a real server-side request into the daily traffic bucket.
 * Never fabricates historical buckets; only counts actual requests observed by the Express server.
 */
export function recordDailyTrafficEvent(params: {
  path: string;
  status: number;
}): void {
  const store = getAdminStore();
  const key = getTodayKey();
  let bucket = store.dailyBuckets[key];
  if (!bucket) {
    bucket = {
      date: key,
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
    };
    store.dailyBuckets[key] = bucket;

    // Prune oldest buckets beyond MAX_DAILY_BUCKETS
    const keys = Object.keys(store.dailyBuckets).sort();
    while (keys.length > MAX_DAILY_BUCKETS) {
      const oldest = keys.shift();
      if (oldest) delete store.dailyBuckets[oldest];
    }
  }

  const p = params.path;
  if (p.startsWith('/api/admin')) {
    return; // Separate admin operational polling from user/platform traffic
  }

  bucket.apiRequests += 1;
  if (params.status >= 400) bucket.errors += 1;
  if (p.startsWith('/api/chat')) {
    bucket.chatRequests += 1;
    bucket.aiRequests += 1;
  } else if (p.startsWith('/api/music')) {
    bucket.musicRequests += 1;
    bucket.aiRequests += 1;
  } else if (p.startsWith('/api/science')) {
    bucket.scienceRequests += 1;
    bucket.aiRequests += 1;
  } else if (p.startsWith('/api/research')) {
    bucket.researchRequests += 1;
    bucket.aiRequests += 1;
  } else if (p === '/api/projects/submit' && params.status < 300) {
    bucket.projectSubmissions += 1;
  } else if (p === '/api/contact' && params.status < 300) {
    bucket.contactTickets += 1;
  } else if (p === '/api/safety/report' && params.status < 300) {
    bucket.safetyReports += 1;
  }

  // Throttle disk writes to at most once every 30s on hot API traffic paths
  if (Date.now() - lastDiskPersistAt > 30_000) {
    persistAdminStore();
  }
}

export function appendAdminAuditLog(entry: {
  adminId: string;
  adminEmail: string;
  role: AdminRole;
  action: string;
  resourceType: string;
  resourceId: string;
  result: 'success' | 'denied' | 'failed';
  reason?: string;
  metadata?: Record<string, string | number | boolean | null>;
}): AdminAuditLogEntry {
  const store = getAdminStore();
  const record: AdminAuditLogEntry = {
    eventId: `aud_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`,
    adminId: String(entry.adminId || 'unknown').slice(0, 128),
    adminEmail: String(entry.adminEmail || 'unknown').slice(0, 160),
    role: entry.role,
    action: String(entry.action).slice(0, 80),
    resourceType: String(entry.resourceType).slice(0, 60),
    resourceId: String(entry.resourceId || 'global').slice(0, 128),
    result: entry.result,
    ...(entry.reason ? { reason: String(entry.reason).slice(0, 500) } : {}),
    ...(entry.metadata ? { metadata: entry.metadata } : {}),
    timestamp: new Date().toISOString(),
  };

  store.auditLogs.unshift(record);
  if (store.auditLogs.length > MAX_AUDIT_LOGS) {
    store.auditLogs = store.auditLogs.slice(0, MAX_AUDIT_LOGS);
  }
  persistAdminStore();
  return record;
}

export function pushAdminNotification(input: {
  type: AdminNotificationRecord['type'];
  severity: AdminNotificationRecord['severity'];
  title: string;
  message: string;
  linkSection?: string;
  resourceId?: string;
}): AdminNotificationRecord {
  const store = getAdminStore();
  const notif: AdminNotificationRecord = {
    id: `ntf_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
    type: input.type,
    severity: input.severity,
    title: String(input.title).slice(0, 120),
    message: String(input.message).slice(0, 400),
    ...(input.linkSection ? { linkSection: input.linkSection } : {}),
    ...(input.resourceId ? { resourceId: input.resourceId } : {}),
    read: false,
    createdAt: new Date().toISOString(),
  };
  store.notifications.unshift(notif);
  if (store.notifications.length > MAX_NOTIFICATIONS) {
    store.notifications = store.notifications.slice(0, MAX_NOTIFICATIONS);
  }
  persistAdminStore();
  return notif;
}

export function getProvisionedAdminByEmail(email: string): AdminProfileRecord | null {
  const clean = email.trim().toLowerCase();
  if (!clean) return null;
  const store = getAdminStore();
  return (
    store.adminProfiles.find(
      (p) => p.email.toLowerCase() === clean && p.status === 'active'
    ) || null
  );
}

export function isValidAdminRole(role: unknown): role is AdminRole {
  return (
    role === 'super_admin' ||
    role === 'admin' ||
    role === 'moderator' ||
    role === 'analyst' ||
    role === 'support'
  );
}

export function sanitizePlainText(val: unknown, maxLen = 500): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

export function sanitizeSafeHttpUrl(val: unknown): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/')) {
    return trimmed.slice(0, 300);
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, 500);
    }
  } catch {
    return undefined;
  }
  return undefined;
}

const MAX_CONFIG_SNAPSHOTS = 150;

export function canonicalModelKey(provider: AIProviderKey, modelId: string): string {
  return `${provider}:${String(modelId || '').trim().toLowerCase()}`;
}

export function getEffectiveAIRoutingPolicy(): AIRoutingConfigRecord {
  const cfg = getAdminStore().aiRoutingConfig;
  const searchFlag = getAdminStore().featureFlags.find((f) => f.key === 'search_grounding');
  const groundingEnabled =
    searchFlag !== undefined
      ? Boolean(cfg.searchGroundingEnabled && searchFlag.enabled)
      : Boolean(cfg.searchGroundingEnabled);
  return {
    ...cfg,
    enabledProviders: { ...cfg.enabledProviders },
    disabledModels: [...(cfg.disabledModels || [])],
    customModels: [...(cfg.customModels || [])],
    fallbackModels: [...(cfg.fallbackModels || [])],
    failoverOrder: [...(cfg.failoverOrder || ['gemini', 'groq', 'openrouter'])],
    searchGroundingEnabled: groundingEnabled,
  };
}

export function isPlatformFeatureEnabled(key: string): boolean {
  const flag = getAdminStore().featureFlags.find((f) => f.key === key);
  if (!flag) return true;
  return Boolean(flag.enabled);
}

/**
 * Strips any accidental secret-like keys before persisting configuration snapshots.
 */
function redactSnapshotObject(obj: Record<string, unknown>): Record<string, unknown> {
  const cloned = JSON.parse(JSON.stringify(obj)) as Record<string, unknown>;
  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    const rec = node as Record<string, unknown>;
    for (const k of Object.keys(rec)) {
      if (/(api[_-]?key|secret|password|token|authorization|credential)/i.test(k)) {
        rec[k] = '[REDACTED]';
      } else {
        walk(rec[k]);
      }
    }
  };
  walk(cloned);
  return cloned;
}

export function recordConfigSnapshot(input: {
  scope: ConfigSnapshotScope;
  resourceId: string;
  summary: string;
  previousValue: Record<string, unknown>;
  newValue: Record<string, unknown>;
  changedBy: string;
  reason: string;
  result?: 'applied' | 'rolled_back' | 'failed';
}): ConfigSnapshotRecord {
  const store = getAdminStore();
  if (!Array.isArray(store.configSnapshots)) {
    store.configSnapshots = [];
  }
  const latestVersion = store.configSnapshots
    .filter((s) => s.scope === input.scope && s.resourceId === input.resourceId)
    .reduce((max, s) => Math.max(max, s.version || 0), 0);

  const snapshot: ConfigSnapshotRecord = {
    id: `snap_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
    scope: input.scope,
    resourceId: input.resourceId,
    version: latestVersion + 1,
    summary: sanitizePlainText(input.summary, 240),
    previousValue: redactSnapshotObject(input.previousValue),
    newValue: redactSnapshotObject(input.newValue),
    changedBy: sanitizePlainText(input.changedBy, 160),
    changedAt: new Date().toISOString(),
    reason: sanitizePlainText(input.reason, 400) || 'Configuration update',
    result: input.result || 'applied',
  };
  store.configSnapshots.unshift(snapshot);
  if (store.configSnapshots.length > MAX_CONFIG_SNAPSHOTS) {
    store.configSnapshots = store.configSnapshots.slice(0, MAX_CONFIG_SNAPSHOTS);
  }
  persistAdminStore();
  return snapshot;
}

export function rollbackConfigSnapshot(
  snapshotId: string,
  actorEmail: string,
  reason: string
): { ok: true; snapshot: ConfigSnapshotRecord; restoredSnapshot: ConfigSnapshotRecord } | { ok: false; error: string; status: number } {
  const store = getAdminStore();
  const target = (store.configSnapshots || []).find((s) => s.id === snapshotId);
  if (!target) {
    return { ok: false, error: 'Configuration snapshot not found.', status: 404 };
  }
  if (target.result === 'rolled_back') {
    return { ok: false, error: 'This snapshot has already been rolled back.', status: 409 };
  }

  const now = new Date().toISOString();

  if (target.scope === 'ai_routing') {
    const currentBefore = JSON.parse(JSON.stringify(store.aiRoutingConfig)) as Record<string, unknown>;
    const prev = target.previousValue as Partial<AIRoutingConfigRecord>;
    store.aiRoutingConfig = {
      ...store.aiRoutingConfig,
      ...prev,
      enabledProviders: {
        ...store.aiRoutingConfig.enabledProviders,
        ...(prev.enabledProviders || {}),
      },
      disabledModels: Array.isArray(prev.disabledModels) ? [...prev.disabledModels] : store.aiRoutingConfig.disabledModels,
      customModels: Array.isArray(prev.customModels) ? [...prev.customModels] : store.aiRoutingConfig.customModels,
      fallbackModels: Array.isArray(prev.fallbackModels) ? [...prev.fallbackModels] : store.aiRoutingConfig.fallbackModels,
      failoverOrder: Array.isArray(prev.failoverOrder) ? [...prev.failoverOrder] : store.aiRoutingConfig.failoverOrder,
      updatedBy: actorEmail,
      updatedAt: now,
    };
    const searchFlag = store.featureFlags.find((f) => f.key === 'search_grounding');
    if (searchFlag && typeof prev.searchGroundingEnabled === 'boolean') {
      searchFlag.enabled = prev.searchGroundingEnabled;
      searchFlag.updatedBy = actorEmail;
      searchFlag.updatedAt = now;
    }
    target.result = 'rolled_back';
    target.rolledBackAt = now;
    target.rolledBackBy = actorEmail;
    const restoredSnapshot = recordConfigSnapshot({
      scope: 'ai_routing',
      resourceId: 'global',
      summary: `Rolled back AI routing snapshot v${target.version}`,
      previousValue: currentBefore,
      newValue: store.aiRoutingConfig as unknown as Record<string, unknown>,
      changedBy: actorEmail,
      reason,
      result: 'applied',
    });
    return { ok: true, snapshot: target, restoredSnapshot };
  }

  if (target.scope === 'platform_settings') {
    const currentBefore = JSON.parse(JSON.stringify(store.platformSettings)) as Record<string, unknown>;
    const prev = target.previousValue as Partial<PlatformSettingsRecord>;
    store.platformSettings = {
      ...store.platformSettings,
      ...prev,
      updatedBy: actorEmail,
      updatedAt: now,
    };
    target.result = 'rolled_back';
    target.rolledBackAt = now;
    target.rolledBackBy = actorEmail;
    const restoredSnapshot = recordConfigSnapshot({
      scope: 'platform_settings',
      resourceId: 'global',
      summary: `Rolled back platform settings snapshot v${target.version}`,
      previousValue: currentBefore,
      newValue: store.platformSettings as unknown as Record<string, unknown>,
      changedBy: actorEmail,
      reason,
      result: 'applied',
    });
    return { ok: true, snapshot: target, restoredSnapshot };
  }

  if (target.scope === 'feature_flag') {
    const flag = store.featureFlags.find((f) => f.id === target.resourceId || f.key === target.resourceId);
    if (!flag) {
      return { ok: false, error: 'Feature flag no longer exists.', status: 404 };
    }
    const currentBefore = { enabled: flag.enabled, status: flag.status };
    const prev = target.previousValue as { enabled?: boolean; status?: PlatformFeatureFlagRecord['status'] };
    if (typeof prev.enabled === 'boolean') flag.enabled = prev.enabled;
    if (prev.status) flag.status = prev.status;
    flag.updatedBy = actorEmail;
    flag.updatedAt = now;
    if (flag.key === 'search_grounding' && typeof prev.enabled === 'boolean') {
      store.aiRoutingConfig.searchGroundingEnabled = prev.enabled;
      store.aiRoutingConfig.updatedBy = actorEmail;
      store.aiRoutingConfig.updatedAt = now;
    }
    target.result = 'rolled_back';
    target.rolledBackAt = now;
    target.rolledBackBy = actorEmail;
    const restoredSnapshot = recordConfigSnapshot({
      scope: 'feature_flag',
      resourceId: flag.id,
      summary: `Rolled back feature flag "${flag.name}" to ${flag.enabled ? 'enabled' : 'disabled'}`,
      previousValue: currentBefore,
      newValue: { enabled: flag.enabled, status: flag.status },
      changedBy: actorEmail,
      reason,
      result: 'applied',
    });
    return { ok: true, snapshot: target, restoredSnapshot };
  }

  return { ok: false, error: 'Unsupported snapshot scope.', status: 400 };
}

