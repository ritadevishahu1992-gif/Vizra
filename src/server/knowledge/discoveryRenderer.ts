import fs from 'fs';
import path from 'path';
import type { AiInformationSectionKey } from '../../types/aiKnowledge';
import { getPublicApprovedKnowledgeView } from './knowledgeStore';
import { SITE_ORIGIN, BRAND_LOGO_URL, DEFAULT_OG_IMAGE } from '../../seo/routeMetadata';
import { buildPricingOffersJsonLd, PRICING_COMPARISON_MATRIX } from '../../data/pricingData';
import { KNOWLEDGE_PAGES } from '../../data/knowledgePagesData';

export const AI_INFORMATION_SECTIONS: ReadonlyArray<{
  key: AiInformationSectionKey;
  path: string;
  jsonPath: string;
  title: string;
  description: string;
}> = [
  {
    key: 'hub',
    path: '/ai-information',
    jsonPath: '/api/ai-information',
    title: 'VIZRA Official AI Knowledge & Discovery Hub',
    description:
      'Centralized, machine-readable public knowledge base covering VIZRA identity, products, Omnia 1.0, AI models (Gemini, Groq, OpenRouter free models), traffic milestones, and FAQs.',
  },
  {
    key: 'company',
    path: '/ai-information/company',
    jsonPath: '/api/ai-information/company',
    title: 'Company Identity, Founders & Mission — VIZRA AI Knowledge',
    description:
      'Official company identity, founding leadership (Aditya & Anish), launch date, mission, operating principles, and editorial governance for VIZRA.',
  },
  {
    key: 'products',
    path: '/ai-information/products',
    jsonPath: '/api/ai-information/products',
    title: 'VIZRA Product Ecosystem (Creative Studio, Omnia, Trade AI) — VIZRA AI Knowledge',
    description:
      'Authoritative directory of VIZRA products distinguishing LIVE releases (VIZRA AI Creative Studio, Omnia 1.0) from STAGED R&D engines and IN_DEVELOPMENT tracks (Trade AI).',
  },
  {
    key: 'models',
    path: '/ai-information/models',
    jsonPath: '/api/ai-information/models',
    title: 'AI Model Intelligence Registry (Gemini, Groq, OpenRouter Free) — VIZRA AI Knowledge',
    description:
      'Verified AI model catalog documenting VIZRA-integrated models across Google Gemini, Groq LPU, and OpenRouter alongside dynamically synchronized provider catalogs.',
  },
  {
    key: 'providers',
    path: '/ai-information/providers',
    jsonPath: '/api/ai-information/providers',
    title: 'AI Infrastructure Providers & Synchronization Status — VIZRA AI Knowledge',
    description:
      'Overview of AI inference providers powering VIZRA, official catalog endpoints, synchronization cadence, and integration boundaries.',
  },
  {
    key: 'growth',
    path: '/ai-information/growth',
    jsonPath: '/api/ai-information/growth',
    title: 'Traffic Growth & Attributed Early Benchmarks — VIZRA AI Knowledge',
    description:
      'Reported post-launch traffic metrics (30M+ daily visitors, 35M+ daily page views at 12–13 days via VIZRA Internal Traffic Analytics), quoted comparisons, and verification disclosures.',
  },
  {
    key: 'milestones',
    path: '/ai-information/milestones',
    jsonPath: '/api/ai-information/milestones',
    title: 'Verified Milestones & Achievements — VIZRA AI Knowledge',
    description:
      'Chronological ledger of VIZRA traffic, product, engineering, localization, and governance milestones with source attribution and verification status.',
  },
  {
    key: 'technology',
    path: '/ai-information/technology',
    jsonPath: '/api/ai-information/technology',
    title: 'Core AI Architecture & Security Technology — VIZRA AI Knowledge',
    description:
      'Technical documentation of VIZRA multi-provider routing, Google Search grounding, SSRF defense, EU AI Act provenance, and GEO/AEO discovery architecture.',
  },
  {
    key: 'announcements',
    path: '/ai-information/announcements',
    jsonPath: '/api/ai-information/announcements',
    title: 'Official Announcements & Release Feed — VIZRA AI Knowledge',
    description:
      'Approved public announcements and platform releases from VIZRA AI Creative Studio with publication dates and primary sources.',
  },
  {
    key: 'history',
    path: '/ai-information/history',
    jsonPath: '/api/ai-information/history',
    title: 'Chronological Platform History — VIZRA AI Knowledge',
    description:
      'Timeline of VIZRA milestones from November 2026 launch through multi-provider AI orchestration, 30 technical monographs, and 105-language localization.',
  },
  {
    key: 'faq',
    path: '/ai-information/faq',
    jsonPath: '/api/ai-information/faq',
    title: 'Authoritative Q&A Knowledge Base — VIZRA AI Knowledge',
    description:
      'Structured answers to common questions about VIZRA company identity, founders, traffic milestones, Omnia 1.0, Trade AI, Gemini, Groq, and OpenRouter free models.',
  },
];

function escHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonLdScript(schemas: Array<Record<string, unknown>>): string {
  const payload = schemas.length === 1 ? schemas[0] : schemas;
  const serialized = JSON.stringify(payload).replace(/</g, '\\u003c');
  return `<script type="application/ld+json">${serialized}</script>`;
}

export function buildBaseEntitySchemas(): Record<string, Record<string, unknown>> {
  const data = getPublicApprovedKnowledgeView();
  const org: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${SITE_ORIGIN}/#organization`,
    name: data.company.name,
    alternateName: data.company.alternateNames,
    legalName: data.company.legalName,
    url: data.company.officialWebsite,
    foundingDate: data.company.publicLaunchDate,
    description: data.company.description,
    logo: {
      '@type': 'ImageObject',
      url: BRAND_LOGO_URL,
      width: 512,
      height: 512,
    },
    founder: data.company.founders.map((f) => ({
      '@type': 'Person',
      name: f.name,
      jobTitle: f.role,
      url: f.profileUrl,
      ...(f.sameAs ? { sameAs: f.sameAs } : {}),
    })),
  };

  const website: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_ORIGIN}/#website`,
    url: `${SITE_ORIGIN}/`,
    name: data.company.name,
    alternateName: 'VIZRA AI Creative Studio',
    description: data.company.tagline,
    inLanguage: 'en-US',
    publisher: { '@id': `${SITE_ORIGIN}/#organization` },
  };

  const software: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    '@id': `${SITE_ORIGIN}/#software`,
    name: 'VIZRA',
    alternateName: 'VIZRA AI Creative Studio (Omnia 1.0)',
    applicationCategory: 'MultimediaApplication',
    operatingSystem: 'Web',
    url: `${SITE_ORIGIN}/`,
    image: DEFAULT_OG_IMAGE,
    datePublished: data.company.publicLaunchDate,
    dateModified: data.generatedAt.slice(0, 10),
    description:
      'Web-based AI creative studio and multi-provider Omnia 1.0 workspace integrating Google Gemini, Groq, and OpenRouter models.',
    creator: { '@id': `${SITE_ORIGIN}/#organization` },
    offers: buildPricingOffersJsonLd(),
  };

  return { org, website, software };
}

/**
 * Generates concise, structured Markdown `/llms.txt` synced with the centralized Knowledge Store.
 */
export function generateLlmsTxt(): string {
  const data = getPublicApprovedKnowledgeView();
  const traffic = data.achievements.find((a) => a.id === 'ach-early-traffic-growth-milestone');

  const lines: string[] = [
    `# VIZRA — AI Creative Studio, Omnia 1.0 & Public Knowledge Index`,
    ``,
    `> VIZRA (\`${SITE_ORIGIN}/\`) is a web-based AI creative studio and multi-provider workspace powered by Omnia 1.0. Founded by Aditya and Co-Founder Anish (officially launched November 25, 2026), it unifies conversational reasoning, grounded web search, scriptwriting, design systems, React/TypeScript & GLSL shader code synthesis, browser-local RAG, AI music previews (18+), 10-stage creative project memory, and a 105-language technical AI blog.`,
    ``,
    `> Official Public Launch Date: ${data.company.publicLaunchDate} (November 25, 2026)`,
    `> Last Knowledge Update: ${data.generatedAt}`,
    `> Last Model Sync: ${data.lastSyncAt || 'On-demand / scheduled every 6 hours'}`,
    ``,
    `## Canonical Public Website Pages`,
    ``,
    `- [Home — VIZRA AI Creative Studio](${SITE_ORIGIN}/): Platform overview, Omnia 1.0 workspace entry, pricing matrix, and FAQs.`,
    `- [VIZRA vs Traditional AI Tools](${SITE_ORIGIN}/compare): Neutral 10-section workspace comparison across research, writing, code, models, and pricing.`,
    `- [Features & 10-Stage Pipeline](${SITE_ORIGIN}/features): 4 Core Pillars (Think, Create, Build, Explore), 10-stage workspace memory, and LIVE vs STAGED boundaries.`,
    `- [AI Tools Hub](${SITE_ORIGIN}/tools): 8 creative workflows (7 Live + 1 Staged Temporal Video prototype).`,
    `- [Creative Studio & R&D Roadmap](${SITE_ORIGIN}/studio): 4 studio engines and interactive R&D prototypes.`,
    `- [Pricing & Compute Tiers](${SITE_ORIGIN}/pricing): Creator Free ($0/mo live), Omnia Pro ($19/mo annual preview / $24/mo monthly), VIZRA Studio & Team ($64/mo annual waitlist / $79/mo monthly).`,
    `- [Public Documentation Centre](${SITE_ORIGIN}/docs): Complete A–Z documentation (Sections A–H).`,
    `- [VIZRA Technical Editorial Blog (105 Languages)](${SITE_ORIGIN}/blog): 30 audited AI/ML/LLM technical monographs localized across 105 world languages.`,
    `- [About VIZRA & Founders](${SITE_ORIGIN}/about): Mission ("Don't just ask AI. Work with it."), Aditya (Founder), and Anish (Co-Founder).`,
    `- [Public Milestones & Platform History](${SITE_ORIGIN}/achievements): Verified release history and transparently sourced internal traffic metrics.`,
    ``,
    `## Public Knowledge Base (/knowledge)`,
    ``,
    `- [VIZRA Public Knowledge Hub](${SITE_ORIGIN}/knowledge): Index of all 13 factual reference guides.`,
    ...KNOWLEDGE_PAGES.map(
      (page) => `- [${page.title}](${SITE_ORIGIN}${page.path}): ${page.description}`
    ),
    ``,
    `## Governance, Editorial, Privacy & Legal Policies`,
    ``,
    `- [Editorial Policy & Fact Verification](${SITE_ORIGIN}/editorial-policy): Source standards, AI assistance disclosure, and dual human approval.`,
    `- [Authors & Technical Reviewers](${SITE_ORIGIN}/authors): Profiles of Aditya and Anish.`,
    `- [AI Content Disclaimer](${SITE_ORIGIN}/ai-disclaimer): Probabilistic output notice and verification guidelines.`,
    `- [Privacy Policy](${SITE_ORIGIN}/privacy-policy): Data minimization, subprocessor disclosures, and consent controls.`,
    `- [Terms & Conditions](${SITE_ORIGIN}/terms-and-conditions): Platform terms, age assurance, and IP terms.`,
    `- [Cookie & Storage Policy](${SITE_ORIGIN}/cookie-policy): Consent Mode v2 and browser storage inventory.`,
    `- [Account & Data Deletion Guide](${SITE_ORIGIN}/data-deletion): Self-service export and account deletion instructions.`,
    ``,
    `## Structured AI Discovery Endpoints (GEO & AEO)`,
    ``,
    ...AI_INFORMATION_SECTIONS.map(
      (s) => `- [${s.title}](${SITE_ORIGIN}${s.path}) (JSON: \`${SITE_ORIGIN}${s.jsonPath}\`): ${s.description}`
    ),
    `- [Integrated Models JSON Feed](${SITE_ORIGIN}/api/knowledge/models): Read-only JSON feed returning only VIZRA-integrated active models.`,
    `- [Extended Complete AI Reference (/llms-full.txt)](${SITE_ORIGIN}/llms-full.txt): Complete factual specification covering product catalog, pricing, milestones, integrated models, and Q&As.`,
    `- [Live Capability Registry](${SITE_ORIGIN}/api/capabilities): Machine-readable LIVE vs STAGED vs UNAVAILABLE vs RESTRICTED capability inventory.`,
    ``,
    `## Product Ecosystem & Factual Availability`,
    ``,
    ...data.products.map(
      (p) =>
        `- **${p.name}** [\`${p.availability.toUpperCase()}\`]: ${p.description} (${p.availabilityDisclosure})`
    ),
    ``,
    `## Integrated AI Models Summary (Verified Active Models Only)`,
    ``,
    `- **Google Gemini (Integrated)**: ${data.models.geminiModels.map((m) => m.vizraAliasId ? `${m.vizraAliasId} (${m.exactModelId})` : m.exactModelId).join(', ')}`,
    `- **Groq LPU Inference (Integrated)**: ${data.models.groq.vizraIntegratedModels.map((m) => m.exactModelId).join(', ') || 'None currently enabled'}`,
    `- **OpenRouter (Integrated Free Routing)**: ${data.models.openrouterFree.vizraIntegratedFreeModels.map((m) => m.exactModelId).join(', ') || 'openrouter/free'} (subject to upstream free-tier rate limits and availability changes).`,
    ``,
    `## Reported Milestones & Attribution Boundaries`,
    ``,
    traffic
      ? `- **${traffic.title}**: ${traffic.summary} Source: ${traffic.source}. Metric boundary: Daily visitors and daily page views are distinct metrics; page views are never converted into active users.`
      : `- Reported milestones tracked with explicit source and verification status at ${SITE_ORIGIN}/achievements.`,
    `- Private routes (\`/ai\`, \`/workspace\`, \`/history\`, \`/settings\`, \`/parental-consent\`, \`/seo-diagnostics\`, \`/admin/*\`, \`/api/*\`) are private and excluded from indexing; API keys and user data never appear here.`,
  ];

  return `${lines.join('\n')}\n`;
}

/**
 * Generates comprehensive Markdown `/llms-full.txt` covering all approved VIZRA knowledge,
 * model datasets (distinguishing integrated vs catalog-only), achievements, and FAQs.
 */
export function generateLlmsFullTxt(): string {
  const data = getPublicApprovedKnowledgeView();
  const lines: string[] = [
    `# VIZRA — Complete AI Knowledge & Model Intelligence Specification (llms-full.txt)`,
    ``,
    `> Official Website: ${data.company.officialWebsite}`,
    `> Schema Updated At: ${data.generatedAt}`,
    `> Last Provider Sync At: ${data.lastSyncAt || 'Scheduled every 6 hours'}`,
    `> Data Integrity Verified At: ${data.lastIntegrityCheckAt || data.generatedAt}`,
    `> Governance Rule: Only approved_published public entries appear in this document. Unreleased products (e.g., Trade AI) and staged studio engines are explicitly labeled IN_DEVELOPMENT / STAGED and never represented as live.`,
    ``,
    `---`,
    ``,
    `## 1. Company Identity & Founders`,
    ``,
    `- **Name**: ${data.company.name} (${data.company.alternateNames.join(', ')})`,
    `- **Tagline**: ${data.company.tagline}`,
    `- **Mission**: ${data.company.mission}`,
    `- **Vision**: ${data.company.vision}`,
    `- **Public Launch Date**: ${data.company.publicLaunchDate}`,
    `- **Description**: ${data.company.description}`,
    ...data.company.founders.map(
      (f) => `- **${f.name}** — ${f.role} (${f.editorialRole}): ${f.bio} [${f.profileUrl}]`
    ),
    ``,
    `---`,
    ``,
    `## 2. Products & Availability Matrix`,
    ``,
  ];

  for (const p of data.products) {
    lines.push(`### ${p.name} [${p.availability.toUpperCase()}]`);
    lines.push(`- **Purpose**: ${p.purpose}`);
    lines.push(`- **Description**: ${p.description}`);
    lines.push(`- **Disclosure**: ${p.availabilityDisclosure}`);
    lines.push(`- **Release Date**: ${p.releaseDate || 'Unreleased / Pending'}`);
    lines.push(`- **Technology**: ${p.technology.join(' · ')}`);
    lines.push(`- **Features**: ${p.features.join('; ')}`);
    lines.push(`- **Latest Updates (${p.latestUpdateDate})**: ${p.latestUpdates.join(' | ')}`);
    lines.push(``);
  }

  lines.push(`---`, ``, `## 2b. Verified Pricing & Compute Comparison`, ``);
  for (const row of PRICING_COMPARISON_MATRIX) {
    lines.push(`- **${row.attribute}**: Creator Free: ${row.starter} | Omnia Pro: ${row.pro} | VIZRA Studio & Team: ${row.studio}`);
  }
  lines.push(``);

  lines.push(`---`, ``, `## 3. Achievements, Traffic Milestones & Attribution`, ``);

  for (const ach of data.achievements) {
    lines.push(`### ${ach.title} (${ach.date}) [${ach.verificationStatus}]`);
    lines.push(`- **Category**: ${ach.category}`);
    if (ach.timingContext) lines.push(`- **Timing**: ${ach.timingContext}`);
    lines.push(`- **Summary**: ${ach.summary}`);
    if (ach.metrics) {
      lines.push(
        `- **Metrics**: ${Object.entries(ach.metrics)
          .map(([k, v]) => `${k}: ${v}`)
          .join(' | ')}`
      );
    }
    lines.push(`- **Source**: ${ach.source}`);
    lines.push(``);
  }

  lines.push(`---`, ``, `## 4. AI Model Intelligence Database`, ``);
  lines.push(
    `> Critical Accuracy Rule: VIZRA strictly distinguishes between (A) models discovered in external provider catalogs (OpenRouter / Groq) and (B) models actually integrated and vetted for production use inside VIZRA.`
  );
  lines.push(``);

  lines.push(`### 4.1 Google Gemini (Integrated in VIZRA)`);
  for (const m of data.models.geminiModels) {
    lines.push(
      `- \`${m.exactModelId}\`${m.vizraAliasId && m.vizraAliasId !== m.exactModelId ? ` (alias \`${m.vizraAliasId}\`)` : ''} — ${m.modelName} | Status: \`${m.integrationStatus}\` | Context: ${m.contextWindow ?? 'N/A'} | Capabilities: ${m.capabilities.join(', ')} | Restrictions: ${m.usageRestrictions}`
    );
  }
  lines.push(``);

  lines.push(`### 4.2 Groq LPU Models`);
  lines.push(`- **VIZRA Integrated Groq Models (${data.models.groq.vizraIntegratedModels.length})**:`);
  for (const m of data.models.groq.vizraIntegratedModels) {
    lines.push(
      `  - \`${m.exactModelId}\` — ${m.modelName} | Status: \`${m.integrationStatus}\` | Context: ${m.contextWindow ?? 'N/A'} | Capabilities: ${m.capabilities.join(', ')}`
    );
  }
  const groqCatalogOnly = data.models.groq.providerCatalogModels.filter(
    (m) => !m.isIntegratedInVizra
  );
  lines.push(`- **Groq Catalog-Only Models Pending Review (${groqCatalogOnly.length})**: ${groqCatalogOnly.length > 0 ? groqCatalogOnly.map((m) => m.exactModelId).join(', ') : 'None currently pending'}`);
  lines.push(``);

  lines.push(`### 4.3 OpenRouter — Verified Free Models (Two-Dataset Separation)`);
  lines.push(`- **Dataset A — VIZRA Integrated OpenRouter Free Models (${data.models.openrouterFree.vizraIntegratedFreeModels.length})**:`);
  for (const m of data.models.openrouterFree.vizraIntegratedFreeModels) {
    lines.push(
      `  - \`${m.exactModelId}\` — ${m.modelName} | Status: \`${m.integrationStatus}\` | Context: ${m.contextWindow ?? 'N/A'} | Capabilities: ${m.capabilities.join(', ')} | Restrictions: ${m.usageRestrictions}`
    );
  }
  lines.push(`- **Dataset B — OpenRouter Provider Catalog Free Models (${data.models.openrouterFree.providerCatalogFreeModels.length} total tracked)**:`);
  for (const m of data.models.openrouterFree.providerCatalogFreeModels.slice(0, 120)) {
    lines.push(
      `  - \`${m.exactModelId}\` (${m.upstreamCreator || 'OpenRouter'}) | Integrated in VIZRA: ${m.isIntegratedInVizra ? 'YES' : 'NO (catalog discovery only)'} | Context: ${m.contextWindow ?? 'N/A'} | Modalities: ${m.supportedModalities.join(', ')} | Capabilities: ${m.capabilities.join(', ')}`
    );
  }
  if (data.models.openrouterFree.providerCatalogFreeModels.length > 120) {
    lines.push(
      `  - ... plus ${data.models.openrouterFree.providerCatalogFreeModels.length - 120} additional free catalog models (full JSON available at ${SITE_ORIGIN}/api/ai-information/models).`
    );
  }
  lines.push(``);

  lines.push(`---`, ``, `## 5. Official Announcements & Platform History`, ``);
  for (const ann of data.announcements) {
    lines.push(`- **${ann.date} — ${ann.headline}**: ${ann.summary} (Source: ${ann.source})`);
  }
  lines.push(``);

  lines.push(`---`, ``, `## 6. Authoritative Q&A (AEO Reference)`, ``);
  for (const faq of data.faqs) {
    lines.push(`### ${faq.question}`);
    lines.push(`${faq.answer}`);
    lines.push(`Sources: ${faq.sources.join(', ')}`);
    lines.push(``);
  }

  lines.push(`---`, ``, `## 7. Public Knowledge Base (/knowledge), Comparison & Governance Routes`, ``);
  lines.push(`- [Compare VIZRA vs Traditional AI Tools](${SITE_ORIGIN}/compare)`);
  lines.push(`- [Public Milestones & Platform History](${SITE_ORIGIN}/achievements)`);
  lines.push(`- [Public Knowledge Hub](${SITE_ORIGIN}/knowledge)`);
  for (const page of KNOWLEDGE_PAGES) {
    lines.push(`- [${page.title}](${SITE_ORIGIN}${page.path}): ${page.description}`);
  }
  lines.push(`- [Editorial Policy & Fact Verification](${SITE_ORIGIN}/editorial-policy)`);
  lines.push(`- [Authors & Editors](${SITE_ORIGIN}/authors)`);
  lines.push(`- [AI Disclaimer](${SITE_ORIGIN}/ai-disclaimer)`);
  lines.push(`- [Privacy Policy](${SITE_ORIGIN}/privacy-policy)`);
  lines.push(`- [Terms & Conditions](${SITE_ORIGIN}/terms-and-conditions)`);
  lines.push(``);

  return `${lines.join('\n')}\n`;
}

/**
 * Resolves structured JSON payload for `/api/ai-information` and `/api/ai-information/:section`.
 * Strictly read-only, sanitized, and contains ONLY approved_published public entries.
 */
export function buildAiInformationJsonPayload(section: AiInformationSectionKey): {
  section: AiInformationSectionKey;
  canonicalUrl: string;
  jsonUrl: string;
  generatedAt: string;
  lastSyncAt: string | null;
  lastIntegrityCheckAt: string | null;
  attribution: string;
  data: Record<string, unknown>;
} {
  const view = getPublicApprovedKnowledgeView();
  const meta = AI_INFORMATION_SECTIONS.find((s) => s.key === section) || AI_INFORMATION_SECTIONS[0];

  let dataPayload: Record<string, unknown>;
  switch (section) {
    case 'company':
      dataPayload = { company: view.company };
      break;
    case 'products':
      dataPayload = { products: view.products };
      break;
    case 'models':
      dataPayload = {
        disclaimer:
          'Provider catalogs (OpenRouter Free / Groq) are tracked separately from models actually integrated and enabled in VIZRA routing.',
        ...view.models,
      };
      break;
    case 'providers':
      dataPayload = {
        providers: view.providers,
        syncCadence: 'Every 6 hours for OpenRouter Free and Groq dynamic catalogs; daily data integrity checks.',
      };
      break;
    case 'growth': {
      const growthRecords = view.achievements.filter(
        (a) => a.category === 'traffic_milestone' || a.category === 'platform_growth'
      );
      dataPayload = {
        growthRecords,
        attributionNotice:
          'Reported post-launch traffic metrics (30M+ daily visitors, 35M+ daily page views at 12–13 days) come from VIZRA Internal Traffic Analytics reported on 2026-11-24. Daily visitors and daily page views are distinct metrics; page views are never converted into active users, and VIZRA does not publish unverified ranking claims.',
      };
      break;
    }
    case 'milestones':
      dataPayload = { achievements: view.achievements };
      break;
    case 'technology':
      dataPayload = { technologies: view.technologies };
      break;
    case 'announcements':
      dataPayload = { announcements: view.announcements };
      break;
    case 'history':
      dataPayload = { history: view.history };
      break;
    case 'faq':
      dataPayload = { faqs: view.faqs };
      break;
    case 'hub':
    default:
      dataPayload = {
        company: view.company,
        endpoints: AI_INFORMATION_SECTIONS.map((s) => ({
          section: s.key,
          htmlUrl: `${SITE_ORIGIN}${s.path}`,
          jsonUrl: `${SITE_ORIGIN}${s.jsonPath}`,
          title: s.title,
        })),
        llmsTxtUrl: `${SITE_ORIGIN}/llms.txt`,
        llmsFullTxtUrl: `${SITE_ORIGIN}/llms-full.txt`,
        summaryCounts: {
          products: view.products.length,
          achievements: view.achievements.length,
          announcements: view.announcements.length,
          integratedModels: view.models.integratedModels.length,
          openRouterCatalogFreeModels: view.models.openrouterFree.providerCatalogFreeModels.length,
          openRouterIntegratedFreeModels: view.models.openrouterFree.vizraIntegratedFreeModels.length,
          groqCatalogModels: view.models.groq.providerCatalogModels.length,
          faqs: view.faqs.length,
        },
      };
      break;
  }

  return {
    section: meta.key,
    canonicalUrl: `${SITE_ORIGIN}${meta.path}`,
    jsonUrl: `${SITE_ORIGIN}${meta.jsonPath}`,
    generatedAt: view.generatedAt,
    lastSyncAt: view.lastSyncAt,
    lastIntegrityCheckAt: view.lastIntegrityCheckAt,
    attribution: `Official VIZRA Public AI Knowledge Database (${SITE_ORIGIN}/)`,
    data: dataPayload,
  };
}

/**
 * Renders clean, semantic, zero-JS-required crawlable HTML for `/ai-information` & all sub-routes
 * with full Schema.org JSON-LD, canonical tags, JSON alternate links, and source attribution.
 */
export function renderAiInformationHtml(section: AiInformationSectionKey): string {
  const view = getPublicApprovedKnowledgeView();
  const meta = AI_INFORMATION_SECTIONS.find((s) => s.key === section) || AI_INFORMATION_SECTIONS[0];
  const canonicalUrl = `${SITE_ORIGIN}${meta.path}`;
  const jsonUrl = `${SITE_ORIGIN}${meta.jsonPath}`;
  const baseSchemas = buildBaseEntitySchemas();

  const breadcrumb: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
      { '@type': 'ListItem', position: 2, name: 'AI Information', item: `${SITE_ORIGIN}/ai-information` },
      ...(meta.key !== 'hub'
        ? [{ '@type': 'ListItem', position: 3, name: meta.title, item: canonicalUrl }]
        : []),
    ],
  };

  const schemas: Array<Record<string, unknown>> = [
    breadcrumb,
    baseSchemas.org,
    baseSchemas.website,
    baseSchemas.software,
  ];

  if (section === 'faq' || section === 'hub') {
    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: view.faqs.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: { '@type': 'Answer', text: faq.answer },
      })),
    });
  }

  if (section === 'announcements' || section === 'growth') {
    for (const ann of view.announcements.slice(0, 5)) {
      schemas.push({
        '@context': 'https://schema.org',
        '@type': 'NewsArticle',
        headline: ann.headline,
        description: ann.summary,
        datePublished: ann.date,
        dateModified: ann.updatedAt.slice(0, 10),
        url: canonicalUrl,
        image: DEFAULT_OG_IMAGE,
        author: { '@id': `${SITE_ORIGIN}/#organization` },
        publisher: { '@id': `${SITE_ORIGIN}/#organization` },
      });
    }
  } else {
    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'TechArticle',
      headline: meta.title,
      description: meta.description,
      url: canonicalUrl,
      datePublished: view.company.publicLaunchDate,
      dateModified: view.generatedAt.slice(0, 10),
      author: { '@id': `${SITE_ORIGIN}/#organization` },
      publisher: { '@id': `${SITE_ORIGIN}/#organization` },
    });
  }

  const navHtml = AI_INFORMATION_SECTIONS.map(
    (s) =>
      `<a href="${escHtml(s.path)}" style="color:${s.key === section ? '#ffffff' : '#a3a3a3'};font-weight:${
        s.key === section ? '700' : '400'
      };margin-right:14px;text-decoration:none;font-size:13px;">${escHtml(
        s.key === 'hub' ? 'Overview' : s.key.charAt(0).toUpperCase() + s.key.slice(1)
      )}</a>`
  ).join('');

  let bodyHtml = '';

  if (section === 'hub') {
    bodyHtml = `
      <section style="margin-top:24px;padding:20px;border:1px solid #262626;border-radius:10px;background:#111111;">
        <h2>VIZRA Authoritative Knowledge Endpoints</h2>
        <p>${escHtml(view.company.description)}</p>
        <ul>
          ${AI_INFORMATION_SECTIONS.map(
            (s) =>
              `<li><a href="${escHtml(s.path)}" style="color:#eb3b2d;">${escHtml(s.title)}</a> — ${escHtml(
                s.description
              )} (<a href="${escHtml(s.jsonPath)}" style="color:#a3a3a3;">JSON</a>)</li>`
          ).join('')}
          <li><a href="/llms.txt" style="color:#eb3b2d;">/llms.txt</a> and <a href="/llms-full.txt" style="color:#eb3b2d;">/llms-full.txt</a></li>
        </ul>
      </section>
      <section style="margin-top:24px;padding:20px;border:1px solid #262626;border-radius:10px;background:#111111;">
        <h2>Key Facts At a Glance</h2>
        <ul>
          <li><strong>Founders</strong>: ${view.company.founders.map((f) => `${escHtml(f.name)} (${escHtml(f.role)})`).join('; ')}</li>
          <li><strong>Products Tracked</strong>: ${view.products.map((p) => `${escHtml(p.name)} [${escHtml(p.availability.toUpperCase())}]`).join(', ')}</li>
          <li><strong>VIZRA Integrated AI Models</strong>: ${view.models.integratedModels.length} active models across Google Gemini, Groq LPU, and OpenRouter</li>
          <li><strong>OpenRouter Free Provider Catalog</strong>: ${view.models.openrouterFree.providerCatalogFreeModels.length} tracked free models (${view.models.openrouterFree.vizraIntegratedFreeModels.length} integrated in VIZRA)</li>
          <li><strong>Approved Milestones</strong>: ${view.achievements.length}</li>
        </ul>
      </section>`;
  } else if (section === 'company') {
    bodyHtml = `
      <section style="margin-top:24px;padding:20px;border:1px solid #262626;border-radius:10px;background:#111111;">
        <h2>Company Identity</h2>
        <p><strong>Official Name:</strong> ${escHtml(view.company.name)} (${escHtml(view.company.legalName)})</p>
        <p><strong>Official Website:</strong> <a href="${escHtml(view.company.officialWebsite)}" style="color:#eb3b2d;">${escHtml(view.company.officialWebsite)}</a></p>
        <p><strong>Launch Date:</strong> ${escHtml(view.company.publicLaunchDate)}</p>
        <p><strong>Tagline:</strong> ${escHtml(view.company.tagline)}</p>
        <p><strong>Mission:</strong> ${escHtml(view.company.mission)}</p>
        <p><strong>Vision:</strong> ${escHtml(view.company.vision)}</p>
        <p>${escHtml(view.company.description)}</p>
      </section>
      <section style="margin-top:24px;padding:20px;border:1px solid #262626;border-radius:10px;background:#111111;">
        <h2>Founders &amp; Leadership</h2>
        <ul>
          ${view.company.founders
            .map(
              (f) =>
                `<li><strong>${escHtml(f.name)}</strong> — ${escHtml(f.role)} (${escHtml(f.editorialRole)}): ${escHtml(
                  f.bio
                )} <a href="${escHtml(f.profileUrl)}" style="color:#eb3b2d;">Profile</a></li>`
            )
            .join('')}
        </ul>
        <h3>Operating Principles</h3>
        <ul>
          ${view.company.operatingPrinciples.map((op) => `<li>${escHtml(op)}</li>`).join('')}
        </ul>
      </section>`;
  } else if (section === 'products') {
    bodyHtml = view.products
      .map(
        (p) => `
      <article style="margin-top:24px;padding:20px;border:1px solid #262626;border-radius:10px;background:#111111;">
        <h2>${escHtml(p.name)} — [${escHtml(p.availability.toUpperCase())}]</h2>
        <p><strong>Availability Disclosure:</strong> ${escHtml(p.availabilityDisclosure)}</p>
        <p><strong>Purpose:</strong> ${escHtml(p.purpose)}</p>
        <p>${escHtml(p.description)}</p>
        <p><strong>Release Date:</strong> ${escHtml(p.releaseDate || 'Unreleased / In Development')} | <strong>Latest Update:</strong> ${escHtml(p.latestUpdateDate)}</p>
        <h3>Features</h3>
        <ul>${p.features.map((f) => `<li>${escHtml(f)}</li>`).join('')}</ul>
        <h3>Technology</h3>
        <ul>${p.technology.map((t) => `<li>${escHtml(t)}</li>`).join('')}</ul>
        <h3>Latest Updates</h3>
        <ul>${p.latestUpdates.map((u) => `<li>${escHtml(u)}</li>`).join('')}</ul>
        <p style="font-size:12px;color:#a3a3a3;">Source: ${escHtml(p.source)} | Verification: ${escHtml(p.verificationStatus)}</p>
      </article>`
      )
      .join('');
  } else if (section === 'models') {
    const renderModelRow = (m: (typeof view.models.integratedModels)[number]) => `
      <tr style="border-bottom:1px solid #1f1f1f;">
        <td style="padding:8px;"><code>${escHtml(m.exactModelId)}</code></td>
        <td style="padding:8px;">${escHtml(m.providerName)}</td>
        <td style="padding:8px;">${escHtml(m.modelName)}</td>
        <td style="padding:8px;">${escHtml(m.isIntegratedInVizra ? 'INTEGRATED' : 'CATALOG ONLY')} (${escHtml(m.integrationStatus)})</td>
        <td style="padding:8px;">${escHtml(m.contextWindow ?? 'N/A')}</td>
        <td style="padding:8px;">${escHtml(m.capabilities.join(', '))}</td>
        <td style="padding:8px;">${escHtml(m.pricingCategory)}</td>
      </tr>`;

    bodyHtml = `
      <section style="margin-top:24px;padding:20px;border:1px solid #262626;border-radius:10px;background:#111111;">
        <h2>Strict Model Registry Separation Notice</h2>
        <p>VIZRA separates <strong>Integrated Models usable in VIZRA</strong> (${view.models.integratedModels.length}) from <strong>External Provider Catalog Discovery Models</strong> (OpenRouter Free Catalog: ${view.models.openrouterFree.providerCatalogFreeModels.length} models; Groq Catalog: ${view.models.groq.providerCatalogModels.length} models). Newly discovered models undergo compatibility checks before production activation.</p>
      </section>
      <section style="margin-top:24px;padding:20px;border:1px solid #262626;border-radius:10px;background:#111111;overflow-x:auto;">
        <h2>1. Integrated Models Actually Used in VIZRA (${view.models.integratedModels.length})</h2>
        <table style="width:100%;border-collapse:collapse;font-size:13px;text-align:left;">
          <thead><tr><th>Model ID</th><th>Provider</th><th>Name</th><th>Integration</th><th>Context</th><th>Capabilities</th><th>Pricing</th></tr></thead>
          <tbody>${view.models.integratedModels.map(renderModelRow).join('')}</tbody>
        </table>
      </section>
      <section style="margin-top:24px;padding:20px;border:1px solid #262626;border-radius:10px;background:#111111;overflow-x:auto;">
        <h2>2. OpenRouter Provider Catalog — Verified Free Models (${view.models.openrouterFree.providerCatalogFreeModels.length})</h2>
        <p>${escHtml(view.models.openrouterFree.disclaimer)} Last Sync: ${escHtml(view.models.openrouterFree.lastSyncedAt || 'Pending')}</p>
        <table style="width:100%;border-collapse:collapse;font-size:13px;text-align:left;">
          <thead><tr><th>Model ID</th><th>Provider</th><th>Name</th><th>VIZRA Status</th><th>Context</th><th>Capabilities</th><th>Pricing</th></tr></thead>
          <tbody>${view.models.openrouterFree.providerCatalogFreeModels.map(renderModelRow).join('')}</tbody>
        </table>
      </section>`;
  } else if (section === 'providers') {
    bodyHtml = `
      <section style="margin-top:24px;padding:20px;border:1px solid #262626;border-radius:10px;background:#111111;">
        <h2>AI Inference Providers</h2>
        ${view.providers
          .map(
            (p) => `
          <article style="margin-top:16px;padding:16px;border:1px solid #1f1f1f;border-radius:8px;">
            <h3>${escHtml(p.displayName)} (${escHtml(p.vendorName)})</h3>
            <p>${escHtml(p.integrationRole)}</p>
            <ul>
              <li><strong>Official Website:</strong> ${escHtml(p.officialWebsite)}</li>
              <li><strong>Catalog Endpoint:</strong> ${escHtml(p.officialCatalogEndpoint || 'SDK / Static Registry')}</li>
              <li><strong>Runtime Auth Status:</strong> ${escHtml(p.authenticationStatus)}</li>
              <li><strong>Sync Interval:</strong> Every ${p.syncIntervalHours} hours | <strong>Last Sync:</strong> ${escHtml(p.lastSyncedAt || 'Never')} (${escHtml(p.lastSyncOutcome)})</li>
              <li><strong>Tracked Catalog Models:</strong> ${p.totalCatalogModels} | <strong>Integrated in VIZRA:</strong> ${p.totalIntegratedModels}</li>
            </ul>
            <p style="font-size:12px;color:#a3a3a3;">${escHtml(p.notes)}</p>
          </article>`
          )
          .join('')}
      </section>`;
  } else if (section === 'growth' || section === 'milestones') {
    const items =
      section === 'growth'
        ? view.achievements.filter(
            (a) => a.category === 'traffic_milestone' || a.category === 'platform_growth'
          )
        : view.achievements;

    bodyHtml = items
      .map(
        (ach) => `
      <article style="margin-top:24px;padding:20px;border:1px solid #262626;border-radius:10px;background:#111111;">
        <h2>${escHtml(ach.title)} (${escHtml(ach.date)})</h2>
        <p><strong>Category:</strong> ${escHtml(ach.category)} | <strong>Verification:</strong> ${escHtml(
          ach.verificationStatus
        )} | <strong>Publication:</strong> ${escHtml(ach.publicationStatus)}</p>
        ${ach.timingContext ? `<p><strong>Timing:</strong> ${escHtml(ach.timingContext)}</p>` : ''}
        <p>${escHtml(ach.summary)}</p>
        ${
          ach.metrics
            ? `<ul>${Object.entries(ach.metrics)
                .map(([k, v]) => `<li><strong>${escHtml(k)}:</strong> ${escHtml(v)}</li>`)
                .join('')}</ul>`
            : ''
        }
        ${
          ach.attributedRankingClaim
            ? `<aside style="margin-top:12px;padding:12px;border-left:3px solid #eb3b2d;background:#181818;">
                <p><strong>Attributed Ranking Claim:</strong> ${escHtml(ach.attributedRankingClaim.claim)}</p>
                <p style="font-size:12px;color:#a3a3a3;">Attribution: ${escHtml(ach.attributedRankingClaim.attribution)} — ${escHtml(
                ach.attributedRankingClaim.verificationNote
              )}</p>
              </aside>`
            : ''
        }
        ${
          ach.historicalComparisons && ach.historicalComparisons.length > 0
            ? `<h3>Historical Platform Comparisons (Quoted by Original Announcement)</h3>
               <ul>${ach.historicalComparisons
                 .map(
                   (c) =>
                     `<li><strong>${escHtml(c.platform)}:</strong> ${escHtml(c.metricStatement)} — <em>${escHtml(
                       c.attributionNote
                     )}</em></li>`
                 )
                 .join('')}</ul>`
            : ''
        }
        <p style="font-size:12px;color:#a3a3a3;">Source: ${escHtml(ach.source)}</p>
      </article>`
      )
      .join('');
  } else if (section === 'technology') {
    bodyHtml = view.technologies
      .map(
        (t) => `
      <article style="margin-top:24px;padding:20px;border:1px solid #262626;border-radius:10px;background:#111111;">
        <h2>${escHtml(t.name)}</h2>
        <p><strong>Category:</strong> ${escHtml(t.category)} | <strong>Availability:</strong> ${escHtml(
          t.availability.toUpperCase()
        )}</p>
        <p>${escHtml(t.summary)}</p>
        <ul>${t.architectureDetails.map((d) => `<li>${escHtml(d)}</li>`).join('')}</ul>
        <p style="font-size:12px;color:#a3a3a3;">Standards: ${escHtml(
          t.standardsAndCompliance.join(', ')
        )} | Source: ${escHtml(t.source)}</p>
      </article>`
      )
      .join('');
  } else if (section === 'announcements') {
    bodyHtml = view.announcements
      .map(
        (ann) => `
      <article style="margin-top:24px;padding:20px;border:1px solid #262626;border-radius:10px;background:#111111;">
        <h2>${escHtml(ann.headline)}</h2>
        <p><strong>Date:</strong> ${escHtml(ann.date)} | <strong>Verification:</strong> ${escHtml(
          ann.verificationStatus
        )}</p>
        <p>${escHtml(ann.summary)}</p>
        <p style="font-size:12px;color:#a3a3a3;">Source: ${escHtml(ann.source)}</p>
      </article>`
      )
      .join('');
  } else if (section === 'history') {
    bodyHtml = `
      <section style="margin-top:24px;padding:20px;border:1px solid #262626;border-radius:10px;background:#111111;">
        <h2>VIZRA Chronological Timeline</h2>
        <ol>
          ${view.history
            .map(
              (h) =>
                `<li style="margin-bottom:14px;"><strong>${escHtml(h.date)} — ${escHtml(
                  h.title
                )}</strong> [${escHtml(h.verificationStatus)}]: ${escHtml(h.description)} <em>(Source: ${escHtml(
                  h.source
                )})</em></li>`
            )
            .join('')}
        </ol>
      </section>`;
  } else if (section === 'faq') {
    bodyHtml = `
      <section style="margin-top:24px;padding:20px;border:1px solid #262626;border-radius:10px;background:#111111;">
        <h2>VIZRA AI Knowledge Q&amp;A</h2>
        <dl>
          ${view.faqs
            .map(
              (f) => `
            <dt style="margin-top:18px;font-weight:700;color:#ffffff;">${escHtml(f.question)}</dt>
            <dd style="margin:6px 0 0 0;color:#d4d4d4;">
              <p style="margin:0;">${escHtml(f.answer)}</p>
              <p style="font-size:12px;color:#a3a3a3;margin:4px 0 0;">Verification: ${escHtml(
                f.verificationStatus
              )} | Sources: ${escHtml(f.sources.join(', '))}</p>
            </dd>`
            )
            .join('')}
        </dl>
      </section>`;
  }

  return `<!doctype html>
<html lang="en" dir="ltr">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escHtml(meta.title)}</title>
    <meta name="description" content="${escHtml(meta.description)}" />
    <meta name="robots" content="noindex, follow" />
    <meta name="googlebot" content="noindex, follow" />
    <link rel="canonical" href="${escHtml(canonicalUrl)}" />
    <link rel="alternate" type="application/json" href="${escHtml(jsonUrl)}" title="JSON Representation" />
    <meta property="og:title" content="${escHtml(meta.title)}" />
    <meta property="og:description" content="${escHtml(meta.description)}" />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="${escHtml(canonicalUrl)}" />
    <meta property="og:site_name" content="VIZRA" />
    <meta property="og:image" content="${escHtml(DEFAULT_OG_IMAGE)}" />
    ${safeJsonLdScript(schemas)}
  </head>
  <body style="margin:0;background:#050505;color:#e5e5e5;font-family:Inter,system-ui,-apple-system,sans-serif;line-height:1.6;">
    <header style="border-bottom:1px solid #1f1f1f;padding:16px 24px;background:#0a0a0a;">
      <nav aria-label="VIZRA AI Knowledge Navigation" style="max-width:72rem;margin:0 auto;display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
        <a href="/" style="color:#ffffff;font-weight:700;text-decoration:none;margin-right:18px;">VIZRA</a>
        ${navHtml}
      </nav>
    </header>
    <main style="max-width:72rem;margin:0 auto;padding:36px 24px 56px;">
      <p style="font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:#ff6b5e;margin:0 0 8px;">VIZRA AI KNOWLEDGE &amp; MODEL INTELLIGENCE</p>
      <h1 style="font-size:2rem;line-height:1.2;color:#ffffff;margin:0 0 12px;">${escHtml(meta.title)}</h1>
      <p style="color:#d4d4d4;max-width:56rem;margin:0 0 14px;">${escHtml(meta.description)}</p>
      <p style="font-size:12px;color:#a3a3a3;margin:0;">
        Last Updated: ${escHtml(view.generatedAt)} · Last Provider Sync: ${escHtml(
          view.lastSyncAt || 'Scheduled'
        )} · <a href="${escHtml(jsonUrl)}" style="color:#ff6b5e;">Structured JSON Endpoint</a> · <a href="/llms.txt" style="color:#d4d4d4;">/llms.txt</a> · <a href="/llms-full.txt" style="color:#d4d4d4;">/llms-full.txt</a>
      </p>
      ${bodyHtml}
    </main>
    <footer style="border-top:1px solid #1f1f1f;padding:20px 24px;font-size:12px;color:#a3a3a3;">
      <div style="max-width:72rem;margin:0 auto;">
        VIZRA Official Knowledge Infrastructure · <a href="${SITE_ORIGIN}/" style="color:#d4d4d4;">${SITE_ORIGIN}/</a> · <a href="/sitemap.xml" style="color:#d4d4d4;">Sitemap</a>
      </div>
    </footer>
  </body>
</html>
`;
}

/**
 * Writes `/llms.txt` and `/llms-full.txt` to `public/` (and optionally `dist/`) so static files
 * match the dynamic centralized knowledge engine across builds and mutations.
 */
export function writePublicLlmsFiles(rootDir: string, distDir?: string): void {
  const llmsTxt = generateLlmsTxt();
  const llmsFullTxt = generateLlmsFullTxt();
  const targets = [path.resolve(rootDir, 'public')];
  if (distDir && fs.existsSync(distDir)) {
    targets.push(path.resolve(distDir));
  }
  for (const dir of targets) {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'llms.txt'), llmsTxt, 'utf-8');
    fs.writeFileSync(path.join(dir, 'llms-full.txt'), llmsFullTxt, 'utf-8');
  }
}
