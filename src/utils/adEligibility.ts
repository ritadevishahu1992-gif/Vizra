/**
 * Centralized Advertising Eligibility Policy for VIZRA
 *
 * Single source of truth used by:
 *  - Client runtime AdSense/GTM consent controller (`adConsentController.ts`)
 *  - Static prerendering & SSR metadata injector (`routeMetadata.ts`)
 *  - Compliance & route audit verification scripts
 *
 * Google AdSense Policy Alignment:
 *  - Advertising is ONLY eligible on meaningful, content-rich public editorial
 *    and documentation routes with original publisher text.
 *  - Interactive workspaces, AI chat interfaces, creative studio tools,
 *    prompt utilities, pricing/checkout screens, roadmap/under-construction pages,
 *    authentication/account flows, dashboards, forms, legal policies, and error
 *    pages are STRICTLY EXCLUDED from advertising and Auto Ads injection.
 */

export const ADSENSE_CLIENT_ID = 'ca-pub-2808034055890408';

/**
 * Exact public editorial & long-form documentation routes eligible for advertising.
 * Strictly excludes marketing/app/tool/legal/low-content pages.
 */
export const AD_ELIGIBLE_EDITORIAL_EXACT_PATHS: ReadonlySet<string> = new Set<string>([
  '/docs',
  '/knowledge',
  '/blog',
]);

/**
 * Public editorial route prefixes eligible for advertising
 * (individual long-form editorial articles under `/blog/<slug>` or `/blog/<lang>/<slug>`).
 */
export const AD_ELIGIBLE_EDITORIAL_PREFIXES = ['/blog/'] as const;

/**
 * Application workspaces, interactive tools, authentication routes, dashboards,
 * roadmap/upcoming pages, conversion/form routes, legal documents, and APIs
 * where third-party advertising must NEVER load or inject DOM containers.
 */
export const AD_EXCLUDED_PATH_PREFIXES = [
  // Interactive AI chat, voice, and workspaces
  '/ai',
  '/live',
  '/workspace',
  '/studio',
  '/tools',
  '/explore',
  '/free-ai-prompt-optimizer',
  // Collaborations, roadmap, marketing & low-content routes
  '/collaborations',
  '/roadmap',
  '/pricing',
  '/features',
  '/about',
  '/authors',
  '/editorial-policy',
  '/compare',
  '/alternatives',
  '/achievements',
  '/vizra-vs-canva',
  '/vizra-vs-runway',
  '/vizra-vs-krea-ai',
  '/ai-creative-studio',
  '/ai-workspace-for-creators',
  '/ai-tools-for-motion-designers',
  '/ai-assistant-for-creative-work',
  // Account, dashboard, settings, history
  '/history',
  '/settings',
  '/dashboard',
  // Authentication & guardian verification flows
  '/auth',
  '/login',
  '/signup',
  '/register',
  '/parental-consent',
  // Admin & internal diagnostics
  '/admin',
  '/seo-diagnostics',
  '/crawler-audit',
  // Contact forms & legal / compliance disclosures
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
  '/childrens-privacy',
  '/data-deletion',
  // API & system paths
  '/api',
  '/ai-information',
] as const;

const EEA_UK_CH_EXTRA_TIMEZONES = new Set<string>([
  'atlantic/reykjavik',
  'atlantic/azores',
  'atlantic/canary',
  'atlantic/madeira',
  'atlantic/faroe',
  'arctic/longyearbyen',
]);

/**
 * Lightweight client-side EEA/UK/Switzerland region check using browser IANA timezone.
 * Used strictly to pause ad requests before explicit consent in EEA/UK/CH regions
 * without globally pausing ad requests for non-EEA visitors or first-time crawlers.
 */
export function isConsentRequiredRegion(timeZoneOverride?: string): boolean {
  try {
    const tz = (
      timeZoneOverride ??
      (typeof Intl !== 'undefined'
        ? Intl.DateTimeFormat().resolvedOptions().timeZone
        : '')
    )
      .trim()
      .toLowerCase();
    if (!tz) return false;
    return tz.startsWith('europe/') || EEA_UK_CH_EXTRA_TIMEZONES.has(tz);
  } catch {
    return false;
  }
}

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

export function isInteractiveAppRoute(pathname: string): boolean {
  const normalized = normalizeRoutePath(pathname);
  const interactivePrefixes = [
    '/ai',
    '/live',
    '/workspace',
    '/studio',
    '/tools',
    '/explore',
    '/free-ai-prompt-optimizer',
    '/history',
    '/settings',
    '/dashboard',
    '/auth',
    '/login',
    '/signup',
    '/register',
    '/parental-consent',
    '/admin',
    '/seo-diagnostics',
    '/crawler-audit',
  ];
  return interactivePrefixes.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`)
  );
}

export function getAdExclusionReason(pathname: string): string | null {
  const normalized = normalizeRoutePath(pathname);

  if (normalized === '/') {
    return 'excluded_root_landing';
  }

  for (const prefix of AD_EXCLUDED_PATH_PREFIXES) {
    if (normalized === prefix || normalized.startsWith(`${prefix}/`)) {
      return `excluded_prefix:${prefix}`;
    }
  }

  if (AD_ELIGIBLE_EDITORIAL_EXACT_PATHS.has(normalized)) {
    return null;
  }

  for (const prefix of AD_ELIGIBLE_EDITORIAL_PREFIXES) {
    if (normalized.startsWith(prefix) && normalized.length > prefix.length) {
      return null;
    }
  }

  return 'not_in_editorial_allowlist';
}

export function isAdEligibleRoute(pathname: string): boolean {
  return getAdExclusionReason(pathname) === null;
}

const ADSENSE_VERIFICATION_META_EXACT_PATHS: ReadonlySet<string> = new Set<string>([
  '/',
  '/features',
  '/about',
  '/docs',
  '/knowledge',
  '/blog',
]);

/**
 * Allows the passive `<meta name="google-adsense-account">` site-ownership tag
 * strictly on public verification routes (`/`, `/features`, `/about`, `/docs`,
 * `/knowledge`, `/blog`, `/blog/*`), matching VIZRA's published privacy &
 * advertising disclosures. Actual `adsbygoogle.js` execution remains further
 * restricted to `isAdEligibleRoute()` (`/docs`, `/knowledge`, `/blog`, `/blog/*`)
 * with explicit adult Advertising consent.
 */
export function isAdSenseVerificationMetaAllowed(pathname: string): boolean {
  const normalized = normalizeRoutePath(pathname);
  if (ADSENSE_VERIFICATION_META_EXACT_PATHS.has(normalized)) {
    return true;
  }
  return AD_ELIGIBLE_EDITORIAL_PREFIXES.some(
    (prefix) => normalized.startsWith(prefix) && normalized.length > prefix.length
  );
}
