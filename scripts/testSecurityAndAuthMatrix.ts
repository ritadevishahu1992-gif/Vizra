import assert from 'assert';
import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import path from 'path';
import express from 'express';
import { createExpressApp } from '../server';
import { setSupabaseJwtKeysOverrideForTests } from '../src/server/authVerification';
import { setSupabaseAdminTestAdapter, getSupabaseServerUrl } from '../src/server/supabaseAdmin';
import { parseConfiguredFirebaseServiceAccount } from '../src/server/firebaseAdmin';
import {
  AuthLockoutTracker,
  isPrivateOrReservedIP,
  publicApiRateLimiter,
  safeFetchExternalUrl,
} from '../src/server/security';

interface TestResult {
  id: string;
  name: string;
  passed: boolean;
  details: string;
}

const results: TestResult[] = [];

function record(id: string, name: string, passed: boolean, details: string): void {
  results.push({ id, name, passed, details });
  console.log(`[${passed ? 'PASS' : 'FAIL'}] ${id}: ${name} — ${details}`);
}

async function httpJson(
  baseUrl: string,
  reqPath: string,
  options: {
    method?: string;
    headers?: Record<string, string>;
    body?: unknown;
  } = {}
): Promise<{
  status: number;
  headers: Headers;
  body: any;
  rawText: string;
}> {
  const res = await fetch(`${baseUrl}${reqPath}`, {
    method: options.method || 'GET',
    headers: {
      ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    redirect: 'manual',
  });
  const rawText = await res.text();
  let body: any = rawText;
  try {
    body = JSON.parse(rawText);
  } catch {
    // Plain text / HTML
  }
  return { status: res.status, headers: res.headers, body, rawText };
}

async function runMatrix() {
  console.log('========================================================================');
  console.log('VIZRA — SECURITY & SUPABASE AUTHENTICATION VERIFICATION MATRIX');
  console.log('========================================================================\n');

  const envBackup = {
    CRON_SECRET: process.env.CRON_SECRET,
    FIREBASE_SERVICE_ACCOUNT_JSON: process.env.FIREBASE_SERVICE_ACCOUNT_JSON,
    FIREBASE_CLIENT_EMAIL: process.env.FIREBASE_CLIENT_EMAIL,
    FIREBASE_PRIVATE_KEY: process.env.FIREBASE_PRIVATE_KEY,
    FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID,
  };

  let appServer: http.Server | null = null;
  let ssrfRedirectServer: http.Server | null = null;
  let rateLimitTestServer: http.Server | null = null;

  try {
    const stubAiClient: any = {
      models: {
        generateContent: async () => ({
          text: 'Matrix verification response.',
          candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'Matrix verification response.' }] } }],
        }),
        generateContentStream: async function* () {
          yield { text: 'Matrix verification response.' };
        },
      },
    };
    const { app } = await createExpressApp({
      attachFrontendMiddleware: false,
      aiClientOverride: stubAiClient,
    });
    appServer = await new Promise<http.Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const addr = appServer.address();
    assert(addr && typeof addr === 'object', 'Failed to bind ephemeral app server');
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    // ------------------------------------------------------------------------
    // MAT-01: Consent IDOR & Capability Token Enforcement
    // ------------------------------------------------------------------------
    const consentId = `mat_consent_${Date.now().toString(36)}`;
    const createConsent = await httpJson(baseUrl, '/api/privacy/consent', {
      method: 'POST',
      body: {
        consentId,
        action: 'ACCEPT_ALL',
        analytics: true,
        functional: true,
        marketing: false,
        source: 'Cookie Banner',
      },
    });
    const capHeader = createConsent.headers.get('x-consent-capability') || '';
    const setCookieHeader = createConsent.headers.get('set-cookie') || '';
    const unauthGet = await httpJson(baseUrl, `/api/privacy/consent/${consentId}`);
    const forgedGet = await httpJson(baseUrl, `/api/privacy/consent/${consentId}`, {
      headers: { 'X-Consent-Capability': 'v1.Zm9yZ2Vk.Zm9yZ2Vk' },
    });
    const capGet = await httpJson(baseUrl, `/api/privacy/consent/${consentId}`, {
      headers: { 'X-Consent-Capability': capHeader },
    });
    const cookieMatch = setCookieHeader.match(/vizra_consent_cap=([^;]+)/);
    const cookieGet = await httpJson(baseUrl, `/api/privacy/consent/${consentId}`, {
      headers: {
        Cookie: `vizra_consent_cap=${cookieMatch ? cookieMatch[1] : ''}`,
      },
    });

    const mat01Pass =
      createConsent.status === 200 &&
      Boolean(capHeader) &&
      setCookieHeader.includes('vizra_consent_cap=') &&
      unauthGet.status === 403 &&
      unauthGet.body?.error?.code === 'CONSENT_AUTHORIZATION_REQUIRED' &&
      forgedGet.status === 403 &&
      capGet.status === 200 &&
      capGet.body?.record?.consentId === consentId &&
      cookieGet.status === 200;

    record(
      'MAT-01',
      'Consent IDOR blocked and capability header/cookie verified',
      mat01Pass,
      `post=${createConsent.status}, unauth=${unauthGet.status}, forged=${forgedGet.status}, headerCap=${capGet.status}, cookieCap=${cookieGet.status}`
    );

    // ------------------------------------------------------------------------
    // MAT-02: Age-Assurance UID Isolation & Withdrawal Capability Guard
    // ------------------------------------------------------------------------
    const ageClientId = `mat_age_client_${Date.now().toString(36)}_abcdef`;
    const evalTeen = await httpJson(baseUrl, '/api/compliance/age-assurance/evaluate', {
      method: 'POST',
      headers: { 'X-Vizra-Client-Id': ageClientId },
      body: {
        dateOfBirth: '2012-06-15',
        jurisdiction: 'US',
      },
    });
    const ageCap = evalTeen.headers.get('x-age-capability') || evalTeen.body?.capabilityToken || '';
    const statusCheck = await httpJson(baseUrl, '/api/compliance/age-assurance/status', {
      headers: { 'X-Vizra-Client-Id': ageClientId },
    });
    const withdrawNoCap = await httpJson(
      baseUrl,
      '/api/compliance/age-assurance/parental-consent/withdraw',
      {
        method: 'POST',
        headers: { 'X-Vizra-Client-Id': ageClientId },
        body: {},
      }
    );
    const withdrawWithCap = await httpJson(
      baseUrl,
      '/api/compliance/age-assurance/parental-consent/withdraw',
      {
        method: 'POST',
        headers: {
          'X-Vizra-Client-Id': ageClientId,
          'X-Age-Capability': ageCap,
        },
        body: {},
      }
    );
    const ageAssuranceSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/server/compliance/ageAssurance.ts'),
      'utf8'
    );
    const uidIsolationGuardPresent =
      ageAssuranceSrc.includes('if (!ctx.authenticated && ctx.record?.childUid)') &&
      ageAssuranceSrc.includes("code: 'AUTHENTICATION_REQUIRED'");

    const mat02Pass =
      evalTeen.status === 200 &&
      Boolean(ageCap) &&
      statusCheck.status === 200 &&
      statusCheck.body?.parentalConsentId === null &&
      statusCheck.body?.record?.recordId === undefined &&
      withdrawNoCap.status === 403 &&
      withdrawNoCap.body?.error?.code === 'WITHDRAWAL_AUTHORIZATION_REQUIRED' &&
      withdrawWithCap.status === 200 &&
      withdrawWithCap.body?.consentStatus === 'PARENTAL_CONSENT_REVOKED' &&
      uidIsolationGuardPresent;

    record(
      'MAT-02',
      'Age-assurance UID isolation & withdrawal capability guard enforced',
      mat02Pass,
      `eval=${evalTeen.status}, unauthStatusRedacted=${statusCheck.body?.parentalConsentId === null}, noCapWithdraw=${withdrawNoCap.status}, withCapWithdraw=${withdrawWithCap.status}`
    );

    // ------------------------------------------------------------------------
    // MAT-03: IP Rate-Limit Bypass Resistance & AuthLockoutTracker
    // ------------------------------------------------------------------------
    const rlApp = express();
    rlApp.use('/api', publicApiRateLimiter);
    rlApp.get('/api/probe', (_req, res) => res.json({ ok: true }));
    rateLimitTestServer = await new Promise<http.Server>((resolve) => {
      const s = rlApp.listen(0, '127.0.0.1', () => resolve(s));
    });
    const rlAddr = rateLimitTestServer.address() as any;
    const rlUrl = `http://127.0.0.1:${rlAddr.port}`;
    const probe1 = await httpJson(rlUrl, '/api/probe', {
      headers: { 'X-Vizra-Client-Id': 'rotated_client_alpha_123456' },
    });
    const probe2 = await httpJson(rlUrl, '/api/probe', {
      headers: { 'X-Vizra-Client-Id': 'rotated_client_beta_654321' },
    });
    const rem1 = Number(probe1.headers.get('x-ratelimit-remaining'));
    const rem2 = Number(probe2.headers.get('x-ratelimit-remaining'));

    const tracker = new AuthLockoutTracker({ maxFailures: 3, lockoutMs: 5000, resetWindowMs: 5000 });
    const lockKey = 'matrix:test-ip';
    await tracker.recordFailureAsync(lockKey);
    await tracker.recordFailureAsync(lockKey);
    const thirdFail = await tracker.recordFailureAsync(lockKey);
    const lockedCheck = await tracker.checkLockedAsync(lockKey);
    await tracker.recordSuccessAsync(lockKey);
    const unlockedCheck = await tracker.checkLockedAsync(lockKey);

    const mat03Pass =
      probe1.status === 200 &&
      probe2.status === 200 &&
      Number.isFinite(rem1) &&
      Number.isFinite(rem2) &&
      rem2 === rem1 - 1 &&
      thirdFail.locked === true &&
      lockedCheck.locked === true &&
      unlockedCheck.locked === false;

    record(
      'MAT-03',
      'IP rate-limit ignores X-Vizra-Client-Id rotation & lockout tracker works',
      mat03Pass,
      `remaining=${rem1}->${rem2}, lockout=${thirdFail.locked}/${lockedCheck.locked}->${unlockedCheck.locked}`
    );

    // ------------------------------------------------------------------------
    // MAT-04: SSRF Reserved IP Coverage & Redirect Re-Validation
    // ------------------------------------------------------------------------
    const blockedIps = [
      '100.64.0.1',
      '198.18.0.1',
      '0.0.0.0',
      '224.0.0.1',
      '::',
      '::1',
      'fc00::1',
      'fe80::1%eth0',
      '::ffff:127.0.0.1',
      '::ffff:7f00:0001',
    ];
    const allowedIps = ['8.8.8.8', '1.1.1.1'];
    const ipChecksPassed =
      blockedIps.every((ip) => isPrivateOrReservedIP(ip)) &&
      allowedIps.every((ip) => !isPrivateOrReservedIP(ip));

    // Localhost redirector returning 302 -> http://127.0.0.1:<port>/secret
    ssrfRedirectServer = await new Promise<http.Server>((resolve) => {
      const s = http.createServer((req, res) => {
        if (req.url === '/redirect') {
          res.writeHead(302, { Location: `http://127.0.0.1:${(s.address() as any).port}/secret` });
          res.end();
          return;
        }
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        res.end('INTERNAL_SECRET');
      });
      s.listen(0, '127.0.0.1', () => resolve(s));
    });
    const ssrfPort = (ssrfRedirectServer.address() as any).port;

    let directSsrfBlocked = false;
    try {
      await safeFetchExternalUrl(`http://127.0.0.1:${ssrfPort}/secret`);
    } catch {
      directSsrfBlocked = true;
    }

    let redirectSsrfBlocked = false;
    try {
      await safeFetchExternalUrl(`http://127.0.0.1:${ssrfPort}/redirect`, { maxRedirects: 2 });
    } catch {
      redirectSsrfBlocked = true;
    }

    const mat04Pass = ipChecksPassed && directSsrfBlocked && redirectSsrfBlocked;
    record(
      'MAT-04',
      'SSRF blocks extended private/reserved IPv4/IPv6 ranges and localhost redirects',
      mat04Pass,
      `ipMatrix=${ipChecksPassed}, directBlocked=${directSsrfBlocked}, redirectBlocked=${redirectSsrfBlocked}`
    );

    // ------------------------------------------------------------------------
    // MAT-05: OAuth PKCE S256, Signed State Replay Rejection & Admin Status Check
    // ------------------------------------------------------------------------
    const unauthOAuth = await httpJson(baseUrl, '/api/integrations/github/auth-url');
    const tamperedOAuthCallback = await httpJson(
      baseUrl,
      '/api/integrations/github/callback?state=st1.tampered.sig&code=dummy_code'
    );
    const oauthSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/server/integrations/oauthManager.ts'),
      'utf8'
    );
    const serverSrc = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
    const oauthControlsPresent =
      oauthSrc.includes("code_challenge_method: 'S256'") &&
      oauthSrc.includes('verifyStatelessOAuthState') &&
      oauthSrc.includes('consumedOAuthNonceCache') &&
      oauthSrc.includes('upstashConsumeSingleUseJson') &&
      oauthSrc.includes('verifySupabaseAccessToken') &&
      oauthSrc.includes('postMessage') &&
      serverSrc.includes('verifySupabaseAccessToken');

    const mat05Pass =
      unauthOAuth.status === 401 &&
      tamperedOAuthCallback.status === 400 &&
      oauthControlsPresent;

    record(
      'MAT-05',
      'OAuth PKCE S256, signed single-use state & admin status checks enforced',
      mat05Pass,
      `unauthAuthUrl=${unauthOAuth.status}, tamperedCallback=${tamperedOAuthCallback.status}, controls=${oauthControlsPresent}`
    );

    // ------------------------------------------------------------------------
    // MAT-06: Cron Fail-Closed When CRON_SECRET Is Unset
    // ------------------------------------------------------------------------
    delete process.env.CRON_SECRET;
    const cronPost = await httpJson(baseUrl, '/api/cron/omnia-sync', { method: 'POST' });
    const cronGet = await httpJson(baseUrl, '/api/cron/omnia-sync', { method: 'GET' });

    const mat06Pass =
      cronPost.status === 503 &&
      cronPost.body?.error?.code === 'CRON_SECRET_NOT_CONFIGURED' &&
      cronGet.status === 503 &&
      cronGet.body?.error?.code === 'CRON_SECRET_NOT_CONFIGURED';

    record(
      'MAT-06',
      'Cron endpoint fails closed with 503 when CRON_SECRET is unset',
      mat06Pass,
      `post=${cronPost.status}/${cronPost.body?.error?.code}, get=${cronGet.status}/${cronGet.body?.error?.code}`
    );

    // ------------------------------------------------------------------------
    // MAT-07: Cross-Tenant /api/system-logs & /api/chat/status/:requestId Isolation
    // ------------------------------------------------------------------------
    const tenantA = `tenantA_isolation_${Date.now().toString(36)}_111111`;
    const tenantB = `tenantB_isolation_${Date.now().toString(36)}_222222`;
    const probeSlugB = `tenant-b-only-probe-${Date.now().toString(36)}`;

    await httpJson(baseUrl, `/api/${probeSlugB}`, {
      headers: { 'X-Vizra-Client-Id': tenantB },
    });

    const unauthSysLogs = await httpJson(baseUrl, '/api/system-logs');
    const badBearerSysLogs = await httpJson(baseUrl, '/api/system-logs', {
      headers: { Authorization: 'Bearer invalid.jwt.token' },
    });
    const sysLogsA = await httpJson(baseUrl, `/api/system-logs?search=${probeSlugB}`, {
      headers: { 'X-Vizra-Client-Id': tenantA },
    });
    const sysLogsB = await httpJson(baseUrl, `/api/system-logs?search=${probeSlugB}`, {
      headers: { 'X-Vizra-Client-Id': tenantB },
    });

    // Chat enqueue requires verified auth (401 when unauth), then status ownership & capability check
    const unauthEnqRes = await httpJson(baseUrl, '/api/chat/enqueue', {
      method: 'POST',
      headers: { 'X-Vizra-Client-Id': tenantA },
      body: {
        prompt: 'Security matrix unauth enqueue check',
        mode: 'fast',
      },
    });

    const hsSecret = `mat_jwt_${crypto.randomBytes(16).toString('hex')}`;
    const sbUrl = (getSupabaseServerUrl() || 'https://vuhgmnqwlysoeesuecfg.supabase.co').replace(/\/+$/, '');
    const signMatrixJwt = (uid: string, email: string) => {
      const nowSec = Math.floor(Date.now() / 1000);
      const h = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
      const p = Buffer.from(
        JSON.stringify({
          aud: 'authenticated',
          iss: `${sbUrl}/auth/v1`,
          sub: uid,
          email,
          email_verified: true,
          iat: nowSec,
          exp: nowSec + 3600,
        })
      ).toString('base64url');
      const sig = crypto.createHmac('sha256', hsSecret).update(`${h}.${p}`).digest('base64url');
      return `${h}.${p}.${sig}`;
    };

    const userAUid = `mat_user_a_${Date.now().toString(36)}`;
    const userBUid = `mat_user_b_${Date.now().toString(36)}`;
    const tokenA = signMatrixJwt(userAUid, 'matrix_a@vizra.test');
    const tokenB = signMatrixJwt(userBUid, 'matrix_b@vizra.test');

    setSupabaseJwtKeysOverrideForTests(null, hsSecret);
    setSupabaseAdminTestAdapter({
      getUserById: async (uid: string) => ({
        checkedViaAdminSdk: true,
        uid,
        email: uid === userAUid ? 'matrix_a@vizra.test' : 'matrix_b@vizra.test',
        emailVerified: true,
        disabled: false,
        providers: ['email'],
      }),
    });

    const enqRes = await httpJson(baseUrl, '/api/chat/enqueue', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: {
        prompt: 'Security matrix enqueue check',
        mode: 'fast',
      },
    });
    const enqReqId = enqRes.body?.requestId as string | undefined;
    const enqStatusToken =
      enqRes.headers.get('x-chat-status-token') || enqRes.body?.statusToken || '';

    let statusOwnerCode = 0;
    let statusCrossTenantCode = 0;
    let statusForgedCapCode = 0;
    let statusValidCapCode = 0;

    if (enqReqId) {
      const ownerRes = await httpJson(baseUrl, `/api/chat/status/${enqReqId}`, {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      const crossRes = await httpJson(baseUrl, `/api/chat/status/${enqReqId}`, {
        headers: { Authorization: `Bearer ${tokenB}` },
      });
      const forgedCapRes = await httpJson(baseUrl, `/api/chat/status/${enqReqId}`, {
        headers: {
          Authorization: `Bearer ${tokenB}`,
          'X-Chat-Status-Token': 'v1.Zm9yZ2Vk.Zm9yZ2Vk',
        },
      });
      const validCapRes = await httpJson(baseUrl, `/api/chat/status/${enqReqId}`, {
        headers: {
          Authorization: `Bearer ${tokenB}`,
          'X-Chat-Status-Token': enqStatusToken,
        },
      });
      statusOwnerCode = ownerRes.status;
      statusCrossTenantCode = crossRes.status;
      statusForgedCapCode = forgedCapRes.status;
      statusValidCapCode = validCapRes.status;
    }

    setSupabaseJwtKeysOverrideForTests(null, null);
    setSupabaseAdminTestAdapter(null);

    // Clean up synthetic test user ledger entry if created on disk
    const ledgerPath = path.resolve(process.cwd(), 'data/credit_ledger_store.json');
    if (fs.existsSync(ledgerPath)) {
      try {
        const rawLedger = JSON.parse(fs.readFileSync(ledgerPath, 'utf-8'));
        if (rawLedger && typeof rawLedger === 'object') {
          delete rawLedger[`uid:${userAUid}`];
          delete rawLedger[`uid:${userBUid}`];
          fs.writeFileSync(ledgerPath, JSON.stringify(rawLedger, null, 2), 'utf-8');
        }
      } catch {
        // Ignore cleanup errors
      }
    }

    const mat07Pass =
      unauthSysLogs.status === 401 &&
      badBearerSysLogs.status === 401 &&
      sysLogsA.status === 200 &&
      Array.isArray(sysLogsA.body?.logs) &&
      sysLogsA.body.logs.length === 0 &&
      sysLogsB.status === 200 &&
      Array.isArray(sysLogsB.body?.logs) &&
      sysLogsB.body.logs.length >= 1 &&
      unauthEnqRes.status === 401 &&
      enqRes.status === 202 &&
      Boolean(enqReqId) &&
      Boolean(enqStatusToken) &&
      statusOwnerCode === 200 &&
      statusCrossTenantCode === 404 &&
      statusForgedCapCode === 404 &&
      statusValidCapCode === 200;

    record(
      'MAT-07',
      'Cross-tenant system-logs & authenticated chat enqueue/status capability isolation verified',
      mat07Pass,
      `sysLogs(unauth=${unauthSysLogs.status}, A_sees_B=${sysLogsA.body?.logs?.length}, B_sees_B=${sysLogsB.body?.logs?.length}); chatStatus(unauthEnq=${unauthEnqRes.status}, enq=${enqRes.status}, owner=${statusOwnerCode}, cross=${statusCrossTenantCode}, forgedCap=${statusForgedCapCode}, validCap=${statusValidCapCode})`
    );

    // ------------------------------------------------------------------------
    // MAT-08: Firebase Admin Vercel Env Parsing & Client Auth / Hygiene Checks
    // ------------------------------------------------------------------------
    delete process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    process.env.FIREBASE_PROJECT_ID = 'nice-dolphin-n7c1c';
    process.env.FIREBASE_CLIENT_EMAIL = 'firebase-adminsdk-test@nice-dolphin-n7c1c.iam.gserviceaccount.com';
    process.env.FIREBASE_PRIVATE_KEY = '-----BEGIN PRIVATE KEY-----\\nMIIEVQIBADANBg==\\n-----END PRIVATE KEY-----\\n';
    const parsedSplit = parseConfiguredFirebaseServiceAccount();

    delete process.env.FIREBASE_CLIENT_EMAIL;
    delete process.env.FIREBASE_PRIVATE_KEY;
    const sampleSaJson = JSON.stringify({
      project_id: 'nice-dolphin-n7c1c',
      client_email: 'sa-b64@nice-dolphin-n7c1c.iam.gserviceaccount.com',
      private_key: '-----BEGIN PRIVATE KEY-----\nMIIEVQIBADANBg==\n-----END PRIVATE KEY-----\n',
    });
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON = Buffer.from(sampleSaJson, 'utf8').toString('base64');
    const parsedB64 = parseConfiguredFirebaseServiceAccount();

    const authContextSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/context/AuthContext.tsx'),
      'utf8'
    );
    const securitySrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/server/security.ts'),
      'utf8'
    );
    const vercelJsonSrc = fs.readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf8');
    const engageStoreRaw = fs.readFileSync(
      path.resolve(process.cwd(), 'data/vizra_engage_store.json'),
      'utf8'
    );
    const rulesMain = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
    const rulesDraft = fs.readFileSync(path.resolve(process.cwd(), 'DRAFT_firestore.rules'), 'utf8');

    const authContextHardened =
      !authContextSrc.includes('loadPersistedAuthSessionSnapshot') &&
      authContextSrc.includes('onAuthStateChange') &&
      authContextSrc.includes('supabaseLoginWithGitHub') &&
      authContextSrc.includes('purgeUserSessionStorage');
    const cspAllowsGoogleApis =
      securitySrc.includes('https://apis.google.com') &&
      vercelJsonSrc.includes('https://apis.google.com') &&
      securitySrc.includes('https://*.supabase.co') &&
      vercelJsonSrc.includes('https://*.supabase.co');
    const noPersonalEmailInEngageStore = !engageStoreRaw.includes('ritadevishahu1992@gmail.com');
    const rulesIdentical = rulesMain === rulesDraft;

    const mat08Pass =
      parsedSplit?.source === 'FIREBASE_CLIENT_EMAIL_PRIVATE_KEY' &&
      parsedSplit.privateKey.includes('\nMIIEVQIBADANBg==\n') &&
      parsedB64?.source === 'FIREBASE_SERVICE_ACCOUNT_JSON' &&
      parsedB64.clientEmail === 'sa-b64@nice-dolphin-n7c1c.iam.gserviceaccount.com' &&
      authContextHardened &&
      cspAllowsGoogleApis &&
      noPersonalEmailInEngageStore &&
      rulesIdentical;

    record(
      'MAT-08',
      'Firebase Admin Vercel service account parser, AuthContext flow, CSP & PII hygiene',
      mat08Pass,
      `splitEnv=${Boolean(parsedSplit)}, b64Env=${Boolean(parsedB64)}, authCtx=${authContextHardened}, csp=${cspAllowsGoogleApis}, cleanEngage=${noPersonalEmailInEngageStore}, rulesSync=${rulesIdentical}`
    );
  } finally {
    if (appServer) {
      await new Promise<void>((resolve) => appServer!.close(() => resolve()));
    }
    if (ssrfRedirectServer) {
      await new Promise<void>((resolve) => ssrfRedirectServer!.close(() => resolve()));
    }
    if (rateLimitTestServer) {
      await new Promise<void>((resolve) => rateLimitTestServer!.close(() => resolve()));
    }

    // Restore environment variables
    for (const [k, v] of Object.entries(envBackup)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }

  const passedCount = results.filter((r) => r.passed).length;
  console.log('\n========================================================================');
  console.log(`MATRIX RESULT: ${passedCount}/${results.length} CHECKS PASSED`);
  console.log('========================================================================');

  if (passedCount !== results.length) {
    process.exit(1);
  }
}

runMatrix().catch((err) => {
  console.error('Matrix verification crashed:', err);
  process.exit(1);
});
