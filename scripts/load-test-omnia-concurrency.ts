import http from 'http';
import fs from 'fs';
import path from 'path';
import { createExpressApp } from '../server';
import {
  publicChatResponseCache,
  publicBlogRetrievalCache,
  chatTrafficController,
} from '../src/server/reliability/trafficController';

interface TierStats {
  concurrency: number;
  succeeded: number;
  failed: number;
  statusCounts: Record<string, number>;
  avgQueueWaitMs: number;
  p95QueueWaitMs: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  providerErrorsInjected: number;
  retriesUsed: number;
  fallbackActivations: number;
  peakUpstreamConcurrency: number;
  wallClockMs: number;
}

let activeUpstreamCalls = 0;
let peakUpstreamCalls = 0;
let totalUpstreamCalls = 0;
let injectedProviderErrors = 0;
let injectFaultRate = 0.04; // 4% transient 429/503 faults on first attempt to verify recovery under load
const attemptsByPrompt = new Map<string, number>();

function createSimulatedGeminiClient() {
  return {
    models: {
      generateContent: async (params: { model: string; contents: unknown; config?: unknown }) => {
        totalUpstreamCalls += 1;
        activeUpstreamCalls += 1;
        if (activeUpstreamCalls > peakUpstreamCalls) {
          peakUpstreamCalls = activeUpstreamCalls;
        }
        try {
          const promptKey = JSON.stringify(params.contents).slice(-120);
          const attempt = (attemptsByPrompt.get(promptKey) || 0) + 1;
          attemptsByPrompt.set(promptKey, attempt);

          // Deterministic realistic upstream latency (65ms - 125ms)
          const hash = [...promptKey].reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 7);
          const simulatedLatencyMs = 65 + (hash % 60);
          await new Promise((r) => setTimeout(r, simulatedLatencyMs));

          // Controlled transient fault injection on first attempt for a fraction of requests
          if (attempt === 1 && injectFaultRate > 0) {
            const bucket = (hash % 1000) / 1000;
            if (bucket < injectFaultRate * 0.6) {
              injectedProviderErrors += 1;
              const err: Error & { status?: number; headers?: Record<string, string> } = new Error(
                '429 RESOURCE_EXHAUSTED: Simulated provider rate burst'
              );
              err.status = 429;
              err.headers = { 'retry-after': '1' };
              throw err;
            }
            if (bucket < injectFaultRate) {
              injectedProviderErrors += 1;
              const err: Error & { status?: number } = new Error(
                '503 UNAVAILABLE: Simulated primary model transient overload'
              );
              err.status = 503;
              throw err;
            }
          }

          const answerText = `Omnia verified answer from ${params.model} (attempt #${attempt}).`;
          return {
            text: answerText,
            candidates: [
              {
                finishReason: 'STOP',
                content: { parts: [{ text: answerText }] },
              },
            ],
          };
        } finally {
          activeUpstreamCalls -= 1;
        }
      },
      generateContentStream: async (params: { model: string; contents: unknown; config?: unknown }) => {
        totalUpstreamCalls += 1;
        activeUpstreamCalls += 1;
        if (activeUpstreamCalls > peakUpstreamCalls) {
          peakUpstreamCalls = activeUpstreamCalls;
        }

        const chunks = [
          'Omnia ',
          'real-time ',
          'SSE streaming ',
          `verified via ${params.model}.`,
        ];

        async function* streamGenerator() {
          try {
            for (const part of chunks) {
              await new Promise((r) => setTimeout(r, 25));
              yield {
                text: part,
                candidates: [
                  {
                    content: { parts: [{ text: part }] },
                  },
                ],
              };
            }
          } finally {
            activeUpstreamCalls -= 1;
          }
        }

        return streamGenerator();
      },
      embedContent: async () => ({
        embeddings: [{ values: [0.11, 0.22, 0.33, 0.44] }],
      }),
    },
  } as any;
}

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p));
  return sorted[idx];
}

function average(values: number[]): number {
  if (values.length === 0) return 0;
  return Math.round(values.reduce((sum, v) => sum + v, 0) / values.length);
}

async function postJson(
  baseUrl: string,
  endpoint: string,
  body: Record<string, unknown>,
  headers: Record<string, string> = {}
) {
  const started = Date.now();
  const res = await fetch(`${baseUrl}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  return {
    status: res.status,
    headers: res.headers,
    data,
    latencyMs: Date.now() - started,
  };
}

async function runConcurrencyTier(
  baseUrl: string,
  concurrency: number,
  tierIndex: number
): Promise<TierStats> {
  peakUpstreamCalls = 0;
  const errorsBefore = injectedProviderErrors;
  const startedAt = Date.now();

  const requests = Array.from({ length: concurrency }, (_, i) => {
    const octet3 = Math.floor((tierIndex * 600 + i) / 250) % 250;
    const octet4 = ((tierIndex * 600 + i) % 250) + 1;
    const ip = `203.0.${octet3}.${octet4}`;
    const clientId = `load_t${tierIndex}_u_${String(i + 1).padStart(4, '0')}`;
    const idempotencyKey = `idem_t${tierIndex}_u_${String(i + 1).padStart(4, '0')}_${Date.now()}`;
    return postJson(
      baseUrl,
      '/api/chat',
      {
        prompt: `Concurrent load benchmark tier=${concurrency} user=${i + 1}: explain distributed queue fairness briefly.`,
        idempotencyKey,
      },
      {
        'X-Forwarded-For': ip,
        'X-Vizra-Client-Id': clientId,
        'X-Idempotency-Key': idempotencyKey,
      }
    );
  });

  const responses = await Promise.all(requests);
  const wallClockMs = Date.now() - startedAt;

  const statusCounts: Record<string, number> = {};
  const latencies: number[] = [];
  const queueWaits: number[] = [];
  let retriesUsed = 0;
  let fallbackActivations = 0;

  for (const r of responses) {
    statusCounts[String(r.status)] = (statusCounts[String(r.status)] || 0) + 1;
    latencies.push(r.latencyMs);
    if (r.status === 200 && r.data?.reliability) {
      queueWaits.push(Number(r.data.reliability.queueWaitMs || 0));
      retriesUsed += Number(r.data.reliability.retriesUsed || 0);
      if (r.data.reliability.fallbackActivated) {
        fallbackActivations += 1;
      }
    }
  }

  return {
    concurrency,
    succeeded: statusCounts['200'] || 0,
    failed: concurrency - (statusCounts['200'] || 0),
    statusCounts,
    avgQueueWaitMs: average(queueWaits),
    p95QueueWaitMs: percentile(queueWaits, 0.95),
    avgLatencyMs: average(latencies),
    p95LatencyMs: percentile(latencies, 0.95),
    providerErrorsInjected: injectedProviderErrors - errorsBefore,
    retriesUsed,
    fallbackActivations,
    peakUpstreamConcurrency: peakUpstreamCalls,
    wallClockMs,
  };
}

async function main() {
  // Isolate test WAL ledger so we never pollute production data directory
  const ledgerPath = path.join(process.cwd(), 'data', 'chat_request_ledger.json');
  const hadExistingLedger = fs.existsSync(ledgerPath);
  const previousLedger = hadExistingLedger ? fs.readFileSync(ledgerPath, 'utf8') : null;

  publicChatResponseCache.clear();
  publicBlogRetrievalCache.clear();

  const mockAi = createSimulatedGeminiClient();
  const { app } = await createExpressApp({
    attachFrontendMiddleware: false,
    aiClientOverride: mockAi,
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const tiers = [10, 50, 100, 250, 500];
  const tierResults: TierStats[] = [];
  const checks: Array<{ name: string; pass: boolean; details: string }> = [];

  const assertCheck = (name: string, pass: boolean, details: string) => {
    checks.push({ name, pass, details });
    console.log(`${pass ? 'PASS' : 'FAIL'} | ${name} — ${details}`);
  };

  try {
    console.log('\n=== VIZRA OMNIA HIGH-CONCURRENCY LOAD BENCHMARK ===');
    console.log(
      `Queue Config: maxConcurrent=${chatTrafficController.getSnapshot().maxConcurrent}, maxQueueSize=${chatTrafficController.getSnapshot().maxQueueSize}, faultInjectionRate=${Math.round(
        injectFaultRate * 100
      )}%\n`
    );

    for (let idx = 0; idx < tiers.length; idx++) {
      const concurrency = tiers[idx];
      const stats = await runConcurrencyTier(baseUrl, concurrency, idx + 1);
      tierResults.push(stats);
      console.log(
        `TIER ${String(concurrency).padStart(3)} users | ok=${stats.succeeded}/${concurrency} | failed=${
          stats.failed
        } | avgWait=${stats.avgQueueWaitMs}ms | p95Wait=${stats.p95QueueWaitMs}ms | avgLat=${
          stats.avgLatencyMs
        }ms | p95Lat=${stats.p95LatencyMs}ms | providerErrs=${stats.providerErrorsInjected} | retries=${
          stats.retriesUsed
        } | fallbacks=${stats.fallbackActivations} | peakConc=${stats.peakUpstreamConcurrency} | wall=${
          stats.wallClockMs
        }ms | statuses=${JSON.stringify(stats.statusCounts)}`
      );
    }

    console.log('\n=== FUNCTIONAL RELIABILITY VERIFICATION ===');
    injectFaultRate = 0;

    // 1. Real SSE Streaming Verification
    const sseRes = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
        'X-Forwarded-For': '198.51.100.11',
        'X-Vizra-Client-Id': 'sse_verify_client_01',
      },
      body: JSON.stringify({
        prompt: 'Verify live SSE streaming response chunks from Omnia.',
        stream: true,
      }),
    });
    const sseBody = await sseRes.text();
    const deltaMatches = sseBody.match(/event: delta/g) || [];
    const hasDoneEvent = sseBody.includes('event: done') && sseBody.includes('Omnia real-time SSE streaming');
    assertCheck(
      'A. True SSE Streaming (/api/chat stream:true)',
      sseRes.status === 200 &&
        (sseRes.headers.get('content-type') || '').includes('text/event-stream') &&
        deltaMatches.length >= 3 &&
        hasDoneEvent,
      `status=${sseRes.status}, deltaEvents=${deltaMatches.length}, hasDone=${hasDoneEvent}`
    );

    // 2. Explicit X-Idempotency-Key Singleflight Coalescing + Replay
    const callsBeforeIdem = totalUpstreamCalls;
    const sharedKey = `idem_coalesce_verify_${Date.now()}`;
    const [idemA, idemB] = await Promise.all([
      postJson(
        baseUrl,
        '/api/chat',
        { prompt: 'Idempotent singleflight coalescing verification prompt.', idempotencyKey: sharedKey },
        {
          'X-Forwarded-For': '198.51.100.12',
          'X-Vizra-Client-Id': 'idem_verify_client_01',
          'X-Idempotency-Key': sharedKey,
        }
      ),
      postJson(
        baseUrl,
        '/api/chat',
        { prompt: 'Idempotent singleflight coalescing verification prompt.', idempotencyKey: sharedKey },
        {
          'X-Forwarded-For': '198.51.100.12',
          'X-Vizra-Client-Id': 'idem_verify_client_01',
          'X-Idempotency-Key': sharedKey,
        }
      ),
    ]);
    const idemReplay = await postJson(
      baseUrl,
      '/api/chat',
      { prompt: 'Idempotent singleflight coalescing verification prompt.', idempotencyKey: sharedKey },
      {
        'X-Forwarded-For': '198.51.100.12',
        'X-Vizra-Client-Id': 'idem_verify_client_01',
        'X-Idempotency-Key': sharedKey,
      }
    );
    const upstreamCallsAdded = totalUpstreamCalls - callsBeforeIdem;
    assertCheck(
      'B. Explicit Idempotency Coalescing & Replay (3 requests -> 1 upstream call)',
      idemA.status === 200 &&
        idemB.status === 200 &&
        idemReplay.status === 200 &&
        idemReplay.headers.get('x-vizra-idempotent-replay') === 'true' &&
        idemA.data?.text === idemReplay.data?.text &&
        upstreamCallsAdded === 1,
      `statuses=[${idemA.status},${idemB.status},${idemReplay.status}], replayHeader=${idemReplay.headers.get(
        'x-vizra-idempotent-replay'
      )}, upstreamCallsAdded=${upstreamCallsAdded}`
    );

    // 3. Durable Async Enqueue + Status Polling + Cross-User Isolation
    const enqueueRes = await postJson(
      baseUrl,
      '/api/chat/enqueue',
      { prompt: 'Verify durable asynchronous enqueue and status recovery.' },
      {
        'X-Forwarded-For': '198.51.100.13',
        'X-Vizra-Client-Id': 'async_owner_client_01',
      }
    );
    const enqueuedId = enqueueRes.data?.requestId as string | undefined;
    // Different user tries to inspect owner's requestId -> MUST return 404
    const unauthorizedLookup = enqueuedId
      ? await fetch(`${baseUrl}/api/chat/status/${encodeURIComponent(enqueuedId)}`, {
          headers: {
            'X-Forwarded-For': '198.51.100.99',
            'X-Vizra-Client-Id': 'other_unauth_client_99',
          },
        })
      : null;

    let finalAsyncStatus = 'unknown';
    let asyncText = '';
    if (enqueuedId) {
      for (let attempt = 0; attempt < 25; attempt++) {
        const poll = await fetch(`${baseUrl}/api/chat/status/${encodeURIComponent(enqueuedId)}`, {
          headers: {
            'X-Forwarded-For': '198.51.100.13',
            'X-Vizra-Client-Id': 'async_owner_client_01',
          },
        });
        const payload: any = await poll.json().catch(() => null);
        finalAsyncStatus = payload?.status || 'unknown';
        if (finalAsyncStatus === 'completed') {
          asyncText = payload?.result?.text || '';
          break;
        }
        await new Promise((r) => setTimeout(r, 80));
      }
    }
    assertCheck(
      'C. Durable Async Enqueue (/api/chat/enqueue) + Owner-Scoped Recovery',
      enqueueRes.status === 202 &&
        Boolean(enqueuedId) &&
        unauthorizedLookup?.status === 404 &&
        finalAsyncStatus === 'completed' &&
        asyncText.length > 0,
      `enqueueStatus=${enqueueRes.status}, crossUserStatus=${unauthorizedLookup?.status}, finalStatus=${finalAsyncStatus}, textLen=${asyncText.length}`
    );

    // 4. Shared Corporate/Campus NAT IP Fairness (25 distinct users on 1 IP)
    const natPromises = Array.from({ length: 25 }, (_, i) =>
      postJson(
        baseUrl,
        '/api/chat',
        { prompt: `Shared NAT fairness test prompt #${i + 1} from office wifi.` },
        {
          'X-Forwarded-For': '198.51.100.200',
          'X-Vizra-Client-Id': `office_nat_user_${String(i + 1).padStart(3, '0')}`,
        }
      )
    );
    const natRes = await Promise.all(natPromises);
    const natOk = natRes.filter((r) => r.status === 200).length;
    assertCheck(
      'D. Shared NAT IP Fairness (25 distinct users behind 1 IP)',
      natOk === 25,
      `succeeded=${natOk}/25`
    );

    // 5. Health Telemetry Verification
    const healthRes = await fetch(`${baseUrl}/api/health`);
    const healthJson: any = await healthRes.json();
    const healthRaw = JSON.stringify(healthJson);
    assertCheck(
      'E. /api/health Monitoring Telemetry & Secret Hygiene',
      healthRes.status === 200 &&
        healthJson.reliability?.activeAiRequests === 0 &&
        healthJson.reliability?.queuedAiRequests === 0 &&
        healthJson.reliability?.maxQueueDepthSeen >= 200 &&
        typeof healthJson.reliability?.p95QueueWaitMs === 'number' &&
        typeof healthJson.reliability?.durableQueueBackend === 'string' &&
        !healthRaw.includes('AIza'),
      `backend=${healthJson.reliability?.durableQueueBackend}, maxQueueDepthSeen=${healthJson.reliability?.maxQueueDepthSeen}, p95QueueWaitMs=${healthJson.reliability?.p95QueueWaitMs}, idempotentReplays=${healthJson.reliability?.idempotentReplays}`
    );

    console.log('\n=== CONSOLIDATED CONCURRENCY LOAD TEST RESULTS ===');
    console.log(
      'Tier | Success | Failed | AvgQueueWait | P95QueueWait | AvgLatency | P95Latency | ProviderErrs | Retries | PeakConc | WallClock'
    );
    for (const t of tierResults) {
      console.log(
        `${String(t.concurrency).padStart(4)} | ${String(t.succeeded).padStart(3)}/${String(t.concurrency).padEnd(3)} | ${String(
          t.failed
        ).padStart(6)} | ${String(t.avgQueueWaitMs + 'ms').padStart(12)} | ${String(
          t.p95QueueWaitMs + 'ms'
        ).padStart(12)} | ${String(t.avgLatencyMs + 'ms').padStart(10)} | ${String(
          t.p95LatencyMs + 'ms'
        ).padStart(10)} | ${String(t.providerErrorsInjected).padStart(12)} | ${String(t.retriesUsed).padStart(
          7
        )} | ${String(t.peakUpstreamConcurrency).padStart(8)} | ${t.wallClockMs}ms`
      );
    }

    const allTiersZeroFailures = tierResults.every((t) => t.failed === 0);
    const allChecksPassed = checks.every((c) => c.pass);
    console.log(
      `\n=== OVERALL VERDICT: tiersClean=${allTiersZeroFailures}, functionalChecks=${
        checks.filter((c) => c.pass).length
      }/${checks.length} ===`
    );

    if (!allTiersZeroFailures || !allChecksPassed) {
      process.exitCode = 1;
    }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    // Restore original WAL ledger state cleanly
    if (hadExistingLedger && previousLedger !== null) {
      fs.writeFileSync(ledgerPath, previousLedger, 'utf8');
    } else if (fs.existsSync(ledgerPath)) {
      fs.unlinkSync(ledgerPath);
    }
  }
}

main().catch((err) => {
  console.error('Concurrency load benchmark failed:', err);
  process.exit(1);
});
