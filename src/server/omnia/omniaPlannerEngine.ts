/**
 * VIZRA — OMNIA 1.0 PLANNER & SINGLE-STEP EXECUTION ENGINE
 *
 * Exclusively powered by `gemini-helium` via `@google/genai` Interactions API.
 * Strictly respects the verified LIVE tool allowlist and Brand Brain constraints.
 */

import crypto from 'crypto';
import {
  OMNIA_AGENT_MODEL,
  OMNIA_AUTONOMY_MODES,
  OMNIA_DEFAULT_AUTONOMY_MODE,
  OMNIA_LIVE_TOOL_IDS,
  OMNIA_LIVE_TOOL_REGISTRY,
  OMNIA_OUTPUT_FORMATS,
  buildCampaignPresetSteps,
  cleanText,
  extractCodeFromModelOutput,
  formatBrandContextPromptBlock,
  recalculatePlanQuota,
  sanitizeSvgMarkup,
  validateOmniaPlan,
  type BrandProfileContextSummary,
  type IntentClassificationResult,
  type OmniaAutonomyMode,
  type OmniaIntent,
  type OmniaLiveToolId,
  type OmniaOutputFormat,
  type OmniaPlan,
  type OmniaPlanStep,
  type OmniaSteeringNote,
  type OutputSourceRef,
} from '../../shared/omniaAgentTypes';
import {
  OmniaModelError,
  callGeminiHeliumJson,
  callGeminiHeliumText,
} from './omniaConfig';

// ============================================================================
// MODULE 1: INTENT ROUTER (FAST-PATH + GEMINI HELIUM)
// ============================================================================

const DIRECT_SIMPLE_PATTERNS = [
  /^(hi|hey|hello|yo|good\s+(morning|afternoon|evening)|thanks|thank\s+you|ok|okay|help|who\s+are\s+you|are\s+you\s+an?\s+ai)\b[!.?,\s]*$/i,
  /^(what|when|where|who|why|how\s+old|how\s+many|define|translate|summarize|fix\s+this\s+typo|spell|convert)\b.{0,110}$/i,
];

const CAMPAIGN_SIGNALS =
  /\b(campaign|launch\s+(kit|plan|assets|pack)|full\s+launch|multi[\s-]?asset|go[\s-]?to[\s-]?market|gtm|social\s+rollout|brand\s+launch|content\s+calendar|marketing\s+suite|end[\s-]?to[\s-]?end\s+launch)\b/i;

const MULTI_STEP_SIGNALS =
  /\b(plan\s+out|step[\s-]?by[\s-]?step|roadmap|storyboard|brief\s+and|research\s+and|write\s+and\s+design|design\s+and\s+code|landing\s+page\s+with|multiple\s+assets|create\s+a\s+set\s+of|build\s+a\s+kit|hero\s+visual\s+and|deck\s+outline\s+and|package\s+with|plus\s+social|then\s+create|then\s+write|then\s+generate)\b/i;

export async function classifyOmniaIntent(params: {
  prompt: string;
  hasAttachments?: boolean;
  hasBrandProfile?: boolean;
}): Promise<IntentClassificationResult> {
  const prompt = cleanText(params.prompt, 4000);
  if (!prompt) {
    return {
      intent: 'CLARIFICATION_REQUIRED',
      reason: 'Please enter a message or creative goal.',
      clarificationQuestions: ['What would you like to create or ask?'],
      fastPath: true,
      model: 'deterministic_fast_path',
    };
  }

  // Deterministic fast-path: simple prompts go STRAIGHT to chat with zero extra latency
  const wordCount = prompt.split(/\s+/).filter(Boolean).length;
  const hasStrongAgentSignal = CAMPAIGN_SIGNALS.test(prompt) || MULTI_STEP_SIGNALS.test(prompt);

  if (!hasStrongAgentSignal && !params.hasAttachments) {
    if (DIRECT_SIMPLE_PATTERNS.some((rx) => rx.test(prompt))) {
      return {
        intent: 'DIRECT',
        reason: 'Simple direct question or greeting.',
        fastPath: true,
        model: 'deterministic_fast_path',
      };
    }
    if (wordCount <= 14 && !/\b(svg|html|storyboard|campaign|assets|deliverables|kit)\b/i.test(prompt)) {
      return {
        intent: 'DIRECT',
        reason: 'Short single-turn prompt handled directly in chat.',
        fastPath: true,
        model: 'deterministic_fast_path',
      };
    }
  }

  // Ultra-vague campaign request asks for concise clarification first
  if (CAMPAIGN_SIGNALS.test(prompt) && wordCount <= 5) {
    return {
      intent: 'CLARIFICATION_REQUIRED',
      reason: 'This looks like a campaign request, but key product and audience details are missing.',
      clarificationQuestions: [
        'What product, feature, or topic is this campaign launching?',
        'Who is the target audience and primary distribution channel?',
        'Do you want a specific visual tone or call to action?',
      ],
      fastPath: true,
      model: 'deterministic_fast_path',
    };
  }

  // Use gemini-helium structured classification for nuanced/complex briefs
  try {
    const { data } = await callGeminiHeliumJson<{
      intent: OmniaIntent;
      reason: string;
      clarificationQuestions?: string[];
    }>({
      thinkingLevel: 'low',
      systemInstruction: `You are Vizra AI's Intent Router inside Omnia 1.0.
Classify the user's request into EXACTLY ONE intent:
- DIRECT: Simple questions, single edits, quick explanations, single code snippets, or single copy drafts that should stream immediately in chat without Plan Mode.
- MULTI_STEP: Complex creative or engineering deliverables requiring 2-5 coordinated steps (e.g., research + copy + SVG/HTML visual + motion spec).
- CAMPAIGN: Multi-asset coordinated marketing, product launch, or brand rollout workflows involving multiple deliverables (research, copy, visuals, motion storyboard, social posts).
- CLARIFICATION_REQUIRED: Requests that explicitly ask for a complex multi-asset project or campaign but lack critical information (product/subject, goal, or audience). Do NOT use this for simple direct questions.

Prefer DIRECT whenever the task can be solved cleanly in a single chat turn.`,
      input: JSON.stringify({
        prompt,
        hasAttachments: Boolean(params.hasAttachments),
        hasBrandProfile: Boolean(params.hasBrandProfile),
      }),
      schema: {
        type: 'object',
        properties: {
          intent: {
            type: 'string',
            enum: ['DIRECT', 'MULTI_STEP', 'CAMPAIGN', 'CLARIFICATION_REQUIRED'],
          },
          reason: { type: 'string', description: 'Short plain-English rationale (max 25 words).' },
          clarificationQuestions: {
            type: 'array',
            items: { type: 'string' },
            description: 'Up to 3 concise questions ONLY when intent is CLARIFICATION_REQUIRED.',
          },
        },
        required: ['intent', 'reason'],
      },
    });

    const intent: OmniaIntent =
      data.intent === 'DIRECT' ||
      data.intent === 'MULTI_STEP' ||
      data.intent === 'CAMPAIGN' ||
      data.intent === 'CLARIFICATION_REQUIRED'
        ? data.intent
        : hasStrongAgentSignal
        ? CAMPAIGN_SIGNALS.test(prompt)
          ? 'CAMPAIGN'
          : 'MULTI_STEP'
        : 'DIRECT';

    return {
      intent,
      reason: cleanText(data.reason, 200) || 'Classified by Omnia Intent Router.',
      ...(intent === 'CLARIFICATION_REQUIRED' && Array.isArray(data.clarificationQuestions)
        ? {
            clarificationQuestions: data.clarificationQuestions
              .filter((q): q is string => typeof q === 'string')
              .map((q) => cleanText(q, 200))
              .filter(Boolean)
              .slice(0, 3),
          }
        : {}),
      fastPath: false,
      model: OMNIA_AGENT_MODEL,
    };
  } catch {
    // Graceful deterministic classification only when intent router call itself fails
    // (does NOT substitute another AI model!)
    if (CAMPAIGN_SIGNALS.test(prompt)) {
      return {
        intent: 'CAMPAIGN',
        reason: 'Detected multi-asset campaign workflow.',
        fastPath: true,
        model: 'deterministic_fast_path',
      };
    }
    if (MULTI_STEP_SIGNALS.test(prompt)) {
      return {
        intent: 'MULTI_STEP',
        reason: 'Detected multi-step deliverable workflow.',
        fastPath: true,
        model: 'deterministic_fast_path',
      };
    }
    return {
      intent: 'DIRECT',
      reason: 'Handled directly in chat.',
      fastPath: true,
      model: 'deterministic_fast_path',
    };
  }
}

// ============================================================================
// MODULE 2: STRUCTURED PLAN GENERATOR (STRICT JSON + LIVE TOOL ALLOWLIST)
// ============================================================================

export async function generateOmniaPlan(params: {
  goal: string;
  intent: Exclude<OmniaIntent, 'DIRECT'>;
  clarificationAnswers?: string;
  brandProfileContext?: BrandProfileContextSummary | null;
  campaignPreset?: boolean;
  allowAdultTools: boolean;
  autonomyMode?: OmniaAutonomyMode;
}): Promise<OmniaPlan> {
  const goal = cleanText(params.goal, 1000);
  const clarification = cleanText(params.clarificationAnswers || '', 1200);
  const planId = `plan_${crypto.randomBytes(8).toString('hex')}`;
  const nowIso = new Date().toISOString();

  const allowedToolIds: OmniaLiveToolId[] = OMNIA_LIVE_TOOL_IDS.filter((id) => {
    const tool = OMNIA_LIVE_TOOL_REGISTRY[id];
    return params.allowAdultTools || !tool.adultOnly;
  });

  // Deterministic Campaign Flow 5-stage scaffold (still verified & optionally enriched)
  if (params.campaignPreset) {
    const presetSteps = buildCampaignPresetSteps(clarification ? `${goal} — ${clarification}` : goal);
    const { estimatedTotalUnits, estimatedOutputs } = recalculatePlanQuota(presetSteps);
    const planCandidate: OmniaPlan = {
      planId,
      schemaVersion: '1.0',
      goal,
      intent: 'CAMPAIGN',
      brandProfileId: params.brandProfileContext?.profileId ?? null,
      brandProfileContext: params.brandProfileContext ?? null,
      steps: presetSteps,
      assumptions: [
        params.brandProfileContext
          ? `Applies Brand Brain profile "${params.brandProfileContext.name}" without inventing missing attributes.`
          : 'No Brand Brain profile attached; copy and SVG colors will stay neutral and editable.',
        'Video rendering is staged in VIZRA, so Stage 4 produces an editable motion storyboard & animation specification.',
      ],
      openQuestions: clarification
        ? []
        : [
            'Are there specific launch dates, pricing details, or mandatory legal disclaimers to include?',
          ],
      autonomyMode: params.autonomyMode ?? OMNIA_DEFAULT_AUTONOMY_MODE,
      estimatedTotalUnits,
      estimatedOutputs,
      model: OMNIA_AGENT_MODEL,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const validated = validateOmniaPlan(planCandidate, { allowAdultTools: params.allowAdultTools });
    if (!validated.ok) {
      throw new OmniaModelError({
        message: validated.error,
        status: 422,
        code: 'MODEL_SCHEMA_INVALID',
        retryable: false,
      });
    }
    return validated.plan;
  }

  const toolGuide = allowedToolIds
    .map((id) => {
      const t = OMNIA_LIVE_TOOL_REGISTRY[id];
      return `- ${t.toolId}: ${t.description} (formats: ${t.allowedFormats.join(', ')}; cost: ${t.unitCost})`;
    })
    .join('\n');

  const brandBlock = formatBrandContextPromptBlock(params.brandProfileContext);

  const { data } = await callGeminiHeliumJson<{
    goal?: string;
    steps: Array<{
      stepId: string;
      title: string;
      description: string;
      toolId: string;
      outputFormat: string;
      dependencies: string[];
      rationale: string;
      flagForApproval: boolean;
      parameters?: {
        tone?: string;
        audience?: string;
        aspectRatio?: string;
        length?: 'concise' | 'standard' | 'detailed';
        styleNotes?: string;
      };
    }>;
    assumptions: string[];
    openQuestions: string[];
  }>({
    thinkingLevel: 'low',
    systemInstruction: `You are Vizra AI's Creative Director Planner inside Omnia 1.0.
Generate a strict, concise execution plan with 3 to 5 steps (never more than 5 unless required) using ONLY these verified LIVE tools:
${toolGuide}

STRICT RULES:
1. NEVER reference unavailable or staged capabilities (no Temporal Video rendering, no Spatial Director, no Harmonix, no Chronos, no Syndicate, no Google Drive/Docs/Sheets, no GitHub, no Figma, no Canva, no YouTube, no Notion, no Dropbox).
2. If the user asks for video or animation, use "omnia_motion_spec" (outputFormat "motion_spec") to produce an editable storyboard & CSS/Framer motion spec, and note the limitation honestly in assumptions.
3. If the user asks for images/visuals/thumbnails, use "omnia_svg_visual" (outputFormat "svg") or "omnia_html_css_layout" (outputFormat "html_css") for genuinely editable deliverables (never claim a flat raster image is layered).
4. Step IDs must be unique alphanumeric/underscore strings (e.g., step_1, step_2, step_3).
5. Dependencies must reference ONLY earlier stepIds and form an acyclic graph (no cycles, no self-dependencies).
6. Flag high-cost or externally grounded steps (like omnia_web_research or omnia_audio_music_cue) with flagForApproval: true.
7. Do NOT invent missing brand attributes if none are supplied.`,
    input: [
      `User Goal: ${goal}`,
      `Classified Intent: ${params.intent}`,
      clarification ? `User Clarification Answers: ${clarification}` : '',
      brandBlock ? `Brand Brain Context:\n${brandBlock}` : 'Brand Brain Context: None provided.',
    ]
      .filter(Boolean)
      .join('\n\n'),
    schema: {
      type: 'object',
      properties: {
        goal: { type: 'string' },
        steps: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              stepId: { type: 'string' },
              title: { type: 'string' },
              description: { type: 'string' },
              toolId: { type: 'string', enum: [...allowedToolIds] },
              outputFormat: { type: 'string', enum: [...OMNIA_OUTPUT_FORMATS] },
              dependencies: { type: 'array', items: { type: 'string' } },
              rationale: { type: 'string' },
              flagForApproval: { type: 'boolean' },
              parameters: {
                type: 'object',
                properties: {
                  tone: { type: 'string' },
                  audience: { type: 'string' },
                  aspectRatio: { type: 'string' },
                  length: { type: 'string', enum: ['concise', 'standard', 'detailed'] },
                  styleNotes: { type: 'string' },
                },
              },
            },
            required: [
              'stepId',
              'title',
              'description',
              'toolId',
              'outputFormat',
              'dependencies',
              'rationale',
              'flagForApproval',
            ],
          },
        },
        assumptions: { type: 'array', items: { type: 'string' } },
        openQuestions: { type: 'array', items: { type: 'string' } },
      },
      required: ['steps', 'assumptions', 'openQuestions'],
    },
  });

  const normalizedCandidate = {
    planId,
    schemaVersion: '1.0',
    goal,
    intent: params.intent,
    brandProfileId: params.brandProfileContext?.profileId ?? null,
    brandProfileContext: params.brandProfileContext ?? null,
    steps: (Array.isArray(data?.steps) ? data.steps : []).slice(0, 5).map((s, idx) => ({
      ...s,
      stepId: s?.stepId && /^[a-zA-Z0-9_-]{1,64}$/.test(s.stepId) ? s.stepId : `step_${idx + 1}`,
      enabled: true,
    })),
    assumptions: Array.isArray(data?.assumptions) ? data.assumptions : [],
    openQuestions: Array.isArray(data?.openQuestions) ? data.openQuestions : [],
    autonomyMode: params.autonomyMode ?? OMNIA_DEFAULT_AUTONOMY_MODE,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const validation = validateOmniaPlan(normalizedCandidate, {
    allowAdultTools: params.allowAdultTools,
  });

  if (!validation.ok) {
    throw new OmniaModelError({
      message: `Planner output failed schema validation: ${validation.error}`,
      status: 422,
      code: 'MODEL_SCHEMA_INVALID',
      retryable: false,
    });
  }

  return validation.plan;
}

// ============================================================================
// MODULE 4 & 6: SINGLE-STEP EXECUTION VIA GEMINI HELIUM (DEPENDENCY-ONLY CONTEXT)
// ============================================================================

async function fetchPublicScienceContext(query: string): Promise<string> {
  const cleanQuery = cleanText(query, 160);
  if (!cleanQuery) return '';
  try {
    const url = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&retmode=json&retmax=3&term=${encodeURIComponent(cleanQuery)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(4500) });
    if (!res.ok) return '';
    const json = (await res.json()) as { esearchresult?: { idlist?: string[] } };
    const ids = Array.isArray(json?.esearchresult?.idlist) ? json.esearchresult!.idlist : [];
    if (ids.length === 0) return '';
    return `PubMed live search returned PMIDs for "${cleanQuery}": ${ids.map((id) => `https://pubmed.ncbi.nlm.nih.gov/${id}/`).join(', ')}`;
  } catch {
    return '';
  }
}

export interface StepExecutionResult {
  content: string;
  format: OmniaOutputFormat;
  sources: OutputSourceRef[];
  model: typeof OMNIA_AGENT_MODEL;
}

export async function executeOmniaStep(params: {
  goal: string;
  step: OmniaPlanStep;
  dependencyOutputs: Array<{ stepId: string; title: string; format: OmniaOutputFormat; content: string }>;
  brandProfileContext?: BrandProfileContextSummary | null;
  steeringNotes: OmniaSteeringNote[];
  revisionInstructions?: string;
  priorContent?: string;
}): Promise<StepExecutionResult> {
  const { step, goal, dependencyOutputs, brandProfileContext, steeringNotes } = params;
  const brandBlock = formatBrandContextPromptBlock(brandProfileContext);

  const depContextBlock =
    dependencyOutputs.length > 0
      ? dependencyOutputs
          .map(
            (d) =>
              `### Upstream Output: ${d.title} (${d.stepId}, format: ${d.format})\n${d.content.slice(0, 8000)}`
          )
          .join('\n\n')
      : 'No upstream dependency outputs required for this step.';

  const steeringBlock =
    steeringNotes.length > 0
      ? steeringNotes
          .slice(-6)
          .map((n) => `- ${n.note}`)
          .join('\n')
      : '';

  const scienceLookupContext =
    step.toolId === 'omnia_science_lookup' ? await fetchPublicScienceContext(`${goal} ${step.title}`) : '';

  const formatDirective = (() => {
    switch (step.outputFormat) {
      case 'svg':
        return `Return ONLY a complete, valid, editable vector SVG document (<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 675">...</svg>) with clean named <g id="..."> layers, readable typography, balanced composition, and explicit palette fills. Do NOT include <script>, <foreignObject>, external image links, or inline event handlers.`;
      case 'html_css':
        return `Return ONLY a clean, self-contained HTML5 document fragment or full document with embedded <style> CSS (responsive, accessible WCAG AA contrast, zero external scripts or untrusted CDN URLs).`;
      case 'json':
        return `Return ONLY valid, well-structured JSON (no commentary outside the JSON).`;
      case 'motion_spec':
        return `Return ONLY valid JSON defining a production-ready motion storyboard and animation specification with keys: "title", "durationMs", "fps", "note" (clearly noting this is an editable specification, not rendered video), "shots" (array of { id, startMs, endMs, visual, textOverlay, transition, easing, cssOrFramerSpec }), and "accessibility" (reducedMotion behavior).`;
      case 'audio_meta':
        return `Return ONLY valid JSON defining a structured audio/music cue sheet with keys: "title", "bpm", "key", "durationSec", "mood", "arrangement" (array of { section, startSec, endSec, instrumentation, energy }), "synthesisPrompt", and "note".`;
      case 'code':
        return `Return clean, production-ready, well-commented code directly implementing the deliverable.`;
      case 'research_brief':
        return `Return a concise, well-structured Markdown research brief with Executive Positioning, Key Insights, Audience Expectations, Differentiation Opportunities, and Verified Sources. Never fabricate citations.`;
      default:
        return `Return clean, well-structured, immediately usable Markdown copy ready for editing and publishing.`;
    }
  })();

  const paramLines = Object.entries(step.parameters || {})
    .filter(([, v]) => v !== undefined && (Array.isArray(v) ? v.length > 0 : String(v).trim().length > 0))
    .map(([k, v]) => `- ${k}: ${Array.isArray(v) ? v.join(', ') : v}`)
    .join('\n');

  const systemInstruction = `You are Vizra AI, an expert AI Creative Director executing a single step inside Omnia 1.0.
Only fulfill the currently requested step. Never fabricate citations, URLs, statistics, or missing brand attributes.
${formatDirective}`;

  const inputSections = [
    `Project Goal: ${goal}`,
    `Current Step (${step.stepId}): ${step.title}\nStep Instructions: ${step.description}`,
    paramLines ? `Parameters:\n${paramLines}` : '',
    brandBlock ? `Brand Brain Context:\n${brandBlock}` : '',
    steeringBlock ? `User Steering Guidance:\n${steeringBlock}` : '',
    scienceLookupContext ? `Live Science Reference Context:\n${scienceLookupContext}` : '',
    `Required Upstream Context (dependency-only):\n${depContextBlock}`,
    params.priorContent && params.revisionInstructions
      ? `Previous Version (revise cleanly without losing unaffected structure):\n${params.priorContent.slice(0, 8000)}\n\nRevision Instructions: ${cleanText(params.revisionInstructions, 1200)}`
      : '',
  ].filter(Boolean);

  const result = await callGeminiHeliumText({
    systemInstruction,
    input: inputSections.join('\n\n'),
    thinkingLevel: step.outputFormat === 'svg' || step.outputFormat === 'html_css' || step.outputFormat === 'motion_spec' ? 'medium' : 'medium',
    useGoogleSearch: step.toolId === 'omnia_web_research',
  });

  let finalContent = extractCodeFromModelOutput(result.text, step.outputFormat);
  if (step.outputFormat === 'svg') {
    const sanitized = sanitizeSvgMarkup(finalContent);
    if (!sanitized) {
      throw new OmniaModelError({
        message: 'gemini-helium did not return a valid editable SVG document.',
        status: 422,
        code: 'MODEL_SCHEMA_INVALID',
        retryable: false,
      });
    }
    finalContent = sanitized;
  }

  return {
    content: finalContent,
    format: step.outputFormat,
    sources: result.sources,
    model: OMNIA_AGENT_MODEL,
  };
}

export function isValidAutonomyMode(value: unknown): value is OmniaAutonomyMode {
  return typeof value === 'string' && (OMNIA_AUTONOMY_MODES as readonly string[]).includes(value);
}
