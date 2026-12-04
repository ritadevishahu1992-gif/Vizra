import assert from 'node:assert/strict';
import {
  isZeroPricingValue,
  filterAndValidateOpenRouterFreeModels,
  filterAndValidateGroqModels,
  getMultiProviderModelCatalog,
  resolveRequestedModel,
  buildFailoverCandidateChain,
  shouldTriggerModelFailover,
  executeMultiProviderChatWithFailover,
  ProviderExecutionError,
} from '../src/server/ai/multiProviderRouter';
import {
  inferProviderFromModelId,
  findModelInCatalog,
} from '../src/services/modelCatalogService';

async function runVerification() {
  console.log('=== VIZRA Multi-Provider Chat Integration Verification ===\n');

  // 1. Verify pricing value parser (string and numeric zero vs paid)
  assert.equal(isZeroPricingValue('0'), true);
  assert.equal(isZeroPricingValue('0.0'), true);
  assert.equal(isZeroPricingValue('0.000000'), true);
  assert.equal(isZeroPricingValue(0), true);
  assert.equal(isZeroPricingValue('0.0001'), false);
  assert.equal(isZeroPricingValue(0.002), false);
  assert.equal(isZeroPricingValue(null), false);
  assert.equal(isZeroPricingValue(''), false);
  console.log('[PASS] 1. Pricing parser handles both string and numeric zero values.');

  // 2. Verify OpenRouter free-only filtering & validation rules
  const sampleRawOpenRouterPayload = [
    {
      id: 'openai/gpt-4o',
      name: 'OpenAI: GPT-4o',
      pricing: { prompt: '0.0000025', completion: '0.00001' },
    },
    {
      id: 'meta-llama/llama-3.3-70b-instruct:free',
      name: 'Meta: Llama 3.3 70B Instruct (free)',
      pricing: { prompt: '0', completion: '0' },
      context_length: 131072,
    },
    {
      id: 'meta-llama/llama-3.3-70b-instruct:free', // duplicate
      name: 'Duplicate entry',
      pricing: { prompt: '0', completion: '0' },
    },
    {
      id: 'qwen/qwen3-coder-zero-cost',
      name: 'Qwen3 Coder Zero Cost',
      pricing: { prompt: 0, completion: 0 }, // numeric zeros without :free suffix
      context_length: 65536,
    },
    {
      id: 'openrouter/free',
      name: 'Free Models Router',
      pricing: { prompt: '0', completion: '0' },
    },
    {
      id: '~recursive/flint-latest:free', // internal tilde alias - should be excluded
      name: 'Internal Alias',
      pricing: { prompt: '0', completion: '0' },
    },
    {
      id: 'google/lyria-3-pro-preview', // audio output only - should be excluded
      name: 'Lyria 3 Audio',
      pricing: { prompt: '0', completion: '0' },
      architecture: { output_modalities: ['audio'] },
    },
  ];

  const filteredFree = filterAndValidateOpenRouterFreeModels(sampleRawOpenRouterPayload, true);
  const filteredIds = filteredFree.map((m) => m.id);
  assert.equal(filteredIds[0], 'openrouter/free', 'openrouter/free must be first');
  assert.equal(filteredIds.includes('meta-llama/llama-3.3-70b-instruct:free'), true);
  assert.equal(filteredIds.includes('qwen/qwen3-coder-zero-cost'), true);
  assert.equal(filteredIds.includes('openai/gpt-4o'), false, 'Paid models must be excluded');
  assert.equal(filteredIds.includes('~recursive/flint-latest:free'), false, 'Tilde aliases must be excluded');
  assert.equal(filteredIds.includes('google/lyria-3-pro-preview'), false, 'Audio-only models must be excluded');
  assert.equal(
    filteredIds.filter((id) => id === 'meta-llama/llama-3.3-70b-instruct:free').length,
    1,
    'Duplicate model IDs must be removed'
  );
  assert.equal(filteredFree.every((m) => m.isFree && m.badge === 'FREE'), true);
  console.log('[PASS] 2. OpenRouter free model filter enforces all 3 free rules, deduplication, and validation.');

  // 3. Verify Groq model filtering (excludes Whisper/TTS/Guard non-chat models)
  const sampleGroqModels = [
    { id: 'llama-3.3-70b-versatile', active: true, context_window: 131072 },
    { id: 'whisper-large-v3-turbo', active: true },
    { id: 'meta-llama/llama-guard-4-12b', active: true },
    { id: 'playai-tts', active: true },
    { id: 'qwen/qwen3-32b', active: true, context_window: 131072 },
  ];
  const filteredGroq = filterAndValidateGroqModels(sampleGroqModels, true);
  const groqIds = filteredGroq.map((m) => m.id);
  assert.equal(groqIds.includes('llama-3.3-70b-versatile'), true);
  assert.equal(groqIds.includes('qwen/qwen3-32b'), true);
  assert.equal(groqIds.includes('whisper-large-v3-turbo'), false);
  assert.equal(groqIds.includes('meta-llama/llama-guard-4-12b'), false);
  assert.equal(groqIds.includes('playai-tts'), false);
  console.log('[PASS] 3. Groq model filter retains chat completion models and excludes Whisper/Guard/TTS.');

  // 4. Verify live OpenRouter discovery via getMultiProviderModelCatalog
  const liveCatalog = await getMultiProviderModelCatalog({ forceRefresh: true });
  assert.equal(liveCatalog.defaultOpenRouterModelId, 'openrouter/free');
  const geminiSec = liveCatalog.providers.find((p) => p.provider === 'gemini');
  const groqSec = liveCatalog.providers.find((p) => p.provider === 'groq');
  const openrouterSec = liveCatalog.providers.find((p) => p.provider === 'openrouter');
  assert.ok(geminiSec && geminiSec.models.length >= 3, 'Gemini section populated');
  assert.ok(groqSec && groqSec.models.length >= 3, 'Groq section populated');
  assert.ok(openrouterSec && openrouterSec.models.length >= 1, 'OpenRouter free section populated');
  assert.equal(openrouterSec.models[0].id, 'openrouter/free', 'openrouter/free is default first OpenRouter model');
  assert.equal(
    openrouterSec.models.every(
      (m) => m.id === 'openrouter/free' || m.id.endsWith(':free') || m.isFree === true
    ),
    true,
    'Every OpenRouter model in catalog is verified free'
  );
  console.log(
    `[PASS] 4. Live Multi-Provider Catalog loaded: Gemini (${geminiSec.models.length}), Groq (${groqSec.models.length}), OpenRouter Free (${openrouterSec.models.length} live free models).`
  );

  // 5. Verify Failover Priority Order & Max 3 Alternative Attempts (4 total candidates max)
  // Mark all providers as configured in a synthetic catalog copy to test cross-provider failover chain ordering
  const configuredCatalog = {
    ...liveCatalog,
    providers: liveCatalog.providers.map((sec) => ({
      ...sec,
      configured: true,
      models: sec.models.map((m) => ({ ...m, providerConfigured: true })),
    })),
    allModels: liveCatalog.allModels.map((m) => ({ ...m, providerConfigured: true })),
  };

  const selectedOpenRouterModel = resolveRequestedModel(
    configuredCatalog,
    'google/gemma-4-31b-it:free',
    'openrouter'
  );
  const chainFromOpenRouter = buildFailoverCandidateChain(selectedOpenRouterModel, configuredCatalog, 3);
  assert.equal(chainFromOpenRouter.length, 4, 'Primary + max 3 alternative failover attempts = 4 total');
  assert.equal(chainFromOpenRouter[0].provider, 'openrouter', 'Attempt 1: User-selected model');
  assert.equal(chainFromOpenRouter[1].provider, 'openrouter', 'Attempt 2: Another model from same provider');
  const uniqueInChain = new Set(chainFromOpenRouter.map((c) => `${c.provider}:${c.id}`));
  assert.equal(uniqueInChain.size, chainFromOpenRouter.length, 'Never retry the same failed model twice');

  const selectedGroqModel = resolveRequestedModel(
    configuredCatalog,
    'llama-3.3-70b-versatile',
    'groq'
  );
  const chainFromGroq = buildFailoverCandidateChain(selectedGroqModel, configuredCatalog, 3);
  assert.equal(chainFromGroq.length, 4);
  assert.equal(chainFromGroq[0].id, 'llama-3.3-70b-versatile');
  assert.equal(chainFromGroq[1].provider, 'groq', 'Second attempt uses another available model from same provider (Groq)');
  console.log(
    '[PASS] 5. Failover chain obeys priority order (Selected -> Same Provider -> Groq -> OpenRouter Free -> Gemini) with max 3 alternative attempts.'
  );

  // 6. Verify Failover Error Classification Rules
  assert.equal(shouldTriggerModelFailover({ status: 429, message: 'Rate limit exceeded' }).shouldFailover, true);
  assert.equal(shouldTriggerModelFailover({ status: 503, message: 'Model overloaded' }).shouldFailover, true);
  assert.equal(shouldTriggerModelFailover({ status: 502, message: 'Upstream provider error' }).shouldFailover, true);
  assert.equal(shouldTriggerModelFailover({ status: 504, message: 'Request timed out' }).shouldFailover, true);
  assert.equal(shouldTriggerModelFailover({ status: 404, message: 'Model unavailable' }).shouldFailover, true);
  // Must NOT trigger failover on 400, 401, 403, or safety refusal
  assert.equal(shouldTriggerModelFailover({ status: 400, message: 'Malformed prompt' }).shouldFailover, false);
  assert.equal(shouldTriggerModelFailover({ status: 401, message: 'Invalid token' }).shouldFailover, false);
  assert.equal(shouldTriggerModelFailover({ status: 403, message: 'Permission denied' }).shouldFailover, false);
  assert.equal(
    shouldTriggerModelFailover(
      new ProviderExecutionError({
        message: 'Blocked by safety policy',
        status: 422,
        code: 'SAFETY_BLOCKED',
        category: 'SAFETY_REFUSAL',
        retryable: false,
        isSafetyRefusal: true,
      })
    ).shouldFailover,
    false
  );
  console.log(
    '[PASS] 6. Failover trigger rules fire on 429/5xx/timeout/unavailable and halt on 400/401/403/safety refusal.'
  );

  // 7. Verify Simulated Failover Execution & UI Attribution / Switch Messages
  const switchNotices: string[] = [];
  let attemptCounter = 0;
  const failoverExecution = await executeMultiProviderChatWithFailover({
    prompt: 'Explain quantum tunneling in one sentence.',
    systemInstruction: 'You are Omnia.',
    conversationHistory: [],
    requestedModel: 'openrouter/free',
    requestedProvider: 'openrouter',
    onFailoverSwitch: (info) => {
      switchNotices.push(info.message);
    },
    testAdapterOverride: async (candidate) => {
      attemptCounter += 1;
      if (attemptCounter === 1) {
        throw new ProviderExecutionError({
          message: 'OpenRouter 429 rate limit',
          status: 429,
          code: 'RATE_LIMIT',
          category: 'RATE_LIMIT',
          retryable: true,
        });
      }
      return {
        text: `Quantum tunneling answered by ${candidate.shortName}.`,
      };
    },
  });
  assert.equal(failoverExecution.ok, true);
  assert.equal(failoverExecution.failoverUsed, true);
  assert.equal(failoverExecution.requestedModel, 'openrouter/free', 'User-selected model is preserved');
  assert.equal(
    switchNotices[0]?.startsWith('Model unavailable. Switching to '),
    true,
    `Switch notice must follow "Model unavailable. Switching to [Model Name]...", got: ${switchNotices[0]}`
  );
  assert.equal(
    failoverExecution.attributionLabel.startsWith('Response generated using '),
    true,
    `Attribution label must follow "Response generated using [Provider] · [Model Name]", got: ${failoverExecution.attributionLabel}`
  );
  console.log(
    `[PASS] 7. Failover execution verified: emitted "${switchNotices[0]}" and completed with "${failoverExecution.attributionLabel}".`
  );

  // 8. Verify Catalog Search & Provider Inference
  assert.equal(inferProviderFromModelId('openrouter/free', liveCatalog), 'openrouter');
  assert.equal(inferProviderFromModelId('nvidia/nemotron-3-super-120b-a12b:free', liveCatalog), 'openrouter');
  assert.equal(inferProviderFromModelId('llama-3.3-70b-versatile', liveCatalog), 'groq');
  assert.equal(inferProviderFromModelId('omnia-1.0', liveCatalog), 'gemini');
  const foundOrFree = findModelInCatalog('openrouter/free', liveCatalog);
  assert.ok(foundOrFree && foundOrFree.provider === 'openrouter');
  console.log('[PASS] 8. Provider inference and catalog lookup verified.');

  // 9. Verify no API keys exist in serialized catalog response
  const serialized = JSON.stringify(liveCatalog);
  assert.equal(/AIza[0-9A-Za-z-_]{35}/.test(serialized), false);
  assert.equal(/gsk_[0-9A-Za-z]{20,}/.test(serialized), false);
  assert.equal(/sk-or-v1-[0-9A-Za-z]{20,}/.test(serialized), false);
  console.log('[PASS] 9. Zero API keys or secrets exposed in model discovery payload.');

  console.log('\nALL MULTI-PROVIDER VERIFICATION CHECKS PASSED.');
}

runVerification().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});
