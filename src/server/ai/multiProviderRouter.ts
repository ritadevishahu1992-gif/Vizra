import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { getGeminiApiKey, getGroqApiKey, getOpenRouterApiKey, getAppUrl } from '../config/envConfig';
import { redactSensitiveOutput } from '../security';
import { classifyUpstreamError, extractUpstreamStatusCode } from '../errorHandler';

export type AIProviderId = 'gemini' | 'groq' | 'openrouter';

export type ReasoningEffortLevel = 'low' | 'medium' | 'high';

export type ModelCapabilityCategory =
  | 'chat'
  | 'reasoning'
  | 'coding'
  | 'vision'
  | 'web_search'
  | 'fast';

export interface DiscoveredAIModel {
  id: string;
  apiModelId: string;
  name: string;
  shortName: string;
  provider: AIProviderId;
  providerLabel: 'Google Gemini' | 'Groq' | 'OpenRouter';
  description: string;
  badge?: string;
  isFree: boolean;
  isDefaultForProvider?: boolean;
  contextLength?: number;
  supportsStreaming: boolean;
  supportsVision: boolean;
  supportsWebSearch: boolean;
  providerConfigured: boolean;
  /** Verified capabilities inferred strictly from provider integration and model metadata */
  capabilities?: ModelCapabilityCategory[];
  inputModalities?: string[];
  outputModalities?: string[];
  /** Admin Control Center governance metadata (populated dynamically from active policy) */
  adminEnabled?: boolean;
  isAdminDefault?: boolean;
  fallbackPriority?: number | null;
  isCustom?: boolean;
}

export interface AdminRoutingPolicy {
  defaultModelId: string;
  defaultProvider: AIProviderId;
  enabledProviders: Record<AIProviderId, boolean>;
  disabledModels: string[];
  customModels: Array<{
    id: string;
    apiModelId: string;
    provider: AIProviderId;
    name: string;
    description?: string;
    contextLength?: number;
    supportsVision?: boolean;
    supportsWebSearch?: boolean;
  }>;
  fallbackModels: Array<{
    provider: AIProviderId;
    modelId: string;
    priority: number;
  }>;
  searchGroundingEnabled: boolean;
  failoverEnabled: boolean;
  failoverOrder: AIProviderId[];
  maxFailoverAttempts: number;
  retryLimit: number;
  requestTimeoutMs: number;
  perAttemptTimeoutMs: number;
}

let activePolicyProvider: (() => AdminRoutingPolicy) | null = null;

/**
 * Connects the Admin Control Center configuration store to the live AI router
 * without introducing circular imports or duplicate routing layers.
 */
export function registerAdminRoutingPolicyProvider(fn: () => AdminRoutingPolicy): void {
  activePolicyProvider = fn;
}

export function getActiveAdminRoutingPolicy(): AdminRoutingPolicy {
  if (activePolicyProvider) {
    try {
      return activePolicyProvider();
    } catch {
      // Safe fallback below
    }
  }
  return {
    defaultModelId: 'omnia-1.0',
    defaultProvider: 'gemini',
    enabledProviders: { gemini: true, groq: true, openrouter: true },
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
  };
}

export function isProviderEnabledByPolicy(provider: AIProviderId): boolean {
  const policy = getActiveAdminRoutingPolicy();
  return policy.enabledProviders?.[provider] !== false;
}

export function isModelDisabledByPolicy(provider: AIProviderId, modelId: string): boolean {
  const policy = getActiveAdminRoutingPolicy();
  const clean = String(modelId || '').trim().toLowerCase();
  if (!clean) return false;
  const fullKey = `${provider}:${clean}`;
  return (policy.disabledModels || []).some((k) => {
    const lk = k.trim().toLowerCase();
    return lk === fullKey || lk === clean;
  });
}

export function deriveModelCapabilities(model: Pick<DiscoveredAIModel, 'id' | 'apiModelId' | 'name' | 'badge' | 'supportsVision' | 'supportsWebSearch'>): {
  capabilities: ModelCapabilityCategory[];
  inputModalities: string[];
  outputModalities: string[];
} {
  const blob = `${model.id} ${model.apiModelId} ${model.name} ${model.badge || ''}`.toLowerCase();
  const caps = new Set<ModelCapabilityCategory>(['chat']);
  if (/\b(r1|qwq|reason|think|hydrogen|o1|o3|deepthink|deepseek-r1|omnia-1\.0)\b/i.test(blob)) {
    caps.add('reasoning');
  }
  if (/\b(coder|code|codestral|qwen.*coder|deepseek-coder|starcoder|devstral)\b/i.test(blob)) {
    caps.add('coding');
  }
  if (model.supportsVision) {
    caps.add('vision');
  }
  if (model.supportsWebSearch) {
    caps.add('web_search');
  }
  if (/\b(flash|instant|fast|lite|mini|nano|8b|3b|7b|gemma2-9b)\b/i.test(blob)) {
    caps.add('fast');
  }
  const inputModalities = model.supportsVision ? ['text', 'image'] : ['text'];
  return {
    capabilities: Array.from(caps),
    inputModalities,
    outputModalities: ['text'],
  };
}

export interface ProviderDiscoverySection {
  provider: AIProviderId;
  label: string;
  configured: boolean;
  defaultModelId: string;
  models: DiscoveredAIModel[];
  lastFetchedAt: string;
  cached: boolean;
  error?: string;
}

export interface MultiProviderCatalogResponse {
  providers: ProviderDiscoverySection[];
  allModels: DiscoveredAIModel[];
  defaultModelId: string;
  defaultOpenRouterModelId: string;
  cachedAt: string;
}

export interface FailoverAttemptRecord {
  provider: AIProviderId;
  providerLabel: string;
  modelId: string;
  modelName: string;
  status?: number;
  reason: string;
  durationMs: number;
}

export interface MultiProviderChatRequest {
  prompt: string;
  systemInstruction: string;
  conversationHistory: Array<{ role: 'user' | 'model' | 'assistant'; content: string }>;
  userParts?: any[];
  attachments?: Array<{
    type: string;
    name?: string;
    previewUrl?: string;
    content?: string;
  }>;
  requestedModel?: string;
  requestedProvider?: AIProviderId;
  reasoningEffort?: ReasoningEffortLevel;
  enableWebSearch?: boolean;
  deepThink?: boolean;
  minorSafeMode?: boolean;
  stream?: boolean;
  timeoutBudgetMs?: number;
  requestId?: string;
  /**
   * When true, if the primary provider fails with a provider-level credential or billing error (401/402),
   * allow failing over to a DIFFERENT configured provider while never retrying the broken provider.
   */
  allowCrossProviderAuthFailover?: boolean;
  geminiClient?: GoogleGenAI | null;
  buildGeminiConfig?: (
    modelId: string,
    opts: {
      systemInstruction: string;
      enableWebSearch: boolean;
      deepThink: boolean;
      minorSafeMode: boolean;
    }
  ) => any;
  onStreamDelta?: (deltaText: string) => void;
  onFailoverSwitch?: (info: {
    fromProvider: AIProviderId;
    fromModelId: string;
    fromModelName: string;
    toProvider: AIProviderId;
    toModelId: string;
    toModelName: string;
    message: string;
    attemptIndex: number;
  }) => void;
  /**
   * Optional test hook for simulating provider responses/failures in automated verification suites
   */
  testAdapterOverride?: (
    candidate: DiscoveredAIModel,
    req: MultiProviderChatRequest
  ) => Promise<{
    text: string;
    rawResponse?: any;
  }>;
}

export interface MultiProviderChatResult {
  ok: boolean;
  text: string;
  provider: AIProviderId;
  providerLabel: 'Google Gemini' | 'Groq' | 'OpenRouter';
  model: string;
  apiModelId: string;
  modelName: string;
  requestedModel: string;
  requestedProvider: AIProviderId;
  failoverUsed: boolean;
  attemptsCount: number;
  failoverHistory: FailoverAttemptRecord[];
  attributionLabel: string;
  rawGeminiResponse?: any;
  streamedAnyDelta: boolean;
  error?: {
    status: number;
    code: string;
    category: string;
    message: string;
    retryable: boolean;
    retryAfterSec?: number;
  };
}

export class ProviderExecutionError extends Error {
  status: number;
  code: string;
  category: string;
  retryable: boolean;
  isSafetyRefusal: boolean;
  retryAfterSec?: number;
  providerLevelFailure: boolean;

  constructor(opts: {
    message: string;
    status: number;
    code: string;
    category: string;
    retryable: boolean;
    isSafetyRefusal?: boolean;
    retryAfterSec?: number;
    providerLevelFailure?: boolean;
  }) {
    super(opts.message);
    this.name = 'ProviderExecutionError';
    this.status = opts.status;
    this.code = opts.code;
    this.category = opts.category;
    this.retryable = opts.retryable;
    this.isSafetyRefusal = Boolean(opts.isSafetyRefusal);
    this.retryAfterSec = opts.retryAfterSec;
    this.providerLevelFailure = Boolean(opts.providerLevelFailure);
  }
}

export interface ProviderHealthEntry {
  provider: AIProviderId;
  status: 'healthy' | 'degraded' | 'auth_error' | 'billing_error' | 'unconfigured';
  successCount: number;
  failureCount: number;
  consecutiveFailures: number;
  lastHttpStatus?: number;
  lastFailureCategory?: string;
  lastSuccessAt?: string;
  lastFailureAt?: string;
  cooldownUntil?: string;
}

interface InternalProviderHealth {
  successCount: number;
  failureCount: number;
  consecutiveFailures: number;
  lastHttpStatus?: number;
  lastFailureCategory?: string;
  lastSuccessAt?: number;
  lastFailureAt?: number;
  cooldownUntil: number;
}

const providerHealthMap: Record<AIProviderId, InternalProviderHealth> = {
  gemini: { successCount: 0, failureCount: 0, consecutiveFailures: 0, cooldownUntil: 0 },
  groq: { successCount: 0, failureCount: 0, consecutiveFailures: 0, cooldownUntil: 0 },
  openrouter: { successCount: 0, failureCount: 0, consecutiveFailures: 0, cooldownUntil: 0 },
};

export function recordProviderOutcome(
  provider: AIProviderId,
  outcome: { ok: true } | { ok: false; status?: number; category?: string }
): void {
  const entry = providerHealthMap[provider];
  if (!entry) return;
  const now = Date.now();
  if (outcome.ok) {
    entry.successCount += 1;
    entry.consecutiveFailures = 0;
    entry.lastSuccessAt = now;
    entry.cooldownUntil = 0;
    return;
  }
  entry.failureCount += 1;
  entry.consecutiveFailures += 1;
  entry.lastFailureAt = now;
  entry.lastHttpStatus = outcome.status;
  entry.lastFailureCategory = outcome.category;
  if (outcome.status === 401 || outcome.status === 402) {
    entry.cooldownUntil = now + 60_000;
  } else if (entry.consecutiveFailures >= 3) {
    entry.cooldownUntil = now + 20_000;
  }
}

export function resetProviderHealthTracker(): void {
  for (const key of ['gemini', 'groq', 'openrouter'] as AIProviderId[]) {
    providerHealthMap[key] = {
      successCount: 0,
      failureCount: 0,
      consecutiveFailures: 0,
      cooldownUntil: 0,
    };
  }
}

export function getProviderHealthSnapshot(overrides?: {
  geminiConfigured?: boolean;
}): Record<AIProviderId, ProviderHealthEntry> {
  const now = Date.now();
  const configuredMap: Record<AIProviderId, boolean> = {
    gemini: overrides?.geminiConfigured ?? Boolean(getGeminiApiKey()),
    groq: Boolean(getGroqApiKey()),
    openrouter: Boolean(getOpenRouterApiKey()),
  };

  const buildEntry = (provider: AIProviderId): ProviderHealthEntry => {
    const raw = providerHealthMap[provider];
    const configured = configuredMap[provider];
    let status: ProviderHealthEntry['status'] = 'healthy';
    if (!configured) {
      status = 'unconfigured';
    } else if (raw.consecutiveFailures > 0 && raw.lastHttpStatus === 401) {
      status = 'auth_error';
    } else if (raw.consecutiveFailures > 0 && raw.lastHttpStatus === 402) {
      status = 'billing_error';
    } else if (raw.cooldownUntil > now || raw.consecutiveFailures >= 3) {
      status = 'degraded';
    }
    return {
      provider,
      status,
      successCount: raw.successCount,
      failureCount: raw.failureCount,
      consecutiveFailures: raw.consecutiveFailures,
      lastHttpStatus: raw.lastHttpStatus,
      lastFailureCategory: raw.lastFailureCategory,
      lastSuccessAt: raw.lastSuccessAt ? new Date(raw.lastSuccessAt).toISOString() : undefined,
      lastFailureAt: raw.lastFailureAt ? new Date(raw.lastFailureAt).toISOString() : undefined,
      cooldownUntil: raw.cooldownUntil > now ? new Date(raw.cooldownUntil).toISOString() : undefined,
    };
  };

  return {
    gemini: buildEntry('gemini'),
    groq: buildEntry('groq'),
    openrouter: buildEntry('openrouter'),
  };
}

/**
 * Structured, zero-secret AI request telemetry record.
 * Never includes API keys, Authorization headers, private user prompts, or PII.
 */
export interface AiRequestTelemetryRecord {
  requestId: string;
  selectedModel: string;
  provider: AIProviderId | 'none';
  requestStartedAt: string;
  responseTimeMs: number;
  httpStatus: number;
  failureCategory: string;
  retryAttempts: number;
  fallbackModel: string | null;
  fallbackProvider: AIProviderId | null;
  finalOutcome: 'success' | 'fallback_success' | 'failed';
}

const MAX_RECENT_AI_TELEMETRY = 100;
const recentAiTelemetryEvents: AiRequestTelemetryRecord[] = [];

export function logAiRequestTelemetry(record: AiRequestTelemetryRecord): void {
  const safeRecord: AiRequestTelemetryRecord = {
    requestId: String(record.requestId || 'unknown').slice(0, 64),
    selectedModel: String(record.selectedModel || 'unknown').slice(0, 120),
    provider: record.provider,
    requestStartedAt: record.requestStartedAt,
    responseTimeMs: Math.max(0, Math.round(record.responseTimeMs)),
    httpStatus: Number.isFinite(record.httpStatus) ? record.httpStatus : 0,
    failureCategory: String(record.failureCategory || 'NONE').slice(0, 64),
    retryAttempts: Math.max(0, Math.round(record.retryAttempts)),
    fallbackModel: record.fallbackModel ? String(record.fallbackModel).slice(0, 120) : null,
    fallbackProvider: record.fallbackProvider || null,
    finalOutcome: record.finalOutcome,
  };

  recentAiTelemetryEvents.push(safeRecord);
  if (recentAiTelemetryEvents.length > MAX_RECENT_AI_TELEMETRY) {
    recentAiTelemetryEvents.shift();
  }

  const logLine = JSON.stringify({
    level: safeRecord.finalOutcome === 'failed' ? 'error' : 'info',
    event: 'vizra_ai_request',
    ...safeRecord,
  });

  if (safeRecord.finalOutcome === 'failed') {
    console.error(logLine);
  } else {
    console.info(logLine);
  }
}

export function getRecentAiDiagnosticEvents(limit = 20): AiRequestTelemetryRecord[] {
  const safeLimit = Math.max(1, Math.min(100, limit));
  return recentAiTelemetryEvents.slice(-safeLimit).reverse();
}

export interface ProviderDiagnosticProbeResult {
  provider: AIProviderId;
  configured: boolean;
  reachable: boolean;
  httpStatus: number | null;
  latencyMs: number;
  failureOrigin: 'none' | 'provider_auth' | 'provider_billing' | 'provider_rate_limit' | 'provider_outage' | 'network_timeout' | 'not_configured';
  detail: string;
}

/**
 * Probes configured upstream AI providers with lightweight metadata/auth requests (never sends prompts
 * and never exposes keys) so operators can immediately isolate Vercel vs OpenRouter vs Groq vs Gemini vs VIZRA backend failures.
 */
export async function runProviderDiagnosticsProbe(): Promise<ProviderDiagnosticProbeResult[]> {
  const results: ProviderDiagnosticProbeResult[] = [];

  const probeEndpoint = async (
    provider: AIProviderId,
    configured: boolean,
    url: string,
    headers: Record<string, string>
  ): Promise<ProviderDiagnosticProbeResult> => {
    if (!configured) {
      return {
        provider,
        configured: false,
        reachable: false,
        httpStatus: null,
        latencyMs: 0,
        failureOrigin: 'not_configured',
        detail: `${provider.toUpperCase()} API key is not set in server environment variables.`,
      };
    }

    const started = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const res = await fetch(url, { method: 'GET', headers, signal: controller.signal });
      clearTimeout(timer);
      const latencyMs = Date.now() - started;

      if (res.ok) {
        return {
          provider,
          configured: true,
          reachable: true,
          httpStatus: res.status,
          latencyMs,
          failureOrigin: 'none',
          detail: `${provider} upstream API responded HTTP ${res.status} in ${latencyMs}ms.`,
        };
      }

      const failureOrigin =
        res.status === 401 || res.status === 403
          ? 'provider_auth'
          : res.status === 402
          ? 'provider_billing'
          : res.status === 429
          ? 'provider_rate_limit'
          : 'provider_outage';

      return {
        provider,
        configured: true,
        reachable: false,
        httpStatus: res.status,
        latencyMs,
        failureOrigin,
        detail: `${provider} upstream API returned HTTP ${res.status} (${failureOrigin}).`,
      };
    } catch (err: any) {
      clearTimeout(timer);
      return {
        provider,
        configured: true,
        reachable: false,
        httpStatus: null,
        latencyMs: Date.now() - started,
        failureOrigin: 'network_timeout',
        detail: `${provider} upstream unreachable (${err?.name === 'AbortError' ? 'timeout' : 'network error'}).`,
      };
    }
  };

  const geminiKey = getGeminiApiKey();
  const groqKey = getGroqApiKey();
  const openRouterKey = getOpenRouterApiKey();

  const [geminiProbe, groqProbe, openRouterProbe] = await Promise.all([
    probeEndpoint(
      'gemini',
      Boolean(geminiKey),
      'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1',
      geminiKey ? { 'x-goog-api-key': geminiKey, Accept: 'application/json' } : {}
    ),
    probeEndpoint(
      'groq',
      Boolean(groqKey),
      `${GROQ_BASE_URL}/models`,
      groqKey ? { Authorization: `Bearer ${groqKey}`, Accept: 'application/json' } : {}
    ),
    probeEndpoint(
      'openrouter',
      Boolean(openRouterKey),
      `${OPENROUTER_BASE_URL}/auth/key`,
      openRouterKey
        ? {
            Authorization: `Bearer ${openRouterKey}`,
            Accept: 'application/json',
            'HTTP-Referer': getAppUrl(),
            'X-Title': 'VIZRA Omnia 1.0',
          }
        : {}
    ),
  ]);

  results.push(geminiProbe, groqProbe, openRouterProbe);
  return results;
}

function parseRetryAfterHeaderSec(headerVal: string | null | undefined): number | undefined {
  if (!headerVal || !headerVal.trim()) return undefined;
  const trimmed = headerVal.trim();
  const asNum = Number(trimmed);
  if (Number.isFinite(asNum) && asNum > 0) {
    return Math.min(60, Math.max(1, Math.ceil(asNum)));
  }
  const asDate = Date.parse(trimmed);
  if (Number.isFinite(asDate)) {
    const diffSec = Math.ceil((asDate - Date.now()) / 1000);
    if (diffSec > 0) return Math.min(60, diffSec);
  }
  return undefined;
}

function computeBackoffWithJitterMs(
  attemptIndex: number,
  retryAfterSec: number | undefined,
  remainingBudgetMs: number
): number {
  const baseMs = Math.min(2000, 250 * Math.pow(2, attemptIndex));
  // Randomized jitter between 60% and 115% of base delay to prevent thundering-herd retry storms
  const jittered = Math.round(baseMs * (0.6 + Math.random() * 0.55));
  const retryAfterMs =
    typeof retryAfterSec === 'number' && retryAfterSec > 0 ? Math.min(4000, retryAfterSec * 1000) : 0;
  const target = Math.max(jittered, retryAfterMs);
  const maxSafeWait = Math.max(150, Math.min(3500, Math.floor(remainingBudgetMs * 0.25)));
  return Math.min(target, maxSafeWait);
}

const GROQ_BASE_URL = 'https://api.groq.com/openai/v1';
const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';

// Cache live model discovery for 7 minutes (within 5–10 min window)
const MODEL_DISCOVERY_CACHE_TTL_MS = 7 * 60 * 1000;

interface CachedModelList {
  models: DiscoveredAIModel[];
  fetchedAt: number;
  error?: string;
}

let openRouterModelsCache: CachedModelList | null = null;
let groqModelsCache: CachedModelList | null = null;

/**
 * Checks whether an OpenRouter pricing field represents strictly free ("0" or 0).
 * Handles strings ("0", "0.0", "0.00") and numbers (0).
 * Rejects negative values like "-1" (dynamic pricing) or positive numbers.
 */
export function isZeroPricingValue(val: unknown): boolean {
  if (val === 0) return true;
  if (typeof val === 'number') {
    return Number.isFinite(val) && val === 0;
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return false;
    return /^0(\.0+)?$/.test(trimmed);
  }
  return false;
}

/**
 * Validates and filters raw OpenRouter model objects to return ONLY valid, free chat models
 * satisfying at least one of the 3 required conditions:
 * 1. Model ID ends with ":free"
 * 2. pricing.prompt === "0" AND pricing.completion === "0" (string or number)
 * 3. Model ID === "openrouter/free"
 */
export function filterAndValidateOpenRouterFreeModels(
  rawModels: unknown[],
  providerConfigured: boolean
): DiscoveredAIModel[] {
  if (!Array.isArray(rawModels)) return [];

  const seenIds = new Set<string>();
  const validModels: DiscoveredAIModel[] = [];

  for (const item of rawModels) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, any>;

    const rawId = typeof rec.id === 'string' ? rec.id.trim() : '';
    if (!rawId || rawId.length < 3) continue;

    // Exclude malformed IDs (whitespace, HTML brackets, or internal tilde alias prefixes)
    if (/[\s<>]/.test(rawId) || rawId.startsWith('~')) continue;

    // Exclude explicitly disabled or unavailable records
    if (rec.disabled === true || rec.unavailable === true || rec.deprecated === true) continue;

    // Exclude audio/music/TTS/embedding/moderation models that do not perform standard chat completions
    if (/(lyria|whisper|tts|orpheus|embed|moderation|safeguard|prompt-guard|llama-guard|rerank)/i.test(rawId)) continue;
    const outputModalities = Array.isArray(rec.architecture?.output_modalities)
      ? rec.architecture.output_modalities
      : null;
    if (outputModalities && outputModalities.length > 0 && !outputModalities.includes('text')) {
      continue;
    }

    const isOpenRouterFreeRouter = rawId === 'openrouter/free';
    const endsWithFreeSuffix = rawId.toLowerCase().endsWith(':free');
    const promptZero = isZeroPricingValue(rec.pricing?.prompt);
    const completionZero = isZeroPricingValue(rec.pricing?.completion);
    const hasZeroPromptAndCompletion = promptZero && completionZero;

    // Must satisfy at least one of the 3 free conditions
    if (!isOpenRouterFreeRouter && !endsWithFreeSuffix && !hasZeroPromptAndCompletion) {
      continue;
    }

    // If not openrouter/free, ensure pricing doesn't explicitly charge positive cost
    if (!isOpenRouterFreeRouter && rec.pricing) {
      const pNum = Number(rec.pricing.prompt);
      const cNum = Number(rec.pricing.completion);
      if ((Number.isFinite(pNum) && pNum > 0) || (Number.isFinite(cNum) && cNum > 0)) {
        continue;
      }
    }

    const dedupeKey = rawId.toLowerCase();
    if (seenIds.has(dedupeKey)) continue;
    seenIds.add(dedupeKey);

    const rawName =
      typeof rec.name === 'string' && rec.name.trim().length > 0
        ? rec.name.trim()
        : isOpenRouterFreeRouter
        ? 'OpenRouter Free Router'
        : rawId;

    const cleanShortName = rawName
      .replace(/\s*\(free\)\s*$/i, '')
      .replace(/^[A-Za-z0-9_.-]+:\s*/, '')
      .trim() || rawName;

    const inputModalities = Array.isArray(rec.architecture?.input_modalities)
      ? rec.architecture.input_modalities
      : [];
    const supportsVision =
      inputModalities.includes('image') ||
      /\b(vl|vision|omni|gemma-4|gemini|pixtral|qwen2\.5-vl)\b/i.test(rawId);

    const contextLength =
      typeof rec.context_length === 'number' && Number.isFinite(rec.context_length)
        ? rec.context_length
        : 128000;

    validModels.push({
      id: rawId,
      apiModelId: rawId,
      name: isOpenRouterFreeRouter ? 'OpenRouter Auto Free (openrouter/free)' : rawName,
      shortName: isOpenRouterFreeRouter ? 'OpenRouter Free' : cleanShortName,
      provider: 'openrouter',
      providerLabel: 'OpenRouter',
      description:
        typeof rec.description === 'string' && rec.description.trim()
          ? rec.description.trim().slice(0, 140)
          : isOpenRouterFreeRouter
          ? 'Automatic router across high-availability free OpenRouter frontier models.'
          : `Free OpenRouter model (${Math.round(contextLength / 1024)}K context).`,
      badge: 'FREE',
      isFree: true,
      isDefaultForProvider: isOpenRouterFreeRouter,
      contextLength,
      supportsStreaming: true,
      supportsVision,
      supportsWebSearch: false,
      providerConfigured,
    });
  }

  // Sort so "openrouter/free" is always first (default OpenRouter model), followed by well-known models
  validModels.sort((a, b) => {
    if (a.id === 'openrouter/free') return -1;
    if (b.id === 'openrouter/free') return 1;
    return a.name.localeCompare(b.name);
  });

  return validModels;
}

/**
 * Formats a raw Groq model ID into a clean human-readable title.
 */
function formatGroqModelName(modelId: string): { name: string; shortName: string; badge: string } {
  const lower = modelId.toLowerCase();
  if (lower === 'llama-3.3-70b-versatile') {
    return { name: 'Llama 3.3 70B Versatile', shortName: 'Llama 3.3 70B', badge: 'Versatile' };
  }
  if (lower === 'llama-3.1-8b-instant') {
    return { name: 'Llama 3.1 8B Instant', shortName: 'Llama 3.1 8B', badge: 'Instant' };
  }
  if (lower === 'openai/gpt-oss-120b') {
    return { name: 'GPT-OSS 120B', shortName: 'GPT-OSS 120B', badge: 'Flagship' };
  }
  if (lower === 'openai/gpt-oss-20b') {
    return { name: 'GPT-OSS 20B', shortName: 'GPT-OSS 20B', badge: 'Fast' };
  }
  if (lower === 'qwen/qwen3.8-27b' || lower.startsWith('qwen/qwen3')) {
    const versionPart = modelId.split('/')[1]?.replace(/^qwen/i, 'Qwen ').replace(/-/g, ' ').toUpperCase() || 'Qwen 3';
    return { name: versionPart.replace(/^QWEN\s*/i, 'Qwen '), shortName: versionPart.replace(/^QWEN\s*/i, 'Qwen ').slice(0, 22), badge: 'Reasoning' };
  }
  if (lower === 'deepseek-r1-distill-llama-70b') {
    return { name: 'DeepSeek R1 Distill Llama 70B', shortName: 'DeepSeek R1 70B', badge: 'Reasoning' };
  }
  if (lower === 'qwen-qwq-32b' || lower === 'qwen/qwq-32b') {
    return { name: 'Qwen QwQ 32B Reasoning', shortName: 'Qwen QwQ 32B', badge: 'Reasoning' };
  }
  if (lower === 'gemma2-9b-it') {
    return { name: 'Gemma 2 9B Instruct', shortName: 'Gemma 2 9B', badge: 'Fast' };
  }
  if (lower === 'mixtral-8x7b-32768') {
    return { name: 'Mixtral 8x7B 32K', shortName: 'Mixtral 8x7B', badge: 'MoE' };
  }
  if (lower.includes('llama-4-scout')) {
    return { name: 'Llama 4 Scout 17B', shortName: 'Llama 4 Scout', badge: 'Multimodal' };
  }
  if (lower.includes('llama-4-maverick')) {
    return { name: 'Llama 4 Maverick 17B', shortName: 'Llama 4 Maverick', badge: 'Multimodal' };
  }
  if (lower.includes('kimi-k2')) {
    return { name: 'Kimi K2 Instruct', shortName: 'Kimi K2', badge: 'Frontier' };
  }
  const stripped = modelId.includes('/') ? modelId.split('/').slice(1).join(' ') : modelId;
  const readable = stripped
    .split(/[-_/]+/)
    .map((part) => (part.length <= 4 && /\d/.test(part) ? part.toUpperCase() : part.charAt(0).toUpperCase() + part.slice(1)))
    .join(' ');
  return { name: readable, shortName: readable.slice(0, 22), badge: 'LPU Fast' };
}

const GROQ_PREFERRED_RANK: Record<string, number> = {
  'llama-3.3-70b-versatile': 1,
  'openai/gpt-oss-120b': 2,
  'qwen/qwen3.8-27b': 3,
  'openai/gpt-oss-20b': 4,
  'llama-3.1-8b-instant': 5,
  'deepseek-r1-distill-llama-70b': 6,
  'qwen/qwq-32b': 7,
  'qwen-qwq-32b': 8,
};

/**
 * Checks whether a slash-prefixed model ID belongs to Groq's hosted catalog
 * (e.g. openai/gpt-oss-120b, qwen/qwen3.8-27b, meta-llama/* without :free).
 */
export function isLikelyGroqModelId(modelId: string): boolean {
  const lower = modelId.trim().toLowerCase();
  if (!lower || lower.endsWith(':free') || lower === 'openrouter/free') return false;
  return (
    /^(llama-|deepseek-|qwen-|gemma2-|mixtral-)/i.test(lower) ||
    /^(openai\/gpt-oss-|qwen\/qwen|qwen\/qwq|meta-llama\/|moonshotai\/)/i.test(lower)
  );
}

/**
 * Filters raw Groq /openai/v1/models records to exclude non-chat models
 * (Whisper, Orpheus TTS, PlayAI TTS, Safeguard / Prompt-Guard classifiers, Embeddings).
 */
export function filterAndValidateGroqModels(
  rawModels: unknown[],
  providerConfigured: boolean
): DiscoveredAIModel[] {
  if (!Array.isArray(rawModels)) return [];
  const seen = new Set<string>();
  const valid: DiscoveredAIModel[] = [];

  for (const item of rawModels) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, any>;
    const rawId = typeof rec.id === 'string' ? rec.id.trim() : '';
    if (!rawId || /[\s<>]/.test(rawId)) continue;
    if (rec.active === false) continue;

    // Exclude audio transcription, TTS (Orpheus, PlayAI), safety guard/safeguard classifiers, and embedding models
    if (
      /(whisper|tts|playai|orpheus|canopylabs|safeguard|prompt-guard|llama-guard|guard|embed|allam|speech|audio|transcrib|rerank|moderation)/i.test(
        rawId
      )
    ) {
      continue;
    }

    const key = rawId.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const formatted = formatGroqModelName(rawId);
    const contextLength =
      typeof rec.context_window === 'number' && Number.isFinite(rec.context_window)
        ? rec.context_window
        : 131072;
    const supportsVision = /\b(vision|scout|maverick)\b/i.test(rawId);

    valid.push({
      id: rawId,
      apiModelId: rawId,
      name: formatted.name,
      shortName: formatted.shortName,
      provider: 'groq',
      providerLabel: 'Groq',
      description: `Ultra-low-latency Groq LPU inference (${Math.round(contextLength / 1024)}K context).`,
      badge: formatted.badge,
      isFree: false,
      isDefaultForProvider: false,
      contextLength,
      supportsStreaming: true,
      supportsVision,
      supportsWebSearch: false,
      providerConfigured,
    });
  }

  valid.sort((a, b) => {
    const rankA = GROQ_PREFERRED_RANK[a.id.toLowerCase()] ?? 99;
    const rankB = GROQ_PREFERRED_RANK[b.id.toLowerCase()] ?? 99;
    if (rankA !== rankB) return rankA - rankB;
    return a.name.localeCompare(b.name);
  });

  if (valid.length > 0) {
    valid[0].isDefaultForProvider = true;
  }

  return valid;
}

const DEFAULT_GROQ_PRODUCTION_MINT_RECORDS = [
  { id: 'llama-3.3-70b-versatile', context_window: 131072, active: true },
  { id: 'llama-3.1-8b-instant', context_window: 131072, active: true },
  { id: 'deepseek-r1-distill-llama-70b', context_window: 131072, active: true },
  { id: 'qwen-qwq-32b', context_window: 131072, active: true },
  { id: 'gemma2-9b-it', context_window: 8192, active: true },
];

export function getGeminiModelsCatalog(geminiConfigured: boolean): DiscoveredAIModel[] {
  return [
    {
      id: 'omnia-1.0',
      apiModelId: 'gemini-4-hydrogen',
      name: 'Omnia 1.0',
      shortName: 'Omnia 1.0',
      provider: 'gemini',
      providerLabel: 'Google Gemini',
      description: 'Flagship Omnia multimodal reasoning, search grounding, and creative synthesis.',
      badge: 'Flagship',
      isFree: false,
      isDefaultForProvider: true,
      contextLength: 1048576,
      supportsStreaming: true,
      supportsVision: true,
      supportsWebSearch: true,
      providerConfigured: geminiConfigured,
    },
    {
      id: 'gemini-4-hydrogen',
      apiModelId: 'gemini-4-hydrogen',
      name: 'Gemini 4 Hydrogen',
      shortName: 'Gemini 4 Hydrogen',
      provider: 'gemini',
      providerLabel: 'Google Gemini',
      description: 'High-efficiency frontier multimodal model with configurable thinking depth.',
      badge: 'Reasoning',
      isFree: false,
      contextLength: 1048576,
      supportsStreaming: true,
      supportsVision: true,
      supportsWebSearch: true,
      providerConfigured: geminiConfigured,
    },
    {
      id: 'gemini-3.1-flash-lite',
      apiModelId: 'gemini-3.1-flash-lite',
      name: 'Gemini 3.1 Flash Lite',
      shortName: 'Gemini 3.1 Flash',
      provider: 'gemini',
      providerLabel: 'Google Gemini',
      description: 'Ultra-fast conversational generation and low-latency task execution.',
      badge: 'Fast',
      isFree: false,
      contextLength: 1048576,
      supportsStreaming: true,
      supportsVision: true,
      supportsWebSearch: true,
      providerConfigured: geminiConfigured,
    },
    {
      id: 'omnia-creative',
      apiModelId: 'gemini-4-hydrogen',
      name: 'Omnia Creative',
      shortName: 'Omnia Creative',
      provider: 'gemini',
      providerLabel: 'Google Gemini',
      description: 'Tuned for kinetic motion direction, scripts, and visual shader systems.',
      badge: 'Generative',
      isFree: false,
      contextLength: 1048576,
      supportsStreaming: true,
      supportsVision: true,
      supportsWebSearch: true,
      providerConfigured: geminiConfigured,
    },
    {
      id: 'omnia-fast',
      apiModelId: 'gemini-3.1-flash-lite',
      name: 'Omnia Fast',
      shortName: 'Omnia Fast',
      provider: 'gemini',
      providerLabel: 'Google Gemini',
      description: 'Instant prompt ideation and rapid multi-turn chat iterations.',
      badge: 'Low Latency',
      isFree: false,
      contextLength: 1048576,
      supportsStreaming: true,
      supportsVision: true,
      supportsWebSearch: true,
      providerConfigured: geminiConfigured,
    },
  ];
}

/**
 * Discovers live Groq models from https://api.groq.com/openai/v1/models when GROQ_API_KEY is present,
 * with a 7-minute cache and force-refresh option.
 */
export async function discoverGroqModels(forceRefresh = false): Promise<{
  models: DiscoveredAIModel[];
  cached: boolean;
  fetchedAt: number;
  error?: string;
}> {
  const groqKey = getGroqApiKey();
  const configured = Boolean(groqKey);
  const now = Date.now();

  if (
    !forceRefresh &&
    groqModelsCache &&
    now - groqModelsCache.fetchedAt < MODEL_DISCOVERY_CACHE_TTL_MS &&
    groqModelsCache.models.length > 0
  ) {
    return {
      models: groqModelsCache.models.map((m) => ({ ...m, providerConfigured: configured })),
      cached: true,
      fetchedAt: groqModelsCache.fetchedAt,
      error: groqModelsCache.error,
    };
  }

  if (!groqKey) {
    const fallbackCatalog = filterAndValidateGroqModels(DEFAULT_GROQ_PRODUCTION_MINT_RECORDS, false);
    return {
      models: fallbackCatalog,
      cached: false,
      fetchedAt: now,
      error: 'GROQ_API_KEY is not configured on the server. Set GROQ_API_KEY to enable live Groq LPU inference.',
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${GROQ_BASE_URL}/models`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${groqKey}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!res.ok) {
      const errMsg = `Groq models endpoint returned HTTP ${res.status}`;
      const fallback =
        groqModelsCache?.models.length
          ? groqModelsCache.models
          : filterAndValidateGroqModels(DEFAULT_GROQ_PRODUCTION_MINT_RECORDS, configured);
      return {
        models: fallback,
        cached: Boolean(groqModelsCache),
        fetchedAt: now,
        error: errMsg,
      };
    }

    const payload = (await res.json()) as { data?: unknown[] };
    const discovered = filterAndValidateGroqModels(payload?.data || [], true);
    const finalModels =
      discovered.length > 0
        ? discovered
        : filterAndValidateGroqModels(DEFAULT_GROQ_PRODUCTION_MINT_RECORDS, true);

    groqModelsCache = {
      models: finalModels,
      fetchedAt: now,
    };

    return {
      models: finalModels,
      cached: false,
      fetchedAt: now,
    };
  } catch (err: any) {
    clearTimeout(timeout);
    const fallback =
      groqModelsCache?.models.length
        ? groqModelsCache.models
        : filterAndValidateGroqModels(DEFAULT_GROQ_PRODUCTION_MINT_RECORDS, configured);
    return {
      models: fallback,
      cached: Boolean(groqModelsCache),
      fetchedAt: now,
      error: `Unable to reach Groq models API (${err?.name === 'AbortError' ? 'timeout' : 'network error'}).`,
    };
  }
}

/**
 * Discovers live OpenRouter free models from GET https://openrouter.ai/api/v1/models
 * Never hardcodes the available model list. Cached for 7 minutes with force-refresh support.
 */
export async function discoverOpenRouterFreeModels(forceRefresh = false): Promise<{
  models: DiscoveredAIModel[];
  cached: boolean;
  fetchedAt: number;
  error?: string;
}> {
  const openRouterKey = getOpenRouterApiKey();
  const configured = Boolean(openRouterKey);
  const now = Date.now();

  if (
    !forceRefresh &&
    openRouterModelsCache &&
    now - openRouterModelsCache.fetchedAt < MODEL_DISCOVERY_CACHE_TTL_MS &&
    openRouterModelsCache.models.length > 0
  ) {
    return {
      models: openRouterModelsCache.models.map((m) => ({ ...m, providerConfigured: configured })),
      cached: true,
      fetchedAt: openRouterModelsCache.fetchedAt,
      error: openRouterModelsCache.error,
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'HTTP-Referer': getAppUrl(),
      'X-Title': 'VIZRA Omnia 1.0',
    };
    if (openRouterKey) {
      headers.Authorization = `Bearer ${openRouterKey}`;
    }

    const res = await fetch(`${OPENROUTER_BASE_URL}/models`, {
      method: 'GET',
      headers,
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!res.ok) {
      const errMsg = `OpenRouter models API returned HTTP ${res.status}.`;
      if (openRouterModelsCache && openRouterModelsCache.models.length > 0) {
        return {
          models: openRouterModelsCache.models.map((m) => ({ ...m, providerConfigured: configured })),
          cached: true,
          fetchedAt: openRouterModelsCache.fetchedAt,
          error: errMsg,
        };
      }
      return {
        models: [],
        cached: false,
        fetchedAt: now,
        error: errMsg,
      };
    }

    const payload = (await res.json()) as { data?: unknown[] };
    const freeModels = filterAndValidateOpenRouterFreeModels(payload?.data || [], configured);

    openRouterModelsCache = {
      models: freeModels,
      fetchedAt: now,
    };

    return {
      models: freeModels,
      cached: false,
      fetchedAt: now,
    };
  } catch (err: any) {
    clearTimeout(timeout);
    const errMsg = `Failed to fetch live OpenRouter models (${err?.name === 'AbortError' ? 'timeout' : 'network error'}).`;
    if (openRouterModelsCache && openRouterModelsCache.models.length > 0) {
      return {
        models: openRouterModelsCache.models.map((m) => ({ ...m, providerConfigured: configured })),
        cached: true,
        fetchedAt: openRouterModelsCache.fetchedAt,
        error: errMsg,
      };
    }
    return {
      models: [],
      cached: false,
      fetchedAt: now,
      error: errMsg,
    };
  }
}

/**
 * Aggregates all 3 providers (Google Gemini, Groq, OpenRouter — Free Models)
 * into a unified catalog for the chat header and composer model selector.
 */
export async function getMultiProviderModelCatalog(options?: {
  forceRefresh?: boolean;
  geminiClientOverride?: GoogleGenAI | null;
  /** When true (admin console), returns disabled providers/models with governance metadata. */
  includeDisabled?: boolean;
}): Promise<MultiProviderCatalogResponse> {
  const forceRefresh = Boolean(options?.forceRefresh);
  const includeDisabled = Boolean(options?.includeDisabled);
  const policy = getActiveAdminRoutingPolicy();
  const geminiConfigured = Boolean(options?.geminiClientOverride || getGeminiApiKey());
  const groqConfigured = Boolean(getGroqApiKey());
  const openRouterConfigured = Boolean(getOpenRouterApiKey());

  const [groqResult, openRouterResult] = await Promise.all([
    discoverGroqModels(forceRefresh),
    discoverOpenRouterFreeModels(forceRefresh),
  ]);

  const enrichModel = (m: DiscoveredAIModel, isCustom = false): DiscoveredAIModel => {
    const capInfo = deriveModelCapabilities(m);
    const providerEnabled = policy.enabledProviders?.[m.provider] !== false;
    const modelDisabled = isModelDisabledByPolicy(m.provider, m.id) || isModelDisabledByPolicy(m.provider, m.apiModelId);
    const fbSlot = (policy.fallbackModels || []).find(
      (s) => s.provider === m.provider && s.modelId.toLowerCase() === m.id.toLowerCase()
    );
    return {
      ...m,
      supportsWebSearch: m.supportsWebSearch && policy.searchGroundingEnabled,
      capabilities: capInfo.capabilities,
      inputModalities: capInfo.inputModalities,
      outputModalities: capInfo.outputModalities,
      adminEnabled: providerEnabled && !modelDisabled,
      isAdminDefault:
        policy.defaultProvider === m.provider &&
        policy.defaultModelId.toLowerCase() === m.id.toLowerCase(),
      fallbackPriority: fbSlot ? fbSlot.priority : null,
      isCustom: isCustom || Boolean(m.isCustom),
    };
  };

  const mergeCustomForProvider = (
    provider: AIProviderId,
    base: DiscoveredAIModel[],
    configured: boolean
  ): DiscoveredAIModel[] => {
    const seen = new Set(base.map((m) => m.id.toLowerCase()));
    const providerLabel: 'Google Gemini' | 'Groq' | 'OpenRouter' =
      provider === 'groq' ? 'Groq' : provider === 'openrouter' ? 'OpenRouter' : 'Google Gemini';
    const extras: DiscoveredAIModel[] = [];
    for (const c of policy.customModels || []) {
      if (c.provider !== provider || seen.has(c.id.toLowerCase())) continue;
      seen.add(c.id.toLowerCase());
      extras.push({
        id: c.id,
        apiModelId: c.apiModelId || c.id,
        name: c.name || c.id,
        shortName: c.name || c.id,
        provider,
        providerLabel,
        description: c.description || `Admin-registered ${providerLabel} model.`,
        badge: 'Custom',
        isFree: provider === 'openrouter' && c.id.endsWith(':free'),
        contextLength: c.contextLength,
        supportsStreaming: true,
        supportsVision: Boolean(c.supportsVision),
        supportsWebSearch: Boolean(provider === 'gemini' && c.supportsWebSearch !== false),
        providerConfigured: configured,
        isCustom: true,
      });
    }
    const merged = [...base.map((m) => enrichModel(m, false)), ...extras.map((m) => enrichModel(m, true))];
    return includeDisabled ? merged : merged.filter((m) => m.adminEnabled !== false);
  };

  const geminiModels = mergeCustomForProvider('gemini', getGeminiModelsCatalog(geminiConfigured), geminiConfigured);
  const groqModels = mergeCustomForProvider('groq', groqResult.models, groqConfigured);
  const openRouterModels = mergeCustomForProvider('openrouter', openRouterResult.models, openRouterConfigured);

  const openRouterDefault =
    openRouterModels.find((m) => m.id === 'openrouter/free')?.id ||
    openRouterModels[0]?.id ||
    'openrouter/free';

  const groqDefault =
    groqModels.find((m) => m.isDefaultForProvider)?.id ||
    groqModels[0]?.id ||
    'llama-3.3-70b-versatile';

  const providers: ProviderDiscoverySection[] = [
    {
      provider: 'gemini',
      label: 'Google Gemini',
      configured: geminiConfigured,
      defaultModelId: 'omnia-1.0',
      models: geminiModels,
      lastFetchedAt: new Date().toISOString(),
      cached: false,
    },
    {
      provider: 'groq',
      label: 'Groq',
      configured: groqConfigured,
      defaultModelId: groqDefault,
      models: groqModels,
      lastFetchedAt: new Date(groqResult.fetchedAt).toISOString(),
      cached: groqResult.cached,
      error: groqResult.error,
    },
    {
      provider: 'openrouter',
      label: 'OpenRouter — Free Models',
      configured: openRouterConfigured,
      defaultModelId: openRouterDefault,
      models: openRouterModels,
      lastFetchedAt: new Date(openRouterResult.fetchedAt).toISOString(),
      cached: openRouterResult.cached,
      error: openRouterResult.error,
    },
  ];

  const allModels = [...geminiModels, ...groqModels, ...openRouterModels];
  const activeDefault =
    allModels.find(
      (m) =>
        m.provider === policy.defaultProvider &&
        m.id.toLowerCase() === policy.defaultModelId.toLowerCase() &&
        m.adminEnabled !== false
    )?.id ||
    allModels[0]?.id ||
    policy.defaultModelId ||
    'omnia-1.0';

  return {
    providers,
    allModels,
    defaultModelId: activeDefault,
    defaultOpenRouterModelId: openRouterDefault,
    cachedAt: new Date().toISOString(),
  };
}

/**
 * Resolves a requested model ID (and optional provider hint) to its canonical DiscoveredAIModel record.
 */
export function resolveRequestedModel(
  catalog: MultiProviderCatalogResponse,
  requestedModelId?: string,
  requestedProvider?: AIProviderId
): DiscoveredAIModel {
  const cleanId = typeof requestedModelId === 'string' ? requestedModelId.trim() : '';

  if (cleanId) {
    // 1. Exact match by provider + id
    if (requestedProvider) {
      const exactWithProvider = catalog.allModels.find(
        (m) =>
          m.provider === requestedProvider &&
          (m.id.toLowerCase() === cleanId.toLowerCase() ||
            m.apiModelId.toLowerCase() === cleanId.toLowerCase())
      );
      if (exactWithProvider) return exactWithProvider;
    }

    // 2. Exact match across all models
    const exactMatch = catalog.allModels.find(
      (m) =>
        m.id.toLowerCase() === cleanId.toLowerCase() ||
        m.apiModelId.toLowerCase() === cleanId.toLowerCase()
    );
    if (exactMatch) return exactMatch;

    // 3. Explicit Groq provider OR known Groq model family (checked BEFORE generic "/" OpenRouter heuristic)
    if (requestedProvider === 'groq' || (!requestedProvider && isLikelyGroqModelId(cleanId))) {
      const formatted = formatGroqModelName(cleanId);
      return {
        id: cleanId,
        apiModelId: cleanId,
        name: formatted.name,
        shortName: formatted.shortName,
        provider: 'groq',
        providerLabel: 'Groq',
        description: 'Groq LPU chat completion model.',
        badge: formatted.badge,
        isFree: false,
        supportsStreaming: true,
        supportsVision: /\b(vision|scout|maverick)\b/i.test(cleanId),
        supportsWebSearch: false,
        providerConfigured: Boolean(getGroqApiKey()),
      };
    }

    // 4. OpenRouter free model ID (explicit provider, "openrouter/free", ":free", or remaining slash IDs)
    if (requestedProvider === 'openrouter' || cleanId === 'openrouter/free' || cleanId.endsWith(':free') || cleanId.includes('/')) {
      return {
        id: cleanId,
        apiModelId: cleanId,
        name: cleanId === 'openrouter/free' ? 'OpenRouter Auto Free (openrouter/free)' : cleanId,
        shortName: cleanId === 'openrouter/free' ? 'OpenRouter Free' : cleanId.split('/').pop() || cleanId,
        provider: 'openrouter',
        providerLabel: 'OpenRouter',
        description: 'OpenRouter free chat completion model.',
        badge: 'FREE',
        isFree: true,
        supportsStreaming: true,
        supportsVision: false,
        supportsWebSearch: false,
        providerConfigured: Boolean(getOpenRouterApiKey()),
      };
    }
  }

  return catalog.allModels[0];
}

/**
 * Builds the dynamic failover candidate queue strictly obeying Section 11 priority:
 * 1. User-selected model (first attempt).
 * 2. Another available model from the same provider.
 * 3. Groq models.
 * 4. OpenRouter free models.
 * 5. Gemini as the final fallback, if configured and available.
 *
 * Caps total alternative attempts to max 3 (so 1 primary + 3 failover alternatives = 4 total).
 */
export function buildFailoverCandidateChain(
  primary: DiscoveredAIModel,
  catalog: MultiProviderCatalogResponse,
  maxAlternativeAttempts?: number,
  allowUnconfiguredForTesting = false
): DiscoveredAIModel[] {
  const policy = getActiveAdminRoutingPolicy();
  const effectiveMaxAlt =
    typeof maxAlternativeAttempts === 'number'
      ? maxAlternativeAttempts
      : policy.failoverEnabled
        ? Math.max(0, Math.min(5, policy.maxFailoverAttempts))
        : 0;

  const chain: DiscoveredAIModel[] = [primary];
  const seenKeys = new Set<string>([`${primary.provider}:${primary.apiModelId.toLowerCase()}`]);

  if (!policy.failoverEnabled || effectiveMaxAlt <= 0) {
    return chain;
  }

  const isEligibleByPolicy = (candidate: DiscoveredAIModel): boolean => {
    if (policy.enabledProviders?.[candidate.provider] === false) return false;
    if (isModelDisabledByPolicy(candidate.provider, candidate.id)) return false;
    if (isModelDisabledByPolicy(candidate.provider, candidate.apiModelId)) return false;
    return true;
  };

  const tryAddCandidate = (
    candidate: DiscoveredAIModel | undefined,
    isSameProviderAsPrimary = false
  ) => {
    if (!candidate) return;
    if (chain.length >= 1 + effectiveMaxAlt) return;
    if (!isEligibleByPolicy(candidate)) return;
    const key = `${candidate.provider}:${candidate.apiModelId.toLowerCase()}`;
    if (seenKeys.has(key)) return;
    if (!allowUnconfiguredForTesting && !isSameProviderAsPrimary && !candidate.providerConfigured) {
      return;
    }
    seenKeys.add(key);
    chain.push(candidate);
  };

  // Priority A: Explicitly admin-configured fallback model slots (ordered by priority)
  const sortedSlots = [...(policy.fallbackModels || [])].sort((a, b) => a.priority - b.priority);
  for (const slot of sortedSlots) {
    const match = catalog.allModels.find(
      (m) =>
        m.provider === slot.provider &&
        (m.id.toLowerCase() === slot.modelId.toLowerCase() ||
          m.apiModelId.toLowerCase() === slot.modelId.toLowerCase())
    );
    tryAddCandidate(match, match?.provider === primary.provider);
  }

  // Priority B: Another enabled model from the same provider
  const sameProviderSection = catalog.providers.find((p) => p.provider === primary.provider);
  if (sameProviderSection && policy.enabledProviders?.[primary.provider] !== false) {
    const sameProviderAlt = sameProviderSection.models.find(
      (m) =>
        m.apiModelId.toLowerCase() !== primary.apiModelId.toLowerCase() &&
        isEligibleByPolicy(m)
    );
    tryAddCandidate(sameProviderAlt, true);
  }

  // Priority C: Admin-configured failover provider order (defaults to gemini -> groq -> openrouter)
  const orderedProviders: AIProviderId[] =
    Array.isArray(policy.failoverOrder) && policy.failoverOrder.length > 0
      ? policy.failoverOrder
      : ['groq', 'openrouter', 'gemini'];

  for (const providerId of orderedProviders) {
    if (policy.enabledProviders?.[providerId] === false) continue;
    const section = catalog.providers.find((p) => p.provider === providerId);
    if (!section || (!section.configured && !allowUnconfiguredForTesting)) continue;
    if (providerId === 'openrouter') {
      const orFree = section.models.find((m) => m.id === 'openrouter/free');
      tryAddCandidate(orFree);
    }
    if (providerId === 'gemini') {
      const flashLite = section.models.find((m) => m.apiModelId === 'gemini-3.1-flash-lite');
      const hydrogen = section.models.find((m) => m.apiModelId === 'gemini-4-hydrogen');
      tryAddCandidate(flashLite);
      tryAddCandidate(hydrogen);
    }
    for (const model of section.models.slice(0, 2)) {
      tryAddCandidate(model);
    }
  }

  return chain;
}

/**
 * Classifies whether an error from a provider should trigger automatic failover to the next model.
 *
 * Trigger failover for:
 * - HTTP 429 rate limit
 * - HTTP 500, 502, 503, 504
 * - Provider unavailable / Model unavailable (404, 524, 529)
 * - Connection timeout / Temporary network errors
 * - Provider-side capacity errors
 *
 * Do NOT automatically retry / failover for:
 * - Invalid user input (400 bad request)
 * - Authentication failures (401)
 * - Permission errors (403)
 * - Safety refusals / Content policy blocks
 */
export function shouldTriggerModelFailover(err: any): {
  shouldFailover: boolean;
  status: number;
  category: string;
  reason: string;
  providerLevelFailure?: boolean;
  retryAfterSec?: number;
} {
  if (err instanceof ProviderExecutionError) {
    if (err.isSafetyRefusal) {
      return {
        shouldFailover: false,
        status: err.status || 400,
        category: 'SAFETY_REFUSAL',
        reason: err.message,
      };
    }
    if (err.status === 400 || err.status === 401 || err.status === 403) {
      return {
        shouldFailover: false,
        status: err.status,
        category:
          err.category ||
          (err.status === 401
            ? 'PROVIDER_AUTH_FAILURE'
            : err.status === 403
            ? 'INSUFFICIENT_PERMISSIONS'
            : 'INVALID_REQUEST'),
        reason: err.message,
        providerLevelFailure: err.providerLevelFailure || err.status === 401,
      };
    }
    if (err.status === 402) {
      return {
        shouldFailover: true,
        status: 402,
        category: 'PAYMENT_REQUIRED',
        reason: err.message,
        providerLevelFailure: true,
      };
    }
    return {
      shouldFailover: err.retryable,
      status: err.status || 503,
      category: err.category || 'MODEL_UNAVAILABLE',
      reason: err.message,
      providerLevelFailure: err.providerLevelFailure,
      retryAfterSec: err.retryAfterSec,
    };
  }

  const msg = String(err?.message || err || '');
  const lower = msg.toLowerCase();

  // Safety or content policy refusal check
  if (
    lower.includes('content_policy') ||
    lower.includes('safety_refusal') ||
    lower.includes('blocked by safety')
  ) {
    return {
      shouldFailover: false,
      status: 400,
      category: 'SAFETY_REFUSAL',
      reason: 'Blocked by content safety policy.',
    };
  }

  const rawStatus = extractUpstreamStatusCode(err);

  if (rawStatus === 400 || rawStatus === 401 || rawStatus === 403) {
    return {
      shouldFailover: false,
      status: rawStatus,
      category:
        rawStatus === 401
          ? 'PROVIDER_AUTH_FAILURE'
          : rawStatus === 403
          ? 'INSUFFICIENT_PERMISSIONS'
          : 'INVALID_REQUEST',
      reason: msg || `HTTP ${rawStatus}`,
      providerLevelFailure: rawStatus === 401,
    };
  }

  if (rawStatus === 402) {
    return {
      shouldFailover: true,
      status: 402,
      category: 'PAYMENT_REQUIRED',
      reason: msg || 'Provider credits exhausted (HTTP 402)',
      providerLevelFailure: true,
    };
  }

  if (
    rawStatus === 429 ||
    rawStatus === 404 ||
    rawStatus === 408 ||
    rawStatus >= 500 ||
    err?.name === 'AbortError' ||
    lower.includes('timeout') ||
    lower.includes('timed out') ||
    lower.includes('rate limit') ||
    lower.includes('resource_exhausted') ||
    lower.includes('overloaded') ||
    lower.includes('unavailable') ||
    lower.includes('econnreset') ||
    lower.includes('fetch failed') ||
    lower.includes('malformed') ||
    lower.includes('stream')
  ) {
    const inferredStatus =
      rawStatus ||
      (err?.name === 'AbortError' || lower.includes('timeout') || lower.includes('timed out')
        ? 504
        : lower.includes('rate') || lower.includes('resource_exhausted')
        ? 429
        : 503);
    const inferredCategory =
      inferredStatus === 429
        ? 'RATE_LIMIT_EXCEEDED'
        : inferredStatus === 404
        ? 'MODEL_NOT_FOUND'
        : inferredStatus === 408 || inferredStatus === 504
        ? 'REQUEST_TIMEOUT'
        : inferredStatus === 500 || inferredStatus === 502
        ? 'PROVIDER_5XX'
        : lower.includes('econnreset') || lower.includes('fetch failed')
        ? 'NETWORK_ERROR'
        : 'MODEL_UNAVAILABLE';

    return {
      shouldFailover: true,
      status: inferredStatus,
      category: inferredCategory,
      reason: msg || 'Temporary provider failure',
      retryAfterSec: typeof err?.retryAfterSec === 'number' ? err.retryAfterSec : undefined,
    };
  }

  return {
    shouldFailover: true,
    status: rawStatus || 503,
    category: 'MODEL_UNAVAILABLE',
    reason: msg || 'Upstream model unavailable',
  };
}

/**
 * Formats conversation messages into OpenAI-compatible chat completions payload
 * for Groq and OpenRouter.
 */
function buildOpenAICompatibleMessages(
  req: MultiProviderChatRequest,
  supportsVision: boolean
): Array<{ role: 'system' | 'user' | 'assistant'; content: any }> {
  const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: any }> = [];

  let systemContent = req.systemInstruction || 'You are Omnia, the intelligence layer inside VIZRA.';
  if (req.reasoningEffort === 'high' || req.deepThink) {
    systemContent +=
      '\n\n[REASONING EFFORT: HIGH] Think systematically through edge cases, verify assumptions, and provide thorough, deeply reasoned answers.';
  } else if (req.reasoningEffort === 'low') {
    systemContent +=
      '\n\n[REASONING EFFORT: LOW] Prioritize concise, direct, low-latency responses without unnecessary preamble.';
  }

  messages.push({
    role: 'system',
    content: systemContent,
  });

  for (const turn of req.conversationHistory) {
    if (!turn || !turn.content?.trim()) continue;
    messages.push({
      role: turn.role === 'model' || turn.role === 'assistant' ? 'assistant' : 'user',
      content: turn.content,
    });
  }

  // Extract user text from userParts[0] if enriched with RAG/context, otherwise req.prompt
  const primaryUserText =
    Array.isArray(req.userParts) &&
    req.userParts.length > 0 &&
    typeof req.userParts[0]?.text === 'string'
      ? req.userParts[0].text
      : req.prompt;

  const imageAttachments = (req.attachments || []).filter(
    (a) => a && a.type === 'image' && typeof a.previewUrl === 'string' && a.previewUrl.startsWith('data:image/')
  );

  if (supportsVision && imageAttachments.length > 0) {
    const contentParts: any[] = [{ type: 'text', text: primaryUserText }];
    for (const img of imageAttachments) {
      contentParts.push({
        type: 'image_url',
        image_url: { url: img.previewUrl },
      });
    }
    messages.push({ role: 'user', content: contentParts });
  } else {
    messages.push({ role: 'user', content: primaryUserText });
  }

  return messages;
}

/**
 * Executes an OpenAI-compatible chat completion call (Groq or OpenRouter),
 * supporting both real-time SSE streaming and standard JSON completion.
 */
async function executeOpenAICompatibleProvider(
  candidate: DiscoveredAIModel,
  req: MultiProviderChatRequest,
  timeoutMs: number
): Promise<{ text: string }> {
  const isGroq = candidate.provider === 'groq';
  const apiKey = isGroq ? getGroqApiKey() : getOpenRouterApiKey();
  const baseUrl = isGroq ? GROQ_BASE_URL : OPENROUTER_BASE_URL;
  const providerName = isGroq ? 'Groq' : 'OpenRouter';

  if (!apiKey) {
    throw new ProviderExecutionError({
      message: `${providerName} API key (${isGroq ? 'GROQ_API_KEY' : 'OPENROUTER_API_KEY'}) is not configured on the server.`,
      status: 503,
      code: `${candidate.provider.toUpperCase()}_NOT_CONFIGURED`,
      category: 'BACKEND_NOT_CONFIGURED',
      retryable: true,
      providerLevelFailure: true,
    });
  }

  const messages = buildOpenAICompatibleMessages(req, candidate.supportsVision);
  const useStream = Boolean(req.stream && req.onStreamDelta);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${apiKey}`,
    Accept: useStream ? 'text/event-stream, application/json' : 'application/json',
  };

  if (!isGroq) {
    headers['HTTP-Referer'] = getAppUrl();
    headers['X-Title'] = 'VIZRA Omnia 1.0';
  }

  const bodyPayload: Record<string, unknown> = {
    model: candidate.apiModelId,
    messages,
    stream: useStream,
    temperature: req.reasoningEffort === 'low' ? 0.3 : 0.6,
    max_tokens: 2048,
  };

  // Helper to extract string text from OpenAI-compatible string OR content-parts arrays
  const extractContentChunk = (rawContent: any): string => {
    if (typeof rawContent === 'string') return rawContent;
    if (Array.isArray(rawContent)) {
      return rawContent
        .map((part) => (typeof part === 'string' ? part : typeof part?.text === 'string' ? part.text : ''))
        .join('');
    }
    return '';
  };

  // Strip raw <think>...</think> wrappers when the model also emits a clean answer
  const sanitizeReasoningWrapper = (text: string): string => {
    const trimmed = text.trim();
    if (!trimmed) return '';
    if (/<think>[\s\S]*?<\/think>/i.test(trimmed)) {
      const withoutThink = trimmed.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
      if (withoutThink) return withoutThink;
      return trimmed.replace(/<\/?think>/gi, '').trim();
    }
    return trimmed;
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify(bodyPayload),
      signal: controller.signal,
    });

    const retryAfterSec = parseRetryAfterHeaderSec(res.headers.get('retry-after'));

    if (!res.ok) {
      clearTimeout(timer);
      const rawBodyText = await res.text().catch(() => '');
      let errBody: any = null;
      try {
        errBody = rawBodyText ? JSON.parse(rawBodyText) : null;
      } catch {
        errBody = null;
      }

      const rawErrMessage =
        errBody?.error?.message ||
        errBody?.message ||
        (rawBodyText && !rawBodyText.trim().startsWith('<')
          ? rawBodyText.slice(0, 220)
          : `${providerName} returned HTTP ${res.status} for model ${candidate.apiModelId}`);

      const safeErrMessage = redactSensitiveOutput(String(rawErrMessage)).slice(0, 260);
      const isSafety =
        /content_policy|safety|moderation|flagged/i.test(safeErrMessage) && res.status === 400;

      const isModelNotFoundIn400 =
        res.status === 400 &&
        /not a valid model|model.*not found|no endpoints found|unavailable|decommissioned/i.test(safeErrMessage);

      const effectiveStatus = isModelNotFoundIn400 ? 404 : res.status;
      const providerLevelFailure =
        effectiveStatus === 401 ||
        effectiveStatus === 402 ||
        (effectiveStatus === 403 && /invalid.*key|account|billing/i.test(safeErrMessage));

      const retryable =
        effectiveStatus === 402 ||
        effectiveStatus === 404 ||
        effectiveStatus === 408 ||
        effectiveStatus === 429 ||
        effectiveStatus >= 500;

      const category =
        effectiveStatus === 429
          ? 'RATE_LIMIT_EXCEEDED'
          : effectiveStatus === 401
          ? 'PROVIDER_AUTH_FAILURE'
          : effectiveStatus === 402
          ? 'PAYMENT_REQUIRED'
          : effectiveStatus === 403
          ? 'INSUFFICIENT_PERMISSIONS'
          : effectiveStatus === 404
          ? 'MODEL_NOT_FOUND'
          : effectiveStatus === 408 || effectiveStatus === 504
          ? 'REQUEST_TIMEOUT'
          : effectiveStatus === 500 || effectiveStatus === 502
          ? 'PROVIDER_5XX'
          : effectiveStatus === 503
          ? 'MODEL_UNAVAILABLE'
          : 'INVALID_REQUEST';

      throw new ProviderExecutionError({
        message: safeErrMessage,
        status: effectiveStatus,
        code: `${candidate.provider.toUpperCase()}_HTTP_${effectiveStatus}`,
        category,
        retryable,
        isSafetyRefusal: isSafety,
        retryAfterSec,
        providerLevelFailure,
      });
    }

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (contentType.includes('text/html')) {
      clearTimeout(timer);
      throw new ProviderExecutionError({
        message: `${providerName} returned an unexpected HTML error page instead of JSON.`,
        status: 502,
        code: 'MALFORMED_PROVIDER_RESPONSE',
        category: 'MALFORMED_RESPONSE',
        retryable: true,
      });
    }

    if (useStream && contentType.includes('text/event-stream') && res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let fullText = '';
      let reasoningBuffer = '';

      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() || '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed || !trimmed.startsWith('data:')) continue;
            const dataStr = trimmed.slice(5).trim();
            if (dataStr === '[DONE]') continue;
            try {
              const parsed = JSON.parse(dataStr);
              if (parsed?.error) {
                const streamStatus = Number(parsed.error.code) || 503;
                throw new ProviderExecutionError({
                  message: redactSensitiveOutput(String(parsed.error.message || 'Stream error')),
                  status: streamStatus,
                  code: `STREAM_${candidate.provider.toUpperCase()}_${streamStatus}`,
                  category:
                    streamStatus === 429
                      ? 'RATE_LIMIT_EXCEEDED'
                      : streamStatus === 402
                      ? 'PAYMENT_REQUIRED'
                      : streamStatus === 401
                      ? 'PROVIDER_AUTH_FAILURE'
                      : 'MODEL_UNAVAILABLE',
                  retryable: streamStatus !== 400 && streamStatus !== 401 && streamStatus !== 403,
                  providerLevelFailure: streamStatus === 401 || streamStatus === 402,
                });
              }
              const deltaObj = parsed?.choices?.[0]?.delta;
              const delta = extractContentChunk(deltaObj?.content);
              if (delta.length > 0) {
                fullText += delta;
                req.onStreamDelta?.(delta);
              } else {
                const reasoningDelta = extractContentChunk(
                  deltaObj?.reasoning_content ?? deltaObj?.reasoning
                );
                if (reasoningDelta.length > 0) {
                  reasoningBuffer += reasoningDelta;
                }
              }
            } catch (parseErr) {
              if (parseErr instanceof ProviderExecutionError) throw parseErr;
            }
          }
        }
      } catch (streamErr: any) {
        if (streamErr instanceof ProviderExecutionError) throw streamErr;
        if (fullText.trim().length > 0) {
          return { text: sanitizeReasoningWrapper(fullText) };
        }
        throw new ProviderExecutionError({
          message: `The response stream from ${providerName} was interrupted before completion.`,
          status: 503,
          code: 'STREAM_INTERRUPTED',
          category: 'STREAM_INTERRUPTED',
          retryable: true,
        });
      } finally {
        clearTimeout(timer);
        reader.releaseLock();
      }

      const finalStreamText = sanitizeReasoningWrapper(fullText);
      if (finalStreamText) {
        return { text: finalStreamText };
      }

      // If a reasoning model produced reasoning text without closing into content, surface it cleanly
      const fallbackReasoning = sanitizeReasoningWrapper(reasoningBuffer);
      if (fallbackReasoning) {
        req.onStreamDelta?.(fallbackReasoning);
        return { text: fallbackReasoning };
      }

      throw new ProviderExecutionError({
        message: `${providerName} model ${candidate.name} returned an empty stream response.`,
        status: 503,
        code: 'EMPTY_PROVIDER_RESPONSE',
        category: 'MODEL_UNAVAILABLE',
        retryable: true,
      });
    }

    clearTimeout(timer);
    let data: any = null;
    try {
      data = await res.json();
    } catch {
      throw new ProviderExecutionError({
        message: `${providerName} returned malformed JSON for model ${candidate.name}.`,
        status: 502,
        code: 'MALFORMED_PROVIDER_RESPONSE',
        category: 'MALFORMED_RESPONSE',
        retryable: true,
      });
    }

    if (data?.error) {
      const bodyStatus = Number(data.error.code) || 503;
      throw new ProviderExecutionError({
        message: redactSensitiveOutput(String(data.error.message || `${providerName} error`)),
        status: bodyStatus,
        code: `${candidate.provider.toUpperCase()}_BODY_${bodyStatus}`,
        category: bodyStatus === 429 ? 'RATE_LIMIT_EXCEEDED' : 'MODEL_UNAVAILABLE',
        retryable: bodyStatus !== 400 && bodyStatus !== 401 && bodyStatus !== 403,
        providerLevelFailure: bodyStatus === 401 || bodyStatus === 402,
      });
    }

    const msgObj = data?.choices?.[0]?.message;
    const rawText = extractContentChunk(msgObj?.content);
    const cleanedText =
      sanitizeReasoningWrapper(rawText) ||
      sanitizeReasoningWrapper(extractContentChunk(msgObj?.reasoning_content ?? msgObj?.reasoning));

    if (!cleanedText) {
      throw new ProviderExecutionError({
        message: `${providerName} model ${candidate.name} returned an empty completion.`,
        status: 503,
        code: 'EMPTY_PROVIDER_RESPONSE',
        category: 'MODEL_UNAVAILABLE',
        retryable: true,
      });
    }

    if (useStream && req.onStreamDelta) {
      req.onStreamDelta(cleanedText);
    }

    return { text: cleanedText };
  } catch (err: any) {
    clearTimeout(timer);
    if (err instanceof ProviderExecutionError) {
      throw err;
    }
    const isTimeout = err?.name === 'AbortError' || /timeout|aborted/i.test(String(err?.message || ''));
    throw new ProviderExecutionError({
      message: isTimeout
        ? `${providerName} request timed out after ${Math.round(timeoutMs / 1000)}s.`
        : `Connection problem while contacting ${providerName}.`,
      status: isTimeout ? 504 : 503,
      code: isTimeout ? 'PROVIDER_TIMEOUT' : 'PROVIDER_NETWORK_ERROR',
      category: isTimeout ? 'REQUEST_TIMEOUT' : 'NETWORK_ERROR',
      retryable: true,
    });
  }
}

/**
 * Executes a Google Gemini chat request using the existing @google/genai server SDK.
 */
async function executeGeminiProvider(
  candidate: DiscoveredAIModel,
  req: MultiProviderChatRequest,
  timeoutMs: number
): Promise<{ text: string; rawResponse: any }> {
  const ai = req.geminiClient;
  if (!ai) {
    throw new ProviderExecutionError({
      message: 'Google Gemini API key (GEMINI_API_KEY) is not configured on the server.',
      status: 503,
      code: 'GEMINI_NOT_CONFIGURED',
      category: 'PROVIDER_UNAVAILABLE',
      retryable: true,
    });
  }

  const contents: Array<{ role: 'user' | 'model'; parts: Array<any> }> = req.conversationHistory.map(
    (turn) => ({
      role: turn.role === 'assistant' || turn.role === 'model' ? 'model' : 'user',
      parts: [{ text: turn.content }],
    })
  );

  contents.push({
    role: 'user',
    parts: req.userParts && req.userParts.length > 0 ? req.userParts : [{ text: req.prompt }],
  });

  const deepThink =
    Boolean(req.deepThink) ||
    req.reasoningEffort === 'high' ||
    (req.reasoningEffort !== 'low' && candidate.apiModelId === 'gemini-4-hydrogen');

  let config: any = req.buildGeminiConfig
    ? req.buildGeminiConfig(candidate.apiModelId, {
        systemInstruction: req.systemInstruction,
        enableWebSearch: Boolean(req.enableWebSearch),
        deepThink,
        minorSafeMode: Boolean(req.minorSafeMode),
      })
    : {
        systemInstruction: req.systemInstruction,
      };

  // Apply reasoning effort to Gemini 4 thinkingLevel when supported
  if (candidate.apiModelId.startsWith('gemini-4')) {
    const level =
      req.reasoningEffort === 'low'
        ? ThinkingLevel.LOW
        : req.reasoningEffort === 'high'
        ? ThinkingLevel.HIGH
        : ThinkingLevel.MEDIUM;
    config = {
      ...config,
      thinkingConfig: { thinkingLevel: level },
    };
  }

  const useStream = Boolean(req.stream && req.onStreamDelta);

  let timer: ReturnType<typeof setTimeout> | null = null;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () =>
        reject(
          new ProviderExecutionError({
            message: `Gemini model ${candidate.name} timed out after ${Math.round(timeoutMs / 1000)}s.`,
            status: 504,
            code: 'GEMINI_TIMEOUT',
            category: 'TIMEOUT',
            retryable: true,
          })
        ),
      timeoutMs
    );
  });

  try {
    if (useStream) {
      const streamWork = (async () => {
        const streamIter = await ai.models.generateContentStream({
          model: candidate.apiModelId,
          contents,
          config,
        });
        let fullText = '';
        let lastChunk: any = null;
        for await (const chunk of streamIter) {
          lastChunk = chunk;
          const delta = typeof chunk?.text === 'string' ? chunk.text : '';
          if (delta) {
            fullText += delta;
            req.onStreamDelta?.(delta);
          }
        }
        return {
          text: fullText,
          candidates: lastChunk?.candidates,
          promptFeedback: lastChunk?.promptFeedback,
        };
      })();

      const rawResponse = await Promise.race([streamWork, timeoutPromise]);
      if (timer) clearTimeout(timer);
      return { text: (rawResponse.text || '').trim(), rawResponse };
    } else {
      const rawResponse = await Promise.race([
        ai.models.generateContent({
          model: candidate.apiModelId,
          contents,
          config,
        }),
        timeoutPromise,
      ]);
      if (timer) clearTimeout(timer);
      let text = (rawResponse?.text || '').trim();
      if (!text && rawResponse?.candidates?.[0]?.content?.parts) {
        text = rawResponse.candidates[0].content.parts
          .map((p: any) => p.text || '')
          .filter(Boolean)
          .join('\n')
          .trim();
      }
      return { text, rawResponse };
    }
  } catch (err: any) {
    if (timer) clearTimeout(timer);
    if (err instanceof ProviderExecutionError) throw err;

    const extractedStatus = extractUpstreamStatusCode(err);
    const status = extractedStatus || 503;
    const safeMsg = redactSensitiveOutput(String(err?.message || 'Gemini generation error')).slice(0, 240);
    const isAuthError = status === 401 || /API_KEY_INVALID|invalid api key/i.test(safeMsg);
    const effectiveStatus = isAuthError ? 401 : status;
    const isSafety = /SAFETY|blocked by safety|content_policy/i.test(safeMsg);
    const isNonRetryable = effectiveStatus === 400 || effectiveStatus === 401 || effectiveStatus === 403 || isSafety;

    const category = isSafety
      ? 'SAFETY_REFUSAL'
      : effectiveStatus === 401
      ? 'PROVIDER_AUTH_FAILURE'
      : effectiveStatus === 402
      ? 'PAYMENT_REQUIRED'
      : effectiveStatus === 403
      ? 'INSUFFICIENT_PERMISSIONS'
      : effectiveStatus === 404
      ? 'MODEL_NOT_FOUND'
      : effectiveStatus === 429
      ? 'RATE_LIMIT_EXCEEDED'
      : effectiveStatus === 408 || effectiveStatus === 504
      ? 'REQUEST_TIMEOUT'
      : effectiveStatus === 500 || effectiveStatus === 502
      ? 'PROVIDER_5XX'
      : effectiveStatus === 400
      ? 'INVALID_REQUEST'
      : 'MODEL_UNAVAILABLE';

    throw new ProviderExecutionError({
      message: safeMsg,
      status: effectiveStatus,
      code: `GEMINI_HTTP_${effectiveStatus}`,
      category,
      retryable: !isNonRetryable,
      isSafetyRefusal: isSafety,
      providerLevelFailure: effectiveStatus === 401 || effectiveStatus === 402,
    });
  }
}

/**
 * Centralized Multi-Provider Router with Automatic Model Failover & Intelligent Retry.
 *
 * - Routes requests to the selected provider & model (Google Gemini, Groq, OpenRouter).
 * - Isolates per-provider health so one broken provider never breaks healthy providers.
 * - Automatically fails over up to 3 alternative models across providers when a retryable failure occurs.
 * - Skips remaining candidates on a provider that returned a provider-level credential/billing error (401/402).
 * - Uses exponential backoff with randomized jitter and respects upstream Retry-After headers.
 * - Never switches providers if partial streaming deltas have already been sent to the client.
 * - Emits structured zero-secret server telemetry for every outcome.
 */
export async function executeMultiProviderChatWithFailover(
  req: MultiProviderChatRequest
): Promise<MultiProviderChatResult> {
  const policy = getActiveAdminRoutingPolicy();
  const catalog = await getMultiProviderModelCatalog({
    geminiClientOverride: req.geminiClient,
    includeDisabled: true,
  });

  const effectiveRequestedModel = req.requestedModel || policy.defaultModelId;
  const effectiveRequestedProvider = req.requestedProvider || policy.defaultProvider;

  const primaryCandidate = resolveRequestedModel(
    catalog,
    effectiveRequestedModel,
    effectiveRequestedProvider
  );

  // Strict admin governance: explicitly block new requests routed to a disabled provider or model
  const explicitRequest = Boolean(req.requestedModel || req.requestedProvider);
  const primaryProviderDisabled = !isProviderEnabledByPolicy(primaryCandidate.provider);
  const primaryModelDisabled =
    isModelDisabledByPolicy(primaryCandidate.provider, primaryCandidate.id) ||
    isModelDisabledByPolicy(primaryCandidate.provider, primaryCandidate.apiModelId);

  if (explicitRequest && (primaryProviderDisabled || primaryModelDisabled)) {
    const code = primaryProviderDisabled ? 'PROVIDER_DISABLED_BY_ADMIN' : 'MODEL_DISABLED_BY_ADMIN';
    const message = primaryProviderDisabled
      ? `The ${primaryCandidate.providerLabel} provider is currently disabled by an administrator.`
      : `The model "${primaryCandidate.name}" is currently disabled by an administrator.`;
    return {
      ok: false,
      text: '',
      provider: primaryCandidate.provider,
      providerLabel: primaryCandidate.providerLabel,
      model: primaryCandidate.id,
      apiModelId: primaryCandidate.apiModelId,
      modelName: primaryCandidate.shortName || primaryCandidate.name,
      requestedModel: primaryCandidate.id,
      requestedProvider: primaryCandidate.provider,
      failoverUsed: false,
      attemptsCount: 0,
      failoverHistory: [],
      attributionLabel: '',
      streamedAnyDelta: false,
      error: {
        status: 503,
        code,
        category: 'ADMIN_POLICY_BLOCKED',
        message,
        retryable: false,
      },
    };
  }

  const maxAlt = policy.failoverEnabled ? Math.max(0, Math.min(5, policy.maxFailoverAttempts)) : 0;
  let candidateChain = buildFailoverCandidateChain(
    primaryCandidate,
    catalog,
    maxAlt,
    Boolean(req.testAdapterOverride)
  );
  // If default (non-explicit) primary is disabled, strip it out and proceed to the first enabled fallback
  if (!explicitRequest && (primaryProviderDisabled || primaryModelDisabled)) {
    candidateChain = candidateChain.slice(1);
  }
  if (candidateChain.length === 0) {
    return {
      ok: false,
      text: '',
      provider: primaryCandidate.provider,
      providerLabel: primaryCandidate.providerLabel,
      model: primaryCandidate.id,
      apiModelId: primaryCandidate.apiModelId,
      modelName: primaryCandidate.shortName || primaryCandidate.name,
      requestedModel: primaryCandidate.id,
      requestedProvider: primaryCandidate.provider,
      failoverUsed: false,
      attemptsCount: 0,
      failoverHistory: [],
      attributionLabel: '',
      streamedAnyDelta: false,
      error: {
        status: 503,
        code: 'NO_ENABLED_AI_MODELS',
        category: 'ADMIN_POLICY_BLOCKED',
        message: 'All eligible AI providers or models are currently disabled by administrator policy.',
        retryable: false,
      },
    };
  }

  const effectiveReq: MultiProviderChatRequest = {
    ...req,
    enableWebSearch: Boolean(req.enableWebSearch && policy.searchGroundingEnabled),
  };

  const failoverHistory: FailoverAttemptRecord[] = [];
  const failedProviders = new Set<AIProviderId>();
  const totalBudgetMs = Math.min(req.timeoutBudgetMs || policy.requestTimeoutMs || 45_000, policy.requestTimeoutMs || 60_000);
  const startedAt = Date.now();
  const requestStartedAt = new Date(startedAt).toISOString();
  const requestId = req.requestId || `mp_${startedAt.toString(36)}`;

  let streamedAnyDelta = false;
  let lastError: any = null;
  let lastFailedCandidate: DiscoveredAIModel = primaryCandidate;
  let attemptsExecuted = 0;

  const wrappedOnStreamDelta = (delta: string) => {
    if (!delta) return;
    streamedAnyDelta = true;
    req.onStreamDelta?.(delta);
  };

  for (let idx = 0; idx < candidateChain.length; idx++) {
    const candidate = candidateChain[idx];

    // Provider isolation: if this provider already failed with a provider-level auth/billing/config error, skip its other models
    if (failedProviders.has(candidate.provider)) {
      continue;
    }

    const remainingBudgetMs = totalBudgetMs - (Date.now() - startedAt);
    if (attemptsExecuted > 0 && remainingBudgetMs < 3500) {
      break;
    }

    const effectiveRemaining = Math.max(4000, remainingBudgetMs);
    const hasMoreEligible = candidateChain
      .slice(idx + 1)
      .some((c) => !failedProviders.has(c.provider));
    const configuredPerAttempt = Math.max(4000, Math.min(30_000, policy.perAttemptTimeoutMs || 14_000));
    const perAttemptTimeoutMs = Math.min(
      hasMoreEligible ? configuredPerAttempt : Math.max(configuredPerAttempt, 18_000),
      effectiveRemaining
    );

    const attemptStart = Date.now();
    attemptsExecuted += 1;

    try {
      let responseText = '';
      let rawGeminiResponse: any = undefined;

      if (req.testAdapterOverride) {
        const testOut = await req.testAdapterOverride(candidate, {
          ...effectiveReq,
          onStreamDelta: wrappedOnStreamDelta,
        });
        responseText = testOut.text;
        rawGeminiResponse = testOut.rawResponse;
      } else if (candidate.provider === 'gemini') {
        const geminiOut = await executeGeminiProvider(
          candidate,
          { ...effectiveReq, onStreamDelta: wrappedOnStreamDelta },
          perAttemptTimeoutMs
        );
        responseText = geminiOut.text;
        rawGeminiResponse = geminiOut.rawResponse;
      } else {
        const oaOut = await executeOpenAICompatibleProvider(
          candidate,
          { ...effectiveReq, onStreamDelta: wrappedOnStreamDelta },
          perAttemptTimeoutMs
        );
        responseText = oaOut.text;
      }

      recordProviderOutcome(candidate.provider, { ok: true });

      const failoverUsed = attemptsExecuted > 1 || candidate.id !== primaryCandidate.id;
      const attributionLabel = `Response generated using ${candidate.providerLabel} · ${candidate.shortName || candidate.name}`;

      logAiRequestTelemetry({
        requestId,
        selectedModel: primaryCandidate.id,
        provider: primaryCandidate.provider,
        requestStartedAt,
        responseTimeMs: Date.now() - startedAt,
        httpStatus: 200,
        failureCategory: 'NONE',
        retryAttempts: Math.max(0, attemptsExecuted - 1),
        fallbackModel: failoverUsed ? candidate.id : null,
        fallbackProvider: failoverUsed ? candidate.provider : null,
        finalOutcome: failoverUsed ? 'fallback_success' : 'success',
      });

      return {
        ok: true,
        text: responseText,
        provider: candidate.provider,
        providerLabel: candidate.providerLabel,
        model: candidate.id,
        apiModelId: candidate.apiModelId,
        modelName: candidate.shortName || candidate.name,
        requestedModel: primaryCandidate.id,
        requestedProvider: primaryCandidate.provider,
        failoverUsed,
        attemptsCount: attemptsExecuted,
        failoverHistory,
        attributionLabel,
        rawGeminiResponse,
        streamedAnyDelta,
      };
    } catch (err: any) {
      lastError = err;
      lastFailedCandidate = candidate;
      const decision = shouldTriggerModelFailover(err);

      recordProviderOutcome(candidate.provider, {
        ok: false,
        status: decision.status,
        category: decision.category,
      });

      if (decision.providerLevelFailure) {
        failedProviders.add(candidate.provider);
      }

      failoverHistory.push({
        provider: candidate.provider,
        providerLabel: candidate.providerLabel,
        modelId: candidate.id,
        modelName: candidate.shortName || candidate.name,
        status: decision.status,
        reason: decision.reason,
        durationMs: Date.now() - attemptStart,
      });

      // Find the next eligible candidate (skipping any provider marked with provider-level auth/billing/config failure)
      const nextCandidate = candidateChain.slice(idx + 1).find((c) => !failedProviders.has(c.provider));

      // Allow cross-provider failover on 401/403 ONLY when explicitly enabled AND a different healthy provider exists
      const canCrossProviderRecover =
        Boolean(req.allowCrossProviderAuthFailover) &&
        decision.providerLevelFailure &&
        decision.status !== 400 &&
        decision.category !== 'SAFETY_REFUSAL' &&
        Boolean(nextCandidate && nextCandidate.provider !== candidate.provider);

      // Safeguard: Never retry or switch models if partial tokens were already streamed,
      // or if the error is non-retryable without cross-provider recovery, or no candidate remains.
      if (streamedAnyDelta || (!decision.shouldFailover && !canCrossProviderRecover) || !nextCandidate) {
        break;
      }

      const switchMessage = `Model unavailable. Switching to ${nextCandidate.shortName || nextCandidate.name}...`;
      req.onFailoverSwitch?.({
        fromProvider: candidate.provider,
        fromModelId: candidate.id,
        fromModelName: candidate.shortName || candidate.name,
        toProvider: nextCandidate.provider,
        toModelId: nextCandidate.id,
        toModelName: nextCandidate.shortName || nextCandidate.name,
        message: switchMessage,
        attemptIndex: attemptsExecuted,
      });

      const budgetLeft = Math.max(1000, totalBudgetMs - (Date.now() - startedAt));
      const backoffMs = computeBackoffWithJitterMs(attemptsExecuted - 1, decision.retryAfterSec, budgetLeft);
      await new Promise((resolve) => setTimeout(resolve, backoffMs));
    }
  }

  const finalDecision = shouldTriggerModelFailover(lastError);
  const classified = classifyUpstreamError(lastError, {
    provider: lastFailedCandidate.provider,
    providerLabel: lastFailedCandidate.providerLabel,
    modelName: lastFailedCandidate.shortName || lastFailedCandidate.name,
  });

  const isOpenRouterFreeUnavailable =
    primaryCandidate.id === 'openrouter/free' &&
    finalDecision.shouldFailover &&
    classified.status !== 401 &&
    classified.status !== 402;

  const userFriendlyMessage = isOpenRouterFreeUnavailable
    ? "Omnia couldn't complete your request. The OpenRouter free router (openrouter/free) is temporarily unavailable — select another model or retry shortly."
    : classified.message;

  logAiRequestTelemetry({
    requestId,
    selectedModel: primaryCandidate.id,
    provider: primaryCandidate.provider,
    requestStartedAt,
    responseTimeMs: Date.now() - startedAt,
    httpStatus: classified.status,
    failureCategory: classified.category,
    retryAttempts: Math.max(0, attemptsExecuted - 1),
    fallbackModel:
      lastFailedCandidate.id !== primaryCandidate.id ? lastFailedCandidate.id : null,
    fallbackProvider:
      lastFailedCandidate.provider !== primaryCandidate.provider
        ? lastFailedCandidate.provider
        : null,
    finalOutcome: 'failed',
  });

  return {
    ok: false,
    text: '',
    provider: primaryCandidate.provider,
    providerLabel: primaryCandidate.providerLabel,
    model: primaryCandidate.id,
    apiModelId: primaryCandidate.apiModelId,
    modelName: primaryCandidate.shortName || primaryCandidate.name,
    requestedModel: primaryCandidate.id,
    requestedProvider: primaryCandidate.provider,
    failoverUsed: failoverHistory.length > 1,
    attemptsCount: failoverHistory.length,
    failoverHistory,
    attributionLabel: '',
    streamedAnyDelta,
    error: {
      status: classified.status || finalDecision.status || 503,
      code:
        lastError instanceof ProviderExecutionError
          ? lastError.code
          : classified.code || 'MULTI_PROVIDER_GENERATION_FAILED',
      category: classified.category || finalDecision.category || 'API_UNAVAILABLE',
      message: userFriendlyMessage,
      retryable: classified.retryable,
      retryAfterSec: classified.retryAfterSec ?? finalDecision.retryAfterSec,
    },
  };
}

/**
 * Lightweight, zero-secret server-side connectivity probe for an individual model.
 * Used by the Admin Control Center "Test Model" action.
 */
export async function testSingleModelConnectivity(options: {
  provider: AIProviderId;
  modelId: string;
  geminiClient?: GoogleGenAI | null;
}): Promise<{
  ok: boolean;
  provider: AIProviderId;
  modelId: string;
  configured: boolean;
  status: number;
  latencyMs: number;
  detail: string;
  checkedAt: string;
}> {
  const checkedAt = new Date().toISOString();
  const started = Date.now();
  const { provider, modelId, geminiClient } = options;

  if (provider === 'gemini') {
    const key = getGeminiApiKey();
    if (!key && !geminiClient) {
      return {
        ok: false,
        provider,
        modelId,
        configured: false,
        status: 0,
        latencyMs: Date.now() - started,
        detail: 'GEMINI_API_KEY is not configured on the server.',
        checkedAt,
      };
    }
    const apiModel =
      modelId === 'omnia-1.0' || modelId === 'omnia-creative'
        ? 'gemini-4-hydrogen'
        : modelId === 'omnia-fast'
          ? 'gemini-3.1-flash-lite'
          : modelId;
    try {
      const client = geminiClient || new GoogleGenAI({ apiKey: key! });
      const res = await Promise.race([
        client.models.generateContent({
          model: apiModel,
          contents: [{ role: 'user', parts: [{ text: 'Reply with OK.' }] }],
          config: { maxOutputTokens: 8 },
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Probe timed out after 10s')), 10_000)
        ),
      ]);
      const ok = Boolean(res?.text || res?.candidates?.length);
      const latencyMs = Date.now() - started;
      recordProviderOutcome('gemini', { ok });
      return {
        ok,
        provider,
        modelId,
        configured: true,
        status: ok ? 200 : 502,
        latencyMs,
        detail: ok ? `Model responded in ${latencyMs}ms.` : 'Model returned an empty response.',
        checkedAt,
      };
    } catch (err: any) {
      const status = extractUpstreamStatusCode(err) || 503;
      recordProviderOutcome('gemini', { ok: false, status, category: 'PROBE_FAILED' });
      return {
        ok: false,
        provider,
        modelId,
        configured: true,
        status,
        latencyMs: Date.now() - started,
        detail: redactSensitiveOutput(String(err?.message || 'Gemini model probe failed')).slice(0, 220),
        checkedAt,
      };
    }
  }

  const isGroq = provider === 'groq';
  const apiKey = isGroq ? getGroqApiKey() : getOpenRouterApiKey();
  const baseUrl = isGroq ? GROQ_BASE_URL : OPENROUTER_BASE_URL;
  if (!apiKey) {
    return {
      ok: false,
      provider,
      modelId,
      configured: false,
      status: 0,
      latencyMs: Date.now() - started,
      detail: `${isGroq ? 'GROQ_API_KEY' : 'OPENROUTER_API_KEY'} is not configured on the server.`,
      checkedAt,
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    };
    if (!isGroq) {
      headers['HTTP-Referer'] = getAppUrl();
      headers['X-Title'] = 'VIZRA Admin Probe';
    }
    const resp = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: modelId,
        messages: [{ role: 'user', content: 'Reply with OK.' }],
        max_tokens: 8,
        stream: false,
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    const latencyMs = Date.now() - started;
    if (!resp.ok) {
      recordProviderOutcome(provider, { ok: false, status: resp.status, category: 'PROBE_FAILED' });
      return {
        ok: false,
        provider,
        modelId,
        configured: true,
        status: resp.status,
        latencyMs,
        detail: `${isGroq ? 'Groq' : 'OpenRouter'} returned HTTP ${resp.status} for model "${modelId}".`,
        checkedAt,
      };
    }
    recordProviderOutcome(provider, { ok: true });
    return {
      ok: true,
      provider,
      modelId,
      configured: true,
      status: resp.status,
      latencyMs,
      detail: `Model responded in ${latencyMs}ms.`,
      checkedAt,
    };
  } catch (err: any) {
    clearTimeout(timer);
    recordProviderOutcome(provider, { ok: false, status: 504, category: 'PROBE_TIMEOUT' });
    return {
      ok: false,
      provider,
      modelId,
      configured: true,
      status: err?.name === 'AbortError' ? 504 : 503,
      latencyMs: Date.now() - started,
      detail:
        err?.name === 'AbortError'
          ? 'Model probe timed out after 10s.'
          : redactSensitiveOutput(String(err?.message || 'Network error')).slice(0, 220),
      checkedAt,
    };
  }
}

