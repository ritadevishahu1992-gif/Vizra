/**
 * VIZRA — OMNIA 1.0 AGENTIC CREATIVE WORKSPACE CLIENT SERVICE
 *
 * Typed API wrapper attaching verified Supabase Bearer JWTs,
 * sessionStorage guest draft handover across sign-in transitions,
 * and client-side SVG-to-PNG flattened rasterization.
 */

import { getActiveSupabaseAccessToken } from '../lib/supabase';
import {
  sanitizeSvgMarkup,
  type BrandProfile,
  type BrandProfileInput,
  type IntentClassificationResult,
  type OmniaAutonomyMode,
  type OmniaExecution,
  type OmniaExecutionSummary,
  type OmniaIntent,
  type OmniaOutputFormat,
  type OmniaPlan,
  type OutputVersionMeta,
  type QuotaSnapshot,
} from '../shared/omniaAgentTypes';

export const OMNIA_PENDING_PLAN_STORAGE_KEY = 'vizra_omnia_pending_plan_v1';

export class OmniaApiError extends Error {
  status: number;
  code: string;
  retryable: boolean;

  constructor(status: number, code: string, message: string, retryable = false) {
    super(message);
    this.name = 'OmniaApiError';
    this.status = status;
    this.code = code;
    this.retryable = retryable;
  }
}

export interface PendingGuestPlanDraft {
  plan: OmniaPlan;
  autoAction: 'save' | 'run' | null;
  savedAt: string;
}

export function saveGuestPlanDraft(plan: OmniaPlan, autoAction: 'save' | 'run' | null = null): void {
  try {
    const payload: PendingGuestPlanDraft = {
      plan,
      autoAction,
      savedAt: new Date().toISOString(),
    };
    window.sessionStorage.setItem(OMNIA_PENDING_PLAN_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors in restricted browsing contexts
  }
}

export function loadGuestPlanDraft(): PendingGuestPlanDraft | null {
  try {
    const raw = window.sessionStorage.getItem(OMNIA_PENDING_PLAN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingGuestPlanDraft;
    if (!parsed?.plan?.planId || !Array.isArray(parsed.plan.steps)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearGuestPlanDraft(): void {
  try {
    window.sessionStorage.removeItem(OMNIA_PENDING_PLAN_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function generateIdempotencyKey(executionId: string, stepId: string, attempt = 1): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  const raw = `${executionId}_${stepId}_a${attempt}_${rand}`;
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
}

async function buildAuthHeaders(requireAuth: boolean): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  try {
    const token = await getActiveSupabaseAccessToken(false);
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    } else if (requireAuth) {
      throw new OmniaApiError(
        401,
        'AUTH_REQUIRED',
        'Please sign in to save or run Omnia workspace plans.',
        false
      );
    }
  } catch (err) {
    if (err instanceof OmniaApiError) throw err;
    if (requireAuth) {
      throw new OmniaApiError(
        401,
        'AUTH_REQUIRED',
        'Please sign in to save or run Omnia workspace plans.',
        false
      );
    }
  }
  return headers;
}

async function requestJson<T>(
  url: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
    body?: unknown;
    requireAuth?: boolean;
    signal?: AbortSignal;
  } = {}
): Promise<T> {
  const headers = await buildAuthHeaders(Boolean(options.requireAuth));
  const res = await fetch(url, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: options.signal,
  });

  if (!res.ok) {
    let code = 'REQUEST_FAILED';
    let message = `Request failed (${res.status}).`;
    let retryable = res.status >= 500 || res.status === 429;
    try {
      const data = await res.json();
      if (data?.error && typeof data.error === 'object') {
        code = String(data.error.code || code);
        message = String(data.error.message || message);
        if (typeof data.error.retryable === 'boolean') retryable = data.error.retryable;
      } else if (typeof data?.message === 'string') {
        message = data.message;
      }
    } catch {
      // Non-JSON response
    }
    throw new OmniaApiError(res.status, code, message, retryable);
  }

  return (await res.json()) as T;
}

export async function classifyIntentRequest(input: {
  prompt: string;
  hasAttachments?: boolean;
  activeBrandProfileId?: string | null;
  signal?: AbortSignal;
}): Promise<IntentClassificationResult> {
  return requestJson<IntentClassificationResult>('/api/omnia/intent', {
    method: 'POST',
    body: input,
    requireAuth: false,
    signal: input.signal,
  });
}

export interface GeneratePlanResponse {
  plan: OmniaPlan;
  quotaEstimate: {
    estimatedOutputs: number;
    estimatedUnits: number;
    dailyLimit: number;
    projectLimit: number;
    resetAtIso: string;
  };
  requiresSignInToRun: boolean;
  model: string;
}

export async function generatePlanRequest(input: {
  goal: string;
  intent?: Exclude<OmniaIntent, 'DIRECT'>;
  clarificationAnswers?: string;
  brandProfileId?: string | null;
  campaignPreset?: boolean;
  autonomyMode?: OmniaAutonomyMode;
  signal?: AbortSignal;
}): Promise<GeneratePlanResponse> {
  return requestJson<GeneratePlanResponse>('/api/omnia/plan', {
    method: 'POST',
    body: input,
    requireAuth: false,
    signal: input.signal,
  });
}

export async function fetchOmniaQuota(executionId?: string): Promise<QuotaSnapshot> {
  const qs = executionId ? `?executionId=${encodeURIComponent(executionId)}` : '';
  return requestJson<QuotaSnapshot>(`/api/omnia/quota${qs}`, {
    method: 'GET',
    requireAuth: true,
  });
}

// Brand Brain CRUD
export async function listBrandProfiles(): Promise<BrandProfile[]> {
  const data = await requestJson<{ profiles: BrandProfile[] }>('/api/brand-profiles', {
    method: 'GET',
    requireAuth: true,
  });
  return Array.isArray(data.profiles) ? data.profiles : [];
}

export async function createBrandProfile(input: BrandProfileInput): Promise<BrandProfile> {
  const data = await requestJson<{ profile: BrandProfile }>('/api/brand-profiles', {
    method: 'POST',
    body: input,
    requireAuth: true,
  });
  return data.profile;
}

export async function updateBrandProfile(id: string, input: BrandProfileInput): Promise<BrandProfile> {
  const data = await requestJson<{ profile: BrandProfile }>(`/api/brand-profiles/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: input,
    requireAuth: true,
  });
  return data.profile;
}

export async function deleteBrandProfile(id: string): Promise<void> {
  await requestJson<{ deleted: boolean }>(`/api/brand-profiles/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    requireAuth: true,
  });
}

// Saved Plans & Executions
export async function saveOmniaPlan(plan: OmniaPlan): Promise<OmniaPlan> {
  const data = await requestJson<{ plan: OmniaPlan }>('/api/omnia/plans', {
    method: 'POST',
    body: { plan },
    requireAuth: true,
  });
  return data.plan;
}

export async function createOmniaExecution(
  plan: OmniaPlan,
  autonomyMode?: OmniaAutonomyMode
): Promise<{ execution: OmniaExecution; quota: QuotaSnapshot }> {
  return requestJson<{ execution: OmniaExecution; quota: QuotaSnapshot }>('/api/omnia/executions', {
    method: 'POST',
    body: { plan, autonomyMode: autonomyMode || plan.autonomyMode },
    requireAuth: true,
  });
}

export async function listOmniaExecutions(limit = 15): Promise<OmniaExecutionSummary[]> {
  const data = await requestJson<{ executions: OmniaExecutionSummary[] }>(
    `/api/omnia/executions?limit=${limit}`,
    {
      method: 'GET',
      requireAuth: true,
    }
  );
  return Array.isArray(data.executions) ? data.executions : [];
}

export async function fetchOmniaExecution(executionId: string): Promise<{
  execution: OmniaExecution;
  versions: OutputVersionMeta[];
  quota: QuotaSnapshot;
}> {
  return requestJson(`/api/omnia/executions/${encodeURIComponent(executionId)}`, {
    method: 'GET',
    requireAuth: true,
  });
}

export async function executeOmniaStepRequest(input: {
  executionId: string;
  stepId: string;
  idempotencyKey: string;
  allowRetry?: boolean;
}): Promise<{
  execution: OmniaExecution;
  version: OutputVersionMeta | null;
  quota: QuotaSnapshot;
  idempotentReplay: boolean;
}> {
  return requestJson(`/api/omnia/executions/${encodeURIComponent(input.executionId)}/step`, {
    method: 'POST',
    body: {
      stepId: input.stepId,
      idempotencyKey: input.idempotencyKey,
      allowRetry: Boolean(input.allowRetry),
    },
    requireAuth: true,
  });
}

export async function controlOmniaExecution(input: {
  executionId: string;
  action: 'pause' | 'resume' | 'stop' | 'retry' | 'steer' | 'approve_change' | 'reject_change';
  stepId?: string;
  note?: string;
  materialChange?: boolean;
  autonomyMode?: OmniaAutonomyMode;
}): Promise<{ execution: OmniaExecution; quota: QuotaSnapshot }> {
  return requestJson(`/api/omnia/executions/${encodeURIComponent(input.executionId)}/control`, {
    method: 'POST',
    body: {
      action: input.action,
      stepId: input.stepId,
      note: input.note,
      materialChange: input.materialChange,
      autonomyMode: input.autonomyMode,
    },
    requireAuth: true,
  });
}

export async function reviseOmniaOutput(input: {
  executionId: string;
  stepId: string;
  mode: 'manual_edit' | 'regenerate';
  content?: string;
  instructions?: string;
  format?: OmniaOutputFormat;
  label?: string;
}): Promise<{ version: OutputVersionMeta; quota: QuotaSnapshot }> {
  return requestJson(
    `/api/omnia/executions/${encodeURIComponent(input.executionId)}/outputs/${encodeURIComponent(input.stepId)}/revise`,
    {
      method: 'POST',
      body: {
        mode: input.mode,
        content: input.content,
        instructions: input.instructions,
        format: input.format,
        label: input.label,
      },
      requireAuth: true,
    }
  );
}

export async function fetchVersionContent(
  executionId: string,
  versionId: string
): Promise<{ text: string; contentType: string; blob: Blob }> {
  const headers = await buildAuthHeaders(true);
  delete headers['Content-Type'];
  const res = await fetch(
    `/api/omnia/executions/${encodeURIComponent(executionId)}/versions/${encodeURIComponent(versionId)}/content`,
    { method: 'GET', headers }
  );
  if (!res.ok) {
    throw new OmniaApiError(res.status, 'CONTENT_FETCH_FAILED', `Could not load artifact (${res.status}).`);
  }
  const blob = await res.blob();
  const contentType = res.headers.get('content-type') || blob.type || 'text/plain';
  const text = contentType.startsWith('image/png') ? '' : await blob.text();
  return { text, contentType, blob };
}

export async function uploadFlattenedPngExport(input: {
  executionId: string;
  parentVersionId: string;
  pngBase64: string;
  label?: string;
}): Promise<OutputVersionMeta> {
  const data = await requestJson<{ version: OutputVersionMeta }>(
    `/api/omnia/executions/${encodeURIComponent(input.executionId)}/versions/${encodeURIComponent(input.parentVersionId)}/export-png`,
    {
      method: 'POST',
      body: {
        pngBase64: input.pngBase64,
        label: input.label,
      },
      requireAuth: true,
    }
  );
  return data.version;
}

/**
 * Rasterizes sanitized SVG markup onto an offscreen HTML5 Canvas and returns a
 * flattened PNG data URL + raw base64 string (explicitly NOT a layered document).
 */
export async function rasterizeSvgToFlattenedPng(
  svgMarkup: string,
  options: { width?: number; height?: number } = {}
): Promise<{ dataUrl: string; base64: string; width: number; height: number }> {
  const safeSvg = sanitizeSvgMarkup(svgMarkup);
  const width = Math.min(2048, Math.max(256, options.width || 1200));
  const height = Math.min(2048, Math.max(256, options.height || 675));

  const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(safeSvg)}`;

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas 2D context is unavailable for PNG export.'));
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/png');
        const base64 = dataUrl.replace(/^data:image\/png;base64,/, '');
        resolve({ dataUrl, base64, width, height });
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Failed to rasterize SVG to PNG.'));
      }
    };
    img.onerror = () => reject(new Error('Could not decode SVG markup for flattened PNG export.'));
    img.src = svgDataUrl;
  });
}
