import fs from 'fs';
import path from 'path';
import http from 'http';
import type { AddressInfo } from 'net';
import {
  PUBLIC_INDEXABLE_ROUTES,
  PUBLIC_NOINDEX_FOLLOW_ROUTES,
  PRIVATE_OR_UTILITY_ROUTES,
  resolveRouteSeoPayload,
  applySeoToDocument,
  injectSeoIntoHtml,
} from '../src/seo/routeMetadata';
import { resolveFullPrerenderSeoPayload } from '../src/seo/serverRouteMetadata';
import { STATIC_PAGE_OG_SPECS } from '../src/seo/ogCatalog';
import { getPublishedBlogSummaries } from '../src/data/blogSummaries';
import { createExpressApp } from '../server';

interface AuditFailure {
  scope: string;
  route: string;
  reason: string;
}

const failures: AuditFailure[] = [];

function fail(scope: string, route: string, reason: string) {
  failures.push({ scope, route, reason });
  console.error(`  ✗ [${scope}] ${route}: ${reason}`);
}

function countTag(html: string, re: RegExp): number {
  return (html.match(re) || []).length;
}

function extractMeta(html: string, attr: 'name' | 'property', key: string): string | null {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`<meta\\s+${attr}="${escaped}"\\s+content="([^"]*)"`, 'i');
  const match = html.match(re);
  return match ? match[1] : null;
}

function inspectPngBuffer(buf: Buffer): { valid: boolean; width: number; height: number } {
  if (
    buf.length < 24 ||
    buf[0] !== 0x89 ||
    buf[1] !== 0x50 ||
    buf[2] !== 0x4e ||
    buf[3] !== 0x47
  ) {
    return { valid: false, width: 0, height: 0 };
  }
  return {
    valid: true,
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

function httpGet(
  port: number,
  urlPath: string
): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: Buffer }> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      `http://127.0.0.1:${port}${urlPath}`,
      { method: 'GET', timeout: 10000 },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c) => chunks.push(Buffer.from(c)));
        res.on('end', () => {
          resolve({
            status: res.statusCode || 0,
            headers: res.headers,
            body: Buffer.concat(chunks),
          });
        });
      }
    );
    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error(`Timeout GET ${urlPath}`));
    });
    req.end();
  });
}

function testSpaNavigationTransitions(): { passed: boolean; testedCount: number } {
  interface MockEl {
    tagName: string;
    id: string;
    type: string;
    textContent: string;
    attrs: Record<string, string>;
    setAttribute(k: string, v: string): void;
    getAttribute(k: string): string | null;
    remove(): void;
  }

  const headChildren: MockEl[] = [];
  const createEl = (tag: string): MockEl => ({
    tagName: tag.toUpperCase(),
    id: '',
    type: '',
    textContent: '',
    attrs: {},
    setAttribute(k: string, v: string) {
      this.attrs[k] = v;
    },
    getAttribute(k: string) {
      return this.attrs[k] ?? null;
    },
    remove() {
      const idx = headChildren.indexOf(this);
      if (idx !== -1) headChildren.splice(idx, 1);
    },
  });

  const mockDocument = {
    title: '',
    documentElement: {
      attrs: {} as Record<string, string>,
      setAttribute(k: string, v: string) {
        this.attrs[k] = v;
      },
    },
    createElement: (tag: string) => createEl(tag),
    head: {
      appendChild: (el: MockEl) => {
        if (!headChildren.includes(el)) headChildren.push(el);
        return el;
      },
      querySelectorAll: (selector: string): MockEl[] => {
        const metaMatch = selector.match(/^meta\[(name|property)="([^"]+)"\]$/);
        if (metaMatch) {
          const [, attr, val] = metaMatch;
          return headChildren.filter((el) => el.tagName === 'META' && el.getAttribute(attr) === val);
        }
        const scriptSrcMatch = selector.match(/^script\[src\*="([^"]+)"\]$/);
        if (scriptSrcMatch) {
          const [, sub] = scriptSrcMatch;
          return headChildren.filter(
            (el) => el.tagName === 'SCRIPT' && (el.getAttribute('src') || '').includes(sub)
          );
        }
        if (selector === 'link[rel="canonical"]') {
          return headChildren.filter(
            (el) => el.tagName === 'LINK' && el.getAttribute('rel') === 'canonical'
          );
        }
        if (selector === 'link[rel="alternate"][hreflang]') {
          return headChildren.filter(
            (el) =>
              el.tagName === 'LINK' &&
              el.getAttribute('rel') === 'alternate' &&
              el.getAttribute('hreflang') !== null
          );
        }
        if (selector === 'script[type="application/ld+json"]') {
          return headChildren.filter(
            (el) =>
              el.tagName === 'SCRIPT' &&
              (el.type === 'application/ld+json' || el.getAttribute('type') === 'application/ld+json')
          );
        }
        return [];
      },
    },
  };

  const prevDoc = (globalThis as any).document;
  (globalThis as any).document = mockDocument;

  const sequence = [
    '/',
    '/features',
    '/tools',
    '/studio',
    '/explore',
    '/pricing',
    '/docs',
    '/about',
    '/contact',
    '/collaborations',
    '/blog',
    '/blog/what-is-artificial-intelligence-complete-guide',
    '/privacy-policy',
    '/ai',
    '/workspace',
    '/history',
    '/settings',
    '/seo-diagnostics',
    '/blog/large-language-models-technology-behind-ai-chatbots',
    '/does-not-exist-404',
    '/terms-and-conditions',
  ];

  let allOk = true;
  try {
    for (const route of sequence) {
      const payload = resolveRouteSeoPayload(route);
      applySeoToDocument(payload);

      const ogImg = mockDocument.head.querySelectorAll('meta[property="og:image"]');
      const ogTitle = mockDocument.head.querySelectorAll('meta[property="og:title"]');
      const twImg = mockDocument.head.querySelectorAll('meta[name="twitter:image"]');
      const artPub = mockDocument.head.querySelectorAll('meta[property="article:published_time"]');
      const canonical = mockDocument.head.querySelectorAll('link[rel="canonical"]');

      if (payload.includeSocialPreview) {
        if (
          ogImg.length !== 1 ||
          ogTitle.length !== 1 ||
          twImg.length !== 1 ||
          canonical.length !== 1
        ) {
          fail('SPA Nav', route, 'Missing or duplicate OG/Twitter/canonical tags after transition');
          allOk = false;
        } else if (
          ogImg[0].getAttribute('content') !== payload.ogImage ||
          twImg[0].getAttribute('content') !== payload.twitterImage ||
          canonical[0].getAttribute('href') !== payload.canonicalUrl
        ) {
          fail('SPA Nav', route, `Stale tag values after navigating to ${route}`);
          allOk = false;
        }
        if (payload.articlePublishedTime && artPub.length !== 1) {
          fail('SPA Nav', route, 'Missing article:published_time on dated blog article route');
          allOk = false;
        }
        if (!payload.articlePublishedTime && artPub.length !== 0) {
          fail('SPA Nav', route, 'Stale article:published_time remained after leaving blog article');
          allOk = false;
        }
      } else {
        if (ogImg.length !== 0 || ogTitle.length !== 0 || twImg.length !== 0 || artPub.length !== 0) {
          fail('SPA Nav', route, 'OG/Twitter/article tags were NOT stripped on private or 404 route');
          allOk = false;
        }
      }
    }
  } finally {
    (globalThis as any).document = prevDoc;
  }

  return { passed: allOk, testedCount: sequence.length };
}

async function main() {
  const rootDir = process.cwd();
  const distDir = path.resolve(rootDir, 'dist');
  const allPublicRoutes = Array.from(
    new Set([...PUBLIC_INDEXABLE_ROUTES, ...PUBLIC_NOINDEX_FOLLOW_ROUTES])
  );
  const publishedPosts = getPublishedBlogSummaries();

  console.log('======================================================================');
  console.log('  VIZRA — COMPLETE PAGE-SPECIFIC OPEN GRAPH VERIFICATION SUITE        ');
  console.log('======================================================================');
  console.log(
    `Public routes to audit: ${allPublicRoutes.length} (${STATIC_PAGE_OG_SPECS.length} static/knowledge + ${publishedPosts.length} blog articles)`
  );
  console.log(`Private/utility routes to audit: ${PRIVATE_OR_UTILITY_ROUTES.length}\n`);

  // 1. Metadata & OG Image Uniqueness across ALL public routes
  const seenTitles = new Map<string, string>();
  const seenDescs = new Map<string, string>();
  const seenCanonicals = new Map<string, string>();
  const seenOgImages = new Map<string, string>();

  for (const route of allPublicRoutes) {
    const payload = resolveFullPrerenderSeoPayload(route);
    if (!payload.includeSocialPreview) {
      fail('Public Metadata', route, 'includeSocialPreview is false on a public route');
      continue;
    }
    if (!payload.ogImage || !payload.ogImage.startsWith('https://vizra.vercel.app/og/')) {
      fail('Public Metadata', route, `Unexpected og:image URL "${payload.ogImage}"`);
    }
    if (route !== '/' && payload.ogImage === 'https://vizra.vercel.app/og/home.png') {
      fail('Uniqueness', route, 'Reused homepage OG image (/og/home.png) on non-homepage route');
    }
    if (payload.ogImageWidth !== '1200' || payload.ogImageHeight !== '630') {
      fail(
        'Dimensions',
        route,
        `Expected 1200x630 in metadata, got ${payload.ogImageWidth}x${payload.ogImageHeight}`
      );
    }
    if (!payload.twitterCard || payload.twitterImage !== payload.ogImage) {
      fail('Twitter Card', route, 'Missing or mismatched twitter:card / twitter:image');
    }

    if (seenTitles.has(payload.title)) {
      fail('Uniqueness', route, `Duplicate title shared with ${seenTitles.get(payload.title)}`);
    } else {
      seenTitles.set(payload.title, route);
    }
    if (seenDescs.has(payload.description)) {
      fail('Uniqueness', route, `Duplicate description shared with ${seenDescs.get(payload.description)}`);
    } else {
      seenDescs.set(payload.description, route);
    }
    if (payload.canonicalUrl) {
      if (seenCanonicals.has(payload.canonicalUrl)) {
        fail('Uniqueness', route, `Duplicate canonical shared with ${seenCanonicals.get(payload.canonicalUrl)}`);
      } else {
        seenCanonicals.set(payload.canonicalUrl, route);
      }
    }
    if (payload.ogImage) {
      if (seenOgImages.has(payload.ogImage)) {
        fail('Uniqueness', route, `Duplicate og:image shared with ${seenOgImages.get(payload.ogImage)}`);
      } else {
        seenOgImages.set(payload.ogImage, route);
      }
    }

    // Blog articles (excluding /blog/category/* collection hubs) must have article:* OG metadata
    if (route.startsWith('/blog/') && !route.startsWith('/blog/category/')) {
      if (
        payload.ogType !== 'article' ||
        !payload.articlePublishedTime ||
        !payload.articleAuthor ||
        !payload.articleSection
      ) {
        fail('Blog Article OG', route, 'Missing og:type=article or article:published_time/author/section');
      }
    }

    // Verify static PNG exists in public/ and dist/ with exact 1200x630 dimensions
    const ogRelPath = new URL(payload.ogImage!).pathname.replace(/^\/+/, '');
    const publicPngPath = path.join(rootDir, 'public', ogRelPath);
    if (!fs.existsSync(publicPngPath)) {
      fail('Public PNG', route, `Missing file public/${ogRelPath}`);
    } else {
      const buf = fs.readFileSync(publicPngPath);
      const info = inspectPngBuffer(buf);
      if (!info.valid || info.width !== 1200 || info.height !== 630) {
        fail('Public PNG', route, `Invalid PNG or dimensions ${info.width}x${info.height} at public/${ogRelPath}`);
      }
      if (buf.length > 300 * 1024) {
        fail('Public PNG', route, `Oversized PNG (${buf.length} bytes > 300KB) at public/${ogRelPath}`);
      }
    }

    if (fs.existsSync(distDir)) {
      const distPngPath = path.join(distDir, ogRelPath);
      if (!fs.existsSync(distPngPath)) {
        fail('Dist PNG', route, `Missing built file dist/${ogRelPath}`);
      }

      // Check prerendered HTML for zero duplicate tags & exact OG/Twitter values
      const htmlPath =
        route === '/'
          ? path.join(distDir, 'index.html')
          : path.join(distDir, route.replace(/^\/+/, ''), 'index.html');
      if (!fs.existsSync(htmlPath)) {
        fail('Prerender HTML', route, `Missing prerendered HTML at ${htmlPath}`);
      } else {
        const html = fs.readFileSync(htmlPath, 'utf-8');
        const singleChecks: [string, RegExp][] = [
          ['title', /<title[^>]*>/gi],
          ['description', /<meta\s+name="description"/gi],
          ['canonical', /<link\s+rel="canonical"/gi],
          ['og:title', /<meta\s+property="og:title"/gi],
          ['og:description', /<meta\s+property="og:description"/gi],
          ['og:type', /<meta\s+property="og:type"/gi],
          ['og:url', /<meta\s+property="og:url"/gi],
          ['og:image', /<meta\s+property="og:image"/gi],
          ['og:image:width', /<meta\s+property="og:image:width"/gi],
          ['og:image:height', /<meta\s+property="og:image:height"/gi],
          ['og:image:alt', /<meta\s+property="og:image:alt"/gi],
          ['og:site_name', /<meta\s+property="og:site_name"/gi],
          ['twitter:card', /<meta\s+name="twitter:card"/gi],
          ['twitter:title', /<meta\s+name="twitter:title"/gi],
          ['twitter:description', /<meta\s+name="twitter:description"/gi],
          ['twitter:image', /<meta\s+name="twitter:image"/gi],
        ];
        for (const [label, regex] of singleChecks) {
          const c = countTag(html, regex);
          if (c !== 1) {
            fail('Prerender HTML', route, `Expected 1 ${label} tag, found ${c}`);
          }
        }
        const extractedOgImg = extractMeta(html, 'property', 'og:image');
        const extractedTwImg = extractMeta(html, 'name', 'twitter:image');
        if (extractedOgImg !== payload.ogImage || extractedTwImg !== payload.twitterImage) {
          fail(
            'Prerender HTML',
            route,
            `Mismatch in prerendered HTML og:image="${extractedOgImg}" vs expected "${payload.ogImage}"`
          );
        }
        if (route.startsWith('/blog/') && !route.startsWith('/blog/category/')) {
          if (
            countTag(html, /<meta\s+property="article:published_time"/gi) !== 1 ||
            countTag(html, /<meta\s+property="article:author"/gi) !== 1 ||
            countTag(html, /<meta\s+property="article:section"/gi) !== 1
          ) {
            fail('Prerender HTML', route, 'Missing article:* meta tags in prerendered blog article HTML');
          }
        }
      }
    }
  }

  // 2. Private Route Isolation Audit
  for (const privRoute of PRIVATE_OR_UTILITY_ROUTES) {
    const payload = resolveFullPrerenderSeoPayload(privRoute);
    if (payload.robots !== 'noindex, nofollow' || payload.includeSocialPreview) {
      fail('Private Route', privRoute, 'Private route must be noindex, nofollow with includeSocialPreview=false');
    }
    const baseHtml = fs.existsSync(path.join(rootDir, 'index.html'))
      ? fs.readFileSync(path.join(rootDir, 'index.html'), 'utf-8')
      : '';
    const rendered = injectSeoIntoHtml(baseHtml, payload);
    if (
      countTag(rendered, /<meta\s+property="og:/gi) !== 0 ||
      countTag(rendered, /<meta\s+name="twitter:/gi) !== 0 ||
      !rendered.includes('<meta name="robots" content="noindex, nofollow" />')
    ) {
      fail('Private Route', privRoute, 'Private route leaked OG/Twitter tags or missed noindex, nofollow');
    }
  }

  // 3. SPA Navigation Simulation
  const spaResult = testSpaNavigationTransitions();
  console.log(
    `  ${spaResult.passed ? '✓' : '✗'} [SPA Navigation] Tested ${spaResult.testedCount} sequential route transitions (public, blog article, private, 404).`
  );

  // 4. Live Ephemeral Express HTTP Verification (no persistent server left running)
  const { app } = await createExpressApp({
    attachFrontendMiddleware: false,
    aiClientOverride: null,
  });

  const server = await new Promise<http.Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const port = (server.address() as AddressInfo).port;
    let httpOkCount = 0;

    // Verify EVERY single unique OG image URL returns HTTP 200, image/png, 1200x630
    for (const [ogUrl, route] of seenOgImages.entries()) {
      const ogPathname = new URL(ogUrl).pathname;
      const res = await httpGet(port, ogPathname);
      const png = inspectPngBuffer(res.body);
      const ct = String(res.headers['content-type'] || '');
      if (
        res.status !== 200 ||
        !ct.includes('image/png') ||
        !png.valid ||
        png.width !== 1200 ||
        png.height !== 630
      ) {
        fail(
          'HTTP Image Delivery',
          ogPathname,
          `Route ${route}: HTTP ${res.status}, Content-Type="${ct}", PNG=${png.width}x${png.height}`
        );
      } else {
        httpOkCount++;
      }
    }
    console.log(
      `  ✓ [HTTP Image Delivery] Verified ${httpOkCount}/${seenOgImages.size} unique OG PNGs return HTTP 200, Content-Type: image/png, 1200x630.`
    );

    // Verify dynamic fallback for a future blog article not pre-rendered on disk
    const fallbackRes = await httpGet(port, '/og/articles/future-custom-ai-research-monograph.png');
    const fallbackPng = inspectPngBuffer(fallbackRes.body);
    if (
      fallbackRes.status !== 200 ||
      !String(fallbackRes.headers['content-type'] || '').includes('image/png') ||
      !fallbackPng.valid ||
      fallbackPng.width !== 1200 ||
      fallbackPng.height !== 630
    ) {
      fail(
        'Dynamic Fallback',
        '/og/articles/future-custom-ai-research-monograph.png',
        `Expected HTTP 200 1200x630 PNG fallback, got HTTP ${fallbackRes.status} ${fallbackPng.width}x${fallbackPng.height}`
      );
    } else {
      console.log(
        `  ✓ [Dynamic Fallback] Branded fallback PNG returned HTTP 200 (${fallbackPng.width}x${fallbackPng.height}, ${fallbackRes.body.length} bytes).`
      );
    }

    // Verify /api/* private header protection (X-Robots-Tag: noindex, nofollow)
    const apiRes = await httpGet(port, '/api/health');
    const apiRobots = String(apiRes.headers['x-robots-tag'] || '');
    if (!apiRobots.includes('noindex')) {
      fail('API Protection', '/api/health', `Expected X-Robots-Tag noindex on /api/health, got "${apiRobots}"`);
    } else {
      console.log(`  ✓ [API Protection] GET /api/health returned X-Robots-Tag: "${apiRobots}".`);
    }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  console.log('\n======================================================================');
  console.log(
    `  VERIFICATION RESULT: ${allPublicRoutes.length} public routes | ${seenOgImages.size} unique 1200x630 OG PNGs | ${failures.length} failures`
  );
  console.log('======================================================================');

  if (failures.length > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('OG Verification fatal error:', err);
  process.exit(1);
});
