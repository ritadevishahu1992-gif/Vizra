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

export const SITE_ORIGIN = normalizeOrigin(
  readEnvVar(['VITE_SITE_URL', 'SITE_URL'])
);

export const SITE_HOST = (() => {
  try {
    return new URL(SITE_ORIGIN).host;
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
export const BRAND_LOGO_URL = `${SITE_ORIGIN}/icon-512.png`;
export const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/og/home.png`;
export const OG_IMAGE_WIDTH = '1200';
export const OG_IMAGE_HEIGHT = '630';
export const OG_IMAGE_ALT =
  'VIZRA Homepage — Your Ideas. One Intelligent Workspace.';

export function buildCanonicalUrl(routePath: string): string {
  if (!routePath || routePath === '/') return `${SITE_ORIGIN}/`;
  const clean = `/${routePath.replace(/^\/+|\/+$/g, '')}`;
  return `${SITE_ORIGIN}${clean}`;
}

export function buildRobotsTxt(origin: string = SITE_ORIGIN): string {
  const cleanOrigin = normalizeOrigin(origin);
  const sharedAllowRoutes = [
    'Allow: /',
    'Allow: /compare',
    'Allow: /achievements',
    'Allow: /knowledge',
    'Allow: /knowledge/',
    'Allow: /ai-information',
    'Allow: /ai-information/',
    'Allow: /llms.txt',
    'Allow: /llms-full.txt',
    'Allow: /sitemap.xml',
    'Allow: /sitemaps/',
    'Allow: /og/',
    'Allow: /og-image.png',
    'Allow: /ads.txt',
    'Allow: /features',
    'Allow: /tools',
    'Allow: /studio',
    'Allow: /explore',
    'Allow: /pricing',
    'Allow: /about',
    'Allow: /collaborations',
    'Allow: /contact',
    'Allow: /docs',
    'Allow: /blog',
    'Allow: /editorial-policy',
    'Allow: /authors',
    'Allow: /authors/',
    'Allow: /ai-creative-studio',
    'Allow: /ai-workspace-for-creators',
    'Allow: /ai-tools-for-motion-designers',
    'Allow: /ai-assistant-for-creative-work',
    'Allow: /alternatives',
    'Allow: /vizra-vs-canva',
    'Allow: /vizra-vs-runway',
    'Allow: /vizra-vs-krea-ai',
    'Allow: /free-ai-prompt-optimizer',
    'Allow: /terms-and-conditions',
    'Allow: /privacy-policy',
    'Allow: /cookie-policy',
    'Allow: /advertising-disclosure',
    'Allow: /ai-disclaimer',
    'Allow: /acceptable-use-policy',
    'Allow: /childrens-privacy',
    'Allow: /data-deletion',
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
    `# VIZRA AI Creative Studio — Crawler & AI Discovery Access Policy`,
    `# Canonical Host: ${cleanOrigin}`,
    `#`,
    `# Search indexing & live AI retrieval bots are explicitly ALLOWED across`,
    `# public marketing, /compare, /achievements, /knowledge/*, /docs, /blog,`,
    `# /llms.txt, /llms-full.txt, /ai-information/*, and XML sitemaps.`,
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
        'Allow: /compare',
        'Allow: /achievements',
        'Allow: /knowledge',
        'Allow: /knowledge/',
        'Allow: /ai-information',
        'Allow: /ai-information/',
        'Allow: /llms.txt',
        'Allow: /llms-full.txt',
        'Allow: /og/',
        'Allow: /sitemap.xml',
        'Allow: /sitemaps/'
      );
    }
    lines.push(...sharedDisallowPrivate, ``);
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
    `# Structured Knowledge Hub: ${cleanOrigin}/ai-information`,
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
