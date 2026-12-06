import {
  AIProviderId,
  DiscoveredAIModel,
  MultiProviderCatalogResponse,
  ReasoningEffortLevel,
} from '../types/ai';

const MODEL_PREF_STORAGE_KEY = 'omnia_selected_model_v1';
const USER_PREFS_STORAGE_KEY = 'omnia_user_preferences_v1';

export interface PersistedModelSelection {
  provider: AIProviderId;
  modelId: string;
  reasoningEffort: ReasoningEffortLevel;
}

const DEFAULT_FALLBACK_MODELS: DiscoveredAIModel[] = [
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
    providerConfigured: true,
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
    providerConfigured: true,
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
    providerConfigured: true,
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
    providerConfigured: true,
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
    providerConfigured: true,
  },
  {
    id: 'llama-3.3-70b-versatile',
    apiModelId: 'llama-3.3-70b-versatile',
    name: 'Llama 3.3 70B Versatile',
    shortName: 'Llama 3.3 70B',
    provider: 'groq',
    providerLabel: 'Groq',
    description: 'Ultra-low-latency Groq LPU inference (128K context).',
    badge: 'Versatile',
    isFree: false,
    isDefaultForProvider: true,
    contextLength: 131072,
    supportsStreaming: true,
    supportsVision: false,
    supportsWebSearch: false,
    providerConfigured: false,
  },
  {
    id: 'llama-3.1-8b-instant',
    apiModelId: 'llama-3.1-8b-instant',
    name: 'Llama 3.1 8B Instant',
    shortName: 'Llama 3.1 8B',
    provider: 'groq',
    providerLabel: 'Groq',
    description: 'Sub-second Groq LPU generation (128K context).',
    badge: 'Instant',
    isFree: false,
    contextLength: 131072,
    supportsStreaming: true,
    supportsVision: false,
    supportsWebSearch: false,
    providerConfigured: false,
  },
  {
    id: 'deepseek-r1-distill-llama-70b',
    apiModelId: 'deepseek-r1-distill-llama-70b',
    name: 'DeepSeek R1 Distill Llama 70B',
    shortName: 'DeepSeek R1 70B',
    provider: 'groq',
    providerLabel: 'Groq',
    description: 'Chain-of-thought reasoning on Groq LPU hardware.',
    badge: 'Reasoning',
    isFree: false,
    contextLength: 131072,
    supportsStreaming: true,
    supportsVision: false,
    supportsWebSearch: false,
    providerConfigured: false,
  },
  {
    id: 'openrouter/free',
    apiModelId: 'openrouter/free',
    name: 'OpenRouter Auto Free (openrouter/free)',
    shortName: 'OpenRouter Free',
    provider: 'openrouter',
    providerLabel: 'OpenRouter',
    description: 'Automatic router across high-availability free OpenRouter frontier models.',
    badge: 'FREE',
    isFree: true,
    isDefaultForProvider: true,
    contextLength: 200000,
    supportsStreaming: true,
    supportsVision: true,
    supportsWebSearch: false,
    providerConfigured: false,
  },
];

export const INITIAL_CATALOG_SNAPSHOT: MultiProviderCatalogResponse = {
  providers: [
    {
      provider: 'gemini',
      label: 'Google Gemini',
      configured: true,
      defaultModelId: 'omnia-1.0',
      models: DEFAULT_FALLBACK_MODELS.filter((m) => m.provider === 'gemini'),
      lastFetchedAt: new Date().toISOString(),
      cached: true,
    },
    {
      provider: 'groq',
      label: 'Groq',
      configured: false,
      defaultModelId: 'llama-3.3-70b-versatile',
      models: DEFAULT_FALLBACK_MODELS.filter((m) => m.provider === 'groq'),
      lastFetchedAt: new Date().toISOString(),
      cached: true,
    },
    {
      provider: 'openrouter',
      label: 'OpenRouter — Free Models',
      configured: false,
      defaultModelId: 'openrouter/free',
      models: DEFAULT_FALLBACK_MODELS.filter((m) => m.provider === 'openrouter'),
      lastFetchedAt: new Date().toISOString(),
      cached: true,
    },
  ],
  allModels: DEFAULT_FALLBACK_MODELS,
  defaultModelId: 'omnia-1.0',
  defaultOpenRouterModelId: 'openrouter/free',
  cachedAt: new Date().toISOString(),
};

let currentCatalog: MultiProviderCatalogResponse = INITIAL_CATALOG_SNAPSHOT;
let inFlightFetch: Promise<MultiProviderCatalogResponse> | null = null;
const catalogSubscribers = new Set<(catalog: MultiProviderCatalogResponse) => void>();

export function getCachedModelCatalog(): MultiProviderCatalogResponse {
  return currentCatalog;
}

export function subscribeToModelCatalog(
  listener: (catalog: MultiProviderCatalogResponse) => void
): () => void {
  catalogSubscribers.add(listener);
  return () => {
    catalogSubscribers.delete(listener);
  };
}

function notifyCatalogSubscribers() {
  for (const fn of catalogSubscribers) {
    try {
      fn(currentCatalog);
    } catch {
      // ignore subscriber errors
    }
  }
}

export async function fetchLiveModelCatalog(
  forceRefresh = false
): Promise<MultiProviderCatalogResponse> {
  if (!forceRefresh && inFlightFetch) {
    return inFlightFetch;
  }

  const task = (async () => {
    try {
      const url = forceRefresh ? `/api/models?refresh=true&t=${Date.now()}` : '/api/models';
      const res = await fetch(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) {
        return currentCatalog;
      }
      const data = (await res.json()) as MultiProviderCatalogResponse;
      if (data && Array.isArray(data.providers) && Array.isArray(data.allModels)) {
        currentCatalog = data;
        notifyCatalogSubscribers();
      }
      return currentCatalog;
    } catch {
      return currentCatalog;
    } finally {
      inFlightFetch = null;
    }
  })();

  inFlightFetch = task;
  return task;
}

export function inferProviderFromModelId(
  modelId: string,
  catalog: MultiProviderCatalogResponse = currentCatalog
): AIProviderId {
  const cleanId = modelId.trim();
  const lower = cleanId.toLowerCase();
  const match = catalog.allModels.find(
    (m: DiscoveredAIModel) =>
      m.id.toLowerCase() === lower || m.apiModelId.toLowerCase() === lower
  );
  if (match) return match.provider;
  if (lower === 'openrouter/free' || lower.endsWith(':free')) {
    return 'openrouter';
  }
  if (
    /^(llama-|deepseek-|qwen-|gemma2-|mixtral-)/i.test(lower) ||
    /^(openai\/gpt-oss-|qwen\/qwen|qwen\/qwq|meta-llama\/|moonshotai\/)/i.test(lower)
  ) {
    return 'groq';
  }
  if (lower.includes('/')) {
    return 'openrouter';
  }
  return 'gemini';
}

export function findModelInCatalog(
  modelId: string,
  catalog: MultiProviderCatalogResponse = currentCatalog
): DiscoveredAIModel | undefined {
  return catalog.allModels.find(
    (m: DiscoveredAIModel) =>
      m.id.toLowerCase() === modelId.toLowerCase() ||
      m.apiModelId.toLowerCase() === modelId.toLowerCase()
  );
}

export function findModelMetadata(
  modelId: string,
  catalog: MultiProviderCatalogResponse = currentCatalog
): DiscoveredAIModel {
  const found = findModelInCatalog(modelId, catalog);
  if (found) return found;

  const provider = inferProviderFromModelId(modelId, catalog);
  const shortLabel =
    modelId === 'openrouter/free'
      ? 'OpenRouter Free'
      : modelId
          .replace(/:free$/i, '')
          .split('/')
          .pop() || modelId;

  return {
    id: modelId,
    apiModelId: modelId,
    name: modelId,
    shortName: shortLabel,
    provider,
    providerLabel:
      provider === 'groq' ? 'Groq' : provider === 'openrouter' ? 'OpenRouter' : 'Google Gemini',
    description: `${provider === 'openrouter' ? 'Free OpenRouter' : provider === 'groq' ? 'Groq LPU' : 'Gemini'} model.`,
    badge: provider === 'openrouter' ? 'FREE' : 'Model',
    isFree: provider === 'openrouter',
    supportsStreaming: true,
    supportsVision: false,
    supportsWebSearch: provider === 'gemini',
    providerConfigured: true,
  };
}

export function loadPersistedModelSelection(): PersistedModelSelection {
  if (typeof window === 'undefined') {
    return { provider: 'gemini', modelId: 'omnia-1.0', reasoningEffort: 'medium' };
  }
  try {
    const raw = localStorage.getItem(MODEL_PREF_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.modelId === 'string' && parsed.modelId.trim()) {
        const provider: AIProviderId =
          parsed.provider === 'groq' || parsed.provider === 'openrouter' || parsed.provider === 'gemini'
            ? parsed.provider
            : inferProviderFromModelId(parsed.modelId);
        const reasoningEffort: ReasoningEffortLevel =
          parsed.reasoningEffort === 'low' || parsed.reasoningEffort === 'high'
            ? parsed.reasoningEffort
            : 'medium';
        return {
          provider,
          modelId: parsed.modelId.trim(),
          reasoningEffort,
        };
      }
    }

    // Also check general user preferences if present
    const userPrefsRaw = localStorage.getItem(USER_PREFS_STORAGE_KEY);
    if (userPrefsRaw) {
      const userPrefs = JSON.parse(userPrefsRaw);
      if (typeof userPrefs?.selectedModel === 'string' && userPrefs.selectedModel.trim()) {
        return {
          provider: userPrefs.selectedProvider || inferProviderFromModelId(userPrefs.selectedModel),
          modelId: userPrefs.selectedModel.trim(),
          reasoningEffort: userPrefs.reasoningEffort || 'medium',
        };
      }
    }
  } catch {
    // ignore storage errors
  }

  return { provider: 'gemini', modelId: 'omnia-1.0', reasoningEffort: 'medium' };
}

export function savePersistedModelSelection(selection: Partial<PersistedModelSelection>): PersistedModelSelection {
  const current = loadPersistedModelSelection();
  const nextModelId = selection.modelId?.trim() || current.modelId;
  const nextProvider = selection.provider || inferProviderFromModelId(nextModelId);
  const nextEffort = selection.reasoningEffort || current.reasoningEffort || 'medium';

  const updated: PersistedModelSelection = {
    provider: nextProvider,
    modelId: nextModelId,
    reasoningEffort: nextEffort,
  };

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(MODEL_PREF_STORAGE_KEY, JSON.stringify(updated));
      const userPrefsRaw = localStorage.getItem(USER_PREFS_STORAGE_KEY);
      if (userPrefsRaw) {
        const userPrefs = JSON.parse(userPrefsRaw);
        localStorage.setItem(
          USER_PREFS_STORAGE_KEY,
          JSON.stringify({
            ...userPrefs,
            selectedProvider: updated.provider,
            selectedModel: updated.modelId,
            reasoningEffort: updated.reasoningEffort,
          })
        );
      }
    } catch {
      // ignore storage errors
    }
  }

  return updated;
}
