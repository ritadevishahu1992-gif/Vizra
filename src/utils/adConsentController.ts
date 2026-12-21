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
  adPersonalization?: boolean;
  personalization?: boolean;
  marketing?: boolean;
}

export interface GoogleConsentModeSignals {
  ad_storage: 'granted' | 'denied';
  ad_user_data: 'granted' | 'denied';
  ad_personalization: 'granted' | 'denied';
  analytics_storage: 'granted' | 'denied';
  functionality_storage: 'granted' | 'denied';
  personalization_storage: 'granted' | 'denied';
  security_storage: 'granted';
}

export const GTM_CONTAINER_ID = 'GTM-PKHBJKZ2';

export const EEA_UK_CH_REGION_CODES = [
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR',
  'DE', 'GR', 'HU', 'IS', 'IE', 'IT', 'LV', 'LI', 'LT', 'LU',
  'MT', 'NL', 'NO', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE',
  'GB', 'CH',
] as const;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    __VIZRA_LAST_CONSENT_SIGNAL__?: string;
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

/**
 * Ensures `window.gtag` pushes a genuine `Arguments` object into `window.dataLayer`.
 * Google Tag Manager and Google Tag Assistant require `Arguments` (not plain JS Arrays)
 * to parse `gtag('consent', 'default' | 'update', ...)` commands reliably.
 */
export function ensureGtagShim(): void {
  if (typeof window === 'undefined') return;
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    // eslint-disable-next-line prefer-rest-params
    window.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer?.push(arguments);
    };
  }
}

/**
 * Maps VIZRA consent preferences to exact Google Consent Mode v2 signals:
 *  - Analytics cookies          -> analytics_storage
 *  - Advertising cookies        -> ad_storage, ad_user_data
 *  - Ad Personalization         -> ad_personalization (requires explicit advertising AND adPersonalization consent; NEVER functional alone)
 *  - Functional cookies         -> functionality_storage
 *  - Personalization cookies    -> personalization_storage
 *  - Necessary cookies          -> security_storage (always granted)
 */
export function isGlobalPrivacyControlEnabled(): boolean {
  try {
    return (
      typeof navigator !== 'undefined' &&
      (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true
    );
  } catch {
    return false;
  }
}

export function mapConsentToGoogleSignals(
  consent: AdConsentSnapshot | null,
  options?: { isMinorOrYouth?: boolean; gpcActive?: boolean }
): {
  analyticsGranted: boolean;
  advertisingGranted: boolean;
  adPersonalizationGranted: boolean;
  personalizationGranted: boolean;
  functionalGranted: boolean;
  gpcActive: boolean;
  signals: GoogleConsentModeSignals;
} {
  const isMinor = Boolean(options?.isMinorOrYouth);
  const gpcActive =
    typeof options?.gpcActive === 'boolean'
      ? options.gpcActive
      : isGlobalPrivacyControlEnabled();
  const analyticsGranted = !isMinor && Boolean(consent?.analytics);
  const advertisingGranted =
    !isMinor && Boolean(consent?.advertising ?? consent?.marketing);
  const functionalGranted = !isMinor && Boolean(consent?.functional);
  const rawPersonalization =
    typeof consent?.personalization === 'boolean'
      ? consent.personalization
      : functionalGranted;
  const personalizationGranted = !isMinor && rawPersonalization;
  // Ad personalization NEVER inherits from functional or workspace personalization consent,
  // and Global Privacy Control (GPC) forces ad_user_data & ad_personalization to denied.
  const adUserDataGranted = !isMinor && !gpcActive && advertisingGranted;
  const adPersonalizationGranted =
    !isMinor && !gpcActive && advertisingGranted && Boolean(consent?.adPersonalization);

  const signals: GoogleConsentModeSignals = {
    ad_storage: advertisingGranted ? 'granted' : 'denied',
    ad_user_data: adUserDataGranted ? 'granted' : 'denied',
    ad_personalization: adPersonalizationGranted ? 'granted' : 'denied',
    analytics_storage: analyticsGranted ? 'granted' : 'denied',
    functionality_storage: functionalGranted ? 'granted' : 'denied',
    personalization_storage: personalizationGranted ? 'granted' : 'denied',
    security_storage: 'granted',
  };

  return {
    analyticsGranted,
    advertisingGranted,
    adPersonalizationGranted,
    personalizationGranted,
    functionalGranted,
    gpcActive,
    signals,
  };
}

/**
 * Updates Google Consent Mode v2 signals and AdSense non-personalized / pause flags.
 * - First-time visitors (`consent === null` and `!forceUpdate`): preserves the `<head>`
 *   `gtag('consent', 'default', denied)` state cleanly without firing a premature `update`.
 * - Explicit user choices (`consent !== null` or `forceUpdate`): transmits exact Consent Mode v2
 *   `update` signals via `window.gtag('consent', 'update', ...)` and a `vizra_consent_update`
 *   dataLayer event, deduplicating identical signals across SPA route transitions.
 * - AdSense script & request flags remain strictly scoped to eligible editorial routes.
 */
export function applyGoogleConsentModeUpdate(
  consent: AdConsentSnapshot | null,
  options: {
    pathname: string;
    isMinorOrYouth?: boolean;
    isAuthenticated?: boolean;
    timeZoneOverride?: string;
    forceUpdate?: boolean;
  }
): {
  analyticsGranted: boolean;
  advertisingGranted: boolean;
  adPersonalizationGranted: boolean;
  personalizationGranted: boolean;
  functionalGranted: boolean;
  gpcActive: boolean;
  signals: GoogleConsentModeSignals;
  emittedUpdate: boolean;
} {
  const isMinor = Boolean(options.isMinorOrYouth);
  const isChatRoute = isChatInterfaceRoute(options.pathname);
  const isEligible = isAdEligibleRoute(options.pathname);

  const mapped = mapConsentToGoogleSignals(consent, { isMinorOrYouth: isMinor });
  const editorialAdsAllowed =
    !isMinor && !isChatRoute && isEligible && mapped.advertisingGranted;
  let emittedUpdate = false;

  if (typeof window === 'undefined') {
    return { ...mapped, emittedUpdate };
  }

  ensureGtagShim();

  try {
    const shouldEmitConsentUpdate = Boolean(consent !== null || options.forceUpdate);
    if (shouldEmitConsentUpdate) {
      const serialized = JSON.stringify(mapped.signals);
      if (options.forceUpdate || window.__VIZRA_LAST_CONSENT_SIGNAL__ !== serialized) {
        window.gtag?.('consent', 'update', mapped.signals);
        window.gtag?.('set', 'ads_data_redaction', !mapped.advertisingGranted || mapped.gpcActive);
        window.dataLayer?.push({
          event: 'vizra_consent_update',
          vizra_consent: mapped.signals,
          gpc_active: mapped.gpcActive,
        });
        window.__VIZRA_LAST_CONSENT_SIGNAL__ = serialized;
        emittedUpdate = true;
      }
    }

    const adsbygoogle = (window.adsbygoogle = window.adsbygoogle || []);
    adsbygoogle.requestNonPersonalizedAds =
      editorialAdsAllowed && mapped.adPersonalizationGranted && !mapped.gpcActive ? 0 : 1;
    // Pause ad requests whenever user is minor, on non-editorial/chat routes, or without Advertising consent
    const shouldPause =
      isMinor || isChatRoute || !isEligible || !mapped.advertisingGranted;
    adsbygoogle.pauseAdRequests = shouldPause ? 1 : 0;
  } catch {
    // Non-fatal if browser extensions block globals
  }

  return { ...mapped, emittedUpdate };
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
 * Removes Google Tag Manager script tags when optional Analytics and Advertising
 * consent are both withdrawn, on minor sessions, or on private application routes.
 * Consent Mode v2 `denied` commands remain preserved in window.dataLayer.
 */
export function removeGtmTags(): number {
  if (typeof document === 'undefined') return 0;
  let removed = 0;
  const matches = Array.from(document.querySelectorAll('script')).filter((el) => {
    const src = el.getAttribute?.('src') || '';
    return (
      el.getAttribute?.('data-vizra-gtm') === GTM_CONTAINER_ID ||
      el.getAttribute?.('data-vizra-gtm-loader') === GTM_CONTAINER_ID ||
      src.includes('googletagmanager.com/gtm.js')
    );
  });
  for (const node of matches) {
    node.parentNode?.removeChild(node);
    removed += 1;
  }
  return removed;
}

/**
 * Removes optional direct GA4 script tags when Analytics consent is withdrawn.
 */
export function removeOptionalDirectGa4Tags(): number {
  if (typeof document === 'undefined') return 0;
  let removed = 0;
  const matches = Array.from(document.querySelectorAll('script')).filter((el) => {
    const src = el.getAttribute?.('src') || '';
    return (
      Boolean(el.getAttribute?.('data-vizra-ga4')) ||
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

export function removeGoogleAnalyticsTags(): number {
  return removeOptionalDirectGa4Tags();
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
  personalizationConsentGranted: boolean;
  gtmActive: boolean;
  ga4Active: boolean;
  adSenseActive: boolean;
  purgedAutoAdsNodes: number;
}

/**
 * Master reconciliation entry point invoked on route change, consent change,
 * and authentication / age-assurance state updates.
 * - Ensures the single GTM container (GTM-PKHBJKZ2) is loaded after Consent Mode v2 defaults
 *   so Google Tag Assistant reliably populates its Consent tab on all visits.
 * - Keeps optional direct GA4, Vercel Analytics, and AdSense strictly gated behind consent
 *   and blocks/purges Auto Ads on all excluded routes and minor sessions.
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
  const isPrivateRoute = isInteractiveAppRoute(params.pathname);
  const exclusionReason = getAdExclusionReason(params.pathname);
  const routeEligible = exclusionReason === null;
  const allowVerificationMeta = isAdSenseVerificationMetaAllowed(params.pathname);

  const { analyticsGranted, advertisingGranted, personalizationGranted } =
    applyGoogleConsentModeUpdate(params.consent, {
      pathname: params.pathname,
      isMinorOrYouth,
      isAuthenticated,
      timeZoneOverride: params.timeZoneOverride,
    });

  // Sync passive publisher verification meta tag on homepage (for AdSense ownership check) & eligible editorial routes
  syncAdSenseMetaTag(allowVerificationMeta && !isChatRoute && !isMinorOrYouth);

  // Basic Consent Mode: load GTM strictly on non-private routes AFTER explicit Analytics or Advertising consent
  const canLoadGtm =
    !isMinorOrYouth && !isPrivateRoute && (analyticsGranted || advertisingGranted);
  const gtmActive = canLoadGtm ? ensureGtmLoaded() : (removeGtmTags(), false);

  // Optional direct GA4 & SPA page_view emission remain strictly gated behind Analytics consent & non-private routes
  let ga4Active = false;
  if (!isMinorOrYouth && !isPrivateRoute && analyticsGranted) {
    ga4Active = ensureGa4Loaded();
    emitConsentAwarePageView(params.pathname, params.consent, isMinorOrYouth);
  } else {
    removeOptionalDirectGa4Tags();
    resetAnalyticsPageViewTracker();
  }

  // Strictly restrict Google AdSense ad script to content-rich editorial routes (/blog/*, /blog, /docs, /knowledge)
  // and require explicit Advertising consent before injecting adsbygoogle.js.
  let adSenseActive = false;
  let purgedAutoAdsNodes = 0;
  const canServeEditorialAdScript =
    routeEligible && !isChatRoute && !isMinorOrYouth && advertisingGranted;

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
    personalizationConsentGranted: personalizationGranted,
    gtmActive,
    ga4Active,
    adSenseActive,
    purgedAutoAdsNodes,
  };
}
