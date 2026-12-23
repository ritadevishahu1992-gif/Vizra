/**
 * VIZRA — OMNIA 1.0 CENTRAL GEMINI HELIUM CONFIGURATION
 *
 * Uses the exact model identifier `gemini-helium` exclusively via the
 * @google/genai Interactions API (`ai.interactions.create`).
 *
 * Governance rules:
 * - Zero silent substitution to another model or provider.
 * - `store: false` on stateless planner, router, and step execution calls.
 * - Strict lowercase JSON Schema `response_format` for structured outputs.
 * - Reads `interaction.output_text` property (never legacy `.text()`).
 * - Never passes deprecated `temperature`, `top_p`, `top_k`, or `thinking_budget`.
 */

import { GoogleGenAI } from '@google/genai';
import { getGeminiApiKey } from '../config/envConfig';
import {
  OMNIA_AGENT_MODEL,
  OMNIA_DEFAULT_DAILY_QUOTA_UNITS,
  OMNIA_DEFAULT_PROJECT_QUOTA_UNITS,
} from '../../shared/omniaAgentTypes';

export { OMNIA_AGENT_MODEL };

export function getOmniaDailyQuotaLimit(): number {
  const raw = parseInt(process.env.OMNIA_DAILY_QUOTA_UNITS || '', 10);
  if (Number.isFinite(raw) && raw >= 1 && raw <= 10_000) return raw;
  return OMNIA_DEFAULT_DAILY_QUOTA_UNITS;
}

export function getOmniaProjectQuotaLimit(): number {
  const raw = parseInt(process.env.OMNIA_PROJECT_QUOTA_UNITS || '', 10);
  if (Number.isFinite(raw) && raw >= 1 && raw <= 1_000) return raw;
  return OMNIA_DEFAULT_PROJECT_QUOTA_UNITS;
}

export class OmniaModelError extends Error {
  status: number;
  code: string;
  retryable: boolean;

  constructor(opts: { message: string; status: number; code: string; retryable?: boolean }) {
    super(opts.message);
    this.name = 'OmniaModelError';
    this.status = opts.status;
    this.code = opts.code;
    this.retryable = Boolean(opts.retryable);
  }
}

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey: string | null = null;

export function getOmniaGeminiClient(): GoogleGenAI {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new OmniaModelError({
      message: 'GEMINI_API_KEY is not configured on the server for gemini-helium.',
      status: 503,
      code: 'MODEL_UNAVAILABLE',
      retryable: false,
    });
  }
  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedApiKey = apiKey;
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });
  }
  return cachedClient;
}

export type OmniaThinkingLevel = 'minimal' | 'low' | 'medium' | 'high' | 'xhigh';

function classifyGeminiError(err: unknown): OmniaModelError {
  if (err instanceof OmniaModelError) return err;
  const rawMsg = err instanceof Error ? err.message : String(err || 'Unknown model error');
  const statusMatch = rawMsg.match(/\b(400|401|403|404|429|500|502|503|504)\b/);
  const status = statusMatch ? parseInt(statusMatch[1], 10) : 502;

  if (status === 429 || /RESOURCE_EXHAUSTED|quota|rate limit/i.test(rawMsg)) {
    return new OmniaModelError({
      message: 'gemini-helium is temporarily rate limited. Please retry shortly.',
      status: 429,
      code: 'MODEL_RATE_LIMITED',
      retryable: true,
    });
  }
  if (status === 401 || status === 403 || /API_KEY_INVALID|PERMISSION_DENIED/i.test(rawMsg)) {
    return new OmniaModelError({
      message: 'gemini-helium authentication failed on the server.',
      status: 503,
      code: 'MODEL_UNAVAILABLE',
      retryable: false,
    });
  }
  if (status === 404 || /NOT_FOUND/i.test(rawMsg)) {
    return new OmniaModelError({
      message: `Configured model "${OMNIA_AGENT_MODEL}" returned not found.`,
      status: 502,
      code: 'MODEL_NOT_FOUND',
      retryable: false,
    });
  }
  return new OmniaModelError({
    message: `gemini-helium request failed: ${rawMsg.slice(0, 220)}`,
    status: status >= 500 ? 502 : status,
    code: 'MODEL_UNAVAILABLE',
    retryable: status >= 500 || status === 503 || status === 504,
  });
}

export interface GeminiHeliumJsonRequest {
  input: string;
  systemInstruction: string;
  schema: Record<string, unknown>;
  thinkingLevel?: OmniaThinkingLevel;
}

export interface GeminiHeliumTextRequest {
  input: string;
  systemInstruction: string;
  thinkingLevel?: OmniaThinkingLevel;
  useGoogleSearch?: boolean;
}

/**
 * Invokes `gemini-helium` for strict JSON schema output using the Interactions API.
 * Performs at most 1 transient retry on 5xx/429 errors. Never substitutes another model.
 */
export async function callGeminiHeliumJson<T = unknown>(
  req: GeminiHeliumJsonRequest
): Promise<{ data: T; rawText: string; model: typeof OMNIA_AGENT_MODEL }> {
  const ai = getOmniaGeminiClient();
  let lastError: OmniaModelError | null = null;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: OMNIA_AGENT_MODEL,
        input: req.input,
        system_instruction: req.systemInstruction,
        store: false,
        generation_config: {
          thinking_level: req.thinkingLevel ?? 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: req.schema,
        },
      } as any);

      const rawText = (interaction?.output_text ?? '').trim();
      if (!rawText) {
        throw new OmniaModelError({
          message: 'gemini-helium returned an empty structured response.',
          status: 422,
          code: 'MODEL_SCHEMA_INVALID',
          retryable: false,
        });
      }

      try {
        const parsed = JSON.parse(rawText) as T;
        return { data: parsed, rawText, model: OMNIA_AGENT_MODEL };
      } catch {
        throw new OmniaModelError({
          message: 'gemini-helium returned invalid JSON that failed schema parsing.',
          status: 422,
          code: 'MODEL_SCHEMA_INVALID',
          retryable: false,
        });
      }
    } catch (err) {
      lastError = classifyGeminiError(err);
      if (!lastError.retryable || attempt === 1) {
        throw lastError;
      }
      await new Promise((resolve) => setTimeout(resolve, 600));
    }
  }

  throw lastError || new OmniaModelError({
    message: 'gemini-helium request failed.',
    status: 502,
    code: 'MODEL_UNAVAILABLE',
    retryable: false,
  });
}

/**
 * Invokes `gemini-helium` for creative generation outputs (SVG, HTML/CSS,
 * Markdown, code, motion specs, or search-grounded briefs) via Interactions API.
 * Never substitutes another model.
 */
export async function callGeminiHeliumText(
  req: GeminiHeliumTextRequest
): Promise<{
  text: string;
  model: typeof OMNIA_AGENT_MODEL;
  sources: Array<{ title: string; url: string; domain?: string }>;
}> {
  const ai = getOmniaGeminiClient();
  let lastError: OmniaModelError | null = null;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const payload: Record<string, unknown> = {
        model: OMNIA_AGENT_MODEL,
        input: req.input,
        system_instruction: req.systemInstruction,
        store: false,
        generation_config: {
          thinking_level: req.thinkingLevel ?? 'medium',
        },
      };
      if (req.useGoogleSearch) {
        payload.tools = [{ type: 'google_search' }];
      }

      const interaction = await ai.interactions.create(payload as any);
      const text = (interaction?.output_text ?? '').trim();
      if (!text) {
        throw new OmniaModelError({
          message: 'gemini-helium returned an empty output.',
          status: 502,
          code: 'MODEL_UNAVAILABLE',
          retryable: false,
        });
      }

      const sources: Array<{ title: string; url: string; domain?: string }> = [];
      const seenUrls = new Set<string>();
      const steps = Array.isArray((interaction as any)?.steps) ? (interaction as any).steps : [];
      for (const step of steps) {
        const annotations = Array.isArray(step?.annotations) ? step.annotations : [];
        for (const ann of annotations) {
          const url = typeof ann?.url === 'string' ? ann.url.trim() : '';
          if (!url || !/^https:\/\//i.test(url) || seenUrls.has(url)) continue;
          seenUrls.add(url);
          let domain: string | undefined;
          try {
            domain = new URL(url).hostname;
          } catch {
            domain = undefined;
          }
          sources.push({
            title: typeof ann?.title === 'string' && ann.title.trim() ? ann.title.trim().slice(0, 140) : domain || 'Source',
            url,
            ...(domain ? { domain } : {}),
          });
        }
        // Also support tool_result / google_search_result grounding citations
        const results = Array.isArray(step?.results) ? step.results : [];
        for (const res of results) {
          const url = typeof res?.url === 'string' ? res.url.trim() : '';
          if (!url || !/^https:\/\//i.test(url) || seenUrls.has(url)) continue;
          seenUrls.add(url);
          let domain: string | undefined;
          try {
            domain = new URL(url).hostname;
          } catch {
            domain = undefined;
          }
          sources.push({
            title: typeof res?.title === 'string' && res.title.trim() ? res.title.trim().slice(0, 140) : domain || 'Source',
            url,
            ...(domain ? { domain } : {}),
          });
        }
      }

      return { text, model: OMNIA_AGENT_MODEL, sources: sources.slice(0, 20) };
    } catch (err) {
      lastError = classifyGeminiError(err);
      if (!lastError.retryable || attempt === 1) {
        throw lastError;
      }
      await new Promise((resolve) => setTimeout(resolve, 600));
    }
  }

  throw lastError || new OmniaModelError({
    message: 'gemini-helium generation failed.',
    status: 502,
    code: 'MODEL_UNAVAILABLE',
    retryable: false,
  });
}
