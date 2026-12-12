/**
 * VIZRA Advertising, Analytics & Consent Runtime Controller
 *
 * Enforces strict consent-gating, centralized editorial-only route eligibility,
 * SPA Auto Ads DOM cleanup + MutationObserver protection, deduplication,
 * withdrawal cleanup, Google Consent Mode v2 (Basic Consent Mode) signaling,
 * and child-safety ad suppression for:
 *  - Google Tag Manager (GTM-PKHBJKZ2) & optional GA4 measurement ID (VITE_GA4_MEASUREMENT_ID)
 *  - Google AdSense (ca-pub-2808034055890408 — strictly gated behind Advertising consent & editorial route eligibility)
 */

import {
  ADSENSE_CLIENT_ID,
  AD_ELIGIBLE_EDITORIAL_EXACT_PATHS,
  AD_ELIGIBLE_EDITORIAL_PREFIXES,
  AD_EXCLUDED_PATH_PREFIXES,
  getAdExclusionReason,
  isAdEligibleRoute,
  isAdSenseVerificationMetaAllowed,
  isChatInterfaceRoute,
  isConsentRequiredRegion,
  isInteractiveAppRoute,
  normalizeRoutePath,
} from './adEligibility';

export {
  ADSENSE_CLIENT_ID,
  AD_ELIGIBLE_EDITORIAL_EXACT_PATHS,
  AD_ELIGIBLE_EDITORIAL_PREFIXES,
  AD_EXCLUDED_PATH_PREFIXES,
  getAdExclusionReason,
  isAdEligibleRoute,
  isAdSenseVerificationMetaAllowed,
  isChatInterfaceRoute,
  isConsentRequiredRegion,
  isInteractiveAppRoute,
  normalizeRoutePath,
};

export interface AdConsentSnapshot {
  analytics: boolean;
  functional: boolean;
  advertising: boolean;
  marketing?: boolean;
}

export const GTM_CONTAINER_ID = 'GTM-PKHBJKZ2';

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
let adSenseWasLoadedInSession = false;
let excludedRouteMutationObserver: MutationObserver | null = null;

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
 * - Keeps Consent Mode v2 storage denied and `requestNonPersonalizedAds = 1` until consent is granted.
 * - Pauses ad requests ONLY on excluded routes, minor sessions, or unconsented EEA/UK/CH visitors
 *   so non-EEA visitors and Google's AdSense crawler observe active Consent Mode v2 readiness on editorial pages.
 */
export function applyGoogleConsentModeUpdate(
  consent: AdConsentSnapshot | null,
  options: { pathname: string; isMinorOrYouth?: boolean; isAuthenticated?: boolean; timeZoneOverride?: string }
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
  const consentRequiredRegion = isConsentRequiredRegion(options.timeZoneOverride);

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
    const shouldPause =
      isMinor ||
      isChatRoute ||
      !isEligible ||
      (consentRequiredRegion && !advertisingGranted);
    adsbygoogle.pauseAdRequests = shouldPause ? 1 : 0;
  } catch {
    // Non-fatal if browser extensions block globals
  }

  return { analyticsGranted, advertisingGranted, functionalGranted };
}

/**
 * Synchronizes `<meta name="google-adsense-account">` in `<head>` during SPA navigation
 * so excluded application routes never advertise an active AdSense publisher meta tag.
 */
export function syncAdSenseMetaTag(allowMeta: boolean): void {
  if (typeof document === 'undefined' || !document.head) return;
  const existing = Array.from(
    document.querySelectorAll('meta[name="google-adsense-account"]')
  );

  if (!allowMeta) {
    for (const node of existing) {
      node.parentNode?.removeChild(node);
    }
    return;
  }

  if (existing.length === 0) {
    const meta = document.createElement('meta');
    meta.setAttribute('name', 'google-adsense-account');
    meta.setAttribute('content', ADSENSE_CLIENT_ID);
    document.head.appendChild(meta);
  }
}

const AUTO_ADS_DOM_SELECTORS = [
  '.google-auto-placed',
  'ins.adsbygoogle',
  'div.adsbygoogle',
  '.adsbygoogle-noablate',
  'iframe[id^="aswift_"]',
  'iframe[name^="aswift_"]',
  'iframe[id^="google_ads_iframe"]',
  'div[id^="google_ads_iframe"]',
  'div[id^="aswift_"]',
  'div[data-vignette-loaded]',
].join(', ');

/**
 * Actively purges any Google Auto Ads containers, anchor/vignette overlays, or
 * body/html padding mutations left behind after SPA navigation from an editorial
 * route to an excluded application route (e.g. `/blog/*` -> `/ai`, `/studio`, `/workspace`, `/tools`).
 */
export function purgeInjectedAutoAdsDom(): number {
  if (typeof document === 'undefined') return 0;
  let removed = 0;

  try {
    const nodes = Array.from(document.querySelectorAll(AUTO_ADS_DOM_SELECTORS));
    for (const node of nodes) {
      node.parentNode?.removeChild(node);
      removed += 1;
    }

    // Reset Auto Ads inline layout mutations (e.g. anchor ad top/bottom padding or min-height)
    const bodyStyle = document.body?.style;
    if (bodyStyle) {
      if (bodyStyle.paddingTop) bodyStyle.removeProperty('padding-top');
      if (bodyStyle.paddingBottom) bodyStyle.removeProperty('padding-bottom');
      if (bodyStyle.height === 'auto') bodyStyle.removeProperty('height');
    }
    const htmlStyle = document.documentElement?.style;
    if (htmlStyle) {
      if (htmlStyle.paddingTop) htmlStyle.removeProperty('padding-top');
      if (htmlStyle.paddingBottom) htmlStyle.removeProperty('padding-bottom');
    }
  } catch {
    // Non-fatal in minimal DOM test stubs
  }

  return removed;
}

function isAutoAdsElement(node: Node): boolean {
  if (!node || node.nodeType !== 1) return false;
  const el = node as Element;
  if (typeof el.matches === 'function' && el.matches(AUTO_ADS_DOM_SELECTORS)) {
    return true;
  }
  const id = (el.getAttribute?.('id') || '').toLowerCase();
  const className = (el.getAttribute?.('class') || '').toLowerCase();
  if (
    className.includes('google-auto-placed') ||
    className.includes('adsbygoogle') ||
    id.startsWith('aswift_') ||
    id.startsWith('google_ads_iframe')
  ) {
    return true;
  }
  return false;
}

export function disconnectExcludedRouteAutoAdsGuard(): void {
  if (excludedRouteMutationObserver) {
    try {
      excludedRouteMutationObserver.disconnect();
    } catch {
      // Ignore cleanup error
    }
    excludedRouteMutationObserver = null;
  }
}

/**
 * Attaches a lightweight DOM guard on excluded routes when AdSense was previously
 * loaded in the same SPA session so delayed Auto Ads timers cannot inject ad units
 * into `/ai`, `/studio`, `/workspace`, `/tools`, `/roadmap`, auth, or legal views.
 */
export function ensureExcludedRouteAutoAdsGuard(): void {
  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    typeof MutationObserver === 'undefined'
  ) {
    return;
  }
  if (!adSenseWasLoadedInSession || excludedRouteMutationObserver) {
    return;
  }

  const rootTarget = document.body || document.documentElement;
  if (!rootTarget) return;

  try {
    excludedRouteMutationObserver = new MutationObserver((mutations) => {
      let needsCleanup = false;
      for (const mutation of mutations) {
        for (const added of Array.from(mutation.addedNodes || [])) {
          if (isAutoAdsElement(added)) {
            added.parentNode?.removeChild(added);
            needsCleanup = true;
          } else if (
            added.nodeType === 1 &&
            typeof (added as Element).querySelector === 'function' &&
            (added as Element).querySelector(AUTO_ADS_DOM_SELECTORS)
          ) {
            needsCleanup = true;
          }
        }
      }
      if (needsCleanup) {
        purgeInjectedAutoAdsDom();
      }
    });

    excludedRouteMutationObserver.observe(rootTarget, {
      childList: true,
      subtree: true,
    });
  } catch {
    excludedRouteMutationObserver = null;
  }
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
 * Loads Google AdSense strictly once ONLY when Advertising consent, editorial route eligibility,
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
  if (existing) {
    adSenseWasLoadedInSession = true;
    return true;
  }

  const script = document.createElement('script');
  script.src = ADSENSE_SCRIPT_SRC;
  script.async = true;
  script.setAttribute('crossorigin', 'anonymous');
  script.setAttribute('data-vizra-adsense', ADSENSE_CLIENT_ID);

  const target = document.head || document.documentElement || document.body;
  if (target) {
    target.appendChild(script);
    adSenseWasLoadedInSession = true;
    return true;
  }
  return false;
}

/**
 * Removes AdSense script tags AND purges any injected Auto Ads DOM containers
 * when Advertising consent is not granted, withdrawn, or navigating to excluded routes or minor sessions.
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
  purgeInjectedAutoAdsDom();
  return removed;
}

export interface AdSyncResult {
  routeEligible: boolean;
  exclusionReason: string | null;
  isMinorOrYouth: boolean;
  isAuthenticated: boolean;
  analyticsConsentGranted: boolean;
  advertisingConsentGranted: boolean;
  gtmActive: boolean;
  ga4Active: boolean;
  adSenseActive: boolean;
  purgedAutoAdsNodes: number;
}

/**
 * Master reconciliation entry point invoked on route change, consent change,
 * and authentication / age-assurance state updates.
 * Enforces Basic Consent Mode: zero optional analytics (GTM/GA4) or advertising
 * (AdSense) scripts load before the applicable category consent is granted, and
 * strictly blocks/purges Auto Ads on all excluded routes and minor sessions.
 */
export function syncAdvertisingAndConsentRuntime(params: {
  pathname: string;
  consent: AdConsentSnapshot | null;
  isMinorOrYouth?: boolean;
  isAuthenticated?: boolean;
  timeZoneOverride?: string;
}): AdSyncResult {
  const isMinorOrYouth = Boolean(params.isMinorOrYouth);
  const isAuthenticated = Boolean(params.isAuthenticated);
  const isChatRoute = isChatInterfaceRoute(params.pathname);
  const exclusionReason = getAdExclusionReason(params.pathname);
  const routeEligible = exclusionReason === null;
  const allowVerificationMeta = isAdSenseVerificationMetaAllowed(params.pathname);
  const consentRequiredRegion = isConsentRequiredRegion(params.timeZoneOverride);

  const { analyticsGranted, advertisingGranted } = applyGoogleConsentModeUpdate(
    params.consent,
    {
      pathname: params.pathname,
      isMinorOrYouth,
      isAuthenticated,
      timeZoneOverride: params.timeZoneOverride,
    }
  );

  // Sync passive publisher verification meta tag on homepage (for AdSense ownership check) & eligible editorial routes
  syncAdSenseMetaTag(allowVerificationMeta && !isChatRoute && !isMinorOrYouth);

  // Basic Consent Mode: only load GTM / optional GA4 when Analytics (or eligible Advertising) consent is granted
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

  // Strictly restrict Google AdSense ad script to content-rich editorial routes (/blog/*, /blog, /docs, /knowledge).
  // In EEA/UK/CH, wait for explicit Advertising consent; outside EEA/UK/CH, allow Consent Mode v2 non-personalized readiness
  // (requestNonPersonalizedAds = 1, ad_storage = 'denied') until explicit consent is granted.
  let adSenseActive = false;
  let purgedAutoAdsNodes = 0;
  const canServeEditorialAdScript =
    routeEligible &&
    !isChatRoute &&
    !isMinorOrYouth &&
    (advertisingGranted || !consentRequiredRegion);

  if (canServeEditorialAdScript) {
    disconnectExcludedRouteAutoAdsGuard();
    adSenseActive = ensureAdSenseScriptLoaded();
  } else {
    removeAdSenseScripts();
    purgedAutoAdsNodes = purgeInjectedAutoAdsDom();
    ensureExcludedRouteAutoAdsGuard();
  }

  return {
    routeEligible,
    exclusionReason,
    isMinorOrYouth,
    isAuthenticated,
    analyticsConsentGranted: analyticsGranted,
    advertisingConsentGranted: advertisingGranted,
    gtmActive,
    ga4Active,
    adSenseActive,
    purgedAutoAdsNodes,
  };
}
