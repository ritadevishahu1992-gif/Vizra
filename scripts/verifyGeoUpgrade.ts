import fs from 'fs';
import path from 'path';
import {
  PUBLIC_INDEXABLE_ROUTES,
  resolveRouteSeoPayload,
} from '../src/seo/routeMetadata';
import { CORE_GEO_FAQS } from '../src/data/geoFaqs';
import { KNOWLEDGE_PAGES } from '../src/data/knowledgePagesData';
import { VIZRA_PRICING_PLANS, PRICING_COMPARISON_MATRIX } from '../src/data/pricingData';
import { SITE_ORIGIN } from '../src/config/siteConfig';

interface CheckResult {
  name: string;
  passed: boolean;
  details: string;
}

const results: CheckResult[] = [];

function record(name: string, passed: boolean, details: string) {
  results.push({ name, passed, details });
  const icon = passed ? 'PASS' : 'FAIL';
  console.log(`[${icon}] ${name}: ${details}`);
}

function extractTagContent(html: string, regex: RegExp): string[] {
  const out: string[] = [];
  let match: RegExpExecArray | null;
  const flags = regex.flags.includes('g') ? regex.flags : `${regex.flags}g`;
  const re = new RegExp(regex.source, flags);
  while ((match = re.exec(html)) !== null) {
    if (match[1]) out.push(match[1]);
  }
  return out;
}

function checkNoForbiddenClaimsOrSecrets(text: string, label: string) {
  const unverifiedRankPattern = /rank(?:s|ed)?\s+#1|#1\s+AI\s+creative|world's\s+best\s+AI/i;
  const secretPattern =
    /(AIza[0-9A-Za-z\-_]{30,}|gsk_[0-9A-Za-z]{20,}|sk-or-v1-[0-9A-Za-z]{20,}|SUPABASE_SERVICE_ROLE_KEY\s*=\s*[^\s]+)/;
  if (unverifiedRankPattern.test(text)) {
    record(`${label} claims check`, false, 'Detected unverified #1 / superiority claim.');
    return false;
  }
  if (secretPattern.test(text)) {
    record(`${label} secret hygiene`, false, 'Detected potential hardcoded credential.');
    return false;
  }
  return true;
}

function flattenJsonLdNodes(jsonLd: Record<string, unknown>[]): Record<string, unknown>[] {
  const nodes: Record<string, unknown>[] = [];
  for (const item of jsonLd) {
    nodes.push(item);
    const graph = item['@graph'];
    if (Array.isArray(graph)) {
      for (const gNode of graph) {
        if (gNode && typeof gNode === 'object') {
          nodes.push(gNode as Record<string, unknown>);
        }
      }
    }
  }
  return nodes;
}

async function runStaticChecks() {
  const rootDir = process.cwd();
  const distDir = path.resolve(rootDir, 'dist');

  // 1. Metadata uniqueness across all PUBLIC_INDEXABLE_ROUTES
  const titleMap = new Map<string, string[]>();
  const descMap = new Map<string, string[]>();
  let missingCanonicals = 0;

  for (const route of PUBLIC_INDEXABLE_ROUTES) {
    const payload = resolveRouteSeoPayload(route);
    if (!payload.canonicalUrl || !payload.canonicalUrl.startsWith(SITE_ORIGIN)) {
      missingCanonicals++;
    }
    const tList = titleMap.get(payload.title) || [];
    tList.push(route);
    titleMap.set(payload.title, tList);

    const dList = descMap.get(payload.description) || [];
    dList.push(route);
    descMap.set(payload.description, dList);
  }

  const dupTitles = Array.from(titleMap.entries()).filter(([, routes]) => routes.length > 1);
  const dupDescs = Array.from(descMap.entries()).filter(([, routes]) => routes.length > 1);

  record(
    'Unique Titles & Descriptions',
    dupTitles.length === 0 && dupDescs.length === 0 && missingCanonicals === 0,
    `${PUBLIC_INDEXABLE_ROUTES.length} routes checked; duplicate titles=${dupTitles.length}, duplicate descriptions=${dupDescs.length}, invalid canonicals=${missingCanonicals}`
  );

  // 2. Homepage preservation + SoftwareApplication JSON-LD check
  const homePayload = resolveRouteSeoPayload('/');
  const homeNodes = flattenJsonLdNodes(homePayload.jsonLd);
  const softwareNode = homeNodes.find((n) => n['@type'] === 'SoftwareApplication');
  const offers = Array.isArray(softwareNode?.offers) ? softwareNode.offers : [];
  const homePre = homePayload.prehydration;
  const homePreSerialized = `${homePre?.h1 || ''} ${homePre?.lead || ''}`;
  const heroPreserveOk =
    homePreSerialized.includes('An intelligent creative workspace') &&
    homePreSerialized.includes('Omnia') &&
    homePreSerialized.includes('Think, explore, and create with AI');

  const landingFile = fs.readFileSync(path.resolve(rootDir, 'src/components/HeroSection.tsx'), 'utf-8');
  const heroSourceOk =
    landingFile.includes('An intelligent creative workspace.') &&
    landingFile.includes('Powered by') &&
    landingFile.includes('Omnia') &&
    landingFile.includes('Think, explore, and create with AI.');

  record(
    'Homepage H1 & Intro Preservation',
    heroPreserveOk && heroSourceOk,
    'Live HeroSection.tsx and prehydration homepage retain original H1 and intro paragraph unchanged.'
  );

  record(
    'SoftwareApplication Schema',
    Boolean(
      softwareNode &&
        softwareNode.name === 'VIZRA' &&
        softwareNode.applicationCategory === 'MultimediaApplication' &&
        softwareNode.operatingSystem === 'Web' &&
        Array.isArray(softwareNode.featureList) &&
        softwareNode.featureList.length >= 6 &&
        offers.length === 5
    ),
    `Found SoftwareApplication(name=${String(softwareNode?.name)}, category=${String(softwareNode?.applicationCategory)}, offers=${offers.length})`
  );

  // 3. FAQ completeness across /, /docs, /compare, /knowledge/faq
  for (const faqRoute of ['/', '/docs', '/compare', '/knowledge/faq']) {
    const p = resolveRouteSeoPayload(faqRoute);
    const serialized = JSON.stringify(p.jsonLd);
    const missingQs = CORE_GEO_FAQS.filter((f) => !serialized.includes(f.q));
    record(
      `FAQPage Schema (${faqRoute})`,
      missingQs.length === 0,
      missingQs.length === 0
        ? `All ${CORE_GEO_FAQS.length} core GEO FAQ questions present in JSON-LD.`
        : `Missing ${missingQs.length} questions`
    );
  }

  // 4. Knowledge base 13 sub-routes + /compare + /achievements
  const requiredNewRoutes: string[] = [
    '/compare',
    '/achievements',
    '/knowledge',
    ...KNOWLEDGE_PAGES.map((p) => p.path),
  ];
  const missingDistHtml: string[] = [];
  let invalidJsonLdCount = 0;

  for (const r of requiredNewRoutes) {
    const targetHtml =
      r === '/'
        ? path.join(distDir, 'index.html')
        : path.join(distDir, r.replace(/^\/+/, ''), 'index.html');
    if (!fs.existsSync(targetHtml)) {
      missingDistHtml.push(r);
      continue;
    }
    const html = fs.readFileSync(targetHtml, 'utf-8');
    checkNoForbiddenClaimsOrSecrets(html, `dist:${r}`);
    const ldScripts = extractTagContent(
      html,
      /<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi
    );
    if (ldScripts.length === 0) invalidJsonLdCount++;
    for (const rawJson of ldScripts) {
      try {
        JSON.parse(rawJson);
      } catch {
        invalidJsonLdCount++;
      }
    }
  }

  record(
    'Prerendered GEO Pages & JSON-LD',
    missingDistHtml.length === 0 && invalidJsonLdCount === 0,
    `${requiredNewRoutes.length} routes verified (knowledge pages=${KNOWLEDGE_PAGES.length}), missing=${missingDistHtml.length}, invalidJsonLd=${invalidJsonLdCount}`
  );

  // 5. Semantic HTML Pricing table check in dist/index.html & dist/pricing/index.html
  for (const r of ['/', '/pricing', '/compare']) {
    const htmlPath =
      r === '/'
        ? path.join(distDir, 'index.html')
        : path.join(distDir, r.replace(/^\/+/, ''), 'index.html');
    const html = fs.existsSync(htmlPath) ? fs.readFileSync(htmlPath, 'utf-8') : '';
    const normalizedHtml = html.replace(/&amp;/g, '&');
    const hasSemanticTable =
      /<table[\s>]/i.test(html) &&
      /<caption[\s>]/i.test(html) &&
      /<th\s[^>]*scope="col"/i.test(html) &&
      /<th\s[^>]*scope="row"/i.test(html) &&
      PRICING_COMPARISON_MATRIX.every((row) => normalizedHtml.includes(row.attribute)) &&
      VIZRA_PRICING_PLANS.every((plan) => normalizedHtml.includes(plan.name));
    record(
      `Semantic Pricing Table (${r})`,
      hasSemanticTable,
      hasSemanticTable
        ? `Verified semantic <table>, <caption>, scope="col|row", and all 8 pricing attributes.`
        : 'Missing semantic pricing table markers in prerendered HTML.'
    );
  }

  // 6. Sitemap & llms.txt & robots.txt artifact validation
  const sitemapPath = path.resolve(rootDir, 'public', 'sitemap.xml');
  const pagesSitemapPath = path.resolve(rootDir, 'public', 'sitemaps', 'pages.xml');
  const sitemapXml = fs.existsSync(sitemapPath) ? fs.readFileSync(sitemapPath, 'utf-8') : '';
  const pagesXml = fs.existsSync(pagesSitemapPath) ? fs.readFileSync(pagesSitemapPath, 'utf-8') : '';

  const canonicalGeoInSitemap = [
    `${SITE_ORIGIN}/knowledge`,
    `${SITE_ORIGIN}/knowledge/about-vizra`,
    `${SITE_ORIGIN}/knowledge/omnia`,
    `${SITE_ORIGIN}/knowledge/groq-models`,
    `${SITE_ORIGIN}/knowledge/openrouter-models`,
    `${SITE_ORIGIN}/knowledge/creative-tools`,
    `${SITE_ORIGIN}/knowledge/features`,
    `${SITE_ORIGIN}/knowledge/pricing`,
    `${SITE_ORIGIN}/knowledge/security`,
    `${SITE_ORIGIN}/knowledge/governance`,
    `${SITE_ORIGIN}/knowledge/faq`,
    `${SITE_ORIGIN}/features`,
    `${SITE_ORIGIN}/achievements`,
  ].every((url) => pagesXml.includes(`<loc>${url}</loc>`));
  const thinGeoExcludedFromSitemap = [
    `${SITE_ORIGIN}/compare`,
  ].every((url) => !pagesXml.includes(`<loc>${url}</loc>`));
  const privateLeakInSitemap = [
    `<loc>${SITE_ORIGIN}/ai</loc>`,
    `<loc>${SITE_ORIGIN}/workspace</loc>`,
    `<loc>${SITE_ORIGIN}/admin`,
    `<loc>${SITE_ORIGIN}/settings</loc>`,
    `<loc>${SITE_ORIGIN}/history</loc>`,
  ].some((p) => pagesXml.includes(p) || sitemapXml.includes(p));
  record(
    'Sitemaps XML & Route Coverage',
    sitemapXml.includes('<sitemapindex') &&
      pagesXml.includes('<urlset') &&
      canonicalGeoInSitemap &&
      thinGeoExcludedFromSitemap &&
      !privateLeakInSitemap,
    `Sitemap index + pages.xml include /knowledge and all public /knowledge/* documentation pages while excluding thin comparison and private routes.`
  );

  const llmsTxt = fs.readFileSync(path.resolve(rootDir, 'public', 'llms.txt'), 'utf-8');
  const llmsFullTxt = fs.readFileSync(path.resolve(rootDir, 'public', 'llms-full.txt'), 'utf-8');
  const robotsTxt = fs.readFileSync(path.resolve(rootDir, 'public', 'robots.txt'), 'utf-8');

  checkNoForbiddenClaimsOrSecrets(llmsTxt, 'public/llms.txt');
  checkNoForbiddenClaimsOrSecrets(llmsFullTxt, 'public/llms-full.txt');

  const llmsComplete =
    llmsTxt.includes('/compare') &&
    llmsTxt.includes('/achievements') &&
    llmsTxt.includes('/knowledge/ai-models') &&
    llmsFullTxt.includes('/knowledge/openrouter-models') &&
    llmsFullTxt.includes('/knowledge/groq-models');
  record(
    'llms.txt & llms-full.txt Completeness',
    llmsComplete,
    'Both llms.txt and llms-full.txt index /compare, /achievements, /knowledge/*, and pricing.'
  );

  const robotsOk =
    robotsTxt.includes('Allow: /compare') &&
    robotsTxt.includes('Allow: /achievements') &&
    robotsTxt.includes('Allow: /knowledge') &&
    robotsTxt.includes('Allow: /ai-information') &&
    robotsTxt.includes('Disallow: /api/') &&
    robotsTxt.includes(`Sitemap: ${SITE_ORIGIN}/sitemap.xml`);
  record('robots.txt Discovery Rules', robotsOk, 'Public GEO/AI endpoints allowed; private APIs/workspaces disallowed.');
}

async function runLiveHttpChecks(baseUrl: string) {
  const endpoints = [
    { path: '/robots.txt', expectedType: 'text/plain', mustInclude: 'Allow: /knowledge' },
    { path: '/sitemap.xml', expectedType: 'xml', mustInclude: '<sitemapindex' },
    { path: '/sitemaps/pages.xml', expectedType: 'xml', mustInclude: '/knowledge</loc>' },
    { path: '/llms.txt', expectedType: 'text/plain', mustInclude: '/compare' },
    { path: '/llms-full.txt', expectedType: 'text/plain', mustInclude: '/knowledge/ai-models' },
    { path: '/compare', expectedType: 'text/html', mustInclude: 'VIZRA vs Traditional AI' },
    { path: '/achievements', expectedType: 'text/html', mustInclude: 'Milestones' },
    { path: '/knowledge', expectedType: 'text/html', mustInclude: 'Knowledge' },
    { path: '/knowledge/groq-models', expectedType: 'text/html', mustInclude: 'Groq' },
    { path: '/knowledge/openrouter-models', expectedType: 'text/html', mustInclude: 'OpenRouter' },
    { path: '/knowledge/pricing', expectedType: 'text/html', mustInclude: 'Creator Free' },
  ];

  for (const ep of endpoints) {
    const res = await fetch(`${baseUrl}${ep.path}`);
    const body = await res.text();
    const ct = res.headers.get('content-type') || '';
    const ok = res.status === 200 && ct.includes(ep.expectedType) && body.includes(ep.mustInclude);
    checkNoForbiddenClaimsOrSecrets(body, `http:${ep.path}`);
    record(
      `HTTP GET ${ep.path}`,
      ok,
      `status=${res.status}, content-type=${ct.split(';')[0]}`
    );
  }

  // Strict integrated-only check on /api/knowledge/models
  const modelsRes = await fetch(`${baseUrl}/api/knowledge/models`);
  const modelsJson = (await modelsRes.json()) as {
    integratedOnly?: boolean;
    totalCount?: number;
    models?: Array<{ id: string; isIntegratedInVizra?: boolean }>;
  };
  const allIntegrated =
    Array.isArray(modelsJson.models) &&
    modelsJson.models.length > 0 &&
    modelsJson.models.every((m) => m.isIntegratedInVizra === true);

  record(
    'HTTP GET /api/knowledge/models (Integrated Only)',
    modelsRes.status === 200 && modelsJson.integratedOnly === true && allIntegrated,
    `status=${modelsRes.status}, integratedOnly=${modelsJson.integratedOnly}, models=${modelsJson.models?.length ?? 0}`
  );
}

async function main() {
  const args = process.argv.slice(2);
  const skipHttp = args.includes('--skip-http');
  const baseArg = args.find((a) => a.startsWith('--base-url='));
  const baseUrl = baseArg ? baseArg.replace('--base-url=', '').replace(/\/+$/, '') : 'http://127.0.0.1:3000';

  await runStaticChecks();

  if (!skipHttp) {
    try {
      await runLiveHttpChecks(baseUrl);
    } catch (err) {
      record(
        'Live HTTP Verification',
        false,
        `Could not reach ${baseUrl}: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }

  const failed = results.filter((r) => !r.passed);
  console.log(`\n=== GEO Verification Summary: ${results.length - failed.length}/${results.length} checks passed ===`);
  if (failed.length > 0) {
    process.exitCode = 1;
  }
}

main();
