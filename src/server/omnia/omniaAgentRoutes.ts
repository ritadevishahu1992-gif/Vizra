/**
 * VIZRA — OMNIA 1.0 AGENTIC CREATIVE WORKSPACE API ROUTES
 *
 * Authentication bridge:
 * - Frontend authenticates exclusively with Supabase Auth.
 * - Protected routes cryptographically verify the Supabase Bearer JWT via
 *   `verifySupabaseAccessToken(token, { checkLiveUserRecord: true })`.
 * - Verified `ownerUid` drives all server-side Cloud Firestore and Firebase
 *   Storage Admin operations with explicit path & document ownership checks.
 * - Upstash Redis provides fail-closed atomic Lua quota reservations, step
 *   mutex locks, idempotency protection, and rate limiting.
 * - ZERO local disk WAL fallback anywhere in Omnia routes.
 */

import crypto from 'crypto';
import type { Express, Request, Response } from 'express';
import { verifySupabaseAccessToken } from '../authVerification';
import { enforceFeatureAccessForRequest } from '../compliance/ageAssurance';
import { botIdProtectionMiddleware } from '../botProtection';
import {
  OMNIA_AGENT_MODEL,
  OMNIA_DEFAULT_AUTONOMY_MODE,
  OMNIA_FORMAT_CONTENT_TYPES,
  OMNIA_FORMAT_EXTENSIONS,
  OMNIA_LIVE_TOOL_REGISTRY,
  cleanText,
  getNextUtcMidnightIso,
  getUtcDayBucket,
  isOmniaAutonomyMode,
  isOmniaOutputFormat,
  isValidSafeId,
  sanitizePlanAfterStepEdit,
  sanitizeSvgMarkup,
  summarizeBrandProfile,
  validateBrandProfileInput,
  validateDagTopologicalOrder,
  validateOmniaPlan,
  type BrandProfile,
  type OmniaExecution,
  type OmniaIntent,
  type OmniaOutputFormat,
  type OmniaPlan,
  type OmniaStepState,
  type OutputVersionMeta,
} from '../../shared/omniaAgentTypes';
import {
  OmniaModelError,
  getOmniaDailyQuotaLimit,
  getOmniaProjectQuotaLimit,
} from './omniaConfig';
import {
  OmniaQuotaStoreError,
  getOmniaQuotaStore,
} from './omniaQuotaStore';
import {
  OmniaStoreError,
  getOmniaPersistence,
} from './omniaPersistence';
import {
  classifyOmniaIntent,
  executeOmniaStep,
  generateOmniaPlan,
} from './omniaPlannerEngine';

const PNG_MAGIC_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const MAX_PNG_EXPORT_BYTES = 4 * 1024 * 1024; // 4 MB

interface AuthResolution {
  ok: boolean;
  uid?: string;
  email?: string;
  emailVerified?: boolean;
  status?: number;
  code?: string;
  message?: string;
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (typeof header !== 'string') return null;
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

async function resolveVerifiedUser(
  req: Request,
  options: { required: boolean; requireVerifiedEmail?: boolean }
): Promise<AuthResolution> {
  const token = extractBearerToken(req);
  if (!token) {
    if (!options.required) return { ok: true };
    return {
      ok: false,
      status: 401,
      code: 'AUTH_REQUIRED',
      message: 'Sign in is required to access Omnia workspace execution and saved data.',
    };
  }

  const verified = await verifySupabaseAccessToken(token, { checkLiveUserRecord: true });
  if (!verified.valid || !verified.uid) {
    if (!options.required) return { ok: true };
    return {
      ok: false,
      status: 401,
      code: 'INVALID_AUTH_TOKEN',
      message: verified.error || 'Authentication token is invalid or expired.',
    };
  }

  if (options.requireVerifiedEmail && !verified.emailVerified) {
    return {
      ok: false,
      status: 403,
      code: 'EMAIL_VERIFICATION_REQUIRED',
      message: 'Please verify your email address before saving or running Omnia plans.',
    };
  }

  return {
    ok: true,
    uid: verified.uid,
    email: verified.email,
    emailVerified: verified.emailVerified,
  };
}

function sendError(res: Response, err: unknown): void {
  if (
    err instanceof OmniaQuotaStoreError ||
    err instanceof OmniaStoreError ||
    err instanceof OmniaModelError
  ) {
    res.status(err.status).json({
      error: {
        code: err.code,
        message: err.message,
        retryable: err.retryable,
      },
    });
    return;
  }
  const msg = err instanceof Error ? err.message : 'Unexpected server error.';
  console.error('[OmniaAgentRoutes] Unhandled error:', msg.slice(0, 300));
  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred while processing the Omnia request.',
      retryable: false,
    },
  });
}

function getClientActorKey(req: Request, uid?: string): string {
  if (uid) return `u:${uid}`;
  const fwd = req.headers['x-forwarded-for'];
  const rawIp = typeof fwd === 'string' ? fwd.split(',')[0].trim() : req.socket?.remoteAddress || 'unknown';
  return `ip:${crypto.createHash('sha256').update(rawIp).digest('hex').slice(0, 16)}`;
}

function buildPreviewSnippet(content: string): string {
  return content.replace(/\s+/g, ' ').trim().slice(0, 1800);
}

function computeNextExecutionStatus(execution: OmniaExecution): OmniaExecution['status'] {
  if (execution.status === 'stopped') return 'stopped';
  if (execution.pendingMaterialChange) return 'awaiting_approval';
  const enabledSteps = execution.planSnapshot.steps.filter((s) => s.enabled);
  const statuses = enabledSteps.map((s) => execution.stepStates[s.stepId]?.status || 'pending');
  if (statuses.length > 0 && statuses.every((st) => st === 'completed' || st === 'skipped')) {
    return 'completed';
  }
  if (statuses.some((st) => st === 'failed')) {
    return 'failed';
  }
  if (execution.status === 'paused') return 'paused';
  return 'running';
}

export function registerOmniaAgentRoutes(app: Express): void {
  // ==========================================================================
  // 1. INTENT ROUTER (Guests & Authenticated Users)
  // ==========================================================================
  app.post('/api/omnia/intent', botIdProtectionMiddleware, async (req: Request, res: Response) => {
    try {
      const auth = await resolveVerifiedUser(req, { required: false });
      const quotaStore = getOmniaQuotaStore();
      const allowed = await quotaStore.checkRateLimit('intent', getClientActorKey(req, auth.uid), 30, 60_000);
      if (!allowed) {
        res.status(429).json({
          error: {
            code: 'RATE_LIMITED',
            message: 'Too many intent classification requests. Please pause briefly.',
            retryable: true,
          },
        });
        return;
      }

      const prompt = cleanText(req.body?.prompt, 4000);
      if (!prompt) {
        res.status(400).json({
          error: {
            code: 'INVALID_INPUT',
            message: 'Prompt text is required.',
            retryable: false,
          },
        });
        return;
      }

      const result = await classifyOmniaIntent({
        prompt,
        hasAttachments: Boolean(req.body?.hasAttachments),
        hasBrandProfile: Boolean(req.body?.activeBrandProfileId),
      });
      res.json(result);
    } catch (err) {
      sendError(res, err);
    }
  });

  // ==========================================================================
  // 2. PLAN GENERATOR (Guests can plan & edit; sign-in required to run/save)
  // ==========================================================================
  app.post('/api/omnia/plan', botIdProtectionMiddleware, async (req: Request, res: Response) => {
    try {
      const auth = await resolveVerifiedUser(req, { required: false });
      const quotaStore = getOmniaQuotaStore();
      const allowed = await quotaStore.checkRateLimit('plan', getClientActorKey(req, auth.uid), 15, 60_000);
      if (!allowed) {
        res.status(429).json({
          error: {
            code: 'RATE_LIMITED',
            message: 'Too many plan generation requests. Please wait a minute.',
            retryable: true,
          },
        });
        return;
      }

      const goal = cleanText(req.body?.goal, 1000);
      if (goal.length < 3) {
        res.status(400).json({
          error: {
            code: 'INVALID_INPUT',
            message: 'Please provide a goal of at least 3 characters.',
            retryable: false,
          },
        });
        return;
      }

      const rawIntent = req.body?.intent;
      const intent: Exclude<OmniaIntent, 'DIRECT'> =
        rawIntent === 'CAMPAIGN' || rawIntent === 'CLARIFICATION_REQUIRED'
          ? rawIntent
          : 'MULTI_STEP';

      const brandProfileId =
        typeof req.body?.brandProfileId === 'string' && isValidSafeId(req.body.brandProfileId)
          ? req.body.brandProfileId
          : null;

      let brandProfileContext = null;
      if (brandProfileId && auth.uid && auth.emailVerified) {
        const profile = await getOmniaPersistence().getBrandProfile(auth.uid, brandProfileId);
        brandProfileContext = summarizeBrandProfile(profile);
      }

      const autonomyMode = isOmniaAutonomyMode(req.body?.autonomyMode)
        ? req.body.autonomyMode
        : OMNIA_DEFAULT_AUTONOMY_MODE;

      // Audio synthesis tool requires authenticated adult account; default false for guests
      const allowAdultTools = Boolean(auth.uid && auth.emailVerified);

      const plan = await generateOmniaPlan({
        goal,
        intent,
        clarificationAnswers: cleanText(req.body?.clarificationAnswers, 1200),
        brandProfileContext,
        campaignPreset: Boolean(req.body?.campaignPreset),
        allowAdultTools,
        autonomyMode,
      });

      const quotaEstimate = {
        estimatedOutputs: plan.estimatedOutputs,
        estimatedUnits: plan.estimatedTotalUnits,
        dailyLimit: getOmniaDailyQuotaLimit(),
        projectLimit: getOmniaProjectQuotaLimit(),
        resetAtIso: getNextUtcMidnightIso(),
      };

      res.json({
        plan,
        quotaEstimate,
        requiresSignInToRun: !auth.uid || !auth.emailVerified,
        model: OMNIA_AGENT_MODEL,
      });
    } catch (err) {
      sendError(res, err);
    }
  });

  // ==========================================================================
  // 3. QUOTA SNAPSHOT (Verified Auth Required)
  // ==========================================================================
  app.get('/api/omnia/quota', async (req: Request, res: Response) => {
    try {
      const auth = await resolveVerifiedUser(req, { required: true, requireVerifiedEmail: true });
      if (!auth.ok || !auth.uid) {
        res.status(auth.status || 401).json({ error: { code: auth.code, message: auth.message, retryable: false } });
        return;
      }

      const executionId =
        typeof req.query?.executionId === 'string' && isValidSafeId(req.query.executionId)
          ? req.query.executionId
          : undefined;

      const snapshot = await getOmniaQuotaStore().getSnapshot(auth.uid, executionId);
      res.json(snapshot);
    } catch (err) {
      sendError(res, err);
    }
  });

  // ==========================================================================
  // 4. BRAND BRAIN CRUD (Strict Owner Isolation)
  // ==========================================================================
  app.get('/api/brand-profiles', async (req: Request, res: Response) => {
    try {
      const auth = await resolveVerifiedUser(req, { required: true, requireVerifiedEmail: true });
      if (!auth.ok || !auth.uid) {
        res.status(auth.status || 401).json({ error: { code: auth.code, message: auth.message, retryable: false } });
        return;
      }
      const profiles = await getOmniaPersistence().listBrandProfiles(auth.uid);
      res.json({ profiles });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/brand-profiles', botIdProtectionMiddleware, async (req: Request, res: Response) => {
    try {
      const auth = await resolveVerifiedUser(req, { required: true, requireVerifiedEmail: true });
      if (!auth.ok || !auth.uid) {
        res.status(auth.status || 401).json({ error: { code: auth.code, message: auth.message, retryable: false } });
        return;
      }
      const allowed = await getOmniaQuotaStore().checkRateLimit('brand', `u:${auth.uid}`, 20, 60_000);
      if (!allowed) {
        res.status(429).json({ error: { code: 'RATE_LIMITED', message: 'Too many brand profile updates.', retryable: true } });
        return;
      }
      const parsed = validateBrandProfileInput(req.body);
      if (!parsed.ok) {
        res.status(400).json({ error: { code: 'INVALID_INPUT', message: parsed.error, retryable: false } });
        return;
      }

      const nowIso = new Date().toISOString();
      const profile: BrandProfile = {
        id: `brand_${crypto.randomBytes(8).toString('hex')}`,
        ownerUid: auth.uid,
        name: parsed.data.name,
        colorPalette: parsed.data.colorPalette || [],
        typography: parsed.data.typography || {},
        ...(parsed.data.logoRules ? { logoRules: parsed.data.logoRules } : {}),
        ...(parsed.data.brandTone ? { brandTone: parsed.data.brandTone } : {}),
        ...(parsed.data.targetAudience ? { targetAudience: parsed.data.targetAudience } : {}),
        ...(parsed.data.designGuidelines ? { designGuidelines: parsed.data.designGuidelines } : {}),
        referenceExamples: (parsed.data.referenceExamples || []).map((r, i) => ({
          id: r.id || `ref_${i + 1}`,
          title: r.title,
          summary: r.summary,
          ...(r.url ? { url: r.url } : {}),
        })),
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const saved = await getOmniaPersistence().saveBrandProfile(auth.uid, profile);
      res.status(201).json({ profile: saved });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.put('/api/brand-profiles/:id', botIdProtectionMiddleware, async (req: Request, res: Response) => {
    try {
      const auth = await resolveVerifiedUser(req, { required: true, requireVerifiedEmail: true });
      if (!auth.ok || !auth.uid) {
        res.status(auth.status || 401).json({ error: { code: auth.code, message: auth.message, retryable: false } });
        return;
      }
      const profileId = req.params.id;
      if (!isValidSafeId(profileId)) {
        res.status(400).json({ error: { code: 'INVALID_ID', message: 'Invalid brand profile ID.', retryable: false } });
        return;
      }

      const existing = await getOmniaPersistence().getBrandProfile(auth.uid, profileId);
      if (!existing) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Brand profile not found.', retryable: false } });
        return;
      }

      const parsed = validateBrandProfileInput(req.body);
      if (!parsed.ok) {
        res.status(400).json({ error: { code: 'INVALID_INPUT', message: parsed.error, retryable: false } });
        return;
      }

      const updated: BrandProfile = {
        id: existing.id,
        ownerUid: auth.uid,
        name: parsed.data.name,
        colorPalette: parsed.data.colorPalette || [],
        typography: parsed.data.typography || {},
        ...(parsed.data.logoRules ? { logoRules: parsed.data.logoRules } : {}),
        ...(parsed.data.brandTone ? { brandTone: parsed.data.brandTone } : {}),
        ...(parsed.data.targetAudience ? { targetAudience: parsed.data.targetAudience } : {}),
        ...(parsed.data.designGuidelines ? { designGuidelines: parsed.data.designGuidelines } : {}),
        referenceExamples: (parsed.data.referenceExamples || []).map((r, i) => ({
          id: r.id || `ref_${i + 1}`,
          title: r.title,
          summary: r.summary,
          ...(r.url ? { url: r.url } : {}),
        })),
        createdAt: existing.createdAt,
        updatedAt: new Date().toISOString(),
      };

      const saved = await getOmniaPersistence().saveBrandProfile(auth.uid, updated);
      res.json({ profile: saved });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.delete('/api/brand-profiles/:id', async (req: Request, res: Response) => {
    try {
      const auth = await resolveVerifiedUser(req, { required: true, requireVerifiedEmail: true });
      if (!auth.ok || !auth.uid) {
        res.status(auth.status || 401).json({ error: { code: auth.code, message: auth.message, retryable: false } });
        return;
      }
      const profileId = req.params.id;
      if (!isValidSafeId(profileId)) {
        res.status(400).json({ error: { code: 'INVALID_ID', message: 'Invalid brand profile ID.', retryable: false } });
        return;
      }
      const deleted = await getOmniaPersistence().deleteBrandProfile(auth.uid, profileId);
      if (!deleted) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Brand profile not found.', retryable: false } });
        return;
      }
      res.json({ deleted: true, id: profileId });
    } catch (err) {
      sendError(res, err);
    }
  });

  // ==========================================================================
  // 5. SAVED PLANS (Save guest or edited plans after sign-in)
  // ==========================================================================
  app.post('/api/omnia/plans', botIdProtectionMiddleware, async (req: Request, res: Response) => {
    try {
      const auth = await resolveVerifiedUser(req, { required: true, requireVerifiedEmail: true });
      if (!auth.ok || !auth.uid) {
        res.status(auth.status || 401).json({ error: { code: auth.code, message: auth.message, retryable: false } });
        return;
      }

      const rawPlan = req.body?.plan ?? req.body;
      const validated = validateOmniaPlan(rawPlan, { allowAdultTools: true });
      if (!validated.ok) {
        res.status(400).json({ error: { code: 'INVALID_PLAN', message: validated.error, retryable: false } });
        return;
      }

      // Attach verified brand profile context server-side if selected
      let brandContext = null;
      if (validated.plan.brandProfileId) {
        const bp = await getOmniaPersistence().getBrandProfile(auth.uid, validated.plan.brandProfileId);
        brandContext = summarizeBrandProfile(bp);
      }

      const planToSave: OmniaPlan = {
        ...sanitizePlanAfterStepEdit(validated.plan, validated.plan.steps),
        ownerUid: auth.uid,
        brandProfileContext: brandContext,
        brandProfileId: brandContext ? brandContext.profileId : null,
        updatedAt: new Date().toISOString(),
      };

      const saved = await getOmniaPersistence().savePlan(auth.uid, planToSave);
      res.status(201).json({ plan: saved });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.get('/api/omnia/plans', async (req: Request, res: Response) => {
    try {
      const auth = await resolveVerifiedUser(req, { required: true, requireVerifiedEmail: true });
      if (!auth.ok || !auth.uid) {
        res.status(auth.status || 401).json({ error: { code: auth.code, message: auth.message, retryable: false } });
        return;
      }
      const limitNum = parseInt(String(req.query?.limit || '20'), 10);
      const plans = await getOmniaPersistence().listPlans(auth.uid, Number.isFinite(limitNum) ? limitNum : 20);
      res.json({ plans });
    } catch (err) {
      sendError(res, err);
    }
  });

  // ==========================================================================
  // 6. EXECUTIONS (Create, List, Recover after refresh)
  // ==========================================================================
  app.post('/api/omnia/executions', botIdProtectionMiddleware, async (req: Request, res: Response) => {
    try {
      const auth = await resolveVerifiedUser(req, { required: true, requireVerifiedEmail: true });
      if (!auth.ok || !auth.uid) {
        res.status(auth.status || 401).json({ error: { code: auth.code, message: auth.message, retryable: false } });
        return;
      }

      const quotaStore = getOmniaQuotaStore();
      const allowed = await quotaStore.checkRateLimit('exec_create', `u:${auth.uid}`, 15, 60_000);
      if (!allowed) {
        res.status(429).json({ error: { code: 'RATE_LIMITED', message: 'Too many execution starts. Please wait briefly.', retryable: true } });
        return;
      }

      const rawPlan = req.body?.plan;
      const validated = validateOmniaPlan(rawPlan, { allowAdultTools: true });
      if (!validated.ok) {
        res.status(400).json({ error: { code: 'INVALID_PLAN', message: validated.error, retryable: false } });
        return;
      }

      const enabledSteps = validated.plan.steps.filter((s) => s.enabled);
      if (enabledSteps.length === 0) {
        res.status(400).json({
          error: {
            code: 'NO_ENABLED_STEPS',
            message: 'Enable at least one step before running this plan.',
            retryable: false,
          },
        });
        return;
      }

      const dagCheck = validateDagTopologicalOrder(validated.plan.steps, { enabledOnly: true });
      if (!dagCheck.ok) {
        res.status(400).json({ error: { code: 'INVALID_DAG', message: dagCheck.error, retryable: false } });
        return;
      }

      const quota = await quotaStore.getSnapshot(auth.uid);
      const recalculated = sanitizePlanAfterStepEdit(validated.plan, validated.plan.steps);
      if (recalculated.estimatedTotalUnits > quota.dailyRemaining) {
        res.status(429).json({
          error: {
            code: 'QUOTA_EXCEEDED',
            message: `This plan needs ${recalculated.estimatedTotalUnits} units, but only ${quota.dailyRemaining} remain in today's daily quota.`,
            retryable: false,
          },
        });
        return;
      }
      if (recalculated.estimatedTotalUnits > quota.projectLimit) {
        res.status(429).json({
          error: {
            code: 'QUOTA_EXCEEDED',
            message: `This plan needs ${recalculated.estimatedTotalUnits} units, exceeding the per-project cap of ${quota.projectLimit}. Disable steps to fit within the limit.`,
            retryable: false,
          },
        });
        return;
      }

      const persistence = getOmniaPersistence();
      let brandContext = null;
      if (recalculated.brandProfileId) {
        const bp = await persistence.getBrandProfile(auth.uid, recalculated.brandProfileId);
        brandContext = summarizeBrandProfile(bp);
      }

      const nowIso = new Date().toISOString();
      const executionId = `exec_${crypto.randomBytes(8).toString('hex')}`;
      const autonomyMode = isOmniaAutonomyMode(req.body?.autonomyMode)
        ? req.body.autonomyMode
        : recalculated.autonomyMode || OMNIA_DEFAULT_AUTONOMY_MODE;

      const planSnapshot: OmniaPlan = {
        ...recalculated,
        ownerUid: auth.uid,
        brandProfileContext: brandContext,
        brandProfileId: brandContext ? brandContext.profileId : null,
        autonomyMode,
        updatedAt: nowIso,
      };

      const stepStates: Record<string, OmniaStepState> = {};
      for (const s of planSnapshot.steps) {
        stepStates[s.stepId] = {
          stepId: s.stepId,
          status: s.enabled ? 'pending' : 'skipped',
          attempts: 0,
          versionCount: 0,
        };
      }

      const execution: OmniaExecution = {
        executionId,
        planId: planSnapshot.planId,
        ownerUid: auth.uid,
        goal: planSnapshot.goal,
        intent: planSnapshot.intent,
        status: 'running',
        autonomyMode,
        brandProfileId: planSnapshot.brandProfileId,
        brandProfileContext: brandContext,
        planSnapshot,
        stepStates,
        steeringNotes: [],
        pendingMaterialChange: null,
        reservedUnits: 0,
        consumedUnits: 0,
        model: OMNIA_AGENT_MODEL,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      await persistence.savePlan(auth.uid, planSnapshot);
      const savedExec = await persistence.saveExecution(auth.uid, execution);
      const projectQuota = await quotaStore.getSnapshot(auth.uid, executionId);

      res.status(201).json({ execution: savedExec, quota: projectQuota });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.get('/api/omnia/executions', async (req: Request, res: Response) => {
    try {
      const auth = await resolveVerifiedUser(req, { required: true, requireVerifiedEmail: true });
      if (!auth.ok || !auth.uid) {
        res.status(auth.status || 401).json({ error: { code: auth.code, message: auth.message, retryable: false } });
        return;
      }
      const limitNum = parseInt(String(req.query?.limit || '20'), 10);
      const executions = await getOmniaPersistence().listExecutions(
        auth.uid,
        Number.isFinite(limitNum) ? limitNum : 20
      );
      res.json({ executions });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.get('/api/omnia/executions/:id', async (req: Request, res: Response) => {
    try {
      const auth = await resolveVerifiedUser(req, { required: true, requireVerifiedEmail: true });
      if (!auth.ok || !auth.uid) {
        res.status(auth.status || 401).json({ error: { code: auth.code, message: auth.message, retryable: false } });
        return;
      }
      const executionId = req.params.id;
      if (!isValidSafeId(executionId)) {
        res.status(400).json({ error: { code: 'INVALID_ID', message: 'Invalid execution ID.', retryable: false } });
        return;
      }

      const persistence = getOmniaPersistence();
      const execution = await persistence.getExecution(auth.uid, executionId);
      if (!execution) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Execution not found.', retryable: false } });
        return;
      }
      const versions = await persistence.listVersions(auth.uid, executionId);
      const quota = await getOmniaQuotaStore().getSnapshot(auth.uid, executionId);
      res.json({ execution, versions, quota });
    } catch (err) {
      sendError(res, err);
    }
  });

  // ==========================================================================
  // 7. SINGLE-STEP EXECUTION (Mutex + Idempotency + Atomic Quota Reserve/Settle/Release)
  // ==========================================================================
  app.post('/api/omnia/executions/:id/step', botIdProtectionMiddleware, async (req: Request, res: Response) => {
    const executionId = req.params.id;
    let lockToken: string | null = null;
    let activeReservation: {
      reservationId: string;
      dailyBucket: string;
      units: number;
      ownerUid: string;
      stepId: string;
    } | null = null;

    const quotaStore = getOmniaQuotaStore();
    const persistence = getOmniaPersistence();

    try {
      const auth = await resolveVerifiedUser(req, { required: true, requireVerifiedEmail: true });
      if (!auth.ok || !auth.uid) {
        res.status(auth.status || 401).json({ error: { code: auth.code, message: auth.message, retryable: false } });
        return;
      }
      if (!isValidSafeId(executionId)) {
        res.status(400).json({ error: { code: 'INVALID_ID', message: 'Invalid execution ID.', retryable: false } });
        return;
      }

      const stepId = req.body?.stepId;
      const idempotencyKey = req.body?.idempotencyKey;
      if (!isValidSafeId(stepId)) {
        res.status(400).json({ error: { code: 'INVALID_STEP_ID', message: 'Valid stepId is required.', retryable: false } });
        return;
      }
      if (!isValidSafeId(idempotencyKey) || idempotencyKey.length < 8) {
        res.status(400).json({
          error: {
            code: 'INVALID_IDEMPOTENCY_KEY',
            message: 'A valid idempotencyKey (8–128 chars) is required for step execution.',
            retryable: false,
          },
        });
        return;
      }

      const allowed = await quotaStore.checkRateLimit('exec_step', `u:${auth.uid}`, 20, 60_000);
      if (!allowed) {
        res.status(429).json({ error: { code: 'RATE_LIMITED', message: 'Too many step executions. Please pause briefly.', retryable: true } });
        return;
      }

      // Check idempotency replay FIRST (zero double charge, zero duplicate generation)
      const replay = await quotaStore.getIdempotency(auth.uid, idempotencyKey);
      if (replay && replay.status === 'completed') {
        const existingExec = await persistence.getExecution(auth.uid, executionId);
        const existingVer = existingExec
          ? await persistence.getVersion(auth.uid, executionId, replay.versionId)
          : null;
        if (existingExec && existingVer) {
          const quota = await quotaStore.getSnapshot(auth.uid, executionId);
          res.json({ execution: existingExec, version: existingVer, quota, idempotentReplay: true });
          return;
        }
      }

      // Distributed mutex lock prevents concurrent double-execution of the same run
      const lock = await quotaStore.acquireLock(executionId);
      if (!lock) {
        res.status(409).json({
          error: {
            code: 'EXECUTION_STEP_IN_PROGRESS',
            message: 'Another step in this execution is currently running. Please wait.',
            retryable: true,
          },
        });
        return;
      }
      lockToken = lock.token;

      const execution = await persistence.getExecution(auth.uid, executionId);
      if (!execution) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Execution not found.', retryable: false } });
        return;
      }
      if (execution.status === 'stopped') {
        res.status(409).json({ error: { code: 'EXECUTION_STOPPED', message: 'This execution was stopped.', retryable: false } });
        return;
      }
      if (execution.pendingMaterialChange) {
        res.status(409).json({
          error: {
            code: 'APPROVAL_REQUIRED',
            message: 'Review and approve or reject the pending material change before continuing.',
            retryable: false,
          },
        });
        return;
      }

      const step = execution.planSnapshot.steps.find((s) => s.stepId === stepId);
      if (!step || !step.enabled) {
        res.status(400).json({ error: { code: 'STEP_NOT_EXECUTABLE', message: 'Requested step does not exist or is disabled.', retryable: false } });
        return;
      }

      const currentStepState = execution.stepStates[stepId];
      if (currentStepState?.status === 'completed' && req.body?.allowRetry !== true) {
        const existingVersions = await persistence.listVersions(auth.uid, executionId);
        const latestVer = existingVersions.find((v) => v.versionId === currentStepState.activeVersionId) || null;
        const quota = await quotaStore.getSnapshot(auth.uid, executionId);
        res.json({ execution, version: latestVer, quota, idempotentReplay: true });
        return;
      }

      // Enforce DAG dependency ordering strictly on server
      const stepMap = new Map(execution.planSnapshot.steps.map((s) => [s.stepId, s]));
      for (const depId of step.dependencies) {
        const depStep = stepMap.get(depId);
        if (!depStep || !depStep.enabled) continue;
        const depState = execution.stepStates[depId];
        if (!depState || (depState.status !== 'completed' && depState.status !== 'skipped')) {
          res.status(409).json({
            error: {
              code: 'DEPENDENCY_NOT_READY',
              message: `Dependency "${depStep.title}" must complete before running "${step.title}".`,
              retryable: false,
            },
          });
          return;
        }
      }

      // Enforce age-assurance gate for adult-only tools
      const toolDef = OMNIA_LIVE_TOOL_REGISTRY[step.toolId];
      if (!toolDef) {
        res.status(400).json({
          error: {
            code: 'UNAVAILABLE_TOOL',
            message: 'Requested step tool is not live or available.',
            retryable: false,
          },
        });
        return;
      }
      if (toolDef.adultOnly) {
        const ageGate = await enforceFeatureAccessForRequest(req, 'unrestricted_creative_studio');
        if (!ageGate.allowed) {
          res.status(ageGate.status || 403).json({
            error: {
              code: ageGate.code || 'AGE_ASSURANCE_ACCESS_DENIED',
              message: ageGate.message || 'This tool requires verified adult access.',
              retryable: false,
            },
          });
          return;
        }
      }

      // Recompute authoritative unit cost server-side (never trust client or stale snapshot units)
      const unitCost = toolDef.unitCost;
      const reservation = await quotaStore.reserve({
        ownerUid: auth.uid,
        executionId,
        stepId,
        units: unitCost,
      });

      if (!reservation.ok) {
        await persistence.appendQuotaAuditLog(auth.uid, {
          eventId: `qaud_${crypto.randomBytes(8).toString('hex')}`,
          ownerUid: auth.uid,
          executionId,
          stepId,
          eventType: 'REJECTED_LIMIT',
          units: unitCost,
          dailyBucket: reservation.dailyBucket,
          dailyUsedAfter: reservation.dailyUsed,
          dailyReservedAfter: reservation.dailyReserved,
          projectUsedAfter: reservation.projectUsed,
          toolId: step.toolId,
          model: OMNIA_AGENT_MODEL,
          timestamp: new Date().toISOString(),
        });
        res.status(429).json({
          error: {
            code: 'QUOTA_EXCEEDED',
            message:
              reservation.reason === 'PROJECT_QUOTA_EXCEEDED'
                ? 'Per-project quota limit reached for this execution.'
                : 'Daily Omnia quota limit reached. Resets at 00:00 UTC.',
            retryable: false,
          },
        });
        return;
      }

      activeReservation = {
        reservationId: reservation.reservationId,
        dailyBucket: reservation.dailyBucket,
        units: unitCost,
        ownerUid: auth.uid,
        stepId,
      };

      // Durable audit event for RESERVE
      await persistence.appendQuotaAuditLog(auth.uid, {
        eventId: `qaud_${crypto.randomBytes(8).toString('hex')}`,
        ownerUid: auth.uid,
        executionId,
        stepId,
        reservationId: reservation.reservationId,
        eventType: 'RESERVE',
        units: unitCost,
        dailyBucket: reservation.dailyBucket,
        dailyUsedAfter: reservation.dailyUsed,
        dailyReservedAfter: reservation.dailyReserved,
        projectUsedAfter: reservation.projectUsed,
        toolId: step.toolId,
        model: OMNIA_AGENT_MODEL,
        timestamp: new Date().toISOString(),
      });

      // Persist running step state
      const nowIso = new Date().toISOString();
      execution.status = 'running';
      execution.reservedUnits = reservation.projectReserved;
      execution.stepStates[stepId] = {
        stepId,
        status: 'running',
        attempts: (currentStepState?.attempts || 0) + 1,
        idempotencyKey,
        activeVersionId: currentStepState?.activeVersionId,
        versionCount: currentStepState?.versionCount || 0,
        startedAt: nowIso,
      };
      execution.updatedAt = nowIso;
      await persistence.saveExecution(auth.uid, execution);

      // Load ONLY required dependency outputs from Firebase Storage
      const allVersions = await persistence.listVersions(auth.uid, executionId);
      const dependencyOutputs: Array<{
        stepId: string;
        title: string;
        format: OmniaOutputFormat;
        content: string;
      }> = [];

      for (const depId of step.dependencies) {
        const depStep = stepMap.get(depId);
        const depState = execution.stepStates[depId];
        if (!depStep || !depStep.enabled || !depState?.activeVersionId) continue;
        const depMeta = allVersions.find((v) => v.versionId === depState.activeVersionId);
        if (!depMeta) continue;
        const artifact = await persistence.readArtifactObject(auth.uid, depMeta.storagePath);
        dependencyOutputs.push({
          stepId: depId,
          title: depStep.title,
          format: depMeta.format,
          content: artifact.content.toString('utf8'),
        });
      }

      // Execute single step via gemini-helium
      const generated = await executeOmniaStep({
        goal: execution.goal,
        step,
        dependencyOutputs,
        brandProfileContext: execution.brandProfileContext,
        steeringNotes: execution.steeringNotes,
      });

      const stepExistingCount = allVersions.filter((v) => v.stepId === stepId).length;
      const versionNumber = stepExistingCount + 1;
      const versionId = `ver_${crypto.randomBytes(8).toString('hex')}`;
      const contentBuffer = Buffer.from(generated.content, 'utf8');

      // Immutable write to Firebase Storage (ifGenerationMatch: 0)
      const stored = await persistence.writeArtifactObject({
        ownerUid: auth.uid,
        executionId,
        stepId,
        versionId,
        versionNumber,
        format: generated.format,
        content: contentBuffer,
      });

      const completedIso = new Date().toISOString();
      const versionMeta: OutputVersionMeta = {
        versionId,
        executionId,
        stepId,
        ownerUid: auth.uid,
        versionNumber,
        parentVersionId: currentStepState?.activeVersionId || null,
        format: generated.format,
        label: versionNumber === 1 ? 'Original' : `Retry v${versionNumber}`,
        isOriginal: versionNumber === 1,
        storagePath: stored.storagePath,
        contentType: stored.contentType,
        byteSize: stored.byteSize,
        sha256: stored.sha256,
        previewSnippet: buildPreviewSnippet(generated.content),
        sources: generated.sources,
        brandProfileId: execution.brandProfileId || null,
        model: OMNIA_AGENT_MODEL,
        createdAt: completedIso,
      };

      await persistence.createVersionMeta(auth.uid, versionMeta);

      // Atomic SETTLE in Redis + append SETTLE audit event in Firestore
      const settled = await quotaStore.settle({
        ownerUid: auth.uid,
        executionId,
        reservationId: activeReservation.reservationId,
        dailyBucket: activeReservation.dailyBucket,
        units: activeReservation.units,
      });
      activeReservation = null;

      await persistence.appendQuotaAuditLog(auth.uid, {
        eventId: `qaud_${crypto.randomBytes(8).toString('hex')}`,
        ownerUid: auth.uid,
        executionId,
        stepId,
        reservationId: reservation.reservationId,
        eventType: 'SETTLE',
        units: unitCost,
        dailyBucket: reservation.dailyBucket,
        dailyUsedAfter: settled.dailyUsed,
        dailyReservedAfter: settled.dailyReserved,
        projectUsedAfter: settled.projectUsed,
        toolId: step.toolId,
        model: OMNIA_AGENT_MODEL,
        timestamp: completedIso,
      });

      await quotaStore.setIdempotency(auth.uid, idempotencyKey, {
        status: 'completed',
        versionId,
        httpStatus: 200,
        completedAt: completedIso,
      });

      execution.stepStates[stepId] = {
        stepId,
        status: 'completed',
        attempts: execution.stepStates[stepId].attempts,
        idempotencyKey,
        activeVersionId: versionId,
        versionCount: versionNumber,
        startedAt: nowIso,
        completedAt: completedIso,
      };
      execution.consumedUnits = settled.projectUsed;
      execution.reservedUnits = settled.projectReserved;
      execution.status = computeNextExecutionStatus(execution);
      execution.updatedAt = completedIso;

      const updatedExec = await persistence.saveExecution(auth.uid, execution);
      const quota = await quotaStore.getSnapshot(auth.uid, executionId);

      res.json({ execution: updatedExec, version: versionMeta, quota, idempotentReplay: false });
    } catch (err) {
      // Safe atomic release on any failure before settlement
      if (activeReservation) {
        try {
          const released = await quotaStore.release({
            ownerUid: activeReservation.ownerUid,
            executionId,
            reservationId: activeReservation.reservationId,
            dailyBucket: activeReservation.dailyBucket,
            units: activeReservation.units,
          });
          await persistence.appendQuotaAuditLog(activeReservation.ownerUid, {
            eventId: `qaud_${crypto.randomBytes(8).toString('hex')}`,
            ownerUid: activeReservation.ownerUid,
            executionId,
            stepId: activeReservation.stepId,
            reservationId: activeReservation.reservationId,
            eventType: 'RELEASE',
            units: activeReservation.units,
            dailyBucket: activeReservation.dailyBucket,
            dailyUsedAfter: released.dailyUsed,
            dailyReservedAfter: released.dailyReserved,
            projectUsedAfter: released.projectUsed,
            model: OMNIA_AGENT_MODEL,
            timestamp: new Date().toISOString(),
          });
          const execToUpdate = await persistence.getExecution(activeReservation.ownerUid, executionId);
          if (execToUpdate) {
            const st = execToUpdate.stepStates[activeReservation.stepId];
            if (st) {
              execToUpdate.stepStates[activeReservation.stepId] = {
                ...st,
                status: 'failed',
                error: err instanceof Error ? err.message.slice(0, 260) : 'Step execution failed.',
              };
            }
            execToUpdate.reservedUnits = released.projectReserved;
            execToUpdate.status = 'failed';
            execToUpdate.updatedAt = new Date().toISOString();
            await persistence.saveExecution(activeReservation.ownerUid, execToUpdate);
          }
        } catch (releaseErr) {
          console.error('[OmniaAgentRoutes] Failed to release reservation after step error:', releaseErr);
        }
      }
      sendError(res, err);
    } finally {
      if (lockToken) {
        await quotaStore.releaseLock(executionId, lockToken);
      }
    }
  });

  // ==========================================================================
  // 8. EXECUTION CONTROLS (pause, resume, stop, retry, steer, approve/reject change)
  // ==========================================================================
  app.post('/api/omnia/executions/:id/control', botIdProtectionMiddleware, async (req: Request, res: Response) => {
    try {
      const auth = await resolveVerifiedUser(req, { required: true, requireVerifiedEmail: true });
      if (!auth.ok || !auth.uid) {
        res.status(auth.status || 401).json({ error: { code: auth.code, message: auth.message, retryable: false } });
        return;
      }
      const executionId = req.params.id;
      if (!isValidSafeId(executionId)) {
        res.status(400).json({ error: { code: 'INVALID_ID', message: 'Invalid execution ID.', retryable: false } });
        return;
      }

      const persistence = getOmniaPersistence();
      const execution = await persistence.getExecution(auth.uid, executionId);
      if (!execution) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Execution not found.', retryable: false } });
        return;
      }

      const action = String(req.body?.action || '');
      const nowIso = new Date().toISOString();

      if (action === 'pause') {
        execution.status = 'paused';
      } else if (action === 'resume') {
        if (execution.status === 'stopped') {
          res.status(409).json({ error: { code: 'EXECUTION_STOPPED', message: 'Stopped executions cannot resume.', retryable: false } });
          return;
        }
        if (isOmniaAutonomyMode(req.body?.autonomyMode)) {
          execution.autonomyMode = req.body.autonomyMode;
        }
        execution.status = execution.pendingMaterialChange ? 'awaiting_approval' : 'running';
      } else if (action === 'stop') {
        execution.status = 'stopped';
        execution.pendingMaterialChange = null;
        for (const s of execution.planSnapshot.steps) {
          if (execution.stepStates[s.stepId]?.status === 'pending') {
            execution.stepStates[s.stepId].status = 'skipped';
          }
        }
      } else if (action === 'retry') {
        const stepId = req.body?.stepId;
        if (!isValidSafeId(stepId) || !execution.stepStates[stepId]) {
          res.status(400).json({ error: { code: 'INVALID_STEP_ID', message: 'Valid stepId is required to retry.', retryable: false } });
          return;
        }
        execution.stepStates[stepId] = {
          ...execution.stepStates[stepId],
          status: 'pending',
          error: undefined,
        };
        execution.status = 'running';
      } else if (action === 'steer') {
        const note = cleanText(req.body?.note, 800);
        if (!note) {
          res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Steering note is required.', retryable: false } });
          return;
        }
        const isMaterial = Boolean(req.body?.materialChange) ||
          /\b(change\s+brand|new\s+audience|switch\s+format|pivot|completely\s+different|replace\s+all|redesign\s+everything)\b/i.test(note);
        const steeringId = `steer_${crypto.randomBytes(6).toString('hex')}`;
        if (isMaterial) {
          const pendingStepIds = execution.planSnapshot.steps
            .filter((s) => s.enabled && execution.stepStates[s.stepId]?.status === 'pending')
            .map((s) => s.stepId);
          execution.pendingMaterialChange = {
            id: steeringId,
            summary: `Steering change affects ${pendingStepIds.length} upcoming step(s).`,
            reason: note,
            affectedStepIds: pendingStepIds,
            steeringNote: note,
            createdAt: nowIso,
          };
          execution.status = 'awaiting_approval';
        } else {
          execution.steeringNotes = [
            ...execution.steeringNotes.slice(-19),
            { id: steeringId, note, materialChange: false, approved: true, createdAt: nowIso },
          ];
        }
      } else if (action === 'approve_change') {
        if (execution.pendingMaterialChange?.steeringNote) {
          execution.steeringNotes = [
            ...execution.steeringNotes.slice(-19),
            {
              id: execution.pendingMaterialChange.id,
              note: execution.pendingMaterialChange.steeringNote,
              materialChange: true,
              approved: true,
              createdAt: nowIso,
            },
          ];
        }
        execution.pendingMaterialChange = null;
        execution.status = 'running';
      } else if (action === 'reject_change') {
        execution.pendingMaterialChange = null;
        execution.status = computeNextExecutionStatus(execution);
      } else {
        res.status(400).json({ error: { code: 'INVALID_ACTION', message: `Unsupported control action: ${action}`, retryable: false } });
        return;
      }

      if (isOmniaAutonomyMode(req.body?.autonomyMode)) {
        execution.autonomyMode = req.body.autonomyMode;
      }

      execution.updatedAt = nowIso;
      const saved = await persistence.saveExecution(auth.uid, execution);
      const quota = await getOmniaQuotaStore().getSnapshot(auth.uid, executionId);
      res.json({ execution: saved, quota });
    } catch (err) {
      sendError(res, err);
    }
  });

  // ==========================================================================
  // 9. CREATE NEW IMMUTABLE OUTPUT REVISION (Manual Edit or Regenerate)
  // ==========================================================================
  app.post('/api/omnia/executions/:id/outputs/:stepId/revise', botIdProtectionMiddleware, async (req: Request, res: Response) => {
    const executionId = req.params.id;
    const stepId = req.params.stepId;
    let activeReservation: {
      reservationId: string;
      dailyBucket: string;
      units: number;
      ownerUid: string;
    } | null = null;
    const quotaStore = getOmniaQuotaStore();
    const persistence = getOmniaPersistence();

    try {
      const auth = await resolveVerifiedUser(req, { required: true, requireVerifiedEmail: true });
      if (!auth.ok || !auth.uid) {
        res.status(auth.status || 401).json({ error: { code: auth.code, message: auth.message, retryable: false } });
        return;
      }
      if (!isValidSafeId(executionId) || !isValidSafeId(stepId)) {
        res.status(400).json({ error: { code: 'INVALID_ID', message: 'Invalid execution or step ID.', retryable: false } });
        return;
      }

      const execution = await persistence.getExecution(auth.uid, executionId);
      if (!execution) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Execution not found.', retryable: false } });
        return;
      }
      const step = execution.planSnapshot.steps.find((s) => s.stepId === stepId);
      if (!step) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Step not found in execution.', retryable: false } });
        return;
      }

      const allVersions = await persistence.listVersions(auth.uid, executionId);
      const stepVersions = allVersions.filter((v) => v.stepId === stepId);
      const parentVer = stepVersions[stepVersions.length - 1] || null;
      const versionNumber = stepVersions.length + 1;

      const mode = req.body?.mode === 'regenerate' ? 'regenerate' : 'manual_edit';
      const label = cleanText(req.body?.label, 80) || (mode === 'regenerate' ? `Revision ${versionNumber} (AI)` : `Revision ${versionNumber} (Edited)`);
      const targetFormat: OmniaOutputFormat = isOmniaOutputFormat(req.body?.format)
        ? req.body.format
        : step.outputFormat;

      let nextContent = '';
      let sources = parentVer?.sources || [];

      if (mode === 'manual_edit') {
        if (typeof req.body?.content !== 'string' || req.body.content.trim().length === 0) {
          res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Revision content is required.', retryable: false } });
          return;
        }
        nextContent = req.body.content.slice(0, 200_000);
        if (targetFormat === 'svg') {
          nextContent = sanitizeSvgMarkup(nextContent);
        }
      } else {
        const instructions = cleanText(req.body?.instructions, 1200);
        if (!instructions) {
          res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Revision instructions are required to regenerate.', retryable: false } });
          return;
        }

        const unitCost = 1;
        const reservation = await quotaStore.reserve({
          ownerUid: auth.uid,
          executionId,
          stepId,
          units: unitCost,
        });
        if (!reservation.ok) {
          res.status(429).json({
            error: {
              code: 'QUOTA_EXCEEDED',
              message: 'Not enough remaining quota to regenerate this revision.',
              retryable: false,
            },
          });
          return;
        }
        activeReservation = {
          reservationId: reservation.reservationId,
          dailyBucket: reservation.dailyBucket,
          units: unitCost,
          ownerUid: auth.uid,
        };

        const priorContent = parentVer
          ? (await persistence.readArtifactObject(auth.uid, parentVer.storagePath)).content.toString('utf8')
          : '';

        const regenerated = await executeOmniaStep({
          goal: execution.goal,
          step: { ...step, outputFormat: targetFormat },
          dependencyOutputs: [],
          brandProfileContext: execution.brandProfileContext,
          steeringNotes: execution.steeringNotes,
          revisionInstructions: instructions,
          priorContent,
        });
        nextContent = regenerated.content;
        sources = regenerated.sources.length > 0 ? regenerated.sources : sources;
      }

      const versionId = `ver_${crypto.randomBytes(8).toString('hex')}`;
      const stored = await persistence.writeArtifactObject({
        ownerUid: auth.uid,
        executionId,
        stepId,
        versionId,
        versionNumber,
        format: targetFormat,
        content: Buffer.from(nextContent, 'utf8'),
      });

      const nowIso = new Date().toISOString();
      const versionMeta: OutputVersionMeta = {
        versionId,
        executionId,
        stepId,
        ownerUid: auth.uid,
        versionNumber,
        parentVersionId: parentVer?.versionId || null,
        format: targetFormat,
        label,
        isOriginal: false,
        storagePath: stored.storagePath,
        contentType: stored.contentType,
        byteSize: stored.byteSize,
        sha256: stored.sha256,
        previewSnippet: buildPreviewSnippet(nextContent),
        sources,
        brandProfileId: execution.brandProfileId || null,
        model: OMNIA_AGENT_MODEL,
        createdAt: nowIso,
      };

      await persistence.createVersionMeta(auth.uid, versionMeta);

      if (activeReservation) {
        const settled = await quotaStore.settle({
          ownerUid: auth.uid,
          executionId,
          reservationId: activeReservation.reservationId,
          dailyBucket: activeReservation.dailyBucket,
          units: activeReservation.units,
        });
        await persistence.appendQuotaAuditLog(auth.uid, {
          eventId: `qaud_${crypto.randomBytes(8).toString('hex')}`,
          ownerUid: auth.uid,
          executionId,
          stepId,
          reservationId: activeReservation.reservationId,
          eventType: 'SETTLE',
          units: activeReservation.units,
          dailyBucket: activeReservation.dailyBucket,
          dailyUsedAfter: settled.dailyUsed,
          dailyReservedAfter: settled.dailyReserved,
          projectUsedAfter: settled.projectUsed,
          toolId: step.toolId,
          model: OMNIA_AGENT_MODEL,
          timestamp: nowIso,
        });
        execution.consumedUnits = settled.projectUsed;
        activeReservation = null;
      }

      if (execution.stepStates[stepId]) {
        execution.stepStates[stepId] = {
          ...execution.stepStates[stepId],
          activeVersionId: versionId,
          versionCount: versionNumber,
        };
      }
      execution.updatedAt = nowIso;
      await persistence.saveExecution(auth.uid, execution);

      const quota = await quotaStore.getSnapshot(auth.uid, executionId);
      res.status(201).json({ version: versionMeta, quota });
    } catch (err) {
      if (activeReservation) {
        try {
          await quotaStore.release({
            ownerUid: activeReservation.ownerUid,
            executionId,
            reservationId: activeReservation.reservationId,
            dailyBucket: activeReservation.dailyBucket,
            units: activeReservation.units,
          });
        } catch {
          // Reservation expires safely
        }
      }
      sendError(res, err);
    }
  });

  // ==========================================================================
  // 10. AUTHENTICATED ARTIFACT CONTENT STREAM & FLATTENED PNG EXPORT REVISION
  // ==========================================================================
  app.get('/api/omnia/executions/:id/versions/:versionId/content', async (req: Request, res: Response) => {
    try {
      const auth = await resolveVerifiedUser(req, { required: true, requireVerifiedEmail: true });
      if (!auth.ok || !auth.uid) {
        res.status(auth.status || 401).json({ error: { code: auth.code, message: auth.message, retryable: false } });
        return;
      }
      const { id: executionId, versionId } = req.params;
      if (!isValidSafeId(executionId) || !isValidSafeId(versionId)) {
        res.status(400).json({ error: { code: 'INVALID_ID', message: 'Invalid identifier.', retryable: false } });
        return;
      }

      const persistence = getOmniaPersistence();
      const meta = await persistence.getVersion(auth.uid, executionId, versionId);
      if (!meta) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Output version not found.', retryable: false } });
        return;
      }

      const file = await persistence.readArtifactObject(auth.uid, meta.storagePath);
      const ext = OMNIA_FORMAT_EXTENSIONS[meta.format] || 'txt';
      const contentType = OMNIA_FORMAT_CONTENT_TYPES[meta.format] || file.contentType;
      res.setHeader('Content-Type', contentType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'private, no-store');
      if (meta.format === 'html_css' || meta.format === 'svg') {
        res.setHeader(
          'Content-Security-Policy',
          "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox"
        );
      }
      if (req.query?.download === '1') {
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="vizra-${meta.stepId}-v${meta.versionNumber}.${ext}"`
        );
      }
      res.send(file.content);
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post(
    '/api/omnia/executions/:id/versions/:versionId/export-png',
    botIdProtectionMiddleware,
    async (req: Request, res: Response) => {
      try {
        const auth = await resolveVerifiedUser(req, { required: true, requireVerifiedEmail: true });
        if (!auth.ok || !auth.uid) {
          res.status(auth.status || 401).json({ error: { code: auth.code, message: auth.message, retryable: false } });
          return;
        }
        const { id: executionId, versionId: parentVersionId } = req.params;
        if (!isValidSafeId(executionId) || !isValidSafeId(parentVersionId)) {
          res.status(400).json({ error: { code: 'INVALID_ID', message: 'Invalid identifier.', retryable: false } });
          return;
        }

        const rawBase64 = typeof req.body?.pngBase64 === 'string' ? req.body.pngBase64.trim() : '';
        const cleanedB64 = rawBase64.replace(/^data:image\/png;base64,/i, '');
        if (!cleanedB64) {
          res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'PNG base64 data is required.', retryable: false } });
          return;
        }

        const pngBuffer = Buffer.from(cleanedB64, 'base64');
        if (pngBuffer.byteLength < 16 || pngBuffer.byteLength > MAX_PNG_EXPORT_BYTES) {
          res.status(400).json({
            error: { code: 'INVALID_PNG_SIZE', message: 'PNG export must be between 16 bytes and 4 MB.', retryable: false },
          });
        return;
        }
        if (!pngBuffer.subarray(0, 8).equals(PNG_MAGIC_BYTES)) {
          res.status(400).json({
            error: { code: 'INVALID_PNG_BYTES', message: 'Uploaded bytes failed PNG signature verification.', retryable: false },
          });
          return;
        }

        const persistence = getOmniaPersistence();
        const parentMeta = await persistence.getVersion(auth.uid, executionId, parentVersionId);
        if (!parentMeta) {
          res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Source output version not found.', retryable: false } });
          return;
        }

        const allVersions = await persistence.listVersions(auth.uid, executionId);
        const stepVersions = allVersions.filter((v) => v.stepId === parentMeta.stepId);
        const versionNumber = stepVersions.length + 1;
        const versionId = `ver_${crypto.randomBytes(8).toString('hex')}`;

        const stored = await persistence.writeArtifactObject({
          ownerUid: auth.uid,
          executionId,
          stepId: parentMeta.stepId,
          versionId,
          versionNumber,
          format: 'png_export',
          content: pngBuffer,
        });

        const versionMeta: OutputVersionMeta = {
          versionId,
          executionId,
          stepId: parentMeta.stepId,
          ownerUid: auth.uid,
          versionNumber,
          parentVersionId,
          format: 'png_export',
          label: cleanText(req.body?.label, 80) || `Flattened PNG Export (from v${parentMeta.versionNumber})`,
          isOriginal: false,
          isFlattenedExport: true,
          storagePath: stored.storagePath,
          contentType: 'image/png',
          byteSize: stored.byteSize,
          sha256: stored.sha256,
          previewSnippet: 'Flattened raster PNG export (not a layered editable document).',
          sources: parentMeta.sources || [],
          brandProfileId: parentMeta.brandProfileId || null,
          model: OMNIA_AGENT_MODEL,
          createdAt: new Date().toISOString(),
        };

        await persistence.createVersionMeta(auth.uid, versionMeta);
        res.status(201).json({ version: versionMeta });
      } catch (err) {
        sendError(res, err);
      }
    }
  );
}
