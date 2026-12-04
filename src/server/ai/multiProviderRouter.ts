import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { getGeminiApiKey, getGroqApiKey, getOpenRouterApiKey, getAppUrl } from '../config/envConfig';
import { redactSensitiveOutput } from '../security';

export type AIProviderId = 'gemini' | 'groq' | 'openrouter';

export type ReasoningEffortLevel = 'low' | 'medium' | 'high';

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

  constructor(opts: {
    message: string;
    status: number;
    code: string;
    category: string;
    retryable: boolean;
    isSafetyRefusal?: boolean;
    retryAfterSec?: number;
  }) {
    super(opts.message);
    this.name = 'ProviderExecutionError';
    this.status = opts.status;
    this.code = opts.code;
    this.category = opts.category;
    this.retryable = opts.retryable;
    this.isSafetyRefusal = Boolean(opts.isSafetyRefusal);
    this.retryAfterSec = opts.retryAfterSec;
  }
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

    // Exclude audio/music-only synthesis models that do not perform standard chat completions
    if (/\blyria\b/i.test(rawId)) continue;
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
  const readable = modelId
    .split(/[-_/]+/)
    .map((part) => (part.length <= 3 && /\d/.test(part) ? part.toUpperCase() : part.charAt(0).toUpperCase() + part.slice(1)))
    .join(' ');
  return { name: readable, shortName: readable.slice(0, 22), badge: 'LPU Fast' };
}

/**
 * Filters raw Groq /openai/v1/models records to exclude non-chat models (Whisper, TTS, Guard, Embeddings).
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

    // Exclude audio transcription, TTS, safety guard classifiers, and embedding models
    if (/\b(whisper|tts|playai|guard|embed|allam)\b/i.test(rawId)) continue;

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
      isDefaultForProvider: rawId === 'llama-3.3-70b-versatile',
      contextLength,
      supportsStreaming: true,
      supportsVision,
      supportsWebSearch: false,
      providerConfigured,
    });
  }

  valid.sort((a, b) => {
    if (a.id === 'llama-3.3-70b-versatile') return -1;
    if (b.id === 'llama-3.3-70b-versatile') return 1;
    if (a.id === 'llama-3.1-8b-instant') return -1;
    if (b.id === 'llama-3.1-8b-instant') return 1;
    return a.name.localeCompare(b.name);
  });

  if (valid.length > 0 && !valid.some((m) => m.isDefaultForProvider)) {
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
      name: 'Omnia 1.0 · Gemini 4 Hydrogen',
      shortName: 'Omnia 1.0',
      provider: 'gemini',
      providerLabel: 'Google Gemini',
      description: 'Flagship multimodal reasoning, search grounding, and creative synthesis.',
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
}): Promise<MultiProviderCatalogResponse> {
  const forceRefresh = Boolean(options?.forceRefresh);
  const geminiConfigured = Boolean(options?.geminiClientOverride || getGeminiApiKey());
  const groqConfigured = Boolean(getGroqApiKey());
  const openRouterConfigured = Boolean(getOpenRouterApiKey());

  const [groqResult, openRouterResult] = await Promise.all([
    discoverGroqModels(forceRefresh),
    discoverOpenRouterFreeModels(forceRefresh),
  ]);

  const geminiModels = getGeminiModelsCatalog(geminiConfigured);
  const openRouterDefault =
    openRouterResult.models.find((m) => m.id === 'openrouter/free')?.id ||
    openRouterResult.models[0]?.id ||
    'openrouter/free';

  const groqDefault =
    groqResult.models.find((m) => m.isDefaultForProvider)?.id ||
    groqResult.models[0]?.id ||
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
      models: groqResult.models,
      lastFetchedAt: new Date(groqResult.fetchedAt).toISOString(),
      cached: groqResult.cached,
      error: groqResult.error,
    },
    {
      provider: 'openrouter',
      label: 'OpenRouter — Free Models',
      configured: openRouterConfigured,
      defaultModelId: openRouterDefault,
      models: openRouterResult.models,
      lastFetchedAt: new Date(openRouterResult.fetchedAt).toISOString(),
      cached: openRouterResult.cached,
      error: openRouterResult.error,
    },
  ];

  const allModels = [...geminiModels, ...groqResult.models, ...openRouterResult.models];

  return {
    providers,
    allModels,
    defaultModelId: 'omnia-1.0',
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

    // 3. If it looks like an OpenRouter free model ID (e.g. contains "/" or ":free")
    if (requestedProvider === 'openrouter' || cleanId.includes('/') || cleanId.endsWith(':free')) {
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

    // 4. If explicitly requested for Groq
    if (requestedProvider === 'groq') {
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
        supportsVision: false,
        supportsWebSearch: false,
        providerConfigured: Boolean(getGroqApiKey()),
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
  maxAlternativeAttempts = 3,
  allowUnconfiguredForTesting = false
): DiscoveredAIModel[] {
  const chain: DiscoveredAIModel[] = [primary];
  const seenKeys = new Set<string>([`${primary.provider}:${primary.apiModelId.toLowerCase()}`]);

  const tryAddCandidate = (
    candidate: DiscoveredAIModel | undefined,
    isSameProviderAsPrimary = false
  ) => {
    if (!candidate) return;
    if (chain.length >= 1 + maxAlternativeAttempts) return;
    const key = `${candidate.provider}:${candidate.apiModelId.toLowerCase()}`;
    if (seenKeys.has(key)) return;
    // Allow same-provider alternatives whenever the primary provider was attempted,
    // and cross-provider alternatives whenever configured (or in test simulation mode)
    if (!allowUnconfiguredForTesting && !isSameProviderAsPrimary && !candidate.providerConfigured) {
      return;
    }
    seenKeys.add(key);
    chain.push(candidate);
  };

  // Priority 2: Another available model from the same provider
  const sameProviderSection = catalog.providers.find((p) => p.provider === primary.provider);
  if (sameProviderSection) {
    const sameProviderAlt = sameProviderSection.models.find(
      (m) => m.apiModelId.toLowerCase() !== primary.apiModelId.toLowerCase()
    );
    tryAddCandidate(sameProviderAlt, true);
  }

  // Priority 3: Groq models (dynamic discovered list)
  const groqSection = catalog.providers.find((p) => p.provider === 'groq');
  if (groqSection && (groqSection.configured || allowUnconfiguredForTesting)) {
    for (const groqModel of groqSection.models.slice(0, 2)) {
      tryAddCandidate(groqModel);
    }
  }

  // Priority 4: OpenRouter free models (dynamic discovered list, starting with openrouter/free)
  const openRouterSection = catalog.providers.find((p) => p.provider === 'openrouter');
  if (openRouterSection && (openRouterSection.configured || allowUnconfiguredForTesting)) {
    const openRouterFree = openRouterSection.models.find((m) => m.id === 'openrouter/free');
    tryAddCandidate(openRouterFree);
    for (const orModel of openRouterSection.models.slice(0, 2)) {
      tryAddCandidate(orModel);
    }
  }

  // Priority 5: Gemini as the final fallback, if configured and available
  const geminiSection = catalog.providers.find((p) => p.provider === 'gemini');
  if (geminiSection && (geminiSection.configured || allowUnconfiguredForTesting)) {
    const flashLite = geminiSection.models.find((m) => m.apiModelId === 'gemini-3.1-flash-lite');
    const hydrogen = geminiSection.models.find((m) => m.apiModelId === 'gemini-4-hydrogen');
    tryAddCandidate(flashLite);
    tryAddCandidate(hydrogen);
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
        category: err.category || 'NON_RETRYABLE_CLIENT_ERROR',
        reason: err.message,
      };
    }
    return {
      shouldFailover: err.retryable,
      status: err.status || 503,
      category: err.category || 'PROVIDER_UNAVAILABLE',
      reason: err.message,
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

  const rawStatus =
    typeof err?.status === 'number'
      ? err.status
      : typeof err?.statusCode === 'number'
      ? err.statusCode
      : 0;

  if (rawStatus === 400 || rawStatus === 401 || rawStatus === 403) {
    return {
      shouldFailover: false,
      status: rawStatus,
      category:
        rawStatus === 401
          ? 'AUTH_FAILURE'
          : rawStatus === 403
          ? 'PERMISSION_DENIED'
          : 'INVALID_REQUEST',
      reason: msg || `HTTP ${rawStatus}`,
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
    lower.includes('fetch failed')
  ) {
    return {
      shouldFailover: true,
      status: rawStatus || (lower.includes('rate') ? 429 : 503),
      category: rawStatus === 429 ? 'RATE_LIMIT' : 'PROVIDER_UNAVAILABLE',
      reason: msg || 'Temporary provider failure',
    };
  }

  return {
    shouldFailover: true,
    status: rawStatus || 503,
    category: 'PROVIDER_UNAVAILABLE',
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
      category: 'PROVIDER_UNAVAILABLE',
      retryable: true,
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

    if (!res.ok) {
      clearTimeout(timer);
      const errBody = await res.json().catch(() => null);
      const rawErrMessage =
        errBody?.error?.message ||
        errBody?.message ||
        `${providerName} returned HTTP ${res.status} for model ${candidate.apiModelId}`;

      const safeErrMessage = redactSensitiveOutput(String(rawErrMessage)).slice(0, 260);
      const isSafety =
        /content_policy|safety|moderation|flagged/i.test(safeErrMessage) && res.status === 400;

      // Note: On OpenRouter/Groq, HTTP 404 or 429 or 5xx means model/provider unavailable -> retryable failover
      // HTTP 401/403 or 400 invalid payload -> non-retryable unless model not found
      const isModelNotFoundIn400 =
        res.status === 400 && /not a valid model|model.*not found|no endpoints found|unavailable/i.test(safeErrMessage);

      const retryable =
        isModelNotFoundIn400 ||
        res.status === 404 ||
        res.status === 408 ||
        res.status === 429 ||
        res.status >= 500;

      throw new ProviderExecutionError({
        message: safeErrMessage,
        status: isModelNotFoundIn400 ? 404 : res.status,
        code: `${candidate.provider.toUpperCase()}_HTTP_${res.status}`,
        category:
          res.status === 429
            ? 'RATE_LIMIT'
            : res.status === 401
            ? 'AUTH_FAILURE'
            : res.status === 403
            ? 'PERMISSION_DENIED'
            : retryable
            ? 'MODEL_UNAVAILABLE'
            : 'INVALID_REQUEST',
        retryable,
        isSafetyRefusal: isSafety,
      });
    }

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (useStream && contentType.includes('text/event-stream') && res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let fullText = '';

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
                throw new ProviderExecutionError({
                  message: redactSensitiveOutput(String(parsed.error.message || 'Stream error')),
                  status: Number(parsed.error.code) || 503,
                  code: 'STREAM_PROVIDER_ERROR',
                  category: 'PROVIDER_UNAVAILABLE',
                  retryable: true,
                });
              }
              const delta = parsed?.choices?.[0]?.delta?.content;
              if (typeof delta === 'string' && delta.length > 0) {
                fullText += delta;
                req.onStreamDelta?.(delta);
              }
            } catch (parseErr) {
              if (parseErr instanceof ProviderExecutionError) throw parseErr;
            }
          }
        }
      } finally {
        clearTimeout(timer);
        reader.releaseLock();
      }

      if (!fullText.trim()) {
        throw new ProviderExecutionError({
          message: `${providerName} model ${candidate.name} returned an empty stream response.`,
          status: 503,
          code: 'EMPTY_PROVIDER_RESPONSE',
          category: 'MODEL_UNAVAILABLE',
          retryable: true,
        });
      }

      return { text: fullText.trim() };
    }

    clearTimeout(timer);
    const data = (await res.json()) as any;
    const text = data?.choices?.[0]?.message?.content;
    if (typeof text !== 'string' || !text.trim()) {
      throw new ProviderExecutionError({
        message: `${providerName} model ${candidate.name} returned an empty completion.`,
        status: 503,
        code: 'EMPTY_PROVIDER_RESPONSE',
        category: 'MODEL_UNAVAILABLE',
        retryable: true,
      });
    }

    if (useStream && req.onStreamDelta) {
      req.onStreamDelta(text.trim());
    }

    return { text: text.trim() };
  } catch (err: any) {
    clearTimeout(timer);
    if (err instanceof ProviderExecutionError) {
      throw err;
    }
    const isTimeout = err?.name === 'AbortError' || /timeout|aborted/i.test(String(err?.message || ''));
    throw new ProviderExecutionError({
      message: isTimeout
        ? `${providerName} request timed out after ${Math.round(timeoutMs / 1000)}s.`
        : `Temporary ${providerName} network error.`,
      status: isTimeout ? 504 : 503,
      code: isTimeout ? 'PROVIDER_TIMEOUT' : 'PROVIDER_NETWORK_ERROR',
      category: isTimeout ? 'TIMEOUT' : 'PROVIDER_UNAVAILABLE',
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
    const status = typeof err?.status === 'number' ? err.status : 503;
    const isNonRetryable = status === 400 || status === 401 || status === 403;
    throw new ProviderExecutionError({
      message: redactSensitiveOutput(String(err?.message || 'Gemini generation error')).slice(0, 240),
      status,
      code: `GEMINI_HTTP_${status}`,
      category:
        status === 429
          ? 'RATE_LIMIT'
          : isNonRetryable
          ? 'INVALID_REQUEST'
          : 'PROVIDER_UNAVAILABLE',
      retryable: !isNonRetryable,
    });
  }
}

/**
 * Centralized Multi-Provider Router with Automatic Model Failover & Intelligent Retry.
 *
 * - Routes requests to the selected provider & model (Google Gemini, Groq, OpenRouter).
 * - Automatically fails over up to 3 alternative models across providers when a retryable failure occurs.
 * - Never retries on 400, 401, 403, or safety refusals.
 * - Never switches providers if partial streaming deltas have already been sent to the client.
 * - Preserves the user's selected model permanently while reporting which model answered.
 */
export async function executeMultiProviderChatWithFailover(
  req: MultiProviderChatRequest
): Promise<MultiProviderChatResult> {
  const catalog = await getMultiProviderModelCatalog({
    geminiClientOverride: req.geminiClient,
  });

  const primaryCandidate = resolveRequestedModel(
    catalog,
    req.requestedModel,
    req.requestedProvider
  );

  const candidateChain = buildFailoverCandidateChain(
    primaryCandidate,
    catalog,
    3,
    Boolean(req.testAdapterOverride)
  );
  const failoverHistory: FailoverAttemptRecord[] = [];
  const totalBudgetMs = req.timeoutBudgetMs || 45_000;
  const startedAt = Date.now();

  let streamedAnyDelta = false;
  let lastError: any = null;

  const wrappedOnStreamDelta = (delta: string) => {
    if (!delta) return;
    streamedAnyDelta = true;
    req.onStreamDelta?.(delta);
  };

  for (let idx = 0; idx < candidateChain.length; idx++) {
    const candidate = candidateChain[idx];
    const remainingBudgetMs = Math.max(4000, totalBudgetMs - (Date.now() - startedAt));
    const perAttemptTimeoutMs = Math.min(
      idx < candidateChain.length - 1 ? 14_000 : 18_000,
      remainingBudgetMs
    );

    const attemptStart = Date.now();

    try {
      let responseText = '';
      let rawGeminiResponse: any = undefined;

      if (req.testAdapterOverride) {
        const testOut = await req.testAdapterOverride(candidate, {
          ...req,
          onStreamDelta: wrappedOnStreamDelta,
        });
        responseText = testOut.text;
        rawGeminiResponse = testOut.rawResponse;
      } else if (candidate.provider === 'gemini') {
        const geminiOut = await executeGeminiProvider(
          candidate,
          { ...req, onStreamDelta: wrappedOnStreamDelta },
          perAttemptTimeoutMs
        );
        responseText = geminiOut.text;
        rawGeminiResponse = geminiOut.rawResponse;
      } else {
        const oaOut = await executeOpenAICompatibleProvider(
          candidate,
          { ...req, onStreamDelta: wrappedOnStreamDelta },
          perAttemptTimeoutMs
        );
        responseText = oaOut.text;
      }

      const failoverUsed = idx > 0;
      const attributionLabel = `Response generated using ${candidate.providerLabel} · ${candidate.shortName || candidate.name}`;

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
        attemptsCount: idx + 1,
        failoverHistory,
        attributionLabel,
        rawGeminiResponse,
        streamedAnyDelta,
      };
    } catch (err: any) {
      lastError = err;
      const decision = shouldTriggerModelFailover(err);
      failoverHistory.push({
        provider: candidate.provider,
        providerLabel: candidate.providerLabel,
        modelId: candidate.id,
        modelName: candidate.shortName || candidate.name,
        status: decision.status,
        reason: decision.reason,
        durationMs: Date.now() - attemptStart,
      });

      // Safeguard: Never retry or switch models if partial tokens were already streamed,
      // or if the error is non-retryable (400, 401, 403, safety refusal).
      const nextCandidate = candidateChain[idx + 1];
      if (streamedAnyDelta || !decision.shouldFailover || !nextCandidate) {
        break;
      }

      // Emit real-time failover notice before exponential backoff
      const switchMessage = `Model unavailable. Switching to ${nextCandidate.shortName || nextCandidate.name}...`;
      req.onFailoverSwitch?.({
        fromProvider: candidate.provider,
        fromModelId: candidate.id,
        fromModelName: candidate.shortName || candidate.name,
        toProvider: nextCandidate.provider,
        toModelId: nextCandidate.id,
        toModelName: nextCandidate.shortName || nextCandidate.name,
        message: switchMessage,
        attemptIndex: idx + 1,
      });

      // Exponential backoff (250ms, 500ms, 1000ms) for temporary failures
      const backoffMs = Math.min(1200, 250 * Math.pow(2, idx));
      await new Promise((resolve) => setTimeout(resolve, backoffMs));
    }
  }

  const finalDecision = shouldTriggerModelFailover(lastError);
  const isOpenRouterFreeUnavailable =
    primaryCandidate.id === 'openrouter/free' && finalDecision.shouldFailover;

  const userFriendlyMessage = isOpenRouterFreeUnavailable
    ? 'The default OpenRouter free router (openrouter/free) is temporarily unavailable. Please select another free model from the model selector or configure a backup provider.'
    : finalDecision.status === 401 || finalDecision.status === 403
    ? `Authentication failed for ${primaryCandidate.providerLabel}. Verify that your server API key is valid.`
    : finalDecision.category === 'SAFETY_REFUSAL'
    ? 'This request could not be completed due to content safety policy restrictions.'
    : `Selected model (${primaryCandidate.shortName || primaryCandidate.name}) and backup providers are temporarily unavailable. Please try again or choose another model.`;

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
      status: finalDecision.status || 503,
      code:
        lastError instanceof ProviderExecutionError
          ? lastError.code
          : 'MULTI_PROVIDER_GENERATION_FAILED',
      category: finalDecision.category || 'API_UNAVAILABLE',
      message: userFriendlyMessage,
      retryable: finalDecision.shouldFailover,
      retryAfterSec: finalDecision.status === 429 ? 5 : 3,
    },
  };
}
