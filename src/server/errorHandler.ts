import type { Response } from 'express';
import { sanitizeServerError } from './security';

export type ServerErrorCategory =
  | 'API_UNAVAILABLE'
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
  | 'RETRIEVAL_FAILURE'
  | 'NETWORK_ERROR'
  | 'FILE_PROCESSING_FAILURE'
  | 'DATABASE_FAILURE'
  | 'SAFETY_REFUSAL'
  | 'NONE'
  | 'UNKNOWN';

export const HIGH_TRAFFIC_USER_MESSAGE =
  "Omnia couldn't complete your request. The selected model is experiencing temporary high demand — please click Retry or switch models.";

export interface ClassifiedServerError {
  status: number;
  category: ServerErrorCategory;
  code: string;
  message: string;
  retryable: boolean;
  retryAfterSec?: number;
  failureSource?: 'gemini' | 'groq' | 'openrouter' | 'vizra_backend' | 'network' | 'unknown';
}

/**
 * Extracts an HTTP status code from SDK errors, Fetch wrappers, or structured provider errors.
 */
export function extractUpstreamStatusCode(err: any): number {
  if (!err) return 0;
  if (typeof err.status === 'number' && err.status >= 400 && err.status < 600) return err.status;
  if (typeof err.statusCode === 'number' && err.statusCode >= 400 && err.statusCode < 600) return err.statusCode;
  if (typeof err.code === 'number' && err.code >= 400 && err.code < 600) return err.code;

  const raw = String(err?.message || err || '');
  if (/API_KEY_INVALID|invalid api key|incorrect api key|unauthorized|\b401\b/i.test(raw)) return 401;
  if (/payment.?required|insufficient.*credit|credit.*exhausted|billing.*required|\b402\b/i.test(raw)) return 402;
  if (/PERMISSION_DENIED|forbidden|\b403\b/i.test(raw)) return 403;
  if (/NOT_FOUND|model.*not found|no endpoints found|\b404\b/i.test(raw)) return 404;
  if (/\b408\b|request.?timeout/i.test(raw)) return 408;
  if (/\b429\b|RESOURCE_EXHAUSTED|rate.?limit|too many requests/i.test(raw)) return 429;
  if (/\b504\b|DEADLINE_EXCEEDED|timed out|timeout|AbortError/i.test(raw) || err?.name === 'AbortError') return 504;
  if (/\b503\b|UNAVAILABLE|overloaded|service unavailable/i.test(raw)) return 503;
  if (/\b502\b|bad gateway/i.test(raw)) return 502;
  if (/\b500\b|INTERNAL/i.test(raw)) return 500;
  if (/\b400\b|INVALID_ARGUMENT|bad request/i.test(raw)) return 400;
  return 0;
}

/**
 * Accurately classifies upstream AI provider, network, and backend errors into
 * distinct Omnia-branded user-facing payloads without masking real root causes
 * and without leaking API keys, stack traces, or internal paths.
 */
export function classifyUpstreamError(
  err: any,
  context?: {
    provider?: 'gemini' | 'groq' | 'openrouter';
    providerLabel?: string;
    modelName?: string;
  }
): ClassifiedServerError {
  const status = extractUpstreamStatusCode(err);
  const raw = String(err?.message || '');
  const codeRaw = typeof err?.code === 'string' ? err.code.toUpperCase() : '';
  const providerLabel =
    context?.provider === 'gemini'
      ? 'Omnia primary engine'
      : context?.providerLabel || 'the selected AI provider';
  const modelSuffix = context?.modelName ? ` (${context.modelName})` : '';
  const failureSource = context?.provider || 'unknown';
  const retryAfterSec =
    typeof err?.retryAfterSec === 'number' && Number.isFinite(err.retryAfterSec)
      ? Math.max(1, Math.min(60, Math.round(err.retryAfterSec)))
      : undefined;

  // Missing server API key configuration
  if (
    codeRaw.includes('NOT_CONFIGURED') ||
    /not configured on the server|missing.*api.?key/i.test(raw)
  ) {
    return {
      status: 503,
      category: 'BACKEND_NOT_CONFIGURED',
      code: codeRaw || 'PROVIDER_NOT_CONFIGURED',
      message: `Omnia couldn't complete your request. Server credentials for ${providerLabel} are not configured — choose another model or contact support.`,
      retryable: false,
      failureSource: 'vizra_backend',
    };
  }

  // Content safety refusal
  if (
    err?.isSafetyRefusal === true ||
    codeRaw.includes('SAFETY') ||
    /content_policy|safety_refusal|blocked by safety/i.test(raw)
  ) {
    return {
      status: 400,
      category: 'SAFETY_REFUSAL',
      code: 'SAFETY_REFUSAL',
      message: "Omnia couldn't complete your request due to content safety policy restrictions.",
      retryable: false,
      failureSource,
    };
  }

  // 401 — Provider API Authentication Failed (distinct from user session expiry)
  if (
    status === 401 ||
    codeRaw.includes('PROVIDER_AUTH') ||
    /API_KEY_INVALID|invalid api key|incorrect api key|invalid.*token|authentication failed/i.test(raw)
  ) {
    return {
      status: 401,
      category: 'PROVIDER_AUTH_FAILURE',
      code: codeRaw || 'PROVIDER_AUTH_FAILURE',
      message: `Omnia couldn't complete your request. Upstream authentication failed for ${providerLabel} (HTTP 401) — verify server credentials or switch models.`,
      retryable: false,
      failureSource,
    };
  }

  // 402 — Provider Credits Exhausted / Payment Required
  if (
    status === 402 ||
    codeRaw.includes('PAYMENT_REQUIRED') ||
    /payment.?required|insufficient.*credit|exhausted.*credit|billing.*required|add credits/i.test(raw)
  ) {
    return {
      status: 402,
      category: 'PAYMENT_REQUIRED',
      code: codeRaw || 'PROVIDER_PAYMENT_REQUIRED',
      message: `Omnia couldn't complete your request. Credits exhausted or payment required for ${providerLabel} (HTTP 402) — switch to another model.`,
      retryable: false,
      failureSource,
    };
  }

  // 403 — Provider Permission / Access Denied
  if (status === 403 || /PERMISSION_DENIED|forbidden/i.test(raw)) {
    return {
      status: 403,
      category: 'INSUFFICIENT_PERMISSIONS',
      code: codeRaw || 'PROVIDER_PERMISSION_DENIED',
      message: `Omnia couldn't complete your request. Access was denied for ${providerLabel}${modelSuffix} (HTTP 403) — try another model.`,
      retryable: false,
      failureSource,
    };
  }

  // 404 — Model or Endpoint Not Found
  if (
    status === 404 ||
    codeRaw.includes('NOT_FOUND') ||
    /model.*not found|no endpoints found|not a valid model|decommissioned/i.test(raw)
  ) {
    return {
      status: 404,
      category: 'MODEL_NOT_FOUND',
      code: codeRaw || 'MODEL_NOT_FOUND',
      message: `Omnia couldn't complete your request. Selected model${modelSuffix} is currently unavailable (HTTP 404) — please choose another model.`,
      retryable: true,
      retryAfterSec: 2,
      failureSource,
    };
  }

  // 429 — Rate Limit Reached / Provider Quota
  if (status === 429 || /RESOURCE_EXHAUSTED|quota|rate.?limit|too many requests/i.test(raw)) {
    const isQuota = /RESOURCE_EXHAUSTED|quota/i.test(raw);
    return {
      status: 429,
      category: isQuota ? 'PROVIDER_QUOTA' : 'RATE_LIMIT_EXCEEDED',
      code: codeRaw || (isQuota ? 'PROVIDER_QUOTA_EXCEEDED' : 'RATE_LIMIT_EXCEEDED'),
      message: isQuota
        ? `Omnia couldn't complete your request. Usage quota reached for ${providerLabel}${modelSuffix} (HTTP 429) — retry shortly or switch models.`
        : `Omnia couldn't complete your request. Rate limit reached for ${providerLabel}${modelSuffix} (HTTP 429) — wait a few seconds or switch models.`,
      retryable: true,
      retryAfterSec: retryAfterSec ?? 5,
      failureSource,
    };
  }

  // 408 / 504 — Request Timed Out
  if (status === 408 || status === 504 || err?.name === 'AbortError' || /timeout|timed out|DEADLINE_EXCEEDED/i.test(raw)) {
    return {
      status: status === 408 ? 408 : 504,
      category: 'REQUEST_TIMEOUT',
      code: codeRaw || 'REQUEST_TIMEOUT',
      message: `Omnia couldn't complete your request. Upstream response timed out for ${providerLabel}${modelSuffix} (HTTP ${status === 408 ? 408 : 504}) — click Retry.`,
      retryable: true,
      retryAfterSec: retryAfterSec ?? 3,
      failureSource,
    };
  }

  // Malformed upstream response or interrupted stream
  if (codeRaw === 'MALFORMED_PROVIDER_RESPONSE' || /malformed.*json|unexpected token|non-json/i.test(raw)) {
    return {
      status: 502,
      category: 'MALFORMED_RESPONSE',
      code: 'MALFORMED_PROVIDER_RESPONSE',
      message: `Omnia couldn't complete your request. Received an unexpected response from ${providerLabel} — click Retry.`,
      retryable: true,
      retryAfterSec: 2,
      failureSource,
    };
  }

  if (codeRaw === 'STREAM_INTERRUPTED' || /stream.*interrupted|premature close/i.test(raw)) {
    return {
      status: 503,
      category: 'STREAM_INTERRUPTED',
      code: 'STREAM_INTERRUPTED',
      message: `Omnia couldn't complete your request. The response stream was interrupted — click Retry to continue.`,
      retryable: true,
      retryAfterSec: 2,
      failureSource,
    };
  }

  // Network / DNS / connection errors
  if (/ECONNRESET|ECONNREFUSED|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|fetch failed|socket hang up|network/i.test(raw)) {
    return {
      status: 503,
      category: 'NETWORK_ERROR',
      code: codeRaw || 'UPSTREAM_NETWORK_ERROR',
      message: `Omnia couldn't complete your request. Network connection problem while contacting ${providerLabel} — click Retry.`,
      retryable: true,
      retryAfterSec: 2,
      failureSource: 'network',
    };
  }

  // 503 — Provider Temporarily Unavailable
  if (status === 503 || /unavailable|overloaded|service unavailable/i.test(raw)) {
    return {
      status: 503,
      category: 'MODEL_UNAVAILABLE',
      code: codeRaw || 'PROVIDER_UNAVAILABLE',
      message: `Omnia couldn't complete your request. ${providerLabel}${modelSuffix} is temporarily unavailable (HTTP 503) — retry or choose another model.`,
      retryable: true,
      retryAfterSec: retryAfterSec ?? 4,
      failureSource,
    };
  }

  // 500 / 502 — Upstream Provider Server / Bad Gateway Error
  if (status === 500 || status === 502) {
    return {
      status,
      category: 'PROVIDER_5XX',
      code: codeRaw || `PROVIDER_HTTP_${status}`,
      message: `Omnia couldn't complete your request. Upstream server error from ${providerLabel}${modelSuffix} (HTTP ${status}) — click Retry.`,
      retryable: true,
      retryAfterSec: retryAfterSec ?? 3,
      failureSource,
    };
  }

  // 400 / 422 — Invalid Request
  if (status === 400 || status === 422) {
    return {
      status,
      category: 'INVALID_REQUEST',
      code: codeRaw || 'INVALID_REQUEST',
      message: sanitizeServerError(
        err,
        `Omnia couldn't complete your request (HTTP ${status}). Check your prompt or selected model compatibility.`
      ),
      retryable: false,
      failureSource,
    };
  }

  return {
    status: status >= 400 && status < 600 ? status : 500,
    category: 'API_UNAVAILABLE',
    code: codeRaw || 'UPSTREAM_PROCESSING_ERROR',
    message: sanitizeServerError(
      err,
      "Omnia couldn't complete your request. Your message is preserved — please click Retry."
    ),
    retryable: true,
    retryAfterSec: retryAfterSec ?? 3,
    failureSource,
  };
}

export function sendSafeErrorResponse(
  res: Response,
  params: {
    status: number;
    code: string;
    category: ServerErrorCategory;
    message: string;
    requestId?: string;
    retryable?: boolean;
    extra?: Record<string, unknown>;
  }
): void {
  res.status(params.status).json({
    error: {
      code: params.code,
      category: params.category,
      message: params.message,
      retryable: Boolean(params.retryable),
      requestId: params.requestId,
    },
    ...(params.extra || {}),
  });
}
