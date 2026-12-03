/**
 * VIZRA Advertising & Consent Runtime Controller
 *
 * Enforces strict consent-gating, route-gating, deduplication, withdrawal cleanup,
 * Google Consent Mode v2 signaling, and child-safety ad suppression for:
 *  - Monetag (active ad partner tags: zones 12381117, 12381122, 317777)
 *  - Google AdSense (ca-pub-2808034055890408 — placed on every page except the chat interface)
 */

export interface AdConsentSnapshot {
  analytics: boolean;
  functional: boolean;
  advertising: boolean;
  marketing?: boolean;
}

export interface MonetagTagConfig {
  zoneId: string;
  src: string;
  cfAsyncFalse?: boolean;
}

export const MONETAG_ADSENSE_REVIEW_PAUSED = true;

export const MONETAG_TAG_CONFIGS: readonly MonetagTagConfig[] = [
  {
    zoneId: '12381117',
    src: 'https://al5sm.com/tag.min.js',
  },
  {
    zoneId: '12381122',
    src: 'https://nap5k.com/tag.min.js',
  },
  {
    zoneId: '317777',
    src: 'https://quge5.com/88/tag.min.js',
    cfAsyncFalse: true,
  },
] as const;

/**
 * Private workspaces, authentication routes, forms, and legal pages where
 * third-party Monetag advertising scripts must never inject or clutter UX.
 */
const AD_EXCLUDED_PATH_PREFIXES = [
  '/ai',
  '/workspace',
  '/history',
  '/settings',
  '/parental-consent',
  '/auth',
  '/seo-diagnostics',
  '/dashboard',
  '/crawler-audit',
  '/contact',
  '/privacy-policy',
  '/privacy',
  '/terms-and-conditions',
  '/terms',
  '/cookie-policy',
  '/cookies',
  '/advertising-disclosure',
  '/ai-disclaimer',
  '/acceptable-use-policy',
  '/data-deletion',
  '/api',
  '/live',
] as const;

/**
 * Known public content & informational routes eligible for advertising
 * when the visitor has explicitly consented to Advertising cookies and is not a minor.
 */
const AD_ELIGIBLE_EXACT_PATHS = new Set<string>([
  '/',
  '/features',
  '/tools',
  '/studio',
  '/explore',
  '/pricing',
  '/about',
  '/editorial-policy',
  '/authors',
  '/authors/aditya',
  '/authors/anish',
  '/docs',
  '/blog',
  '/ai-creative-studio',
  '/ai-workspace-for-creators',
  '/ai-tools-for-motion-designers',
  '/ai-assistant-for-creative-work',
  '/alternatives',
  '/vizra-vs-canva',
  '/vizra-vs-runway',
  '/vizra-vs-krea-ai',
  '/free-ai-prompt-optimizer',
]);

export function normalizeRoutePath(pathname: string): string {
  const clean = (pathname || '/').split('?')[0].split('#')[0].replace(/\/+$/, '');
  return clean === '' ? '/' : clean.toLowerCase();
}

export function isChatInterfaceRoute(pathname: string): boolean {
  const normalized = normalizeRoutePath(pathname);
  return (
    normalized === '/ai' ||
    normalized.startsWith('/ai/') ||
    normalized === '/live' ||
    normalized.startsWith('/live/')
  );
}

export function isAdEligibleRoute(pathname: string): boolean {
  const normalized = normalizeRoutePath(pathname);
  for (const prefix of AD_EXCLUDED_PATH_PREFIXES) {
    if (normalized === prefix || normalized.startsWith(`${prefix}/`)) {
      return false;
    }
  }
  if (AD_ELIGIBLE_EXACT_PATHS.has(normalized)) {
    return true;
  }
  if (normalized.startsWith('/blog/') && normalized.length > '/blog/'.length) {
    return true;
  }
  return false;
}

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    adsbygoogle?: unknown[] & {
      requestNonPersonalizedAds?: 0 | 1;
      pauseAdRequests?: 0 | 1;
    };
  }
}

function ensureGtagShim(): void {
  if (typeof window === 'undefined') return;
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    window.gtag = function gtagShim(...args: unknown[]) {
      window.dataLayer?.push(args);
    };
  }
}

/**
 * Updates Google Consent Mode v2 signals and AdSense non-personalized / pause flags.
 * Strictly forces denied ad personalization for minors, unconsented sessions, or chat interface routes.
 */
export function applyGoogleConsentModeUpdate(
  consent: AdConsentSnapshot | null,
  options: { pathname: string; isMinorOrYouth?: boolean; isAuthenticated?: boolean }
): void {
  if (typeof window === 'undefined') return;
  ensureGtagShim();

  const isMinor = Boolean(options.isMinorOrYouth);
  const isChatRoute = isChatInterfaceRoute(options.pathname);
  const isEligible = isAdEligibleRoute(options.pathname);
  const advertisingGranted =
    !isMinor &&
    !isChatRoute &&
    isEligible &&
    Boolean(consent?.advertising ?? consent?.marketing);
  const analyticsGranted = !isMinor && Boolean(consent?.analytics);
  const functionalGranted = Boolean(consent?.functional);

  try {
    window.gtag?.('consent', 'update', {
      ad_storage: advertisingGranted ? 'granted' : 'denied',
      ad_user_data: advertisingGranted ? 'granted' : 'denied',
      ad_personalization: advertisingGranted ? 'granted' : 'denied',
      analytics_storage: analyticsGranted ? 'granted' : 'denied',
      functionality_storage: functionalGranted ? 'granted' : 'denied',
      personalization_storage: advertisingGranted ? 'granted' : 'denied',
      security_storage: 'granted',
    });

    const adsbygoogle = (window.adsbygoogle = window.adsbygoogle || []);
    adsbygoogle.requestNonPersonalizedAds = advertisingGranted ? 0 : 1;
    adsbygoogle.pauseAdRequests = isMinor || isChatRoute || !isEligible ? 1 : 0;
  } catch {
    // Non-fatal if browser extensions block globals
  }
}

export const ADSENSE_CLIENT_ID = 'ca-pub-2808034055890408';
const ADSENSE_SCRIPT_SRC = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT_ID}`;

/**
 * Loads Google AdSense strictly once on every page of the site except the chat interface.
 */
export function ensureAdSenseScriptLoaded(): boolean {
  if (typeof document === 'undefined') return false;
  const existing = Array.from(document.querySelectorAll('script')).some((el) => {
    const src = el.getAttribute?.('src') || '';
    return (
      el.getAttribute?.('data-vizra-adsense') === ADSENSE_CLIENT_ID ||
      src.includes('pagead2.googlesyndication.com/pagead/js/adsbygoogle.js')
    );
  });
  if (existing) return true;

  const script = document.createElement('script');
  script.src = ADSENSE_SCRIPT_SRC;
  script.async = true;
  script.setAttribute('crossorigin', 'anonymous');
  script.setAttribute('data-vizra-adsense', ADSENSE_CLIENT_ID);

  const target = document.head || document.documentElement || document.body;
  if (target) {
    target.appendChild(script);
    return true;
  }
  return false;
}

/**
 * Removes AdSense script tags when navigating to the chat interface (/ai or /live).
 */
export function removeAdSenseScripts(): number {
  if (typeof document === 'undefined') return 0;
  let removed = 0;
  const matches = Array.from(document.querySelectorAll('script')).filter((el) => {
    const src = el.getAttribute?.('src') || '';
    return (
      el.getAttribute?.('data-vizra-adsense') === ADSENSE_CLIENT_ID ||
      src.includes('pagead2.googlesyndication.com/pagead/js/adsbygoogle.js')
    );
  });
  for (const node of matches) {
    node.parentNode?.removeChild(node);
    removed += 1;
  }
  return removed;
}

/**
 * Injects Monetag scripts strictly once per zone when consent, route, and age checks pass.
 */
export function ensureMonetagScriptsLoaded(): string[] {
  if (MONETAG_ADSENSE_REVIEW_PAUSED) return [];
  if (typeof document === 'undefined') return [];
  const loadedZones: string[] = [];

  for (const cfg of MONETAG_TAG_CONFIGS) {
    const existingByAttr = document.querySelector(
      `script[data-vizra-monetag-zone="${cfg.zoneId}"]`
    );
    const existingByZone = document.querySelector(
      `script[data-zone="${cfg.zoneId}"]`
    );

    if (existingByAttr || existingByZone) {
      loadedZones.push(cfg.zoneId);
      continue;
    }

    const script = document.createElement('script');
    script.src = cfg.src;
    script.async = true;
    script.dataset.zone = cfg.zoneId;
    script.setAttribute('data-vizra-monetag-zone', cfg.zoneId);
    if (cfg.cfAsyncFalse) {
      script.setAttribute('data-cfasync', 'false');
    }

    const target = document.head || document.documentElement || document.body;
    if (target) {
      target.appendChild(script);
      loadedZones.push(cfg.zoneId);
    }
  }

  return loadedZones;
}

/**
 * Removes consent-gated Monetag script tags from the DOM when consent is withdrawn,
 * rejected, user enters a private/legal route, user authenticates, or minor/youth restrictions apply.
 */
export function removeMonetagScripts(): number {
  if (typeof document === 'undefined') return 0;
  let removed = 0;
  for (const cfg of MONETAG_TAG_CONFIGS) {
    const matches = document.querySelectorAll(
      `script[data-vizra-monetag-zone="${cfg.zoneId}"], script[data-zone="${cfg.zoneId}"]`
    );
    matches.forEach((node) => {
      node.parentNode?.removeChild(node);
      removed += 1;
    });
  }
  return removed;
}

export interface AdSyncResult {
  routeEligible: boolean;
  isMinorOrYouth: boolean;
  isAuthenticated: boolean;
  advertisingConsentGranted: boolean;
  monetagActive: boolean;
  adSenseActive: boolean;
  activeMonetagZones: string[];
}

/**
 * Master reconciliation entry point invoked on route change, consent change,
 * and authentication / age-assurance state updates.
 * Keeps Google AdSense placed on every page except the chat interface (/ai and /live),
 * while gating Monetag scripts by consent and route eligibility.
 */
export function syncAdvertisingAndConsentRuntime(params: {
  pathname: string;
  consent: AdConsentSnapshot | null;
  isMinorOrYouth?: boolean;
  isAuthenticated?: boolean;
}): AdSyncResult {
  const isMinorOrYouth = Boolean(params.isMinorOrYouth);
  const isAuthenticated = Boolean(params.isAuthenticated);
  const isChatRoute = isChatInterfaceRoute(params.pathname);
  const routeEligible = isAdEligibleRoute(params.pathname);
  const advertisingConsentGranted = Boolean(
    params.consent?.advertising ?? params.consent?.marketing
  );

  applyGoogleConsentModeUpdate(params.consent, {
    pathname: params.pathname,
    isMinorOrYouth,
    isAuthenticated,
  });

  let adSenseActive = false;
  if (routeEligible && !isChatRoute && !isMinorOrYouth) {
    adSenseActive = ensureAdSenseScriptLoaded();
  } else {
    removeAdSenseScripts();
  }

  if (
    !MONETAG_ADSENSE_REVIEW_PAUSED &&
    routeEligible &&
    !isMinorOrYouth &&
    !isAuthenticated &&
    advertisingConsentGranted
  ) {
    const activeMonetagZones = ensureMonetagScriptsLoaded();
    return {
      routeEligible,
      isMinorOrYouth,
      isAuthenticated,
      advertisingConsentGranted,
      monetagActive: activeMonetagZones.length > 0,
      adSenseActive,
      activeMonetagZones,
    };
  }

  removeMonetagScripts();
  return {
    routeEligible,
    isMinorOrYouth,
    isAuthenticated,
    advertisingConsentGranted,
    monetagActive: false,
    adSenseActive,
    activeMonetagZones: [],
  };
}
