/**
 * VIZRA Production Incident Verification Suite
 *
 * Tests all 10 required reliability, routing, failover, error classification,
 * streaming, conversation continuity, concurrency, and zero-secret telemetry scenarios.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {
  executeMultiProviderChatWithFailover,
  getMultiProviderModelCatalog,
  getProviderHealthSnapshot,
  getRecentAiDiagnosticEvents,
  ProviderExecutionError,
  resetProviderHealthTracker,
  resolveRequestedModel,
  shouldTriggerModelFailover,
} from '../src/server/ai/multiProviderRouter';
import { classifyUpstreamError } from '../src/server/errorHandler';
import { classifyApiError } from '../src/utils/apiErrorHandler';
import vercelHandler from '../api/index';
import { createExpressApp } from '../server';

interface TestOutcome {
  name: string;
  passed: boolean;
  detail: string;
}

const outcomes: TestOutcome[] = [];

async function runCheck(name: string, fn: () => Promise<string> | string): Promise<void> {
  try {
    const detail = await fn();
    outcomes.push({ name, passed: true, detail });
    console.log(`PASS | ${name} — ${detail}`);
  } catch (err: any) {
    outcomes.push({ name, passed: false, detail: err?.message || String(err) });
    console.error(`FAIL | ${name} — ${err?.message || String(err)}`);
  }
}

async function httpJson(
  baseUrl: string,
  reqPath: string,
  init?: RequestInit
): Promise<{ status: number; headers: Headers; json: any; text: string }> {
  const res = await fetch(`${baseUrl}${reqPath}`, init);
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, headers: res.headers, json, text };
}

async function main() {
  console.log('\n=== VIZRA OMNIA PRODUCTION INCIDENT VERIFICATION SUITE ===\n');

  // 1. Vercel routing config & serverless entrypoint verification
  await runCheck('1. Vercel API routing & /api/index.ts path restoration', async () => {
    const vercelJsonPath = path.resolve(process.cwd(), 'vercel.json');
    const vercelJson = JSON.parse(fs.readFileSync(vercelJsonPath, 'utf8'));
    const rewrites: Array<{ source: string; destination: string }> = vercelJson.rewrites || [];
    const apiRewrite = rewrites.find((r) => r.source === '/api/(.*)');
    assert.ok(apiRewrite, 'vercel.json must define /api/(.*) rewrite');
    assert.equal(apiRewrite.destination, '/api/index', 'vercel.json /api/(.*) must route to /api/index');
    const spaFallback = rewrites[rewrites.length - 1];
    assert.ok(
      spaFallback.destination === '/index.html' && spaFallback.source.includes('api'),
      'SPA fallback rewrite must explicitly exclude /api routes'
    );
    assert.ok(vercelJson.functions?.['api/index.ts'], 'vercel.json must configure api/index.ts function');

    // Test the actual /api/index.ts handler with a simulated Vercel rewrite request
    let capturedStatus = 200;
    const capturedHeaders: Record<string, string> = {};
    let capturedBody = '';

    await new Promise<void>((resolve, reject) => {
      const mockReq: any = Object.assign(new http.IncomingMessage(null as any), {
        method: 'GET',
        url: '/api/index',
        headers: {
          host: 'vizra.vercel.app',
          'x-vercel-original-path': '/api/health',
          accept: 'application/json',
        },
        socket: { remoteAddress: '127.0.0.1' },
      });

      const mockRes: any = {
        statusCode: 200,
        headersSent: false,
        writableEnded: false,
        setHeader(k: string, v: any) {
          capturedHeaders[k.toLowerCase()] = String(v);
        },
        getHeader(k: string) {
          return capturedHeaders[k.toLowerCase()];
        },
        removeHeader(k: string) {
          delete capturedHeaders[k.toLowerCase()];
        },
        writeHead(status: number, hdrs?: Record<string, any>) {
          capturedStatus = status;
          if (hdrs) {
            for (const [k, v] of Object.entries(hdrs)) {
              capturedHeaders[k.toLowerCase()] = String(v);
            }
          }
          this.headersSent = true;
          return this;
        },
        write(chunk: any) {
          capturedBody += Buffer.isBuffer(chunk) ? chunk.toString('utf8') : String(chunk || '');
          return true;
        },
        end(chunk?: any) {
          if (chunk) {
            capturedBody += Buffer.isBuffer(chunk) ? chunk.toString('utf8') : String(chunk);
          }
          capturedStatus = this.statusCode || capturedStatus;
          this.writableEnded = true;
          resolve();
        },
        on() {
          return this;
        },
        once() {
          return this;
        },
        emit() {
          return false;
        },
      };

      vercelHandler(mockReq, mockRes).catch(reject);
    });

    assert.equal(capturedStatus, 200, `Expected HTTP 200 from /api/index -> /api/health, got ${capturedStatus}`);
    assert.equal(capturedHeaders['x-vizra-origin'], 'vercel-serverless');
    assert.equal(capturedHeaders['x-vizra-backend'], 'express-api');
    const parsed = JSON.parse(capturedBody);
    assert.equal(parsed.status, 'ok');
    assert.equal(parsed.engine, 'Omnia 1.0');
    return 'vercel.json rewrites & /api/index.ts restored /api/health -> JSON 200 with origin headers';
  });

  // Start real Express backend for HTTP endpoint tests
  const { app } = await createExpressApp({ attachFrontendMiddleware: false });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    // 2. Real Express API health, models & diagnostics endpoints (plus admin probe protection)
    await runCheck('2. Express /api/health, /api/models, /api/diagnostics/ai & admin probe guard', async () => {
      const health = await httpJson(baseUrl, '/api/health');
      assert.equal(health.status, 200);
      assert.equal(health.headers.get('x-vizra-backend'), 'express-api');
      assert.equal(health.json?.status, 'ok');
      assert.ok(health.json?.providers?.gemini && health.json?.providers?.groq && health.json?.providers?.openrouter);

      const modelsRes = await httpJson(baseUrl, '/api/models');
      assert.equal(modelsRes.status, 200);
      assert.ok(Array.isArray(modelsRes.json?.providers) && modelsRes.json.providers.length === 3);

      const diag = await httpJson(baseUrl, '/api/diagnostics/ai');
      assert.equal(diag.status, 200);
      assert.equal(diag.json?.routingVerified, true);
      assert.equal(diag.json?.backendOrigin, 'express-api');
      assert.ok(Array.isArray(diag.json?.recentRequests));

      // Verify admin-only live probe requires authentication
      const unauthProbe = await httpJson(baseUrl, '/api/diagnostics/ai/probe');
      assert.ok(unauthProbe.status === 401 || unauthProbe.status === 403 || unauthProbe.status === 503);

      return `/api/health=200, /api/models=${modelsRes.json.allModels.length} models, /api/diagnostics/ai=200, probe guarded (${unauthProbe.status})`;
    });

    // 3. Every configured model resolution & routing check
    await runCheck('3. Every configured model resolution (Omnia, Gemini, Groq, OpenRouter)', async () => {
      const catalog = await getMultiProviderModelCatalog();
      const checks: Array<{ modelId: string; expectedProvider: string; expectedApiId?: string }> = [
        { modelId: 'omnia-1.0', expectedProvider: 'gemini', expectedApiId: 'gemini-4-hydrogen' },
        { modelId: 'omnia-creative', expectedProvider: 'gemini', expectedApiId: 'gemini-4-hydrogen' },
        { modelId: 'omnia-fast', expectedProvider: 'gemini', expectedApiId: 'gemini-3.1-flash-lite' },
        { modelId: 'gemini-4-hydrogen', expectedProvider: 'gemini', expectedApiId: 'gemini-4-hydrogen' },
        { modelId: 'gemini-3.1-flash-lite', expectedProvider: 'gemini', expectedApiId: 'gemini-3.1-flash-lite' },
        { modelId: 'llama-3.3-70b-versatile', expectedProvider: 'groq', expectedApiId: 'llama-3.3-70b-versatile' },
        { modelId: 'llama-3.1-8b-instant', expectedProvider: 'groq', expectedApiId: 'llama-3.1-8b-instant' },
        { modelId: 'openrouter/free', expectedProvider: 'openrouter', expectedApiId: 'openrouter/free' },
      ];

      for (const c of checks) {
        const resolved = resolveRequestedModel(catalog, c.modelId);
        assert.equal(resolved.provider, c.expectedProvider, `Model ${c.modelId} provider mismatch`);
        if (c.expectedApiId) {
          assert.equal(resolved.apiModelId, c.expectedApiId, `Model ${c.modelId} apiModelId mismatch`);
        }
      }
      return `Verified ${checks.length} canonical model routes across Gemini, Groq, and OpenRouter`;
    });

    // 4. Omnia response preserving persona/system instruction
    await runCheck('4. Omnia chat execution preserving personality & system prompt', async () => {
      resetProviderHealthTracker();
      let capturedSystemInstruction = '';
      const res = await executeMultiProviderChatWithFailover({
        requestId: 'test_omnia_persona',
        prompt: 'Introduce yourself briefly.',
        systemInstruction: 'You are Omnia, the intelligence layer inside VIZRA AI Creative Studio.',
        conversationHistory: [],
        requestedModel: 'omnia-1.0',
        requestedProvider: 'gemini',
        testAdapterOverride: async (candidate, req) => {
          capturedSystemInstruction = req.systemInstruction;
          return {
            text: `Omnia online via ${candidate.name}. Ready for your VIZRA studio request.`,
          };
        },
      });
      assert.equal(res.ok, true);
      assert.equal(res.failoverUsed, false);
      assert.ok(capturedSystemInstruction.includes('You are Omnia'));
      assert.ok(res.text.includes('Omnia online'));
      return `Omnia responded on primary (${res.modelName}) with intact system prompt`;
    });

    // 5. Primary provider failure + isolated health + fallback provider success
    await runCheck('5. Primary provider failure (503/500/402) -> cross-provider failover success & isolation', async () => {
      resetProviderHealthTracker();
      const switchNotices: string[] = [];
      const res = await executeMultiProviderChatWithFailover({
        requestId: 'test_failover_402_503',
        prompt: 'Explain optical refraction.',
        systemInstruction: 'You are Omnia.',
        conversationHistory: [],
        requestedModel: 'openrouter/free',
        requestedProvider: 'openrouter',
        onFailoverSwitch: (info) => switchNotices.push(info.message),
        testAdapterOverride: async (candidate) => {
          if (candidate.provider === 'openrouter') {
            throw new ProviderExecutionError({
              message: 'OpenRouter credits exhausted (HTTP 402)',
              status: 402,
              code: 'OPENROUTER_HTTP_402',
              category: 'PAYMENT_REQUIRED',
              retryable: true,
              providerLevelFailure: true,
            });
          }
          return { text: `Recovered via ${candidate.providerLabel} (${candidate.shortName}).` };
        },
      });

      assert.equal(res.ok, true);
      assert.equal(res.failoverUsed, true);
      assert.notEqual(res.provider, 'openrouter', 'Should have skipped remaining OpenRouter models and switched provider');
      assert.equal(res.failoverHistory.length, 1, 'Should not waste retries on a 402-exhausted provider');
      assert.ok(switchNotices.length >= 1 && switchNotices[0].startsWith('Model unavailable. Switching to '));
      assert.ok(res.attributionLabel.startsWith('Response generated using '));

      const health = getProviderHealthSnapshot();
      assert.equal(health.openrouter.failureCount, 1);
      assert.equal(health[res.provider].successCount, 1);
      assert.equal(health[res.provider].consecutiveFailures, 0);
      return `Skipped exhausted OpenRouter (402) in 1 hop -> succeeded on ${res.providerLabel} (${res.modelName}); provider health isolated`;
    });

    // 6. Rate-limit handling (429 + Retry-After + accurate error classification)
    await runCheck('6. Rate-limit (429 + Retry-After) backoff & accurate classification', async () => {
      const rateErr = new ProviderExecutionError({
        message: 'Too many requests — rate limit exceeded',
        status: 429,
        code: 'GROQ_HTTP_429',
        category: 'RATE_LIMIT_EXCEEDED',
        retryable: true,
        retryAfterSec: 1,
      });

      const decision = shouldTriggerModelFailover(rateErr);
      assert.equal(decision.shouldFailover, true);
      assert.equal(decision.status, 429);
      assert.equal(decision.retryAfterSec, 1);

      const started = Date.now();
      const outcome = await executeMultiProviderChatWithFailover({
        requestId: 'test_rate_limit_429',
        prompt: 'Rate limit test',
        systemInstruction: 'You are Omnia.',
        conversationHistory: [],
        requestedModel: 'llama-3.3-70b-versatile',
        requestedProvider: 'groq',
        testAdapterOverride: async () => {
          throw rateErr;
        },
      });
      const elapsed = Date.now() - started;
      assert.equal(outcome.ok, false);
      assert.equal(outcome.error?.status, 429);
      assert.equal(outcome.error?.category, 'RATE_LIMIT_EXCEEDED');
      assert.ok(elapsed >= 500, `Expected jittered Retry-After backoff wait, got ${elapsed}ms`);

      const clientClassified = classifyApiError(429, 'RATE_LIMIT_EXCEEDED', outcome.error?.message, undefined, 5);
      assert.equal(clientClassified.category, 'RATE_LIMIT_EXCEEDED');
      assert.ok(/rate limit/i.test(clientClassified.userMessage));
      return `429 Retry-After respected (${elapsed}ms total backoff) and classified as RATE_LIMIT_EXCEEDED`;
    });

    // 7. Invalid API key handling (401 / API_KEY_INVALID)
    await runCheck('7. Invalid API key (401) accurate classification + optional cross-provider recovery', async () => {
      // A) Direct 401 without cross-provider auth failover -> stops immediately, no wasted retries
      const authErr = new ProviderExecutionError({
        message: 'API_KEY_INVALID: Incorrect API key provided',
        status: 401,
        code: 'OPENROUTER_HTTP_401',
        category: 'PROVIDER_AUTH_FAILURE',
        retryable: false,
        providerLevelFailure: true,
      });

      const strictOutcome = await executeMultiProviderChatWithFailover({
        requestId: 'test_auth_401_strict',
        prompt: 'Auth test',
        systemInstruction: 'You are Omnia.',
        conversationHistory: [],
        requestedModel: 'openrouter/free',
        requestedProvider: 'openrouter',
        allowCrossProviderAuthFailover: false,
        testAdapterOverride: async () => {
          throw authErr;
        },
      });
      assert.equal(strictOutcome.ok, false);
      assert.equal(strictOutcome.attemptsCount, 1);
      assert.equal(strictOutcome.error?.status, 401);
      assert.equal(strictOutcome.error?.category, 'PROVIDER_AUTH_FAILURE');
      assert.equal(strictOutcome.error?.retryable, false);

      // Verify frontend does NOT mislabel provider 401 as "Your session needs to be refreshed"
      const clientAuth = classifyApiError(401, 'OPENROUTER_HTTP_401', strictOutcome.error?.message);
      assert.equal(clientAuth.category, 'PROVIDER_AUTH_FAILURE');
      assert.ok(!/sign in again/i.test(clientAuth.userMessage));

      // Verify backend HTTP 405 routing failure is NOT masked as high traffic
      const routing405 = classifyApiError(405, undefined, undefined);
      assert.equal(routing405.category, 'BACKEND_ROUTING_ERROR');
      assert.ok(!/high traffic/i.test(routing405.userMessage));

      // B) With allowCrossProviderAuthFailover: true -> skips broken provider & succeeds on another healthy provider
      const recoveredOutcome = await executeMultiProviderChatWithFailover({
        requestId: 'test_auth_401_cross_recover',
        prompt: 'Cross-provider recovery test',
        systemInstruction: 'You are Omnia.',
        conversationHistory: [],
        requestedModel: 'openrouter/free',
        requestedProvider: 'openrouter',
        allowCrossProviderAuthFailover: true,
        testAdapterOverride: async (candidate) => {
          if (candidate.provider === 'openrouter') throw authErr;
          return { text: `Backup provider ${candidate.providerLabel} answered despite OpenRouter 401.` };
        },
      });
      assert.equal(recoveredOutcome.ok, true);
      assert.equal(recoveredOutcome.failoverUsed, true);
      assert.notEqual(recoveredOutcome.provider, 'openrouter');
      assert.equal(recoveredOutcome.failoverHistory.length, 1);

      return '401 classified as PROVIDER_AUTH_FAILURE (distinct from session auth), 405 -> BACKEND_ROUTING_ERROR, and cross-provider recovery succeeded';
    });

    // 8. Timeout handling (504 / AbortError)
    await runCheck('8. Timeout handling (504 / AbortError) classification & failover', async () => {
      const timeoutErr = Object.assign(new Error('Upstream provider timed out after 14s'), {
        name: 'AbortError',
        status: 504,
      });

      const serverClassified = classifyUpstreamError(timeoutErr, {
        provider: 'groq',
        providerLabel: 'Groq',
        modelName: 'Llama 3.3 70B',
      });
      assert.equal(serverClassified.status, 504);
      assert.equal(serverClassified.category, 'REQUEST_TIMEOUT');
      assert.ok(/timed out/i.test(serverClassified.message));

      const outcome = await executeMultiProviderChatWithFailover({
        requestId: 'test_timeout_504',
        prompt: 'Timeout test',
        systemInstruction: 'You are Omnia.',
        conversationHistory: [],
        requestedModel: 'llama-3.3-70b-versatile',
        requestedProvider: 'groq',
        testAdapterOverride: async (candidate) => {
          if (candidate.id === 'llama-3.3-70b-versatile') {
            throw timeoutErr;
          }
          return { text: `Completed after primary timeout via ${candidate.shortName}.` };
        },
      });
      assert.equal(outcome.ok, true);
      assert.equal(outcome.failoverUsed, true);
      assert.equal(outcome.failoverHistory[0].status, 504);
      return `Timeout classified as 504 REQUEST_TIMEOUT and recovered on ${outcome.modelName}`;
    });

    // 9. Streaming responses & interrupted stream safeguard (never switches after partial tokens)
    await runCheck('9. Streaming deltas & mid-stream interruption safeguard', async () => {
      const deltas: string[] = [];
      const streamOk = await executeMultiProviderChatWithFailover({
        requestId: 'test_stream_ok',
        prompt: 'Stream test',
        systemInstruction: 'You are Omnia.',
        conversationHistory: [],
        requestedModel: 'omnia-1.0',
        requestedProvider: 'gemini',
        stream: true,
        onStreamDelta: (d) => deltas.push(d),
        testAdapterOverride: async (_c, req) => {
          req.onStreamDelta?.('Hello ');
          req.onStreamDelta?.('from ');
          req.onStreamDelta?.('Omnia!');
          return { text: 'Hello from Omnia!' };
        },
      });
      assert.equal(streamOk.ok, true);
      assert.equal(streamOk.streamedAnyDelta, true);
      assert.equal(deltas.join(''), 'Hello from Omnia!');

      // Mid-stream interruption after emitting a token must NOT switch to a second model
      let attempts = 0;
      const interrupted = await executeMultiProviderChatWithFailover({
        requestId: 'test_stream_interrupted',
        prompt: 'Interrupted stream test',
        systemInstruction: 'You are Omnia.',
        conversationHistory: [],
        requestedModel: 'omnia-1.0',
        requestedProvider: 'gemini',
        stream: true,
        onStreamDelta: () => {},
        testAdapterOverride: async (_c, req) => {
          attempts += 1;
          req.onStreamDelta?.('Partial token ');
          throw new ProviderExecutionError({
            message: 'The response stream was interrupted before completion.',
            status: 503,
            code: 'STREAM_INTERRUPTED',
            category: 'STREAM_INTERRUPTED',
            retryable: true,
          });
        },
      });
      assert.equal(interrupted.ok, false);
      assert.equal(attempts, 1, 'Must NOT switch models after partial streaming tokens were emitted');
      assert.equal(interrupted.error?.category, 'STREAM_INTERRUPTED');
      return 'Streaming delivered 3 ordered deltas; mid-stream interruption stopped safely after 1 attempt with STREAM_INTERRUPTED';
    });

    // 10. Conversation continuity, 6 simultaneous requests & zero-secret telemetry audit
    await runCheck('10. Conversation continuity, 6 simultaneous requests & zero-secret telemetry audit', async () => {
      const secretMarker = 'PRIVATE_USER_PROMPT_SECRET_TOKEN_XYZ987';
      const history = [
        { role: 'user' as const, content: 'Remember my project codename: SOLARIS-9.' },
        { role: 'assistant' as const, content: 'Noted: SOLARIS-9.' },
      ];

      const concurrentJobs = Array.from({ length: 6 }, (_, i) =>
        executeMultiProviderChatWithFailover({
          requestId: `test_concurrent_${i + 1}`,
          prompt: `Turn ${i + 1}: confirm codename (${secretMarker})`,
          systemInstruction: 'You are Omnia.',
          conversationHistory: history,
          requestedModel: i % 2 === 0 ? 'omnia-1.0' : 'openrouter/free',
          requestedProvider: i % 2 === 0 ? 'gemini' : 'openrouter',
          testAdapterOverride: async (candidate, req) => {
            assert.equal(req.conversationHistory.length, 2);
            assert.ok(req.conversationHistory[0].content.includes('SOLARIS-9'));
            // Simulate staggered latency and failover on every 3rd request
            await new Promise((r) => setTimeout(r, 15 + i * 5));
            if (i === 2 && candidate.id === 'omnia-1.0') {
              throw new ProviderExecutionError({
                message: 'Transient 503 on primary',
                status: 503,
                code: 'GEMINI_HTTP_503',
                category: 'MODEL_UNAVAILABLE',
                retryable: true,
              });
            }
            return { text: `Codename SOLARIS-9 confirmed for job ${i + 1} via ${candidate.shortName}.` };
          },
        })
      );

      const results = await Promise.all(concurrentJobs);
      assert.equal(results.length, 6);
      assert.ok(results.every((r) => r.ok && r.text.includes('SOLARIS-9')));
      assert.equal(results[2].failoverUsed, true, 'Concurrent job #3 should have recovered via failover');

      // Audit structured telemetry ring buffer: must include all 10 fields and ZERO private prompts/secrets
      const events = getRecentAiDiagnosticEvents(20);
      assert.ok(events.length >= 6);
      const serialized = JSON.stringify(events);
      assert.ok(!serialized.includes(secretMarker), 'Telemetry MUST NOT log private user prompt text!');
      assert.ok(!serialized.includes('SOLARIS-9'), 'Telemetry MUST NOT log conversation history!');
      assert.ok(!serialized.includes('Bearer '), 'Telemetry MUST NOT log Authorization headers!');

      const sample = events[0];
      for (const requiredKey of [
        'requestId',
        'selectedModel',
        'provider',
        'requestStartedAt',
        'responseTimeMs',
        'httpStatus',
        'failureCategory',
        'retryAttempts',
        'fallbackModel',
        'finalOutcome',
      ] as const) {
        assert.ok(requiredKey in sample, `Missing required telemetry field: ${requiredKey}`);
      }

      return `All 6 concurrent multi-turn requests passed (including failover on job #3); ${events.length} telemetry events verified secret-free`;
    });
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  const passed = outcomes.filter((o) => o.passed).length;
  const failed = outcomes.filter((o) => !o.passed).length;
  console.log(`\n=== SUMMARY: ${passed}/${outcomes.length} PASSED, ${failed} FAILED ===\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Fatal verification error:', err);
  process.exit(1);
});
