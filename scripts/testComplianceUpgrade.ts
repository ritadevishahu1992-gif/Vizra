import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ADSENSE_CLIENT_ID,
  GTM_CONTAINER_ID,
  isAdEligibleRoute,
  emitConsentAwarePageView,
  syncAdvertisingAndConsentRuntime,
  type AdConsentSnapshot,
} from '../src/utils/adConsentController';
import {
  LEGAL_DOCUMENTS,
  LEGAL_DOC_LIST,
  LEGAL_POLICY_VERSION,
  LEGAL_LAST_UPDATED,
} from '../src/data/legalDocuments';
import {
  CONSENT_RETENTION_DAYS,
  CURRENT_CONSENT_INTERFACE_VERSION,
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

interface FakeElement {
  tagName: string;
  id: string;
  src: string;
  async: boolean;
  crossOrigin: string;
  attributes: Record<string, string>;
  parentNode: FakeContainer | null;
  setAttribute(name: string, value: string): void;
  getAttribute(name: string): string | null;
  remove(): void;
}

interface FakeContainer {
  children: FakeElement[];
  appendChild(el: FakeElement): FakeElement;
  removeChild(el: FakeElement): FakeElement;
}

function createFakeDomEnvironment() {
  const allElements: FakeElement[] = [];

  const makeContainer = (): FakeContainer => {
    const container: FakeContainer = {
      children: [],
      appendChild(el) {
        el.parentNode = container;
        container.children.push(el);
        allElements.push(el);
        return el;
      },
      removeChild(el) {
        container.children = container.children.filter((c) => c !== el);
        const idx = allElements.indexOf(el);
        if (idx >= 0) allElements.splice(idx, 1);
        el.parentNode = null;
        return el;
      },
    };
    return container;
  };

  const head = makeContainer();
  const body = makeContainer();

  const createElement = (tag: string): FakeElement => {
    const el: FakeElement = {
      tagName: tag.toUpperCase(),
      id: '',
      src: '',
      async: false,
      crossOrigin: '',
      attributes: {},
      parentNode: null,
      setAttribute(name: string, value: string) {
        this.attributes[name] = String(value);
        if (name === 'id') this.id = String(value);
        if (name === 'src') this.src = String(value);
      },
      getAttribute(name: string) {
        if (name === 'id') return this.id || null;
        if (name === 'src') return this.src || null;
        return this.attributes[name] ?? null;
      },
      remove() {
        if (this.parentNode) {
          this.parentNode.removeChild(this);
        }
      },
    };
    return el;
  };

  const matchSelector = (el: FakeElement, selector: string): boolean => {
    if (selector.startsWith('#')) {
      return el.id === selector.slice(1);
    }
    if (/^[a-z]+$/i.test(selector)) {
      return el.tagName === selector.toUpperCase();
    }
    if (selector.startsWith('.')) {
      const cls = selector.slice(1);
      return (el.getAttribute('class') || '').split(/\s+/).includes(cls);
    }
    const tagClass = selector.match(/^([a-z]+)\.([a-z0-9_-]+)$/i);
    if (tagClass) {
      const [, tag, cls] = tagClass;
      return (
        el.tagName === tag.toUpperCase() &&
        (el.getAttribute('class') || '').split(/\s+/).includes(cls)
      );
    }
    const attrStarts = selector.match(/^([a-z]+)?\[([^=^\]*]+)\^="([^"]+)"\]$/i);
    if (attrStarts) {
      const [, tag, attr, val] = attrStarts;
      if (tag && el.tagName !== tag.toUpperCase()) return false;
      return (el.getAttribute(attr) || '').startsWith(val);
    }
    const attrContains = selector.match(/^([a-z]+)?\[([^=*\]]+)\*="([^"]+)"\]$/i);
    if (attrContains) {
      const [, tag, attr, val] = attrContains;
      if (tag && el.tagName !== tag.toUpperCase()) return false;
      return (el.getAttribute(attr) || '').includes(val);
    }
    const attrEq = selector.match(/^([a-z]+)?\[([^=*\]]+)="([^"]+)"\]$/i);
    if (attrEq) {
      const [, tag, attr, val] = attrEq;
      if (tag && el.tagName !== tag.toUpperCase()) return false;
      return el.getAttribute(attr) === val;
    }
    const attrExists = selector.match(/^([a-z]+)?\[([^=*\]]+)\]$/i);
    if (attrExists) {
      const [, tag, attr] = attrExists;
      if (tag && el.tagName !== tag.toUpperCase()) return false;
      return el.getAttribute(attr) !== null;
    }
    return false;
  };

  const querySelectorAll = (selector: string): FakeElement[] => {
    const parts = selector.split(',').map((s) => s.trim()).filter(Boolean);
    return allElements.filter((el) => parts.some((part) => matchSelector(el, part)));
  };

  const fakeDocument: any = {
    head,
    body,
    title: 'VIZRA Test',
    createElement,
    getElementById: (id: string) => allElements.find((el) => el.id === id) || null,
    querySelector: (selector: string) => querySelectorAll(selector)[0] || null,
    querySelectorAll,
  };

  const gtagCalls: any[][] = [];
  const dataLayer: any[] = [];
  const adsbygoogle: any = [];

  const fakeWindow: any = {
    location: {
      href: 'https://vizra.vercel.app/',
      pathname: '/',
      search: '',
    },
    dataLayer,
    adsbygoogle,
    gtag: (...args: any[]) => {
      gtagCalls.push(args);
      dataLayer.push(args);
    },
  };

  const prevWindow = (globalThis as any).window;
  const prevDocument = (globalThis as any).document;
  (globalThis as any).window = fakeWindow;
  (globalThis as any).document = fakeDocument;

  return {
    window: fakeWindow,
    document: fakeDocument,
    allElements,
    gtagCalls,
    dataLayer,
    restore() {
      if (prevWindow === undefined) {
        delete (globalThis as any).window;
      } else {
        (globalThis as any).window = prevWindow;
      }
      if (prevDocument === undefined) {
        delete (globalThis as any).document;
      } else {
        (globalThis as any).document = prevDocument;
      }
    },
  };
}

async function run() {
  console.log('\n=== VIZRA Privacy, Cookie Consent & Legal Compliance v1.0 Verification ===\n');

  // 1. Legal Documents Inventory (8 documents) & Policy Version 2026-12-06
  await check('All 8 legal documents exist with v2026-12-06 metadata, honest CMP/DPDP disclosures, and zero placeholders', () => {
    const requiredKeys = [
      'privacy',
      'terms',
      'cookies',
      'advertising',
      'ai-disclaimer',
      'acceptable-use',
      'childrens-privacy',
      'data-deletion',
    ] as const;

    assert.equal(LEGAL_POLICY_VERSION, '2026-12-06');
    assert.equal(LEGAL_LAST_UPDATED, 'December 6, 2026');
    assert.equal(LEGAL_DOC_LIST.length, 8);

    for (const key of requiredKeys) {
      const doc = LEGAL_DOCUMENTS[key];
      assert.ok(doc, `Missing legal document: ${key}`);
      assert.ok(doc.sections.length >= 4, `Document ${key} has too few sections (${doc.sections.length})`);

      const serialized = JSON.stringify(doc);
      assert.ok(!serialized.includes('[External Configuration Required'), `Placeholder string in ${key}`);
      assert.ok(!serialized.includes('TODO'), `TODO string in ${key}`);
      assert.ok(!serialized.includes('TBD'), `TBD string in ${key}`);
      assert.ok(!serialized.includes('AdSense is currently approved'), `Inaccurate AdSense claim in ${key}`);
      assert.ok(
        !serialized.includes('Google-certified CMP implemented'),
        `Must never falsely claim custom banner is a Google-certified CMP (${key})`
      );
    }

    const privacyText = JSON.stringify(LEGAL_DOCUMENTS.privacy).toLowerCase();
    assert.ok(privacyText.includes('supabase'), 'Privacy Policy must accurately disclose Supabase Auth');
    assert.ok(privacyText.includes('groq') && privacyText.includes('openrouter'), 'Privacy Policy must disclose Groq and OpenRouter');
    assert.ok(privacyText.includes('dpdp'), 'Privacy Policy must address India DPDP Act 2023 / Rules 2025');
    assert.ok(privacyText.includes('fadp'), 'Privacy Policy must address Swiss FADP');
    assert.ok(privacyText.includes('iab tcf v2.2') || privacyText.includes('google-certified cmp'), 'Privacy Policy must disclose EEA/UK/CH Google-certified CMP requirement');

    const cookieText = JSON.stringify(LEGAL_DOCUMENTS.cookies).toLowerCase();
    assert.ok(cookieText.includes('gtm-pkhbjkz2'), 'Cookie Policy must disclose GTM-PKHBJKZ2');
    assert.ok(cookieText.includes('basic consent mode'), 'Cookie Policy must disclose Basic Consent Mode');
    assert.ok(!cookieText.includes('monetag'), 'Cookie Policy must not contain obsolete Monetag references');
    assert.ok(cookieText.includes('google adsense'), 'Cookie Policy must disclose Google AdSense');

    const childrenText = JSON.stringify(LEGAL_DOCUMENTS['childrens-privacy']).toLowerCase();
    assert.ok(childrenText.includes('under 13') && childrenText.includes('omnia youth'), 'Children’s Privacy Policy must disclose under-13 prohibition and Omnia Youth safeguards');
  });

  // 2. index.html Check: Consent Mode v2 Defaults FIRST, Zero Pre-Consent Google Tag / AdSense / Monetag Execution
  await check('index.html declares Consent Mode v2 denied defaults BEFORE any Google tag and blocks pre-consent GTM/AdSense/Monetag', () => {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    assert.ok(!html.includes('al5sm.com/tag.min.js'), 'index.html must not load al5sm.com');
    assert.ok(!html.includes('nap5k.com/tag.min.js'), 'index.html must not load nap5k.com');
    assert.ok(!html.includes('quge5.com/88/tag.min.js'), 'index.html must not load quge5.com');
    assert.ok(
      !html.includes('pagead2.googlesyndication.com/pagead/js/adsbygoogle.js'),
      'index.html must NOT statically load adsbygoogle.js before Advertising consent'
    );
    assert.ok(
      html.includes('<meta name="google-adsense-account" content="ca-pub-2808034055890408"'),
      'index.html must preserve google-adsense-account meta verification tag'
    );

    const consentDefaultIdx = html.indexOf("gtag('consent', 'default'");
    const gtmRefIdx = html.indexOf('GTM-PKHBJKZ2');
    assert.ok(consentDefaultIdx > 0, 'index.html must declare gtag consent default');
    assert.ok(gtmRefIdx > consentDefaultIdx, 'Consent Mode v2 default MUST execute before any GTM reference');
    assert.ok(
      !html.includes('<script async src="https://www.googletagmanager.com/gtm.js'),
      'index.html must NOT unconditionally load gtm.js statically before consent (Basic Consent Mode)'
    );

    assert.ok(html.includes("ad_storage: 'denied'"), 'Default ad_storage must be denied');
    assert.ok(html.includes("ad_user_data: 'denied'"), 'Default ad_user_data must be denied');
    assert.ok(html.includes("ad_personalization: 'denied'"), 'Default ad_personalization must be denied');
    assert.ok(html.includes("analytics_storage: 'denied'"), 'Default analytics_storage must be denied');
    assert.ok(html.includes("functionality_storage: 'denied'"), 'Default functionality_storage must be denied');
    assert.ok(html.includes("personalization_storage: 'denied'"), 'Default personalization_storage must be denied');
    assert.ok(html.includes("security_storage: 'granted'"), 'Default security_storage must be granted');
    assert.ok(html.includes('pauseAdRequests = 1'), 'index.html must pause AdSense ad requests by default');
  });

  // 3. Prerendered Dist Files Check (All 8 Legal Routes + Excluded Routes + Home)
  await check('Prerendered HTML exists for all 8 legal routes with zero unconditional AdSense/GTM/Monetag scripts', () => {
    const legalSlugs = [
      'privacy-policy',
      'terms-and-conditions',
      'cookie-policy',
      'advertising-disclosure',
      'ai-disclaimer',
      'acceptable-use-policy',
      'childrens-privacy',
      'data-deletion',
    ];

    for (const slug of legalSlugs) {
      const filePath = path.join(ROOT, 'dist', slug, 'index.html');
      assert.ok(fs.existsSync(filePath), `Missing prerendered HTML: dist/${slug}/index.html`);
      const html = fs.readFileSync(filePath, 'utf8');
      assert.ok(html.includes(`https://vizra.vercel.app/${slug}`), `dist/${slug}/index.html missing canonical URL`);
      assert.ok(!html.includes('adsbygoogle.js'), `dist/${slug}/index.html must NOT include adsbygoogle.js`);
      assert.ok(!html.includes('<script async src="https://www.googletagmanager.com/gtm.js'), `dist/${slug}/index.html must NOT unconditionally load gtm.js`);
      assert.ok(!html.includes('al5sm.com') && !html.includes('nap5k.com') && !html.includes('quge5.com'), `dist/${slug}/index.html must NOT include Monetag`);
    }

    for (const excludedSlug of [
      'ai',
      'studio',
      'tools',
      'roadmap',
      'explore',
      'pricing',
      'free-ai-prompt-optimizer',
      'settings',
      'contact',
      'workspace',
      'history',
      'seo-diagnostics',
    ]) {
      const filePath = path.join(ROOT, 'dist', excludedSlug, 'index.html');
      assert.ok(fs.existsSync(filePath), `Missing prerendered HTML: dist/${excludedSlug}/index.html`);
      const html = fs.readFileSync(filePath, 'utf8');
      assert.ok(!html.includes('adsbygoogle.js'), `dist/${excludedSlug}/index.html must NOT include adsbygoogle.js`);
      assert.ok(
        !html.includes('google-adsense-account'),
        `dist/${excludedSlug}/index.html must NOT include google-adsense-account meta`
      );
    }

    const homeHtml = fs.readFileSync(path.join(ROOT, 'dist', 'index.html'), 'utf8');
    assert.ok(homeHtml.includes('google-adsense-account') && homeHtml.includes('ca-pub-2808034055890408'), 'dist/index.html must keep google-adsense-account meta');
    assert.ok(!homeHtml.includes('adsbygoogle.js'), 'dist/index.html must NOT load adsbygoogle.js pre-consent');
    assert.ok(homeHtml.includes("ad_storage: 'denied'") && homeHtml.includes("analytics_storage: 'denied'"), 'dist/index.html must initialize Consent Mode v2 denied defaults');
  });

  // 4. DOM Runtime Simulation: Pre-Consent, Reject All, Analytics Only, Advertising Only, Accept All, Withdrawal, Deduplication & Route Changes
  await check('DOM runtime verifies Basic Consent Mode gating, separate Analytics vs Advertising consent, zero duplicate tags/events, and full withdrawal', () => {
    const env = createFakeDomEnvironment();
    try {
      const denied: AdConsentSnapshot = { functional: false, analytics: false, marketing: false, advertising: false };
      const analyticsOnly: AdConsentSnapshot = { functional: false, analytics: true, marketing: false, advertising: false };
      const advertisingOnly: AdConsentSnapshot = { functional: false, analytics: false, marketing: true, advertising: true };
      const acceptAll: AdConsentSnapshot = { functional: true, analytics: true, marketing: true, advertising: true };

      // A. First visit before consent (null)
      const preConsent = syncAdvertisingAndConsentRuntime({ pathname: '/', consent: null, isMinorOrYouth: false });
      assert.equal(preConsent.gtmActive, false);
      assert.equal(preConsent.adSenseActive, false);
      assert.equal(env.window.adsbygoogle.pauseAdRequests, 1);
      assert.equal(env.document.querySelectorAll('script[src*="googletagmanager.com"]').length, 0);
      assert.equal(env.document.querySelectorAll('script[src*="adsbygoogle.js"]').length, 0);

      // Page view must NOT fire before consent
      const pvPre = emitConsentAwarePageView('/', null, false);
      assert.equal(pvPre, false);

      // B. Reject All
      const rejected = syncAdvertisingAndConsentRuntime({ pathname: '/', consent: denied, isMinorOrYouth: false });
      assert.equal(rejected.gtmActive, false);
      assert.equal(rejected.adSenseActive, false);
      assert.equal(env.document.querySelectorAll('script').length, 0);

      // C. Customize -> Analytics ON, Advertising OFF
      const anOnly = syncAdvertisingAndConsentRuntime({ pathname: '/', consent: analyticsOnly, isMinorOrYouth: false });
      assert.equal(anOnly.gtmActive, true, 'GTM must load when Analytics consent is granted');
      assert.equal(anOnly.adSenseActive, false, 'AdSense must NOT load when Advertising consent is OFF');
      assert.equal(env.window.adsbygoogle.pauseAdRequests, 1);
      const gtmScripts1 = env.document.querySelectorAll(`script[src*="${GTM_CONTAINER_ID}"]`);
      assert.equal(gtmScripts1.length, 1, 'Exactly one GTM script must be injected');
      assert.equal(env.document.querySelectorAll('script[src*="adsbygoogle.js"]').length, 0);

      // Verify Consent Mode update set analytics_storage=granted & ad_storage=denied
      const lastConsentUpdate = [...env.gtagCalls].reverse().find((c) => c[0] === 'consent' && c[1] === 'update');
      assert.ok(lastConsentUpdate, 'Expected gtag consent update call');
      assert.equal(lastConsentUpdate[2].analytics_storage, 'granted');
      assert.equal(lastConsentUpdate[2].ad_storage, 'denied');

      // Verify SPA page view fires once per route and deduplicates repeats
      // (syncAdvertisingAndConsentRuntime already emitted 1 for '/', so /features + /blog = 3 total)
      const pv1 = emitConsentAwarePageView('/features', analyticsOnly, false);
      const pv1Dup = emitConsentAwarePageView('/features', analyticsOnly, false);
      const pv2 = emitConsentAwarePageView('/blog', analyticsOnly, false);
      assert.equal(pv1, true);
      assert.equal(pv1Dup, false, 'Duplicate page_view on same route must be suppressed');
      assert.equal(pv2, true);
      const pvEvents = env.dataLayer.filter((entry) => entry && !Array.isArray(entry) && entry.event === 'vizra_page_view');
      assert.equal(pvEvents.length, 3);

      // C2. Functional/workspace personalization ON alone must NEVER grant ad_personalization
      const funcOnly = syncAdvertisingAndConsentRuntime({
        pathname: '/blog',
        consent: { functional: true, personalization: true, analytics: false, marketing: false, advertising: false },
        isMinorOrYouth: false,
      });
      assert.equal(funcOnly.gtmActive, false, 'Functional-only consent must NOT load GTM');
      assert.equal(funcOnly.adSenseActive, false, 'Functional-only consent must NOT load AdSense');
      const funcConsentUpdate = [...env.gtagCalls].reverse().find((c) => c[0] === 'consent' && c[1] === 'update');
      assert.ok(funcConsentUpdate, 'Expected gtag consent update call for functional-only choice');
      assert.equal(funcConsentUpdate[2].ad_personalization, 'denied', 'Functional consent must NEVER grant ad_personalization');

      // D. Customize -> Advertising ON, Analytics OFF (on eligible editorial route `/blog`)
      const adOnly = syncAdvertisingAndConsentRuntime({ pathname: '/blog', consent: advertisingOnly, isMinorOrYouth: false });
      assert.equal(adOnly.adSenseActive, true, 'AdSense script must load on eligible editorial route when Advertising consent is ON');
      assert.equal(adOnly.gtmActive, true, 'GTM may load for Advertising consent');
      assert.equal(env.window.adsbygoogle.pauseAdRequests, 0);
      assert.equal(env.document.querySelectorAll(`script[src*="${ADSENSE_CLIENT_ID}"]`).length, 1, 'Exactly one AdSense script must be injected');

      // Calling sync again must NEVER duplicate GTM or AdSense scripts
      syncAdvertisingAndConsentRuntime({ pathname: '/blog', consent: acceptAll, isMinorOrYouth: false });
      assert.equal(env.document.querySelectorAll(`script[src*="${GTM_CONTAINER_ID}"]`).length, 1, 'No duplicate GTM tags');
      assert.equal(env.document.querySelectorAll(`script[src*="${ADSENSE_CLIENT_ID}"]`).length, 1, 'No duplicate AdSense tags');

      // Simulate Auto Ads DOM nodes injected while visiting /blog, then verify SPA navigation purges them completely
      const autoAdNode = env.document.createElement('div');
      autoAdNode.setAttribute('class', 'google-auto-placed');
      env.document.body.appendChild(autoAdNode);
      const insNode = env.document.createElement('ins');
      insNode.setAttribute('class', 'adsbygoogle');
      env.document.body.appendChild(insNode);

      // Navigating to excluded routes (/ai, /studio, /workspace, /tools, /roadmap, /childrens-privacy, /settings) removes AdSense script, meta tag, and Auto Ads DOM immediately
      for (const excludedPath of ['/ai', '/studio', '/workspace', '/tools', '/roadmap', '/pricing', '/childrens-privacy']) {
        assert.equal(isAdEligibleRoute(excludedPath), false, `${excludedPath} must be ad-excluded`);
      }
      const chatRes = syncAdvertisingAndConsentRuntime({ pathname: '/ai', consent: acceptAll, isMinorOrYouth: false });
      assert.equal(chatRes.adSenseActive, false);
      assert.equal(env.document.querySelectorAll('script[src*="adsbygoogle.js"]').length, 0);
      assert.equal(env.document.querySelectorAll('.google-auto-placed, ins.adsbygoogle').length, 0, 'Auto Ads DOM nodes must be purged on excluded route navigation');
      assert.equal(env.document.querySelectorAll('meta[name="google-adsense-account"]').length, 0, 'AdSense publisher meta tag must be removed on excluded routes');

      const childLegalRes = syncAdvertisingAndConsentRuntime({ pathname: '/childrens-privacy', consent: acceptAll, isMinorOrYouth: false });
      assert.equal(childLegalRes.routeEligible, false);
      assert.equal(childLegalRes.adSenseActive, false);

      // Minor/youth session suppresses BOTH GTM and AdSense even if consent object had true
      const minorRes = syncAdvertisingAndConsentRuntime({ pathname: '/', consent: acceptAll, isMinorOrYouth: true });
      assert.equal(minorRes.gtmActive, false);
      assert.equal(minorRes.adSenseActive, false);
      assert.equal(env.document.querySelectorAll('script').length, 0);

      // E. Restore Accept All then Withdraw Consent -> strips all optional tags & reverts Consent Mode to denied
      syncAdvertisingAndConsentRuntime({ pathname: '/blog', consent: acceptAll, isMinorOrYouth: false });
      assert.equal(env.document.querySelectorAll('script').length, 2); // 1 GTM + 1 AdSense

      const withdrawn = syncAdvertisingAndConsentRuntime({ pathname: '/blog', consent: denied, isMinorOrYouth: false });
      assert.equal(withdrawn.gtmActive, false);
      assert.equal(withdrawn.adSenseActive, false);
      assert.equal(env.document.querySelectorAll('script').length, 0, 'Withdrawing consent must remove all optional scripts');
      assert.equal(env.window.adsbygoogle.pauseAdRequests, 1);

      const finalConsentUpdate = [...env.gtagCalls].reverse().find((c) => c[0] === 'consent' && c[1] === 'update');
      assert.ok(finalConsentUpdate, 'Expected final gtag consent update call on withdrawal');
      assert.equal(finalConsentUpdate[2].analytics_storage, 'denied');
      assert.equal(finalConsentUpdate[2].ad_storage, 'denied');
      assert.equal(finalConsentUpdate[2].ad_user_data, 'denied');
      assert.equal(finalConsentUpdate[2].ad_personalization, 'denied');
    } finally {
      env.restore();
    }
  });

  // 5. UI, Accessibility, Light/Dark Mode, Zero Dark Patterns & Vercel Analytics Gating Static Verification
  await check('UI components enforce equal-prominence choices, light/dark adaptability, Footer Cookie Preferences, and consent-gated Vercel Analytics', () => {
    const cookieBannerSrc = fs.readFileSync(path.join(ROOT, 'src/components/ui/CookieConsent.tsx'), 'utf8');
    assert.ok(cookieBannerSrc.includes('Accept All'), 'Banner must provide Accept All');
    assert.ok(cookieBannerSrc.includes('Reject All'), 'Banner must provide Reject All');
    assert.ok(cookieBannerSrc.includes('Customize Preferences'), 'Banner must provide Customize Preferences');
    assert.ok(cookieBannerSrc.includes('dark:'), 'CookieConsent must support both Light and Dark mode');
    assert.ok(cookieBannerSrc.includes("CURRENT_POLICY_VERSION = '2026-12-06'"), 'CookieConsent must use Policy Version 2026-12-06');
    assert.ok(cookieBannerSrc.includes('CONSENT_INTERFACE_VERSION'), 'CookieConsent must track consentInterfaceVersion');
    assert.ok(cookieBannerSrc.includes('withdrawnAt'), 'CookieConsent must track withdrawnAt');
    assert.ok(cookieBannerSrc.includes('sessionStorage'), 'Banner dismissal must use sessionStorage only (never permanently hide in localStorage)');
    assert.ok(cookieBannerSrc.includes('commitCookieConsentDecisionWithConfirmation'), 'Must support backend-confirmed consent persistence');

    const dialogSrc = fs.readFileSync(path.join(ROOT, 'src/components/ui/Dialog.tsx'), 'utf8');
    assert.ok(dialogSrc.includes('dark:'), 'Dialog must support Light and Dark mode');

    const footerSrc = fs.readFileSync(path.join(ROOT, 'src/components/Footer.tsx'), 'utf8');
    assert.ok(footerSrc.includes('Cookie Preferences'), 'Footer must expose clearly labeled Cookie Preferences control');
    assert.ok(footerSrc.includes('/childrens-privacy'), 'Footer must link to Children’s Privacy Policy');

    const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');
    assert.ok(appSrc.includes('{allowOptionalAnalytics && <Analytics />}'), 'Vercel Analytics must be strictly gated behind Analytics consent');
    assert.ok(appSrc.includes('/childrens-privacy'), 'App router must mount /childrens-privacy');

    const settingsSrc = fs.readFileSync(path.join(ROOT, 'src/pages/SettingsPage.tsx'), 'utf8');
    assert.ok(settingsSrc.includes('id="privacy-center"'), 'SettingsPage must expose Privacy Request Center');
    assert.ok(settingsSrc.includes('/api/privacy/data-export'), 'SettingsPage must integrate authenticated data export');
    assert.ok(settingsSrc.includes('/api/privacy/data-correction'), 'SettingsPage must integrate authenticated data correction');
    assert.ok(settingsSrc.includes('Withdraw Optional Consent'), 'SettingsPage must allow withdrawing consent with confirmation');
  });

  // 6. Service Worker, ads.txt, robots.txt, Sitemaps, vercel.json & Firestore Rules
  await check('Compliance static files, sitemaps, vercel.json, and firestore.rules parity are intact', () => {
    const swPublic = fs.readFileSync(path.join(ROOT, 'public', 'sw.js'), 'utf8');
    assert.ok(!/monetag|3nbf4|12381006|al5sm|nap5k|quge5/i.test(swPublic), 'public/sw.js must be completely purged of Monetag references');
    assert.ok(!/^\s*importScripts\(/m.test(swPublic), 'public/sw.js must not call importScripts');

    const adsTxt = fs.readFileSync(path.join(ROOT, 'public', 'ads.txt'), 'utf8');
    assert.ok(adsTxt.includes('pub-2808034055890408'), 'public/ads.txt must contain AdSense publisher entry');

    const robots = fs.readFileSync(path.join(ROOT, 'public', 'robots.txt'), 'utf8');
    const pagesSitemap = fs.readFileSync(path.join(ROOT, 'public', 'sitemaps', 'pages.xml'), 'utf8');
    const vercelConfig = fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8');

    const canonicalSitemapLegalSlugs = new Set(['privacy-policy', 'terms-and-conditions']);
    for (const slug of [
      'privacy-policy',
      'terms-and-conditions',
      'cookie-policy',
      'advertising-disclosure',
      'ai-disclaimer',
      'acceptable-use-policy',
      'childrens-privacy',
      'data-deletion',
    ]) {
      assert.ok(robots.includes(`Allow: /${slug}`), `robots.txt missing Allow: /${slug}`);
      if (canonicalSitemapLegalSlugs.has(slug)) {
        assert.ok(
          pagesSitemap.includes(`https://vizra.vercel.app/${slug}</loc>`),
          `sitemaps/pages.xml missing canonical /${slug}`
        );
      } else {
        assert.ok(
          !pagesSitemap.includes(`https://vizra.vercel.app/${slug}</loc>`),
          `sitemaps/pages.xml should exclude noindex policy route /${slug}`
        );
      }
      assert.ok(vercelConfig.includes(slug), `vercel.json missing config for ${slug}`);
    }

    const rules = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8');
    const draft = fs.readFileSync(path.join(ROOT, 'DRAFT_firestore.rules'), 'utf8');
    assert.equal(rules, draft, 'firestore.rules and DRAFT_firestore.rules must stay identical');
    assert.ok(rules.includes('match /privacy_preferences/{prefId}'));
    assert.ok(rules.includes('allow list: if false;'));
  });

  // 7. Consent Service Config & Action Validation
  await check('Consent service v2.0 / 2026-12-06 validates actions, retentionDays, interfaceVersion, and Privacy Request Center source', () => {
    assert.equal(CURRENT_CONSENT_VERSION, '2.0');
    assert.equal(CURRENT_POLICY_VERSION, '2026-12-06');
    assert.equal(CURRENT_CONSENT_INTERFACE_VERSION, 'v1.0-banner-modal');
    assert.equal(CONSENT_RETENTION_DAYS, 365);
    assert.equal(isValidConsentAction('REJECT_NON_ESSENTIAL'), true);
    assert.equal(isValidConsentAction('ACCEPT_ALL'), true);
    assert.equal(isValidConsentAction('CUSTOMIZE'), true);
    assert.equal(isValidConsentAction('WITHDRAW'), true);
    assert.equal(normalizeConsentSource('Privacy Request Center'), 'Privacy Request Center');
    assert.equal(isAdEligibleRoute('/childrens-privacy'), false);
  });

  // 8. Live Dev Server HTTP Verification (Consent Lifecycle, IDOR, Privacy Request Center Auth, Zero App Regressions)
  let serverReachable = false;
  try {
    const ping = await fetch(`${BASE_URL}/api/privacy/consent-config`);
    serverReachable = ping.ok;
  } catch {
    serverReachable = false;
  }

  assert.ok(serverReachable, `Local dev server must be reachable at ${BASE_URL} for live compliance verification`);

  await check('Live GET /api/privacy/consent-config returns v2.0 / 2026-12-06 / 365-day retention with optional defaults false', async () => {
    const res = await fetch(`${BASE_URL}/api/privacy/consent-config`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.consentVersion, '2.0');
    assert.equal(data.policyVersion, '2026-12-06');
    assert.equal(data.consentInterfaceVersion, 'v1.0-banner-modal');
    assert.equal(data.retentionDays, 365);
    assert.equal(data.categories.necessary.required, true);
    assert.equal(data.categories.functional.default, false);
    assert.equal(data.categories.analytics.default, false);
    assert.equal(data.categories.advertising.default, false);
  });

  await check('Live Consent API records Accept/Reject/Customize/Withdraw (with withdrawnAt), enforces IDOR 403, and cleans up test record via DELETE', async () => {
    const testConsentId = `vizra-test-v1-${Date.now()}`;

    // 1. Reject All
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
        policyVersion: '2026-12-06',
        consentVersion: '2.0',
        consentInterfaceVersion: 'v1.0-banner-modal',
      }),
    });
    assert.equal(rejectRes.status, 200);
    const rejectBody = await rejectRes.json();
    assert.equal(rejectBody.record.consentId, testConsentId);
    assert.equal(rejectBody.record.policyVersion, '2026-12-06');
    assert.equal(rejectBody.record.consentInterfaceVersion, 'v1.0-banner-modal');
    assert.equal(rejectBody.record.withdrawnAt, null);
    assert.ok(rejectBody.record.retentionExpiresAt, 'Must include retentionExpiresAt');
    assert.ok(rejectBody.capabilityToken, 'Must issue capabilityToken');

    // 2. IDOR check: GET and DELETE without capability token MUST fail with 403
    const idorGet = await fetch(`${BASE_URL}/api/privacy/consent/${testConsentId}`);
    assert.equal(idorGet.status, 403, 'Unauthorized GET /api/privacy/consent/:id must return 403');
    const idorDel = await fetch(`${BASE_URL}/api/privacy/consent/${testConsentId}`, { method: 'DELETE' });
    assert.equal(idorDel.status, 403, 'Unauthorized DELETE /api/privacy/consent/:id must return 403');

    // 3. Authorized GET with capability token
    const authGet = await fetch(`${BASE_URL}/api/privacy/consent/${testConsentId}`, {
      headers: { 'X-Consent-Capability': rejectBody.capabilityToken },
    });
    assert.equal(authGet.status, 200);

    // 4. Customize (Analytics ON, Advertising OFF)
    const customRes = await fetch(`${BASE_URL}/api/privacy/consent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Consent-Capability': rejectBody.capabilityToken,
      },
      body: JSON.stringify({
        consentId: testConsentId,
        action: 'CUSTOMIZE',
        source: 'Preferences Modal',
        functional: false,
        analytics: true,
        marketing: false,
        advertising: false,
        policyVersion: '2026-12-06',
        consentVersion: '2.0',
      }),
    });
    assert.equal(customRes.status, 200);
    const customBody = await customRes.json();
    assert.equal(customBody.record.analytics, true);
    assert.equal(customBody.record.advertising, false);
    assert.equal(customBody.record.withdrawnAt, null);

    // 5. Withdraw from Privacy Request Center -> must populate withdrawnAt
    const withdrawRes = await fetch(`${BASE_URL}/api/privacy/consent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Consent-Capability': rejectBody.capabilityToken,
      },
      body: JSON.stringify({
        consentId: testConsentId,
        action: 'WITHDRAW',
        source: 'Privacy Request Center',
        functional: false,
        analytics: false,
        marketing: false,
        advertising: false,
        policyVersion: '2026-12-06',
        consentVersion: '2.0',
      }),
    });
    assert.equal(withdrawRes.status, 200);
    const withdrawBody = await withdrawRes.json();
    assert.equal(withdrawBody.record.action, 'WITHDRAW');
    assert.equal(withdrawBody.record.analytics, false);
    assert.equal(withdrawBody.record.advertising, false);
    assert.equal(withdrawBody.record.functional, false);
    assert.ok(typeof withdrawBody.record.withdrawnAt === 'string' && withdrawBody.record.withdrawnAt.length > 10, 'Withdrawal must record withdrawnAt ISO timestamp');

    // 6. Authorized DELETE removes the test consent record cleanly
    const delRes = await fetch(`${BASE_URL}/api/privacy/consent/${testConsentId}`, {
      method: 'DELETE',
      headers: { 'X-Consent-Capability': rejectBody.capabilityToken },
    });
    assert.equal(delRes.status, 200);
    const delBody = await delRes.json();
    assert.equal(delBody.success, true);
    assert.equal(delBody.deletedConsentId, testConsentId);

    // Confirm deleted record no longer exists (404)
    const afterDelGet = await fetch(`${BASE_URL}/api/privacy/consent/${testConsentId}`, {
      headers: { 'X-Consent-Capability': rejectBody.capabilityToken },
    });
    assert.equal(afterDelGet.status, 404, 'Deleted consent record must return 404');
  });

  await check('Live Privacy Request Center endpoints strictly enforce authentication (401 without Bearer token)', async () => {
    const endpoints: Array<{ method: string; path: string; body?: any }> = [
      { method: 'GET', path: '/api/privacy/requests' },
      { method: 'POST', path: '/api/privacy/requests', body: { type: 'data_access', details: 'test' } },
      { method: 'POST', path: '/api/privacy/data-export' },
      { method: 'POST', path: '/api/privacy/data-correction', body: { field: 'displayName', requestedChange: 'Test' } },
      { method: 'DELETE', path: '/api/account/data' },
    ];

    for (const ep of endpoints) {
      const res = await fetch(`${BASE_URL}${ep.path}`, {
        method: ep.method,
        headers: ep.body ? { 'Content-Type': 'application/json' } : undefined,
        body: ep.body ? JSON.stringify(ep.body) : undefined,
      });
      assert.equal(res.status, 401, `${ep.method} ${ep.path} must reject unauthenticated calls with 401, got ${res.status}`);
    }
  });

  await check('Live legal routes, compliance files, and core app/AI APIs return HTTP 200 (zero regression)', async () => {
    const paths = [
      '/',
      '/privacy-policy',
      '/terms-and-conditions',
      '/cookie-policy',
      '/advertising-disclosure',
      '/ai-disclaimer',
      '/acceptable-use-policy',
      '/childrens-privacy',
      '/data-deletion',
      '/settings',
      '/ads.txt',
      '/robots.txt',
      '/sw.js',
      '/sitemap.xml',
      '/sitemaps/pages.xml',
      '/api/health',
      '/api/models',
    ];
    for (const p of paths) {
      const res = await fetch(`${BASE_URL}${p}`);
      assert.equal(res.status, 200, `Expected HTTP 200 for ${p}, got ${res.status}`);
    }
  });

  console.log(`\nSummary: ${passed} passed, ${failed} failed\n`);
  if (failed > 0) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error('Compliance verification crashed:', err);
  process.exit(1);
});
