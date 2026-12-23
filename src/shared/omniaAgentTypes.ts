/**
 * VIZRA — OMNIA 1.0 AGENTIC CREATIVE WORKSPACE
 * Shared types, LIVE capability tool allowlist, strict runtime validators,
 * DAG topological ordering & cycle checks, Campaign Flow presets, quota
 * estimation helpers, and safe SVG sanitization.
 */

export const OMNIA_AGENT_MODEL = 'gemini-helium' as const;

export const OMNIA_SCHEMA_VERSION = '1.0' as const;

export const OMNIA_DEFAULT_DAILY_QUOTA_UNITS = 25;
export const OMNIA_DEFAULT_PROJECT_QUOTA_UNITS = 12;

export const OMNIA_INTENTS = [
  'DIRECT',
  'MULTI_STEP',
  'CAMPAIGN',
  'CLARIFICATION_REQUIRED',
] as const;
export type OmniaIntent = (typeof OMNIA_INTENTS)[number];

export const OMNIA_AUTONOMY_MODES = [
  'ask_per_step',
  'run_pause_on_flags',
  'just_run',
] as const;
export type OmniaAutonomyMode = (typeof OMNIA_AUTONOMY_MODES)[number];

export const OMNIA_DEFAULT_AUTONOMY_MODE: OmniaAutonomyMode = 'run_pause_on_flags';

export const OMNIA_OUTPUT_FORMATS = [
  'svg',
  'html_css',
  'json',
  'markdown',
  'code',
  'motion_spec',
  'research_brief',
  'audio_meta',
  'png_export',
] as const;
export type OmniaOutputFormat = (typeof OMNIA_OUTPUT_FORMATS)[number];

export const OMNIA_LIVE_TOOL_IDS = [
  'omnia_copywriting',
  'omnia_code_and_specs',
  'omnia_svg_visual',
  'omnia_html_css_layout',
  'omnia_motion_spec',
  'omnia_web_research',
  'omnia_science_lookup',
  'omnia_file_analysis',
  'omnia_audio_music_cue',
] as const;
export type OmniaLiveToolId = (typeof OMNIA_LIVE_TOOL_IDS)[number];

export interface OmniaToolDefinition {
  toolId: OmniaLiveToolId;
  displayName: string;
  description: string;
  registryCapabilityId: string;
  unitCost: number;
  defaultFormat: OmniaOutputFormat;
  allowedFormats: readonly OmniaOutputFormat[];
  adultOnly: boolean;
  flagByDefault: boolean;
}

/**
 * Strictly allowlisted tools backed by verified LIVE capabilities only.
 * Staged engines (Temporal Video, Spatial Director, Harmonix, Chronos, Syndicate)
 * and unintegrated external OAuth connectors (Drive, Docs, Sheets, GitHub, Figma,
 * Canva, YouTube, Notion, Dropbox) are permanently excluded.
 */
export const OMNIA_LIVE_TOOL_REGISTRY: Record<OmniaLiveToolId, OmniaToolDefinition> = {
  omnia_copywriting: {
    toolId: 'omnia_copywriting',
    displayName: 'Copywriting & Positioning',
    description: 'Drafts messaging, briefs, landing copy, scripts, and social distribution content.',
    registryCapabilityId: 'omnia_core_chat',
    unitCost: 1,
    defaultFormat: 'markdown',
    allowedFormats: ['markdown', 'json'],
    adultOnly: false,
    flagByDefault: false,
  },
  omnia_code_and_specs: {
    toolId: 'omnia_code_and_specs',
    displayName: 'Code & Structured Specs',
    description: 'Generates clean TypeScript/React/CSS code, schemas, and technical specifications.',
    registryCapabilityId: 'omnia_educational_and_coding',
    unitCost: 1,
    defaultFormat: 'code',
    allowedFormats: ['code', 'json', 'markdown', 'html_css'],
    adultOnly: false,
    flagByDefault: false,
  },
  omnia_svg_visual: {
    toolId: 'omnia_svg_visual',
    displayName: 'Editable Vector SVG Visual',
    description: 'Produces editable SVG hero artwork, badges, diagrams, and thumbnails with optional flattened PNG export.',
    registryCapabilityId: 'omnia_educational_and_coding',
    unitCost: 1,
    defaultFormat: 'svg',
    allowedFormats: ['svg'],
    adultOnly: false,
    flagByDefault: false,
  },
  omnia_html_css_layout: {
    toolId: 'omnia_html_css_layout',
    displayName: 'Editable HTML & CSS Layout',
    description: 'Generates standalone semantic HTML/CSS sections, cards, and responsive layouts.',
    registryCapabilityId: 'omnia_educational_and_coding',
    unitCost: 1,
    defaultFormat: 'html_css',
    allowedFormats: ['html_css'],
    adultOnly: false,
    flagByDefault: false,
  },
  omnia_motion_spec: {
    toolId: 'omnia_motion_spec',
    displayName: 'Motion Storyboard & Spec',
    description: 'Outputs structured shot-by-shot storyboards, easing curves, CSS/Framer specs, and timing JSON (not rendered video).',
    registryCapabilityId: 'omnia_educational_and_coding',
    unitCost: 1,
    defaultFormat: 'motion_spec',
    allowedFormats: ['motion_spec', 'json', 'markdown', 'code'],
    adultOnly: false,
    flagByDefault: false,
  },
  omnia_web_research: {
    toolId: 'omnia_web_research',
    displayName: 'Grounded Web Research',
    description: 'Performs live search-grounded research with verified HTTPS citations.',
    registryCapabilityId: 'omnia_web_research',
    unitCost: 2,
    defaultFormat: 'research_brief',
    allowedFormats: ['research_brief', 'markdown', 'json'],
    adultOnly: false,
    flagByDefault: true,
  },
  omnia_science_lookup: {
    toolId: 'omnia_science_lookup',
    displayName: 'Science Reference Lookup',
    description: 'Queries public AlphaFold DB, PubChem, and PubMed references for technical briefs.',
    registryCapabilityId: 'omnia_science_hub',
    unitCost: 1,
    defaultFormat: 'json',
    allowedFormats: ['json', 'markdown'],
    adultOnly: false,
    flagByDefault: false,
  },
  omnia_file_analysis: {
    toolId: 'omnia_file_analysis',
    displayName: 'Uploaded Reference Analysis',
    description: 'Synthesizes user-attached documents and brand references into structured direction.',
    registryCapabilityId: 'omnia_file_analysis',
    unitCost: 1,
    defaultFormat: 'markdown',
    allowedFormats: ['markdown', 'json'],
    adultOnly: false,
    flagByDefault: false,
  },
  omnia_audio_music_cue: {
    toolId: 'omnia_audio_music_cue',
    displayName: 'Audio Direction / Music Cue (18+)',
    description: 'Produces structured music cue metadata or connects to adult-only audio synthesis when eligible.',
    registryCapabilityId: 'omnia_audio_music_synthesis',
    unitCost: 3,
    defaultFormat: 'audio_meta',
    allowedFormats: ['audio_meta', 'json', 'markdown'],
    adultOnly: true,
    flagByDefault: true,
  },
};

export const OMNIA_PER_TOOL_COSTS: Record<OmniaLiveToolId, number> = Object.fromEntries(
  OMNIA_LIVE_TOOL_IDS.map((id) => [id, OMNIA_LIVE_TOOL_REGISTRY[id].unitCost])
) as Record<OmniaLiveToolId, number>;

export const OMNIA_FORMAT_EXTENSIONS: Record<OmniaOutputFormat, string> = {
  svg: 'svg',
  html_css: 'html',
  json: 'json',
  markdown: 'md',
  code: 'ts',
  motion_spec: 'json',
  research_brief: 'md',
  audio_meta: 'json',
  png_export: 'png',
};

export const OMNIA_FORMAT_CONTENT_TYPES: Record<OmniaOutputFormat, string> = {
  svg: 'image/svg+xml; charset=utf-8',
  html_css: 'text/html; charset=utf-8',
  json: 'application/json; charset=utf-8',
  markdown: 'text/markdown; charset=utf-8',
  code: 'text/plain; charset=utf-8',
  motion_spec: 'application/json; charset=utf-8',
  research_brief: 'text/markdown; charset=utf-8',
  audio_meta: 'application/json; charset=utf-8',
  png_export: 'image/png',
};

// ============================================================================
// BRAND BRAIN
// ============================================================================

export interface BrandTypography {
  heading?: string;
  body?: string;
  mono?: string;
}

export interface BrandReferenceExample {
  id: string;
  title: string;
  summary: string;
  url?: string;
}

export interface BrandProfile {
  id: string;
  ownerUid: string;
  name: string;
  colorPalette: string[];
  typography: BrandTypography;
  logoRules?: string;
  brandTone?: string;
  targetAudience?: string;
  designGuidelines?: string;
  referenceExamples: BrandReferenceExample[];
  createdAt: string;
  updatedAt: string;
}

export interface BrandProfileContextSummary {
  profileId: string;
  name: string;
  colorPalette?: string[];
  typography?: BrandTypography;
  logoRules?: string;
  brandTone?: string;
  targetAudience?: string;
  designGuidelines?: string;
  referenceTitles?: string[];
}

export interface BrandProfileInput {
  name: string;
  colorPalette?: string[];
  typography?: BrandTypography;
  logoRules?: string;
  brandTone?: string;
  targetAudience?: string;
  designGuidelines?: string;
  referenceExamples?: Array<{
    id?: string;
    title: string;
    summary: string;
    url?: string;
  }>;
}

// ============================================================================
// PLANS & EXECUTIONS
// ============================================================================

export interface OmniaStepParameters {
  tone?: string;
  audience?: string;
  aspectRatio?: string;
  length?: 'concise' | 'standard' | 'detailed';
  styleNotes?: string;
  channels?: string[];
  [key: string]: string | string[] | undefined;
}

export interface OmniaPlanStep {
  stepId: string;
  title: string;
  description: string;
  enabled: boolean;
  toolId: OmniaLiveToolId;
  outputFormat: OmniaOutputFormat;
  dependencies: string[];
  parameters: OmniaStepParameters;
  rationale: string;
  estimatedUnits: number;
  flagForApproval: boolean;
}

export interface OmniaPlan {
  planId: string;
  schemaVersion: string;
  ownerUid?: string;
  goal: string;
  intent: Exclude<OmniaIntent, 'DIRECT'>;
  brandProfileId?: string | null;
  brandProfileContext?: BrandProfileContextSummary | null;
  steps: OmniaPlanStep[];
  assumptions: string[];
  openQuestions: string[];
  autonomyMode: OmniaAutonomyMode;
  estimatedTotalUnits: number;
  estimatedOutputs: number;
  model: typeof OMNIA_AGENT_MODEL;
  createdAt: string;
  updatedAt: string;
}

export type OmniaExecutionStatus =
  | 'draft'
  | 'running'
  | 'paused'
  | 'awaiting_approval'
  | 'stopped'
  | 'completed'
  | 'failed';

export type OmniaStepStatus =
  | 'pending'
  | 'running'
  | 'completed'
  | 'failed'
  | 'skipped'
  | 'awaiting_approval';

export interface OmniaStepState {
  stepId: string;
  status: OmniaStepStatus;
  attempts: number;
  idempotencyKey?: string;
  activeVersionId?: string;
  versionCount: number;
  startedAt?: string;
  completedAt?: string;
  error?: string;
}

export interface OmniaSteeringNote {
  id: string;
  note: string;
  materialChange: boolean;
  approved: boolean;
  createdAt: string;
}

export interface OmniaPendingMaterialChange {
  id: string;
  summary: string;
  reason: string;
  affectedStepIds: string[];
  proposedAutonomyMode?: OmniaAutonomyMode;
  steeringNote?: string;
  createdAt: string;
}

export interface OmniaExecution {
  executionId: string;
  planId: string;
  ownerUid: string;
  goal: string;
  intent: Exclude<OmniaIntent, 'DIRECT'>;
  status: OmniaExecutionStatus;
  autonomyMode: OmniaAutonomyMode;
  brandProfileId?: string | null;
  brandProfileContext?: BrandProfileContextSummary | null;
  planSnapshot: OmniaPlan;
  stepStates: Record<string, OmniaStepState>;
  steeringNotes: OmniaSteeringNote[];
  pendingMaterialChange?: OmniaPendingMaterialChange | null;
  reservedUnits: number;
  consumedUnits: number;
  model: typeof OMNIA_AGENT_MODEL;
  createdAt: string;
  updatedAt: string;
}

export interface OmniaExecutionSummary {
  executionId: string;
  planId: string;
  goal: string;
  intent: Exclude<OmniaIntent, 'DIRECT'>;
  status: OmniaExecutionStatus;
  totalSteps: number;
  completedSteps: number;
  consumedUnits: number;
  brandName?: string;
  updatedAt: string;
  createdAt: string;
}

export interface OutputSourceRef {
  title: string;
  url: string;
  domain?: string;
}

export interface OutputVersionMeta {
  versionId: string;
  executionId: string;
  stepId: string;
  ownerUid: string;
  versionNumber: number;
  parentVersionId?: string | null;
  format: OmniaOutputFormat;
  label: string;
  isOriginal: boolean;
  isFlattenedExport?: boolean;
  storagePath: string;
  contentType: string;
  byteSize: number;
  sha256: string;
  previewSnippet: string;
  sources: OutputSourceRef[];
  brandProfileId?: string | null;
  model: typeof OMNIA_AGENT_MODEL;
  createdAt: string;
}

export interface QuotaSnapshot {
  dailyLimit: number;
  dailyUsed: number;
  dailyReserved: number;
  dailyRemaining: number;
  projectLimit: number;
  projectUsed: number;
  projectReserved: number;
  projectRemaining: number;
  perToolCosts: Record<OmniaLiveToolId, number>;
  resetAtIso: string;
}

export type QuotaAuditEventType =
  | 'RESERVE'
  | 'SETTLE'
  | 'RELEASE'
  | 'EXPIRED_RELEASE'
  | 'REJECTED_LIMIT';

export interface QuotaAuditLogEvent {
  eventId: string;
  ownerUid: string;
  executionId?: string;
  stepId?: string;
  reservationId?: string;
  eventType: QuotaAuditEventType;
  units: number;
  dailyBucket: string;
  dailyUsedAfter: number;
  dailyReservedAfter: number;
  projectUsedAfter: number;
  toolId?: OmniaLiveToolId;
  model: typeof OMNIA_AGENT_MODEL;
  requestId?: string;
  timestamp: string;
}

export interface IntentClassificationResult {
  intent: OmniaIntent;
  reason: string;
  clarificationQuestions?: string[];
  fastPath: boolean;
  model: typeof OMNIA_AGENT_MODEL | 'deterministic_fast_path';
}

// ============================================================================
// ID & INPUT VALIDATION HELPERS
// ============================================================================

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const HEX_COLOR_REGEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

export function isValidSafeId(value: unknown): value is string {
  return typeof value === 'string' && SAFE_ID_REGEX.test(value);
}

export function cleanText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  // Strip control characters except newline and tab
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

export function isSafeHttpsUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isOmniaLiveToolId(value: unknown): value is OmniaLiveToolId {
  return typeof value === 'string' && (OMNIA_LIVE_TOOL_IDS as readonly string[]).includes(value);
}

export function isOmniaOutputFormat(value: unknown): value is OmniaOutputFormat {
  return typeof value === 'string' && (OMNIA_OUTPUT_FORMATS as readonly string[]).includes(value);
}

export function isOmniaAutonomyMode(value: unknown): value is OmniaAutonomyMode {
  return typeof value === 'string' && (OMNIA_AUTONOMY_MODES as readonly string[]).includes(value);
}

export function isOmniaIntent(value: unknown): value is OmniaIntent {
  return typeof value === 'string' && (OMNIA_INTENTS as readonly string[]).includes(value);
}

export function summarizeBrandProfile(profile: BrandProfile | null | undefined): BrandProfileContextSummary | null {
  if (!profile) return null;
  const summary: BrandProfileContextSummary = {
    profileId: profile.id,
    name: profile.name,
  };
  if (profile.colorPalette.length > 0) summary.colorPalette = profile.colorPalette.slice(0, 12);
  if (profile.typography.heading || profile.typography.body || profile.typography.mono) {
    summary.typography = { ...profile.typography };
  }
  if (profile.logoRules) summary.logoRules = profile.logoRules;
  if (profile.brandTone) summary.brandTone = profile.brandTone;
  if (profile.targetAudience) summary.targetAudience = profile.targetAudience;
  if (profile.designGuidelines) summary.designGuidelines = profile.designGuidelines;
  if (profile.referenceExamples.length > 0) {
    summary.referenceTitles = profile.referenceExamples.slice(0, 10).map((r) => r.title);
  }
  return summary;
}

export function formatBrandContextPromptBlock(
  context: BrandProfileContextSummary | null | undefined
): string {
  if (!context) return '';
  const lines: string[] = [`Brand Name: ${context.name}`];
  if (context.colorPalette && context.colorPalette.length > 0) {
    lines.push(`Color Palette: ${context.colorPalette.join(', ')}`);
  }
  if (context.typography) {
    const parts: string[] = [];
    if (context.typography.heading) parts.push(`Heading: ${context.typography.heading}`);
    if (context.typography.body) parts.push(`Body: ${context.typography.body}`);
    if (context.typography.mono) parts.push(`Mono: ${context.typography.mono}`);
    if (parts.length > 0) lines.push(`Typography: ${parts.join(' | ')}`);
  }
  if (context.logoRules) lines.push(`Logo Rules: ${context.logoRules}`);
  if (context.brandTone) lines.push(`Brand Tone: ${context.brandTone}`);
  if (context.targetAudience) lines.push(`Target Audience: ${context.targetAudience}`);
  if (context.designGuidelines) lines.push(`Design Guidelines: ${context.designGuidelines}`);
  if (context.referenceTitles && context.referenceTitles.length > 0) {
    lines.push(`Approved Reference Examples: ${context.referenceTitles.join('; ')}`);
  }
  lines.push(
    'Constraint: Use only the brand attributes explicitly provided above. Do NOT invent missing colors, fonts, logos, or brand claims.'
  );
  return lines.join('\n');
}

// ============================================================================
// BRAND BRAIN VALIDATION
// ============================================================================

export function validateBrandProfileInput(
  raw: unknown
): { ok: true; data: BrandProfileInput } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Brand profile payload must be an object.' };
  }
  const obj = raw as Record<string, unknown>;
  const name = cleanText(obj.name, 80);
  if (name.length < 1) {
    return { ok: false, error: 'Brand name is required (1–80 characters).' };
  }

  const colorPalette: string[] = [];
  if (Array.isArray(obj.colorPalette)) {
    for (const c of obj.colorPalette.slice(0, 12)) {
      if (typeof c === 'string' && HEX_COLOR_REGEX.test(c.trim())) {
        colorPalette.push(c.trim().toUpperCase());
      } else if (typeof c === 'string' && c.trim()) {
        return { ok: false, error: `Invalid hex color value: ${c.trim().slice(0, 24)}` };
      }
    }
  }

  const rawTypo =
    obj.typography && typeof obj.typography === 'object' && !Array.isArray(obj.typography)
      ? (obj.typography as Record<string, unknown>)
      : {};
  const typography: BrandTypography = {};
  const heading = cleanText(rawTypo.heading, 80);
  const body = cleanText(rawTypo.body, 80);
  const mono = cleanText(rawTypo.mono, 80);
  if (heading) typography.heading = heading;
  if (body) typography.body = body;
  if (mono) typography.mono = mono;

  const logoRules = cleanText(obj.logoRules, 600);
  const brandTone = cleanText(obj.brandTone, 400);
  const targetAudience = cleanText(obj.targetAudience, 400);
  const designGuidelines = cleanText(obj.designGuidelines, 1200);

  const referenceExamples: BrandProfileInput['referenceExamples'] = [];
  if (Array.isArray(obj.referenceExamples)) {
    for (let i = 0; i < Math.min(obj.referenceExamples.length, 10); i++) {
      const item = obj.referenceExamples[i];
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      const rec = item as Record<string, unknown>;
      const title = cleanText(rec.title, 100);
      const summary = cleanText(rec.summary, 400);
      if (!title || !summary) continue;
      if (typeof rec.url === 'string' && rec.url.trim().length > 0 && !isSafeHttpsUrl(rec.url)) {
        return { ok: false, error: 'Reference example URLs must start with https://.' };
      }
      const url = isSafeHttpsUrl(rec.url) ? rec.url.trim() : undefined;
      const id = isValidSafeId(rec.id) ? rec.id : `ref_${i + 1}`;
      referenceExamples.push({ id, title, summary, ...(url ? { url } : {}) });
    }
  }

  return {
    ok: true,
    data: {
      name,
      colorPalette,
      typography,
      ...(logoRules ? { logoRules } : {}),
      ...(brandTone ? { brandTone } : {}),
      ...(targetAudience ? { targetAudience } : {}),
      ...(designGuidelines ? { designGuidelines } : {}),
      referenceExamples,
    },
  };
}

// ============================================================================
// DAG TOPOLOGICAL VALIDATION & QUOTA CALCULATION
// ============================================================================

export function validateDagTopologicalOrder(
  steps: OmniaPlanStep[],
  options: { enabledOnly?: boolean } = {}
): { ok: true; order: string[] } | { ok: false; error: string } {
  const activeSteps = options.enabledOnly ? steps.filter((s) => s.enabled) : steps;
  const activeSet = new Set(activeSteps.map((s) => s.stepId));

  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();

  for (const s of activeSteps) {
    inDegree.set(s.stepId, 0);
    adj.set(s.stepId, []);
  }

  for (const s of activeSteps) {
    const seenDeps = new Set<string>();
    for (const dep of s.dependencies) {
      if (dep === s.stepId) {
        return { ok: false, error: `Step "${s.title}" cannot depend on itself.` };
      }
      if (!activeSet.has(dep)) {
        if (options.enabledOnly) {
          // Disabled dependency is ignored cleanly when executing enabled steps
          continue;
        }
        return { ok: false, error: `Step "${s.title}" references missing dependency "${dep}".` };
      }
      if (seenDeps.has(dep)) continue;
      seenDeps.add(dep);
      adj.get(dep)!.push(s.stepId);
      inDegree.set(s.stepId, (inDegree.get(s.stepId) || 0) + 1);
    }
  }

  // Deterministic Kahn's algorithm respecting array order for ties
  const ready: string[] = [];
  for (const s of activeSteps) {
    if ((inDegree.get(s.stepId) || 0) === 0) {
      ready.push(s.stepId);
    }
  }

  const order: string[] = [];
  while (ready.length > 0) {
    const current = ready.shift()!;
    order.push(current);
    for (const next of adj.get(current) || []) {
      const nextDeg = (inDegree.get(next) || 0) - 1;
      inDegree.set(next, nextDeg);
      if (nextDeg === 0) {
        ready.push(next);
      }
    }
  }

  if (order.length !== activeSteps.length) {
    return { ok: false, error: 'Execution plan contains a circular dependency.' };
  }

  return { ok: true, order };
}

export function getNextReadyStep(
  plan: OmniaPlan,
  stepStates: Record<string, OmniaStepState>
): OmniaPlanStep | null {
  const stepMap = new Map(plan.steps.map((s) => [s.stepId, s]));
  for (const step of plan.steps) {
    if (!step.enabled) continue;
    const state = stepStates[step.stepId];
    if (!state || state.status !== 'pending') continue;
    const allDepsSatisfied = step.dependencies.every((depId) => {
      const depStep = stepMap.get(depId);
      if (!depStep || !depStep.enabled) return true;
      const depState = stepStates[depId];
      return depState?.status === 'completed' || depState?.status === 'skipped';
    });
    if (allDepsSatisfied) return step;
  }
  return null;
}

export function recalculatePlanQuota(steps: OmniaPlanStep[]): {
  estimatedTotalUnits: number;
  estimatedOutputs: number;
} {
  let estimatedTotalUnits = 0;
  let estimatedOutputs = 0;
  for (const s of steps) {
    if (!s.enabled) continue;
    const tool = OMNIA_LIVE_TOOL_REGISTRY[s.toolId];
    estimatedTotalUnits += tool ? tool.unitCost : 1;
    estimatedOutputs += 1;
  }
  return { estimatedTotalUnits, estimatedOutputs };
}

export function sanitizePlanAfterStepEdit(plan: OmniaPlan, nextSteps: OmniaPlanStep[]): OmniaPlan {
  const validIds = new Set(nextSteps.map((s) => s.stepId));
  const cleanedSteps = nextSteps.map((s) => ({
    ...s,
    estimatedUnits: OMNIA_LIVE_TOOL_REGISTRY[s.toolId]?.unitCost ?? 1,
    dependencies: Array.from(new Set(s.dependencies.filter((d) => d !== s.stepId && validIds.has(d)))),
  }));
  const { estimatedTotalUnits, estimatedOutputs } = recalculatePlanQuota(cleanedSteps);
  return {
    ...plan,
    steps: cleanedSteps,
    estimatedTotalUnits,
    estimatedOutputs,
    updatedAt: new Date().toISOString(),
  };
}

// ============================================================================
// STRICT PLAN VALIDATOR (BLOCKS HALLUCINATED TOOLS & MALFORMED JSON)
// ============================================================================

export function validateOmniaPlan(
  raw: unknown,
  options: { allowAdultTools?: boolean } = {}
): { ok: true; plan: OmniaPlan } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Plan must be a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  const planId = isValidSafeId(obj.planId) ? obj.planId : '';
  if (!planId) {
    return { ok: false, error: 'Plan is missing a valid planId.' };
  }
  const goal = cleanText(obj.goal, 1000);
  if (goal.length < 2) {
    return { ok: false, error: 'Plan must include an echoed user goal.' };
  }
  const intent: Exclude<OmniaIntent, 'DIRECT'> =
    obj.intent === 'CAMPAIGN' || obj.intent === 'CLARIFICATION_REQUIRED' || obj.intent === 'MULTI_STEP'
      ? obj.intent
      : 'MULTI_STEP';

  if (!Array.isArray(obj.steps) || obj.steps.length < 1 || obj.steps.length > 6) {
    return { ok: false, error: 'Plan must contain between 1 and 6 steps.' };
  }

  const seenStepIds = new Set<string>();
  const validatedSteps: OmniaPlanStep[] = [];

  for (const rawStep of obj.steps) {
    if (!rawStep || typeof rawStep !== 'object' || Array.isArray(rawStep)) {
      return { ok: false, error: 'Each plan step must be an object.' };
    }
    const s = rawStep as Record<string, unknown>;
    const stepId = isValidSafeId(s.stepId) ? s.stepId : '';
    if (!stepId || seenStepIds.has(stepId)) {
      return { ok: false, error: `Invalid or duplicate stepId "${String(s.stepId || '')}".` };
    }
    seenStepIds.add(stepId);

    const title = cleanText(s.title, 120);
    const description = cleanText(s.description, 600);
    if (!title || !description) {
      return { ok: false, error: `Step "${stepId}" must include title and description.` };
    }

    if (!isOmniaLiveToolId(s.toolId)) {
      return {
        ok: false,
        error: `Tool "${String(s.toolId || '')}" is not a verified LIVE Omnia capability.`,
      };
    }
    const toolDef = OMNIA_LIVE_TOOL_REGISTRY[s.toolId];
    if (toolDef.adultOnly && options.allowAdultTools === false) {
      return {
        ok: false,
        error: `Tool "${toolDef.displayName}" requires an eligible adult (18+) session.`,
      };
    }

    const outputFormat: OmniaOutputFormat =
      isOmniaOutputFormat(s.outputFormat) && toolDef.allowedFormats.includes(s.outputFormat)
        ? s.outputFormat
        : toolDef.defaultFormat;

    const dependencies = Array.isArray(s.dependencies)
      ? Array.from(new Set(s.dependencies.filter((d): d is string => isValidSafeId(d))))
      : [];

    const parameters: OmniaStepParameters = {};
    if (s.parameters && typeof s.parameters === 'object' && !Array.isArray(s.parameters)) {
      const entries = Object.entries(s.parameters as Record<string, unknown>).slice(0, 12);
      for (const [k, v] of entries) {
        const cleanKey = cleanText(k, 40).replace(/[^a-zA-Z0-9_]/g, '');
        if (!cleanKey) continue;
        if (typeof v === 'string') {
          parameters[cleanKey] = cleanText(v, 300);
        } else if (Array.isArray(v)) {
          parameters[cleanKey] = v
            .filter((item): item is string => typeof item === 'string')
            .map((item) => cleanText(item, 80))
            .filter(Boolean)
            .slice(0, 8);
        }
      }
    }

    const rationale = cleanText(s.rationale, 350) || `Uses ${toolDef.displayName} to fulfill the goal.`;
    const enabled = typeof s.enabled === 'boolean' ? s.enabled : true;
    const flagForApproval =
      typeof s.flagForApproval === 'boolean'
        ? s.flagForApproval || toolDef.flagByDefault
        : toolDef.flagByDefault;

    validatedSteps.push({
      stepId,
      title,
      description,
      enabled,
      toolId: s.toolId,
      outputFormat,
      dependencies,
      parameters,
      rationale,
      estimatedUnits: toolDef.unitCost,
      flagForApproval,
    });
  }

  const dagCheck = validateDagTopologicalOrder(validatedSteps, { enabledOnly: false });
  if (!dagCheck.ok) {
    return { ok: false, error: dagCheck.error };
  }

  const assumptions = Array.isArray(obj.assumptions)
    ? obj.assumptions
        .filter((a): a is string => typeof a === 'string')
        .map((a) => cleanText(a, 240))
        .filter(Boolean)
        .slice(0, 6)
    : [];

  const openQuestions = Array.isArray(obj.openQuestions)
    ? obj.openQuestions
        .filter((q): q is string => typeof q === 'string')
        .map((q) => cleanText(q, 240))
        .filter(Boolean)
        .slice(0, 5)
    : [];

  const autonomyMode: OmniaAutonomyMode = isOmniaAutonomyMode(obj.autonomyMode)
    ? obj.autonomyMode
    : OMNIA_DEFAULT_AUTONOMY_MODE;

  const { estimatedTotalUnits, estimatedOutputs } = recalculatePlanQuota(validatedSteps);
  const nowIso = new Date().toISOString();

  const plan: OmniaPlan = {
    planId,
    schemaVersion: OMNIA_SCHEMA_VERSION,
    ...(isValidSafeId(obj.ownerUid) ? { ownerUid: obj.ownerUid } : {}),
    goal,
    intent,
    brandProfileId: typeof obj.brandProfileId === 'string' && isValidSafeId(obj.brandProfileId)
      ? obj.brandProfileId
      : null,
    brandProfileContext:
      obj.brandProfileContext && typeof obj.brandProfileContext === 'object'
        ? (obj.brandProfileContext as BrandProfileContextSummary)
        : null,
    steps: validatedSteps,
    assumptions,
    openQuestions,
    autonomyMode,
    estimatedTotalUnits,
    estimatedOutputs,
    model: OMNIA_AGENT_MODEL,
    createdAt: typeof obj.createdAt === 'string' ? obj.createdAt.slice(0, 64) : nowIso,
    updatedAt: nowIso,
  };

  return { ok: true, plan };
}

// ============================================================================
// CAMPAIGN FLOW 5-STAGE PRESET (LIVE TOOLS ONLY)
// ============================================================================

export function buildCampaignPresetSteps(goal: string): OmniaPlanStep[] {
  const shortGoal = cleanText(goal, 140) || 'product launch';
  return [
    {
      stepId: 'step_research',
      title: 'Research & positioning',
      description: `Research category context, audience expectations, and differentiated positioning for: ${shortGoal}.`,
      enabled: true,
      toolId: 'omnia_web_research',
      outputFormat: 'research_brief',
      dependencies: [],
      parameters: { length: 'standard' },
      rationale: 'Anchors downstream copy, visuals, and messaging in verified external sources.',
      estimatedUnits: OMNIA_LIVE_TOOL_REGISTRY.omnia_web_research.unitCost,
      flagForApproval: true,
    },
    {
      stepId: 'step_copywriting',
      title: 'Core messaging & copywriting',
      description: 'Write hero headline, subheadline, value propositions, CTA copy, and tone-aligned messaging hierarchy.',
      enabled: true,
      toolId: 'omnia_copywriting',
      outputFormat: 'markdown',
      dependencies: ['step_research'],
      parameters: { length: 'standard' },
      rationale: 'Supplies consistent verbal direction for the hero visual and social launch posts.',
      estimatedUnits: OMNIA_LIVE_TOOL_REGISTRY.omnia_copywriting.unitCost,
      flagForApproval: false,
    },
    {
      stepId: 'step_hero_visual',
      title: 'Hero visual & thumbnail (SVG)',
      description: 'Create an editable vector SVG hero composition plus thumbnail crop guidance (supports flattened PNG export).',
      enabled: true,
      toolId: 'omnia_svg_visual',
      outputFormat: 'svg',
      dependencies: ['step_copywriting'],
      parameters: { aspectRatio: '16:9' },
      rationale: 'Delivers a genuinely editable vector deliverable instead of claiming a flat image is layered.',
      estimatedUnits: OMNIA_LIVE_TOOL_REGISTRY.omnia_svg_visual.unitCost,
      flagForApproval: false,
    },
    {
      stepId: 'step_motion_spec',
      title: 'Motion storyboard & animation spec',
      description: 'Produce a structured shot-by-shot storyboard with timing cues, easing curves, and CSS/Framer motion specs.',
      enabled: true,
      toolId: 'omnia_motion_spec',
      outputFormat: 'motion_spec',
      dependencies: ['step_copywriting', 'step_hero_visual'],
      parameters: { length: 'standard' },
      rationale: 'Temporal video rendering is staged; delivers an actionable, editable motion specification today.',
      estimatedUnits: OMNIA_LIVE_TOOL_REGISTRY.omnia_motion_spec.unitCost,
      flagForApproval: false,
    },
    {
      stepId: 'step_social_distribution',
      title: 'Social distribution pack',
      description: 'Adapt approved messaging into channel-ready launch posts for Instagram, LinkedIn, X, and short-form hooks.',
      enabled: true,
      toolId: 'omnia_copywriting',
      outputFormat: 'markdown',
      dependencies: ['step_copywriting', 'step_motion_spec'],
      parameters: { channels: ['Instagram', 'LinkedIn', 'X'] },
      rationale: 'Aligns launch distribution copy with positioning, visuals, and storyboard beats.',
      estimatedUnits: OMNIA_LIVE_TOOL_REGISTRY.omnia_copywriting.unitCost,
      flagForApproval: false,
    },
  ];
}

// ============================================================================
// SAFE SVG SANITIZATION (BLOCKS SCRIPT / EVENT HANDLERS / FOREIGN OBJECT)
// ============================================================================

export function sanitizeSvgMarkup(rawSvg: string): string {
  if (typeof rawSvg !== 'string') return '';
  let svg = rawSvg.trim();
  // Extract first <svg ...>...</svg> block if wrapped in markdown fences
  const fenceMatch = svg.match(/```(?:svg|xml|html)?\s*([\s\S]*?)```/i);
  if (fenceMatch) svg = fenceMatch[1].trim();
  const svgStart = svg.search(/<svg[\s>]/i);
  const svgEnd = svg.toLowerCase().lastIndexOf('</svg>');
  if (svgStart === -1 || svgEnd === -1) return '';
  svg = svg.slice(svgStart, svgEnd + 6);

  // Strip dangerous tags & content
  svg = svg.replace(/<script[\s\S]*?<\/script>/gi, '');
  svg = svg.replace(/<script[^>]*\/>/gi, '');
  svg = svg.replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '');
  svg = svg.replace(/<iframe[\s\S]*?<\/iframe>/gi, '');
  svg = svg.replace(/<object[\s\S]*?<\/object>/gi, '');
  svg = svg.replace(/<embed[^>]*\/?>/gi, '');
  svg = svg.replace(/<link[^>]*\/?>/gi, '');
  svg = svg.replace(/<meta[^>]*\/?>/gi, '');
  // Strip inline event handlers
  svg = svg.replace(/\s+on[a-zA-Z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  // Strip javascript:, vbscript:, and non-image data: URIs in href/xlink:href/src
  svg = svg.replace(
    /\s+(?:xlink:)?href\s*=\s*(["'])\s*(?:javascript:|vbscript:|data:(?!image\/(?:png|jpeg|webp)))[^"']*\1/gi,
    ''
  );
  svg = svg.replace(/\s+src\s*=\s*(["'])[^"']*\1/gi, '');
  return svg;
}

export function extractCodeFromModelOutput(raw: string, format: OmniaOutputFormat): string {
  const trimmed = (raw || '').trim();
  if (format === 'svg') {
    const cleaned = sanitizeSvgMarkup(trimmed);
    return cleaned || trimmed;
  }
  const fenceMatch = trimmed.match(/^```[a-zA-Z0-9_-]*\s*\n([\s\S]*?)\n?```$/);
  if (fenceMatch) {
    return fenceMatch[1].trim();
  }
  if (format === 'json' || format === 'motion_spec' || format === 'audio_meta') {
    const innerFence = trimmed.match(/```(?:json)?\s*\n([\s\S]*?)\n?```/i);
    if (innerFence) {
      return innerFence[1].trim();
    }
  }
  if (format === 'html_css') {
    const innerFence = trimmed.match(/```(?:html|htm)?\s*\n([\s\S]*?)\n?```/i);
    if (innerFence) {
      return innerFence[1].trim();
    }
  }
  return trimmed;
}

export function getUtcDayBucket(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function getNextUtcMidnightIso(date = new Date()): string {
  const next = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1, 0, 0, 0, 0));
  return next.toISOString();
}
