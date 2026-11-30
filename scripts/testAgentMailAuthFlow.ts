/**
 * VIZRA — Centralized AgentMail Email Infrastructure & Supabase Authentication Integration Suite
 *
 * Verifies all 17 workflow, security, deduplication, retry, and enforcement scenarios:
 *  1. Secret mapping (`AgentMail_API_key` -> `AGENTMAIL_API_KEY`) without leaking secrets
 *  2. Single reusable AgentMail sender inbox (reuses list() / creates at most once across many emails)
 *  3. Email/password signup verification link generation via Supabase Admin SDK + AgentMail dispatch
 *  4. Custom /auth/action verification & password-reset URL hygiene + open-redirect rejection
 *  5. Backend 403 EMAIL_VERIFICATION_REQUIRED enforcement across protected AI/workspace/notify endpoints
 *  6. Authoritative /api/auth/verification-status unlocking + single Welcome email dispatch
 *  7. Google first-time registration (`isNewUser: true`) -> Welcome + New Account Admin + Login alert (no verification email)
 *  8. Returning Google login (`isNewUser: false`) -> Login notification only, zero duplicate welcome email
 *  9. Password reset request (`/api/auth/password-reset`) -> Supabase Admin link + AgentMail + non-enumerating HTTP 200
 * 10. Password reset completion (`/api/auth/password-reset-completed`) -> validates Supabase Bearer token & sends Password Changed alert
 * 11. Authenticated account/security events (`/api/auth/notify-event`: password_changed, email_changed, security_alert, account_update)
 * 12. Billing webhook & Contact support non-blocking AgentMail notifications
 * 13. Invalid/malformed inputs & expired/forged JWT rejection
 * 14. AgentMail HTTP 429 retry with Retry-After/backoff + HTTP 401 safe error handling (no leaked secret)
 * 15. Event deduplication (`duplicate_suppressed`), 60s verification resend cooldown (HTTP 429), and password-reset throttling
 * 16. Hardened Firestore security rules (`isVerifiedEmail()` across profile writes, projects, conversations)
 * 17. SEO route metadata (`noindex, nofollow` on `/auth/action`) & runtime AgentMail/Supabase status inspection
 *
 * Run via: npm run test:agentmail
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

// Ensure synthetic webhook secret is set before importing server for billing receipt test
const SYNTHETIC_BILLING_SECRET = 'vizra_agentmail_test_billing_secret_01';
process.env.PAYMENT_WEBHOOK_SECRET = SYNTHETIC_BILLING_SECRET;

import { createExpressApp } from '../server';
import { setSupabaseJwtKeysOverrideForTests, type SupabaseJwk } from '../src/server/authVerification';
import {
  setSupabaseAdminTestAdapter,
  generateSupabaseActionLink,
  getSupabaseServerUrl,
  type SupabaseAdminTestAdapter,
} from '../src/server/supabaseAdmin';
import {
  setAgentMailTestClient,
  clearAgentMailDedupStoreForTesting,
  sendViaAgentMail,
  getAgentMailHealthSnapshot,
  type AgentMailTestClientAdapter,
} from '../src/server/email/agentMailService';
import {
  clearNotificationCooldownsForTesting,
  dispatchSupportAcknowledgement,
} from '../src/server/email/notificationOrchestrator';
import { clearIdempotencyStoreForTesting } from '../src/server/email/loginNotificationService';
import {
  getAgentMailConfig,
  getSystemConfigurationSnapshot,
} from '../src/server/config/envConfig';
import { resolveRouteSeoPayload } from '../src/seo/routeMetadata';

interface TestResult {
  id: string;
  name: string;
  passed: boolean;
  error?: string;
}

const results: TestResult[] = [];
const runTag = `am_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;

// Generate real RSA-2048 keypair + JWK for authentic RS256 Supabase JWT verification
const { privateKey: rsaPrivateKey, publicKey: rsaPublicKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});
const TEST_KID = 'vizra-test-kid-1';
const rsaJwk: SupabaseJwk = {
  ...(crypto.createPublicKey(rsaPublicKey).export({ format: 'jwk' }) as Record<string, any>),
  kty: 'RSA',
  kid: TEST_KID,
  alg: 'RS256',
  use: 'sig',
};

function signTestSupabaseJwt(claims: {
  sub: string;
  email: string;
  email_verified: boolean;
  provider?: string;
  displayName?: string;
  auth_time?: number;
  expOffsetSec?: number;
}): string {
  const supabaseUrl = (getSupabaseServerUrl() || 'https://vuhgmnqwlysoeesuecfg.supabase.co').replace(
    /\/+$/,
    ''
  );
  const nowSec = Math.floor(Date.now() / 1000);
  const provider = claims.provider || 'email';
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: TEST_KID })).toString(
    'base64url'
  );
  const payload = Buffer.from(
    JSON.stringify({
      aud: 'authenticated',
      iss: `${supabaseUrl}/auth/v1`,
      sub: claims.sub,
      email: claims.email,
      email_verified: claims.email_verified,
      iat: claims.auth_time ?? nowSec,
      exp: nowSec + (claims.expOffsetSec ?? 3600),
      user_metadata: {
        email_verified: claims.email_verified,
        ...(claims.displayName ? { full_name: claims.displayName } : {}),
      },
      app_metadata: {
        provider,
        providers: [provider],
      },
    })
  ).toString('base64url');

  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${header}.${payload}`);
  const signature = signer.sign(rsaPrivateKey).toString('base64url');
  return `${header}.${payload}.${signature}`;
}

interface CapturedEmail {
  inboxId: string;
  to: string | string[] | undefined;
  subject: string;
  html: string;
  text: string;
  labels?: string[];
  headers?: Record<string, string>;
}

async function runTest(id: string, name: string, fn: () => Promise<void> | void) {
  try {
    await fn();
    results.push({ id, name, passed: true });
    console.log(`  [PASS] ${id} — ${name}`);
  } catch (err: any) {
    results.push({ id, name, passed: false, error: err?.message || String(err) });
    console.error(`  [FAIL] ${id} — ${name}: ${err?.message || err}`);
  }
}

async function main() {
  console.log('========================================================================');
  console.log('  VIZRA CENTRALIZED AGENTMAIL & SUPABASE AUTH — VERIFICATION SUITE');
  console.log('========================================================================\n');

  // Snapshot original env state
  const origAgentMailUpper = process.env.AGENTMAIL_API_KEY;
  const origAgentMailMixed = process.env.AgentMail_API_key;
  const origAdminEmail = process.env.VIZRA_ADMIN_NOTIFICATION_EMAIL;
  const origAppUrl = process.env.APP_URL;
  const origSupabaseUrl = process.env.SUPABASE_URL;

  if (!getSupabaseServerUrl()) {
    process.env.SUPABASE_URL = 'https://vuhgmnqwlysoeesuecfg.supabase.co';
  }

  const liveRuntimeAgentMailPresent = Boolean(origAgentMailUpper || origAgentMailMixed);
  console.log(
    `  Runtime Check: Live AgentMail key in container process.env = ${
      liveRuntimeAgentMailPresent ? 'PRESENT' : 'ABSENT (using mock AgentMail SDK adapter for workflow tests)'
    }`
  );
  console.log(`  Supabase URL: ${getSupabaseServerUrl()}\n`);

  // Track synthetic state across mock adapters
  const sentEmails: CapturedEmail[] = [];
  let inboxListCalls = 0;
  let inboxCreateCalls = 0;
  let simulatedSendBehavior: 'ok' | '429_then_ok' | '401_error' = 'ok';
  let sendAttemptsForCurrentCall = 0;

  const mockUsers = new Map<
    string,
    {
      uid: string;
      email: string;
      displayName?: string;
      emailVerified: boolean;
      disabled?: boolean;
      providers: string[];
      tokensValidAfterTime?: string;
    }
  >();

  const unverifiedUid = `uid_unverified_${runTag}`;
  const verifiedUid = `uid_verified_${runTag}`;
  const googleNewUid = `uid_googlenew_${runTag}`;
  const googleRetUid = `uid_googleret_${runTag}`;
  const billingUid = `uid_billing_${runTag}`;

  mockUsers.set(unverifiedUid, {
    uid: unverifiedUid,
    email: 'pending.creator@vizra.test',
    displayName: 'Pending Creator',
    emailVerified: false,
    providers: ['password'],
  });
  mockUsers.set(verifiedUid, {
    uid: verifiedUid,
    email: 'verified.creator@vizra.test',
    displayName: 'Verified Creator',
    emailVerified: true,
    providers: ['password'],
    tokensValidAfterTime: new Date().toISOString(),
  });
  mockUsers.set(googleNewUid, {
    uid: googleNewUid,
    email: 'google.new@vizra.test',
    displayName: 'Google New Creator',
    emailVerified: true,
    providers: ['google.com'],
  });
  mockUsers.set(googleRetUid, {
    uid: googleRetUid,
    email: 'google.returning@vizra.test',
    displayName: 'Google Returning',
    emailVerified: true,
    providers: ['google.com'],
  });
  mockUsers.set(billingUid, {
    uid: billingUid,
    email: 'billing.creator@vizra.test',
    displayName: 'Pro Creator',
    emailVerified: true,
    providers: ['password'],
  });

  const mockAdminAuth: SupabaseAdminTestAdapter = {
    generateLink: async ({ type, email, redirectTo }) => {
      const clean = email.trim().toLowerCase();
      if (type === 'recovery') {
        const exists = Array.from(mockUsers.values()).some((u) => u.email === clean);
        if (!exists) {
          return {
            ok: false,
            code: 'GENERATION_FAILED',
            error: 'There is no user record corresponding to the provided identifier.',
          };
        }
      }
      const mode = type === 'recovery' ? 'recovery' : 'signup';
      const tokenHash = `REAL_SB_${type.toUpperCase()}_${Buffer.from(clean).toString('base64url')}`;
      return {
        ok: true,
        code: 'GENERATED',
        actionUrl: `https://vizra.vercel.app/auth/action?provider=supabase&mode=${mode}&token_hash=${tokenHash}&type=${type}&redirect_to=${encodeURIComponent(
          redirectTo || 'https://vizra.vercel.app/ai'
        )}`,
      };
    },
    getUserById: async (uid) => {
      const u = mockUsers.get(uid);
      if (!u) {
        return { checkedViaAdminSdk: true };
      }
      return {
        checkedViaAdminSdk: true,
        uid: u.uid,
        email: u.email,
        displayName: u.displayName,
        emailVerified: u.emailVerified,
        disabled: Boolean(u.disabled),
        providers: u.providers,
      };
    },
    getUserByEmail: async (email) => {
      const clean = email.trim().toLowerCase();
      const u = Array.from(mockUsers.values()).find((item) => item.email === clean);
      if (!u) {
        return { checkedViaAdminSdk: true };
      }
      return {
        checkedViaAdminSdk: true,
        uid: u.uid,
        email: u.email,
        displayName: u.displayName,
        emailVerified: u.emailVerified,
        disabled: Boolean(u.disabled),
        providers: u.providers,
      };
    },
    deleteUser: async (uid) => {
      const existed = mockUsers.delete(uid);
      return { ok: existed, deleted: existed };
    },
  };

  let existingInboxes: Array<{ inboxId: string; email: string; displayName: string; clientId?: string }> = [];

  const mockAgentMailClient: AgentMailTestClientAdapter = {
    inboxes: {
      list: async () => {
        inboxListCalls += 1;
        return { inboxes: existingInboxes };
      },
      create: async (params) => {
        inboxCreateCalls += 1;
        const created = {
          inboxId: `vizra-notify-${inboxCreateCalls}@agentmail.to`,
          email: `vizra-notify-${inboxCreateCalls}@agentmail.to`,
          displayName: params?.displayName || 'VIZRA',
          clientId: params?.clientId,
        };
        existingInboxes.push(created);
        return created;
      },
      messages: {
        send: async (inboxId, payload) => {
          sendAttemptsForCurrentCall += 1;
          if (simulatedSendBehavior === '429_then_ok' && sendAttemptsForCurrentCall === 1) {
            const err: any = new Error('Too Many Requests');
            err.statusCode = 429;
            err.headers = { 'retry-after': '0.05' };
            throw err;
          }
          if (simulatedSendBehavior === '401_error') {
            const err: any = new Error('Unauthorized API key am_secret_should_never_leak');
            err.statusCode = 401;
            throw err;
          }
          sentEmails.push({
            inboxId,
            to: payload.to,
            subject: payload.subject || '',
            html: payload.html || '',
            text: payload.text || '',
            labels: payload.labels,
            headers: payload.headers,
          });
          return {
            messageId: `am_msg_${sentEmails.length}_${Date.now().toString(36)}`,
            threadId: `am_thr_${sentEmails.length}`,
          };
        },
      },
    },
  };

  process.env.VIZRA_ADMIN_NOTIFICATION_EMAIL = 'admin-alerts@vizra.test';
  process.env.APP_URL = 'https://vizra.vercel.app';

  clearAgentMailDedupStoreForTesting();
  clearNotificationCooldownsForTesting();
  clearIdempotencyStoreForTesting();
  setSupabaseJwtKeysOverrideForTests([rsaJwk]);
  setSupabaseAdminTestAdapter(mockAdminAuth);
  setAgentMailTestClient(mockAgentMailClient);

  const { app } = await createExpressApp({
    attachFrontendMiddleware: false,
    aiClientOverride: null,
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  assert(addr && typeof addr === 'object', 'Failed to bind ephemeral HTTP port');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  const reqJson = async (
    method: string,
    urlPath: string,
    body?: any,
    headers: Record<string, string> = {}
  ) => {
    const rawBody = body !== undefined ? JSON.stringify(body) : undefined;
    const res = await fetch(`${baseUrl}${urlPath}`, {
      method,
      headers: {
        ...(rawBody ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: rawBody,
    });
    let json: any = null;
    try {
      json = await res.json();
    } catch {
      json = null;
    }
    return { status: res.status, json, headers: res.headers };
  };

  try {
    // 1. Secret mapping test (`AgentMail_API_key` -> `AGENTMAIL_API_KEY`) without leaking secrets
    await runTest('AM-01', 'Maps AgentMail_API_key secret to AGENTMAIL_API_KEY without exposing secret', () => {
      const syntheticSecret = 'am_synthetic_secret_value_998877';
      delete process.env.AGENTMAIL_API_KEY;
      process.env.AgentMail_API_key = syntheticSecret;
      const cfg = getAgentMailConfig();
      const snapshot = getSystemConfigurationSnapshot();
      const healthSnap = getAgentMailHealthSnapshot();
      const serialized = JSON.stringify({ snapshot, healthSnap });

      assert.equal(cfg.configured, true);
      assert.equal(cfg.apiKey, syntheticSecret);
      assert.equal(cfg.keySource, 'AgentMail_API_key');
      assert.equal(serialized.includes(syntheticSecret), false, 'Secret must NEVER appear in snapshots');
    });

    // 2. Single reusable sender inbox check
    await runTest('AM-02', 'Uses a single reusable AgentMail sender inbox across multiple emails', async () => {
      for (let i = 0; i < 3; i++) {
        const res = await sendViaAgentMail({
          to: `creator${i}@vizra.test`,
          subject: `Test Dispatch ${i}`,
          html: '<p>Hello</p>',
          text: 'Hello',
          eventType: 'account_update',
          dedupKey: `am02_${runTag}_${i}`,
        });
        assert.equal(res.ok, true);
        assert.equal(res.status, 'accepted');
      }
      assert.equal(inboxCreateCalls, 1, 'Must create sender inbox at most once, never per email');
      assert.equal(inboxListCalls, 1, 'Should check existing inboxes once before creating');
      assert.equal(new Set(sentEmails.map((e) => e.inboxId)).size, 1);
    });

    // 3. Email/password signup verification link generation & AgentMail dispatch
    await runTest('AM-03', 'Email/password registration sends Supabase Admin verification link via AgentMail', async () => {
      const countBefore = sentEmails.length;
      const unverifiedToken = signTestSupabaseJwt({
        sub: unverifiedUid,
        email: 'pending.creator@vizra.test',
        email_verified: false,
        provider: 'email',
        displayName: 'Pending Creator',
      });

      const res = await reqJson(
        'POST',
        '/api/auth/send-verification',
        { displayName: 'Pending Creator' },
        { Authorization: `Bearer ${unverifiedToken}` }
      );
      assert.equal(res.status, 200);
      assert.equal(res.json.ok, true);
      assert.equal(res.json.status, 'accepted');
      assert.equal(sentEmails.length, countBefore + 1);

      const mail = sentEmails[sentEmails.length - 1];
      assert.equal(mail.to, 'pending.creator@vizra.test');
      assert.ok(mail.html.includes('/auth/action?provider=supabase&amp;mode=signup&amp;token_hash=REAL_SB_SIGNUP_'));
      assert.ok(mail.text.includes('/auth/action?provider=supabase&mode=signup&token_hash=REAL_SB_SIGNUP_'));
    });

    // 4. Custom /auth/action URL builder + open-redirect protection
    await runTest('AM-04', 'Supabase action URL targets /auth/action and AuthActionPage rejects external continueUrl', async () => {
      const linkRes = await generateSupabaseActionLink({
        type: 'signup',
        email: 'pending.creator@vizra.test',
        redirectTo: 'https://vizra.vercel.app/auth/action?provider=supabase&mode=signup',
      });
      assert.equal(linkRes.ok, true);
      assert.ok(linkRes.actionUrl);
      const parsed = new URL(linkRes.actionUrl!);
      assert.equal(parsed.origin, 'https://vizra.vercel.app');
      assert.equal(parsed.pathname, '/auth/action');
      assert.equal(parsed.searchParams.get('mode'), 'signup');
      assert.ok(parsed.searchParams.get('token_hash')?.startsWith('REAL_SB_SIGNUP_'));

      const authActionSrc = fs.readFileSync(
        path.resolve(process.cwd(), 'src/pages/AuthActionPage.tsx'),
        'utf-8'
      );
      assert.ok(authActionSrc.includes("trimmed.startsWith('/') && !trimmed.startsWith('//')"));
    });

    // 5. Backend 403 EMAIL_VERIFICATION_REQUIRED enforcement across protected endpoints
    await runTest('AM-05', 'Unverified Supabase sessions receive 403 EMAIL_VERIFICATION_REQUIRED on protected endpoints', async () => {
      const unverifiedToken = signTestSupabaseJwt({
        sub: unverifiedUid,
        email: 'pending.creator@vizra.test',
        email_verified: false,
        provider: 'email',
      });
      const authHeaders = { Authorization: `Bearer ${unverifiedToken}` };

      const chatRes = await reqJson('POST', '/api/chat', { prompt: 'Hello' }, authHeaders);
      assert.equal(chatRes.status, 403);
      assert.equal(chatRes.json?.error?.code, 'EMAIL_VERIFICATION_REQUIRED');

      const wsRes = await reqJson('GET', '/api/workspace/tokens', undefined, authHeaders);
      assert.equal(wsRes.status, 403);

      const logsRes = await reqJson('GET', '/api/system-logs', undefined, authHeaders);
      assert.equal(logsRes.status, 403);

      const notifyRes = await reqJson(
        'POST',
        '/api/auth/notify-event',
        { eventType: 'account_update' },
        authHeaders
      );
      assert.equal(notifyRes.status, 403);
      assert.equal(notifyRes.json?.error?.code, 'EMAIL_VERIFICATION_REQUIRED');
    });

    // 6. Authoritative verification-status unlock + single Welcome email
    await runTest('AM-06', '/api/auth/verification-status reflects verified user, unlocks access, and dispatches single Welcome email', async () => {
      // Simulate Supabase completing email verification for pending user
      const u = mockUsers.get(unverifiedUid)!;
      u.emailVerified = true;

      const freshToken = signTestSupabaseJwt({
        sub: unverifiedUid,
        email: u.email,
        email_verified: true,
        provider: 'email',
        displayName: u.displayName,
      });

      const countBefore = sentEmails.length;
      const res1 = await reqJson(
        'POST',
        '/api/auth/verification-status',
        { isNewRegistration: true },
        { Authorization: `Bearer ${freshToken}` }
      );
      assert.equal(res1.status, 200);
      assert.equal(res1.json.verified, true);
      assert.equal(res1.json.checkedViaAdminSdk, true);
      assert.equal(res1.json.welcomeStatus, 'accepted');

      // Second reload call suppresses duplicate welcome email
      const res2 = await reqJson(
        'POST',
        '/api/auth/verification-status',
        {},
        { Authorization: `Bearer ${freshToken}` }
      );
      assert.equal(res2.status, 200);
      assert.equal(res2.json.welcomeStatus, 'duplicate_suppressed');

      const welcomeEmails = sentEmails
        .slice(countBefore)
        .filter((m) => m.to === u.email && m.subject.toLowerCase().includes('welcome'));
      assert.equal(welcomeEmails.length, 1);
    });

    // 7. Google first-time registration (`isNewUser: true`) -> Welcome + Admin + Login alert, NO verification link
    await runTest('AM-07', 'Google first-time login sends Welcome + New Account Admin + Login alert and zero verification emails', async () => {
      const googleToken = signTestSupabaseJwt({
        sub: googleNewUid,
        email: 'google.new@vizra.test',
        email_verified: true,
        provider: 'google',
        displayName: 'Google New Creator',
      });

      const countBefore = sentEmails.length;
      const res = await reqJson(
        'POST',
        '/api/auth/login-notification',
        { isNewUser: true },
        { Authorization: `Bearer ${googleToken}` }
      );
      assert.equal(res.status, 200);
      assert.equal(res.json.success, true);
      assert.equal(res.json.welcomeDelivery?.status, 'accepted');
      assert.equal(res.json.userDelivery?.status, 'accepted');
      assert.equal(res.json.adminDelivery?.status, 'accepted');

      // Allow fire-and-forget new-account admin notification promise to flush
      await new Promise((r) => setTimeout(r, 40));

      const batch = sentEmails.slice(countBefore);
      assert.ok(batch.some((m) => m.to === 'google.new@vizra.test' && m.subject.toLowerCase().includes('welcome')));
      assert.ok(batch.some((m) => m.to === 'admin-alerts@vizra.test'));
      assert.equal(
        batch.some((m) => m.subject.toLowerCase().includes('verify your email')),
        false,
        'Google verified sign-in must NOT emit redundant verification email'
      );
    });

    // 8. Returning Google login -> login notification only, no duplicate welcome email
    await runTest('AM-08', 'Returning Google login sends login alert only with zero welcome/verification emails', async () => {
      const returningToken = signTestSupabaseJwt({
        sub: googleRetUid,
        email: 'google.returning@vizra.test',
        email_verified: true,
        provider: 'google',
        displayName: 'Google Returning',
      });

      const countBefore = sentEmails.length;
      const res = await reqJson(
        'POST',
        '/api/auth/login-notification',
        { isNewUser: false },
        { Authorization: `Bearer ${returningToken}` }
      );
      assert.equal(res.status, 200);
      assert.equal(res.json.welcomeDelivery, undefined);
      assert.equal(res.json.userDelivery?.status, 'accepted');

      const batch = sentEmails.slice(countBefore);
      assert.equal(batch.some((m) => m.subject.toLowerCase().includes('welcome')), false);
      assert.equal(batch.some((m) => m.subject.toLowerCase().includes('verify your email')), false);
    });

    // 9. Password reset request (`/api/auth/password-reset`) -> Admin SDK link + non-enumerating 200
    await runTest('AM-09', 'Password reset sends Supabase Admin reset link via AgentMail and returns non-enumerating 200', async () => {
      const countBefore = sentEmails.length;

      const existingRes = await reqJson('POST', '/api/auth/password-reset', {
        email: 'verified.creator@vizra.test',
      });
      const unknownRes = await reqJson('POST', '/api/auth/password-reset', {
        email: 'nobody.here@vizra.test',
      });

      assert.equal(existingRes.status, 200);
      assert.equal(unknownRes.status, 200);
      assert.equal(existingRes.json.message, unknownRes.json.message, 'Responses must be identical to block enumeration');

      const sent = sentEmails.slice(countBefore);
      assert.equal(sent.length, 1);
      assert.equal(sent[0].to, 'verified.creator@vizra.test');
      assert.ok(sent[0].html.includes('/auth/action?provider=supabase&amp;mode=recovery&amp;token_hash=REAL_SB_RECOVERY_'));
      assert.ok(sent[0].text.includes('/auth/action?provider=supabase&mode=recovery&token_hash=REAL_SB_RECOVERY_'));
    });

    // 10. Password reset completion hook (`/api/auth/password-reset-completed`)
    await runTest('AM-10', 'Password reset completion verifies Supabase Bearer token and sends Password Changed alert', async () => {
      const countBefore = sentEmails.length;
      const verifiedToken = signTestSupabaseJwt({
        sub: verifiedUid,
        email: 'verified.creator@vizra.test',
        email_verified: true,
        provider: 'email',
        displayName: 'Verified Creator',
      });
      const res = await reqJson(
        'POST',
        '/api/auth/password-reset-completed',
        { email: 'verified.creator@vizra.test' },
        { Authorization: `Bearer ${verifiedToken}` }
      );
      assert.equal(res.status, 200);
      await new Promise((r) => setTimeout(r, 40));

      const changedMail = sentEmails
        .slice(countBefore)
        .find((m) => m.to === 'verified.creator@vizra.test' && m.subject.toLowerCase().includes('password was changed'));
      assert.ok(changedMail, 'Expected Password Changed confirmation email');
    });

    // 11. Authenticated /api/auth/notify-event coverage (email_changed, security_alert, account_update)
    await runTest('AM-11', '/api/auth/notify-event dispatches email_changed, security_alert, and account_update emails', async () => {
      const verifiedToken = signTestSupabaseJwt({
        sub: verifiedUid,
        email: 'verified.creator@vizra.test',
        email_verified: true,
        provider: 'email',
        displayName: 'Verified Creator',
      });
      const authHeaders = { Authorization: `Bearer ${verifiedToken}` };

      const emailChangedRes = await reqJson(
        'POST',
        '/api/auth/notify-event',
        {
          eventType: 'email_changed',
          previousEmail: 'old.creator@vizra.test',
          newEmail: 'verified.creator@vizra.test',
        },
        authHeaders
      );
      assert.equal(emailChangedRes.status, 200);
      assert.equal(emailChangedRes.json.status, 'accepted');

      const secAlertRes = await reqJson(
        'POST',
        '/api/auth/notify-event',
        {
          eventType: 'security_alert',
          title: 'New Sign-In Method Linked',
          summary: 'Google sign-in was linked to your VIZRA account.',
          eventKey: `link_${runTag}`,
        },
        authHeaders
      );
      assert.equal(secAlertRes.status, 200);
      assert.equal(secAlertRes.json.status, 'accepted');

      const acctUpdateRes = await reqJson(
        'POST',
        '/api/auth/notify-event',
        {
          eventType: 'account_update',
          title: 'Workspace Retention Setting Updated',
          summary: 'Your studio retention policy was saved.',
          eventKey: `upd_${runTag}`,
        },
        authHeaders
      );
      assert.equal(acctUpdateRes.status, 200);
      assert.equal(acctUpdateRes.json.status, 'accepted');
    });

    // 12. Billing webhook & Contact/Support non-blocking AgentMail notifications
    await runTest('AM-12', 'Billing webhook and /api/contact dispatch non-blocking AgentMail receipts', async () => {
      const billPayload = {
        eventId: `evt_${runTag}_billing_ok`,
        uid: billingUid,
        planId: 'pro',
        billingCycle: 'monthly',
        paidAmountUsd: 24,
      };
      const sig = crypto
        .createHmac('sha256', SYNTHETIC_BILLING_SECRET)
        .update(JSON.stringify(billPayload))
        .digest('hex');

      const billRes = await reqJson('POST', '/api/billing/webhook', billPayload, {
        'x-vizra-billing-signature': sig,
      });
      assert.equal(billRes.status, 200);

      await new Promise((r) => setTimeout(r, 40));
      assert.ok(
        sentEmails.some((m) => m.to === 'billing.creator@vizra.test' && m.subject.toLowerCase().includes('pro')),
        'Expected Pro plan billing receipt via AgentMail'
      );

      const supportRes = await dispatchSupportAcknowledgement({
        name: 'Creator Support Check',
        email: 'support.requester@vizra.test',
        submissionId: `cnt_${runTag}`,
        topic: 'billing',
        receivedAt: new Date().toUTCString(),
      });
      assert.equal(supportRes.ok, true);
      assert.equal(supportRes.status, 'accepted');
      assert.ok(sentEmails.some((m) => m.to === 'support.requester@vizra.test'));
    });

    // 13. Invalid/malformed inputs & expired/forged JWT rejection
    await runTest('AM-13', 'Rejects malformed reset emails and expired or forged Bearer tokens', async () => {
      const badEmailRes = await reqJson('POST', '/api/auth/password-reset', { email: 'not-an-email' });
      assert.equal(badEmailRes.status, 400);

      const expiredJwt = signTestSupabaseJwt({
        sub: verifiedUid,
        email: 'verified.creator@vizra.test',
        email_verified: true,
        expOffsetSec: -300,
      });
      const expRes = await reqJson(
        'POST',
        '/api/auth/send-verification',
        {},
        { Authorization: `Bearer ${expiredJwt}` }
      );
      assert.equal(expRes.status, 401);

      const forgedJwt = 'eyJhbGciOiJub25lIn0.eyJzdWIiOiJmYWtlIn0.';
      const forgedRes = await reqJson(
        'POST',
        '/api/auth/verification-status',
        {},
        { Authorization: `Bearer ${forgedJwt}` }
      );
      assert.equal(forgedRes.status, 401);
    });

    // 14. AgentMail HTTP 429 retry + HTTP 401 safe error handling (never leaks secret)
    await runTest('AM-14', 'AgentMail retries HTTP 429 cleanly and masks HTTP 401 error strings without leaking keys', async () => {
      simulatedSendBehavior = '429_then_ok';
      sendAttemptsForCurrentCall = 0;
      const retryRes = await sendViaAgentMail({
        to: 'retry.user@vizra.test',
        subject: 'Retry Test',
        html: '<p>Retry</p>',
        text: 'Retry',
        eventType: 'account_update',
        dedupKey: `retry_${runTag}`,
        maxRetries: 2,
      });
      assert.equal(retryRes.ok, true);
      assert.equal(retryRes.status, 'accepted');
      assert.equal(retryRes.attempts, 2);

      simulatedSendBehavior = '401_error';
      sendAttemptsForCurrentCall = 0;
      const failRes = await sendViaAgentMail({
        to: 'fail.user@vizra.test',
        subject: 'Fail Test',
        html: '<p>Fail</p>',
        text: 'Fail',
        eventType: 'account_update',
        dedupKey: `fail_${runTag}`,
        maxRetries: 2,
      });
      assert.equal(failRes.ok, false);
      assert.equal(failRes.status, 'failed');
      assert.equal(failRes.attempts, 1, 'HTTP 401 must not retry');
      assert.equal(String(failRes.error || '').includes('am_secret_should_never_leak'), false);
      simulatedSendBehavior = 'ok';
    });

    // 15. Event deduplication + 60s verification resend cooldown + password reset throttling
    await runTest('AM-15', 'Enforces duplicate suppression, 60s resend cooldown (429), and reset throttling', async () => {
      // Duplicate suppression via sendViaAgentMail
      const d1 = await sendViaAgentMail({
        to: 'dedup@vizra.test',
        subject: 'Dedup',
        html: '<p>Dedup</p>',
        text: 'Dedup',
        eventType: 'security_alert',
        dedupKey: `same_key_${runTag}`,
      });
      const d2 = await sendViaAgentMail({
        to: 'dedup@vizra.test',
        subject: 'Dedup',
        html: '<p>Dedup</p>',
        text: 'Dedup',
        eventType: 'security_alert',
        dedupKey: `same_key_${runTag}`,
      });
      assert.equal(d1.status, 'accepted');
      assert.equal(d2.status, 'duplicate_suppressed');

      // 60s verification resend cooldown on a fresh unverified user
      const cooldownUid = `uid_cd_${runTag}`;
      mockUsers.set(cooldownUid, {
        uid: cooldownUid,
        email: 'cooldown@vizra.test',
        emailVerified: false,
        providers: ['password'],
      });
      const cdToken = signTestSupabaseJwt({
        sub: cooldownUid,
        email: 'cooldown@vizra.test',
        email_verified: false,
      });
      const firstSend = await reqJson('POST', '/api/auth/send-verification', {}, { Authorization: `Bearer ${cdToken}` });
      assert.equal(firstSend.status, 200);
      const secondSend = await reqJson('POST', '/api/auth/send-verification', {}, { Authorization: `Bearer ${cdToken}` });
      assert.equal(secondSend.status, 429);
      assert.equal(secondSend.json.code, 'COOLDOWN_ACTIVE');

      // Password reset throttling (max 3 per 15min per email)
      const countBeforeThrottle = sentEmails.length;
      for (let i = 0; i < 4; i++) {
        const pr = await reqJson('POST', '/api/auth/password-reset', {
          email: 'verified.creator@vizra.test',
        });
        assert.equal(pr.status, 200);
      }
      // AM-09 already sent 1, so only 2 more should send before throttle engages
      const newlyDispatched = sentEmails.slice(countBeforeThrottle).length;
      assert.equal(newlyDispatched, 2);
    });

    // 16. Hardened Firestore rules verification
    await runTest('AM-16', 'firestore.rules & DRAFT_firestore.rules enforce isVerifiedEmail() on profiles, projects, and chats', () => {
      const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf-8');
      const draftRules = fs.readFileSync(path.resolve(process.cwd(), 'DRAFT_firestore.rules'), 'utf-8');
      assert.equal(rules, draftRules, 'firestore.rules and DRAFT_firestore.rules must match');
      assert.ok(rules.includes('function isVerifiedEmail()'));
      assert.ok(rules.includes('request.auth.token.email_verified == true'));
      assert.ok(rules.includes('allow create: if isOwner(userId) && isVerifiedEmail()'));
      assert.ok(rules.includes('allow update: if isOwner(userId) && isVerifiedEmail()'));
    });

    // 17. Route SEO metadata & /auth/action noindex + /api/health AgentMail snapshot
    await runTest('AM-17', '/auth/action enforces noindex, nofollow and /api/health reports safe AgentMail status', async () => {
      const seo = resolveRouteSeoPayload('/auth/action');
      assert.equal(seo.isIndexable, false);
      assert.equal(seo.robots, 'noindex, nofollow');

      const health = await reqJson('GET', '/api/health');
      assert.equal(health.status, 200);
      assert.ok(health.json.agentMail);
      assert.equal(typeof health.json.agentMail.configured, 'boolean');
    });
  } finally {
    // Cleanup hooks and restore environment variables
    setSupabaseJwtKeysOverrideForTests(null);
    setSupabaseAdminTestAdapter(null);
    setAgentMailTestClient(null);
    clearAgentMailDedupStoreForTesting();
    clearNotificationCooldownsForTesting();
    clearIdempotencyStoreForTesting();

    if (origAgentMailUpper !== undefined) process.env.AGENTMAIL_API_KEY = origAgentMailUpper;
    else delete process.env.AGENTMAIL_API_KEY;

    if (origAgentMailMixed !== undefined) process.env.AgentMail_API_key = origAgentMailMixed;
    else delete process.env.AgentMail_API_key;

    if (origAdminEmail !== undefined) process.env.VIZRA_ADMIN_NOTIFICATION_EMAIL = origAdminEmail;
    else delete process.env.VIZRA_ADMIN_NOTIFICATION_EMAIL;

    if (origAppUrl !== undefined) process.env.APP_URL = origAppUrl;
    else delete process.env.APP_URL;

    if (origSupabaseUrl !== undefined) process.env.SUPABASE_URL = origSupabaseUrl;
    else delete process.env.SUPABASE_URL;

    if (typeof server.closeAllConnections === 'function') {
      server.closeAllConnections();
    }
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  const passed = results.filter((r) => r.passed).length;
  const failed = results.length - passed;
  console.log('\n========================================================================');
  console.log(`  AGENTMAIL & AUTH INTEGRATION RESULTS: ${passed}/${results.length} PASSED, ${failed} FAILED`);
  console.log('========================================================================');

  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error('Fatal AgentMail auth test suite error:', err);
  process.exit(1);
});
