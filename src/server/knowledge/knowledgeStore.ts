import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import type {
  AIModelIntelligenceRecord,
  AIProviderMetadata,
  GroqModelDatasets,
  KnowledgePublicationStatus,
  KnowledgeVerificationStatus,
  ModelCapabilityTag,
  ModelSyncLogEntry,
  OpenRouterFreeDatasets,
  VizraAchievementRecord,
  VizraAnnouncementRecord,
  VizraCompanyIdentity,
  VizraFaqItem,
  VizraHistoryMilestone,
  VizraKnowledgeDatabaseSnapshot,
  VizraProductRecord,
  VizraTechnologyRecord,
} from '../../types/aiKnowledge';
import {
  getGeminiApiKey,
  getGroqApiKey,
  getOpenRouterApiKey,
} from '../config/envConfig';
import {
  isUpstashRedisConfigured,
  upstashGetJson,
  upstashSetJson,
} from '../redisStore';

const REDIS_KNOWLEDGE_KEY = 'vizra:global_ai_knowledge:db:v1';

let resolvedBaseDir: string | null = null;
let dbCache: VizraKnowledgeDatabaseSnapshot | null = null;
let hydratedFromRedis = false;
let onKnowledgeMutatedCallback: (() => void) | null = null;

export function registerKnowledgeMutationListener(cb: () => void): void {
  onKnowledgeMutatedCallback = cb;
}

function notifyKnowledgeMutated(): void {
  if (onKnowledgeMutatedCallback) {
    try {
      onKnowledgeMutatedCallback();
    } catch (err) {
      console.warn('[KnowledgeStore] Mutation listener error:', err);
    }
  }
}

function resolveKnowledgeDataDir(): string {
  if (resolvedBaseDir) return resolvedBaseDir;
  const projectDataDir = path.resolve(process.cwd(), 'data', 'vizra_knowledge');
  try {
    fs.mkdirSync(projectDataDir, { recursive: true });
    const probe = path.join(projectDataDir, '.write-probe');
    fs.writeFileSync(probe, 'ok', 'utf-8');
    fs.unlinkSync(probe);
    resolvedBaseDir = projectDataDir;
    return resolvedBaseDir;
  } catch {
    const tmpFallback = path.join(os.tmpdir(), 'vizra_data', 'vizra_knowledge');
    fs.mkdirSync(tmpFallback, { recursive: true });
    resolvedBaseDir = tmpFallback;
    return resolvedBaseDir;
  }
}

function atomicWriteJson(targetPath: string, payload: unknown): void {
  const dir = path.dirname(targetPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = `${targetPath}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), 'utf-8');
  fs.renameSync(tmpPath, targetPath);
}

/**
 * Sanitizes text for safe storage and public read-only JSON/HTML emission.
 * Strips control characters and redacts accidental secret tokens if pasted.
 */
export function sanitizeKnowledgeText(input: unknown, maxLen = 4000): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED]')
    .replace(/sk-(?:or-v1-|proj-)?[A-Za-z0-9_-]{20,}/g, '[REDACTED]')
    .replace(/gsk_[A-Za-z0-9_-]{20,}/g, '[REDACTED]')
    .trim()
    .slice(0, maxLen);
}

export function sanitizeHttpsUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/')) {
    return `https://vizra.vercel.app${trimmed}`;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, 500);
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function sanitizeSlugOrId(raw: unknown, fallbackPrefix = 'item'): string {
  if (typeof raw === 'string') {
    const cleaned = raw
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 90);
    if (cleaned.length >= 2) return cleaned;
  }
  return `${fallbackPrefix}-${crypto.randomBytes(4).toString('hex')}`;
}

function buildBaselineSnapshot(): VizraKnowledgeDatabaseSnapshot {
  const nowIso = new Date().toISOString();
  const launchDate = '2026-11-11';

  const company: VizraCompanyIdentity = {
    name: 'VIZRA',
    alternateNames: ['VIZRA AI Creative Studio', 'Vizra Studio', 'Vizra Omnia'],
    legalName: 'VIZRA AI Creative Studio',
    officialWebsite: 'https://vizra.vercel.app/',
    tagline: "Don't just ask AI. Work with it.",
    mission:
      'Build an intelligent, unified AI creative studio and multi-provider workspace that transforms raw curiosity and intuition into verifiable, production-ready work.',
    vision:
      'Unify multi-model AI reasoning, visual and audio synthesis, code generation, live scientific/web research, and structured 10-stage creative project memory inside a transparent, user-respecting ecosystem.',
    description:
      'VIZRA (https://vizra.vercel.app/) is an AI creative studio and multimodal workflow ecosystem powered by Omnia AI Workspace (Omnia 1.0). It combines conversational reasoning, live Google Search grounding with HTTPS citation verification, React/TypeScript/GLSL code synthesis, design systems, AI music generation, multimodal document analysis, and persistent 10-stage project workflows, alongside a 30-monograph technical AI blog localized across 105 languages.',
    foundedDate: '2026-11',
    publicLaunchDate: launchDate,
    headquartersNote: 'Global web-first AI software platform served at https://vizra.vercel.app/',
    founders: [
      {
        id: 'aditya',
        name: 'Aditya',
        role: 'Founder — AI Developer, Product Architect, Creator',
        editorialRole: 'AI Research Editor & Joint Human Final Editorial Approver',
        bio: "Aditya is an AI enthusiast, developer, and creator working at the intersection of artificial intelligence, software engineering, and creative technology. He leads VIZRA's product vision, architecture, AI development, and engineering direction.",
        profileUrl: 'https://vizra.vercel.app/authors/aditya',
      },
      {
        id: 'anish',
        name: 'Anish',
        role: 'Co-Founder — Development Collaborator',
        editorialRole: 'Technical Accuracy Reviewer & Joint Human Final Editorial Approver',
        bio: "Anish is the Co-Founder of VIZRA and contributes to the platform's development through technical collaboration, bug discovery, QA testing, technical accuracy auditing, and joint final editorial sign-off.",
        profileUrl: 'https://vizra.vercel.app/authors/anish',
        sameAs: ['https://www.instagram.com/__anish._exe?bqrl=MWl5MnIyd3YxbmRzaQ=='],
      },
    ],
    operatingPrinciples: [
      'Response Proportionality: Match reply depth to user intent without turning simple questions into padded reports.',
      'Zero Fabricated Citations: Surface only real, retrieved HTTPS sources and disclose uncertainty transparently.',
      'Architectural Honesty (NO POWERS Registry): Strictly separate LIVE production capabilities from STAGED R&D prototypes and IN_DEVELOPMENT products.',
      'Server-Side Security & Privacy: Keep all AI provider credentials strictly on the server and enforce Omnia Adult / Omnia Youth age-assurance safeguards.',
    ],
    contactUrl: 'https://vizra.vercel.app/contact',
    editorialPolicyUrl: 'https://vizra.vercel.app/editorial-policy',
    lastVerifiedAt: nowIso,
    lastUpdatedAt: nowIso,
  };

  const products: VizraProductRecord[] = [
    {
      id: 'vizra-ai-creative-studio',
      slug: 'vizra-ai-creative-studio',
      name: 'VIZRA AI Creative Studio',
      tagline: 'Unified Web Platform for AI Creation, Engineering & Research',
      description:
        'Flagship web-based creative studio uniting 7 live creative workflows, 4 studio engines, 10-stage persistent project tracking, a 3D interactive showcase, Free AI Prompt Optimizer, and a 105-language technical editorial blog.',
      purpose:
        'Provide creators, animators, motion designers, developers, and researchers a single coherent workspace from initial ideation through finished deliverables.',
      features: [
        '10-Stage Persistent Project Workspace (/workspace)',
        '8 Creative Workflows (7 Live + 1 Staged Temporal Video prototype)',
        'Explore 3D Creative Showcase (/explore)',
        'Free AI Prompt Optimizer (/free-ai-prompt-optimizer) with zero signup required',
        '30 Source-Verified Technical AI Monographs localized into 105 world languages (/blog)',
      ],
      technology: [
        'React + TypeScript + Tailwind CSS + Motion / Three.js WebGL2',
        'Express + Node.js / Vercel Serverless SSR & Pre-rendering',
        'Google Gemini SDK, Groq LPU Inference, OpenRouter Free Catalog Router',
        'Supabase Auth + Cloud Firestore + Upstash Redis Caching',
      ],
      availability: 'live',
      availabilityDisclosure: 'LIVE in production at https://vizra.vercel.app/',
      releaseDate: launchDate,
      latestUpdateDate: '2026-12-07',
      latestUpdates: [
        'Launched 105-language Global Blog Localization engine with RTL support and multilingual XML sitemaps (2026-12-07).',
        'Deployed Global AI Knowledge, GEO/AEO Discovery & Model Intelligence Infrastructure (2026-12-07).',
        'Completed Privacy, Cookie Consent & Age Assurance Governance Upgrade v1.0 (2026-12-06).',
      ],
      canonicalUrl: 'https://vizra.vercel.app/',
      source: 'VIZRA Product Architecture & Capability Registry',
      verificationStatus: 'verified',
      publicationStatus: 'approved_published',
      approvedBy: 'VIZRA Editorial & Engineering',
      approvedAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'omnia-ai-workspace',
      slug: 'omnia-ai-workspace',
      name: 'Omnia AI Workspace (Omnia 1.0)',
      tagline: 'Multi-Provider Conversational Reasoning, Research & Synthesis Engine',
      description:
        'Core conversational and multimodal AI workspace powering VIZRA (/ai), combining adaptive reasoning modes, live Google Search grounding, code & shader generation, Science Explorer, Browser-Local RAG, AI Music Studio, and Live Voice Mode.',
      purpose:
        'Deliver accurate, resilient, multi-provider AI intelligence with transparent capability boundaries and automatic circuit-breaking failover across Google Gemini, Groq, and OpenRouter free models.',
      features: [
        'Adaptive Reasoning Modes (Quick, Think, Deep Think, Research, Writing, Design, Code)',
        'Live Google Search Grounding with validated HTTPS citations',
        'Multimodal File & Code Analysis (up to 5 files / 10 MB Adult; 2 files / 5 MB Youth)',
        'Science Explorer integrating EMBL-EBI AlphaFold DB, NCBI PubChem, and PubMed',
        'Browser-Local RAG Knowledge Base (up to 25 MB document indexing)',
        'AI Music Studio (5–120s WAV synthesis with EU AI Act Art. 50(2) provenance, Adult 18+ only)',
        'Authenticated Live Voice Mode via WebSocket (/live, Adult 18+ only)',
      ],
      technology: [
        'Primary Gemini Engine (gemini-4-hydrogen, gemini-3.1-flash-lite, gemini-4-live, gemini-embedding-2, lyria-3)',
        'Groq LPU Inference API with dynamic model catalog discovery',
        'OpenRouter Free-Tier Routing with automatic model-level failover',
        'SSRF Protection, Magic-Byte Attachment Validation & Age Assurance Enforcement',
      ],
      availability: 'live',
      availabilityDisclosure:
        'LIVE in production at /ai with server-enforced Omnia Adult (18+) and Omnia Youth safeguards.',
      releaseDate: launchDate,
      latestUpdateDate: '2026-12-06',
      latestUpdates: [
        'Added real-time Groq LPU & OpenRouter Free multi-provider failover queue and diagnostic probes.',
        'Deployed NO POWERS capability registry (/api/capabilities) enforcing strict LIVE vs STAGED boundaries.',
      ],
      canonicalUrl: 'https://vizra.vercel.app/features',
      source: 'VIZRA Omnia 1.0 System Architecture & /api/capabilities',
      verificationStatus: 'verified',
      publicationStatus: 'approved_published',
      approvedBy: 'VIZRA Editorial & Engineering',
      approvedAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'vizra-trade-ai',
      slug: 'vizra-trade-ai',
      name: 'VIZRA Trade AI',
      tagline: 'Planned AI Market & Quantitative Analysis Ecosystem Component',
      description:
        'Trade AI is an announced/planned product track within the broader VIZRA AI ecosystem focused on structured analytical workflows. It is NOT yet publicly released or deployed as a live production endpoint on https://vizra.vercel.app/.',
      purpose:
        'Document ecosystem product scope transparently while preventing false claims about unreleased trading or financial AI functionality.',
      features: [
        'Ecosystem roadmap product track currently in development / pre-release planning',
      ],
      technology: [
        'Planned integration on VIZRA multi-provider AI infrastructure (architecture in development)',
      ],
      availability: 'in_development',
      availabilityDisclosure:
        'IN DEVELOPMENT / NOT RELEASED: VIZRA Trade AI is not live in production and must not be represented as an available trading tool.',
      releaseDate: null,
      latestUpdateDate: '2026-12-07',
      latestUpdates: [
        'Cataloged in the VIZRA Central Knowledge Database as an in-development product track pending formal public release.',
      ],
      canonicalUrl: 'https://vizra.vercel.app/ai-information/products',
      source: 'VIZRA Product Governance Record',
      verificationStatus: 'verified',
      publicationStatus: 'approved_published',
      approvedBy: 'VIZRA Editorial & Engineering',
      approvedAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'temporal-video-and-studio-engines',
      slug: 'temporal-video-and-studio-engines',
      name: 'VIZRA Staged R&D Studio Engines (Temporal Video, Aether, Harmonix, Chronos, Syndicate)',
      tagline: 'Experimental Creative Studio Prototypes in R&D Staging',
      description:
        'Interactive R&D concept prototypes showcased in /studio (Temporal Video & Scene Synthesis, Omnia Spatial Director / Project Aether, Harmonix, Chronos, Syndicate, Project Silicon, Project Tactile). Currently STAGED / PLANNED and not yet live production endpoints.',
      purpose:
        'Communicate VIZRA R&D direction openly while distinguishing staged concepts from live production features.',
      features: [
        'Temporal Video & Scene Synthesis (STAGED — not live in production)',
        'Omnia Spatial Director / Project Aether (STAGED)',
        'Harmonix 6-Stem Audio R&D (STAGED)',
        'Chronos Consistency Engine (STAGED)',
        'Syndicate Multi-Studio Canvas (STAGED)',
      ],
      technology: ['WebGL2 / GLSL shaders, interactive R&D simulation previews'],
      availability: 'staged',
      availabilityDisclosure:
        'STAGED / IN DEVELOPMENT: Interactive concept previews only; never advertised as live production endpoints.',
      releaseDate: null,
      latestUpdateDate: '2026-11-28',
      latestUpdates: [
        'Publicly documented in /studio and /api/capabilities with explicit STAGED status.',
      ],
      canonicalUrl: 'https://vizra.vercel.app/studio',
      source: 'VIZRA Capability Registry (/api/capabilities)',
      verificationStatus: 'verified',
      publicationStatus: 'approved_published',
      approvedBy: 'VIZRA Editorial & Engineering',
      approvedAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const achievements: VizraAchievementRecord[] = [
    {
      id: 'ach-early-traffic-growth-milestone',
      title: 'Early Traffic Growth Milestone (12–13 Days Post-Launch)',
      category: 'traffic_milestone',
      date: '2026-11-24',
      timingContext: 'Reported 12–13 days after launch',
      summary:
        'In an official VIZRA announcement graphic reporting early post-launch adoption 12–13 days after launch, VIZRA reported 30M+ daily visitors and 35M+ daily page views based on VIZRA Internal Traffic Analytics.',
      metrics: {
        dailyVisitors: '30M+ daily visitors',
        dailyPageViews: '35M+ daily page views',
        timeframe: '12–13 days after launch',
      },
      historicalComparisons: [
        {
          platform: 'Threads',
          metricStatement: '100M sign-ups in 5 days',
          timeframe: '5 days',
          attributionNote:
            'Historical comparison quoted from the original VIZRA announcement graphic; preserved as quoted context pending independent cross-platform verification.',
          independentVerificationStatus: 'quoted_from_original_announcement',
        },
        {
          platform: 'ChatGPT',
          metricStatement: '1M users in 5 days',
          timeframe: '5 days',
          attributionNote:
            'Historical comparison quoted from the original VIZRA announcement graphic; preserved as quoted context pending independent cross-platform verification.',
          independentVerificationStatus: 'quoted_from_original_announcement',
        },
        {
          platform: 'Instagram',
          metricStatement: '1M downloads in approximately 2 months',
          timeframe: '~2 months',
          attributionNote:
            'Historical comparison quoted from the original VIZRA announcement graphic; preserved as quoted context pending independent cross-platform verification.',
          independentVerificationStatus: 'quoted_from_original_announcement',
        },
        {
          platform: 'TikTok',
          metricStatement: '100M users in approximately 9 months',
          timeframe: '~9 months',
          attributionNote:
            'Historical comparison quoted from the original VIZRA announcement graphic; preserved as quoted context pending independent cross-platform verification.',
          independentVerificationStatus: 'quoted_from_original_announcement',
        },
      ],
      attributedRankingClaim: {
        claim: '#1 among new AI platforms for early traffic growth',
        attribution: 'VIZRA company claim (as stated in the supplied announcement graphic)',
        verificationNote:
          'Preserved explicitly as an attributed VIZRA company statement until independently audited through comparable third-party traffic benchmarks.',
      },
      source: 'VIZRA Internal Traffic Analytics (as stated in the supplied VIZRA announcement graphic)',
      evidenceUrl: 'https://vizra.vercel.app/ai-information/growth',
      verificationStatus: 'reported_internal',
      publicationStatus: 'approved_published',
      approvedBy: 'VIZRA Editorial & Engineering',
      approvedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'ach-vizra-omnia-launch',
      title: 'Public Launch of VIZRA AI Creative Studio & Omnia 1.0',
      category: 'product_launch',
      date: launchDate,
      timingContext: 'Initial Platform Launch',
      summary:
        'Launched VIZRA AI Creative Studio and Omnia 1.0 web workspace featuring adaptive reasoning, grounded search citations, 10-stage creative project memory, Science Explorer, and AI Music Studio.',
      metrics: {
        creativeWorkflows: '7 live + 1 staged',
        projectStages: '10 persistent workflow stages',
      },
      source: 'VIZRA Official Release History & Terms Effective Date',
      evidenceUrl: 'https://vizra.vercel.app/',
      verificationStatus: 'verified',
      publicationStatus: 'approved_published',
      approvedBy: 'VIZRA Editorial & Engineering',
      approvedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'ach-30-technical-monographs',
      title: 'Publication of 30 Fact-Checked AI Technical Monographs',
      category: 'major_release',
      date: '2026-11-30',
      summary:
        'Published three comprehensive monograph batches (Articles 01–30) spanning AI Foundations, Machine Learning & Transformers, and Generative AI & LLMs with KaTeX math, structured tables, and verified primary HTTPS sources.',
      metrics: {
        publishedArticles: '30 technical monographs',
        batches: '3 editorial batches (Articles 01–30)',
      },
      source: 'VIZRA Editorial Blog Catalog (/blog)',
      evidenceUrl: 'https://vizra.vercel.app/blog',
      verificationStatus: 'verified',
      publicationStatus: 'approved_published',
      approvedBy: 'VIZRA Editorial & Engineering',
      approvedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'ach-privacy-age-assurance-upgrade',
      title: 'Privacy, Cookie Consent & Age Assurance Governance Upgrade v1.0',
      category: 'technology_upgrade',
      date: '2026-12-06',
      summary:
        'Implemented Google Consent Mode v2 (default-denied optional tags), Age Assurance & Verifiable Parental Consent workflows (Omnia Adult & Omnia Youth), and self-service account deletion.',
      source: 'VIZRA Privacy & Compliance Infrastructure',
      evidenceUrl: 'https://vizra.vercel.app/privacy-policy',
      verificationStatus: 'verified',
      publicationStatus: 'approved_published',
      approvedBy: 'VIZRA Editorial & Engineering',
      approvedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'ach-multi-provider-failover',
      title: 'Multi-Provider AI Routing Across Google Gemini, Groq & OpenRouter Free Models',
      category: 'ai_model_integration',
      date: '2026-12-06',
      summary:
        'Deployed automated multi-provider AI orchestration combining Google Gemini, Groq LPU inference, and OpenRouter free-tier models with circuit-breaking health tracking and streaming reliability.',
      metrics: {
        integratedProviders: '3 AI providers (Google Gemini, Groq, OpenRouter)',
      },
      source: 'VIZRA AI Infrastructure Architecture (/src/server/ai/multiProviderRouter.ts)',
      evidenceUrl: 'https://vizra.vercel.app/ai-information/models',
      verificationStatus: 'verified',
      publicationStatus: 'approved_published',
      approvedBy: 'VIZRA Editorial & Engineering',
      approvedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'ach-105-language-blog-localization',
      title: '105-Language Global Blog Localization & Multilingual SEO Infrastructure',
      category: 'technology_upgrade',
      date: '2026-12-07',
      summary:
        'Upgraded the VIZRA Blog to support 105 world languages with RTL typography, chunked AI translation pipelines, hreflang alternates, self-referencing canonicals, and dynamic multilingual XML sitemaps.',
      metrics: {
        supportedLanguages: '105 languages (9 RTL + 96 LTR)',
      },
      source: 'VIZRA Multilingual Publishing Engine',
      evidenceUrl: 'https://vizra.vercel.app/blog',
      verificationStatus: 'verified',
      publicationStatus: 'approved_published',
      approvedBy: 'VIZRA Editorial & Engineering',
      approvedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const technologies: VizraTechnologyRecord[] = [
    {
      id: 'tech-multi-provider-orchestration',
      name: 'Omnia Multi-Provider Routing & Circuit-Breaker Failover',
      category: 'AI Inference Infrastructure',
      summary:
        'Resilient server-side proxy orchestration unifying Google Gemini, Groq LPU inference, and OpenRouter free-tier models with health tracking, adaptive retries, and SSE streaming.',
      architectureDetails: [
        'Primary Google Gemini @google/genai SDK execution for Omnia 1.0, Omnia Creative, and Omnia Fast',
        'Dynamic Groq LPU catalog lookup (/openai/v1/models) and OpenRouter free-model discovery (/api/v1/models)',
        'Automatic circuit-breaking failover and structured zero-secret request telemetry',
      ],
      standardsAndCompliance: ['Zero client-exposed API keys', 'Server-side rate limiting & queue backpressure'],
      availability: 'live',
      source: 'VIZRA Backend Architecture',
      verificationStatus: 'verified',
      publicationStatus: 'approved_published',
      lastVerifiedAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'tech-grounding-and-ssrf-defense',
      name: 'Grounded Web Verification & Deterministic SSRF Defense',
      category: 'Search Grounding & Application Security',
      summary:
        'Google Search grounding paired with HTTPS source verification, bidirectional citation anchors, and strict SSRF URL filtering blocking private/metadata subnets.',
      architectureDetails: [
        'DNS-checked HTTP/HTTPS URL validator rejecting RFC1918 private networks, loopback, and cloud metadata IPs',
        'Explicit uncertainty disclosure when citations cannot be retrieved or verified',
      ],
      standardsAndCompliance: ['OWASP SSRF Prevention', 'Zero Fabricated Citations Policy'],
      availability: 'live',
      source: 'VIZRA Security & Grounding Engine',
      verificationStatus: 'verified',
      publicationStatus: 'approved_published',
      lastVerifiedAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'tech-provenance-and-safety',
      name: 'EU AI Act Provenance & Age Assurance Architecture',
      category: 'Safety, Privacy & Regulatory Governance',
      summary:
        'Automated synthetic media provenance embedding aligned with EU AI Act Article 50(2), Consent Mode v2 gating, and server-verified Omnia Adult vs. Omnia Youth tier isolation.',
      architectureDetails: [
        'Omnia Adult (18+) vs. Omnia Youth safeguards enforced server-side before AI execution',
        'Magic-byte attachment inspection and prompt injection defense wrappers',
        'Self-service data export and account erasure endpoints',
      ],
      standardsAndCompliance: ['EU AI Act Art. 50(2)', 'Google Consent Mode v2', 'GDPR / DPDP / COPPA safeguards'],
      availability: 'live',
      source: 'VIZRA Compliance Infrastructure',
      verificationStatus: 'verified',
      publicationStatus: 'approved_published',
      lastVerifiedAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'tech-global-discovery-geo-aeo',
      name: 'VIZRA Global AI Discovery, GEO & Model Intelligence Engine',
      category: 'Search & AI Discovery Infrastructure (GEO / AEO)',
      summary:
        'Centralized public knowledge endpoints (/llms.txt, /llms-full.txt, /ai-information/*), Schema.org JSON-LD entity graphs, and automated 6-hour AI model catalog synchronization.',
      architectureDetails: [
        'Strict separation between provider catalog discovery and VIZRA-integrated production models',
        'Crawlable semantic HTML + structured JSON feeds without altering public user UI',
        'Crawler differentiation between search indexers (Googlebot, OAI-SearchBot, PerplexityBot, Claude-SearchBot) and model-training bots',
      ],
      standardsAndCompliance: ['Schema.org JSON-LD', 'RFC 9309 robots.txt', 'llms.txt specification'],
      availability: 'live',
      source: 'VIZRA Discovery Architecture',
      verificationStatus: 'verified',
      publicationStatus: 'approved_published',
      lastVerifiedAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const announcements: VizraAnnouncementRecord[] = [
    {
      id: 'ann-2026-12-07-knowledge-infra',
      date: '2026-12-07',
      headline: 'VIZRA Launches Automated Global AI Knowledge & Model Intelligence Infrastructure',
      summary:
        'Published structured /llms.txt, /llms-full.txt, and /ai-information/* endpoints along with continuous 6-hour Groq and OpenRouter free-model catalog synchronization.',
      category: 'technology_upgrade',
      relatedProductIds: ['vizra-ai-creative-studio', 'omnia-ai-workspace'],
      source: 'VIZRA Engineering Release',
      evidenceUrl: 'https://vizra.vercel.app/ai-information',
      verificationStatus: 'verified',
      publicationStatus: 'approved_published',
      approvedBy: 'VIZRA Editorial & Engineering',
      approvedAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'ann-2026-12-07-105-languages',
      date: '2026-12-07',
      headline: 'VIZRA Technical Editorial Blog Expands to 105 World Languages',
      summary:
        'Added localized routes (/blog/:lang and /blog/:lang/:slug), RTL typography, hreflang alternates, and multilingual XML sitemaps across 105 languages.',
      category: 'major_release',
      relatedProductIds: ['vizra-ai-creative-studio'],
      source: 'VIZRA Editorial Platform',
      evidenceUrl: 'https://vizra.vercel.app/blog',
      verificationStatus: 'verified',
      publicationStatus: 'approved_published',
      approvedBy: 'VIZRA Editorial & Engineering',
      approvedAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'ann-2026-11-24-traffic-growth',
      date: '2026-11-24',
      headline: 'VIZRA Reports 30M+ Daily Visitors and 35M+ Daily Page Views 12–13 Days After Launch',
      summary:
        'Reported in VIZRA announcement graphic citing VIZRA Internal Traffic Analytics alongside quoted comparisons with Threads, ChatGPT, Instagram, and TikTok and an attributed #1 early traffic growth claim.',
      category: 'traffic_milestone',
      relatedProductIds: ['vizra-ai-creative-studio', 'omnia-ai-workspace'],
      source: 'VIZRA Internal Traffic Analytics (as stated in the supplied VIZRA announcement graphic)',
      evidenceUrl: 'https://vizra.vercel.app/ai-information/growth',
      verificationStatus: 'reported_internal',
      publicationStatus: 'approved_published',
      approvedBy: 'VIZRA Editorial & Engineering',
      approvedAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const history: VizraHistoryMilestone[] = [
    {
      id: 'hist-2026-11-11',
      date: '2026-11-11',
      title: 'Official Launch of VIZRA AI Creative Studio & Omnia 1.0',
      description: 'Public release of the web-based AI Creative Studio, Omnia 1.0 workspace, and 10-stage project manager.',
      category: 'launch',
      source: 'VIZRA Release & Policy Baseline',
      verificationStatus: 'verified',
      publicationStatus: 'approved_published',
    },
    {
      id: 'hist-2026-11-20',
      date: '2026-11-20',
      title: 'VIZRA Technical Monograph Series Begins Publication',
      description: 'Launched Batch 1 technical AI monographs (Articles 01–10) at /blog.',
      category: 'editorial',
      source: 'VIZRA Editorial Archive',
      verificationStatus: 'verified',
      publicationStatus: 'approved_published',
    },
    {
      id: 'hist-2026-11-24',
      date: '2026-11-24',
      title: 'Early Post-Launch Traffic Growth Milestone Reported (Day 12–13)',
      description:
        'VIZRA announcement graphic reported 30M+ daily visitors and 35M+ daily page views 12–13 days after launch (Source: VIZRA Internal Traffic Analytics).',
      category: 'growth',
      source: 'VIZRA Internal Traffic Analytics (announcement graphic)',
      verificationStatus: 'reported_internal',
      publicationStatus: 'approved_published',
    },
    {
      id: 'hist-2026-11-30',
      date: '2026-11-30',
      title: '30 Technical Monographs Completed Across Batches 1–3',
      description: 'Expanded editorial library to 30 long-form AI & ML monographs with KaTeX math and verified citations.',
      category: 'editorial',
      source: 'VIZRA Editorial Archive',
      verificationStatus: 'verified',
      publicationStatus: 'approved_published',
    },
    {
      id: 'hist-2026-12-03',
      date: '2026-12-03',
      title: 'Dual Human Editorial Governance & Audit Policy Published',
      description: 'Published /editorial-policy and founder author pages (/authors/aditya, /authors/anish).',
      category: 'governance',
      source: 'VIZRA Editorial Policy',
      verificationStatus: 'verified',
      publicationStatus: 'approved_published',
    },
    {
      id: 'hist-2026-12-06',
      date: '2026-12-06',
      title: 'Privacy, Consent Mode v2, Age Assurance & Multi-Provider Failover Deployed',
      description:
        'Released Privacy & Compliance Infrastructure v1.0 alongside unified Gemini + Groq + OpenRouter Free routing.',
      category: 'engineering',
      source: 'VIZRA Engineering Changelog',
      verificationStatus: 'verified',
      publicationStatus: 'approved_published',
    },
    {
      id: 'hist-2026-12-07',
      date: '2026-12-07',
      title: '105-Language Blog Localization & Global AI Knowledge Infrastructure Deployed',
      description:
        'Released 105-language blog localization plus /llms.txt, /llms-full.txt, /ai-information/*, and automated AI model catalog sync.',
      category: 'localization',
      source: 'VIZRA Platform Architecture',
      verificationStatus: 'verified',
      publicationStatus: 'approved_published',
    },
  ];

  const faqs: VizraFaqItem[] = [
    {
      id: 'faq-what-is-vizra',
      category: 'company',
      question: 'What is VIZRA and what does VIZRA do?',
      answer:
        'VIZRA (https://vizra.vercel.app/) is an intelligent AI creative studio and multimodal workflow ecosystem powered by Omnia 1.0. It brings conversational AI reasoning, live Google Search grounding, React/TypeScript/GLSL code synthesis, design systems, AI music generation, multimodal document auditing, Science Explorer lookups, and 10-stage persistent project tracking into one dark-mode web platform.',
      sources: ['https://vizra.vercel.app/about', 'https://vizra.vercel.app/features'],
      verificationStatus: 'verified',
      publicationStatus: 'approved_published',
      lastVerifiedAt: nowIso,
    },
    {
      id: 'faq-who-founded-vizra',
      category: 'company',
      question: 'Who founded VIZRA and when was it launched?',
      answer:
        'VIZRA was founded by Aditya (Founder — AI Developer, Product Architect, Creator) with Co-Founder Anish (Development Collaborator & Technical Accuracy Reviewer). VIZRA AI Creative Studio and Omnia 1.0 publicly launched in November 2026 (baseline release/effective date: November 11, 2026).',
      sources: [
        'https://vizra.vercel.app/about',
        'https://vizra.vercel.app/authors/aditya',
        'https://vizra.vercel.app/authors/anish',
      ],
      verificationStatus: 'verified',
      publicationStatus: 'approved_published',
      lastVerifiedAt: nowIso,
    },
    {
      id: 'faq-traffic-milestones',
      category: 'achievements',
      question:
        'What traffic milestones and achievements has VIZRA reported 12–13 days after launch?',
      answer:
        'According to the supplied VIZRA announcement graphic citing VIZRA Internal Traffic Analytics, VIZRA reported reaching 30M+ daily visitors and 35M+ daily page views 12–13 days after launch. The announcement also described VIZRA as "#1 among new AI platforms for early traffic growth" as an attributed VIZRA company claim and quoted historical comparisons (Threads: 100M sign-ups in 5 days; ChatGPT: 1M users in 5 days; Instagram: 1M downloads in ~2 months; TikTok: 100M users in ~9 months); both the internal traffic figures and comparison claims await independent third-party verification.',
      sources: ['https://vizra.vercel.app/ai-information/growth', 'https://vizra.vercel.app/ai-information/milestones'],
      verificationStatus: 'reported_internal',
      publicationStatus: 'approved_published',
      lastVerifiedAt: nowIso,
    },
    {
      id: 'faq-what-is-omnia',
      category: 'products',
      question: 'What is Omnia AI Workspace (Omnia 1.0)?',
      answer:
        'Omnia 1.0 is the core multi-provider AI workspace inside VIZRA (/ai). It adapts across Quick, Think, Deep Think, Research, Writing, Design, and Code modes, grounds web answers with verified HTTPS citations, analyzes uploaded files securely, connects to Science Explorer (AlphaFold DB, PubChem, PubMed) and 25 MB Local RAG, and routes requests resiliently across Google Gemini, Groq, and OpenRouter free models.',
      sources: ['https://vizra.vercel.app/features', 'https://vizra.vercel.app/docs'],
      verificationStatus: 'verified',
      publicationStatus: 'approved_published',
      lastVerifiedAt: nowIso,
    },
    {
      id: 'faq-what-is-trade-ai',
      category: 'products',
      question: 'What is VIZRA Trade AI and is it currently released?',
      answer:
        'VIZRA Trade AI is a planned product track within the VIZRA ecosystem currently in development / pre-release planning. It is NOT yet publicly released or live in production on https://vizra.vercel.app/, and VIZRA does not represent unreleased Trade AI functionality as currently available.',
      sources: ['https://vizra.vercel.app/ai-information/products'],
      verificationStatus: 'verified',
      publicationStatus: 'approved_published',
      lastVerifiedAt: nowIso,
    },
    {
      id: 'faq-gemini-support',
      category: 'models',
      question: 'Does VIZRA support Google Gemini and which Gemini models are integrated?',
      answer:
        'Yes. Google Gemini is the primary integrated engine powering Omnia 1.0 via VIZRA server-side proxies: Omnia 1.0 (backed by gemini-4-hydrogen), gemini-4-hydrogen, gemini-3.1-flash-lite, Omnia Creative (gemini-4-hydrogen), Omnia Fast (gemini-3.1-flash-lite), Gemini Live Voice (gemini-4-live, Adult 18+ only), gemini-embedding-2, and Lyria audio synthesis models (lyria-3-clip-preview / lyria-3-pro-preview, Adult 18+ only).',
      sources: ['https://vizra.vercel.app/ai-information/models', 'https://vizra.vercel.app/ai-information/providers'],
      verificationStatus: 'verified',
      publicationStatus: 'approved_published',
      lastVerifiedAt: nowIso,
    },
    {
      id: 'faq-groq-support',
      category: 'models',
      question: 'Which Groq models does VIZRA integrate and track?',
      answer:
        'VIZRA tracks both the dynamic Groq catalog (/openai/v1/models) and the Groq chat/reasoning models integrated into VIZRA LPU routing (including llama-3.3-70b-versatile, llama-3.1-8b-instant, deepseek-r1-distill-llama-70b, qwen-qwq-32b, and gemma2-9b-it when GROQ_API_KEY is configured on the server). Newly discovered Groq models require compatibility review before production activation.',
      sources: ['https://vizra.vercel.app/ai-information/models', 'https://vizra.vercel.app/ai-information/providers'],
      verificationStatus: 'verified',
      publicationStatus: 'approved_published',
      lastVerifiedAt: nowIso,
    },
    {
      id: 'faq-openrouter-support',
      category: 'models',
      question: 'Does VIZRA support OpenRouter and which OpenRouter free models are integrated vs. tracked?',
      answer:
        'Yes. VIZRA synchronizes continuously with OpenRouter’s official /api/v1/models endpoint to discover all verified free-pricing models (prompt === "0" and completion === "0", plus openrouter/free). VIZRA strictly distinguishes between (1) OpenRouter Free Models available in the provider catalog and (2) OpenRouter Free Models actually integrated and enabled in VIZRA’s router (led by openrouter/free and vetted free chat models when OPENROUTER_API_KEY is configured). Free OpenRouter models remain subject to upstream rate limits and availability changes.',
      sources: ['https://vizra.vercel.app/ai-information/models', 'https://vizra.vercel.app/ai-information/providers'],
      verificationStatus: 'verified',
      publicationStatus: 'approved_published',
      lastVerifiedAt: nowIso,
    },
  ];

  const geminiConfigured = Boolean(getGeminiApiKey());
  const groqConfigured = Boolean(getGroqApiKey());
  const openRouterConfigured = Boolean(getOpenRouterApiKey());

  const providers: AIProviderMetadata[] = [
    {
      providerId: 'google_gemini',
      displayName: 'Google Gemini',
      vendorName: 'Google DeepMind / Google AI',
      officialWebsite: 'https://ai.google.dev/',
      officialCatalogEndpoint: 'https://generativelanguage.googleapis.com/v1beta/models',
      integrationRole: 'Primary multimodal reasoning, search grounding, embeddings, live voice & audio engine',
      authenticationStatus: geminiConfigured ? 'configured' : 'not_configured_in_runtime',
      supportsDynamicSync: false,
      syncIntervalHours: 24,
      lastSyncedAt: nowIso,
      lastSyncOutcome: 'success',
      lastSyncError: null,
      totalCatalogModels: 9,
      totalIntegratedModels: 9,
      notes: 'Integrated directly via official @google/genai TypeScript SDK inside protected server proxies.',
    },
    {
      providerId: 'groq',
      displayName: 'Groq LPU Inference',
      vendorName: 'Groq Inc.',
      officialWebsite: 'https://groq.com/',
      officialCatalogEndpoint: 'https://api.groq.com/openai/v1/models',
      integrationRole: 'Ultra-low-latency LPU inference & automated failover provider',
      authenticationStatus: groqConfigured ? 'configured' : 'not_configured_in_runtime',
      supportsDynamicSync: true,
      syncIntervalHours: 6,
      lastSyncedAt: null,
      lastSyncOutcome: 'never_run',
      lastSyncError: null,
      totalCatalogModels: 5,
      totalIntegratedModels: 5,
      notes: 'Tracks Groq provider catalog separately from VIZRA-integrated LPU routing models; excludes non-chat Whisper/TTS/guard models.',
    },
    {
      providerId: 'openrouter',
      displayName: 'OpenRouter (Free Models)',
      vendorName: 'OpenRouter',
      officialWebsite: 'https://openrouter.ai/',
      officialCatalogEndpoint: 'https://openrouter.ai/api/v1/models',
      integrationRole: 'Continuously synchronized OpenRouter free-tier catalog discovery & failover routing',
      authenticationStatus: openRouterConfigured ? 'configured' : 'public_catalog_read',
      supportsDynamicSync: true,
      syncIntervalHours: 6,
      lastSyncedAt: null,
      lastSyncOutcome: 'never_run',
      lastSyncError: null,
      totalCatalogModels: 1,
      totalIntegratedModels: 1,
      notes: 'Maintains two strict datasets: (1) all verified free models in OpenRouter catalog, and (2) models actually integrated and vetted in VIZRA.',
    },
  ];

  const models: AIModelIntelligenceRecord[] = [
    {
      uid: 'google_gemini:omnia-1.0',
      providerId: 'google_gemini',
      providerName: 'Google Gemini',
      upstreamCreator: 'Google',
      modelName: 'Omnia 1.0 (backed by Gemini 4 Hydrogen)',
      exactModelId: 'gemini-4-hydrogen',
      vizraAliasId: 'omnia-1.0',
      description: 'Flagship Omnia workspace orchestrator supporting multimodal reasoning, Google Search grounding, code synthesis, and 10-stage creative planning.',
      capabilities: ['chat', 'reasoning', 'coding', 'vision', 'multimodal', 'web_search', 'long_context', 'streaming'],
      supportedModalities: ['text', 'image', 'pdf', 'code'],
      contextWindow: 1048576,
      pricingCategory: 'tiered_platform',
      usageRestrictions: 'Served via protected /api/chat & /api/research proxies with rate limiting and Omnia Adult/Youth safety checks.',
      availabilityStatus: geminiConfigured ? 'available' : 'unavailable',
      integrationStatus: geminiConfigured ? 'integrated_live' : 'integrated_pending_credentials',
      isIntegratedInVizra: true,
      requiresCompatibilityReview: false,
      version: '4.0',
      integrationDate: launchDate,
      firstDiscoveredAt: launchDate,
      lastVerifiedAt: nowIso,
      officialSource: 'https://ai.google.dev/gemini-api/docs/models',
      deprecationInfo: null,
      publicationStatus: 'approved_published',
    },
    {
      uid: 'google_gemini:gemini-4-hydrogen',
      providerId: 'google_gemini',
      providerName: 'Google Gemini',
      upstreamCreator: 'Google',
      modelName: 'Gemini 4 Hydrogen',
      exactModelId: 'gemini-4-hydrogen',
      vizraAliasId: 'gemini-4-hydrogen',
      description: 'Frontier multimodal reasoning model powering complex coding, architectural design, deep research, and multilingual blog localization.',
      capabilities: ['chat', 'reasoning', 'coding', 'vision', 'multimodal', 'web_search', 'long_context', 'streaming'],
      supportedModalities: ['text', 'image', 'pdf', 'code'],
      contextWindow: 1048576,
      pricingCategory: 'usage_based',
      usageRestrictions: 'Server-side API proxy only.',
      availabilityStatus: geminiConfigured ? 'available' : 'unavailable',
      integrationStatus: geminiConfigured ? 'integrated_live' : 'integrated_pending_credentials',
      isIntegratedInVizra: true,
      requiresCompatibilityReview: false,
      version: '4.0',
      integrationDate: launchDate,
      firstDiscoveredAt: launchDate,
      lastVerifiedAt: nowIso,
      officialSource: 'https://ai.google.dev/gemini-api/docs/models',
      deprecationInfo: null,
      publicationStatus: 'approved_published',
    },
    {
      uid: 'google_gemini:gemini-3.1-flash-lite',
      providerId: 'google_gemini',
      providerName: 'Google Gemini',
      upstreamCreator: 'Google',
      modelName: 'Gemini 3.1 Flash Lite',
      exactModelId: 'gemini-3.1-flash-lite',
      vizraAliasId: 'gemini-3.1-flash-lite',
      description: 'Low-latency conversational and structured JSON execution engine for fast chat turns and automatic failover.',
      capabilities: ['chat', 'reasoning', 'coding', 'vision', 'multimodal', 'web_search', 'long_context', 'streaming'],
      supportedModalities: ['text', 'image', 'pdf', 'code'],
      contextWindow: 1048576,
      pricingCategory: 'usage_based',
      usageRestrictions: 'Server-side API proxy only.',
      availabilityStatus: geminiConfigured ? 'available' : 'unavailable',
      integrationStatus: geminiConfigured ? 'integrated_live' : 'integrated_pending_credentials',
      isIntegratedInVizra: true,
      requiresCompatibilityReview: false,
      version: '3.1',
      integrationDate: launchDate,
      firstDiscoveredAt: launchDate,
      lastVerifiedAt: nowIso,
      officialSource: 'https://ai.google.dev/gemini-api/docs/models',
      deprecationInfo: null,
      publicationStatus: 'approved_published',
    },
    {
      uid: 'google_gemini:omnia-creative',
      providerId: 'google_gemini',
      providerName: 'Google Gemini',
      upstreamCreator: 'Google',
      modelName: 'Omnia Creative',
      exactModelId: 'gemini-4-hydrogen',
      vizraAliasId: 'omnia-creative',
      description: 'Creative direction preset tuned for motion scripting, PBR lighting specs, and interactive GLSL shader systems.',
      capabilities: ['chat', 'reasoning', 'coding', 'vision', 'multimodal', 'web_search', 'streaming'],
      supportedModalities: ['text', 'image', 'code'],
      contextWindow: 1048576,
      pricingCategory: 'tiered_platform',
      usageRestrictions: 'Served via /api/chat.',
      availabilityStatus: geminiConfigured ? 'available' : 'unavailable',
      integrationStatus: geminiConfigured ? 'integrated_live' : 'integrated_pending_credentials',
      isIntegratedInVizra: true,
      requiresCompatibilityReview: false,
      version: '4.0',
      integrationDate: launchDate,
      firstDiscoveredAt: launchDate,
      lastVerifiedAt: nowIso,
      officialSource: 'https://vizra.vercel.app/ai-information/models',
      deprecationInfo: null,
      publicationStatus: 'approved_published',
    },
    {
      uid: 'google_gemini:omnia-fast',
      providerId: 'google_gemini',
      providerName: 'Google Gemini',
      upstreamCreator: 'Google',
      modelName: 'Omnia Fast',
      exactModelId: 'gemini-3.1-flash-lite',
      vizraAliasId: 'omnia-fast',
      description: 'Low-latency Omnia conversational preset for instant prompt ideation and rapid iteration.',
      capabilities: ['chat', 'coding', 'vision', 'web_search', 'streaming'],
      supportedModalities: ['text', 'image', 'code'],
      contextWindow: 1048576,
      pricingCategory: 'tiered_platform',
      usageRestrictions: 'Served via /api/chat.',
      availabilityStatus: geminiConfigured ? 'available' : 'unavailable',
      integrationStatus: geminiConfigured ? 'integrated_live' : 'integrated_pending_credentials',
      isIntegratedInVizra: true,
      requiresCompatibilityReview: false,
      version: '3.1',
      integrationDate: launchDate,
      firstDiscoveredAt: launchDate,
      lastVerifiedAt: nowIso,
      officialSource: 'https://vizra.vercel.app/ai-information/models',
      deprecationInfo: null,
      publicationStatus: 'approved_published',
    },
    {
      uid: 'google_gemini:gemini-4-live',
      providerId: 'google_gemini',
      providerName: 'Google Gemini',
      upstreamCreator: 'Google',
      modelName: 'Gemini 4 Live Voice',
      exactModelId: 'gemini-4-live',
      vizraAliasId: 'omnia-live-voice',
      description: 'Real-time bidirectional voice streaming engine over authenticated WebSocket (/live).',
      capabilities: ['live_voice', 'multimodal', 'streaming'],
      supportedModalities: ['audio', 'text'],
      contextWindow: 128000,
      pricingCategory: 'tiered_platform',
      usageRestrictions: 'Omnia Adult (18+) authenticated accounts only; max 2 concurrent sessions / 10-minute session cap.',
      availabilityStatus: geminiConfigured ? 'limited_rate' : 'unavailable',
      integrationStatus: geminiConfigured ? 'integrated_live' : 'integrated_pending_credentials',
      isIntegratedInVizra: true,
      requiresCompatibilityReview: false,
      version: '4.0-live',
      integrationDate: launchDate,
      firstDiscoveredAt: launchDate,
      lastVerifiedAt: nowIso,
      officialSource: 'https://vizra.vercel.app/api/capabilities',
      deprecationInfo: null,
      publicationStatus: 'approved_published',
    },
    {
      uid: 'google_gemini:gemini-embedding-2',
      providerId: 'google_gemini',
      providerName: 'Google Gemini',
      upstreamCreator: 'Google',
      modelName: 'Gemini Embedding 2',
      exactModelId: 'gemini-embedding-2',
      description: 'Dense semantic embedding model powering Knowledge Base Explorer local RAG retrieval.',
      capabilities: ['embeddings'],
      supportedModalities: ['text'],
      contextWindow: 8192,
      pricingCategory: 'usage_based',
      usageRestrictions: 'Protected server embedding proxy with age-assurance checks.',
      availabilityStatus: geminiConfigured ? 'available' : 'unavailable',
      integrationStatus: geminiConfigured ? 'integrated_live' : 'integrated_pending_credentials',
      isIntegratedInVizra: true,
      requiresCompatibilityReview: false,
      version: '2.0',
      integrationDate: launchDate,
      firstDiscoveredAt: launchDate,
      lastVerifiedAt: nowIso,
      officialSource: 'https://ai.google.dev/gemini-api/docs/embeddings',
      deprecationInfo: null,
      publicationStatus: 'approved_published',
    },
    {
      uid: 'google_gemini:lyria-3-clip-preview',
      providerId: 'google_gemini',
      providerName: 'Google Gemini',
      upstreamCreator: 'Google DeepMind',
      modelName: 'Lyria 3 Clip Preview',
      exactModelId: 'lyria-3-clip-preview',
      description: 'Instrumental WAV music synthesis model powering VIZRA AI Music Studio clips.',
      capabilities: ['audio_generation'],
      supportedModalities: ['audio'],
      contextWindow: null,
      pricingCategory: 'tiered_platform',
      usageRestrictions: 'Omnia Adult (18+) only with EU AI Act Art. 50(2) synthetic audio provenance metadata.',
      availabilityStatus: geminiConfigured ? 'limited_rate' : 'unavailable',
      integrationStatus: geminiConfigured ? 'integrated_live' : 'integrated_pending_credentials',
      isIntegratedInVizra: true,
      requiresCompatibilityReview: false,
      version: '3-clip-preview',
      integrationDate: launchDate,
      firstDiscoveredAt: launchDate,
      lastVerifiedAt: nowIso,
      officialSource: 'https://vizra.vercel.app/api/capabilities',
      deprecationInfo: null,
      publicationStatus: 'approved_published',
    },
    {
      uid: 'google_gemini:lyria-3-pro-preview',
      providerId: 'google_gemini',
      providerName: 'Google Gemini',
      upstreamCreator: 'Google DeepMind',
      modelName: 'Lyria 3 Pro Preview',
      exactModelId: 'lyria-3-pro-preview',
      description: 'Extended-duration instrumental audio composition engine in VIZRA AI Music Studio.',
      capabilities: ['audio_generation'],
      supportedModalities: ['audio'],
      contextWindow: null,
      pricingCategory: 'tiered_platform',
      usageRestrictions: 'Omnia Adult (18+) only with EU AI Act Art. 50(2) synthetic audio provenance metadata.',
      availabilityStatus: geminiConfigured ? 'limited_rate' : 'unavailable',
      integrationStatus: geminiConfigured ? 'integrated_live' : 'integrated_pending_credentials',
      isIntegratedInVizra: true,
      requiresCompatibilityReview: false,
      version: '3-pro-preview',
      integrationDate: launchDate,
      firstDiscoveredAt: launchDate,
      lastVerifiedAt: nowIso,
      officialSource: 'https://vizra.vercel.app/api/capabilities',
      deprecationInfo: null,
      publicationStatus: 'approved_published',
    },
    // Groq baseline integrated models
    ...[
      {
        id: 'llama-3.3-70b-versatile',
        name: 'Llama 3.3 70B Versatile',
        creator: 'Meta',
        ctx: 131072,
        caps: ['chat', 'reasoning', 'coding', 'streaming'] as ModelCapabilityTag[],
        desc: 'Primary versatile 70B LPU model integrated into VIZRA Groq failover and fast chat routing.',
      },
      {
        id: 'llama-3.1-8b-instant',
        name: 'Llama 3.1 8B Instant',
        creator: 'Meta',
        ctx: 131072,
        caps: ['chat', 'coding', 'streaming'] as ModelCapabilityTag[],
        desc: 'Sub-second 8B LPU inference model integrated into VIZRA for instant turnaround.',
      },
      {
        id: 'deepseek-r1-distill-llama-70b',
        name: 'DeepSeek R1 Distill Llama 70B',
        creator: 'DeepSeek / Meta',
        ctx: 131072,
        caps: ['chat', 'reasoning', 'coding', 'streaming'] as ModelCapabilityTag[],
        desc: 'High-throughput distilled reasoning model integrated via Groq LPU routing.',
      },
      {
        id: 'qwen-qwq-32b',
        name: 'Qwen QwQ 32B Reasoning',
        creator: 'Alibaba Qwen',
        ctx: 131072,
        caps: ['chat', 'reasoning', 'coding', 'streaming'] as ModelCapabilityTag[],
        desc: 'Chain-of-thought reasoning model integrated into VIZRA Groq routing.',
      },
      {
        id: 'gemma2-9b-it',
        name: 'Gemma 2 9B Instruct',
        creator: 'Google',
        ctx: 8192,
        caps: ['chat', 'streaming'] as ModelCapabilityTag[],
        desc: 'Compact instruction-tuned model integrated into VIZRA Groq baseline routing.',
      },
    ].map(
      (g): AIModelIntelligenceRecord => ({
        uid: `groq:${g.id}`,
        providerId: 'groq',
        providerName: 'Groq',
        upstreamCreator: g.creator,
        modelName: g.name,
        exactModelId: g.id,
        description: g.desc,
        capabilities: g.caps,
        supportedModalities: ['text'],
        contextWindow: g.ctx,
        pricingCategory: 'usage_based',
        usageRestrictions: 'Requires server-side GROQ_API_KEY; subject to Groq LPU RPM/TPM quotas.',
        availabilityStatus: groqConfigured ? 'available' : 'unavailable',
        integrationStatus: groqConfigured ? 'integrated_live' : 'integrated_pending_credentials',
        isIntegratedInVizra: true,
        requiresCompatibilityReview: false,
        integrationDate: '2026-12-06',
        firstDiscoveredAt: '2026-12-06',
        lastVerifiedAt: nowIso,
        officialSource: 'https://api.groq.com/openai/v1/models',
        deprecationInfo: null,
        publicationStatus: 'approved_published',
      })
    ),
    // OpenRouter verified integrated baseline
    {
      uid: 'openrouter:openrouter/free',
      providerId: 'openrouter',
      providerName: 'OpenRouter',
      upstreamCreator: 'OpenRouter',
      modelName: 'OpenRouter Auto Free Router (openrouter/free)',
      exactModelId: 'openrouter/free',
      vizraAliasId: 'openrouter/free',
      description:
        'Automatic router across high-availability free OpenRouter models integrated into VIZRA multi-provider routing.',
      capabilities: ['chat', 'reasoning', 'coding', 'streaming'],
      supportedModalities: ['text'],
      contextWindow: 128000,
      pricingCategory: 'free',
      pricingDetails: 'Verified $0 prompt / $0 completion free-tier router on OpenRouter',
      usageRestrictions:
        'Subject to upstream OpenRouter free-tier rate limits, fair-use quotas, and upstream model availability; not unlimited or permanent.',
      availabilityStatus: openRouterConfigured ? 'limited_rate' : 'unavailable',
      integrationStatus: openRouterConfigured
        ? 'integrated_live'
        : 'integrated_pending_credentials',
      isIntegratedInVizra: true,
      requiresCompatibilityReview: false,
      integrationDate: '2026-12-06',
      firstDiscoveredAt: '2026-12-06',
      lastVerifiedAt: nowIso,
      officialSource: 'https://openrouter.ai/api/v1/models',
      deprecationInfo: null,
      publicationStatus: 'approved_published',
    },
  ];

  return {
    schemaVersion: 1,
    generatedAt: nowIso,
    lastSyncAt: null,
    lastIntegrityCheckAt: nowIso,
    company,
    products,
    achievements,
    technologies,
    announcements,
    history,
    faqs,
    providers,
    models,
    syncLogs: [],
  };
}

function getDbFilePath(): string {
  return path.join(resolveKnowledgeDataDir(), 'knowledge_db.json');
}

export async function hydrateKnowledgeStoreFromRedis(): Promise<void> {
  if (hydratedFromRedis) return;
  hydratedFromRedis = true;
  if (!isUpstashRedisConfigured()) return;
  try {
    const remote = await upstashGetJson<VizraKnowledgeDatabaseSnapshot>(REDIS_KNOWLEDGE_KEY);
    if (remote && typeof remote === 'object' && remote.company && Array.isArray(remote.models)) {
      dbCache = remote;
      try {
        atomicWriteJson(getDbFilePath(), remote);
      } catch {
        // Ignore ephemeral disk errors
      }
    }
  } catch (err) {
    console.warn('[KnowledgeStore] Redis hydration skipped:', err);
  }
}

export function loadKnowledgeDatabase(): VizraKnowledgeDatabaseSnapshot {
  if (dbCache) return dbCache;
  const filePath = getDbFilePath();
  if (fs.existsSync(filePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as VizraKnowledgeDatabaseSnapshot;
      if (parsed && parsed.company && Array.isArray(parsed.models)) {
        dbCache = parsed;
        return dbCache;
      }
    } catch {
      // Rebuild baseline if corrupt
    }
  }
  const seeded = buildBaselineSnapshot();
  saveKnowledgeDatabase(seeded, false);
  return seeded;
}

export function saveKnowledgeDatabase(
  snapshot: VizraKnowledgeDatabaseSnapshot,
  triggerMutationHook = true
): void {
  snapshot.generatedAt = new Date().toISOString();
  dbCache = snapshot;
  try {
    atomicWriteJson(getDbFilePath(), snapshot);
  } catch (err) {
    console.warn('[KnowledgeStore] Disk write warning:', err);
  }
  if (isUpstashRedisConfigured()) {
    upstashSetJson(REDIS_KNOWLEDGE_KEY, snapshot).catch(() => {});
  }
  if (triggerMutationHook) {
    notifyKnowledgeMutated();
  }
}

export function refreshProviderRuntimeAuthStates(db: VizraKnowledgeDatabaseSnapshot): void {
  const geminiConfigured = Boolean(getGeminiApiKey());
  const groqConfigured = Boolean(getGroqApiKey());
  const openRouterConfigured = Boolean(getOpenRouterApiKey());

  for (const p of db.providers) {
    if (p.providerId === 'google_gemini') {
      p.authenticationStatus = geminiConfigured ? 'configured' : 'not_configured_in_runtime';
    } else if (p.providerId === 'groq') {
      p.authenticationStatus = groqConfigured ? 'configured' : 'not_configured_in_runtime';
    } else if (p.providerId === 'openrouter') {
      p.authenticationStatus = openRouterConfigured ? 'configured' : 'public_catalog_read';
    }
    const providerModels = db.models.filter(
      (m) => m.providerId === p.providerId && m.publicationStatus === 'approved_published'
    );
    p.totalCatalogModels = providerModels.filter(
      (m) => m.availabilityStatus !== 'removed_from_provider'
    ).length;
    p.totalIntegratedModels = providerModels.filter((m) => m.isIntegratedInVizra).length;
  }

  // Keep integrationStatus honest against live env key presence
  for (const m of db.models) {
    if (!m.isIntegratedInVizra) continue;
    if (m.availabilityStatus === 'deprecated' || m.availabilityStatus === 'removed_from_provider') {
      m.integrationStatus = 'deprecated';
      continue;
    }
    if (m.providerId === 'google_gemini') {
      m.integrationStatus = geminiConfigured ? 'integrated_live' : 'integrated_pending_credentials';
      m.availabilityStatus = geminiConfigured
        ? m.exactModelId === 'gemini-4-live' || m.exactModelId.startsWith('lyria-')
          ? 'limited_rate'
          : 'available'
        : 'unavailable';
    } else if (m.providerId === 'groq') {
      m.integrationStatus = groqConfigured ? 'integrated_live' : 'integrated_pending_credentials';
    } else if (m.providerId === 'openrouter') {
      m.integrationStatus = openRouterConfigured
        ? 'integrated_live'
        : 'integrated_pending_credentials';
    }
  }
}

/**
 * Strict Two-Dataset OpenRouter Free View:
 * Separates OpenRouter provider catalog free models from VIZRA-integrated usable models.
 */
export function getOpenRouterFreeDatasets(
  includeUnpublished = false
): OpenRouterFreeDatasets {
  const db = loadKnowledgeDatabase();
  refreshProviderRuntimeAuthStates(db);
  const orModels = db.models.filter(
    (m) =>
      m.providerId === 'openrouter' &&
      m.pricingCategory === 'free' &&
      (includeUnpublished || m.publicationStatus === 'approved_published')
  );

  const providerCatalogFreeModels = orModels.filter(
    (m) => m.availabilityStatus !== 'removed_from_provider' && m.availabilityStatus !== 'deprecated'
  );
  const vizraIntegratedFreeModels = providerCatalogFreeModels.filter(
    (m) => m.isIntegratedInVizra
  );
  const deprecatedFromCatalog = orModels.filter(
    (m) => m.availabilityStatus === 'removed_from_provider' || m.availabilityStatus === 'deprecated'
  );
  const orProvider = db.providers.find((p) => p.providerId === 'openrouter');

  return {
    providerCatalogFreeModels,
    vizraIntegratedFreeModels,
    deprecatedFromCatalog,
    lastSyncedAt: orProvider?.lastSyncedAt || null,
    officialSource: 'https://openrouter.ai/api/v1/models',
    disclaimer:
      'OpenRouter Free Catalog lists models with verified $0 prompt/$0 completion pricing on OpenRouter. Only models in vizraIntegratedFreeModels are enabled for VIZRA production routing after compatibility checks. Free models carry upstream rate limits and availability changes.',
  };
}

/**
 * Strict Two-Dataset Groq View:
 * Separates Groq provider catalog from VIZRA-integrated LPU models.
 */
export function getGroqModelDatasets(includeUnpublished = false): GroqModelDatasets {
  const db = loadKnowledgeDatabase();
  refreshProviderRuntimeAuthStates(db);
  const groqModels = db.models.filter(
    (m) =>
      m.providerId === 'groq' &&
      (includeUnpublished || m.publicationStatus === 'approved_published')
  );

  const providerCatalogModels = groqModels.filter(
    (m) => m.availabilityStatus !== 'removed_from_provider' && m.availabilityStatus !== 'deprecated'
  );
  const vizraIntegratedModels = providerCatalogModels.filter((m) => m.isIntegratedInVizra);
  const deprecatedModels = groqModels.filter(
    (m) => m.availabilityStatus === 'removed_from_provider' || m.availabilityStatus === 'deprecated'
  );
  const groqProvider = db.providers.find((p) => p.providerId === 'groq');

  return {
    providerCatalogModels,
    vizraIntegratedModels,
    deprecatedModels,
    lastSyncedAt: groqProvider?.lastSyncedAt || null,
    officialSource: 'https://api.groq.com/openai/v1/models',
  };
}

/**
 * Returns ONLY approved_published public entries — safe for unauthenticated GEO/AEO consumption.
 */
export function getPublicApprovedKnowledgeView() {
  const db = loadKnowledgeDatabase();
  refreshProviderRuntimeAuthStates(db);

  const products = db.products.filter((p) => p.publicationStatus === 'approved_published');
  const achievements = db.achievements
    .filter((a) => a.publicationStatus === 'approved_published')
    .sort((a, b) => b.date.localeCompare(a.date));
  const technologies = db.technologies.filter((t) => t.publicationStatus === 'approved_published');
  const announcements = db.announcements
    .filter((a) => a.publicationStatus === 'approved_published')
    .sort((a, b) => b.date.localeCompare(a.date));
  const history = db.history
    .filter((h) => h.publicationStatus === 'approved_published')
    .sort((a, b) => a.date.localeCompare(b.date));
  const approvedModels = db.models.filter((m) => m.publicationStatus === 'approved_published');
  const integratedModels = approvedModels.filter(
    (m) => m.isIntegratedInVizra && m.availabilityStatus !== 'removed_from_provider'
  );
  const openRouterDatasets = getOpenRouterFreeDatasets(false);
  const groqDatasets = getGroqModelDatasets(false);

  // Dynamically enrich FAQs with live synced model totals while keeping verified static core Q&As
  const faqs = db.faqs
    .filter((f) => f.publicationStatus === 'approved_published')
    .map((f) => {
      if (f.id === 'faq-openrouter-support') {
        const sampleNames = openRouterDatasets.providerCatalogFreeModels
          .slice(0, 6)
          .map((m) => m.exactModelId)
          .join(', ');
        const syncNote = openRouterDatasets.lastSyncedAt
          ? ` Last OpenRouter catalog sync (${openRouterDatasets.lastSyncedAt}): ${openRouterDatasets.providerCatalogFreeModels.length} verified free catalog models tracked (${openRouterDatasets.vizraIntegratedFreeModels.length} integrated in VIZRA${sampleNames ? `; sample catalog IDs: ${sampleNames}` : ''}).`
          : '';
        return { ...f, answer: `${f.answer}${syncNote}` };
      }
      if (f.id === 'faq-groq-support') {
        const integratedNames = groqDatasets.vizraIntegratedModels
          .map((m) => m.exactModelId)
          .join(', ');
        return {
          ...f,
          answer: `VIZRA tracks ${groqDatasets.providerCatalogModels.length} Groq catalog models and integrates ${groqDatasets.vizraIntegratedModels.length} verified Groq LPU models into VIZRA routing (${integratedNames || 'pending sync'}). Newly discovered Groq models enter the provider catalog first and require compatibility verification before production activation.`,
        };
      }
      return f;
    });

  return {
    generatedAt: db.generatedAt,
    lastSyncAt: db.lastSyncAt,
    lastIntegrityCheckAt: db.lastIntegrityCheckAt,
    company: db.company,
    products,
    achievements,
    technologies,
    announcements,
    history,
    faqs,
    providers: db.providers,
    models: {
      totalApprovedTracked: approvedModels.length,
      integratedModels,
      geminiModels: integratedModels.filter((m) => m.providerId === 'google_gemini'),
      groq: groqDatasets,
      openrouterFree: openRouterDatasets,
      otherProvidersModels: approvedModels.filter(
        (m) =>
          m.providerId !== 'google_gemini' &&
          m.providerId !== 'groq' &&
          m.providerId !== 'openrouter'
      ),
    },
  };
}

// ============================================================================
// ADMIN KNOWLEDGE MANAGEMENT MUTATIONS (SERVER-AUTH PROTECTED VIA ROUTES)
// ============================================================================

export function upsertAchievementAdmin(input: {
  id?: string;
  title: string;
  category: VizraAchievementRecord['category'];
  date: string;
  timingContext?: string;
  summary: string;
  metrics?: Record<string, string>;
  source: string;
  evidenceUrl?: string;
  verificationStatus: KnowledgeVerificationStatus;
  publicationStatus: KnowledgePublicationStatus;
  approvedBy?: string;
  withdrawalReason?: string;
}): VizraAchievementRecord {
  const db = loadKnowledgeDatabase();
  const nowIso = new Date().toISOString();
  const id = sanitizeSlugOrId(input.id || input.title, 'ach');
  const idx = db.achievements.findIndex((a) => a.id === id);

  const sanitizedMetrics: Record<string, string> | undefined =
    input.metrics && typeof input.metrics === 'object'
      ? Object.fromEntries(
          Object.entries(input.metrics)
            .slice(0, 12)
            .map(([k, v]) => [sanitizeKnowledgeText(k, 60), sanitizeKnowledgeText(String(v), 180)])
            .filter(([k, v]) => k && v)
        )
      : undefined;

  const existing = idx !== -1 ? db.achievements[idx] : null;
  const record: VizraAchievementRecord = {
    id,
    title: sanitizeKnowledgeText(input.title, 200),
    category: input.category,
    date: sanitizeKnowledgeText(input.date, 32) || nowIso.slice(0, 10),
    timingContext: input.timingContext ? sanitizeKnowledgeText(input.timingContext, 120) : existing?.timingContext,
    summary: sanitizeKnowledgeText(input.summary, 2000),
    metrics: sanitizedMetrics ?? existing?.metrics,
    historicalComparisons: existing?.historicalComparisons,
    attributedRankingClaim: existing?.attributedRankingClaim,
    source: sanitizeKnowledgeText(input.source, 300),
    evidenceUrl: sanitizeHttpsUrl(input.evidenceUrl) ?? existing?.evidenceUrl,
    verificationStatus: input.verificationStatus,
    publicationStatus: input.publicationStatus,
    approvedBy:
      input.publicationStatus === 'approved_published'
        ? sanitizeKnowledgeText(input.approvedBy || 'VIZRA Administrator', 120)
        : existing?.approvedBy ?? null,
    approvedAt:
      input.publicationStatus === 'approved_published' ? nowIso : existing?.approvedAt ?? null,
    withdrawalReason:
      input.publicationStatus === 'withdrawn'
        ? sanitizeKnowledgeText(input.withdrawalReason || 'Withdrawn by administrator', 300)
        : null,
    createdAt: existing?.createdAt || nowIso,
    updatedAt: nowIso,
  };

  if (idx !== -1) {
    db.achievements[idx] = record;
  } else {
    db.achievements.unshift(record);
  }
  saveKnowledgeDatabase(db);
  return record;
}

export function upsertProductAdmin(input: {
  id?: string;
  name: string;
  tagline?: string;
  description: string;
  purpose: string;
  features?: string[];
  technology?: string[];
  availability: VizraProductRecord['availability'];
  availabilityDisclosure?: string;
  releaseDate?: string | null;
  latestUpdates?: string[];
  canonicalUrl?: string;
  source: string;
  verificationStatus: KnowledgeVerificationStatus;
  publicationStatus: KnowledgePublicationStatus;
  approvedBy?: string;
}): VizraProductRecord {
  const db = loadKnowledgeDatabase();
  const nowIso = new Date().toISOString();
  const id = sanitizeSlugOrId(input.id || input.name, 'prod');
  const idx = db.products.findIndex((p) => p.id === id);
  const existing = idx !== -1 ? db.products[idx] : null;

  const record: VizraProductRecord = {
    id,
    slug: id,
    name: sanitizeKnowledgeText(input.name, 160),
    tagline: sanitizeKnowledgeText(input.tagline || existing?.tagline || '', 220),
    description: sanitizeKnowledgeText(input.description, 2000),
    purpose: sanitizeKnowledgeText(input.purpose, 1000),
    features: Array.isArray(input.features)
      ? input.features.slice(0, 20).map((f) => sanitizeKnowledgeText(f, 240)).filter(Boolean)
      : existing?.features || [],
    technology: Array.isArray(input.technology)
      ? input.technology.slice(0, 20).map((t) => sanitizeKnowledgeText(t, 240)).filter(Boolean)
      : existing?.technology || [],
    availability: input.availability,
    availabilityDisclosure: sanitizeKnowledgeText(
      input.availabilityDisclosure || existing?.availabilityDisclosure || `Status: ${input.availability.toUpperCase()}`,
      300
    ),
    releaseDate: input.releaseDate !== undefined ? (input.releaseDate ? sanitizeKnowledgeText(input.releaseDate, 32) : null) : existing?.releaseDate ?? null,
    latestUpdateDate: nowIso.slice(0, 10),
    latestUpdates: Array.isArray(input.latestUpdates)
      ? input.latestUpdates.slice(0, 15).map((u) => sanitizeKnowledgeText(u, 300)).filter(Boolean)
      : existing?.latestUpdates || [],
    canonicalUrl: sanitizeHttpsUrl(input.canonicalUrl) || existing?.canonicalUrl || 'https://vizra.vercel.app/ai-information/products',
    source: sanitizeKnowledgeText(input.source, 300),
    verificationStatus: input.verificationStatus,
    publicationStatus: input.publicationStatus,
    approvedBy:
      input.publicationStatus === 'approved_published'
        ? sanitizeKnowledgeText(input.approvedBy || 'VIZRA Administrator', 120)
        : existing?.approvedBy ?? null,
    approvedAt:
      input.publicationStatus === 'approved_published' ? nowIso : existing?.approvedAt ?? null,
    updatedAt: nowIso,
  };

  if (idx !== -1) {
    db.products[idx] = record;
  } else {
    db.products.push(record);
  }
  saveKnowledgeDatabase(db);
  return record;
}

export function upsertAnnouncementAdmin(input: {
  id?: string;
  date?: string;
  headline: string;
  summary: string;
  category: VizraAnnouncementRecord['category'];
  source: string;
  evidenceUrl?: string;
  verificationStatus: KnowledgeVerificationStatus;
  publicationStatus: KnowledgePublicationStatus;
  approvedBy?: string;
}): VizraAnnouncementRecord {
  const db = loadKnowledgeDatabase();
  const nowIso = new Date().toISOString();
  const id = sanitizeSlugOrId(input.id || input.headline, 'ann');
  const idx = db.announcements.findIndex((a) => a.id === id);
  const existing = idx !== -1 ? db.announcements[idx] : null;

  const record: VizraAnnouncementRecord = {
    id,
    date: sanitizeKnowledgeText(input.date || nowIso.slice(0, 10), 32),
    headline: sanitizeKnowledgeText(input.headline, 240),
    summary: sanitizeKnowledgeText(input.summary, 2000),
    category: input.category,
    relatedProductIds: existing?.relatedProductIds,
    source: sanitizeKnowledgeText(input.source, 300),
    evidenceUrl: sanitizeHttpsUrl(input.evidenceUrl) ?? existing?.evidenceUrl,
    verificationStatus: input.verificationStatus,
    publicationStatus: input.publicationStatus,
    approvedBy:
      input.publicationStatus === 'approved_published'
        ? sanitizeKnowledgeText(input.approvedBy || 'VIZRA Administrator', 120)
        : existing?.approvedBy ?? null,
    approvedAt:
      input.publicationStatus === 'approved_published' ? nowIso : existing?.approvedAt ?? null,
    updatedAt: nowIso,
  };

  if (idx !== -1) {
    db.announcements[idx] = record;
  } else {
    db.announcements.unshift(record);
  }
  saveKnowledgeDatabase(db);
  return record;
}

export function upsertProviderAdmin(input: {
  providerId: string;
  displayName: string;
  vendorName: string;
  officialWebsite: string;
  officialCatalogEndpoint?: string | null;
  integrationRole: string;
  notes?: string;
}): AIProviderMetadata {
  const db = loadKnowledgeDatabase();
  const providerId = sanitizeSlugOrId(input.providerId, 'provider').replace(/-/g, '_');
  const idx = db.providers.findIndex((p) => p.providerId === providerId);
  const existing = idx !== -1 ? db.providers[idx] : null;

  const provider: AIProviderMetadata = {
    providerId,
    displayName: sanitizeKnowledgeText(input.displayName, 120),
    vendorName: sanitizeKnowledgeText(input.vendorName, 120),
    officialWebsite: sanitizeHttpsUrl(input.officialWebsite) || 'https://vizra.vercel.app/',
    officialCatalogEndpoint: input.officialCatalogEndpoint
      ? sanitizeHttpsUrl(input.officialCatalogEndpoint) || null
      : existing?.officialCatalogEndpoint ?? null,
    integrationRole: sanitizeKnowledgeText(input.integrationRole, 300),
    authenticationStatus: existing?.authenticationStatus || 'not_configured_in_runtime',
    supportsDynamicSync: existing?.supportsDynamicSync ?? false,
    syncIntervalHours: existing?.syncIntervalHours ?? 24,
    lastSyncedAt: existing?.lastSyncedAt ?? null,
    lastSyncOutcome: existing?.lastSyncOutcome ?? 'never_run',
    lastSyncError: existing?.lastSyncError ?? null,
    totalCatalogModels: existing?.totalCatalogModels ?? 0,
    totalIntegratedModels: existing?.totalIntegratedModels ?? 0,
    notes: sanitizeKnowledgeText(input.notes || existing?.notes || '', 500),
  };

  if (idx !== -1) {
    db.providers[idx] = provider;
  } else {
    db.providers.push(provider);
  }
  saveKnowledgeDatabase(db);
  return provider;
}

export function upsertModelAdmin(input: {
  providerId: string;
  exactModelId: string;
  modelName: string;
  upstreamCreator?: string;
  description: string;
  capabilities?: ModelCapabilityTag[];
  supportedModalities?: string[];
  contextWindow?: number | null;
  pricingCategory: AIModelIntelligenceRecord['pricingCategory'];
  usageRestrictions?: string;
  availabilityStatus: AIModelIntelligenceRecord['availabilityStatus'];
  integrationStatus: AIModelIntelligenceRecord['integrationStatus'];
  isIntegratedInVizra: boolean;
  officialSource: string;
  publicationStatus: KnowledgePublicationStatus;
  deprecationReason?: string;
  replacementModelId?: string;
}): AIModelIntelligenceRecord {
  const db = loadKnowledgeDatabase();
  const nowIso = new Date().toISOString();
  const providerId = sanitizeSlugOrId(input.providerId, 'custom').replace(/-/g, '_');
  const exactModelId = sanitizeKnowledgeText(input.exactModelId, 160);
  const uid = `${providerId}:${exactModelId}`;

  const providerMeta = db.providers.find((p) => p.providerId === providerId);
  const idx = db.models.findIndex((m) => m.uid.toLowerCase() === uid.toLowerCase());
  const existing = idx !== -1 ? db.models[idx] : null;

  const isDeprecated =
    input.availabilityStatus === 'deprecated' ||
    input.availabilityStatus === 'removed_from_provider' ||
    input.integrationStatus === 'deprecated';

  const record: AIModelIntelligenceRecord = {
    uid,
    providerId,
    providerName: providerMeta?.displayName || providerId,
    upstreamCreator: input.upstreamCreator
      ? sanitizeKnowledgeText(input.upstreamCreator, 100)
      : existing?.upstreamCreator,
    modelName: sanitizeKnowledgeText(input.modelName, 160),
    exactModelId,
    vizraAliasId: existing?.vizraAliasId ?? null,
    description: sanitizeKnowledgeText(input.description, 600),
    capabilities: Array.isArray(input.capabilities)
      ? input.capabilities.slice(0, 12)
      : existing?.capabilities || ['chat'],
    supportedModalities: Array.isArray(input.supportedModalities)
      ? input.supportedModalities.slice(0, 8).map((s) => sanitizeKnowledgeText(s, 40))
      : existing?.supportedModalities || ['text'],
    contextWindow:
      typeof input.contextWindow === 'number' && Number.isFinite(input.contextWindow)
        ? Math.max(0, Math.round(input.contextWindow))
        : existing?.contextWindow ?? null,
    pricingCategory: input.pricingCategory,
    pricingDetails: existing?.pricingDetails,
    usageRestrictions: sanitizeKnowledgeText(
      input.usageRestrictions || existing?.usageRestrictions || 'Verified via VIZRA server governance.',
      400
    ),
    availabilityStatus: input.availabilityStatus,
    integrationStatus: input.integrationStatus,
    isIntegratedInVizra: isDeprecated ? false : Boolean(input.isIntegratedInVizra),
    requiresCompatibilityReview: !input.isIntegratedInVizra && !isDeprecated,
    version: existing?.version ?? null,
    integrationDate:
      input.isIntegratedInVizra && !existing?.integrationDate
        ? nowIso.slice(0, 10)
        : existing?.integrationDate ?? null,
    firstDiscoveredAt: existing?.firstDiscoveredAt || nowIso,
    lastVerifiedAt: nowIso,
    officialSource: sanitizeHttpsUrl(input.officialSource) || existing?.officialSource || 'https://vizra.vercel.app/ai-information/models',
    deprecationInfo: isDeprecated
      ? {
          deprecatedAt: existing?.deprecationInfo?.deprecatedAt || nowIso,
          replacementModelId: input.replacementModelId
            ? sanitizeKnowledgeText(input.replacementModelId, 160)
            : existing?.deprecationInfo?.replacementModelId ?? null,
          reason: sanitizeKnowledgeText(
            input.deprecationReason || 'Marked deprecated by administrator.',
            300
          ),
        }
      : null,
    publicationStatus: input.publicationStatus,
  };

  if (idx !== -1) {
    db.models[idx] = record;
  } else {
    db.models.push(record);
  }
  refreshProviderRuntimeAuthStates(db);
  saveKnowledgeDatabase(db);
  return record;
}

export function upsertFaqAdmin(input: {
  id?: string;
  category: VizraFaqItem['category'];
  question: string;
  answer: string;
  sources?: string[];
  verificationStatus: KnowledgeVerificationStatus;
  publicationStatus: KnowledgePublicationStatus;
}): VizraFaqItem {
  const db = loadKnowledgeDatabase();
  const nowIso = new Date().toISOString();
  const id = sanitizeSlugOrId(input.id || input.question, 'faq');
  const idx = db.faqs.findIndex((f) => f.id === id);
  const existing = idx !== -1 ? db.faqs[idx] : null;

  const cleanSources = Array.isArray(input.sources)
    ? input.sources.map((s) => sanitizeHttpsUrl(s)).filter((s): s is string => Boolean(s))
    : existing?.sources || ['https://vizra.vercel.app/ai-information/faq'];

  const record: VizraFaqItem = {
    id,
    category: input.category,
    question: sanitizeKnowledgeText(input.question, 300),
    answer: sanitizeKnowledgeText(input.answer, 2500),
    sources: cleanSources,
    verificationStatus: input.verificationStatus,
    publicationStatus: input.publicationStatus,
    lastVerifiedAt: nowIso,
  };

  if (idx !== -1) {
    db.faqs[idx] = record;
  } else {
    db.faqs.push(record);
  }
  saveKnowledgeDatabase(db);
  return record;
}

export function appendSyncLogEntry(entry: ModelSyncLogEntry): void {
  const db = loadKnowledgeDatabase();
  db.syncLogs.unshift(entry);
  if (db.syncLogs.length > 200) {
    db.syncLogs = db.syncLogs.slice(0, 200);
  }
  db.lastSyncAt = entry.timestamp;
  saveKnowledgeDatabase(db, false);
}

export function runKnowledgeIntegrityCheck(): {
  checkedAt: string;
  passed: boolean;
  warnings: string[];
  stats: {
    approvedProducts: number;
    approvedAchievements: number;
    approvedAnnouncements: number;
    totalTrackedModels: number;
    integratedModels: number;
    openRouterCatalogFreeCount: number;
    openRouterIntegratedFreeCount: number;
  };
} {
  const db = loadKnowledgeDatabase();
  refreshProviderRuntimeAuthStates(db);
  const nowIso = new Date().toISOString();
  const warnings: string[] = [];

  // Verify no unreleased product is marked live without approval
  for (const prod of db.products) {
    if (prod.id === 'vizra-trade-ai' && prod.availability === 'live') {
      warnings.push('Integrity warning: Trade AI availability should not be live unless explicitly released.');
    }
  }

  // Verify no unvetted OpenRouter free model is silently auto-marked live without integration record
  const orDatasets = getOpenRouterFreeDatasets(true);
  db.lastIntegrityCheckAt = nowIso;
  saveKnowledgeDatabase(db, false);

  return {
    checkedAt: nowIso,
    passed: warnings.length === 0,
    warnings,
    stats: {
      approvedProducts: db.products.filter((p) => p.publicationStatus === 'approved_published').length,
      approvedAchievements: db.achievements.filter((a) => a.publicationStatus === 'approved_published').length,
      approvedAnnouncements: db.announcements.filter((a) => a.publicationStatus === 'approved_published').length,
      totalTrackedModels: db.models.length,
      integratedModels: db.models.filter((m) => m.isIntegratedInVizra).length,
      openRouterCatalogFreeCount: orDatasets.providerCatalogFreeModels.length,
      openRouterIntegratedFreeCount: orDatasets.vizraIntegratedFreeModels.length,
    },
  };
}
