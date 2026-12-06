/**
 * CENTRALIZED CLIENT API ERROR HANDLER & RETRY UTILITY
 *
 * Covers all production failure categories cleanly without exposing raw stack traces
 * or leaving the interface stuck in an infinite loading state.
 * Includes Retry-After awareness, exponential backoff with randomized jitter,
 * strict retry limits, and anonymous session client IDs for fair NAT concurrency.
 */

export type ApiErrorCategory =
  | 'API_UNAVAILABLE'
  | 'BACKEND_ROUTING_ERROR'
  | 'BACKEND_NOT_CONFIGURED'
  | 'REQUEST_TIMEOUT'
  | 'RATE_LIMIT_EXCEEDED'
  | 'AUTH_FAILURE'
  | 'PROVIDER_AUTH_FAILURE'
  | 'PAYMENT_REQUIRED'
  | 'INSUFFICIENT_PERMISSIONS'
  | 'INVALID_REQUEST'
  | 'MODEL_NOT_FOUND'
  | 'MODEL_UNAVAILABLE'
  | 'PROVIDER_QUOTA'
  | 'PROVIDER_OVERLOAD'
  | 'PROVIDER_5XX'
  | 'MALFORMED_RESPONSE'
  | 'STREAM_INTERRUPTED'
  | 'CAPACITY_QUEUE_FULL'
  | 'CAPACITY_QUEUE_TIMEOUT'
  | 'DUPLICATE_IN_FLIGHT'
  | 'FILE_PROCESSING_FAILURE'
  | 'DATABASE_FAILURE'
  | 'NETWORK_INTERRUPTION';

export interface NormalizedApiError {
  category: ApiErrorCategory;
  code: string;
  status?: number;
  userMessage: string;
  retryable: boolean;
  retryAfterSec?: number;
  requestId?: string;
}

export const HIGH_TRAFFIC_MESSAGE =
  "Omnia couldn't complete your request. The selected model is temporarily unavailable — please click Retry or switch models.";

const CLIENT_ID_STORAGE_KEY = 'vizra_session_client_id_v1';
let memoryClientId: string | null = null;

/**
 * Generates a lightweight anonymous per-tab client ID so users behind a shared NAT/proxy IP
 * each receive fair concurrency slots without tracking personal identity.
 */
export function getOrCreateVizraClientId(): string {
  if (memoryClientId) return memoryClientId;
  try {
    const existing = window.sessionStorage.getItem(CLIENT_ID_STORAGE_KEY);
    if (existing && /^[a-z0-9_-]{16,64}$/i.test(existing)) {
      memoryClientId = existing;
      return existing;
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '').slice(0, 24)
        : `vc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}${Math.random().toString(36).slice(2, 8)}`;
    window.sessionStorage.setItem(CLIENT_ID_STORAGE_KEY, generated);
    memoryClientId = generated;
    return generated;
  } catch {
    memoryClientId = `vc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}${Math.random().toString(36).slice(2, 8)}`;
    return memoryClientId;
  }
}

export function parseRetryAfterHeaderMs(headerVal: string | null | undefined): number | undefined {
  if (!headerVal || !headerVal.trim()) return undefined;
  const trimmed = headerVal.trim();
  const secs = Number(trimmed);
  if (Number.isFinite(secs) && secs > 0) {
    return Math.round(secs * 1000);
  }
  const dateMs = Date.parse(trimmed);
  if (Number.isFinite(dateMs)) {
    const diff = dateMs - Date.now();
    if (diff > 0) return diff;
  }
  return undefined;
}

export function classifyApiError(
  status?: number,
  serverCode?: string,
  serverMessage?: string,
  err?: unknown,
  retryAfterSec?: number
): NormalizedApiError {
  const code = (serverCode || '').toUpperCase();
  const rawMsg =
    (typeof serverMessage === 'string' && serverMessage) ||
    (err instanceof Error ? err.message : '') ||
    '';

  if (err instanceof DOMException && err.name === 'AbortError') {
    return {
      category: 'REQUEST_TIMEOUT',
      code: 'REQUEST_ABORTED',
      status,
      userMessage: "Omnia couldn't complete your request. The request timed out or was cancelled — click Retry to try again.",
      retryable: true,
      retryAfterSec: retryAfterSec ?? 2,
    };
  }

  if (
    err instanceof TypeError ||
    /failed to fetch|networkerror|load failed|network request failed/i.test(rawMsg)
  ) {
    return {
      category: 'NETWORK_INTERRUPTION',
      code: 'NETWORK_ERROR',
      status,
      userMessage: "Omnia couldn't complete your request. Network connection interrupted — check your connection and click Retry.",
      retryable: true,
      retryAfterSec: retryAfterSec ?? 2,
    };
  }

  if (code === 'DUPLICATE_IN_FLIGHT') {
    return {
      category: 'DUPLICATE_IN_FLIGHT',
      code,
      status: status || 429,
      userMessage: 'Your previous identical request is already being processed. Please wait a moment.',
      retryable: true,
      retryAfterSec: retryAfterSec ?? 2,
    };
  }

  if (code === 'CAPACITY_QUEUE_FULL' || code === 'GLOBAL_RATE_LIMIT' || code === 'USER_CONCURRENCY_LIMIT') {
    return {
      category: 'CAPACITY_QUEUE_FULL',
      code,
      status: status || 503,
      userMessage:
        serverMessage && serverMessage.length < 220
          ? serverMessage
          : 'Omnia is currently handling high demand. Your message is preserved — please retry in a few seconds.',
      retryable: true,
      retryAfterSec: retryAfterSec ?? 5,
    };
  }

  if (code === 'CAPACITY_QUEUE_TIMEOUT') {
    return {
      category: 'CAPACITY_QUEUE_TIMEOUT',
      code,
      status: status || 503,
      userMessage: 'Capacity wait time exceeded under heavy traffic. Your message is preserved — click Retry to try again.',
      retryable: true,
      retryAfterSec: retryAfterSec ?? 4,
    };
  }

  if (code === 'BACKEND_ROUTING_ERROR' || status === 405) {
    return {
      category: 'BACKEND_ROUTING_ERROR',
      code: code || 'BACKEND_ROUTING_ERROR',
      status: status || 405,
      userMessage:
        serverMessage && serverMessage.length < 280
          ? serverMessage
          : 'VIZRA API endpoint did not handle this request (HTTP 405 / HTML fallback). Verify the backend deployment routing.',
      retryable: false,
    };
  }

  if (code === 'SERVER_AI_PROVIDERS_NOT_CONFIGURED' || code.includes('NOT_CONFIGURED')) {
    return {
      category: 'BACKEND_NOT_CONFIGURED',
      code: code || 'BACKEND_NOT_CONFIGURED',
      status: status || 503,
      userMessage:
        serverMessage && serverMessage.length < 280
          ? serverMessage
          : 'No AI provider API keys are configured on the server. Configure GEMINI_API_KEY, GROQ_API_KEY, or OPENROUTER_API_KEY.',
      retryable: false,
    };
  }

  if (code === 'MALFORMED_PROVIDER_RESPONSE' || code === 'MALFORMED_RESPONSE') {
    return {
      category: 'MALFORMED_RESPONSE',
      code,
      status: status || 502,
      userMessage:
        serverMessage && serverMessage.length < 240
          ? serverMessage
          : 'The AI service returned a malformed response. Your message is preserved — please click Retry.',
      retryable: true,
      retryAfterSec: retryAfterSec ?? 2,
    };
  }

  if (code === 'STREAM_INTERRUPTED') {
    return {
      category: 'STREAM_INTERRUPTED',
      code,
      status: status || 503,
      userMessage:
        serverMessage && serverMessage.length < 240
          ? serverMessage
          : 'The live response stream was interrupted. Your message is preserved — click Retry to try again.',
      retryable: true,
      retryAfterSec: retryAfterSec ?? 2,
    };
  }

  if (status === 408 || status === 504 || code.includes('TIMEOUT')) {
    return {
      category: 'REQUEST_TIMEOUT',
      code: code || 'REQUEST_TIMEOUT',
      status: status || 504,
      userMessage:
        serverMessage && serverMessage.length < 240
          ? serverMessage
          : 'Request timed out while waiting for the AI provider. Your message is preserved — please click Retry.',
      retryable: true,
      retryAfterSec: retryAfterSec ?? 3,
    };
  }

  if (status === 402 || code === 'CREDIT_LIMIT_EXCEEDED' || code.includes('PAYMENT_REQUIRED')) {
    const isProviderPayment = code.includes('PAYMENT_REQUIRED') || /provider|openrouter|groq|gemini/i.test(rawMsg);
    return {
      category: isProviderPayment ? 'PAYMENT_REQUIRED' : 'PROVIDER_QUOTA',
      code: code || 'PAYMENT_REQUIRED',
      status: 402,
      userMessage:
        serverMessage && serverMessage.length < 240
          ? serverMessage
          : 'Credits exhausted or payment required (HTTP 402). Switch to a free model or check your billing plan.',
      retryable: false,
    };
  }

  if (
    status === 429 ||
    code.includes('RATE_LIMIT') ||
    code.includes('QUOTA') ||
    /resource_exhausted|quota|too many requests/i.test(rawMsg)
  ) {
    const isQuota = code.includes('QUOTA') || /resource_exhausted|quota/i.test(rawMsg);
    return {
      category: isQuota ? 'PROVIDER_QUOTA' : 'RATE_LIMIT_EXCEEDED',
      code: code || (isQuota ? 'PROVIDER_QUOTA' : 'RATE_LIMIT_EXCEEDED'),
      status: status || 429,
      userMessage:
        serverMessage && serverMessage.length < 240
          ? serverMessage
          : 'Rate limit reached (HTTP 429). Your message is preserved — please wait a few seconds and click Retry, or switch models.',
      retryable: true,
      retryAfterSec: retryAfterSec ?? 5,
    };
  }

  // Distinguish upstream provider API key failure (401) from user session expiry (401)
  if (
    code.includes('PROVIDER_AUTH') ||
    code.startsWith('GEMINI_HTTP_401') ||
    code.startsWith('GROQ_HTTP_401') ||
    code.startsWith('OPENROUTER_HTTP_401') ||
    (status === 401 && /api key|provider|openrouter|groq|gemini/i.test(rawMsg))
  ) {
    return {
      category: 'PROVIDER_AUTH_FAILURE',
      code: code || 'PROVIDER_AUTH_FAILURE',
      status: 401,
      userMessage:
        serverMessage && serverMessage.length < 240
          ? serverMessage
          : 'AI provider API authentication failed (HTTP 401). Verify the configured server API key or switch to another provider.',
      retryable: false,
    };
  }

  if (status === 401 || code.includes('AUTH') || code.includes('TOKEN')) {
    return {
      category: 'AUTH_FAILURE',
      code: code || 'AUTH_FAILURE',
      status: 401,
      userMessage:
        serverMessage && serverMessage.length < 220
          ? serverMessage
          : 'Your session needs to be refreshed. Please sign in again to continue.',
      retryable: false,
    };
  }

  if (status === 403 || code.includes('PERMISSION') || code.includes('AGE_ASSURANCE')) {
    return {
      category: 'INSUFFICIENT_PERMISSIONS',
      code: code || 'INSUFFICIENT_PERMISSIONS',
      status: 403,
      userMessage:
        serverMessage && serverMessage.length < 240
          ? serverMessage
          : 'Access denied (HTTP 403). You do not have permission to perform this action.',
      retryable: false,
    };
  }

  if (status === 404 || code === 'MODEL_NOT_FOUND') {
    return {
      category: 'MODEL_NOT_FOUND',
      code: code || 'MODEL_NOT_FOUND',
      status: 404,
      userMessage:
        serverMessage && serverMessage.length < 240
          ? serverMessage
          : 'Selected AI model or API route was not found (HTTP 404). Please select another model.',
      retryable: true,
      retryAfterSec: retryAfterSec ?? 2,
    };
  }

  if (
    status === 400 ||
    status === 413 ||
    status === 422 ||
    code.includes('INVALID_') ||
    code.includes('PROMPT_POLICY') ||
    code.includes('SAFETY')
  ) {
    const isFile =
      status === 413 || code.includes('ATTACHMENT') || code.includes('FILE');
    return {
      category: isFile ? 'FILE_PROCESSING_FAILURE' : 'INVALID_REQUEST',
      code: code || (isFile ? 'FILE_PROCESSING_FAILURE' : 'INVALID_REQUEST'),
      status: status || 400,
      userMessage:
        serverMessage && serverMessage.length < 240
          ? serverMessage
          : isFile
          ? 'The uploaded file could not be processed. Ensure it is under 10 MB and a supported format.'
          : 'The request could not be processed (HTTP 400). Please review your input and try again.',
      retryable: false,
    };
  }

  if (status === 503 || code.includes('MODEL_UNAVAILABLE') || code.includes('OVERLOAD')) {
    return {
      category: code.includes('OVERLOAD') ? 'PROVIDER_OVERLOAD' : 'MODEL_UNAVAILABLE',
      code: code || 'SERVICE_UNAVAILABLE',
      status: 503,
      userMessage:
        serverMessage && serverMessage.length < 240
          ? serverMessage
          : "Omnia couldn't complete your request. The selected model is temporarily unavailable (HTTP 503) — click Retry or choose another model.",
      retryable: true,
      retryAfterSec: retryAfterSec ?? 4,
    };
  }

  if (status === 500 || status === 502) {
    return {
      category: 'PROVIDER_5XX',
      code: code || `HTTP_${status}`,
      status,
      userMessage:
        serverMessage && serverMessage.length < 240
          ? serverMessage
          : `Omnia couldn't complete your request (HTTP ${status}). Your message is preserved — please click Retry.`,
      retryable: true,
      retryAfterSec: retryAfterSec ?? 3,
    };
  }

  if (code.includes('DATABASE') || code.includes('FIRESTORE')) {
    return {
      category: 'DATABASE_FAILURE',
      code: code || 'DATABASE_FAILURE',
      status: status || 500,
      userMessage: "Omnia couldn't complete your request due to a temporary storage error — please retry shortly.",
      retryable: true,
      retryAfterSec: retryAfterSec ?? 3,
    };
  }

  return {
    category: 'API_UNAVAILABLE',
    code: code || 'UPSTREAM_ERROR',
    status: status || 500,
    userMessage:
      serverMessage && serverMessage.length < 240
        ? serverMessage
        : "Omnia couldn't complete your request. Your message is preserved — please click Retry.",
    retryable: true,
    retryAfterSec: retryAfterSec ?? 3,
  };
}

export interface FetchWithRetryOptions {
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  signal?: AbortSignal;
  onRetry?: (info: { attempt: number; delayMs: number; status?: number }) => void;
}

function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Request aborted', 'AbortError'));
      return;
    }
    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException('Request aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function computeClientBackoffMs(
  attempt: number,
  baseDelayMs: number,
  maxDelayMs: number,
  retryAfterMs?: number
): number {
  const exp = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, attempt));
  // Randomized jitter (50%–100%) to avoid synchronized client retry storms
  const jittered = Math.round(exp * (0.5 + Math.random() * 0.5));
  if (retryAfterMs !== undefined && retryAfterMs > 0) {
    return Math.min(maxDelayMs, Math.max(jittered, retryAfterMs));
  }
  return jittered;
}

export interface ApiHealthSignalDetail {
  kind: 'ok' | 'heavy_traffic' | 'limited_access';
  status?: number;
  latencyMs?: number;
  timestamp: number;
}

export const API_HEALTH_SIGNAL_EVENT = 'vizra:api-health-signal';

function emitApiHealthSignal(detail: ApiHealthSignalDetail): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent<ApiHealthSignalDetail>(API_HEALTH_SIGNAL_EVENT, { detail }));
  } catch {
    // Ignore event dispatch failures in non-browser environments
  }
}

/**
 * Executes fetch() with a strict per-attempt timeout, anonymous X-Vizra-Client-Id header
 * for fair concurrency, Retry-After awareness, and exponential backoff with randomized jitter
 * for transient failures (429/500/502/503/504/network hiccups).
 * Never retries 400/401/403/404/413/422 validation or authentication failures.
 */
export async function fetchWithRetry(
  url: string,
  init: RequestInit,
  options: FetchWithRetryOptions = {}
): Promise<Response> {
  const {
    timeoutMs = 34000,
    maxRetries = 2,
    baseDelayMs = 700,
    maxDelayMs = 6000,
    signal,
    onRetry,
  } = options;

  const isInternalApi = url.startsWith('/api/') && !url.startsWith('/api/health');
  const effectiveSignal = signal ?? init.signal ?? undefined;
  const headers = new Headers(init.headers || {});
  if (url.startsWith('/api/') && !headers.has('X-Vizra-Client-Id')) {
    headers.set('X-Vizra-Client-Id', getOrCreateVizraClientId());
  }

  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (effectiveSignal?.aborted) {
      throw new DOMException('Request aborted', 'AbortError');
    }

    const attemptController = new AbortController();
    const onExternalAbort = () => attemptController.abort();
    if (effectiveSignal) {
      effectiveSignal.addEventListener('abort', onExternalAbort, { once: true });
    }

    const timeoutId = window.setTimeout(() => attemptController.abort(), timeoutMs);
    const attemptStartedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();

    try {
      const response = await fetch(url, {
        ...init,
        headers,
        signal: attemptController.signal,
      });

      window.clearTimeout(timeoutId);
      if (effectiveSignal) {
        effectiveSignal.removeEventListener('abort', onExternalAbort);
      }

      const elapsedMs = Math.round(
        (typeof performance !== 'undefined' ? performance.now() : Date.now()) - attemptStartedAt
      );

      const isTransientStatus =
        response.status === 429 ||
        response.status === 500 ||
        response.status === 502 ||
        response.status === 503 ||
        response.status === 504;

      if (isInternalApi) {
        if (response.status === 503 || response.status === 500) {
          emitApiHealthSignal({
            kind: 'limited_access',
            status: response.status,
            latencyMs: elapsedMs,
            timestamp: Date.now(),
          });
        } else if (response.status === 429 || response.status === 502 || response.status === 504) {
          emitApiHealthSignal({
            kind: 'heavy_traffic',
            status: response.status,
            latencyMs: elapsedMs,
            timestamp: Date.now(),
          });
        } else if (response.ok) {
          emitApiHealthSignal({
            kind: 'ok',
            status: response.status,
            latencyMs: elapsedMs,
            timestamp: Date.now(),
          });
        }
      }

      // Never auto-retry if backend already exhausted server-side retries & multi-provider failover
      const backendFailoverExhausted =
        response.headers.get('X-Vizra-Failover-Exhausted') === 'true';

      if (!isTransientStatus || backendFailoverExhausted || attempt === maxRetries) {
        return response;
      }

      // Never auto-retry DUPLICATE_IN_FLIGHT (wait for the original request instead)
      if (response.status === 429) {
        try {
          const cloned = response.clone();
          const body = await cloned.json();
          if (body?.error?.code === 'DUPLICATE_IN_FLIGHT') {
            return response;
          }
        } catch {
          // non-JSON 429 body — treat as retryable
        }
      }

      const retryAfterMs = parseRetryAfterHeaderMs(response.headers.get('Retry-After'));
      const delay = computeClientBackoffMs(attempt, baseDelayMs, maxDelayMs, retryAfterMs);
      onRetry?.({ attempt: attempt + 1, delayMs: delay, status: response.status });
      await sleepWithAbort(delay, effectiveSignal);
    } catch (err) {
      window.clearTimeout(timeoutId);
      if (effectiveSignal) {
        effectiveSignal.removeEventListener('abort', onExternalAbort);
      }
      lastError = err;

      if (isInternalApi && !effectiveSignal?.aborted) {
        emitApiHealthSignal({
          kind: 'limited_access',
          timestamp: Date.now(),
        });
      }

      if (effectiveSignal?.aborted || attempt === maxRetries) {
        throw err;
      }

      const delay = computeClientBackoffMs(attempt, baseDelayMs, maxDelayMs);
      onRetry?.({ attempt: attempt + 1, delayMs: delay });
      await sleepWithAbort(delay, effectiveSignal);
    }
  }

  throw lastError;
}
