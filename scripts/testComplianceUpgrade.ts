import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  isAdEligibleRoute,
  MONETAG_TAG_CONFIGS,
  syncAdvertisingAndConsentRuntime,
  type AdConsentSnapshot,
} from '../src/utils/adConsentController';
import { LEGAL_DOCUMENTS, LEGAL_POLICY_VERSION, LEGAL_LAST_UPDATED } from '../src/data/legalDocuments';
import {
  CURRENT_CONSENT_VERSION,
  CURRENT_POLICY_VERSION,
  isValidConsentAction,
  normalizeConsentSource,
} from '../src/server/consent/consentService';

const ROOT = process.cwd();
const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';

let passed = 0;
let failed = 0;

async function check(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    passed++;
    console.log(`  [PASS] ${name}`);
  } catch (err: any) {
    failed++;
    console.error(`  [FAIL] ${name}: ${err?.message || err}`);
  }
}

async function run() {
  console.log('\n=== VIZRA Legal, Privacy & Advertising Compliance Verification ===\n');

  // 1. Legal Documents Inventory & Honest Disclosures
  await check('All 7 legal documents exist with required metadata and zero bracketed placeholders', () => {
    const requiredKeys = [
      'privacy',
      'terms',
      'cookies',
      'advertising',
      'ai-disclaimer',
      'acceptable-use',
      'data-deletion',
    ] as const;

    assert.equal(LEGAL_POLICY_VERSION, '2026-11-29');
    assert.equal(LEGAL_LAST_UPDATED, 'November 29, 2026');

    for (const key of requiredKeys) {
      const doc = LEGAL_DOCUMENTS[key];
      assert.ok(doc, `Missing legal document: ${key}`);
      assert.ok(doc.sections.length >= 5, `Document ${key} has too few sections (${doc.sections.length})`);

      const serialized = JSON.stringify(doc);
      assert.ok(
        !serialized.includes('[External Configuration Required'),
        `Found placeholder bracket string in ${key}`
      );
      assert.ok(
        !serialized.includes('TODO'),
        `Found TODO string in ${key}`
      );
      assert.ok(
        !serialized.includes('TBD'),
        `Found TBD string in ${key}`
      );
      assert.ok(
        !serialized.includes('AdSense is currently approved'),
        `Found inaccurate AdSense approval claim in ${key}`
      );
    }

    // Verify Monetag active & AdSense pending distinction in Privacy, Cookies, and Advertising Disclosure
    for (const key of ['privacy', 'cookies', 'advertising'] as const) {
      const text = JSON.stringify(LEGAL_DOCUMENTS[key]).toLowerCase();
      assert.ok(text.includes('monetag'), `${key} must disclose Monetag`);
      assert.ok(text.includes('google adsense'), `${key} must mention Google AdSense`);
      assert.ok(
        text.includes('pending approval') || text.includes('pending'),
        `${key} must explicitly mark Google AdSense as pending approval`
      );
    }
  });

  // 2. index.html Check: Zero Unconditional Monetag Scripts + Consent Mode v2 Default Denied
  await check('index.html has zero unconditional Monetag tags and initializes Google Consent Mode v2 denied defaults', () => {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    assert.ok(!html.includes('al5sm.com/tag.min.js'), 'index.html must not unconditionally load al5sm.com Monetag tag');
    assert.ok(!html.includes('nap5k.com/tag.min.js'), 'index.html must not unconditionally load nap5k.com Monetag tag');
    assert.ok(!html.includes('quge5.com/88/tag.min.js'), 'index.html must not unconditionally load quge5.com Monetag tag');

    assert.ok(html.includes("gtag('consent', 'default'"), 'index.html must declare Google Consent Mode v2 defaults');
    assert.ok(html.includes("ad_storage: 'denied'"), 'Default ad_storage must be denied');
    assert.ok(html.includes("ad_user_data: 'denied'"), 'Default ad_user_data must be denied');
    assert.ok(html.includes("ad_personalization: 'denied'"), 'Default ad_personalization must be denied');
    assert.ok(html.includes("analytics_storage: 'denied'"), 'Default analytics_storage must be denied');
  });

  // 3. Prerendered Dist Files Check: All 7 Legal Routes + AdSense Exclusion on Legal/Private/Contact Routes
  await check('Prerendered HTML exists for all 7 legal routes with canonical URLs and zero AdSense/Monetag scripts', () => {
    const legalSlugs = [
      'privacy-policy',
      'terms-and-conditions',
      'cookie-policy',
      'advertising-disclosure',
      'ai-disclaimer',
      'acceptable-use-policy',
      'data-deletion',
    ];

    for (const slug of legalSlugs) {
      const filePath = path.join(ROOT, 'dist', slug, 'index.html');
      assert.ok(fs.existsSync(filePath), `Missing prerendered HTML: dist/${slug}/index.html`);
      const html = fs.readFileSync(filePath, 'utf8');
      assert.ok(
        html.includes(`https://vizra.vercel.app/${slug}`),
        `dist/${slug}/index.html missing canonical URL`
      );
      assert.ok(
        !html.includes('pagead2.googlesyndication.com/pagead/js/adsbygoogle.js'),
        `dist/${slug}/index.html must NOT include Google AdSense script on legal pages`
      );
      assert.ok(!html.includes('al5sm.com'), `dist/${slug}/index.html must NOT include Monetag`);
      assert.ok(!html.includes('nap5k.com'), `dist/${slug}/index.html must NOT include Monetag`);
      assert.ok(!html.includes('quge5.com'), `dist/${slug}/index.html must NOT include Monetag`);
    }

    // Private/form routes must exclude AdSense
    for (const excludedSlug of ['ai', 'settings', 'contact', 'workspace', 'history', 'seo-diagnostics']) {
      const filePath = path.join(ROOT, 'dist', excludedSlug, 'index.html');
      assert.ok(fs.existsSync(filePath), `Missing prerendered HTML: dist/${excludedSlug}/index.html`);
      const html = fs.readFileSync(filePath, 'utf8');
      assert.ok(
        !html.includes('pagead2.googlesyndication.com/pagead/js/adsbygoogle.js'),
        `dist/${excludedSlug}/index.html must NOT include Google AdSense script`
      );
    }

    // Public eligible routes keep AdSense account meta + Consent Mode v2 default denied verification head
    // (with pauseAdRequests = 1 and requestNonPersonalizedAds = 1) and zero Monetag script tags
    const homeHtml = fs.readFileSync(path.join(ROOT, 'dist', 'index.html'), 'utf8');
    assert.ok(
      homeHtml.includes('ca-pub-2808034055890408') &&
        homeHtml.includes('google-adsense-account'),
      'dist/index.html must keep AdSense account meta verification tag for site review'
    );
    assert.ok(
      homeHtml.includes('pauseAdRequests = 1') && homeHtml.includes("ad_storage: 'denied'"),
      'dist/index.html must keep Consent Mode v2 denied defaults & pauseAdRequests=1'
    );
    assert.ok(!homeHtml.includes('al5sm.com') && !homeHtml.includes('nap5k.com') && !homeHtml.includes('quge5.com'),
      'dist/index.html must not embed active Monetag tags');
  });

  // 4. Service Worker, ads.txt, robots.txt, Sitemaps, vercel.json Verification
  await check('Monetag sw.js paused cleanly, AdSense ads.txt, robots.txt, sitemaps/pages.xml, and vercel.json are properly configured', () => {
    const swRoot = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    const swPublic = fs.readFileSync(path.join(ROOT, 'public', 'sw.js'), 'utf8');
    assert.ok(swRoot.includes('12381006'), 'Root sw.js must preserve Monetag zoneId 12381006 in config/comments');
    assert.ok(swPublic.includes('12381006'), 'public/sw.js must preserve Monetag zoneId 12381006 in config/comments');
    assert.ok(!/^\s*importScripts\(/m.test(swPublic), 'public/sw.js must have active importScripts paused during AdSense review');

    const adsTxt = fs.readFileSync(path.join(ROOT, 'public', 'ads.txt'), 'utf8');
    assert.ok(adsTxt.includes('pub-2808034055890408'), 'public/ads.txt must contain AdSense publisher entry');

    const robots = fs.readFileSync(path.join(ROOT, 'public', 'robots.txt'), 'utf8');
    const pagesSitemap = fs.readFileSync(path.join(ROOT, 'public', 'sitemaps', 'pages.xml'), 'utf8');
    const vercelConfig = fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8');

    for (const slug of [
      'privacy-policy',
      'terms-and-conditions',
      'cookie-policy',
      'advertising-disclosure',
      'ai-disclaimer',
      'acceptable-use-policy',
      'data-deletion',
      'editorial-policy',
      'authors',
    ]) {
      assert.ok(robots.includes(`Allow: /${slug}`), `robots.txt missing Allow: /${slug}`);
      assert.ok(pagesSitemap.includes(`https://vizra.vercel.app/${slug}</loc>`), `sitemaps/pages.xml missing /${slug}`);
      assert.ok(vercelConfig.includes(slug), `vercel.json missing rewrite for ${slug}`);
    }
  });

  // 5. Ad Consent Controller Unit Logic (Route Gating, Monetag Pause & Child-Safety Suppression)
  await check('adConsentController enforces route eligibility, Monetag AdSense review pause, and child-safety suppression', () => {
    assert.equal(isAdEligibleRoute('/'), true);
    assert.equal(isAdEligibleRoute('/blog'), true);
    assert.equal(isAdEligibleRoute('/blog/how-to-prompt'), true);
    assert.equal(isAdEligibleRoute('/features'), true);
    assert.equal(isAdEligibleRoute('/free-ai-prompt-optimizer'), true);
    assert.equal(isAdEligibleRoute('/editorial-policy'), true);
    assert.equal(isAdEligibleRoute('/authors'), true);

    assert.equal(isAdEligibleRoute('/ai'), false);
    assert.equal(isAdEligibleRoute('/workspace'), false);
    assert.equal(isAdEligibleRoute('/history'), false);
    assert.equal(isAdEligibleRoute('/settings'), false);
    assert.equal(isAdEligibleRoute('/parental-consent'), false);
    assert.equal(isAdEligibleRoute('/auth/action'), false);
    assert.equal(isAdEligibleRoute('/contact'), false);
    assert.equal(isAdEligibleRoute('/privacy-policy'), false);
    assert.equal(isAdEligibleRoute('/terms-and-conditions'), false);
    assert.equal(isAdEligibleRoute('/cookie-policy'), false);
    assert.equal(isAdEligibleRoute('/advertising-disclosure'), false);
    assert.equal(isAdEligibleRoute('/ai-disclaimer'), false);
    assert.equal(isAdEligibleRoute('/acceptable-use-policy'), false);
    assert.equal(isAdEligibleRoute('/data-deletion'), false);

    assert.equal(MONETAG_TAG_CONFIGS.length, 3);

    const deniedState: AdConsentSnapshot = {
      functional: false,
      analytics: false,
      marketing: false,
      advertising: false,
    };
    const grantedState: AdConsentSnapshot = {
      functional: true,
      analytics: true,
      marketing: true,
      advertising: true,
    };

    const resDenied = syncAdvertisingAndConsentRuntime({
      pathname: '/',
      consent: deniedState,
      isMinorOrYouth: false,
    });
    assert.equal(resDenied.monetagActive, false);
    assert.equal(resDenied.advertisingConsentGranted, false);

    const resGrantedPaused = syncAdvertisingAndConsentRuntime({
      pathname: '/',
      consent: grantedState,
      isMinorOrYouth: false,
    });
    assert.equal(resGrantedPaused.monetagActive, false, 'Monetag must stay paused during AdSense review even when consent is granted');

    const resMinor = syncAdvertisingAndConsentRuntime({
      pathname: '/',
      consent: grantedState,
      isMinorOrYouth: true,
    });
    assert.equal(resMinor.monetagActive, false, 'Minor/youth must suppress Monetag even if advertising=true');
    assert.equal(resMinor.isMinorOrYouth, true);

    const resPrivate = syncAdvertisingAndConsentRuntime({
      pathname: '/ai',
      consent: grantedState,
      isMinorOrYouth: false,
    });
    assert.equal(resPrivate.monetagActive, false, '/ai must suppress Monetag');
    assert.equal(resPrivate.routeEligible, false);

    const resLegal = syncAdvertisingAndConsentRuntime({
      pathname: '/privacy-policy',
      consent: grantedState,
      isMinorOrYouth: false,
    });
    assert.equal(resLegal.monetagActive, false, 'Legal routes must suppress Monetag');
    assert.equal(resLegal.routeEligible, false);
  });

  // 6. Firestore Rules Parity & Privacy Preferences Hardening
  await check('firestore.rules matches DRAFT_firestore.rules and enforces owner-only privacy_preferences', () => {
    const rules = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8');
    const draft = fs.readFileSync(path.join(ROOT, 'DRAFT_firestore.rules'), 'utf8');
    assert.equal(rules, draft, 'firestore.rules and DRAFT_firestore.rules must stay identical');
    assert.ok(rules.includes('match /privacy_preferences/{prefId}'), 'Missing privacy_preferences rules match');
    assert.ok(rules.includes('function isValidPrivacyPreferences(data)'), 'Missing isValidPrivacyPreferences validator');
    assert.ok(rules.includes("prefId == 'cookie_consent'"), 'Must restrict prefId to cookie_consent');
    assert.ok(rules.includes('allow list: if false;'), 'Must forbid collection listing on privacy_preferences');

    const blueprint = JSON.parse(fs.readFileSync(path.join(ROOT, 'firebase-blueprint.json'), 'utf8'));
    assert.ok(blueprint.entities.PrivacyPreferences, 'firebase-blueprint.json missing PrivacyPreferences entity');
    assert.ok(
      blueprint.firestore['/users/{userId}/privacy_preferences/{prefId}'],
      'firebase-blueprint.json missing privacy_preferences collection path'
    );
  });

  // 7. Consent Service v2.0 Config & Action Validation
  await check('Consent service v2.0 validates REJECT_NON_ESSENTIAL and new legal sources', () => {
    assert.equal(CURRENT_CONSENT_VERSION, '2.0');
    assert.equal(CURRENT_POLICY_VERSION, '2026-11-29');
    assert.equal(isValidConsentAction('REJECT_NON_ESSENTIAL'), true);
    assert.equal(isValidConsentAction('ACCEPT_ALL'), true);
    assert.equal(isValidConsentAction('WITHDRAW'), true);
    assert.equal(normalizeConsentSource('Omnia Workspace'), 'Omnia Workspace');
    assert.equal(normalizeConsentSource('Advertising Disclosure'), 'Advertising Disclosure');
  });

  // 8. Live Dev Server HTTP Verification
  let serverReachable = false;
  try {
    const ping = await fetch(`${BASE_URL}/api/privacy/consent-config`);
    serverReachable = ping.ok;
  } catch {
    serverReachable = false;
  }

  if (serverReachable) {
    await check('Live GET /api/privacy/consent-config returns v2.0 / 2026-11-29 with necessary, functional, analytics, advertising categories', async () => {
      const res = await fetch(`${BASE_URL}/api/privacy/consent-config`);
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.consentVersion, '2.0');
      assert.equal(data.policyVersion, '2026-11-29');
      assert.equal(data.categories.necessary.required, true);
      assert.equal(data.categories.functional.default, false);
      assert.equal(data.categories.analytics.default, false);
      assert.equal(data.categories.advertising.default, false);
    });

    await check('Live POST /api/privacy/consent supports ACCEPT_ALL, REJECT_NON_ESSENTIAL, CUSTOMIZE, WITHDRAW + IDOR protection', async () => {
      const testConsentId = `vizra-test-compliance-${Date.now()}`;
      // Reject Non-Essential
      const rejectRes = await fetch(`${BASE_URL}/api/privacy/consent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          consentId: testConsentId,
          action: 'REJECT_NON_ESSENTIAL',
          source: 'Banner',
          functional: false,
          analytics: false,
          marketing: false,
          advertising: false,
          policyVersion: '2026-11-29',
          consentVersion: '2.0',
        }),
      });
      assert.equal(rejectRes.status, 200);
      const rejectBody = await rejectRes.json();
      assert.equal(rejectBody.record.consentId, testConsentId);
      assert.ok(rejectBody.capabilityToken);
      assert.equal(rejectBody.record.advertising, false);
      assert.equal(rejectBody.record.marketing, false);

      // IDOR check: GET without capability token must be rejected (403)
      const idorRes = await fetch(`${BASE_URL}/api/privacy/consent/${testConsentId}`);
      assert.equal(idorRes.status, 403, 'Unauthorized GET without capability token must fail with 403');

      // Authorized GET with capability token must succeed (200)
      const authGetRes = await fetch(`${BASE_URL}/api/privacy/consent/${testConsentId}`, {
        headers: { 'X-Consent-Capability': rejectBody.capabilityToken },
      });
      assert.equal(authGetRes.status, 200);
      const authGetBody = await authGetRes.json();
      assert.equal(authGetBody.record.consentId, testConsentId);

      // Accept All
      const acceptRes = await fetch(`${BASE_URL}/api/privacy/consent`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Consent-Capability': rejectBody.capabilityToken,
        },
        body: JSON.stringify({
          consentId: testConsentId,
          action: 'ACCEPT_ALL',
          source: 'Omnia Workspace',
          functional: true,
          analytics: true,
          marketing: true,
          advertising: true,
          policyVersion: '2026-11-29',
          consentVersion: '2.0',
        }),
      });
      assert.equal(acceptRes.status, 200);
      const acceptBody = await acceptRes.json();
      assert.equal(acceptBody.record.advertising, true);
      assert.equal(acceptBody.record.marketing, true);

      // Withdraw consent
      const withdrawRes = await fetch(`${BASE_URL}/api/privacy/consent`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Consent-Capability': rejectBody.capabilityToken,
        },
        body: JSON.stringify({
          consentId: testConsentId,
          action: 'WITHDRAW',
          source: 'Cookie Policy',
          functional: false,
          analytics: false,
          marketing: false,
          advertising: false,
          policyVersion: '2026-11-29',
          consentVersion: '2.0',
        }),
      });
      assert.equal(withdrawRes.status, 200);
      const withdrawBody = await withdrawRes.json();
      assert.equal(withdrawBody.record.action, 'WITHDRAW');
      assert.equal(withdrawBody.record.advertising, false);
      assert.equal(withdrawBody.record.analytics, false);
      assert.equal(withdrawBody.record.functional, false);
    });

    await check('Live legal routes and compliance files return HTTP 200', async () => {
      const paths = [
        '/privacy-policy',
        '/terms-and-conditions',
        '/cookie-policy',
        '/advertising-disclosure',
        '/ai-disclaimer',
        '/acceptable-use-policy',
        '/data-deletion',
        '/ads.txt',
        '/robots.txt',
        '/sw.js',
        '/sitemap.xml',
        '/sitemaps/pages.xml',
      ];
      for (const p of paths) {
        const res = await fetch(`${BASE_URL}${p}`);
        assert.equal(res.status, 200, `Expected HTTP 200 for ${p}, got ${res.status}`);
      }
    });

    await check('Live DELETE /api/account/data enforces authentication (returns 401 without token)', async () => {
      const res = await fetch(`${BASE_URL}/api/account/data`, { method: 'DELETE' });
      assert.equal(res.status, 401, 'DELETE /api/account/data must reject unauthenticated calls with 401');
    });
  } else {
    console.warn('  [WARN] Local dev server not reachable at ' + BASE_URL + ' — skipped live HTTP checks');
  }

  console.log(`\nSummary: ${passed} passed, ${failed} failed\n`);
  if (failed > 0) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error('Compliance verification crashed:', err);
  process.exit(1);
});
