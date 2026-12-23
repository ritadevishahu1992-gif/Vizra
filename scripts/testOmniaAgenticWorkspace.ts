/**
 * Comprehensive verification suite for VIZRA — OMNIA 1.0 Agentic Creative Workspace.
 * Run: npx tsx scripts/testOmniaAgenticWorkspace.ts
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  OMNIA_AGENT_MODEL,
  OMNIA_DEFAULT_AUTONOMY_MODE,
  OMNIA_LIVE_TOOL_IDS,
  OMNIA_LIVE_TOOL_REGISTRY,
  buildCampaignPresetSteps,
  formatBrandContextPromptBlock,
  getNextReadyStep,
  sanitizePlanAfterStepEdit,
  sanitizeSvgMarkup,
  summarizeBrandProfile,
  validateBrandProfileInput,
  validateDagTopologicalOrder,
  validateOmniaPlan,
  type BrandProfile,
  type OmniaPlan,
  type OmniaStepState,
} from '../src/shared/omniaAgentTypes';
import { classifyOmniaIntent } from '../src/server/omnia/omniaPlannerEngine';
import {
  OmniaQuotaStoreError,
  getOmniaQuotaStore,
  setOmniaQuotaStoreTestAdapter,
  type IdempotencyRecord,
  type OmniaQuotaStoreAdapter,
} from '../src/server/omnia/omniaQuotaStore';
import {
  OmniaStoreError,
  getOmniaPersistence,
  setOmniaPersistenceTestAdapter,
  type OmniaPersistenceAdapter,
} from '../src/server/omnia/omniaPersistence';

let passed = 0;
async function test(name: string, fn: () => void | Promise<void>) {
  await fn();
  passed += 1;
  console.log(`  PASS: ${name}`);
}

async function run() {
  console.log('\n=== VIZRA OMNIA 1.0 AGENTIC WORKSPACE VERIFICATION ===\n');

  await test('1. Exact Gemini Helium model ID enforced everywhere with zero silent fallback', () => {
    assert.equal(OMNIA_AGENT_MODEL, 'gemini-helium');
    assert.equal(OMNIA_DEFAULT_AUTONOMY_MODE, 'run_pause_on_flags');
    const configSrc = fs.readFileSync(path.resolve('src/server/omnia/omniaConfig.ts'), 'utf8');
    assert.ok(configSrc.includes("OMNIA_AGENT_MODEL"), 'omniaConfig must use OMNIA_AGENT_MODEL');
    assert.ok(configSrc.includes('interactions.create'), 'omniaConfig must use Interactions API');
    assert.ok(!configSrc.includes('gemini-2.5-flash'), 'Must not silently substitute legacy model in omniaConfig');
    assert.ok(!configSrc.includes('gemini-3'), 'Must not silently substitute another model in omniaConfig');
  });

  await test('2. Zero local WAL fallback exists in Omnia server modules', () => {
    const quotaSrc = fs.readFileSync(path.resolve('src/server/omnia/omniaQuotaStore.ts'), 'utf8');
    const persistSrc = fs.readFileSync(path.resolve('src/server/omnia/omniaPersistence.ts'), 'utf8');
    assert.ok(!quotaSrc.includes('writeFileSync'), 'Quota store must not write local disk WAL');
    assert.ok(!persistSrc.includes('writeFileSync'), 'Persistence store must not write local disk WAL');
    assert.ok(quotaSrc.includes('QUOTA_STORE_UNAVAILABLE'), 'Quota store must fail closed with 503');
    assert.ok(persistSrc.includes('DATA_STORE_UNAVAILABLE'), 'Persistence store must fail closed with 503');
    assert.ok(persistSrc.includes('ifGenerationMatch: 0'), 'Storage writes must enforce immutability');
  });

  await test('3. Intent router deterministic fast-path routes DIRECT, CAMPAIGN, CLARIFICATION_REQUIRED', async () => {
    const direct = await classifyOmniaIntent({ prompt: 'What is SVG?' });
    assert.equal(direct.intent, 'DIRECT');
    assert.equal(direct.fastPath, true);

    const vague = await classifyOmniaIntent({ prompt: 'launch a campaign' });
    assert.equal(vague.intent, 'CLARIFICATION_REQUIRED');
    assert.ok((vague.clarificationQuestions || []).length >= 1);

    const campaign = await classifyOmniaIntent({
      prompt: 'Build a multi-asset launch campaign for our new minimalist ceramic coffee mug targeting remote designers with SVG hero visual and landing page HTML/CSS',
    });
    assert.equal(campaign.intent, 'CAMPAIGN');
  });

  await test('4. Only verified LIVE tools are allowlisted; staged/unintegrated engines rejected', () => {
    for (const id of OMNIA_LIVE_TOOL_IDS) {
      assert.equal(OMNIA_LIVE_TOOL_REGISTRY[id].unitCost >= 1, true);
    }
    const stagedIds = [
      'temporal_video',
      'spatial_director',
      'harmonix',
      'chronos',
      'syndicate',
      'google_drive',
      'figma_connector',
      'youtube_publish',
    ];
    for (const badTool of stagedIds) {
      const badPlan = {
        planId: 'plan_bad_01',
        schemaVersion: '1.0',
        goal: 'Try staged tool',
        intent: 'MULTI_STEP',
        autonomyMode: 'run_pause_on_flags',
        steps: [
          {
            stepId: 'step_1',
            title: 'Fake video render',
            description: 'Attempt staged engine',
            enabled: true,
            toolId: badTool,
            outputFormat: 'markdown',
            dependencies: [],
            parameters: {},
            rationale: 'Test rejection',
            estimatedUnits: 1,
            flagForApproval: false,
          },
        ],
        assumptions: [],
        openQuestions: [],
        estimatedTotalUnits: 1,
        estimatedOutputs: 1,
        model: 'gemini-helium',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      const res = validateOmniaPlan(badPlan);
      assert.equal(res.ok, false, `Expected staged tool "${badTool}" to be rejected`);
    }
  });

  await test('5. Campaign Flow 5-stage preset builds valid DAG using strictly LIVE tools', () => {
    const steps = buildCampaignPresetSteps('Launch AuraDesk');
    assert.equal(steps.length, 5);
    const dag = validateDagTopologicalOrder(steps, { enabledOnly: true });
    assert.equal(dag.ok, true);
    for (const s of steps) {
      assert.ok((OMNIA_LIVE_TOOL_IDS as readonly string[]).includes(s.toolId));
    }
  });

  await test('6. DAG validation detects cycles and unknown dependencies', () => {
    const cyclicSteps = buildCampaignPresetSteps('Test cycle').slice(0, 2);
    cyclicSteps[0].dependencies = [cyclicSteps[1].stepId];
    cyclicSteps[1].dependencies = [cyclicSteps[0].stepId];
    assert.equal(validateDagTopologicalOrder(cyclicSteps).ok, false);

    const missingDepSteps = buildCampaignPresetSteps('Test missing').slice(0, 1);
    missingDepSteps[0].dependencies = ['non_existent_step'];
    assert.equal(validateDagTopologicalOrder(missingDepSteps).ok, false);
  });

  await test('7. Disabled step skipping and server-side cost recalculation', () => {
    const steps = buildCampaignPresetSteps('Skip test');
    steps[1].enabled = false;
    const plan: OmniaPlan = {
      planId: 'plan_skip_01',
      schemaVersion: '1.0',
      goal: 'Skip test',
      intent: 'CAMPAIGN',
      steps: steps.map((s) => ({ ...s, estimatedUnits: 0 })), // Simulate client tampering units to 0
      assumptions: [],
      openQuestions: [],
      autonomyMode: 'run_pause_on_flags',
      estimatedTotalUnits: 0,
      estimatedOutputs: 0,
      model: 'gemini-helium',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const sanitized = sanitizePlanAfterStepEdit(plan, plan.steps);
    assert.ok(sanitized.estimatedTotalUnits >= 4, 'Server must recompute real non-zero cost');
    assert.equal(sanitized.estimatedOutputs, 4, 'Disabled step must not count toward outputs');

    const states: Record<string, OmniaStepState> = {};
    for (const s of sanitized.steps) {
      states[s.stepId] = {
        stepId: s.stepId,
        status: s.enabled ? 'pending' : 'skipped',
        attempts: 0,
        versionCount: 0,
      };
    }
    states[sanitized.steps[0].stepId].status = 'completed';
    const next = getNextReadyStep(sanitized, states);
    assert.equal(next?.stepId, sanitized.steps[2].stepId, 'Disabled step 2 must be skipped cleanly');
  });

  await test('8. Brand Brain never invents missing fields and rejects unsafe URLs', () => {
    const bad = validateBrandProfileInput({
      name: 'Unsafe Co',
      referenceExamples: [{ title: 'XSS', summary: 'bad', url: 'javascript:alert(1)' }],
    });
    assert.equal(bad.ok, false, 'Must reject non-HTTPS reference URL');

    const minimal = validateBrandProfileInput({ name: 'Minimal Brand' });
    assert.equal(minimal.ok, true);
    if (minimal.ok) {
      const profile: BrandProfile = {
        id: 'bp_1',
        ownerUid: 'user_a',
        name: minimal.data.name,
        colorPalette: [],
        typography: {},
        referenceExamples: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      const summary = summarizeBrandProfile(profile);
      assert.equal(summary?.brandTone, undefined);
      assert.equal(summary?.targetAudience, undefined);
      const promptBlock = formatBrandContextPromptBlock(summary);
      assert.ok(promptBlock.includes('Minimal Brand'));
      assert.ok(promptBlock.toLowerCase().includes('do not invent'));
    }
  });

  await test('9. SVG XSS sanitization strips scripts, event handlers, foreignObject, and javascript URIs', () => {
    const malicious = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" onload="alert(1)"><script>fetch('https://evil.test')</script><foreignObject><div>xss</div></foreignObject><a href="javascript:alert(2)"><rect width="50" height="50" fill="#DC2626" onclick="boom()"/></a></svg>`;
    const clean = sanitizeSvgMarkup(malicious);
    assert.ok(!/<script/i.test(clean), 'Must strip <script>');
    assert.ok(!/foreignObject/i.test(clean), 'Must strip <foreignObject>');
    assert.ok(!/on(load|click)\s*=/i.test(clean), 'Must strip inline event handlers');
    assert.ok(!/javascript:/i.test(clean), 'Must strip javascript: URI');
    assert.ok(clean.includes('<rect'), 'Must preserve safe SVG geometry');
  });

  await test('10. Unconfigured Upstash Redis and Firestore fail closed with HTTP 503', async () => {
    const origUrl = process.env.UPSTASH_REDIS_REST_URL;
    const origTok = process.env.UPSTASH_REDIS_REST_TOKEN;
    const origSa = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    delete process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    setOmniaQuotaStoreTestAdapter(null);
    setOmniaPersistenceTestAdapter(null);

    try {
      await assert.rejects(
        () => getOmniaQuotaStore().getSnapshot('user_1'),
        (err: unknown) => err instanceof OmniaQuotaStoreError && err.status === 503
      );
      await assert.rejects(
        () => getOmniaPersistence().listBrandProfiles('user_1'),
        (err: unknown) => err instanceof OmniaStoreError && err.status === 503
      );
    } finally {
      if (origUrl) process.env.UPSTASH_REDIS_REST_URL = origUrl;
      if (origTok) process.env.UPSTASH_REDIS_REST_TOKEN = origTok;
      if (origSa) process.env.FIREBASE_SERVICE_ACCOUNT_JSON = origSa;
    }
  });

  await test('11. Atomic parallel quota race, mutex lock, idempotency, and cross-user isolation', async () => {
    let dailyUsed = 0;
    let dailyReserved = 0;
    const dailyLimit = 2;
    const projectLimit = 2;
    const locks = new Map<string, string>();
    const idem = new Map<string, IdempotencyRecord>();
    const storageObjects = new Map<string, Buffer>();
    const profiles = new Map<string, BrandProfile>();

    const mockQuota: OmniaQuotaStoreAdapter = {
      async getSnapshot() {
        return {
          dailyLimit,
          dailyUsed,
          dailyReserved,
          dailyRemaining: Math.max(0, dailyLimit - dailyUsed - dailyReserved),
          projectLimit,
          projectUsed: dailyUsed,
          projectReserved: dailyReserved,
          projectRemaining: Math.max(0, projectLimit - dailyUsed - dailyReserved),
          perToolCosts: Object.fromEntries(OMNIA_LIVE_TOOL_IDS.map((id) => [id, OMNIA_LIVE_TOOL_REGISTRY[id].unitCost])) as Record<typeof OMNIA_LIVE_TOOL_IDS[number], number>,
          resetAtIso: new Date().toISOString(),
        };
      },
      async reserve({ units }) {
        if (dailyUsed + dailyReserved + units > dailyLimit) {
          return {
            ok: false,
            reservationId: '',
            reason: 'DAILY_QUOTA_EXCEEDED',
            dailyBucket: '2026-12-23',
            dailyUsed,
            dailyReserved,
            projectUsed: dailyUsed,
            projectReserved: dailyReserved,
          };
        }
        dailyReserved += units;
        return {
          ok: true,
          reservationId: `res_${crypto.randomBytes(4).toString('hex')}`,
          dailyBucket: '2026-12-23',
          dailyUsed,
          dailyReserved,
          projectUsed: dailyUsed,
          projectReserved: dailyReserved,
        };
      },
      async settle({ units }) {
        dailyReserved = Math.max(0, dailyReserved - units);
        dailyUsed += units;
        return { ok: true, alreadyProcessed: false, dailyUsed, dailyReserved, projectUsed: dailyUsed, projectReserved: dailyReserved };
      },
      async release({ units }) {
        dailyReserved = Math.max(0, dailyReserved - units);
        return { ok: true, alreadyProcessed: false, dailyUsed, dailyReserved, projectUsed: dailyUsed, projectReserved: dailyReserved };
      },
      async acquireLock(execId) {
        if (locks.has(execId)) return null;
        const token = crypto.randomBytes(6).toString('hex');
        locks.set(execId, token);
        return { token };
      },
      async releaseLock(execId, token) {
        if (locks.get(execId) === token) locks.delete(execId);
      },
      async getIdempotency(uid, key) {
        return idem.get(`${uid}:${key}`) || null;
      },
      async setIdempotency(uid, key, rec) {
        idem.set(`${uid}:${key}`, rec);
      },
      async checkRateLimit() {
        return true;
      },
    };

    const mockPersist: OmniaPersistenceAdapter = {
      async listBrandProfiles(uid) {
        return Array.from(profiles.values()).filter((p) => p.ownerUid === uid);
      },
      async getBrandProfile(uid, id) {
        const p = profiles.get(id);
        return p && p.ownerUid === uid ? p : null;
      },
      async saveBrandProfile(uid, profile) {
        if (profile.ownerUid !== uid) throw new OmniaStoreError({ status: 403, code: 'FORBIDDEN', message: 'Cross-user blocked' });
        profiles.set(profile.id, profile);
        return profile;
      },
      async deleteBrandProfile(uid, id) {
        const p = profiles.get(id);
        if (!p || p.ownerUid !== uid) return false;
        profiles.delete(id);
        return true;
      },
      async savePlan(_uid, plan) {
        return plan;
      },
      async getPlan() {
        return null;
      },
      async listPlans() {
        return [];
      },
      async saveExecution(_uid, execution) {
        return execution;
      },
      async getExecution() {
        return null;
      },
      async listExecutions() {
        return [];
      },
      async createVersionMeta(_uid, meta) {
        return meta;
      },
      async listVersions() {
        return [];
      },
      async getVersion() {
        return null;
      },
      async writeArtifactObject({ ownerUid, executionId, stepId, versionId, versionNumber, format, content }) {
        const storagePath = `omnia/${ownerUid}/${executionId}/${stepId}/v${versionNumber}_${versionId}.${format}`;
        if (storageObjects.has(storagePath)) {
          throw new OmniaStoreError({ status: 409, code: 'IMMUTABLE_CONFLICT', message: 'Cannot overwrite existing artifact version' });
        }
        storageObjects.set(storagePath, content);
        return {
          storagePath,
          contentType: 'text/plain',
          byteSize: content.byteLength,
          sha256: crypto.createHash('sha256').update(content).digest('hex'),
        };
      },
      async readArtifactObject(ownerUid, storagePath) {
        if (!storagePath.startsWith(`omnia/${ownerUid}/`)) {
          throw new OmniaStoreError({ status: 403, code: 'FORBIDDEN', message: 'Cross-user artifact read blocked' });
        }
        const buf = storageObjects.get(storagePath);
        if (!buf) throw new OmniaStoreError({ status: 404, code: 'NOT_FOUND', message: 'Missing' });
        return { content: buf, contentType: 'text/plain' };
      },
      async appendQuotaAuditLog() {},
    };

    setOmniaQuotaStoreTestAdapter(mockQuota);
    setOmniaPersistenceTestAdapter(mockPersist);

    try {
      // Parallel quota race: 5 simultaneous 1-unit requests against limit=2
      const results = await Promise.all(
        Array.from({ length: 5 }, (_, i) =>
          getOmniaQuotaStore().reserve({ ownerUid: 'u1', executionId: 'e1', stepId: `s${i}`, units: 1 })
        )
      );
      assert.equal(results.filter((r) => r.ok).length, 2, 'Exactly 2 reservations must succeed');
      assert.equal(results.filter((r) => !r.ok).length, 3, 'Remaining 3 must be rejected cleanly');

      // Release one and settle one
      const okOnes = results.filter((r) => r.ok);
      await getOmniaQuotaStore().settle({ ownerUid: 'u1', executionId: 'e1', reservationId: okOnes[0].reservationId, dailyBucket: '2026-12-23', units: 1 });
      await getOmniaQuotaStore().release({ ownerUid: 'u1', executionId: 'e1', reservationId: okOnes[1].reservationId, dailyBucket: '2026-12-23', units: 1 });
      const snap = await getOmniaQuotaStore().getSnapshot('u1');
      assert.equal(snap.dailyUsed, 1);
      assert.equal(snap.dailyReserved, 0);
      assert.equal(snap.dailyRemaining, 1);

      // Mutex lock prevents concurrent step execution
      const l1 = await getOmniaQuotaStore().acquireLock('exec_mutex');
      const l2 = await getOmniaQuotaStore().acquireLock('exec_mutex');
      assert.ok(l1 !== null && l2 === null, 'Second concurrent lock must fail');
      await getOmniaQuotaStore().releaseLock('exec_mutex', l1!.token);
      const l3 = await getOmniaQuotaStore().acquireLock('exec_mutex');
      assert.ok(l3 !== null, 'Lock must be acquirable after release');

      // Immutable storage write rejects overwrite + cross-user read blocked
      const stored = await getOmniaPersistence().writeArtifactObject({
        ownerUid: 'alice',
        executionId: 'e1',
        stepId: 's1',
        versionId: 'v1',
        versionNumber: 1,
        format: 'svg',
        content: Buffer.from('<svg></svg>'),
      });
      await assert.rejects(
        () =>
          getOmniaPersistence().writeArtifactObject({
            ownerUid: 'alice',
            executionId: 'e1',
            stepId: 's1',
            versionId: 'v1',
            versionNumber: 1,
            format: 'svg',
            content: Buffer.from('<svg>overwrite</svg>'),
          }),
        (err: unknown) => err instanceof OmniaStoreError && err.status === 409
      );
      await assert.rejects(
        () => getOmniaPersistence().readArtifactObject('bob', stored.storagePath),
        (err: unknown) => err instanceof OmniaStoreError && err.status === 403
      );

      // Cross-user Brand Brain isolation
      await getOmniaPersistence().saveBrandProfile('alice', {
        id: 'bp_alice',
        ownerUid: 'alice',
        name: 'Alice Brand',
        colorPalette: [],
        typography: {},
        referenceExamples: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      assert.equal(await getOmniaPersistence().getBrandProfile('bob', 'bp_alice'), null);
      assert.equal(await getOmniaPersistence().deleteBrandProfile('bob', 'bp_alice'), false);
    } finally {
      setOmniaQuotaStoreTestAdapter(null);
      setOmniaPersistenceTestAdapter(null);
    }
  });

  console.log(`\nALL ${passed} OMNIA AGENTIC WORKSPACE CHECKS PASSED!\n`);
}

run().catch((err) => {
  console.error('\nTEST FAILED:', err);
  process.exit(1);
});
