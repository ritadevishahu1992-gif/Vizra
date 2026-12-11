import fs from 'fs';
import path from 'path';
import {
  PUBLIC_INDEXABLE_ROUTES,
  PUBLIC_NOINDEX_FOLLOW_ROUTES,
  PRIVATE_OR_UTILITY_ROUTES,
  injectSeoIntoHtml,
} from '../src/seo/routeMetadata';
import { resolveFullPrerenderSeoPayload } from '../src/seo/serverRouteMetadata';
import { generateAllPageSpecificOgImages } from './generateOgImages';
import {
  BRAND_STATIC_ASSET_FILES,
  ensurePublicBrandAssets,
} from '../src/server/seo/brandAssetsGenerator';
import { writePublicSitemaps } from '../src/server/seo/sitemapGenerator';
import { writePublicLlmsFiles } from '../src/server/knowledge/discoveryRenderer';
import { SITE_ORIGIN, buildRobotsTxt } from '../src/config/siteConfig';
import {
  buildCriticalCss,
  buildSelectiveFontPreloads,
  applyCriticalDeliveryOptimizations,
} from './optimizeCriticalDelivery';

/**
 * Post-build static route HTML pre-renderer for Edge CDN.
 *
 * Generates `dist/<route>/index.html` for all public indexable routes (with
 * self-referencing canonicals, `index, follow`, and AdSense head script) and all utility/private/diagnostic
 * routes (with `noindex, nofollow` and strict AdSense exclusion) so static CDN serves accurate
 * route-level metadata on initial HTTP fetch before JavaScript hydration.
 */
function prerenderStaticRoutes() {
  const rootDir = process.cwd();
  const distDir = path.resolve(rootDir, 'dist');
  const distIndexPath = path.join(distDir, 'index.html');

  const ogSummary = generateAllPageSpecificOgImages(
    rootDir,
    fs.existsSync(distDir) ? distDir : undefined
  );
  console.log(
    `[OG Images] Generated & synced ${ogSummary.totalCount} unique 1200x630 PNG social cards (${ogSummary.staticCount} static/knowledge + ${ogSummary.articleCount} blog articles).`
  );
  ensurePublicBrandAssets(rootDir, { force: true });
  writePublicLlmsFiles(rootDir, fs.existsSync(distDir) ? distDir : undefined);
  const robotsContent = buildRobotsTxt(SITE_ORIGIN);
  fs.writeFileSync(path.resolve(rootDir, 'public', 'robots.txt'), robotsContent, 'utf-8');
  if (fs.existsSync(distDir)) {
    fs.writeFileSync(path.join(distDir, 'robots.txt'), robotsContent, 'utf-8');
  }
  const sitemapBundle = writePublicSitemaps(
    rootDir,
    fs.existsSync(distDir) ? distDir : undefined
  );

  if (fs.existsSync(distDir)) {
    for (const asset of BRAND_STATIC_ASSET_FILES) {
      const srcPath = path.resolve(rootDir, 'public', asset.fileName);
      if (fs.existsSync(srcPath)) {
        fs.copyFileSync(srcPath, path.join(distDir, asset.fileName));
      }
    }
  }

  console.log(
    `[Sitemap] Generated /sitemap.xml index + ${sitemapBundle.stats.childSitemapCount} child sitemaps (${sitemapBundle.stats.totalSitemapUrls} canonical URLs).`
  );

  if (!fs.existsSync(distIndexPath)) {
    console.warn('[Prerender] dist/index.html not found; skipping static route pre-rendering.');
    return;
  }

  const rawBaseHtml = fs.readFileSync(distIndexPath, 'utf-8');
  const criticalBundle = buildCriticalCss(rootDir, distDir);
  const fontPreloadsHtml = buildSelectiveFontPreloads(distDir);
  const baseHtml = applyCriticalDeliveryOptimizations(rawBaseHtml, {
    criticalCss: criticalBundle.criticalCss,
    mainCssHref: criticalBundle.mainCssHref,
    fontPreloadsHtml,
  });

  if (criticalBundle.mainCssHref) {
    console.log(
      `[CriticalCSS] Inlined ${(criticalBundle.criticalCssBytes / 1024).toFixed(1)} KB critical CSS (from ${(criticalBundle.fullCssBytes / 1024).toFixed(1)} KB full stylesheet) + deferred ${criticalBundle.mainCssHref} asynchronously.`
    );
  }

  const routesToPrerender = [
    ...PUBLIC_INDEXABLE_ROUTES,
    ...PUBLIC_NOINDEX_FOLLOW_ROUTES,
    ...PRIVATE_OR_UTILITY_ROUTES,
  ];

  let generatedCount = 0;
  for (const route of routesToPrerender) {
    const payload = resolveFullPrerenderSeoPayload(route);
    const routeHtml = injectSeoIntoHtml(baseHtml, payload);

    if (route === '/') {
      fs.writeFileSync(distIndexPath, routeHtml, 'utf-8');
      generatedCount++;
      continue;
    }

    const cleanSegment = route.replace(/^\/+/, '');
    const routeDir = path.join(distDir, cleanSegment);
    fs.mkdirSync(routeDir, { recursive: true });
    fs.writeFileSync(path.join(routeDir, 'index.html'), routeHtml, 'utf-8');
    generatedCount++;
  }

  // Generate dedicated static 404.html with noindex, nofollow for edge CDN 404 responses
  const notFoundPayload = resolveFullPrerenderSeoPayload('/__404__');
  const notFoundHtml = injectSeoIntoHtml(baseHtml, notFoundPayload);
  fs.writeFileSync(path.join(distDir, '404.html'), notFoundHtml, 'utf-8');
  fs.writeFileSync(path.join(rootDir, 'public', '404.html'), notFoundHtml, 'utf-8');

  console.log(
    `[Prerender] Generated route-specific static HTML for ${generatedCount} routes + 404.html in dist/ (${PUBLIC_INDEXABLE_ROUTES.length} indexable + ${PUBLIC_NOINDEX_FOLLOW_ROUTES.length} public noindex,follow + ${PRIVATE_OR_UTILITY_ROUTES.length} private noindex,nofollow).`
  );
}

prerenderStaticRoutes();
