/**
 * VIZRA Advertising, Analytics & Consent Runtime Controller
 *
 * Enforces strict consent-gating, route-gating, deduplication, withdrawal cleanup,
 * Google Consent Mode v2 (Basic Consent Mode) signaling, and child-safety ad suppression for:
 *  - Google Tag Manager (GTM-PKHBJKZ2) & optional GA4 measurement ID (VITE_GA4_MEASUREMENT_ID)
 *  - Google AdSense (ca-pub-2808034055890408 — strictly gated behind Advertising consent & route eligibility)
 *  - Monetag (zones 12381117, 12381122, 317777 — paused during AdSense review & strictly consent-gated)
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

export const GTM_CONTAINER_ID = 'GTM-PKHBJKZ2';
export const ADSENSE_CLIENT_ID = 'ca-pub-2808034055890408';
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
 * third-party advertising scripts must never inject or clutter UX.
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
  '/childrens-privacy',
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

let lastTrackedAnalyticsRouteKey: string | null = null;

function getOptionalGa4MeasurementId(): string | null {
  try {
    const raw = (import.meta as any)?.env?.VITE_GA4_MEASUREMENT_ID;
    if (typeof raw === 'string' && /^G-[A-Z0-9]{6,16}$/i.test(raw.trim())) {
      return raw.trim().toUpperCase();
    }
  } catch {
    // Non-Vite Node runtime
  }
  return null;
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
 * Strictly forces denied storage & paused ads for minors, unconsented sessions, or ineligible routes.
 */
export function applyGoogleConsentModeUpdate(
  consent: AdConsentSnapshot | null,
  options: { pathname: string; isMinorOrYouth?: boolean; isAuthenticated?: boolean }
): {
  analyticsGranted: boolean;
  advertisingGranted: boolean;
  functionalGranted: boolean;
} {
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

  if (typeof window === 'undefined') {
    return { analyticsGranted, advertisingGranted, functionalGranted };
  }

  ensureGtagShim();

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
    adsbygoogle.pauseAdRequests = advertisingGranted ? 0 : 1;
  } catch {
    // Non-fatal if browser extensions block globals
  }

  return { analyticsGranted, advertisingGranted, functionalGranted };
}

/**
 * Basic Consent Mode loader for Google Tag Manager (GTM-PKHBJKZ2).
 * Injects strictly once ONLY after explicit Analytics or Advertising consent is granted.
 */
export function ensureGtmLoaded(): boolean {
  if (typeof document === 'undefined' || typeof window === 'undefined') return false;
  const existing = Array.from(document.querySelectorAll('script')).some((el) => {
    const src = el.getAttribute?.('src') || '';
    return (
      el.getAttribute?.('data-vizra-gtm') === GTM_CONTAINER_ID ||
      src.includes(`googletagmanager.com/gtm.js?id=${GTM_CONTAINER_ID}`)
    );
  });
  if (existing) return true;

  ensureGtagShim();
  window.dataLayer?.push({ 'gtm.start': Date.now(), event: 'gtm.js' });

  const script = document.createElement('script');
  script.src = `https://www.googletagmanager.com/gtm.js?id=${GTM_CONTAINER_ID}`;
  script.async = true;
  script.setAttribute('data-vizra-gtm', GTM_CONTAINER_ID);

  const target = document.head || document.documentElement || document.body;
  if (target) {
    target.appendChild(script);
    return true;
  }
  return false;
}

/**
 * Optional direct GA4 gtag loader when VITE_GA4_MEASUREMENT_ID is configured.
 * Sends zero automatic duplicate page_view events (send_page_view: false) so SPA route tracking stays deduplicated.
 */
export function ensureGa4Loaded(): boolean {
  const measurementId = getOptionalGa4MeasurementId();
  if (!measurementId || typeof document === 'undefined' || typeof window === 'undefined') {
    return false;
  }
  const existing = Array.from(document.querySelectorAll('script')).some((el) => {
    const src = el.getAttribute?.('src') || '';
    return (
      el.getAttribute?.('data-vizra-ga4') === measurementId ||
      src.includes(`googletagmanager.com/gtag/js?id=${measurementId}`)
    );
  });
  if (existing) return true;

  ensureGtagShim();
  window.gtag?.('js', new Date());
  window.gtag?.('config', measurementId, {
    send_page_view: false,
    anonymize_ip: true,
  });

  const script = document.createElement('script');
  script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
  script.async = true;
  script.setAttribute('data-vizra-ga4', measurementId);

  const target = document.head || document.documentElement || document.body;
  if (target) {
    target.appendChild(script);
    return true;
  }
  return false;
}

/**
 * Removes consent-gated GTM / GA4 script tags when optional Analytics & Advertising consent are withdrawn.
 */
export function removeGoogleAnalyticsTags(): number {
  if (typeof document === 'undefined') return 0;
  let removed = 0;
  const matches = Array.from(document.querySelectorAll('script')).filter((el) => {
    const src = el.getAttribute?.('src') || '';
    return (
      el.getAttribute?.('data-vizra-gtm') === GTM_CONTAINER_ID ||
      Boolean(el.getAttribute?.('data-vizra-ga4')) ||
      src.includes('googletagmanager.com/gtm.js') ||
      src.includes('googletagmanager.com/gtag/js')
    );
  });
  for (const node of matches) {
    node.parentNode?.removeChild(node);
    removed += 1;
  }
  lastTrackedAnalyticsRouteKey = null;
  return removed;
}

/**
 * Emits a deduplicated SPA page_view signal strictly when Analytics consent is granted.
 */
export function emitConsentAwarePageView(
  pathname: string,
  consent?: AdConsentSnapshot | null,
  isMinorOrYouth?: boolean
): boolean {
  if (typeof window === 'undefined') return false;
  if (isMinorOrYouth) return false;
  if (consent !== undefined && (!consent || !consent.analytics)) {
    return false;
  }
  const normalized = normalizeRoutePath(pathname);
  if (lastTrackedAnalyticsRouteKey === normalized) {
    return false;
  }
  lastTrackedAnalyticsRouteKey = normalized;
  ensureGtagShim();
  try {
    window.dataLayer?.push({
      event: 'vizra_page_view',
      page_path: normalized,
      page_title: typeof document !== 'undefined' ? document.title : '',
    });
    const measurementId = getOptionalGa4MeasurementId();
    if (measurementId) {
      window.gtag?.('event', 'page_view', {
        send_to: measurementId,
        page_path: normalized,
        page_title: typeof document !== 'undefined' ? document.title : '',
      });
    }
    return true;
  } catch {
    return false;
  }
}

export function resetAnalyticsPageViewTracker(): void {
  lastTrackedAnalyticsRouteKey = null;
}

const ADSENSE_SCRIPT_SRC = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT_ID}`;

/**
 * Loads Google AdSense strictly once ONLY when Advertising consent, route eligibility,
 * and adult age-assurance checks all pass.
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
 * Removes AdSense script tags when Advertising consent is not granted, withdrawn,
 * or navigating to private/excluded routes or minor sessions.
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
  analyticsConsentGranted: boolean;
  advertisingConsentGranted: boolean;
  gtmActive: boolean;
  ga4Active: boolean;
  monetagActive: boolean;
  adSenseActive: boolean;
  activeMonetagZones: string[];
}

/**
 * Master reconciliation entry point invoked on route change, consent change,
 * and authentication / age-assurance state updates.
 * Enforces Basic Consent Mode: zero optional analytics (GTM/GA4) or advertising
 * (AdSense/Monetag) scripts load before the applicable category consent is granted.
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

  const { analyticsGranted, advertisingGranted } = applyGoogleConsentModeUpdate(
    params.consent,
    {
      pathname: params.pathname,
      isMinorOrYouth,
      isAuthenticated,
    }
  );

  // Basic Consent Mode: only load GTM / optional GA4 when Analytics (or Advertising for GTM) consent is granted
  let gtmActive = false;
  let ga4Active = false;
  if (!isMinorOrYouth && (analyticsGranted || advertisingGranted)) {
    gtmActive = ensureGtmLoaded();
    if (analyticsGranted) {
      ga4Active = ensureGa4Loaded();
      emitConsentAwarePageView(params.pathname);
    } else {
      resetAnalyticsPageViewTracker();
    }
  } else {
    removeGoogleAnalyticsTags();
  }

  // Strictly gate Google AdSense script behind explicit Advertising consent + route eligibility + adult check
  let adSenseActive = false;
  if (routeEligible && !isChatRoute && !isMinorOrYouth && advertisingGranted) {
    adSenseActive = ensureAdSenseScriptLoaded();
  } else {
    removeAdSenseScripts();
  }

  // Strictly gate Monetag behind review pause flag + Advertising consent + public route + guest + adult check
  if (
    !MONETAG_ADSENSE_REVIEW_PAUSED &&
    routeEligible &&
    !isMinorOrYouth &&
    !isAuthenticated &&
    advertisingGranted
  ) {
    const activeMonetagZones = ensureMonetagScriptsLoaded();
    return {
      routeEligible,
      isMinorOrYouth,
      isAuthenticated,
      analyticsConsentGranted: analyticsGranted,
      advertisingConsentGranted: advertisingGranted,
      gtmActive,
      ga4Active,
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
    analyticsConsentGranted: analyticsGranted,
    advertisingConsentGranted: advertisingGranted,
    gtmActive,
    ga4Active,
    monetagActive: false,
    adSenseActive,
    activeMonetagZones: [],
  };
}
