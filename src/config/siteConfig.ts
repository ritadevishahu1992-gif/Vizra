/**
 * Centralized Site Origin, Domain Migration & Crawler Configuration
 *
 * Single source of truth for canonical URLs across:
 * - React head metadata & Schema.org @id entity graph
 * - Static & SSR HTML prehydration
 * - XML Sitemaps, /llms.txt, /llms-full.txt & /robots.txt
 * - Optional environment-gated canonical host 301 redirect middleware
 *
 * Premature Redirect Safety:
 * Defaults strictly to `https://vizra.vercel.app` and leaves custom-domain
 * host redirects DISABLED until `ENABLE_CANONICAL_DOMAIN_REDIRECT=true`
 * and `SITE_URL` / `CANONICAL_DOMAIN_HOST` are configured on deployment.
 */

const DEFAULT_CANONICAL_ORIGIN = 'https://vizra.vercel.app';

function readEnvVar(keys: string[]): string | undefined {
  for (const key of keys) {
    if (
      typeof import.meta !== 'undefined' &&
      (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.[key]
    ) {
      const val = (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.[
        key
      ];
      if (val && val.trim()) return val.trim();
    }
    if (typeof process !== 'undefined' && process.env?.[key]) {
      const val = process.env[key];
      if (val && val.trim()) return val.trim();
    }
  }
  return undefined;
}

export function normalizeOrigin(rawUrl: string | undefined): string {
  if (!rawUrl) return DEFAULT_CANONICAL_ORIGIN;
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  try {
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withProtocol);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return DEFAULT_CANONICAL_ORIGIN;
    }
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return DEFAULT_CANONICAL_ORIGIN;
  }
}

export const SITE_URL = normalizeOrigin(
  readEnvVar(['VITE_SITE_URL', 'SITE_URL'])
);

export const SITE_ORIGIN = SITE_URL;

export const SITE_HOST = (() => {
  try {
    return new URL(SITE_URL).host;
  } catch {
    return 'vizra.vercel.app';
  }
})();

export const CANONICAL_DOMAIN_HOST = (
  readEnvVar(['CANONICAL_DOMAIN_HOST']) || SITE_HOST
).toLowerCase();

export const ENABLE_CANONICAL_DOMAIN_REDIRECT =
  readEnvVar(['ENABLE_CANONICAL_DOMAIN_REDIRECT']) === 'true';

export const SITE_NAME = 'VIZRA';
export const SITE_FULL_NAME = 'VIZRA AI Creative Studio';
export const BRAND_LOGO_URL = `${SITE_URL}/icon-512.png`;
export const DEFAULT_OG_IMAGE = `${SITE_URL}/og/home.png`;
export const OG_IMAGE_WIDTH = '1200';
export const OG_IMAGE_HEIGHT = '630';
export const OG_IMAGE_ALT =
  'VIZRA Homepage — Your Ideas. One Intelligent Workspace.';

export function buildCanonicalUrl(routePath: string): string {
  if (!routePath || routePath === '/') return `${SITE_URL}/`;
  const clean = `/${routePath.replace(/^\/+|\/+$/g, '')}`;
  return `${SITE_URL}${clean}`;
}

export function buildRobotsTxt(origin: string = SITE_URL): string {
  const cleanOrigin = normalizeOrigin(origin);
  const sharedAllowRoutes = [
    'Allow: /',
    'Allow: /features',
    'Allow: /about',
    'Allow: /achievements',
    'Allow: /contact',
    'Allow: /docs',
    'Allow: /knowledge',
    'Allow: /knowledge/',
    'Allow: /blog',
    'Allow: /blog/',
    'Allow: /authors',
    'Allow: /authors/',
    'Allow: /editorial-policy',
    'Allow: /advertising-disclosure',
    'Allow: /privacy-policy',
    'Allow: /terms-and-conditions',
    'Allow: /cookie-policy',
    'Allow: /og/',
    'Allow: /og-image.png',
    'Allow: /ads.txt',
    'Allow: /sitemap.xml',
    'Allow: /sitemaps/',
    'Allow: /llms.txt',
    'Allow: /llms-full.txt',
  ];

  const sharedDisallowPrivate = [
    'Disallow: /api/',
    'Disallow: /admin/',
    'Disallow: /live$',
    'Disallow: /live/',
    'Disallow: /ai$',
    'Disallow: /ai/',
    'Disallow: /history$',
    'Disallow: /history/',
    'Disallow: /settings$',
    'Disallow: /settings/',
    'Disallow: /parental-consent$',
    'Disallow: /parental-consent/',
    'Disallow: /auth$',
    'Disallow: /auth/',
    'Disallow: /workspace$',
    'Disallow: /workspace/',
    'Disallow: /seo-diagnostics$',
    'Disallow: /seo-diagnostics/',
    'Disallow: /dashboard$',
    'Disallow: /dashboard/',
    'Disallow: /crawler-audit$',
    'Disallow: /crawler-audit/',
  ];

  const searchAgents = [
    '*',
    'Googlebot',
    'Bingbot',
    'OAI-SearchBot',
    'ChatGPT-User',
    'PerplexityBot',
    'Perplexity-User',
    'Claude-SearchBot',
    'Claude-User',
    'Applebot',
  ];

  const trainingAgents = [
    'GPTBot',
    'Google-Extended',
    'ClaudeBot',
    'CCBot',
    'Bytespider',
  ];

  const lines: string[] = [
    `# VIZRA AI Creative Studio — Crawler & Search Discovery Access Policy`,
    `# Canonical Host: ${cleanOrigin}`,
    `#`,
    `# Search indexing & retrieval bots are explicitly ALLOWED across public`,
    `# editorial, documentation, E-E-A-T, legal, /blog/*, /ads.txt, /og/*, and XML sitemaps.`,
    `# Foundation model training crawlers remain explicitly DISALLOWED by default.`,
    `# Private workspace, auth, admin, and API routes remain DISALLOWED for all bots.`,
    ``,
  ];

  for (const agent of searchAgents) {
    lines.push(`User-agent: ${agent}`);
    if (agent === '*') {
      lines.push(...sharedAllowRoutes);
    } else {
      lines.push(
        'Allow: /',
        'Allow: /achievements',
        'Allow: /docs',
        'Allow: /knowledge',
        'Allow: /knowledge/',
        'Allow: /blog',
        'Allow: /blog/',
        'Allow: /authors',
        'Allow: /authors/',
        'Allow: /editorial-policy',
        'Allow: /advertising-disclosure',
        'Allow: /llms.txt',
        'Allow: /llms-full.txt',
        'Allow: /og/',
        'Allow: /ads.txt',
        'Allow: /sitemap.xml',
        'Allow: /sitemaps/'
      );
    }
    lines.push(...sharedDisallowPrivate, ``);
  }

  lines.push(
    `# GOOGLE ADSENSE & AD QUALITY CRAWLERS — EXPLICITLY ALLOWED`
  );
  for (const adBot of ['Mediapartners-Google', 'AdsBot-Google']) {
    lines.push(
      `User-agent: ${adBot}`,
      `Allow: /`,
      `Allow: /blog`,
      `Allow: /blog/`,
      `Allow: /ads.txt`,
      ``
    );
  }

  lines.push(
    `# MODEL-TRAINING CRAWLERS — EXPLICITLY SEPARATED & OPTED OUT BY DEFAULT`
  );
  for (const bot of trainingAgents) {
    lines.push(`User-agent: ${bot}`, `Disallow: /`, ``);
  }

  lines.push(
    `Sitemap: ${cleanOrigin}/sitemap.xml`,
    `# LLMs Summary: ${cleanOrigin}/llms.txt`,
    `# LLMs Full Knowledge: ${cleanOrigin}/llms-full.txt`,
    `# Public Knowledge Base: ${cleanOrigin}/knowledge`,
    ``
  );

  return lines.join('\n');
}

export interface DomainMigrationStep {
  phase: string;
  action: string;
  verification: string;
}

export const CUSTOM_DOMAIN_MIGRATION_PLAN: DomainMigrationStep[] = [
  {
    phase: '1. DNS & TLS Provisioning',
    action:
      'Add apex (vizra.ai / chosen custom domain) A/ALIAS and www CNAME records in Vercel project settings and confirm SSL certificate issuance.',
    verification: 'Verify HTTPS resolves cleanly without certificate mismatch.',
  },
  {
    phase: '2. Environment Variable Swap',
    action:
      'Set SITE_URL, VITE_SITE_URL, APP_URL, and CANONICAL_DOMAIN_HOST to the new https:// custom domain while keeping ENABLE_CANONICAL_DOMAIN_REDIRECT=false during initial smoke check.',
    verification: 'Rebuild project so static prerendered HTML, sitemaps, and llms.txt adopt the new domain.',
  },
  {
    phase: '3. Controlled 301 Cutover',
    action:
      'Set ENABLE_CANONICAL_DOMAIN_REDIRECT=true so legacy vizra.vercel.app requests return HTTP 301 preserving path and query parameters to the canonical custom domain.',
    verification: 'Test curl -I on / and /knowledge/omnia from vizra.vercel.app to confirm 301 Location header.',
  },
  {
    phase: '4. Search & AI Indexing Sync',
    action:
      'Add the new custom domain property in Google Search Console and Bing Webmaster Tools, run Change of Address from vizra.vercel.app, and resubmit /sitemap.xml.',
    verification: 'Confirm /sitemap.xml, /robots.txt, /llms.txt, and Schema.org @id URLs all reference the custom domain.',
  },
];
