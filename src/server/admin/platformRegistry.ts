import type { GoogleGenAI } from '@google/genai';
import {
  getAdminAllowlistEmails,
  getConfiguredAdminKey,
  getFirebaseProjectId,
  getGeminiApiKey,
  getGroqApiKey,
  getOpenRouterApiKey,
  getSupabaseAuthEnvStatus,
} from '../config/envConfig';
import { getFirebaseAdminStatus, getFirebaseDatabaseId } from '../firebaseAdmin';
import { getSupabaseAdminStatus } from '../supabaseAdmin';
import { isUpstashRedisConfigured } from '../redisStore';
import { getObservabilityMetrics, getRecentApiLogs } from '../observability';
import {
  getMultiProviderModelCatalog,
  getProviderHealthSnapshot,
  getRecentAiDiagnosticEvents,
} from '../ai/multiProviderRouter';
import { getAgentMailHealthSnapshot } from '../email/agentMailService';
import { getTranslationWorkerStatus } from '../blog/translationEngine';
import { getTranslationDashboardStats } from '../blog/translationStore';
import { loadKnowledgeDatabase } from '../knowledge/knowledgeStore';
import {
  getAdminStore,
  getEffectiveAIRoutingPolicy,
  isPlatformFeatureEnabled,
} from './adminStore';
import type { ConfigSnapshotRecord } from './adminTypes';

export type ComponentIntegrationStatus =
  | 'connected'
  | 'disconnected'
  | 'disabled'
  | 'configuration_required';

export type ComponentOperationalHealth =
  | 'operational'
  | 'degraded'
  | 'disconnected'
  | 'unknown';

export type PlatformComponentId =
  | 'authentication'
  | 'database'
  | 'omnia-studio'
  | 'ai-chat'
  | 'image-generator'
  | 'music-generator'
  | 'video-workflows'
  | 'voice-services'
  | 'search-grounding'
  | 'file-storage'
  | 'email-notifications'
  | 'payments'
  | 'deployment'
  | 'content-cms';

export interface ComponentEnvFlag {
  name: string;
  configured: boolean;
  required: boolean;
}

export interface PlatformComponentEntry {
  id: PlatformComponentId;
  name: string;
  category: 'core' | 'ai' | 'creative' | 'infrastructure' | 'growth';
  description: string;
  integrationStatus: ComponentIntegrationStatus;
  operationalHealth: ComponentOperationalHealth;
  routePath?: string;
  apiEndpoint?: string;
  featureFlagId?: string;
  featureFlagKey?: string;
  featureEnabled?: boolean;
  provider?: string;
  dependencies: PlatformComponentId[];
  dependents: PlatformComponentId[];
  envFlags: ComponentEnvFlag[];
  connectionSummary: string;
  metrics: Record<string, string | number | boolean | null>;
  limitations?: string;
  recentErrors: Array<{ timestamp: string; message: string; status?: number }>;
  configHistory: ConfigSnapshotRecord[];
}

interface BaseComponentDef {
  id: PlatformComponentId;
  name: string;
  category: PlatformComponentEntry['category'];
  description: string;
  routePath?: string;
  apiEndpoint?: string;
  featureFlagKey?: string;
  provider: string;
  dependencies: PlatformComponentId[];
}

const COMPONENT_DEFS: BaseComponentDef[] = [
  {
    id: 'authentication',
    name: 'Authentication',
    category: 'core',
    description: 'Supabase Auth session verification, admin allowlist, and timing-safe admin key authentication.',
    routePath: '/login',
    apiEndpoint: '/api/admin/auth/verify',
    provider: 'Supabase Auth',
    dependencies: ['database'],
  },
  {
    id: 'database',
    name: 'Database & Persistence',
    category: 'infrastructure',
    description: 'Hybrid storage across Cloud Firestore, optional Upstash Redis cache/state, and durable server JSON stores.',
    provider: 'Cloud Firestore + Upstash Redis',
    dependencies: [],
  },
  {
    id: 'omnia-studio',
    name: 'Omnia Studio',
    category: 'creative',
    description: 'Flagship multi-stage creative workspace powered by Omnia reasoning and project pipelines.',
    routePath: '/studio',
    apiEndpoint: '/api/chat',
    featureFlagKey: 'omnia_studio',
    provider: 'VIZRA Internal Pipeline',
    dependencies: ['authentication', 'database', 'ai-chat'],
  },
  {
    id: 'ai-chat',
    name: 'AI Chat (Omnia 1.0)',
    category: 'ai',
    description: 'Multi-provider conversational inference across Google Gemini, Groq, and OpenRouter with automatic failover.',
    routePath: '/ai',
    apiEndpoint: '/api/chat',
    featureFlagKey: 'ai_chat',
    provider: 'Gemini / Groq / OpenRouter',
    dependencies: ['authentication', 'search-grounding', 'database'],
  },
  {
    id: 'image-generator',
    name: 'Image Generator',
    category: 'creative',
    description: 'Dedicated visual image generation endpoint. Currently planned and not connected to an active backend generator.',
    routePath: '/tools',
    featureFlagKey: 'image_generator',
    provider: 'Not Connected',
    dependencies: ['authentication'],
  },
  {
    id: 'music-generator',
    name: 'Music Generator (Lyria 3)',
    category: 'creative',
    description: 'AI audio soundtrack generation via Lyria 3 Clip/Pro with procedural synthesis fallback.',
    routePath: '/tools',
    apiEndpoint: '/api/music/generate',
    featureFlagKey: 'music_generator',
    provider: 'Google Gemini (Lyria 3)',
    dependencies: ['authentication', 'database'],
  },
  {
    id: 'video-workflows',
    name: 'Video Workflows',
    category: 'creative',
    description: 'Script and storyboard planning is live inside Studio; cloud video rendering backend is not yet connected.',
    routePath: '/studio',
    featureFlagKey: 'video_workflows',
    provider: 'Not Connected',
    dependencies: ['omnia-studio'],
  },
  {
    id: 'voice-services',
    name: 'Voice Services (/live)',
    category: 'ai',
    description: 'Authenticated real-time WebSocket audio bridge for interactive voice sessions.',
    apiEndpoint: '/live',
    provider: 'Google Gemini Live WebSocket',
    dependencies: ['authentication'],
  },
  {
    id: 'search-grounding',
    name: 'Google Search Grounding',
    category: 'ai',
    description: 'Live web-grounded citation tool attached to supported Gemini models when enabled by policy.',
    apiEndpoint: '/api/chat',
    featureFlagKey: 'search_grounding',
    provider: 'Google Search Tool (Gemini)',
    dependencies: [],
  },
  {
    id: 'file-storage',
    name: 'File Storage & Uploads',
    category: 'infrastructure',
    description: 'Server-side attachment inspection, MIME/magic-byte validation, and ephemeral image payload handling.',
    apiEndpoint: '/api/chat',
    provider: 'In-Memory Validation Pipeline',
    dependencies: ['database'],
  },
  {
    id: 'email-notifications',
    name: 'Email & Notifications',
    category: 'infrastructure',
    description: 'Centralized transactional, auth, security, billing, and support emails through AgentMail SDK.',
    provider: 'AgentMail',
    dependencies: ['authentication'],
  },
  {
    id: 'payments',
    name: 'Payments & Monetization',
    category: 'growth',
    description: 'Server-side credit quota ledger, plan overrides, and webhook verification readiness.',
    apiEndpoint: '/api/billing',
    provider: 'Credit Ledger + Webhook',
    dependencies: ['authentication', 'database', 'email-notifications'],
  },
  {
    id: 'content-cms',
    name: 'Content & Blog CMS',
    category: 'growth',
    description: 'Editorial blog engine, 105-language translation worker, and verified knowledge registry.',
    routePath: '/blog',
    apiEndpoint: '/api/blog',
    featureFlagKey: 'blog_localization',
    provider: 'VIZRA Editorial + Knowledge Store',
    dependencies: ['database', 'ai-chat'],
  },
  {
    id: 'deployment',
    name: 'Deployment & Runtime',
    category: 'infrastructure',
    description: 'Express server runtime, environment readiness, Vercel deployment metadata, and uptime tracking.',
    provider: process.env.VERCEL ? 'Vercel Serverless' : 'Node.js Express Server',
    dependencies: ['database', 'authentication'],
  },
];

function buildDependentsMap(): Record<PlatformComponentId, PlatformComponentId[]> {
  const map = {} as Record<PlatformComponentId, PlatformComponentId[]>;
  for (const d of COMPONENT_DEFS) map[d.id] = [];
  for (const d of COMPONENT_DEFS) {
    for (const dep of d.dependencies) {
      if (map[dep] && !map[dep].includes(d.id)) {
        map[dep].push(d.id);
      }
    }
  }
  return map;
}

export async function buildPlatformComponentsRegistry(options: {
  geminiClient: GoogleGenAI | null;
}): Promise<{
  evaluatedAt: string;
  summary: {
    total: number;
    connected: number;
    disabled: number;
    configurationRequired: number;
    disconnected: number;
    operational: number;
    degraded: number;
  };
  components: PlatformComponentEntry[];
}> {
  const store = getAdminStore();
  const routingPolicy = getEffectiveAIRoutingPolicy();
  const obs = getObservabilityMetrics();
  const recentLogs = getRecentApiLogs({ limit: 80, includeAllTenants: true });
  const recentAiEvents = getRecentAiDiagnosticEvents(25);
  const dependentsMap = buildDependentsMap();

  const geminiKey = Boolean(options.geminiClient || getGeminiApiKey());
  const groqKey = Boolean(getGroqApiKey());
  const openRouterKey = Boolean(getOpenRouterApiKey());
  const anyAiKey = geminiKey || groqKey || openRouterKey;

  const providerHealth = getProviderHealthSnapshot({ geminiConfigured: geminiKey });
  const supabaseEnv = getSupabaseAuthEnvStatus();
  const supabaseAdmin = getSupabaseAdminStatus();
  const firebaseStatus = getFirebaseAdminStatus();
  const firebaseProject = getFirebaseProjectId();
  const redisConfigured = isUpstashRedisConfigured();
  const agentMailHealth = getAgentMailHealthSnapshot();
  const translationStatus = getTranslationWorkerStatus();
  const translationStats = getTranslationDashboardStats(translationStatus);
  const paymentWebhookConfigured = Boolean(process.env.PAYMENT_WEBHOOK_SECRET?.trim());
  const adminKeyConfigured = Boolean(getConfiguredAdminKey());
  const allowlistCount = getAdminAllowlistEmails().length;
  const knowledgeDb = loadKnowledgeDatabase();

  let modelCatalogTotal = 0;
  let modelCatalogEnabled = 0;
  try {
    const catalog = await getMultiProviderModelCatalog({
      geminiClientOverride: options.geminiClient,
      includeDisabled: true,
    });
    modelCatalogTotal = catalog.allModels.length;
    modelCatalogEnabled = catalog.allModels.filter((m) => m.adminEnabled !== false).length;
  } catch {
    // Non-fatal
  }

  const getFlag = (key?: string) =>
    key ? store.featureFlags.find((f) => f.key === key) : undefined;

  const getHistoryFor = (scope: ConfigSnapshotRecord['scope'], resourceIds: string[]) =>
    (store.configSnapshots || [])
      .filter((s) => s.scope === scope && resourceIds.includes(s.resourceId))
      .slice(0, 8);

  const errorLogsFor = (pathPrefix: string) =>
    (recentLogs.logs || [])
      .filter((l) => l.status >= 400 && l.path.startsWith(pathPrefix))
      .slice(0, 8)
      .map((l) => ({
        timestamp: l.timestamp,
        status: l.status,
        message: `${l.method} ${l.path} → HTTP ${l.status}${l.category ? ` (${l.category})` : ''}`,
      }));

  const components: PlatformComponentEntry[] = COMPONENT_DEFS.map((def) => {
    const flag = getFlag(def.featureFlagKey);
    const featureEnabled = flag ? flag.enabled : true;

    let integrationStatus: ComponentIntegrationStatus = 'connected';
    let operationalHealth: ComponentOperationalHealth = 'operational';
    let connectionSummary = 'Connected to active backend.';
    let envFlags: ComponentEnvFlag[] = [];
    let metrics: Record<string, string | number | boolean | null> = {};
    let limitations: string | undefined;
    let recentErrors: PlatformComponentEntry['recentErrors'] = [];
    let configHistory: ConfigSnapshotRecord[] = [];

    if (flag) {
      configHistory = getHistoryFor('feature_flag', [flag.id, flag.key]);
    }

    switch (def.id) {
      case 'authentication': {
        const sbReady =
          (supabaseEnv.urlConfigured && supabaseEnv.publicKeyConfigured) ||
          supabaseAdmin.serviceRoleConfigured;
        const adminReady = adminKeyConfigured || allowlistCount > 0;
        integrationStatus = sbReady || adminReady ? 'connected' : 'configuration_required';
        operationalHealth = sbReady || adminReady ? 'operational' : 'degraded';
        connectionSummary = sbReady
          ? 'Supabase Auth verified; admin access gated by server-side RBAC allowlist/key.'
          : adminReady
            ? 'Admin key/allowlist active; Supabase Auth env vars are incomplete.'
            : 'Authentication requires Supabase or admin allowlist configuration.';
        envFlags = [
          { name: 'VITE_SUPABASE_URL', configured: supabaseEnv.urlConfigured, required: true },
          { name: 'VITE_SUPABASE_ANON_KEY', configured: supabaseEnv.publicKeyConfigured, required: true },
          { name: 'SUPABASE_SERVICE_ROLE_KEY', configured: supabaseEnv.serviceRoleConfigured, required: false },
          { name: 'ADMIN_ALLOWLIST_EMAILS', configured: allowlistCount > 0, required: false },
          { name: 'ADMIN_API_KEY', configured: adminKeyConfigured, required: false },
        ];
        metrics = {
          supabaseConfigured: sbReady,
          adminAllowlistCount: allowlistCount,
          provisionedAdmins: store.adminProfiles.length,
          adminKeyConfigured,
        };
        recentErrors = errorLogsFor('/api/admin/auth');
        break;
      }

      case 'database': {
        integrationStatus = 'connected';
        operationalHealth = firebaseStatus.initialized || redisConfigured ? 'operational' : 'degraded';
        connectionSummary = firebaseStatus.initialized
          ? `Cloud Firestore (${firebaseProject.projectId}) initialized; JSON stores active${redisConfigured ? '; Upstash Redis connected.' : '.'}`
          : `Server JSON persistence active${redisConfigured ? ' + Upstash Redis' : ''}; Firebase Admin SDK awaiting credentials.`;
        envFlags = [
          { name: 'FIREBASE_PROJECT_ID', configured: Boolean(firebaseProject.projectId), required: true },
          { name: 'UPSTASH_REDIS_REST_URL', configured: redisConfigured, required: false },
          { name: 'UPSTASH_REDIS_REST_TOKEN', configured: Boolean(process.env.UPSTASH_REDIS_REST_TOKEN?.trim()), required: false },
        ];
        metrics = {
          firestoreProjectId: firebaseProject.projectId,
          firestoreDatabaseId: getFirebaseDatabaseId(),
          firebaseAdminInitialized: Boolean(firebaseStatus.initialized),
          redisConfigured,
          jsonStoresActive: true,
        };
        break;
      }

      case 'omnia-studio': {
        integrationStatus = !featureEnabled
          ? 'disabled'
          : anyAiKey
            ? 'connected'
            : 'configuration_required';
        operationalHealth = !featureEnabled ? 'unknown' : anyAiKey ? 'operational' : 'degraded';
        connectionSummary = featureEnabled
          ? 'Studio workflow active and backed by Omnia AI routing.'
          : 'Paused by administrator feature flag.';
        metrics = {
          featureEnabled,
          chatRequests: obs.routes['/api/chat'] ?? 0,
        };
        break;
      }

      case 'ai-chat': {
        const enabledProviders = Object.entries(routingPolicy.enabledProviders)
          .filter(([, v]) => v)
          .map(([k]) => k);
        const healthyProviders = Object.values(providerHealth).filter((p) => p.status === 'healthy').length;
        const failingProviders = Object.values(providerHealth).filter(
          (p) => p.status === 'degraded' || p.status === 'auth_error' || p.status === 'billing_error'
        ).length;
        integrationStatus = !featureEnabled
          ? 'disabled'
          : !anyAiKey
            ? 'configuration_required'
            : enabledProviders.length === 0
              ? 'disabled'
              : 'connected';
        operationalHealth =
          !featureEnabled || enabledProviders.length === 0
            ? 'unknown'
            : !anyAiKey
              ? 'disconnected'
              : failingProviders > 0 && healthyProviders === 0
                ? 'degraded'
                : 'operational';
        connectionSummary = `Default: ${routingPolicy.defaultProvider} / ${routingPolicy.defaultModelId} · ${modelCatalogEnabled}/${modelCatalogTotal} models enabled · Failover ${routingPolicy.failoverEnabled ? 'ON' : 'OFF'}.`;
        envFlags = [
          { name: 'GEMINI_API_KEY', configured: geminiKey, required: false },
          { name: 'GROQ_API_KEY', configured: groqKey, required: false },
          { name: 'OPENROUTER_API_KEY', configured: openRouterKey, required: false },
        ];
        metrics = {
          defaultProvider: routingPolicy.defaultProvider,
          defaultModel: routingPolicy.defaultModelId,
          enabledModels: modelCatalogEnabled,
          totalModels: modelCatalogTotal,
          totalModelCalls: obs.modelCalls.total,
          fallbacksTriggered: obs.modelCalls.fallbacksTriggered,
          failedCalls: obs.modelCalls.failed,
        };
        recentErrors = recentAiEvents
          .filter((e) => e.finalOutcome === 'failed')
          .slice(0, 8)
          .map((e) => ({
            timestamp: e.requestStartedAt,
            status: e.httpStatus,
            message: `${e.provider}:${e.selectedModel} — ${e.failureCategory} (${e.responseTimeMs}ms)`,
          }));
        configHistory = [
          ...getHistoryFor('ai_routing', ['global']),
          ...configHistory,
        ].slice(0, 10);
        break;
      }

      case 'image-generator': {
        integrationStatus = featureEnabled ? 'configuration_required' : 'configuration_required';
        operationalHealth = 'unknown';
        connectionSummary = 'No dedicated server-side image generation provider is wired yet.';
        limitations = 'Planned capability — do not treat as active until a dedicated image backend endpoint is configured.';
        metrics = {
          featureFlagStatus: flag?.status || 'planned',
          backendWired: false,
        };
        break;
      }

      case 'music-generator': {
        integrationStatus = !featureEnabled
          ? 'disabled'
          : geminiKey
            ? 'connected'
            : 'configuration_required';
        operationalHealth = !featureEnabled ? 'unknown' : geminiKey ? 'operational' : 'degraded';
        connectionSummary = !featureEnabled
          ? 'Paused by administrator feature flag.'
          : geminiKey
            ? 'Lyria 3 endpoint active with procedural synthesis fallback.'
            : 'GEMINI_API_KEY missing; falls back to procedural audio synthesis.';
        envFlags = [{ name: 'GEMINI_API_KEY', configured: geminiKey, required: true }];
        metrics = {
          featureEnabled,
          musicRequests: obs.routes['/api/music/generate'] ?? 0,
        };
        recentErrors = errorLogsFor('/api/music');
        break;
      }

      case 'video-workflows': {
        integrationStatus = 'configuration_required';
        operationalHealth = 'unknown';
        connectionSummary = 'Storyboard/script generation uses AI Chat; cloud video rendering is not yet wired.';
        limitations = 'Cloud video render pipeline is planned and currently unavailable.';
        metrics = {
          featureFlagStatus: flag?.status || 'planned',
          storyboardAvailable: isPlatformFeatureEnabled('omnia_studio'),
          cloudRenderWired: false,
        };
        break;
      }

      case 'voice-services': {
        integrationStatus = geminiKey ? 'connected' : 'configuration_required';
        operationalHealth = geminiKey ? 'operational' : 'degraded';
        connectionSummary = geminiKey
          ? 'Authenticated /live WebSocket voice relay ready.'
          : 'Requires GEMINI_API_KEY for live Gemini WebSocket voice streaming.';
        envFlags = [{ name: 'GEMINI_API_KEY', configured: geminiKey, required: true }];
        metrics = {
          websocketPath: '/live',
          ticketAuthRequired: true,
        };
        break;
      }

      case 'search-grounding': {
        const groundingActive = routingPolicy.searchGroundingEnabled;
        integrationStatus = !groundingActive
          ? 'disabled'
          : geminiKey
            ? 'connected'
            : 'configuration_required';
        operationalHealth = !groundingActive ? 'unknown' : geminiKey ? 'operational' : 'degraded';
        connectionSummary = !groundingActive
          ? 'Disabled by admin policy / feature flag.'
          : geminiKey
            ? 'Active on Gemini models via googleSearch tool.'
            : 'Requires GEMINI_API_KEY to execute grounded search queries.';
        envFlags = [{ name: 'GEMINI_API_KEY', configured: geminiKey, required: true }];
        metrics = {
          searchGroundingEnabled: groundingActive,
          syncedWithAiRouter: true,
        };
        configHistory = [
          ...configHistory,
          ...getHistoryFor('ai_routing', ['global']),
        ].slice(0, 8);
        break;
      }

      case 'file-storage': {
        integrationStatus = 'connected';
        operationalHealth = 'operational';
        connectionSummary = 'Server-side attachment size, MIME, and magic-byte validation active.';
        limitations = 'No external object storage bucket (S3/R2/GCS) is configured; images process inline.';
        metrics = {
          externalBucketConfigured: false,
          inlineValidationActive: true,
        };
        break;
      }

      case 'email-notifications': {
        integrationStatus = agentMailHealth.configured ? 'connected' : 'configuration_required';
        operationalHealth = agentMailHealth.configured ? 'operational' : 'unknown';
        connectionSummary = agentMailHealth.configured
          ? `AgentMail SDK active (${agentMailHealth.senderDomain || 'sender configured'}).`
          : 'AgentMail API key not configured; emails will return unconfigured status.';
        envFlags = [
          { name: 'AGENTMAIL_API_KEY', configured: agentMailHealth.configured, required: true },
        ];
        metrics = {
          configured: agentMailHealth.configured,
          senderInboxConfigured: agentMailHealth.senderInboxConfigured,
          senderDomain: agentMailHealth.senderDomain,
          trackedDedupEntries: agentMailHealth.trackedDedupEntries,
        };
        break;
      }

      case 'payments': {
        integrationStatus = paymentWebhookConfigured ? 'connected' : 'configuration_required';
        operationalHealth = paymentWebhookConfigured ? 'operational' : 'degraded';
        connectionSummary = paymentWebhookConfigured
          ? 'Credit quota ledger and payment webhook signature secret configured.'
          : 'Credit quota ledger active locally; PAYMENT_WEBHOOK_SECRET not configured for live settlement.';
        envFlags = [
          { name: 'PAYMENT_WEBHOOK_SECRET', configured: paymentWebhookConfigured, required: true },
        ];
        metrics = {
          planOverridesCount: Object.keys(store.planOverrides || {}).length,
          webhookSecretConfigured: paymentWebhookConfigured,
        };
        break;
      }

      case 'content-cms': {
        integrationStatus = featureEnabled ? 'connected' : 'disabled';
        operationalHealth = featureEnabled ? 'operational' : 'unknown';
        connectionSummary = `Knowledge registry (${knowledgeDb.announcements.length} announcements) & blog translation pipeline (${translationStats.publishedCount} published).`;
        metrics = {
          translationWorkerRunning: Boolean(translationStatus?.running),
          publishedTranslations: translationStats.publishedCount,
          pendingTranslations: translationStats.pendingCount,
          failedTranslations: translationStats.failedCount,
          announcementsCount: knowledgeDb.announcements.length + store.announcements.length,
        };
        break;
      }

      case 'deployment': {
        const isVercel = Boolean(process.env.VERCEL);
        const commitSha = process.env.VERCEL_GIT_COMMIT_SHA
          ? process.env.VERCEL_GIT_COMMIT_SHA.slice(0, 7)
          : null;
        integrationStatus = 'connected';
        operationalHealth = 'operational';
        connectionSummary = isVercel
          ? `Running on Vercel (${process.env.VERCEL_ENV || 'production'})${commitSha ? ` @ ${commitSha}` : ''}.`
          : `Running locally on Node.js Express (${process.env.NODE_ENV || 'development'}).`;
        envFlags = [
          { name: 'NODE_ENV', configured: Boolean(process.env.NODE_ENV), required: false },
          { name: 'APP_URL', configured: Boolean(process.env.APP_URL?.trim()), required: false },
          { name: 'VERCEL', configured: isVercel, required: false },
        ];
        metrics = {
          runtime: isVercel ? 'vercel' : 'node_express',
          vercelEnv: process.env.VERCEL_ENV || null,
          commitSha,
          uptimeSeconds: obs.uptimeSeconds,
          totalRequests: obs.totalRequests,
          avgLatencyMs: obs.averageLatencyMs,
          p95LatencyMs: obs.p95LatencyMs,
          maintenanceMode: store.platformSettings.maintenanceMode,
        };
        configHistory = getHistoryFor('platform_settings', ['global']);
        break;
      }
    }

    return {
      id: def.id,
      name: def.name,
      category: def.category,
      description: def.description,
      integrationStatus,
      operationalHealth,
      routePath: def.routePath,
      apiEndpoint: def.apiEndpoint,
      featureFlagId: flag?.id,
      featureFlagKey: def.featureFlagKey,
      featureEnabled: flag ? flag.enabled : undefined,
      provider: def.provider,
      dependencies: def.dependencies,
      dependents: dependentsMap[def.id] || [],
      envFlags,
      connectionSummary,
      metrics,
      limitations,
      recentErrors,
      configHistory,
    };
  });

  return {
    evaluatedAt: new Date().toISOString(),
    summary: {
      total: components.length,
      connected: components.filter((c) => c.integrationStatus === 'connected').length,
      disabled: components.filter((c) => c.integrationStatus === 'disabled').length,
      configurationRequired: components.filter((c) => c.integrationStatus === 'configuration_required').length,
      disconnected: components.filter((c) => c.integrationStatus === 'disconnected').length,
      operational: components.filter((c) => c.operationalHealth === 'operational').length,
      degraded: components.filter((c) => c.operationalHealth === 'degraded').length,
    },
    components,
  };
}
