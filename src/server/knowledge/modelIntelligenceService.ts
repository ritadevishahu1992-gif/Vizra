import crypto from 'crypto';
import type {
  AIModelIntelligenceRecord,
  ModelCapabilityTag,
  ModelSyncLogEntry,
} from '../../types/aiKnowledge';
import {
  isZeroPricingValue,
} from '../ai/multiProviderRouter';
import {
  getAppUrl,
  getGeminiApiKey,
  getGroqApiKey,
  getOpenRouterApiKey,
} from '../config/envConfig';
import {
  appendSyncLogEntry,
  loadKnowledgeDatabase,
  refreshProviderRuntimeAuthStates,
  runKnowledgeIntegrityCheck,
  sanitizeKnowledgeText,
  saveKnowledgeDatabase,
} from './knowledgeStore';

const GROQ_MODELS_URL = 'https://api.groq.com/openai/v1/models';
const OPENROUTER_MODELS_URL = 'https://openrouter.ai/api/v1/models';
const GEMINI_MODELS_URL = 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=25';

const BASELINE_VIZRA_GROQ_IDS = new Set<string>([
  'llama-3.3-70b-versatile',
  'llama-3.1-8b-instant',
  'deepseek-r1-distill-llama-70b',
  'qwen-qwq-32b',
  'gemma2-9b-it',
]);

let syncSchedulerTimer: ReturnType<typeof setInterval> | null = null;
let integritySchedulerTimer: ReturnType<typeof setInterval> | null = null;
let syncInProgress = false;

async function fetchJsonWithRetry(
  url: string,
  headers: Record<string, string>,
  timeoutMs = 10_000,
  maxAttempts = 2
): Promise<{ ok: boolean; status: number; data?: any; error?: string }> {
  let lastError = 'Network error';
  let lastStatus = 0;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        method: 'GET',
        headers,
        signal: controller.signal,
      });
      clearTimeout(timer);
      lastStatus = res.status;

      if (res.ok) {
        const data = await res.json();
        return { ok: true, status: res.status, data };
      }

      lastError = `Upstream HTTP ${res.status}`;
      if (res.status !== 429 && res.status < 500) {
        break;
      }
    } catch (err: any) {
      clearTimeout(timer);
      lastError = err?.name === 'AbortError' ? 'Request timeout' : err?.message || 'Fetch error';
    }

    if (attempt < maxAttempts) {
      await new Promise((r) => setTimeout(r, 400 * attempt));
    }
  }

  return { ok: false, status: lastStatus, error: lastError };
}

function inferModelCapabilities(
  modelId: string,
  description: string,
  inputModalities: string[],
  supportedParams: string[],
  contextWindow: number | null
): ModelCapabilityTag[] {
  const caps = new Set<ModelCapabilityTag>(['chat', 'streaming']);
  const lower = `${modelId} ${description}`.toLowerCase();

  if (
    /(reason|think|r1|qwq|o1|o3|o4|deepseek-r|gpt-oss|gemini-4|claude-3\.7|claude-4)/i.test(lower)
  ) {
    caps.add('reasoning');
  }
  if (
    /(coder|code|codestral|devstral|starcoder|qwen.*coder|deepseek|llama-3\.3|llama-4|gemini)/i.test(
      lower
    )
  ) {
    caps.add('coding');
  }
  if (
    inputModalities.includes('image') ||
    /(vision|vl|pixtral|multimodal|omni|gemini|gemma-4|scout|maverick)/i.test(lower)
  ) {
    caps.add('vision');
    caps.add('multimodal');
  }
  if (supportedParams.includes('tools') || supportedParams.includes('tool_choice')) {
    caps.add('tool_use');
  }
  if (contextWindow !== null && contextWindow >= 64_000) {
    caps.add('long_context');
  }
  return Array.from(caps);
}

/**
 * Synchronizes ALL free models from the official OpenRouter API (/api/v1/models).
 * Maintains strict two-dataset separation:
 * - Newly discovered free models enter the OpenRouter Provider Catalog ONLY (`isIntegratedInVizra: false`)
 * - Existing VIZRA-integrated models retain `isIntegratedInVizra: true` until deprecated/removed.
 */
export async function syncOpenRouterFreeCatalog(
  triggerSource: ModelSyncLogEntry['triggerSource'] = 'admin_manual'
): Promise<ModelSyncLogEntry> {
  const startedAt = Date.now();
  const nowIso = new Date().toISOString();
  const openRouterKey = getOpenRouterApiKey();
  const configured = Boolean(openRouterKey);

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'HTTP-Referer': getAppUrl(),
    'X-Title': 'VIZRA AI Knowledge & Model Registry',
  };
  if (openRouterKey) {
    headers.Authorization = `Bearer ${openRouterKey}`;
  }

  const response = await fetchJsonWithRetry(OPENROUTER_MODELS_URL, headers, 12_000, 2);

  if (!response.ok || !Array.isArray(response.data?.data)) {
    const db = loadKnowledgeDatabase();
    const provider = db.providers.find((p) => p.providerId === 'openrouter');
    if (provider) {
      provider.lastSyncedAt = nowIso;
      provider.lastSyncOutcome = 'failed';
      provider.lastSyncError = response.error || 'Invalid OpenRouter catalog response';
      saveKnowledgeDatabase(db, false);
    }

    const logEntry: ModelSyncLogEntry = {
      id: `sync-or-${crypto.randomBytes(4).toString('hex')}`,
      timestamp: nowIso,
      providerId: 'openrouter',
      triggerSource,
      officialSourceUrl: OPENROUTER_MODELS_URL,
      outcome: 'failed',
      totalCatalogScanned: 0,
      totalFreeOrMatched: 0,
      newlyDiscoveredIds: [],
      deprecatedOrRemovedIds: [],
      integratedLiveCount: db.models.filter(
        (m) => m.providerId === 'openrouter' && m.isIntegratedInVizra
      ).length,
      durationMs: Date.now() - startedAt,
      errorMessage: response.error || 'OpenRouter API unavailable',
    };
    appendSyncLogEntry(logEntry);
    return logEntry;
  }

  const rawList = response.data.data as any[];
  const db = loadKnowledgeDatabase();

  const existingByModelId = new Map<string, AIModelIntelligenceRecord>();
  for (const m of db.models) {
    if (m.providerId === 'openrouter') {
      existingByModelId.set(m.exactModelId.toLowerCase(), m);
    }
  }

  const seenFreeIds = new Set<string>();
  const newlyDiscoveredIds: string[] = [];
  let totalFreeFound = 0;

  for (const rec of rawList) {
    if (!rec || typeof rec !== 'object') continue;
    const rawId = typeof rec.id === 'string' ? rec.id.trim() : '';
    if (!rawId || /[\s<>]/.test(rawId) || rawId.startsWith('~')) continue;
    if (rec.disabled === true || rec.unavailable === true || rec.deprecated === true) continue;

    // Exclude non-chat models (whisper/tts/embeddings/moderation)
    if (
      /(lyria|whisper|tts|orpheus|embed|moderation|safeguard|prompt-guard|llama-guard|rerank)/i.test(
        rawId
      )
    ) {
      continue;
    }

    const isAutoFree = rawId === 'openrouter/free';
    const endsWithFree = rawId.toLowerCase().endsWith(':free');
    const promptZero = isZeroPricingValue(rec.pricing?.prompt);
    const completionZero = isZeroPricingValue(rec.pricing?.completion);
    const hasZeroPricing = promptZero && completionZero;

    if (!isAutoFree && !endsWithFree && !hasZeroPricing) continue;
    if (!isAutoFree && rec.pricing) {
      const pNum = Number(rec.pricing.prompt);
      const cNum = Number(rec.pricing.completion);
      if ((Number.isFinite(pNum) && pNum > 0) || (Number.isFinite(cNum) && cNum > 0)) {
        continue;
      }
    }

    const lowerId = rawId.toLowerCase();
    if (seenFreeIds.has(lowerId)) continue;
    seenFreeIds.add(lowerId);
    totalFreeFound += 1;

    const rawName =
      typeof rec.name === 'string' && rec.name.trim()
        ? rec.name.trim()
        : isAutoFree
        ? 'OpenRouter Auto Free Router (openrouter/free)'
        : rawId;
    const rawDesc =
      typeof rec.description === 'string' && rec.description.trim()
        ? sanitizeKnowledgeText(rec.description, 450)
        : `Verified free-pricing model (${rawId}) listed in OpenRouter catalog.`;
    const inputModalities: string[] = Array.isArray(rec.architecture?.input_modalities)
      ? rec.architecture.input_modalities.map((x: any) => String(x)).slice(0, 6)
      : ['text'];
    const outputModalities: string[] = Array.isArray(rec.architecture?.output_modalities)
      ? rec.architecture.output_modalities.map((x: any) => String(x)).slice(0, 4)
      : ['text'];
    const supportedModalities = Array.from(new Set([...inputModalities, ...outputModalities]));
    const supportedParams: string[] = Array.isArray(rec.supported_parameters)
      ? rec.supported_parameters.map((x: any) => String(x))
      : [];
    const contextWindow =
      typeof rec.context_length === 'number' && Number.isFinite(rec.context_length)
        ? Math.round(rec.context_length)
        : null;
    const creator = rawId.includes('/') ? rawId.split('/')[0] : 'OpenRouter';
    const capabilities = inferModelCapabilities(
      rawId,
      rawDesc,
      inputModalities,
      supportedParams,
      contextWindow
    );

    const existing = existingByModelId.get(lowerId);
    if (existing) {
      // Preserve VIZRA integration flag & integration date; refresh provider catalog metadata
      existing.modelName = sanitizeKnowledgeText(rawName, 160);
      existing.upstreamCreator = creator;
      existing.description = rawDesc;
      existing.capabilities = capabilities;
      existing.supportedModalities = supportedModalities;
      existing.contextWindow = contextWindow;
      existing.pricingCategory = 'free';
      existing.pricingDetails = 'Verified $0 prompt / $0 completion in OpenRouter official API';
      existing.availabilityStatus = existing.isIntegratedInVizra
        ? configured
          ? 'limited_rate'
          : 'unavailable'
        : 'limited_rate';
      existing.integrationStatus = existing.isIntegratedInVizra
        ? configured
          ? 'integrated_live'
          : 'integrated_pending_credentials'
        : 'catalog_only_pending_review';
      existing.lastVerifiedAt = nowIso;
      existing.deprecationInfo = null;
      existing.officialSource = OPENROUTER_MODELS_URL;
    } else {
      // Newly discovered free model enters Provider Catalog ONLY — NOT auto-enabled into VIZRA routing
      newlyDiscoveredIds.push(rawId);
      db.models.push({
        uid: `openrouter:${rawId}`,
        providerId: 'openrouter',
        providerName: 'OpenRouter',
        upstreamCreator: creator,
        modelName: sanitizeKnowledgeText(rawName, 160),
        exactModelId: rawId,
        vizraAliasId: null,
        description: rawDesc,
        capabilities,
        supportedModalities,
        contextWindow,
        pricingCategory: 'free',
        pricingDetails: 'Verified $0 prompt / $0 completion in OpenRouter official API',
        usageRestrictions:
          'OpenRouter catalog free tier: subject to upstream rate limits, fair-use throttling, and upstream availability; not integrated in VIZRA until vetted.',
        availabilityStatus: 'limited_rate',
        integrationStatus: 'catalog_only_pending_review',
        isIntegratedInVizra: false,
        requiresCompatibilityReview: true,
        version: null,
        integrationDate: null,
        firstDiscoveredAt: nowIso,
        lastVerifiedAt: nowIso,
        officialSource: OPENROUTER_MODELS_URL,
        deprecationInfo: null,
        publicationStatus: 'approved_published',
      });
    }
  }

  // Detect models removed or no longer free in OpenRouter's live catalog
  const deprecatedOrRemovedIds: string[] = [];
  if (totalFreeFound > 0) {
    for (const model of db.models) {
      if (model.providerId !== 'openrouter') continue;
      if (model.exactModelId === 'openrouter/free') continue;
      if (
        !seenFreeIds.has(model.exactModelId.toLowerCase()) &&
        model.availabilityStatus !== 'removed_from_provider'
      ) {
        deprecatedOrRemovedIds.push(model.exactModelId);
        model.availabilityStatus = 'removed_from_provider';
        model.integrationStatus = 'deprecated';
        model.isIntegratedInVizra = false;
        model.lastVerifiedAt = nowIso;
        model.deprecationInfo = {
          deprecatedAt: nowIso,
          replacementModelId: 'openrouter/free',
          reason:
            'Model is no longer returned as an active free model in OpenRouter /api/v1/models.',
        };
      }
    }
  }

  const orProvider = db.providers.find((p) => p.providerId === 'openrouter');
  if (orProvider) {
    orProvider.lastSyncedAt = nowIso;
    orProvider.lastSyncOutcome = 'success';
    orProvider.lastSyncError = null;
  }

  refreshProviderRuntimeAuthStates(db);
  saveKnowledgeDatabase(db, true);

  const logEntry: ModelSyncLogEntry = {
    id: `sync-or-${crypto.randomBytes(4).toString('hex')}`,
    timestamp: nowIso,
    providerId: 'openrouter',
    triggerSource,
    officialSourceUrl: OPENROUTER_MODELS_URL,
    outcome: 'success',
    totalCatalogScanned: rawList.length,
    totalFreeOrMatched: totalFreeFound,
    newlyDiscoveredIds: newlyDiscoveredIds.slice(0, 50),
    deprecatedOrRemovedIds: deprecatedOrRemovedIds.slice(0, 50),
    integratedLiveCount: db.models.filter(
      (m) => m.providerId === 'openrouter' && m.isIntegratedInVizra
    ).length,
    durationMs: Date.now() - startedAt,
    errorMessage: null,
  };
  appendSyncLogEntry(logEntry);
  return logEntry;
}

/**
 * Synchronizes Groq LPU catalog from official https://api.groq.com/openai/v1/models
 * when GROQ_API_KEY is configured, preserving VIZRA-integrated vs newly discovered catalog models.
 */
export async function syncGroqCatalog(
  triggerSource: ModelSyncLogEntry['triggerSource'] = 'admin_manual'
): Promise<ModelSyncLogEntry> {
  const startedAt = Date.now();
  const nowIso = new Date().toISOString();
  const groqKey = getGroqApiKey();

  const db = loadKnowledgeDatabase();
  const groqProvider = db.providers.find((p) => p.providerId === 'groq');

  if (!groqKey) {
    if (groqProvider) {
      groqProvider.lastSyncedAt = nowIso;
      groqProvider.lastSyncOutcome = 'partial_or_unconfigured';
      groqProvider.lastSyncError =
        'GROQ_API_KEY is not configured in this server runtime; baseline VIZRA-integrated Groq catalog retained.';
      refreshProviderRuntimeAuthStates(db);
      saveKnowledgeDatabase(db, false);
    }

    const logEntry: ModelSyncLogEntry = {
      id: `sync-groq-${crypto.randomBytes(4).toString('hex')}`,
      timestamp: nowIso,
      providerId: 'groq',
      triggerSource,
      officialSourceUrl: GROQ_MODELS_URL,
      outcome: 'skipped_unconfigured',
      totalCatalogScanned: 0,
      totalFreeOrMatched: 0,
      newlyDiscoveredIds: [],
      deprecatedOrRemovedIds: [],
      integratedLiveCount: db.models.filter(
        (m) => m.providerId === 'groq' && m.isIntegratedInVizra
      ).length,
      durationMs: Date.now() - startedAt,
      errorMessage: 'GROQ_API_KEY not configured in runtime.',
    };
    appendSyncLogEntry(logEntry);
    return logEntry;
  }

  const response = await fetchJsonWithRetry(
    GROQ_MODELS_URL,
    {
      Authorization: `Bearer ${groqKey}`,
      Accept: 'application/json',
    },
    10_000,
    2
  );

  if (!response.ok || !Array.isArray(response.data?.data)) {
    if (groqProvider) {
      groqProvider.lastSyncedAt = nowIso;
      groqProvider.lastSyncOutcome = 'failed';
      groqProvider.lastSyncError = response.error || 'Groq catalog endpoint failed';
      saveKnowledgeDatabase(db, false);
    }
    const logEntry: ModelSyncLogEntry = {
      id: `sync-groq-${crypto.randomBytes(4).toString('hex')}`,
      timestamp: nowIso,
      providerId: 'groq',
      triggerSource,
      officialSourceUrl: GROQ_MODELS_URL,
      outcome: 'failed',
      totalCatalogScanned: 0,
      totalFreeOrMatched: 0,
      newlyDiscoveredIds: [],
      deprecatedOrRemovedIds: [],
      integratedLiveCount: db.models.filter(
        (m) => m.providerId === 'groq' && m.isIntegratedInVizra
      ).length,
      durationMs: Date.now() - startedAt,
      errorMessage: response.error || 'Invalid Groq API response',
    };
    appendSyncLogEntry(logEntry);
    return logEntry;
  }

  const rawList = response.data.data as any[];
  const existingById = new Map<string, AIModelIntelligenceRecord>();
  for (const m of db.models) {
    if (m.providerId === 'groq') {
      existingById.set(m.exactModelId.toLowerCase(), m);
    }
  }

  const activeChatIds = new Set<string>();
  const newlyDiscoveredIds: string[] = [];

  for (const rec of rawList) {
    if (!rec || typeof rec !== 'object') continue;
    const rawId = typeof rec.id === 'string' ? rec.id.trim() : '';
    if (!rawId || /[\s<>]/.test(rawId) || rec.active === false) continue;
    if (
      /(whisper|tts|playai|orpheus|canopylabs|safeguard|prompt-guard|llama-guard|guard|embed|allam|speech|audio|transcrib|rerank|moderation)/i.test(
        rawId
      )
    ) {
      continue;
    }

    const lowerId = rawId.toLowerCase();
    activeChatIds.add(lowerId);

    const ctx =
      typeof rec.context_window === 'number' && Number.isFinite(rec.context_window)
        ? Math.round(rec.context_window)
        : 131072;
    const ownedBy = typeof rec.owned_by === 'string' ? rec.owned_by : 'Groq / Partner';
    const capabilities = inferModelCapabilities(
      rawId,
      '',
      /\b(vision|scout|maverick)\b/i.test(rawId) ? ['text', 'image'] : ['text'],
      [],
      ctx
    );

    const existing = existingById.get(lowerId);
    if (existing) {
      existing.contextWindow = ctx;
      existing.upstreamCreator = ownedBy;
      existing.capabilities = capabilities;
      existing.availabilityStatus = 'available';
      existing.integrationStatus = existing.isIntegratedInVizra
        ? 'integrated_live'
        : 'catalog_only_pending_review';
      existing.lastVerifiedAt = nowIso;
      existing.deprecationInfo = null;
    } else {
      const isBaseline = BASELINE_VIZRA_GROQ_IDS.has(lowerId);
      if (!isBaseline) {
        newlyDiscoveredIds.push(rawId);
      }
      db.models.push({
        uid: `groq:${rawId}`,
        providerId: 'groq',
        providerName: 'Groq',
        upstreamCreator: ownedBy,
        modelName: rawId,
        exactModelId: rawId,
        description: `Groq LPU hosted chat model (${Math.round(ctx / 1024)}K context window).`,
        capabilities,
        supportedModalities: capabilities.includes('vision') ? ['text', 'image'] : ['text'],
        contextWindow: ctx,
        pricingCategory: 'usage_based',
        usageRestrictions: 'Requires server-side GROQ_API_KEY; subject to Groq LPU RPM/TPM limits.',
        availabilityStatus: 'available',
        integrationStatus: isBaseline ? 'integrated_live' : 'catalog_only_pending_review',
        isIntegratedInVizra: isBaseline,
        requiresCompatibilityReview: !isBaseline,
        integrationDate: isBaseline ? '2026-12-06' : null,
        firstDiscoveredAt: nowIso,
        lastVerifiedAt: nowIso,
        officialSource: GROQ_MODELS_URL,
        deprecationInfo: null,
        publicationStatus: 'approved_published',
      });
    }
  }

  const deprecatedOrRemovedIds: string[] = [];
  if (activeChatIds.size > 0) {
    for (const m of db.models) {
      if (m.providerId !== 'groq') continue;
      if (
        !activeChatIds.has(m.exactModelId.toLowerCase()) &&
        m.availabilityStatus !== 'removed_from_provider'
      ) {
        deprecatedOrRemovedIds.push(m.exactModelId);
        m.availabilityStatus = 'removed_from_provider';
        m.integrationStatus = 'deprecated';
        m.isIntegratedInVizra = false;
        m.lastVerifiedAt = nowIso;
        m.deprecationInfo = {
          deprecatedAt: nowIso,
          replacementModelId: 'llama-3.3-70b-versatile',
          reason: 'Model no longer active in Groq /openai/v1/models catalog.',
        };
      }
    }
  }

  if (groqProvider) {
    groqProvider.lastSyncedAt = nowIso;
    groqProvider.lastSyncOutcome = 'success';
    groqProvider.lastSyncError = null;
  }

  refreshProviderRuntimeAuthStates(db);
  saveKnowledgeDatabase(db, true);

  const logEntry: ModelSyncLogEntry = {
    id: `sync-groq-${crypto.randomBytes(4).toString('hex')}`,
    timestamp: nowIso,
    providerId: 'groq',
    triggerSource,
    officialSourceUrl: GROQ_MODELS_URL,
    outcome: 'success',
    totalCatalogScanned: rawList.length,
    totalFreeOrMatched: activeChatIds.size,
    newlyDiscoveredIds: newlyDiscoveredIds.slice(0, 50),
    deprecatedOrRemovedIds: deprecatedOrRemovedIds.slice(0, 50),
    integratedLiveCount: db.models.filter(
      (m) => m.providerId === 'groq' && m.isIntegratedInVizra
    ).length,
    durationMs: Date.now() - startedAt,
    errorMessage: null,
  };
  appendSyncLogEntry(logEntry);
  return logEntry;
}

/**
 * Verifies Google Gemini connectivity when GEMINI_API_KEY is configured and updates verification timestamps.
 */
export async function syncGeminiVerification(
  triggerSource: ModelSyncLogEntry['triggerSource'] = 'admin_manual'
): Promise<ModelSyncLogEntry> {
  const startedAt = Date.now();
  const nowIso = new Date().toISOString();
  const geminiKey = getGeminiApiKey();
  const db = loadKnowledgeDatabase();
  const geminiProvider = db.providers.find((p) => p.providerId === 'google_gemini');

  if (!geminiKey) {
    if (geminiProvider) {
      geminiProvider.lastSyncedAt = nowIso;
      geminiProvider.lastSyncOutcome = 'partial_or_unconfigured';
      geminiProvider.lastSyncError = 'GEMINI_API_KEY not configured in this server runtime.';
      refreshProviderRuntimeAuthStates(db);
      saveKnowledgeDatabase(db, false);
    }
    const logEntry: ModelSyncLogEntry = {
      id: `sync-gem-${crypto.randomBytes(4).toString('hex')}`,
      timestamp: nowIso,
      providerId: 'google_gemini',
      triggerSource,
      officialSourceUrl: GEMINI_MODELS_URL,
      outcome: 'skipped_unconfigured',
      totalCatalogScanned: 0,
      totalFreeOrMatched: 0,
      newlyDiscoveredIds: [],
      deprecatedOrRemovedIds: [],
      integratedLiveCount: db.models.filter(
        (m) => m.providerId === 'google_gemini' && m.isIntegratedInVizra
      ).length,
      durationMs: Date.now() - startedAt,
      errorMessage: 'GEMINI_API_KEY not configured in runtime.',
    };
    appendSyncLogEntry(logEntry);
    return logEntry;
  }

  const res = await fetchJsonWithRetry(
    GEMINI_MODELS_URL,
    { 'x-goog-api-key': geminiKey, Accept: 'application/json' },
    8000,
    2
  );

  if (geminiProvider) {
    geminiProvider.lastSyncedAt = nowIso;
    geminiProvider.lastSyncOutcome = res.ok ? 'success' : 'failed';
    geminiProvider.lastSyncError = res.ok ? null : res.error || 'Gemini models probe failed';
  }
  refreshProviderRuntimeAuthStates(db);
  saveKnowledgeDatabase(db, false);

  const scanned = Array.isArray(res.data?.models) ? res.data.models.length : 0;
  const logEntry: ModelSyncLogEntry = {
    id: `sync-gem-${crypto.randomBytes(4).toString('hex')}`,
    timestamp: nowIso,
    providerId: 'google_gemini',
    triggerSource,
    officialSourceUrl: 'https://generativelanguage.googleapis.com/v1beta/models',
    outcome: res.ok ? 'success' : 'failed',
    totalCatalogScanned: scanned,
    totalFreeOrMatched: db.models.filter(
      (m) => m.providerId === 'google_gemini' && m.isIntegratedInVizra
    ).length,
    newlyDiscoveredIds: [],
    deprecatedOrRemovedIds: [],
    integratedLiveCount: db.models.filter(
      (m) => m.providerId === 'google_gemini' && m.isIntegratedInVizra
    ).length,
    durationMs: Date.now() - startedAt,
    errorMessage: res.ok ? null : res.error || 'Gemini verification probe failed',
  };
  appendSyncLogEntry(logEntry);
  return logEntry;
}

/**
 * Runs complete multi-provider synchronization + data integrity audit safely with concurrency guard.
 */
export async function syncAllProviderCatalogs(
  triggerSource: ModelSyncLogEntry['triggerSource'] = 'admin_manual'
): Promise<{
  alreadyRunning?: boolean;
  openrouter: ModelSyncLogEntry | null;
  groq: ModelSyncLogEntry | null;
  gemini: ModelSyncLogEntry | null;
  integrityCheck: ReturnType<typeof runKnowledgeIntegrityCheck>;
}> {
  if (syncInProgress) {
    return {
      alreadyRunning: true,
      openrouter: null,
      groq: null,
      gemini: null,
      integrityCheck: runKnowledgeIntegrityCheck(),
    };
  }
  syncInProgress = true;
  try {
    const [openrouter, groq, gemini] = await Promise.all([
      syncOpenRouterFreeCatalog(triggerSource),
      syncGroqCatalog(triggerSource),
      syncGeminiVerification(triggerSource),
    ]);
    const integrityCheck = runKnowledgeIntegrityCheck();
    return { openrouter, groq, gemini, integrityCheck };
  } finally {
    syncInProgress = false;
  }
}

/**
 * Starts persistent 6-hour provider sync & daily integrity check intervals when running on a long-lived Node server.
 */
export function startKnowledgeSyncScheduler(): void {
  if (syncSchedulerTimer) return;
  const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
  const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

  // Non-blocking initial sync 5s after server boot (only if OpenRouter catalog hasn't been synced recently)
  setTimeout(() => {
    const db = loadKnowledgeDatabase();
    const orProvider = db.providers.find((p) => p.providerId === 'openrouter');
    const lastSyncMs = orProvider?.lastSyncedAt ? Date.parse(orProvider.lastSyncedAt) : 0;
    if (!lastSyncMs || Date.now() - lastSyncMs > SIX_HOURS_MS) {
      syncAllProviderCatalogs('startup_seed').catch((err) =>
        console.warn('[KnowledgeSync] Startup catalog sync skipped:', err)
      );
    }
  }, 5000).unref?.();

  syncSchedulerTimer = setInterval(() => {
    syncAllProviderCatalogs('background_interval').catch((err) =>
      console.warn('[KnowledgeSync] Scheduled 6h sync warning:', err)
    );
  }, SIX_HOURS_MS);
  syncSchedulerTimer.unref?.();

  integritySchedulerTimer = setInterval(() => {
    try {
      runKnowledgeIntegrityCheck();
    } catch (err) {
      console.warn('[KnowledgeSync] Daily integrity check warning:', err);
    }
  }, TWENTY_FOUR_HOURS_MS);
  integritySchedulerTimer.unref?.();
}
