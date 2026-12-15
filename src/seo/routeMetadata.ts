import {
  BLOG_POST_SUMMARIES,
  getPublishedBlogSummary,
  getPublishedBlogSummaries,
} from '../data/blogSummaries';
import {
  BLOG_CATEGORIES,
  LEGACY_CATEGORY_REDIRECTS,
  getArticleEditorialCategory,
  getArticlesForCategory,
  getCategoryArticleCounts,
} from '../data/blogCategories';
import { VIZRA_HUMAN_EDITORS } from '../data/editorialGovernance';
import type { BlogBlock, BlogPost, BlogPostSummary } from '../data/blog/types';
import {
  DEFAULT_BLOG_LANGUAGE,
  getBlogLanguage,
  getLocalizedBlogPath,
  parseBlogRoutePath,
} from '../data/blogLanguages';
import {
  isAdEligibleRoute,
  isAdSenseVerificationMetaAllowed,
} from '../utils/adConsentController';
import {
  SITE_URL,
  SITE_ORIGIN,
  SITE_NAME,
  BRAND_LOGO_URL,
  DEFAULT_OG_IMAGE,
  OG_IMAGE_WIDTH,
  OG_IMAGE_HEIGHT,
  OG_IMAGE_ALT,
} from '../config/siteConfig';
import {
  resolveRouteOgImage,
  resolveBlogArticleOgImage,
} from './ogCatalog';
import {
  PRICING_COMPARISON_MATRIX,
  buildPricingOffersJsonLd,
} from '../data/pricingData';
import {
  CORE_GEO_FAQS,
  PRICING_FAQS,
  buildFaqPageSchema,
} from '../data/geoFaqs';
import { BASELINE_INTEGRATED_MODELS, KNOWLEDGE_PAGES } from '../data/knowledgePagesData';
import {
  PROMPT_OPTIMIZER_EXAMPLES,
  PROMPT_OPTIMIZER_FAQS,
  PROMPT_OPTIMIZER_PRESET_GUIDES,
  PROMPT_OPTIMIZER_RUBRIC_GUIDE,
} from '../data/promptOptimizerGuide';

export {
  SITE_URL,
  SITE_ORIGIN,
  SITE_NAME,
  BRAND_LOGO_URL,
  DEFAULT_OG_IMAGE,
  OG_IMAGE_WIDTH,
  OG_IMAGE_HEIGHT,
  OG_IMAGE_ALT,
};

/**
 * Permanent alias map (HTTP 301/308 redirects & canonical consolidation)
 */
export const REDIRECT_ALIASES: Record<string, string> = {
  '/terms': '/terms-and-conditions',
  '/privacy': '/privacy-policy',
  '/cookies': '/cookie-policy',
  '/dashboard': '/workspace',
  '/crawler-audit': '/seo-diagnostics',
  '/canva-alternative': '/vizra-vs-canva',
  '/runway-alternative': '/vizra-vs-runway',
  '/collabs': '/collaborations',
  '/blog/why-consumer-vpn-doesnt-make-you-anonymous-fingerprinting-dns-leaks':
    '/blog/why-vpn-doesnt-make-you-anonymous',
  '/blog/why-identical-usb-c-cables-differ-160x-speed-emarker-usb4-tunneling':
    '/blog/why-usb-c-cables-differ-in-speed',
  '/blog/how-large-language-models-work':
    '/blog/large-language-models-technology-behind-ai-chatbots',
  '/blog/categories': '/blog',
  ...LEGACY_CATEGORY_REDIRECTS,
};

const PUBLISHED_BLOG_CATEGORY_COUNTS = getCategoryArticleCounts(getPublishedBlogSummaries());

export const POPULATED_BLOG_CATEGORY_ROUTES: readonly string[] = BLOG_CATEGORIES.filter(
  (cat) => (PUBLISHED_BLOG_CATEGORY_COUNTS[cat.slug] || 0) > 0
).map((cat) => `/blog/category/${cat.slug}`);

export const UPCOMING_BLOG_CATEGORY_ROUTES: readonly string[] = BLOG_CATEGORIES.filter(
  (cat) => (PUBLISHED_BLOG_CATEGORY_COUNTS[cat.slug] || 0) === 0
).map((cat) => `/blog/category/${cat.slug}`);

/**
 * Authoritative core high-value, editorial category & E-E-A-T/trust pages included in /sitemaps/pages.xml
 */
export const SITEMAP_CORE_PAGE_ROUTES: readonly string[] = [
  '/',
  '/features',
  '/about',
  '/achievements',
  '/contact',
  '/docs',
  '/knowledge',
  ...KNOWLEDGE_PAGES.map((p) => p.path),
  '/blog',
  ...POPULATED_BLOG_CATEGORY_ROUTES,
  '/authors',
  '/editorial-policy',
  '/advertising-disclosure',
  '/privacy-policy',
  '/terms-and-conditions',
  '/cookie-policy',
];

/**
 * Additional live public indexable routes (author profiles & standalone utility pages)
 * prerendered statically at HTTP 200 without bloating /sitemaps/pages.xml.
 */
export const PUBLIC_EXTRA_PRERENDER_ROUTES: readonly string[] = [
  '/authors/aditya',
  '/authors/anish',
  '/free-ai-prompt-optimizer',
];

export const PUBLIC_INDEXABLE_ROUTES: readonly string[] = [
  ...SITEMAP_CORE_PAGE_ROUTES,
  ...PUBLIC_EXTRA_PRERENDER_ROUTES,
  ...getPublishedBlogSummaries().map((post) => `/blog/${post.slug}`),
];

/**
 * Live public HTTP 200 routes kept crawlable (not blocked in robots.txt)
 * and linked in navigation/footer, but explicitly marked `noindex, follow`
 * and excluded from XML sitemaps to prevent sitemap bloat and AdSense
 * thin/duplicate content flags.
 */
export const PUBLIC_NOINDEX_FOLLOW_ROUTES: readonly string[] = [
  // Upcoming blog categories with 0 published articles so far (automatically promoted when populated)
  ...UPCOMING_BLOG_CATEGORY_ROUTES,
  // Interactive app, utility, and commercial surfaces excluded from sitemap
  '/studio',
  '/tools',
  '/pricing',
  '/collaborations',
  // Dedicated upcoming R&D roadmap (transparently separated from live product pages)
  '/roadmap',
  // Supplementary legal policy routes (4)
  '/acceptable-use-policy',
  '/childrens-privacy',
  '/ai-disclaimer',
  '/data-deletion',
  // Thin comparison, doorway, and stub pages (11)
  '/vizra-vs-runway',
  '/vizra-vs-canva',
  '/vizra-vs-krea-ai',
  '/alternatives',
  '/compare',
  '/ai-creative-studio',
  '/ai-workspace-for-creators',
  '/ai-tools-for-motion-designers',
  '/ai-assistant-for-creative-work',
  '/explore',
];

export const PRIVATE_OR_UTILITY_ROUTES = [
  '/ai',
  '/history',
  '/settings',
  '/workspace',
  '/parental-consent',
  '/seo-diagnostics',
  '/admin/translations',
  '/admin/knowledge',
  '/auth/action',
] as const;

export interface RoutePrehydrationSection {
  heading: string;
  body: string;
  paragraphs?: string[];
  level?: 2 | 3;
  bullets?: string[];
  table?: {
    caption?: string;
    headers: string[];
    rows: string[][];
  };
  faqs?: { q: string; a: string }[];
  blocks?: BlogBlock[];
  sourceLinks?: { id: number; label: string; url: string }[];
  articleLinks?: {
    href: string;
    title: string;
    category?: string;
    date?: string;
    excerpt?: string;
  }[];
  categoryLinks?: {
    href: string;
    name: string;
    countLabel: string;
    description: string;
  }[];
}

export interface RoutePrehydrationContent {
  eyebrow: string;
  h1: string;
  lead: string;
  sections: RoutePrehydrationSection[];
}

export interface RouteSeoDefinition {
  canonicalPath: string;
  title: string;
  description: string;
  isIndexable: boolean;
  robots: 'index, follow' | 'noindex, follow' | 'noindex, nofollow';
  ogType: 'website' | 'article';
  breadcrumbLabel?: string;
  jsonLd: Record<string, unknown>[];
  prehydration: RoutePrehydrationContent;
}

export interface HreflangAlternateLink {
  hreflang: string;
  href: string;
}

export interface RouteSeoPayload {
  requestedPath: string;
  canonicalPath: string | null;
  canonicalUrl: string | null;
  httpStatus: 200 | 301 | 404;
  redirectTo?: string;
  isIndexable: boolean;
  includeSocialPreview: boolean;
  robots: 'index, follow' | 'noindex, follow' | 'noindex, nofollow';
  xRobotsTag: 'index, follow' | 'noindex, follow' | 'noindex, nofollow';
  htmlLang?: string;
  htmlDir?: 'ltr' | 'rtl';
  hreflangAlternates?: HreflangAlternateLink[];
  ogLocaleAlternates?: string[];
  title: string;
  description: string;
  ogTitle: string | null;
  ogDescription: string | null;
  ogType: 'website' | 'article' | null;
  ogUrl: string | null;
  ogImage: string | null;
  ogImageWidth: string | null;
  ogImageHeight: string | null;
  ogImageAlt: string | null;
  ogSiteName: string | null;
  ogLocale: string | null;
  articlePublishedTime?: string | null;
  articleModifiedTime?: string | null;
  articleAuthor?: string | null;
  articleSection?: string | null;
  twitterCard: 'summary_large_image' | null;
  twitterTitle: string | null;
  twitterDescription: string | null;
  twitterImage: string | null;
  twitterImageAlt: string | null;
  jsonLd: Record<string, unknown>[];
  prehydration: RoutePrehydrationContent;
}

function buildBreadcrumbSchema(
  name: string,
  path: string
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: `${SITE_ORIGIN}/`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name,
        item: `${SITE_ORIGIN}${path}`,
      },
    ],
  };
}

function buildWebPageSchema(
  name: string,
  description: string,
  path: string
): Record<string, unknown> {
  const fullUrl = `${SITE_ORIGIN}${path === '/' ? '/' : path}`;
  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    '@id': `${fullUrl}#webpage`,
    url: fullUrl,
    name,
    description,
    inLanguage: 'en-US',
    isPartOf: {
      '@id': `${SITE_ORIGIN}/#website`,
    },
    about: {
      '@id': `${SITE_ORIGIN}/#software`,
    },
  };
}

const LEGAL_ENTITY_NAME =
  (typeof import.meta !== 'undefined' &&
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env
      ?.VITE_LEGAL_ENTITY_NAME) ||
  (typeof process !== 'undefined' && process.env?.VITE_LEGAL_ENTITY_NAME) ||
  'VIZRA AI Creative Studio';

const ORGANIZATION_SCHEMA: Record<string, unknown> = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': `${SITE_ORIGIN}/#organization`,
  name: 'VIZRA',
  alternateName: 'VIZRA AI Creative Studio',
  legalName: LEGAL_ENTITY_NAME,
  url: `${SITE_ORIGIN}/`,
  logo: {
    '@type': 'ImageObject',
    '@id': `${SITE_ORIGIN}/#logo`,
    url: BRAND_LOGO_URL,
    contentUrl: BRAND_LOGO_URL,
    width: 512,
    height: 512,
    caption: 'VIZRA',
  },
  image: {
    '@id': `${SITE_ORIGIN}/#logo`,
  },
  founder: [
    {
      '@type': 'Person',
      name: 'Aditya',
      jobTitle: 'Founder — AI Developer, Product Architect, Creator',
      description:
        "Aditya is an AI enthusiast, developer, and creator working at the intersection of artificial intelligence, software engineering, and creative technology. He leads VIZRA's product vision, architecture, AI development, and overall engineering direction.",
    },
    {
      '@type': 'Person',
      name: 'Anish',
      jobTitle: 'Co-Founder — Development Collaborator',
      description:
        "Anish is the Co-Founder of VIZRA and contributes to the platform's development through technical collaboration, identifying and reporting bugs, testing features, and helping develop and improve the overall product.",
      sameAs: ['https://www.instagram.com/__anish._exe?bqrl=MWl5MnIyd3YxbmRzaQ=='],
    },
  ],
  description:
    'An intelligent AI creative studio and multimodal workflow platform powered by Omnia 1.0.',
};

const WEBSITE_SCHEMA: Record<string, unknown> = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${SITE_ORIGIN}/#website`,
  url: `${SITE_ORIGIN}/`,
  name: 'VIZRA',
  alternateName: ['VIZRA AI Creative Studio', 'Vizra'],
  description:
    'A modern AI creative studio built to make AI-powered creation simpler for creators, animators, motion designers, developers, and beginners.',
  inLanguage: 'en-US',
  publisher: {
    '@id': `${SITE_ORIGIN}/#organization`,
  },
};

const SOFTWARE_APPLICATION_SCHEMA: Record<string, unknown> = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  '@id': `${SITE_ORIGIN}/#software`,
  name: 'VIZRA',
  alternateName: 'Vizra AI Creative Studio (Omnia 1.0)',
  applicationCategory: 'MultimediaApplication',
  operatingSystem: 'Web',
  url: `${SITE_ORIGIN}/`,
  image: DEFAULT_OG_IMAGE,
  description:
    'Unified AI creative studio and multi-provider Omnia 1.0 workspace combining conversational reasoning, grounded web search, script and design workflows, React/GLSL code generation, Science Explorer, and 10-stage creative project memory.',
  creator: {
    '@id': `${SITE_ORIGIN}/#organization`,
  },
  publisher: {
    '@id': `${SITE_ORIGIN}/#organization`,
  },
  featureList: [
    'Omnia 1.0 adaptive modes (Quick, Think, Deep Think, Research, Writing, Design, Code)',
    'Grounded Google Search citations with HTTPS verification and SSRF protection',
    '10-stage persistent creative project workspace',
    'React, TypeScript, and WebGL/GLSL shader generation',
    'Multimodal file analysis (images, PDFs, code files) and 25 MB browser-local RAG',
    'Multi-provider AI routing across Google Gemini, Groq LPU, and OpenRouter free models',
    'Free AI Prompt Optimizer (zero sign-up required)',
    '30 audited technical AI & ML monographs localized across 105 languages',
  ],
  offers: buildPricingOffersJsonLd(),
};

const PRICING_FAQ_SCHEMA: Record<string, unknown> = buildFaqPageSchema(PRICING_FAQS);
const CORE_GEO_FAQ_SCHEMA: Record<string, unknown> = buildFaqPageSchema(CORE_GEO_FAQS);

export const ROUTE_DEFINITIONS: Record<string, RouteSeoDefinition> = {
  '/': {
    canonicalPath: '/',
    title: 'VIZRA — All-in-One AI Workspace powered by Omnia',
    description:
      'Everything you need to work with AI. All in one workspace. Explore AI, get answers, research ideas and create with Omnia inside VIZRA.',
    isIndexable: true,
    robots: 'index, follow',
    ogType: 'website',
    jsonLd: [
      ORGANIZATION_SCHEMA,
      WEBSITE_SCHEMA,
      SOFTWARE_APPLICATION_SCHEMA,
      buildWebPageSchema(
        'VIZRA — All-in-One AI Workspace powered by Omnia',
        'Everything you need to work with AI. All in one workspace. Explore AI, get answers, research ideas and create with Omnia inside VIZRA.',
        '/'
      ),
      CORE_GEO_FAQ_SCHEMA,
    ],
    prehydration: {
      eyebrow: 'VIZRA · ALL-IN-ONE AI WORKSPACE',
      h1: 'Everything you need to work with AI. All in one workspace.',
      lead: 'Explore AI, get answers, research ideas and create — all within one accessible workspace, with Omnia as your AI assistant inside VIZRA.',
      sections: [
        {
          heading: 'What You Can Do With VIZRA',
          body: 'VIZRA is an all-in-one AI workspace organized around real goals for complete beginners, students, creators, designers, developers, and professionals. Omnia is the AI assistant inside VIZRA—simple by default, with advanced model controls available when you want them.',
          bullets: [
            'Ask Questions & Learn Clearly (Available): Talk with Omnia in plain language inside /ai for explanations, study plans, and step-by-step reasoning.',
            'Research Topics with Verified Sources (Available): Run live web search with verified clickable HTTPS citations inside Omnia Research mode.',
            'Write Drafts, Scripts & Presentations (Available): Structure articles, outlines, scripts, and 10-stage creative projects in /tools and /ai.',
            'Review Documents, Notes & Images (Available): Upload PDFs, CSVs, text files, code, and images directly into Omnia Analyze mode.',
            'Visual Concepts, Creative Studio & Code (Available): Explore interactive visual modules in /studio, generate React and TypeScript code, or refine prompts without signing in at /free-ai-prompt-optimizer.',
            'Video & Scene Direction and Direct Cloud Sync (Coming Soon): Transparently separated and tracked on /roadmap, while external tools like GitHub sign-in and Markdown/code hand-off are labeled External Tool.',
          ],
        },
        {
          heading: 'Plans & Compute Comparison',
          body: 'VIZRA offers predictable compute tiers from Creator Free ($0 forever, no card required) to Omnia Pro ($19/mo annual preview or $24/mo monthly) and VIZRA Studio & Team ($64/mo annual waitlist or $79/mo monthly).',
          table: {
            caption: 'VIZRA Plans & Compute Comparison Matrix (Creator Free, Omnia Pro, VIZRA Studio & Team)',
            headers: ['Attribute', 'Creator Free', 'Omnia Pro', 'VIZRA Studio & Team'],
            rows: PRICING_COMPARISON_MATRIX.map((r) => [r.attribute, r.starter, r.pro, r.studio]),
          },
        },
        {
          heading: 'Featured from the VIZRA Blog',
          body: 'Read VIZRA’s flagship research monographs and deep technical explainers across artificial intelligence, transformer architectures, LLM adaptation, USB-C hardware engineering, and online privacy:',
          articleLinks: [
            'what-is-artificial-intelligence-complete-guide',
            'why-usb-c-cables-differ-in-speed',
            'why-vpn-doesnt-make-you-anonymous',
            'prompt-engineering-communicating-effectively-with-ai',
            'fine-tuning-vs-rag-adapting-ai-models',
            'understanding-transformers-architecture-behind-modern-ai',
          ]
            .map((slug) => getPublishedBlogSummary(slug))
            .filter((p): p is BlogPostSummary => Boolean(p))
            .map((post) => ({
              href: `/blog/${post.slug}`,
              title: post.title,
              category: getArticleEditorialCategory(post).name,
              date: post.publishedAt,
              excerpt: post.excerpt,
            })),
        },
        {
          heading: 'Frequently Asked Questions About VIZRA',
          body: 'Plain-language answers covering VIZRA, Omnia, availability states, integrated AI providers, free access, technical boundaries, and documentation.',
          faqs: CORE_GEO_FAQS.map((f) => ({ q: f.q, a: f.a })),
        },
      ],
    },
  },
  '/features': {
    canonicalPath: '/features',
    title: 'Features & Architecture — Vizra AI Creative Studio',
    description:
      'Explore the 4 Core Pillars of Vizra (Think, Create, Build, Explore), our 5-step Idea-to-Finish pipeline, and 10-stage persistent project memory in Omnia 1.0.',
    isIndexable: true,
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbLabel: 'Features & Architecture',
    jsonLd: [
      buildBreadcrumbSchema('Features & Architecture', '/features'),
      buildWebPageSchema(
        'Features & Architecture — Vizra AI Creative Studio',
        'Explore the 4 Core Pillars of Vizra (Think, Create, Build, Explore), our 5-step Idea-to-Finish pipeline, and 10-stage persistent project memory in Omnia 1.0.',
        '/features'
      ),
    ],
    prehydration: {
      eyebrow: 'PLATFORM ARCHITECTURE · 10-STAGE WORKFLOW',
      h1: 'Engineered to carry your work from initial spark to finished production.',
      lead: 'Explore the 4 Core Pillars of Vizra (Think, Create, Build, Explore), our 5-step Idea-to-Finish pipeline, and 10-stage persistent project memory in Omnia 1.0.',
      sections: [
        {
          heading: 'Four Core Pillars of VIZRA',
          body: 'VIZRA organizes multimodal creation across four interconnected operational pillars so quick questions receive concise answers while multi-week creative builds keep complete engineering and aesthetic context.',
          bullets: [
            'Think: Multi-step analytical reasoning across Quick, Think, and Deep Think modes, backed by live Google Search grounding with verified clickable HTTPS citations and cross-session memory.',
            'Create: Editorial and script writing in English, Hindi, or Hinglish alongside accessible dark/light design token systems, brand guidelines, and procedural visual synthesis.',
            'Build: Production-grade React, TypeScript, CSS, and 60fps WebGL/GLSL fragment shaders integrated directly into 10-stage structured project deliverables.',
            'Explore: Interactive 3D creative universe tunnel, starter prompt library, browser-local 25 MB document RAG, and scientific retrieval helpers for EMBL-EBI AlphaFold DB, NCBI PubChem, and PubMed.',
          ],
        },
        {
          heading: 'Omnia 1.0 10-Stage Creative Workflow & Persistent Project Memory',
          body: 'Rather than scattering decisions across unrelated chat windows, every project inside /workspace carries shared objectives, uploaded briefs, style tokens, verified research sources, and iteration checkpoints across ten structured workflow stages—from brief intake, audience framing, and grounded research through design tokens, scriptwriting, code prototyping, critique, QA checks, and export packaging. Signed-in accounts synchronize project history inside owner-isolated Cloud Firestore, while guest sessions can experiment locally in browser storage with portable JSON export.',
        },
        {
          heading: 'WebGL/GLSL Shaders, Lyria 3 Audio & Multi-Provider Grounded Research',
          body: 'Omnia 1.0 routes requests strictly through protected server-side proxies (/api/*) across Google Gemini (primary), Groq LPU (ultra-low-latency failover), and curated OpenRouter free routing—keeping all API credentials isolated on the server.',
          bullets: [
            'Creative Code & Shaders: Generate clean, modular React/TypeScript components and 60fps GLSL fragment shaders with uniform contracts, devicePixelRatio caps, and reduced-motion fallbacks.',
            'Lyria 3 AI Music Studio (Authenticated Adult 18+ Only): Synthesize 5–120 second instrumental WAV scratch tracks and ambient soundscapes with embedded EU AI Act provenance metadata, alongside WebSocket-backed Gemini Live Voice.',
            'Multimodal File Inspection & Science Explorer: Upload up to 5 PDFs, CSVs, images, or code files per turn (up to 10 MB/file on Creator Free with server-side magic-byte validation), index up to 25 MB of local reference files in Browser-Local RAG, and query AlphaFold DB, PubChem, and PubMed directly.',
          ],
        },
        {
          heading: 'Editorial Review Standards & Live vs. Staging Capability Honesty',
          body: 'VIZRA maintains a strict boundary between capabilities live in production today and staged R&D modules. Conversational Omnia modes, live Google Search grounding, Science Explorer, 10-stage workspaces, procedural visuals, Lyria 3 audio, and the zero-signup Prompt Optimizer (/free-ai-prompt-optimizer) are live today, whereas Temporal Video & Scene Synthesis and third-party OAuth cloud drive connectors (Google Drive, Figma, Notion, GitHub, Canva) remain clearly labeled In Staging. All thirty technical AI & ML monographs published on /blog undergo multi-source verification and dual human editorial review led by Founder Aditya (AI Research Editor) and Co-Founder Anish (Technical Accuracy Reviewer) under VIZRA’s published Editorial Policy (/editorial-policy).',
        },
      ],
    },
  },
  '/tools': {
    canonicalPath: '/tools',
    title: 'AI Tools & Create Hub — Vizra AI Creative Studio',
    description:
      'Launch 8 specialized AI creative tools in Omnia 1.0 for scriptwriting, design systems, visual synthesis, React and GLSL shaders, presentations, and research.',
    isIndexable: false,
    robots: 'noindex, follow',
    ogType: 'website',
    breadcrumbLabel: 'AI Tools & Create Hub',
    jsonLd: [
      buildBreadcrumbSchema('AI Tools & Create Hub', '/tools'),
      buildWebPageSchema(
        'AI Tools & Create Hub — Vizra AI Creative Studio',
        'Launch 8 specialized AI creative tools in Omnia 1.0 for scriptwriting, design systems, visual synthesis, React and GLSL shaders, presentations, and research.',
        '/tools'
      ),
      SOFTWARE_APPLICATION_SCHEMA,
    ],
    prehydration: {
      eyebrow: '8 SPECIALIZED CREATIVE TOOLS',
      h1: 'One intelligence. Every creative discipline.',
      lead: 'Launch any specialized workflow directly inside Omnia 1.0. Every tool shares unified project context, brand tokens, and persistent workspace memory.',
      sections: [
        {
          heading: 'Live & Staged Creative Disciplines (8 Tools)',
          body: 'Seven live multimodal creative workflows and one video synthesis workflow currently in staging:',
          bullets: [
            '1. Editorial & Script Writing (Live): Long-form articles, film scripts, pitch decks, and multilingual tone in English, Hindi, and Hinglish.',
            '2. Design System & Token Architect (Live): Typographic scales, Obsidian color tokens, UI component blueprints, and accessibility contrast audits.',
            '3. Visual & Procedural Canvas Synthesis (Live): Concept art, SVG compositions, procedural graphics, and AI visual ideation.',
            '4. React, TypeScript & GLSL Code (Live): Modular React/TypeScript components, 60fps WebGL fragment shaders, state logic, and security reviews.',
            '5. Executive Presentation Builder (Live): Slide outlines, narrative arcs, structured key takeaways, and clean deck copy.',
            '6. Grounded Live Web Research (Live): Live Google Search verification returning validated, clickable citation links.',
            '7. Multimodal File & Code Audit (Live): Analyze uploaded code files, PDFs, screenshots, CSVs, and logs inside the unified prompt bar.',
            '8. Temporal Video & Scene Synthesis (In Staging): Multi-scene storyboard sequencing and motion prompt choreography currently undergoing internal testing.',
          ],
        },
        {
          heading: 'Supported Workspace Connectors & OAuth Status',
          body: 'Local multimodal file uploads are live (up to 5 files per turn, 10 MB per file; binary video files are not analyzed in chat). External third-party OAuth integrations—Google Drive/Docs/Sheets, GitHub, Figma, Canva, YouTube, Notion, and Dropbox—are displayed transparently as UNAVAILABLE / In Staging pending external OAuth configuration.',
        },
      ],
    },
  },
  '/studio': {
    canonicalPath: '/studio',
    title: 'Creative Studio Modules — Vizra AI Creative Studio',
    description:
      'Inspect Vizra’s four live interactive studio modules: Temporal Motion Synthesis, Omnia Neural Direction, Procedural Shader Synthesis, and Kinetic Spatial Typography.',
    isIndexable: false,
    robots: 'noindex, follow',
    ogType: 'website',
    breadcrumbLabel: 'Creative Studio',
    jsonLd: [
      buildBreadcrumbSchema('Creative Studio', '/studio'),
      buildWebPageSchema(
        'Creative Studio Modules — Vizra AI Creative Studio',
        'Inspect Vizra’s four live interactive studio modules: Temporal Motion Synthesis, Omnia Neural Direction, Procedural Shader Synthesis, and Kinetic Spatial Typography.',
        '/studio'
      ),
    ],
    prehydration: {
      eyebrow: 'CREATIVE STUDIO · LIVE INTERACTIVE MODULES',
      h1: 'Creative modules for motion, art direction, shaders, and typography.',
      lead: 'Explore the four live interactive studio modules inside Vizra today. Planned experimental concepts are documented separately on the Product Roadmap (/roadmap).',
      sections: [
        {
          heading: 'Four Live Core Studio Modules',
          body: 'Built for motion designers, animators, and creative developers seeking speed without sacrificing compositional control.',
          bullets: [
            '01. Temporal Motion Synthesis (Kinetic Physics — Live): Motion path exploration, camera trajectories, and bezier timing controls.',
            '02. Omnia Neural Direction (Creative Control — Live): Lighting vectors, depth-of-field framing, and Obsidian color grading presets.',
            '03. Procedural Shader Synthesis (Code & WebGL — Live): Interactive GLSL fragment shaders and WebGL2-ready creative code.',
            '04. Kinetic Spatial Typography (Editorial Motion — Live): Variable font harmonization, procedural kerning, and dimensional kinetic text.',
          ],
        },
        {
          heading: 'Planned R&D Separated on Dedicated Roadmap',
          body: 'Upcoming experimental initiatives—including Omnia Spatial Director, Neural Audio Stem Decomposer, Kinetic Consistency Engine, Team Production Canvas, Edge Omnia Local Runtime, and Tactile Jog Controller—are clearly separated on /roadmap with Live, Beta, Preview, and Planned status labels.',
        },
      ],
    },
  },
  '/roadmap': {
    canonicalPath: '/roadmap',
    title: 'Product Roadmap & Feature Status — VIZRA AI Creative Studio',
    description:
      'Transparent breakdown of Live, Beta, Preview, and Planned capabilities across VIZRA AI Creative Studio and Omnia 1.0.',
    isIndexable: false,
    robots: 'noindex, follow',
    ogType: 'website',
    breadcrumbLabel: 'Product Roadmap',
    jsonLd: [
      buildBreadcrumbSchema('Product Roadmap', '/roadmap'),
      buildWebPageSchema(
        'Product Roadmap & Feature Status — VIZRA AI Creative Studio',
        'Transparent breakdown of Live, Beta, Preview, and Planned capabilities across VIZRA AI Creative Studio and Omnia 1.0.',
        '/roadmap'
      ),
    ],
    prehydration: {
      eyebrow: 'PRODUCT ROADMAP · ARCHITECTURAL TRANSPARENCY',
      h1: 'Live capabilities, active previews, and planned R&D concepts.',
      lead: 'VIZRA separates live production tools from upcoming conceptual R&D so creators always know what works today versus what remains in planning.',
      sections: [
        {
          heading: 'Capability Status Breakdown (Live · Beta · Preview · Planned)',
          body: 'Exact implementation status of VIZRA platform features:',
          bullets: [
            'Live: Omnia 1.0 multi-provider conversational AI (Google Gemini, Groq, OpenRouter), grounded web research citations, 10-stage project memory, local file analysis, 4 live Creative Studio modules, Free Prompt Optimizer, and human-reviewed editorial blog.',
            'Beta: Lyria 3 instrumental audio studio and Science Explorer (AlphaFold DB, PubChem, PubMed).',
            'Preview: Omnia Pro & Studio Team pricing waitlist (no live recurring billing active) and fail-closed Omnia Youth parental consent portal (/parental-consent, locked pending external accredited VPC vendor).',
            'Planned: Omnia Spatial Director, Neural Audio Stem Decomposer, Kinetic Consistency Engine, Team Production Canvas, Edge Omnia Local Runtime, Tactile Jog Controller, and external third-party OAuth connectors.',
          ],
        },
      ],
    },
  },
  '/explore': {
    canonicalPath: '/explore',
    title: 'Explore 3D Creative Showcase — Vizra AI Creative Studio',
    description:
      'Enter the Vizra 3D Creative Universe Showcase. Explore curated AI visuals inside an interactive perspective tunnel, inspect prompts, and launch in Omnia 1.0.',
    isIndexable: false,
    robots: 'noindex, follow',
    ogType: 'website',
    breadcrumbLabel: 'Explore & Creative Showcase',
    jsonLd: [
      buildBreadcrumbSchema('Explore & Creative Showcase', '/explore'),
      buildWebPageSchema(
        'Explore 3D Creative Showcase — Vizra AI Creative Studio',
        'Enter the Vizra 3D Creative Universe Showcase. Explore curated AI visuals inside an interactive perspective tunnel, inspect prompts, and launch in Omnia 1.0.',
        '/explore'
      ),
    ],
    prehydration: {
      eyebrow: 'VIZRA CREATIVE UNIVERSE SHOWCASE',
      h1: 'ENTER THE CREATIVE UNIVERSE.',
      lead: 'Explore a universe of ideas, visuals, and creative possibilities brought to life with AI inside the 3D perspective showcase, and launch starter prompts directly in Omnia 1.0.',
      sections: [
        {
          heading: 'Built for Every Creative Discipline (6 Creator Profiles)',
          body: 'Vizra scales from rapid conversational questions to full 10-stage creative production across six core creator workflows:',
          bullets: [
            'Creators & Directors: Synthesize motion concepts, 3-act cinematic treatments, and visual direction.',
            'Designers & Art Directors: Iterate dark-mode typographic hierarchies pairing Space Grotesk with Inter and high-contrast Obsidian tokens.',
            'Creative Developers: Build 60fps interactive React, TypeScript, and WebGL raymarched shader components.',
            'Students & Researchers: Ask complex scientific and academic questions with verified, source-grounded explanations.',
            'Writers & Storytellers: Brainstorm storylines, scripts, and editorial pieces naturally in English, Hindi, or Hinglish.',
            'Beginners & Explorers: Turn raw ideas into structured 10-stage digital projects step-by-step.',
          ],
        },
      ],
    },
  },
  '/pricing': {
    canonicalPath: '/pricing',
    title: 'Pricing & Compute Tiers — Vizra AI Creative Studio',
    description:
      'Compare Vizra’s Creator Free ($0), Omnia Pro ($19/mo), and VIZRA Studio ($64/mo) plans with transparent compute quotas and 10-stage creative workspaces.',
    isIndexable: false,
    robots: 'noindex, follow',
    ogType: 'website',
    breadcrumbLabel: 'Pricing & Compute Tiers',
    jsonLd: [
      buildBreadcrumbSchema('Pricing & Compute Tiers', '/pricing'),
      buildWebPageSchema(
        'Pricing & Compute Tiers — Vizra AI Creative Studio',
        'Compare Vizra’s Creator Free ($0), Omnia Pro ($19/mo), and VIZRA Studio ($64/mo) plans with transparent compute quotas and 10-stage creative workspaces.',
        '/pricing'
      ),
      PRICING_FAQ_SCHEMA,
    ],
    prehydration: {
      eyebrow: 'PRICING & STUDIO ENTITLEMENTS',
      h1: 'Predictable pricing engineered for individual creators and production teams.',
      lead: 'Start free with Omnia 1.0 conversational intelligence and grounded search, then upgrade as your creative pipeline scales into multi-stage production.',
      sections: [
        {
          heading: 'Plan Tiers & Compute Quotas',
          body: 'Three transparent tiers designed for solo creators, power builders, and studios. Note: Paid plan upgrade selections currently log early-access preview requests inside the platform without charging payment cards until commercial billing launches.',
          bullets: [
            'Creator Free ($0 / forever): Omnia 1.0 Quick, Think & Research modes, grounded Google Search citations, up to 3 active 10-stage projects, 60 requests/min rate quota, 10 MB multimodal attachments, and local history JSON export.',
            'Omnia Pro ($19/mo billed yearly — Save 20%, or $24/mo billed monthly): Unlimited 10-stage workspaces, 240 requests/min quota, 15 MB multimodal attachments, Lyria 3 AI Music Studio & Gemini Live Voice, DeepMind Science Hub, cross-device Firestore project sync, and personal memory bank.',
            'VIZRA Studio & Team ($64/mo billed yearly — Save 20%, or $79/mo billed monthly): Custom enterprise concurrency SLA, shared team workspaces with role permissions, private RAG corpus indexing, VIZRA Engage governance controls, and priority studio onboarding.',
          ],
        },
        {
          heading: 'Full Plan Entitlement Comparison',
          body: 'Side-by-side comparison of prices, billing frequency, limits, AI models, and support levels:',
          table: {
            caption: 'VIZRA Full Plan Entitlement Comparison (8 Core Attributes)',
            headers: ['Attribute', 'Creator Free', 'Omnia Pro', 'VIZRA Studio & Team'],
            rows: PRICING_COMPARISON_MATRIX.map((r) => [r.attribute, r.starter, r.pro, r.studio]),
          },
        },
        {
          heading: 'Frequently Asked Pricing Questions',
          body: 'Details on free access, preview billing, project preservation, and custom studio onboarding:',
          faqs: PRICING_FAQS.map((f) => ({ q: f.q, a: f.a })),
        },
      ],
    },
  },
  '/about': {
    canonicalPath: '/about',
    title: 'About VIZRA & Core Philosophy — Vizra AI Creative Studio',
    description:
      'Learn about Vizra’s mission, the Omnia 1.0 philosophy, and our commitment to response proportionality, verified citations, and persistent studio context.',
    isIndexable: true,
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbLabel: 'About VIZRA',
    jsonLd: [
      buildBreadcrumbSchema('About VIZRA', '/about'),
      ORGANIZATION_SCHEMA,
      {
        '@context': 'https://schema.org',
        '@type': 'AboutPage',
        name: 'About VIZRA & Core Philosophy',
        url: `${SITE_ORIGIN}/about`,
        description:
          'Learn about Vizra’s mission, the Omnia 1.0 philosophy, and our commitment to transparent, grounded AI creative workflows.',
        mainEntity: {
          '@id': `${SITE_ORIGIN}/#organization`,
        },
      },
    ],
    prehydration: {
      eyebrow: 'ABOUT VIZRA · CORE CREED & EDITORIAL PUBLICATION',
      h1: '“Don’t just ask AI. Work with it.”',
      lead: 'VIZRA is an independent AI creative workspace and technical research publication built in India by Founder Aditya and Co-Founder Anish—uniting the Omnia 1.0 multimodal workspace with primary-source engineering monographs across AI, machine learning, hardware, and cybersecurity.',
      sections: [
        {
          heading: 'Our Mission: Clarity, Grounded Execution & Technical Depth',
          body: '',
          paragraphs: [
            'VIZRA launched on November 11, 2026 to solve two recurring frustrations across modern technology platforms: fragmented AI chat tools that drop context the moment a session ends, and shallow online explainers that recycle marketing claims without checking primary specifications or peer-reviewed research.',
            'On the product side, VIZRA brings conversational reasoning, live Google Search grounding with HTTPS citation validation, 10-stage persistent project memory, browser-local document indexing, React/TypeScript and WebGL shader prototyping, and creative direction together under Omnia 1.0. Every capability clearly displays whether it is live in production today, in beta, or tracked on our public roadmap (/roadmap) so users never have to guess what works right now.',
            'On the editorial side, the VIZRA Blog (/blog) publishes long-form, affiliate-free technical guides spanning four structured disciplines: AI Foundations (/blog/category/ai-foundations), Machine Learning & Systems (/blog/category/machine-learning-and-systems), Generative AI & LLMs (/blog/category/generative-ai-and-llms), and Technology & Cybersecurity (/blog/category/technology-and-cybersecurity). Every article is written and technically peer-reviewed by human leadership before release.',
          ],
        },
        {
          heading: 'Four Core Engineering & Editorial Principles',
          body: 'Every capability in VIZRA, Omnia 1.0, and our technical research library is governed by four explicit operating standards:',
          bullets: [
            '1. Response Proportionality: Short questions receive clear, direct answers; complex systems engineering, mathematical modeling, and architectural research receive thorough, well-structured treatment without filler.',
            '2. Zero Fabricated Citations: Neither Omnia nor the VIZRA editorial desk invents synthetic reference labels, fake statistics, or unverifiable claims. Every factual assertion links directly to primary specifications, RFCs, peer-reviewed papers, or institutional documentation.',
            '3. Persistent Studio Context: Creative and engineering workflows carry shared objectives, design tokens, briefs, and verified research across ten structured stages inside /workspace rather than restarting from scratch.',
            '4. Architectural & Commercial Honesty: Live capabilities are strictly separated from staged prototypes; product reviews and technical explainers remain affiliate-free and independent from advertising networks.',
          ],
        },
        {
          heading: 'The People Behind VIZRA — Leadership & Editorial Accountability',
          body: 'VIZRA is independently operated from India by its two founders, who jointly lead platform engineering, technical writing, factual verification, and quality assurance:',
          bullets: [
            '[Aditya — Founder, Product Architect & AI Research Editor](/authors/aditya): AI developer and full-stack architect leading VIZRA’s product vision, Omnia 1.0 multi-provider routing (Google Gemini, Groq LPU, OpenRouter), React/TypeScript/WebGL engineering, and technical research editing across AI architecture, transformers, and hardware systems.',
            '[Anish — Co-Founder, QA Engineering Lead & Technical Accuracy Reviewer](/authors/anish): Development collaborator and QA lead overseeing cross-device testing, reproducibility audits, link-integrity verification, machine learning mathematics reviews, and cybersecurity accuracy checks across VIZRA’s documentation and blog.',
          ],
        },
        {
          heading: 'Governance, Privacy & Direct Contact',
          body: 'VIZRA operates transparently under published [Editorial Policy](/editorial-policy), [Authors & Editors](/authors), [Privacy Policy](/privacy-policy), [Cookie Policy](/cookie-policy), and [Advertising Disclosure](/advertising-disclosure) standards, aligned with India’s DPDP Act (2023), GDPR, and strict minor-safety protections. Readers, developers, and studio teams can reach the editorial and engineering desk anytime via [studio@vizra.ai](mailto:studio@vizra.ai) or [/contact](/contact).',
        },
      ],
    },
  },
  '/editorial-policy': {
    canonicalPath: '/editorial-policy',
    title: 'Editorial Policy, Fact Verification & Human Governance — VIZRA',
    description:
      'VIZRA Editorial Policy covering primary source verification, AI research assistance boundaries, corrections, and dual human review by Aditya and Anish.',
    isIndexable: true,
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbLabel: 'Editorial Policy',
    jsonLd: [
      buildBreadcrumbSchema('Editorial Policy', '/editorial-policy'),
      buildWebPageSchema(
        'Editorial Policy, Fact Verification & Human Governance — VIZRA',
        'VIZRA Editorial Policy covering primary source verification, AI research assistance boundaries, corrections, and dual human review by Aditya and Anish.',
        '/editorial-policy'
      ),
    ],
    prehydration: {
      eyebrow: 'VIZRA EDITORIAL GOVERNANCE · FACT VERIFICATION & HUMAN OVERSIGHT',
      h1: 'Editorial Policy & Fact-Verification Governance',
      lead: 'Every technical monograph and explainer published on VIZRA follows strict primary-source verification, named human authorship, explicit AI-assistance boundaries, peer technical review, and transparent correction logging.',
      sections: [
        {
          heading: '1. Editorial Mission & Named Human Accountability',
          body: '',
          paragraphs: [
            'VIZRA publishes long-form technical explainers designed to help engineers, creators, researchers, and curious readers understand how artificial intelligence, machine learning, networking protocols, and consumer hardware actually work beneath marketing slogans. We prioritize verifiable engineering mechanisms, mathematical definitions, and primary technical specifications over hype or listicle summaries.',
            'Every published article on the VIZRA Blog (/blog) carries a named human author byline—attributed to Founder [Aditya](/authors/aditya) or Co-Founder [Anish](/authors/anish) based on direct authorship—alongside a designated peer technical reviewer. Institutional credit never replaces individual accountability, and VIZRA never publishes content under fabricated personas or unattributed stock profiles.',
          ],
        },
        {
          heading: '2. Primary Source Hierarchy & Citation Verification',
          body: 'Factual claims, formulas, benchmark numbers, and specification limits must trace back to verifiable primary documentation. Our editorial desk applies a strict three-tier source hierarchy:',
          bullets: [
            'Tier 1 — Authoritative Primary Standards & Peer-Reviewed Research: IETF RFCs, USB-IF and VESA hardware specifications, W3C recommendations, NIST/EU regulatory frameworks, arXiv/NeurIPS/ICML/ACL papers, and official silicon datasheets.',
            'Tier 2 — Official Engineering Disclosures & Reference Documentation: Maintainer whitepapers, audited security disclosures, browser vendor engineering blogs, and official framework or hardware vendor technical manuals.',
            'Tier 3 — Reputable Independent Audits & Trade Journalism: Used only to corroborate real-world measurements or historical incidents when accompanied by primary specifications; unverified affiliate blogs and anonymous vendor marketing copy are systematically replaced or rejected.',
            'Link & Formula Audits: Before publication and during periodic maintenance passes, external URLs are checked for live availability, mathematical equations are verified and rendered via KaTeX, and any bot-blocked official government portals are transparently documented.',
          ],
        },
        {
          heading: '3. AI Research Assistance Disclosure & Human Publishing Boundary',
          body: '',
          paragraphs: [
            'VIZRA transparently discloses that modern AI tools (such as Google Gemini, ChatGPT, Claude, and Perplexity) may be used as research discovery, cross-checking, and structural verification aids during drafting and auditing. However, AI consensus never constitutes factual proof.',
            'AI systems are never credited as authors, never independently approve manuscripts, and never publish content automatically. Every mathematical derivation, primary URL, technical claim, and editorial judgment is reviewed, verified against primary documents, and approved by human editors [Aditya](/authors/aditya) and [Anish](/authors/anish).',
          ],
        },
        {
          heading: '4. Eight-Stage Editorial Workflow & Corrections Policy',
          body: 'Manuscripts advance through Draft, AI Verification Check, Source Verification Completed, Human Technical Review Pending, independent editorial sign-off by Aditya, independent technical accuracy sign-off by Anish, Fully Approved, and Published.',
          bullets: [
            'Substantive Updates & Fact Corrections: Whenever a specification updates (such as a new RFC, USB-IF revision, or model architecture benchmark) or a reader reports a factual inaccuracy, VIZRA audits the claim against primary documentation, updates the article, and refreshes the visible Updated date.',
            'How to Report an Error: Readers can report technical inaccuracies, broken citations, or mathematical typos directly at [/contact?topic=editorial-correction](/contact?topic=editorial-correction) or via email at [studio@vizra.ai](mailto:studio@vizra.ai). Substantive correction requests are triaged within 48 hours.',
            'Editorial Independence & Advertising Separation: VIZRA’s technical articles are strictly affiliate-free. Advertising placements (documented at [/advertising-disclosure](/advertising-disclosure)) never influence topic selection, technical conclusions, hardware recommendations, or privacy guidance.',
          ],
        },
      ],
    },
  },
  '/authors': {
    canonicalPath: '/authors',
    title: 'Authors, Editors & Technical Reviewers — VIZRA',
    description:
      'Meet Aditya and Anish, VIZRA named human authors, technical editors, and peer reviewers governing every AI, machine learning, and technology guide.',
    isIndexable: true,
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbLabel: 'Authors & Editors',
    jsonLd: [
      buildBreadcrumbSchema('Authors & Editors', '/authors'),
      buildWebPageSchema(
        'Authors, Editors & Technical Reviewers — VIZRA',
        'Meet Aditya and Anish, VIZRA named human authors, technical editors, and peer reviewers governing every AI, machine learning, and technology guide.',
        '/authors'
      ),
    ],
    prehydration: {
      eyebrow: 'EDITORIAL ACCOUNTABILITY · NAMED HUMAN LEADERSHIP',
      h1: 'Authors, Editors & Technical Reviewers',
      lead: 'Every technical guide on VIZRA is authored and peer-reviewed by real human engineers. Meet VIZRA’s editorial leadership—Aditya and Anish—inspect their technical domains, and review how human oversight governs our entire publication.',
      sections: [
        {
          heading: 'Aditya — Founder, Product Architect & AI Research Editor',
          body: '',
          paragraphs: [
            'Aditya (/authors/aditya) is the Founder of VIZRA AI Creative Studio, a full-stack software developer, and VIZRA’s lead AI Research Editor. Working from India, he architected VIZRA’s Omnia 1.0 multi-provider routing engine (integrating Google Gemini, Groq LPU, and OpenRouter), server-side proxy security boundaries, 10-stage persistent workspace memory, and React/TypeScript/WebGL studio tooling.',
            'As lead technical author and editor, Aditya writes and edits deep-dive monographs across AI Foundations, transformer architectures, generative AI systems, multimodal models, prompt engineering, RAG vs. fine-tuning adaptation, and hardware interconnect engineering. He oversees mathematical notation precision, primary-source citation discipline, and joint final editorial sign-off across VIZRA.',
          ],
          bullets: [
            'Profile & Credentials: [View Aditya’s full editorial profile](/authors/aditya) · Contact: [studio@vizra.ai](mailto:studio@vizra.ai)',
            'Primary Coverage Areas: AI Systems Architecture, Transformers & Attention Mechanisms, Large Language Models, Generative Media, Prompt Engineering, and USB-C / USB4 Hardware Engineering.',
            'Selected Authored Guides: [What Is Artificial Intelligence?](/blog/what-is-artificial-intelligence-complete-guide) · [Transformers Explained](/blog/understanding-transformers-architecture-behind-modern-ai) · [Fine-Tuning vs RAG](/blog/fine-tuning-vs-rag-adapting-ai-models) · [Why Identical USB-C Cables Differ in Speed](/blog/why-usb-c-cables-differ-in-speed)',
          ],
        },
        {
          heading: 'Anish — Co-Founder, QA Engineering Lead & Technical Accuracy Reviewer',
          body: '',
          paragraphs: [
            'Anish (/authors/anish) is the Co-Founder of VIZRA AI Creative Studio, Development Collaborator, and VIZRA’s Technical Accuracy Reviewer. Working alongside Aditya from India, Anish focuses on platform quality assurance, bug reproduction, cross-device accessibility and UI validation, and auditing public technical documentation against live production behavior.',
            'Within the VIZRA editorial desk, Anish authors and reviews articles covering core machine learning pipelines, optimization mathematics, gradient descent and backpropagation, generalization and overfitting, edge deployment, AI evaluation benchmarks, generative AI reliability and hallucinations, and network security & consumer privacy architecture.',
          ],
          bullets: [
            'Profile & Credentials: [View Anish’s full editorial profile](/authors/anish) · Contact: [studio@vizra.ai](mailto:studio@vizra.ai)',
            'Primary Coverage Areas: Machine Learning Training Pipelines, Optimization & Generalization, Model Evaluation, Edge AI, AI Reliability & Hallucinations, and Cybersecurity / Network Privacy.',
            'Selected Authored Guides: [Machine Learning Explained](/blog/machine-learning-explained-how-machines-learn-from-data) · [Gradient Descent & Backpropagation](/blog/gradient-descent-and-backpropagation-explained) · [Limitations of Generative AI](/blog/limitations-of-generative-ai-hallucinations-bias-reliability) · [Why a Consumer VPN Doesn’t Make You Anonymous](/blog/why-vpn-doesnt-make-you-anonymous)',
          ],
        },
        {
          heading: 'Dual-Review Governance & Separation from AI Tools',
          body: '',
          paragraphs: [
            'Every article published across VIZRA’s four canonical blog categories undergoes independent peer technical review: articles authored by Aditya are technically audited by Anish, and articles authored by Anish are editorially and mathematically reviewed by Aditya. This dual-human model ensures that formulas, RFC/IEEE/USB-IF references, code blocks, and architectural claims are verified by two sets of human eyes.',
            'While VIZRA transparently documents the use of AI research assistants for preliminary source discovery and cross-checking under our [Editorial Policy](/editorial-policy), automated models never hold author bylines or publishing authority. Readers who spot an error or outdated benchmark can contact our editorial desk directly via [/contact?topic=editorial-correction](/contact?topic=editorial-correction).',
          ],
        },
      ],
    },
  },
  '/authors/aditya': {
    canonicalPath: '/authors/aditya',
    title: 'Aditya — AI Research Editor & Final Editorial Approver — VIZRA',
    description:
      'Editorial profile for Aditya, Founder of VIZRA, covering product architecture, AI research editing, and joint final human editorial approval responsibilities.',
    isIndexable: true,
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbLabel: 'Aditya',
    jsonLd: [
      buildBreadcrumbSchema('Aditya', '/authors/aditya'),
      {
        '@context': 'https://schema.org',
        '@type': 'ProfilePage',
        url: `${SITE_ORIGIN}/authors/aditya`,
        mainEntity: {
          '@type': 'Person',
          name: 'Aditya',
          url: `${SITE_ORIGIN}/authors/aditya`,
          email: 'mailto:studio@vizra.ai',
          jobTitle: 'Founder — AI Systems Architect, Lead Developer & AI Research Editor',
          worksFor: { '@id': `${SITE_ORIGIN}/#organization` },
          knowsAbout: [
            'AI Systems Architecture',
            'Multi-Provider LLM Routing',
            'Full-Stack TypeScript & React Engineering',
            'WebGL & Procedural Creative Systems',
            'Technical AI Research Editing',
          ],
          sameAs: [`${SITE_ORIGIN}/authors/aditya`, `${SITE_ORIGIN}/about#developers`],
          description:
            "Aditya is the Founder of VIZRA AI Creative Studio—an AI developer, product architect, and creator leading VIZRA's product vision, Omnia 1.0 architecture, full-stack engineering direction, AI research editing, and joint final human editorial approval.",
        },
      },
    ],
    prehydration: {
      eyebrow: 'FOUNDER · AI RESEARCH EDITOR & FINAL EDITORIAL APPROVER',
      h1: 'Aditya — Founder & AI Research Editor at VIZRA',
      lead: "Aditya is the Founder of VIZRA AI Creative Studio—an AI developer, product architect, and creator working at the intersection of artificial intelligence, full-stack software engineering, and creative technology. Since launching VIZRA on November 11, 2026, he has led product vision, Omnia 1.0 multi-provider routing architecture, workspace design, and security engineering.",
      sections: [
        {
          heading: 'Official Editorial Responsibilities & Dual Human Approval',
          body: 'Aditya serves as AI Research Editor and joint Human Final Editorial Approver alongside Co-Founder Anish. Under VIZRA’s published Editorial Policy ([/editorial-policy](/editorial-policy)), neither approver alone grants full publication approval; AI research assistants never hold authorship or publishing authority.',
          bullets: [
            'Author / Co-author strictly on articles where direct personal contribution is recorded.',
            'AI Research Editor overseeing mathematical clarity, primary HTTPS citations, and AI limitation disclosures.',
            'Joint Human Final Editorial Approver alongside Anish across all thirty technical monographs published under VIZRA Editorial Research Desk ([/blog](/blog)).',
          ],
        },
        {
          heading: 'Verified Platform & Technical Focus Areas',
          body: 'Core engineering and architectural domains led by Aditya across VIZRA AI Creative Studio:',
          bullets: [
            'Product vision, Omnia 1.0 multi-provider AI routing (Google Gemini, Groq LPU, OpenRouter), and server-side proxy isolation.',
            'Full-stack React, TypeScript, WebGL/GLSL shader tooling, and 10-stage persistent workspace memory.',
            'Editorial framing, reproducible systems documentation, and transparent live-vs-staging feature labeling.',
          ],
        },
        {
          heading: 'Official VIZRA Profiles & Overseen Publications',
          body: 'Explore verified platform pages and selected monographs governed under Aditya and Anish’s joint editorial oversight:',
          bullets: [
            '[The People Behind VIZRA](/about#developers) · [VIZRA Editorial Policy](/editorial-policy) · [VIZRA Public Knowledge Base](/knowledge)',
            '[What Is Artificial Intelligence? Complete Guide](/blog/what-is-artificial-intelligence-complete-guide)',
            '[Large Language Models: Technology Behind AI Chatbots](/blog/large-language-models-technology-behind-ai-chatbots)',
            '[Fine-Tuning vs RAG: Adapting AI Models](/blog/fine-tuning-vs-rag-adapting-ai-models)',
            '[Limitations of Generative AI: Hallucinations, Bias & Reliability](/blog/limitations-of-generative-ai-hallucinations-bias-reliability)',
          ],
        },
      ],
    },
  },
  '/authors/anish': {
    canonicalPath: '/authors/anish',
    title: 'Anish — Technical Accuracy Reviewer & Final Editorial Approver — VIZRA',
    description:
      'Editorial profile for Anish, Co-Founder of VIZRA, covering technical accuracy review, QA collaboration, and joint final human editorial approval responsibilities.',
    isIndexable: true,
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbLabel: 'Anish',
    jsonLd: [
      buildBreadcrumbSchema('Anish', '/authors/anish'),
      {
        '@context': 'https://schema.org',
        '@type': 'ProfilePage',
        url: `${SITE_ORIGIN}/authors/anish`,
        mainEntity: {
          '@type': 'Person',
          name: 'Anish',
          url: `${SITE_ORIGIN}/authors/anish`,
          email: 'mailto:studio@vizra.ai',
          jobTitle: 'Co-Founder — QA Lead, Development Collaborator & Technical Accuracy Reviewer',
          worksFor: { '@id': `${SITE_ORIGIN}/#organization` },
          knowsAbout: [
            'Software Quality Assurance',
            'Technical Documentation Verification',
            'AI & ML Claim Auditing',
            'Cross-Device Product Reliability',
            'Editorial Governance',
          ],
          sameAs: [
            `${SITE_ORIGIN}/authors/anish`,
            `${SITE_ORIGIN}/about#developers`,
            'https://www.instagram.com/__anish._exe?bqrl=MWl5MnIyd3YxbmRzaQ==',
          ],
          description:
            'Anish is the Co-Founder of VIZRA AI Creative Studio and collaborates on platform engineering, bug discovery, feature testing, technical accuracy auditing, and joint final human editorial approval alongside Founder Aditya.',
        },
      },
    ],
    prehydration: {
      eyebrow: 'CO-FOUNDER · TECHNICAL ACCURACY REVIEWER & FINAL APPROVER',
      h1: 'Anish — Co-Founder & Technical Accuracy Reviewer at VIZRA',
      lead: "Anish is the Co-Founder of VIZRA AI Creative Studio and collaborates closely on platform engineering, quality assurance, and technical reliability—focusing on bug discovery, feature testing, documentation verification against live code, and factual claim review across VIZRA's publications.",
      sections: [
        {
          heading: 'Official Editorial Responsibilities & Dual Human Approval',
          body: 'Anish serves as Technical Accuracy Reviewer and joint Human Final Editorial Approver alongside Founder Aditya. Articles reach the Fully Approved state under VIZRA’s Editorial Policy ([/editorial-policy](/editorial-policy)) only after both Anish and Aditya record independent human sign-off.',
          bullets: [
            'Co-author / Technical Reviewer strictly on articles where direct personal contribution is recorded.',
            'Technical Accuracy Reviewer verifying reproducibility, citation integrity, and edge-case claims.',
            'Joint Human Final Editorial Approver alongside Aditya across all thirty technical monographs published under VIZRA Editorial Research Desk ([/blog](/blog)).',
          ],
        },
        {
          heading: 'Verified Platform & QA Focus Areas',
          body: 'Key engineering, testing, and documentation quality areas maintained by Anish across VIZRA:',
          bullets: [
            'Identifying, reproducing, and reporting bugs across Omnia 1.0 chat, studio modules, and responsive light/dark UI surfaces.',
            'Pre-release feature testing, troubleshooting, and cross-device reliability validation.',
            'Auditing external citations, link integrity, and live-vs-staging feature accuracy across VIZRA documentation.',
          ],
        },
        {
          heading: 'Official Profiles & Overseen Publications',
          body: 'Connect via Anish’s verified public profile or inspect monographs overseen under joint editorial review:',
          bullets: [
            '[The People Behind VIZRA](/about#developers) · [VIZRA Editorial Policy](/editorial-policy) · [Instagram (@_anish._exe)](https://www.instagram.com/__anish._exe?bqrl=MWl5MnIyd3YxbmRzaQ==)',
            '[What Is Artificial Intelligence? Complete Guide](/blog/what-is-artificial-intelligence-complete-guide)',
            '[Large Language Models: Technology Behind AI Chatbots](/blog/large-language-models-technology-behind-ai-chatbots)',
            '[Fine-Tuning vs RAG: Adapting AI Models](/blog/fine-tuning-vs-rag-adapting-ai-models)',
            '[Limitations of Generative AI: Hallucinations, Bias & Reliability](/blog/limitations-of-generative-ai-hallucinations-bias-reliability)',
          ],
        },
      ],
    },
  },
  '/contact': {
    canonicalPath: '/contact',
    title: 'Contact & Studio Inquiries — Vizra AI Creative Studio',
    description:
      'Contact VIZRA AI Creative Studio via studio@vizra.ai or our inquiry form for technical support, studio onboarding, privacy, or editorial requests.',
    isIndexable: true,
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbLabel: 'Contact & Studio Inquiries',
    jsonLd: [
      buildBreadcrumbSchema('Contact & Studio Inquiries', '/contact'),
      {
        '@context': 'https://schema.org',
        '@type': 'ContactPage',
        name: 'Contact & Studio Inquiries — VIZRA AI Creative Studio',
        url: `${SITE_ORIGIN}/contact`,
        description:
          'Contact VIZRA AI Creative Studio via studio@vizra.ai or our inquiry form for technical support, studio onboarding, privacy, or editorial requests.',
        mainEntity: {
          '@type': 'Organization',
          '@id': `${SITE_ORIGIN}/#organization`,
          name: 'VIZRA AI Creative Studio',
          email: 'studio@vizra.ai',
          url: `${SITE_ORIGIN}/`,
          areaServed: 'Worldwide',
          contactPoint: {
            '@type': 'ContactPoint',
            contactType: 'customer support',
            email: 'studio@vizra.ai',
            url: `${SITE_ORIGIN}/contact`,
            availableLanguage: ['English', 'Hindi'],
          },
        },
      },
    ],
    prehydration: {
      eyebrow: 'CONTACT & STUDIO ONBOARDING',
      h1: 'Connect with the VIZRA team.',
      lead: 'Reach VIZRA AI Creative Studio directly at studio@vizra.ai or via our validated studio inquiry desk at /contact for technical support, team onboarding, privacy/data erasure requests, or editorial corrections.',
      sections: [
        {
          heading: 'Direct Support Email, Publisher Identity & Jurisdiction',
          body: 'VIZRA AI Creative Studio is operated by Founder Aditya and Co-Founder Anish from India, serving creators, designers, developers, and researchers globally with privacy controls aligned to India’s Digital Personal Data Protection Act, 2023 (DPDP Act) alongside GDPR and COPPA safeguards. Direct email inquiries can be sent anytime to [studio@vizra.ai](mailto:studio@vizra.ai).',
          bullets: [
            'Direct Support & Editorial Email: [studio@vizra.ai](mailto:studio@vizra.ai)',
            `Publisher / Studio Name: VIZRA AI Creative Studio (${SITE_URL}/)`,
            'Location & Jurisdiction: India — Serving Creators Globally (DPDP Act, 2023 aligned privacy governance)',
            'Leadership Desk: Aditya (Founder & AI Research Editor) and Anish (Co-Founder & Technical Accuracy Reviewer)',
          ],
        },
        {
          heading: 'Validated Studio Inquiry Form & Response SLAs',
          body: 'Inquiries submitted through the interactive /contact form are routed via `POST /api/contact` with strict payload validation and zero-spam governance:',
          bullets: [
            'Studio & Team Onboarding: Custom concurrency quotas, team seats, academic grants, and institutional onboarding.',
            'Platform & Technical Support: Troubleshooting for Omnia 1.0 workspace tools, 10-stage workflows, account controls, and security questions.',
            'Editorial Corrections & Privacy Requests: Factual corrections for /blog monographs, data access/correction requests, or manual account erasure (also available self-service via /settings and documented at /data-deletion).',
            'Response SLA — Studio & Pro Priority Support: Under 4 Hours.',
            'Response SLA — General Inquiries: Under 24 Hours.',
          ],
        },
      ],
    },
  },
  '/docs': {
    canonicalPath: '/docs',
    title: 'Public Documentation Centre (A–Z) — Vizra AI Creative Studio',
    description:
      'Public Documentation Centre for VIZRA and Omnia 1.0 covering platform guides, live feature availability, prompting, privacy, security, and support.',
    isIndexable: true,
    robots: 'index, follow',
    ogType: 'article',
    breadcrumbLabel: 'Public Documentation',
    jsonLd: [
      buildBreadcrumbSchema('Public Documentation', '/docs'),
      {
        '@context': 'https://schema.org',
        '@type': 'TechArticle',
        headline: 'VIZRA Public Documentation Centre (Sections A–H)',
        description:
          'Public Documentation Centre for VIZRA and Omnia 1.0 covering platform guides, live feature availability, prompting, privacy, security, and support.',
        url: `${SITE_ORIGIN}/docs`,
        author: {
          '@id': `${SITE_ORIGIN}/#organization`,
        },
        publisher: {
          '@id': `${SITE_ORIGIN}/#organization`,
        },
      },
      CORE_GEO_FAQ_SCHEMA,
    ],
    prehydration: {
      eyebrow: 'PUBLIC DOCUMENTATION CENTRE · SECTIONS A–H',
      h1: 'VIZRA Documentation',
      lead: 'Verified A–Z guides for creators, visitors, and teams covering Omnia 1.0, studio tools, 10-stage workflows, live vs. staged availability, privacy & safety controls, and troubleshooting.',
      sections: [
        {
          heading: '1. Complete Documentation Structure (Sections A–H)',
          body: 'Browse 49 public reference topics and 17 dedicated feature guides organized across eight clear sections:',
          bullets: [
            'Section A — Introduction (Topics 01–08): What VIZRA is, core philosophy, Omnia Adult & Omnia Youth age assurance eligibility, getting started, and terminology.',
            'Section B — Understanding the Platform (Topics 09–15): Platform overview, how Omnia 1.0 assists users, project workflows, navigation, and device compatibility.',
            'Section C — Features & Tools (17 Feature Guides): Clear availability statuses (LIVE, STAGED, UNAVAILABLE, RESTRICTED) backed by /api/capabilities across Chat, Live Web Research, Design, Code, Visual Canvas, AI Music Studio, Science Hub, Live Voice, and Knowledge Base.',
            'Section D & E — OMNIA Prompting & User Guides (Topics 16–29): Effective prompting habits, multimodal file workflows, citations, and 10-stage studio walkthroughs.',
            'Section F, G & H — Security, Troubleshooting & Technical Info (Topics 30–49): Privacy controls, Age Assurance & Parental Consent safeguards, FAQs, compatibility, system limits, and version history.',
          ],
        },
        {
          heading: '2. Verified Availability & Operational Limits',
          body: 'VIZRA operates transparently by separating production features from staged concepts:',
          bullets: [
            'Web-First Creative Studio: Interactive AI generation, grounded search, and 10-stage project workflows operate directly inside the VIZRA web workspace (/ai and /workspace).',
            'Prompt & File Bounds: Up to 50,000 characters per prompt; up to 5 file attachments per turn (10 MB max per file in chat); Knowledge Base Explorer local index up to 25 MB.',
            'Staged Features Disclosed Clearly: Temporal Video & Scene Synthesis (COMING SOON) and external OAuth cloud connectors (Drive, GitHub, Figma, Canva, YouTube, Notion, Dropbox) remain UNAVAILABLE / In Staging.',
          ],
        },
        {
          heading: '3. Security, Privacy & SSRF Controls',
          body: 'All AI generation runs strictly through protected server proxies without client-exposed API keys. URL inspection validates HTTP/HTTPS protocols and DNS resolution while blocking loopback (127.0.0.1, ::1), cloud metadata (169.254.169.254), and private RFC1918 networks. Diagnostic and user workspaces remain isolated behind authentication and `noindex, nofollow` controls.',
        },
        {
          heading: '4. Frequently Asked Questions',
          body: 'Core answers on VIZRA capabilities, integrated models, pricing, and limits:',
          faqs: CORE_GEO_FAQS.map((f) => ({ q: f.q, a: f.a })),
        },
      ],
    },
  },
  '/compare': {
    canonicalPath: '/compare',
    title: 'VIZRA vs Traditional AI Tools — Unified AI Creative Workspace',
    description:
      'Neutral, factual comparison showing how VIZRA and Omnia 1.0 compare with fragmented AI chat, writing, design, coding, and motion workflows.',
    isIndexable: false,
    robots: 'noindex, follow',
    ogType: 'website',
    breadcrumbLabel: 'VIZRA vs Traditional AI Tools',
    jsonLd: [
      buildBreadcrumbSchema('VIZRA vs Traditional AI Tools', '/compare'),
      buildWebPageSchema(
        'VIZRA vs Traditional AI Tools — Unified AI Creative Workspace',
        'Neutral, factual comparison showing how VIZRA and Omnia 1.0 compare with fragmented AI chat, writing, design, coding, and motion workflows.',
        '/compare'
      ),
      CORE_GEO_FAQ_SCHEMA,
    ],
    prehydration: {
      eyebrow: 'PLATFORM COMPARISON · VIZRA VS TRADITIONAL AI TOOLS',
      h1: 'VIZRA vs Traditional AI Tools — Unified AI Creative Workspace',
      lead: 'An objective breakdown of how VIZRA unifies conversational AI, grounded web research, scriptwriting, design systems, React/GLSL code, and 10-stage creative project memory—while transparently marking staged capabilities.',
      sections: [
        {
          heading: '1. What Makes VIZRA Different?',
          body: 'VIZRA connects conversational intelligence (Omnia 1.0) directly to specialized creative modes, browser-local RAG, Science Explorer, and a 10-stage project manager so context carries forward across work stages.',
        },
        {
          heading: '2. Unified Creative Workspace vs Fragmented AI Tools',
          body: 'Traditional workflows split prompts across separate chat windows, research browsers, design tools, and code editors. VIZRA keeps goals, citations, brand tokens, and iterations inside one workspace—while acknowledging that specialized dedicated suites (such as Figma for collaborative vector design or Runway for live video rendering) remain superior in their single-purpose niches.',
          table: {
            headers: ['Workflow Dimension', 'Fragmented Single-Purpose Tools', 'VIZRA + Omnia 1.0 Workspace'],
            rows: [
              ['Context Continuity', 'Manual copy-paste across disconnected apps', 'Shared 10-stage project memory & browser-local RAG'],
              ['Research & Citations', 'Unverified chat memory or separate browser tabs', 'Live Google Search grounding with HTTPS source validation'],
              ['Code & Visual Direction', 'Separate code editor and prompt docs', 'Unified React/TypeScript, GLSL shaders, and design tokens'],
              ['AI Model Routing', 'Locked to one provider interface', 'Multi-provider server routing (Google Gemini, Groq, OpenRouter)'],
              ['Dedicated Video Rendering', 'Live in dedicated video tools (e.g. Runway)', 'Temporal Video & Scene Synthesis is In Staging on VIZRA'],
            ],
          },
        },
        {
          heading: '3. AI Research, Writing, Code & Motion Workflows',
          body: 'VIZRA combines grounded research (with clickable citations), multilingual scriptwriting (English, Hindi, Hinglish), React & GLSL shader generation, and 60fps interactive motion studies while transparently noting that video rendering engines remain in R&D staging.',
        },
        {
          heading: '4. Pricing & Plan Availability Comparison',
          body: 'Creator Free ($0/month) is available today with Google Gemini primary routing plus integrated Groq and OpenRouter failover. Omnia Pro ($19/mo annual preview / $24/mo monthly) and VIZRA Studio & Team ($64/mo annual waitlist / $79/mo monthly) scale limits transparently.',
          table: {
            caption: 'VIZRA Pricing & Model Availability Comparison',
            headers: ['Attribute', 'Creator Free', 'Omnia Pro', 'VIZRA Studio & Team'],
            rows: PRICING_COMPARISON_MATRIX.map((r) => [r.attribute, r.starter, r.pro, r.studio]),
          },
          faqs: CORE_GEO_FAQS.slice(0, 6).map((f) => ({ q: f.q, a: f.a })),
        },
      ],
    },
  },
  '/achievements': {
    canonicalPath: '/achievements',
    title: 'Public Milestones & Platform History — VIZRA',
    description:
      'Verified timeline of VIZRA releases, Omnia 1.0 updates, multi-provider AI integrations, and transparently sourced early traffic metrics.',
    isIndexable: true,
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbLabel: 'Achievements & Milestones',
    jsonLd: [
      buildBreadcrumbSchema('Achievements & Milestones', '/achievements'),
      buildWebPageSchema(
        'Public Milestones & Platform History — VIZRA',
        'Verified timeline of VIZRA releases, Omnia 1.0 updates, multi-provider AI integrations, and transparently sourced early traffic metrics.',
        '/achievements'
      ),
    ],
    prehydration: {
      eyebrow: 'VIZRA HISTORY & VERIFIED MILESTONES',
      h1: 'VIZRA Public Milestones & Platform History',
      lead: 'A chronological record of VIZRA’s November 11, 2026 launch, Omnia 1.0 engineering milestones, 105-language editorial expansion, and self-reported early traffic metrics with explicit source attribution.',
      sections: [
        {
          heading: 'Reported Early Post-Launch Traffic Milestone',
          body: 'Measurement Period: 12–13 days after launch · Reporting Date: 2026-11-24 · Reporting Source: VIZRA Internal Traffic Analytics (self-reported, awaiting independent third-party audit). VIZRA strictly distinguishes visitors/sessions from page views and active users.',
          bullets: [
            'Daily Visitors: 30M+ (VIZRA Internal Traffic Analytics, 12–13 days post-launch)',
            'Daily Page Views: 35M+ (VIZRA Internal Traffic Analytics, 12–13 days post-launch)',
            'Metric Boundary: Page views represent total route impressions and are never converted into active user counts.',
          ],
        },
        {
          heading: 'Product & Engineering Releases',
          body: 'Documented platform releases verified against codebase history:',
          bullets: [
            '2026-11-11: Public launch of VIZRA AI Creative Studio and Omnia 1.0.',
            '2026-11-30: Completed 30 technical AI & ML monographs across Batches 1–3 (/blog).',
            '2026-12-06: Privacy, Cookie Consent Mode v2, Age Assurance, and Gemini + Groq + OpenRouter routing.',
            '2026-12-07: 105-language blog localization, /knowledge base, /compare, and /achievements launch.',
          ],
        },
      ],
    },
  },
  '/collaborations': {
    canonicalPath: '/collaborations',
    title: 'Collaborations & Running Partnerships — VIZRA AI Creative Studio',
    description:
      'Explore VIZRA’s running collaborations including VIZRA × ChatGPT, with transparent breakdowns of the features users get and the strategic features VIZRA gets in every partnership.',
    isIndexable: false,
    robots: 'noindex, follow',
    ogType: 'website',
    breadcrumbLabel: 'Collaborations',
    jsonLd: [
      buildBreadcrumbSchema('Collaborations', '/collaborations'),
      buildWebPageSchema(
        'Collaborations & Running Partnerships — VIZRA AI Creative Studio',
        'Explore VIZRA’s running collaborations including VIZRA × ChatGPT, with transparent breakdowns of the features users get and the strategic features VIZRA gets in every partnership.',
        '/collaborations'
      ),
    ],
    prehydration: {
      eyebrow: 'VIZRA COLLABORATIONS & ACTIVE ECOSYSTEM PROGRAMS',
      h1: 'Where VIZRA’s Running Collaborations Create Shared Value',
      lead: 'Every VIZRA collaboration—starting with our flagship running workflow collaboration with ChatGPT—openly details both sides of the partnership: the features users get and the capabilities VIZRA gets in return.',
      sections: [
        {
          heading: 'Flagship Running Collaboration: VIZRA × ChatGPT',
          body: 'Aligning ChatGPT’s conversational drafting and prompt ideation with VIZRA Omnia 1.0’s persistent 10-stage creative studio.',
          bullets: [
            'What Users Get: Direct ChatGPT-to-VIZRA context handoff, production-ready prompt optimization, 8 unified multimodal studio disciplines, grounded citation verification, shared workflow templates, and zero switching friction.',
            'What VIZRA Gets: High-intent creator discovery, co-positioned ecosystem credibility, real-world workflow demand signals, agency and team workspace expansion, community template co-creation, and higher multi-session studio retention.',
          ],
        },
        {
          heading: 'Active Ecosystem Integrations & Open Partner Programs',
          body: 'Explore VIZRA’s collaborations across Google Gemini & Lyria, Groq & OpenRouter model networks, and independent motion and design studios, or submit a new collaboration proposal directly on /collaborations.',
        },
      ],
    },
  },
  '/knowledge': {
    canonicalPath: '/knowledge',
    title: 'Public Knowledge Base — VIZRA AI Creative Studio',
    description:
      'Public documentation hub covering VIZRA, Omnia 1.0, integrated AI models, Groq, OpenRouter, pricing, technical limits, security, governance, and FAQ.',
    isIndexable: true,
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbLabel: 'Knowledge Base',
    jsonLd: [
      buildBreadcrumbSchema('Knowledge Base', '/knowledge'),
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: 'VIZRA Public Knowledge Base',
        url: `${SITE_ORIGIN}/knowledge`,
        description:
          'Authoritative factual guides covering VIZRA identity, Omnia 1.0, integrated AI models, pricing, technical limits, security, governance, and FAQs.',
        isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
        about: { '@id': `${SITE_ORIGIN}/#software` },
      },
    ],
    prehydration: {
      eyebrow: 'VIZRA PUBLIC KNOWLEDGE BASE · UPDATED 2026-12-07',
      h1: 'VIZRA Public Knowledge Base',
      lead: 'Factual, structured reference pages designed for creators, researchers, search engines, and AI answer engines.',
      sections: [
        {
          heading: 'Explore All 13 Knowledge Guides',
          body: 'Each page provides canonical metadata, last updated dates, verified operational facts, and related documentation links:',
          bullets: KNOWLEDGE_PAGES.map(
            (page) => `${page.title} (${page.path}): ${page.description}`
          ),
        },
      ],
    },
  },
  ...Object.fromEntries(
    KNOWLEDGE_PAGES.map((page) => {
      const jsonLdBlocks: Record<string, unknown>[] = [
        buildBreadcrumbSchema(page.navLabel, page.path),
        {
          '@context': 'https://schema.org',
          '@type': 'TechArticle',
          headline: page.title,
          description: page.description,
          url: `${SITE_ORIGIN}${page.path}`,
          dateModified: page.lastUpdated,
          author: { '@id': `${SITE_ORIGIN}/#organization` },
          publisher: { '@id': `${SITE_ORIGIN}/#organization` },
          about: { '@id': `${SITE_ORIGIN}/#software` },
        },
      ];
      if (page.slug === 'faq') {
        jsonLdBlocks.push(CORE_GEO_FAQ_SCHEMA);
      }
      if (page.slug === 'omnia' || page.slug === 'ai-models' || page.slug === 'pricing') {
        jsonLdBlocks.push(SOFTWARE_APPLICATION_SCHEMA);
      }
      return [
        page.path,
        {
          canonicalPath: page.path,
          title: page.metaTitle,
          description: page.description,
          isIndexable: true,
          robots: 'index, follow' as const,
          ogType: 'article' as const,
          breadcrumbLabel: page.navLabel,
          jsonLd: jsonLdBlocks,
          prehydration: {
            eyebrow: `VIZRA KNOWLEDGE · ${page.category.toUpperCase()} · UPDATED ${page.lastUpdated}`,
            h1: page.title,
            lead: page.summary,
            sections: [
              ...page.sections.map((sec) => ({
                heading: sec.heading,
                body: sec.body,
                ...(sec.bullets ? { bullets: sec.bullets } : {}),
                ...(sec.table ? { table: { headers: sec.table.headers, rows: sec.table.rows } } : {}),
              })),
              ...(page.modelFilter
                ? [
                    {
                      heading: 'Integrated & Verified Models in VIZRA',
                      body: 'Only AI models actively integrated and configured inside VIZRA server routing are listed below:',
                      table: {
                        caption: `${page.title} — Verified Models Table`,
                        headers: ['Provider', 'Model', 'Exact Model ID', 'Context Window', 'Capabilities', 'Notes'],
                        rows: BASELINE_INTEGRATED_MODELS.filter((m) =>
                          page.modelFilter === 'all' ? true : m.providerId === page.modelFilter
                        ).map((m) => [
                          m.providerName,
                          m.modelName,
                          m.exactModelId,
                          m.contextWindow ? `${m.contextWindow.toLocaleString()} tokens` : 'Audio / Clip',
                          m.capabilities.join(', '),
                          m.usageRestrictions,
                        ]),
                      },
                    },
                  ]
                : []),
              ...(page.slug === 'faq'
                ? [
                    {
                      heading: 'All Questions & Direct Answers',
                      body: 'Verified FAQ reference:',
                      faqs: CORE_GEO_FAQS.map((f) => ({ q: f.q, a: f.a })),
                    },
                  ]
                : []),
            ],
          },
        },
      ];
    })
  ),
  '/blog': {
    canonicalPath: '/blog',
    title: 'Knowledge for a World Powered by AI — VIZRA Blog',
    description:
      'Explore practical AI guides, machine learning deep dives, hardware explainers, cybersecurity research, and technical tutorials on the VIZRA Blog.',
    isIndexable: true,
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbLabel: 'Blog',
    jsonLd: [
      buildBreadcrumbSchema('Blog', '/blog'),
      {
        '@context': 'https://schema.org',
        '@type': 'Blog',
        name: 'VIZRA Blog — Knowledge for a World Powered by AI',
        url: `${SITE_ORIGIN}/blog`,
        description:
          'Explore practical AI guides, machine learning deep dives, hardware explainers, cybersecurity research, and technical tutorials on the VIZRA Blog.',
        publisher: {
          '@id': `${SITE_ORIGIN}/#organization`,
        },
        blogPost: BLOG_POST_SUMMARIES.map((post) => ({
          '@type': 'BlogPosting',
          headline: post.title,
          url: `${SITE_ORIGIN}/blog/${post.slug}`,
          datePublished: post.publishedAt,
          dateModified: post.updatedAt || post.publishedAt,
          image: `${SITE_ORIGIN}${post.featuredImage}`,
        })),
      },
    ],
    prehydration: {
      eyebrow: 'VIZRA EDITORIAL & DOCUMENTATION',
      h1: 'Knowledge for a world powered by AI.',
      lead: 'Explore 32 primary-source technical guides across AI foundations, machine learning systems, generative AI & LLMs, and hardware & cybersecurity.',
      sections: [
        {
          heading: 'Explore Categories',
          body: 'Browse VIZRA’s four canonical technical categories covering artificial intelligence foundations, machine learning systems, generative AI & LLMs, and technology & cybersecurity:',
          categoryLinks: BLOG_CATEGORIES.map((cat) => {
            const count = PUBLISHED_BLOG_CATEGORY_COUNTS[cat.slug] || 0;
            return {
              href: `/blog/category/${cat.slug}`,
              name: cat.name,
              countLabel: count > 0 ? `${count} ${count === 1 ? 'article' : 'articles'}` : 'Upcoming collection',
              description: cat.description,
            };
          }),
        },
        {
          heading: 'Published Technical Articles & Guides',
          body: 'Every publication on VIZRA includes structured technical explanations, rendered mathematical formulations, diagrams, comparison tables, FAQs, and verified primary references:',
          articleLinks: getPublishedBlogSummaries().map((post) => ({
            href: `/blog/${post.slug}`,
            title: post.title,
            category: getArticleEditorialCategory(post).name,
            date: post.publishedAt,
            excerpt: post.excerpt,
          })),
        },
      ],
    },
  },
  ...Object.fromEntries(
    BLOG_CATEGORIES.map((cat) => {
      const catPath = `/blog/category/${cat.slug}`;
      const catPosts = getArticlesForCategory(getPublishedBlogSummaries(), cat.slug);
      const hasPosts = catPosts.length > 0;
      const catDef: RouteSeoDefinition = {
        canonicalPath: catPath,
        title: cat.seoTitle,
        description: cat.seoDescription,
        isIndexable: hasPosts,
        robots: hasPosts ? 'index, follow' : 'noindex, follow',
        ogType: 'website',
        breadcrumbLabel: cat.name,
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
              { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE_ORIGIN}/blog` },
              { '@type': 'ListItem', position: 3, name: cat.name, item: `${SITE_ORIGIN}${catPath}` },
            ],
          },
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: `${cat.name} — VIZRA Blog`,
            url: `${SITE_ORIGIN}${catPath}`,
            description: cat.seoDescription,
            isPartOf: {
              '@type': 'Blog',
              name: 'VIZRA Blog',
              url: `${SITE_ORIGIN}/blog`,
            },
            ...(hasPosts
              ? {
                  mainEntity: {
                    '@type': 'ItemList',
                    numberOfItems: catPosts.length,
                    itemListElement: catPosts.map((post, idx) => ({
                      '@type': 'ListItem',
                      position: idx + 1,
                      url: `${SITE_ORIGIN}/blog/${post.slug}`,
                      name: post.title,
                    })),
                  },
                }
              : {}),
          },
        ],
        prehydration: {
          eyebrow: 'VIZRA BLOG CATEGORY',
          h1: cat.name,
          lead: cat.description,
          sections: [
            {
              heading: `Editorial Guide to ${cat.name}`,
              body: '',
              paragraphs: [...cat.editorialIntro],
            },
            ...(cat.curatedReadingOrder.length > 0
              ? [
                  {
                    heading: 'Curated Reading Order',
                    body: `Follow this recommended reading sequence to build mastery across ${cat.name}:`,
                    articleLinks: cat.curatedReadingOrder.map((step, idx) => ({
                      href: `/blog/${step.slug}`,
                      title: `${idx + 1}. ${step.label}`,
                      category: cat.name,
                      excerpt: step.rationale,
                    })),
                  },
                ]
              : []),
            {
              heading: 'Topics Covered in This Category',
              body: `Editorial coverage in ${cat.name} spans the following subjects:`,
              bullets: [...cat.topics],
            },
            ...(hasPosts
              ? [
                  {
                    heading: `Published Articles in ${cat.name} (${catPosts.length})`,
                    body: `Browse all audited guides and monographs published under ${cat.name}:`,
                    articleLinks: catPosts.map((post) => ({
                      href: `/blog/${post.slug}`,
                      title: post.title,
                      category: cat.name,
                      date: post.publishedAt,
                      excerpt: post.excerpt,
                    })),
                  },
                ]
              : [
                  {
                    heading: 'Editorial Queue',
                    body: `Guides for ${cat.name} are currently in editorial review. Explore all published monographs at [/blog](/blog).`,
                  },
                ]),
          ],
        },
      };
      return [catPath, catDef];
    })
  ),
  '/terms-and-conditions': {
    canonicalPath: '/terms-and-conditions',
    title: 'Terms & Conditions — Vizra AI Creative Studio',
    description:
      'Terms and Conditions governing VIZRA AI Creative Studio and Omnia 1.0, covering acceptable use, user rights, intellectual property, ads, and limits.',
    isIndexable: true,
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbLabel: 'Terms & Conditions',
    jsonLd: [
      buildBreadcrumbSchema('Terms & Conditions', '/terms-and-conditions'),
      buildWebPageSchema(
        'Terms & Conditions — Vizra AI Creative Studio',
        'Terms and Conditions governing VIZRA AI Creative Studio and Omnia 1.0, covering acceptable use, user rights, intellectual property, ads, and limits.',
        '/terms-and-conditions'
      ),
    ],
    prehydration: {
      eyebrow: 'PLATFORM AGREEMENT & RULES OF USE · POLICY V2026-12-06',
      h1: 'Terms & Conditions',
      lead: 'Effective Date: November 11, 2026 · Updated: December 6, 2026. Official Terms and Conditions governing access to VIZRA AI Creative Studio, Omnia AI, and consent-gated Google AdSense governance.',
      sections: [
        {
          heading: '1. Unified Age Policy & Fail-Closed Parental Consent Architecture',
          body: 'VIZRA enforces one unified age policy across registration, Omnia AI, and advertising:',
          bullets: [
            'Active Live Accounts Require Age 18+ (Omnia Adult): Live account registration and workspace access currently require users to be 18 years of age or older. Users under 13 are strictly prohibited.',
            'Omnia Youth (Ages 13–17 — Fail-Closed / Locked): Server-enforced youth safeguards and the /parental-consent portal (using independent Supabase Authentication and 7-point disclosures) are built in, but Omnia Youth activation remains fail-closed until an accredited external Verifiable Parental Consent (VPC) provider is configured and legally vetted.',
            'Mandatory Safeguards & Zero Ads for Minors: Live Voice (/live), unrestricted audio synthesis, external OAuth connectors, paid upgrades, analytics, and advertising scripts remain blocked for minor-flagged sessions. Child chats are never automatically exposed to parents.',
          ],
        },
        {
          heading: '2. Intellectual Property, AI Copyrightability & DMCA Procedure',
          body: 'Users retain ownership of original human inputs. VIZRA makes no guarantee of copyrightability or universal exclusive ownership over AI-generated outputs; copyright protection depends on jurisdiction (such as USCO human-authorship standards) and sufficient human authorship. Copyright takedown notices under 17 U.S.C. § 512 may be submitted via /contact.',
        },
        {
          heading: '3. Acceptable Use, API Limits, AI Provenance & Third-Party Advertising',
          body: 'Requests must respect the 50,000-character prompt limit (25,000 for Youth), 15MB payload cap, and safety prohibitions against CSAM/CSAE, self-harm, CBRN, and non-consensual synthetic media. Exported visuals and audio include machine-readable AI provenance aligned with EU AI Act Article 50(2). Creator Free ($0/month) is active today while upcoming paid tiers remain early-access inquiries with no live billing active. Google AdSense (`ca-pub-2808034055890408`, pending approval) is strictly consent-gated and restricted solely to public editorial pages, with zero advertising on app/tool workspaces, roadmap, legal pages, or minor sessions.',
        },
      ],
    },
  },
  '/parental-consent': {
    canonicalPath: '/parental-consent',
    title: 'Age Assurance & Parental Consent Portal — VIZRA',
    description:
      'VIZRA unified age policy and fail-closed Omnia Youth guardian consent portal with 7-point disclosures and instant consent withdrawal.',
    isIndexable: false,
    robots: 'noindex, nofollow',
    ogType: 'website',
    breadcrumbLabel: 'Parental Consent',
    jsonLd: [],
    prehydration: {
      eyebrow: 'VIZRA UNIFIED AGE POLICY & PARENTAL CONSENT PORTAL',
      h1: 'Age Assurance & Parental Consent Portal',
      lead: 'Active live VIZRA accounts currently require users to be 18+. Users under 13 are strictly prohibited, and Omnia Youth (ages 13–17) remains fail-closed pending accredited external Verifiable Parental Consent provider integration.',
      sections: [
        {
          heading: 'Protected Account Governance Portal',
          body: 'This private portal requires an active session to inspect age routing status, review 7-point guardian disclosures, or revoke consent immediately.',
        },
      ],
    },
  },
  '/privacy-policy': {
    canonicalPath: '/privacy-policy',
    title: 'Privacy Policy & Data Protection — VIZRA AI Creative Studio',
    description:
      'VIZRA Privacy Policy covering authentication, AI processing, Firebase storage, advertising consent, India DPDP Act, GDPR, CCPA rights, and deletion.',
    isIndexable: true,
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbLabel: 'Privacy Policy',
    jsonLd: [
      buildBreadcrumbSchema('Privacy Policy', '/privacy-policy'),
      buildWebPageSchema(
        'Privacy Policy & Data Protection — VIZRA AI Creative Studio',
        'VIZRA Privacy Policy covering authentication, AI processing, Firebase storage, advertising consent, India DPDP Act, GDPR, CCPA rights, and deletion.',
        '/privacy-policy'
      ),
    ],
    prehydration: {
      eyebrow: 'DATA PROTECTION & PRIVACY NOTICE · POLICY V2026-12-06',
      h1: 'Privacy Policy',
      lead: 'Effective Date: November 11, 2026 · Updated: December 6, 2026. How VIZRA AI Creative Studio collects, processes, protects, and deletes personal data across Supabase Auth, Cloud Firestore, Omnia multi-provider AI, Google Tag Manager Basic Consent Mode, and Google AdSense (pending review).',
      sections: [
        {
          heading: '1. Data Collected & Legal Bases',
          body: 'VIZRA practices strict data minimization (India DPDP Act 2023 & DPDP Rules 2025, EU GDPR/ePrivacy, UK GDPR/PECR, Swiss FADP, and US state privacy laws):',
          bullets: [
            'Account Information (Google Sign-In or Email/Password via Supabase Auth): Supabase User ID, display name, email, verification status, and avatar (`users/{userId}`).',
            'Workspace Prompts & Attachments: User prompts and uploaded multimodal files routed via HTTPS proxy (`/api/*`) to Google Gemini, Groq, or OpenRouter based on the selected model, with personal memories scoped per UID and scrubbed for sensitive patterns.',
            'Consent & Security Records: Anonymous random consent UUID (`consentId`) with 365-day retention and withdrawal timestamps without raw IP logging; transactional login security alerts mask IPs (`/24` IPv4 or `/48` IPv6).',
            'Zero Data Sales: VIZRA never sells personal data to data brokers.',
          ],
        },
        {
          heading: '2. Advertising & Analytics Gating: GTM Basic Consent Mode & Google AdSense (Pending Review)',
          body: 'Google Consent Mode v2 initializes all optional storage signals to denied before any Google tag executes. Google Tag Manager (`GTM-PKHBJKZ2`) and Google AdSense (`ca-pub-2808034055890408`, pending review) only execute after explicit adult user consent, and AdSense is restricted exclusively to public editorial routes (`/`, `/features`, `/about`, `/docs`, `/knowledge`, `/blog`, `/blog/*`). Interactive workspaces, tools, roadmap, pricing, legal pages, `/contact`, and minor-flagged sessions (`/ai`, `/studio`, `/workspace`, `/tools`, `/roadmap`, `/explore`, `/pricing`, `/free-ai-prompt-optimizer`, `/history`, `/settings`) are strictly excluded. Serving AdSense in the EEA, UK, or Switzerland requires enabling a Google-certified IAB TCF v2.2 CMP.',
        },
        {
          heading: '3. Subprocessors & Privacy Request Center',
          body: 'Active and optional subprocessors include Supabase (Auth), Google Cloud & Firebase (Firestore), Google Gemini API & Lyria, Groq, OpenRouter, Vercel Inc. (hosting & consent-gated Web Analytics), Google Tag Manager & Google AdSense (consent-gated / pending approval), AgentMail (and optional Resend), EMBL-EBI AlphaFold DB & NCBI PubChem/PubMed (Science Hub), and optional Sentry/Upstash Redis. Authenticated users can manage consent, export JSON data, request data correction, or permanently erase account records via the Privacy Request Center on /settings (detailed at /data-deletion).',
        },
      ],
    },
  },
  '/cookie-policy': {
    canonicalPath: '/cookie-policy',
    title: 'Cookie & Storage Policy — VIZRA AI Creative Studio',
    description:
      'VIZRA Cookie Policy explaining strictly necessary, functional, analytics, and consent-gated advertising storage plus browser preference controls.',
    isIndexable: true,
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbLabel: 'Cookie Policy',
    jsonLd: [
      buildBreadcrumbSchema('Cookie Policy', '/cookie-policy'),
      buildWebPageSchema(
        'Cookie & Storage Policy — VIZRA AI Creative Studio',
        'VIZRA Cookie Policy explaining strictly necessary, functional, analytics, and consent-gated advertising storage plus browser preference controls.',
        '/cookie-policy'
      ),
    ],
    prehydration: {
      eyebrow: 'CONSENT & BROWSER STORAGE GOVERNANCE · POLICY V2026-12-06',
      h1: 'Cookie & Storage Policy',
      lead: 'Effective Date: November 11, 2026 · Updated: December 6, 2026. Transparent disclosure of browser localStorage, IndexedDB, HttpOnly capability cookies, consent-gated Google Tag Manager & Vercel Web Analytics, pending Google AdSense, and consent withdrawal controls.',
      sections: [
        {
          heading: '1. Consent Categories, Basic Consent Mode & Advertising Gating',
          body: 'VIZRA non-essential categories (Analytics, Advertising, and Functional) default to OFF until explicit opt-in via our Consent Management banner or modal (Schema v2.0). Google Tag Manager (`GTM-PKHBJKZ2`), `@vercel/analytics`, and Google AdSense (`ca-pub-2808034055890408`, pending approval) do not execute prior to explicit consent under Google Consent Mode v2 (Basic Consent Mode).',
        },
        {
          heading: '2. Browser Storage & Technology Inventory',
          body: 'Complete inventory of browser keys, capability cookies, analytics, and third-party advertising technologies verified in VIZRA:',
          table: {
            headers: ['Key / Technology', 'Category', 'Storage Type', 'Purpose'],
            rows: [
              ['vizra_cookie_consent_v1', 'Strictly Necessary', 'localStorage', 'Stores versioned consent state (v2.0 / 2026-12-06)'],
              ['vizra_anonymous_consent_id_v1', 'Strictly Necessary', 'localStorage', 'Anonymous UUID linking consent audit events'],
              ['vizra_consent_cap', 'Strictly Necessary', 'HttpOnly Cookie (365d)', 'Signed capability token for IDOR-protected consent retrieval'],
              ['sb-*-auth-token', 'Strictly Necessary', 'localStorage / Session', 'Maintains authenticated Supabase sign-in session'],
              ['Google Tag Manager (GTM-PKHBJKZ2) & @vercel/analytics', 'Analytics (Consent-Gated)', 'Script / Beacon', 'Deferred until explicit Analytics consent (Basic Consent Mode)'],
              ['vizra_theme_mode_v1', 'Functional', 'localStorage', 'Remembers Dark/Light/System UI theme across reloads'],
              ['omnia_conversations_v1', 'Functional', 'localStorage', 'Local Omnia chat threads for /history and /ai'],
              ['Google AdSense (ca-pub-2808034055890408)', 'Advertising (Pending Approval, Consent-Gated)', 'Third-Party Script / Cookies', 'Pending approval; blocked until explicit Advertising consent; EEA/UK/CH serving requires Google-certified IAB TCF v2.2 CMP'],
            ],
          },
        },
      ],
    },
  },
  '/advertising-disclosure': {
    canonicalPath: '/advertising-disclosure',
    title: 'Advertising & Third-Party Disclosure — VIZRA AI Creative Studio',
    description:
      'Transparent disclosure of advertising on VIZRA, covering Google AdSense application status, ad consent controls, and ad-free protected surfaces.',
    isIndexable: true,
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbLabel: 'Advertising Disclosure',
    jsonLd: [
      buildBreadcrumbSchema('Advertising Disclosure', '/advertising-disclosure'),
      buildWebPageSchema(
        'Advertising & Third-Party Disclosure — VIZRA AI Creative Studio',
        'Transparent disclosure of advertising on VIZRA, covering Google AdSense application status, ad consent controls, and ad-free protected surfaces.',
        '/advertising-disclosure'
      ),
    ],
    prehydration: {
      eyebrow: 'MONETIZATION & AD PARTNER TRANSPARENCY · POLICY V2026-12-06',
      h1: 'Advertising & Third-Party Disclosure',
      lead: 'Effective Date: November 11, 2026 · Updated: December 6, 2026. How VIZRA governs Google AdSense (pending approval, consent-gated) on eligible public pages while keeping AI workspaces, legal pages, contact forms, and minor accounts ad-free.',
      sections: [
        {
          heading: '1. Google AdSense (Pending Approval)',
          body: 'VIZRA has applied for Google AdSense (ca-pub-2808034055890408, currently pending approval and subject to activation). Google Consent Mode v2 defaults to denied until explicit consent is granted.',
        },
        {
          heading: '2. Protected Ad-Free Surfaces & Third-Party Disclaimer',
          body: 'Interactive workspaces, tools, roadmap, pricing, forms, legal pages, and minor sessions (`/ai`, `/studio`, `/workspace`, `/tools`, `/roadmap`, `/explore`, `/pricing`, `/free-ai-prompt-optimizer`, `/history`, `/settings`, `/contact`, and all legal routes) never load third-party ad tags or Auto Ads containers. Advertising is restricted exclusively to public editorial routes after explicit adult consent. VIZRA does not endorse third-party advertised products or external websites.',
        },
      ],
    },
  },
  '/ai-disclaimer': {
    canonicalPath: '/ai-disclaimer',
    title: 'AI Content Disclaimer — Omnia 1.0 & VIZRA AI Creative Studio',
    description:
      'AI disclaimer explaining probabilistic Omnia 1.0 outputs, independent verification requirements, no medical/legal/financial advice, user responsibility, and AI provenance.',
    isIndexable: false,
    robots: 'noindex, follow',
    ogType: 'website',
    breadcrumbLabel: 'AI Disclaimer',
    jsonLd: [
      buildBreadcrumbSchema('AI Disclaimer', '/ai-disclaimer'),
      buildWebPageSchema(
        'AI Content Disclaimer — Omnia 1.0 & VIZRA AI Creative Studio',
        'AI disclaimer explaining probabilistic Omnia 1.0 outputs, independent verification requirements, no medical/legal/financial advice, user responsibility, and AI provenance.',
        '/ai-disclaimer'
      ),
    ],
    prehydration: {
      eyebrow: 'ARTIFICIAL INTELLIGENCE TRANSPARENCY · POLICY V2026-12-06',
      h1: 'AI Content Disclaimer',
      lead: 'Effective Date: November 11, 2026 · Updated: December 6, 2026. Important notice regarding probabilistic AI outputs across Google Gemini, Groq, and OpenRouter, mandatory human verification, and non-professional advice boundaries.',
      sections: [
        {
          heading: '1. Probabilistic Outputs & Independent Verification',
          body: 'Omnia 1.0 generates probabilistic text, code, visual concepts, research summaries, and audio via server-side Gemini/Lyria APIs. Outputs may be inaccurate, incomplete, or outdated and must be independently verified before publication or deployment.',
        },
        {
          heading: '2. No Professional Medical, Legal, or Financial Advice',
          body: 'VIZRA AI outputs are strictly informational and creative. They do not constitute medical, legal, financial, tax, or safety-critical professional advice.',
        },
      ],
    },
  },
  '/acceptable-use-policy': {
    canonicalPath: '/acceptable-use-policy',
    title: 'Acceptable Use Policy — VIZRA AI Creative Studio',
    description:
      'Platform safety standards and Acceptable Use Policy for VIZRA and Omnia 1.0, prohibiting illegal content, AI abuse, security exploitation, spam, IP infringement, and safety bypasses.',
    isIndexable: false,
    robots: 'noindex, follow',
    ogType: 'website',
    breadcrumbLabel: 'Acceptable Use Policy',
    jsonLd: [
      buildBreadcrumbSchema('Acceptable Use Policy', '/acceptable-use-policy'),
      buildWebPageSchema(
        'Acceptable Use Policy — VIZRA AI Creative Studio',
        'Platform safety standards and Acceptable Use Policy for VIZRA and Omnia 1.0, prohibiting illegal content, AI abuse, security exploitation, spam, IP infringement, and safety bypasses.',
        '/acceptable-use-policy'
      ),
    ],
    prehydration: {
      eyebrow: 'PLATFORM SAFETY & CONDUCT STANDARDS · POLICY V2026-12-06',
      h1: 'Acceptable Use Policy',
      lead: 'Effective Date: November 11, 2026 · Updated: December 6, 2026. Conduct standards protecting VIZRA users, minors, intellectual property, and infrastructure.',
      sections: [
        {
          heading: '1. Prohibited Conduct & Security Boundaries',
          body: 'VIZRA strictly prohibits illegal or harmful generation (CSAM/CSAE, self-harm, CBRN, non-consensual synthetic media), adversarial jailbreaks, SSRF/XSS/CSRF exploitation, automated scraping, rate-limit evasion, IP infringement, and bypassing age or parental-consent safeguards.',
        },
      ],
    },
  },
  '/childrens-privacy': {
    canonicalPath: '/childrens-privacy',
    title: "Children's Privacy Policy & Age Eligibility — VIZRA AI Creative Studio",
    description:
      'VIZRA Children’s Privacy Policy detailing under-13 prohibition, Omnia Youth safeguards, zero behavioral profiling or targeted advertising for minors, and verifiable parental consent boundaries.',
    isIndexable: false,
    robots: 'noindex, follow',
    ogType: 'website',
    breadcrumbLabel: "Children's Privacy",
    jsonLd: [
      buildBreadcrumbSchema("Children's Privacy Policy", '/childrens-privacy'),
      buildWebPageSchema(
        "Children's Privacy Policy & Age Eligibility — VIZRA AI Creative Studio",
        'VIZRA Children’s Privacy Policy detailing under-13 prohibition, Omnia Youth safeguards, zero behavioral profiling or targeted advertising for minors, and verifiable parental consent boundaries.',
        '/childrens-privacy'
      ),
    ],
    prehydration: {
      eyebrow: 'YOUTH SAFETY & AGE ELIGIBILITY NOTICE · POLICY V2026-12-06',
      h1: "Children's Privacy Policy",
      lead: 'Effective Date: November 11, 2026 · Updated: December 6, 2026. Age eligibility boundaries, fail-closed parental consent safeguards, and zero targeted advertising for minors.',
      sections: [
        {
          heading: '1. Age Eligibility & Zero Advertising for Minors',
          body: 'Children under 13 are strictly prohibited from creating accounts on VIZRA. Omnia Youth sessions enforce server-side feature restrictions, zero behavioral age inference, and full suppression of third-party advertising and analytics scripts.',
        },
      ],
    },
  },
  '/data-deletion': {
    canonicalPath: '/data-deletion',
    title: 'Account & Data Deletion Guide — VIZRA AI Creative Studio',
    description:
      'Step-by-step guide to permanently delete your VIZRA account and workspace data via self-service Settings or manual request, including exact deleted stores and retention limits.',
    isIndexable: false,
    robots: 'noindex, follow',
    ogType: 'website',
    breadcrumbLabel: 'Data Deletion',
    jsonLd: [
      buildBreadcrumbSchema('Data Deletion', '/data-deletion'),
      buildWebPageSchema(
        'Account & Data Deletion Guide — VIZRA AI Creative Studio',
        'Step-by-step guide to permanently delete your VIZRA account and workspace data via self-service Settings or manual request, including exact deleted stores and retention limits.',
        '/data-deletion'
      ),
    ],
    prehydration: {
      eyebrow: 'RIGHT TO ERASURE & SELF-SERVICE PURGE · POLICY V2026-12-06',
      h1: 'Account & Data Deletion Guide',
      lead: 'Effective Date: November 11, 2026 · Updated: December 6, 2026. How to permanently erase your VIZRA Supabase account, Firestore workspace, consent records, server stores, and local browser data.',
      sections: [
        {
          heading: '1. Self-Service Account & Data Erasure (/settings)',
          body: 'Sign in, open /settings, click "Delete Account & Data", type DELETE, and confirm. VIZRA executes DELETE /api/account/data, cascades Firestore profile/project/message/preference deletion, removes the Supabase Authentication account, and clears local browser storage. Manual requests may be submitted via /contact (processed within 30 days).',
        },
        {
          heading: '2. Retained Non-PII Receipt & Third-Party Limitations',
          body: 'Only a non-personal cryptographic deletion receipt hash and timestamp remain in server audit logs. Transient cloud infrastructure logs and third-party browser cookies roll off or can be cleared in browser settings.',
        },
      ],
    },
  },

  // Utility, User-Specific & Private Diagnostic Routes (excluded from sitemap, noindex, nofollow)
  '/ai': {
    canonicalPath: '/ai',
    title: 'Omnia 1.0 AI Workspace — Vizra AI Creative Studio',
    description:
      'Interactive Omnia 1.0 multimodal workspace for conversational reasoning, grounded web research, code synthesis, Lyria 3 music, and 10-stage creative projects.',
    isIndexable: false,
    robots: 'noindex, nofollow',
    ogType: 'website',
    jsonLd: [],
    prehydration: {
      eyebrow: 'OMNIA 1.0 LIVE WORKSPACE · NOINDEX',
      h1: 'Omnia 1.0 AI Creative Workspace',
      lead: 'Private interactive workspace for multimodal reasoning, grounded research, code synthesis, and 10-stage creative projects.',
      sections: [],
    },
  },
  '/history': {
    canonicalPath: '/history',
    title: 'Conversation History — Vizra AI Creative Studio',
    description:
      'Review, search, export, and manage your saved Omnia 1.0 conversation threads and creative sessions.',
    isIndexable: false,
    robots: 'noindex, nofollow',
    ogType: 'website',
    jsonLd: [],
    prehydration: {
      eyebrow: 'SESSION ARCHIVE · NOINDEX',
      h1: 'Saved Conversations',
      lead: 'Private user-specific session archive for managing saved Omnia 1.0 threads.',
      sections: [],
    },
  },
  '/settings': {
    canonicalPath: '/settings',
    title: 'Application Settings — Vizra AI Creative Studio',
    description:
      'Configure your Vizra studio theme, Omnia 1.0 response style, language preferences, local cache, and privacy controls.',
    isIndexable: false,
    robots: 'noindex, nofollow',
    ogType: 'website',
    jsonLd: [],
    prehydration: {
      eyebrow: 'STUDIO PREFERENCES · NOINDEX',
      h1: 'Application Settings',
      lead: 'Private account preferences, response style controls, and data erasure tools.',
      sections: [],
    },
  },
  '/workspace': {
    canonicalPath: '/workspace',
    title: 'Studio Workspace — Vizra AI Studio',
    description:
      'Manage your 10-stage creative projects, uploaded multimodal assets, and D3 credit usage analytics.',
    isIndexable: false,
    robots: 'noindex, nofollow',
    ogType: 'website',
    jsonLd: [],
    prehydration: {
      eyebrow: 'STUDIO WORKSPACE · NOINDEX',
      h1: 'Studio Workspace',
      lead: 'Private user workspace for 10-stage creative projects, usage telemetry, and creative assets.',
      sections: [],
    },
  },
  '/auth/action': {
    canonicalPath: '/auth/action',
    title: 'Account Security Action — VIZRA',
    description: 'Verify your VIZRA email address or reset your workspace password securely.',
    isIndexable: false,
    robots: 'noindex, nofollow',
    ogType: 'website',
    jsonLd: [],
    prehydration: {
      eyebrow: 'VIZRA AUTHENTICATION ACTION · NOINDEX',
      h1: 'Account Security Verification',
      lead: 'Verify your email address or complete your VIZRA password reset.',
      sections: [],
    },
  },
  '/seo-diagnostics': {
    canonicalPath: '/seo-diagnostics',
    title: 'Search & Crawler Diagnostic Console — Vizra Admin',
    description:
      'Restricted administrator diagnostic console for verifying robots.txt, XML sitemaps, HTTP headers, and SSRF security.',
    isIndexable: false,
    robots: 'noindex, nofollow',
    ogType: 'website',
    jsonLd: [],
    prehydration: {
      eyebrow: 'ADMINISTRATOR DIAGNOSTICS · NOINDEX',
      h1: 'Search Indexing & Crawlability Verification',
      lead: 'Restricted administrator console for technical SEO and crawler verification.',
      sections: [],
    },
  },
  ...Object.fromEntries(
    BLOG_POST_SUMMARIES.map((post) => {
      const canonicalPath = `/blog/${post.slug}`;
      const canonicalUrl = `${SITE_ORIGIN}${canonicalPath}`;
      const resolvedTitle = post.seoTitle || `${post.title} — Vizra Blog`;
      return [
        canonicalPath,
        {
          canonicalPath,
          title: resolvedTitle,
          description: post.description,
          isIndexable: true,
          robots: 'index, follow' as const,
          ogType: 'article' as const,
          breadcrumbLabel: post.title,
          jsonLd: [
            {
              '@context': 'https://schema.org',
              '@type': 'BlogPosting',
              headline: post.title,
              description: post.description,
              url: canonicalUrl,
              datePublished: post.publishedAt,
              dateModified: post.updatedAt || post.publishedAt,
            },
          ],
          prehydration: {
            eyebrow: `VIZRA BLOG · ${post.series} · ARTICLE ${String(post.number).padStart(2, '0')} OF ${BLOG_POST_SUMMARIES.length}`,
            h1: post.title,
            lead: post.excerpt,
            sections: [
              {
                heading: post.category,
                body: post.description,
              },
            ],
          },
        } satisfies RouteSeoDefinition,
      ];
    })
  ),
  '/ai-creative-studio': {
    canonicalPath: '/ai-creative-studio',
    title: 'AI Creative Studio for Modern Workflows — VIZRA',
    description:
      'Discover VIZRA, a browser-based AI creative studio uniting Omnia 1.0 chat, verified citations, React/GLSL shaders, visual synthesis, Lyria 3 audio, and 10-stage workflows.',
    isIndexable: false,
    robots: 'noindex, follow',
    ogType: 'website',
    breadcrumbLabel: 'AI Creative Studio',
    jsonLd: [
      buildWebPageSchema(
        'AI Creative Studio for Modern Workflows — VIZRA',
        'Browser-based AI creative studio uniting Omnia 1.0 multimodal reasoning, visual synthesis, React/GLSL code, Lyria 3 audio, and 10-stage project pipelines.',
        '/ai-creative-studio'
      ),
      buildBreadcrumbSchema('AI Creative Studio', '/ai-creative-studio'),
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: 'What makes VIZRA different from a standard AI chatbot?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'VIZRA combines Omnia 1.0 adaptive reasoning modes, live grounded HTTPS citations, 5-file multimodal auditing, React/GLSL code generation, procedural PNG visual concepts, instrumental WAV audio synthesis, and a 10-stage project workspace in one creative studio.',
            },
          },
          {
            '@type': 'Question',
            name: 'Can I use VIZRA AI Creative Studio for free?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Yes. The Creator Free tier ($0/month) includes Omnia 1.0 across Quick, Think, Research, Code, and Analyze modes, file uploads up to 10 MB per file, visual and audio tools, and workspace project tracking.',
            },
          },
          {
            '@type': 'Question',
            name: 'Is AI video generation live in VIZRA right now?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Not yet. VIZRA’s Temporal Video & Scene Synthesis engine is currently in staging. Today, teams use VIZRA for storyboarding, WebGL/GLSL shader prototyping, visual moodboards, and instrumental WAV audio tracks.',
            },
          },
        ],
      },
    ],
    prehydration: {
      eyebrow: 'VIZRA · AI CREATIVE STUDIO',
      h1: 'An AI Creative Studio Built for Real Production Workflows',
      lead: 'VIZRA unites Omnia 1.0 multimodal reasoning, verified Google Search citations, React and GLSL shader coding, procedural visual concepts, Lyria 3 instrumental audio, and 10-stage project workflows in one browser workspace.',
      sections: [
        {
          heading: 'Live Capabilities Inside VIZRA Today',
          body: 'Run creative ideation, multimodal file audits, code synthesis, and instrumental audio without local GPU installation.',
          bullets: [
            'Omnia 1.0 across Quick, Think, Research, Code, and Analyze modes (English, Hindi, Hinglish).',
            'Multimodal auditing for up to 5 PDFs, CSVs, images, or code files per turn.',
            'React, TypeScript, and WebGL/GLSL shader code generation plus procedural PNG concept canvases.',
            'AI Music Studio generating 5–120s downloadable instrumental WAV soundtracks.',
            '10-stage persistent project workflows synced via Firebase when signed in.',
          ],
        },
        {
          heading: 'Transparent Live vs. Staging Boundaries',
          body: 'Creator Free ($0/mo) is active today. Temporal Video & Scene Synthesis and third-party external OAuth connectors remain in staging.',
        },
      ],
    },
  },
  '/ai-workspace-for-creators': {
    canonicalPath: '/ai-workspace-for-creators',
    title: 'AI Workspace for Creators & Multi-Stage Projects — VIZRA',
    description:
      'Replace scattered AI chats with VIZRA’s unified AI workspace for creators: 10-stage project pipelines, 5-file brief audits, 25 MB local RAG, and verified search citations.',
    isIndexable: false,
    robots: 'noindex, follow',
    ogType: 'website',
    breadcrumbLabel: 'AI Workspace for Creators',
    jsonLd: [
      buildWebPageSchema(
        'AI Workspace for Creators & Multi-Stage Projects — VIZRA',
        'Unified AI workspace for creators featuring 10-stage persistent project pipelines, multimodal brief analysis, grounded search citations, and account-isolated Firebase sync.',
        '/ai-workspace-for-creators'
      ),
      buildBreadcrumbSchema('AI Workspace for Creators', '/ai-workspace-for-creators'),
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: 'Are my private workspace projects indexed by search engines?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'No. All authenticated and application routes (/ai, /workspace, /history, /settings) emit X-Robots-Tag: noindex, nofollow headers, are disallowed in robots.txt, and are excluded from XML sitemaps.',
            },
          },
          {
            '@type': 'Question',
            name: 'What file types can creators upload for analysis?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Omnia 1.0 accepts PDFs, CSVs, plain text, code files, and standard image formats (PNG, JPG, WebP) up to 10 MB per file on Free and 15 MB on Pro/Studio tiers. Binary video file uploads are not currently supported.',
            },
          },
        ],
      },
    ],
    prehydration: {
      eyebrow: 'VIZRA · AI WORKSPACE FOR CREATORS',
      h1: 'A Unified AI Workspace for Creators Who Ship Multi-Stage Projects',
      lead: 'Organize briefs, 5-file audits, grounded research, creative code, and 10-stage project pipelines inside one private browser workspace.',
      sections: [
        {
          heading: 'Workspace Architecture Built for Continuity',
          body: 'Stop losing context across disconnected tabs.',
          bullets: [
            '10-stage persistent project lifecycle inside /workspace with searchable /history.',
            'Attach up to 5 PDFs, CSVs, images, or code files per Omnia 1.0 turn.',
            'Local 25 MB browser RAG explorer for style guides and reference documents.',
            'Supabase Authentication + UID-isolated Firestore security rules keep private drafts off search engines.',
          ],
        },
      ],
    },
  },
  '/ai-tools-for-motion-designers': {
    canonicalPath: '/ai-tools-for-motion-designers',
    title: 'AI Tools for Motion Designers & Creative Coders — VIZRA',
    description:
      'Prototype WebGL/GLSL shaders, write beat-synced storyboards, and generate 5–120s WAV scratch soundtracks in VIZRA. Honest staging disclosure on generative video.',
    isIndexable: false,
    robots: 'noindex, follow',
    ogType: 'website',
    breadcrumbLabel: 'AI Tools for Motion Designers',
    jsonLd: [
      buildWebPageSchema(
        'AI Tools for Motion Designers & Creative Coders — VIZRA',
        'AI tools for motion designers and creative coders covering GLSL/WebGL shader prototyping, kinetic concepts, storyboards, and Lyria 3 instrumental WAV audio.',
        '/ai-tools-for-motion-designers'
      ),
      buildBreadcrumbSchema('AI Tools for Motion Designers', '/ai-tools-for-motion-designers'),
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: 'Can VIZRA generate production AI video clips today?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'No. VIZRA’s Temporal Video Engine is currently in staging. Today VIZRA helps motion designers with GLSL/WebGL shader code, React/CSS motion prototypes, shot-list storyboards, procedural PNG concept frames, and downloadable WAV scratch soundtracks.',
            },
          },
          {
            '@type': 'Question',
            name: 'Does the AI Music Studio export usable audio files?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Yes. The Music Studio generates downloadable instrumental WAV audio from 5 to 120 seconds, suitable for timing motion edits and pitch prototypes.',
            },
          },
        ],
      },
    ],
    prehydration: {
      eyebrow: 'VIZRA · AI TOOLS FOR MOTION DESIGNERS',
      h1: 'AI Tools for Motion Designers, Creative Coders & Visual Directors',
      lead: 'Prototype WebGL and GLSL shaders, plan kinetic typography systems, draft paced storyboards, and synthesize instrumental WAV audio beds inside VIZRA.',
      sections: [
        {
          heading: 'Motion Pre-Production & Creative Code Live Today',
          body: 'Speed up concept development alongside After Effects, Blender, or Three.js.',
          bullets: [
            'Omnia 1.0 Code mode for GLSL fragment shaders, WebGL uniforms, and React/CSS choreography.',
            '4 interactive 60fps studio showcase engines in /studio and 3D creative tunnel in /explore.',
            'Lyria 3 & procedural WAV instrumental scratch tracks (5–120s) for rhythmic edits.',
            'Transparent status: Temporal Video & Scene Synthesis is currently in staging.',
          ],
        },
      ],
    },
  },
  '/ai-assistant-for-creative-work': {
    canonicalPath: '/ai-assistant-for-creative-work',
    title: 'AI Assistant for Creative Work — Omnia 1.0 by VIZRA',
    description:
      'Meet Omnia 1.0, an AI assistant for creative and technical work with Quick, Think, Research, Code, and Analyze modes, verified HTTPS citations, and EN/HI/Hinglish fluency.',
    isIndexable: false,
    robots: 'noindex, follow',
    ogType: 'website',
    breadcrumbLabel: 'AI Assistant for Creative Work',
    jsonLd: [
      buildWebPageSchema(
        'AI Assistant for Creative Work — Omnia 1.0 by VIZRA',
        'Omnia 1.0 AI assistant offering Quick, Think, Research, Code, and Analyze modes with verified Google Search citations, 5-file audits, and multilingual English, Hindi, and Hinglish support.',
        '/ai-assistant-for-creative-work'
      ),
      buildBreadcrumbSchema('AI Assistant for Creative Work', '/ai-assistant-for-creative-work'),
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: 'How does Omnia 1.0 prevent fabricated links?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'When using Research mode, Omnia 1.0 invokes live Google Search grounding and extracts verified HTTPS citations into structured source cards rather than guessing URLs from memory.',
            },
          },
          {
            '@type': 'Question',
            name: 'Can I write prompts in Hindi or Hinglish?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Yes. Omnia 1.0 natively understands and responds in English, Hindi, and Hinglish while keeping code snippets, design terms, and technical specifications intact.',
            },
          },
        ],
      },
    ],
    prehydration: {
      eyebrow: 'VIZRA · OMNIA 1.0 ASSISTANT',
      h1: 'Omnia 1.0: An AI Assistant Engineered for Creative and Technical Work',
      lead: 'Switch intentionally between Quick, Think, Research, Code, and Analyze modes with live verified HTTPS citations, 5-file multimodal auditing, and multilingual fluency.',
      sections: [
        {
          heading: 'Five Dedicated Cognitive Modes',
          body: 'Response depth scales proportionally to your prompt complexity.',
          bullets: [
            'Quick & Think modes for fast turnaround or deep multi-step creative reasoning.',
            'Research mode powered by live Google Search grounding with clickable HTTPS citations.',
            'Code & Analyze modes for React/TS/GLSL drafting and 5-file PDF/CSV/image audits.',
            'DeepMind Science Hub (AlphaFold DB, PubChem, PubMed) and English/Hindi/Hinglish fluency.',
          ],
        },
      ],
    },
  },
  '/alternatives': {
    canonicalPath: '/alternatives',
    title: 'VIZRA Alternatives & Creative AI Comparisons (2026)',
    description:
      'Honest, verified 2026 comparisons of VIZRA vs Canva, Runway, Krea AI, and Adobe Express. See pricing, live capabilities, tradeoffs, and which platform fits your workflow.',
    isIndexable: false,
    robots: 'noindex, follow',
    ogType: 'website',
    breadcrumbLabel: 'Alternatives & Comparisons',
    jsonLd: [
      buildWebPageSchema(
        'VIZRA Alternatives & Creative AI Comparisons (2026)',
        'Side-by-side verified comparisons of VIZRA against Canva, Runway, Krea AI, and Adobe Express.',
        '/alternatives'
      ),
      buildBreadcrumbSchema('Alternatives & Comparisons', '/alternatives'),
    ],
    prehydration: {
      eyebrow: 'HONEST PLATFORM COMPARISONS · VERIFIED NOV 2026',
      h1: 'How VIZRA Compares to Leading Creative AI Platforms',
      lead: 'Verified pricing and workflow comparisons between VIZRA, Canva, Runway, Krea AI, and Adobe Express — including where each competitor is stronger today.',
      sections: [
        {
          heading: 'Side-by-Side Platform Overview',
          body: 'Choose the right tool for your actual creative deliverable.',
          bullets: [
            'VIZRA vs Canva: Multimodal AI studio, grounded research & GLSL/React code vs 1.6M+ graphic templates & Brand Kits.',
            'VIZRA vs Runway: Pre-production intelligence, shaders & WAV audio vs live Gen-4.5 generative video (VIZRA Temporal Video is in staging).',
            'VIZRA vs Krea AI: Conversational workspace, 5-file audits & 10-stage projects vs real-time diffusion canvas & custom LoRA training.',
            'Adobe Express ($9.99/mo Premium): Quick branded templates & 200M+ Adobe Stock assets.',
          ],
        },
      ],
    },
  },
  '/vizra-vs-canva': {
    canonicalPath: '/vizra-vs-canva',
    title: 'VIZRA vs Canva (2026): AI Creative Studio vs Templates',
    description:
      'Honest VIZRA vs Canva comparison with verified 2026 pricing ($0 Free, $18/mo Canva Pro), features, tradeoffs, and guidance on when to pick each platform.',
    isIndexable: false,
    robots: 'noindex, follow',
    ogType: 'website',
    breadcrumbLabel: 'VIZRA vs Canva',
    jsonLd: [
      buildWebPageSchema(
        'VIZRA vs Canva (2026): AI Creative Studio vs Templates',
        'Verified 2026 comparison of VIZRA and Canva covering features, pricing, strengths, limitations, and ideal creative use cases.',
        '/vizra-vs-canva'
      ),
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
          { '@type': 'ListItem', position: 2, name: 'Alternatives', item: `${SITE_ORIGIN}/alternatives` },
          { '@type': 'ListItem', position: 3, name: 'VIZRA vs Canva', item: `${SITE_ORIGIN}/vizra-vs-canva` },
        ],
      },
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: 'Is VIZRA a direct drop-in replacement for Canva’s template editor?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'No. VIZRA does not offer a drag-and-drop social template marketplace or print layout editor. VIZRA is an AI creative studio focused on Omnia 1.0 reasoning, grounded research, multimodal file audits, creative coding/shaders, procedural visuals, audio synthesis, and 10-stage workflows.',
            },
          },
          {
            '@type': 'Question',
            name: 'Can I connect my Canva account directly to VIZRA right now?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Not yet. External Canva OAuth integration is currently in staging. Today you can export PNGs or PDFs from Canva and upload them into Omnia 1.0 for layout critique or refinement.',
            },
          },
        ],
      },
    ],
    prehydration: {
      eyebrow: 'HONEST COMPARISON · VERIFIED NOV 2026',
      h1: 'VIZRA vs Canva: Creative AI Studio vs Template Design Suite',
      lead: 'Pick Canva for drag-and-drop templates, Brand Kits, and print/social collateral; pick VIZRA for Omnia 1.0 multimodal reasoning, verified research, React/GLSL code, WAV audio, and 10-stage projects.',
      sections: [
        {
          heading: 'Verified Pricing & Feature Comparison',
          body: 'Canva offers Free ($0), Pro ($18/mo or $180/yr), Business ($25/seat/mo), and Enterprise. VIZRA offers live Creator Free ($0) plus early-access Omnia Pro ($19/mo annual) and VIZRA Studio ($64/mo annual).',
        },
      ],
    },
  },
  '/vizra-vs-runway': {
    canonicalPath: '/vizra-vs-runway',
    title: 'VIZRA vs Runway (2026): Creative Studio vs AI Video',
    description:
      'Transparent VIZRA vs Runway comparison (verified Nov 2026): Runway leads in live Gen-4.5 AI video ($15–$95/mo), while VIZRA leads in unified reasoning, shaders, research & audio.',
    isIndexable: false,
    robots: 'noindex, follow',
    ogType: 'website',
    breadcrumbLabel: 'VIZRA vs Runway',
    jsonLd: [
      buildWebPageSchema(
        'VIZRA vs Runway (2026): Creative Studio vs AI Video',
        'Honest 2026 comparison of VIZRA and Runway covering generative video status, pricing tiers, creative coding, research, and audio workflows.',
        '/vizra-vs-runway'
      ),
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
          { '@type': 'ListItem', position: 2, name: 'Alternatives', item: `${SITE_ORIGIN}/alternatives` },
          { '@type': 'ListItem', position: 3, name: 'VIZRA vs Runway', item: `${SITE_ORIGIN}/vizra-vs-runway` },
        ],
      },
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: 'Does VIZRA generate AI video like Runway Gen-4.5 right now?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'No. VIZRA’s Temporal Video & Scene Synthesis engine is currently in staging and not active in production. Runway is the right choice if you need generative video clips today.',
            },
          },
          {
            '@type': 'Question',
            name: 'Can motion and film teams use VIZRA alongside Runway?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Yes. Teams use VIZRA for research, shot lists, structured prompt engineering, styleframe critique, GLSL shaders, and instrumental WAV scratch tracks before rendering video shots.',
            },
          },
        ],
      },
    ],
    prehydration: {
      eyebrow: 'HONEST COMPARISON · VERIFIED NOV 2026',
      h1: 'VIZRA vs Runway: Multimodal Creative Studio vs Generative Video Suite',
      lead: 'Choose Runway today for production AI video (Gen-4.5, 4K upscaling, ProRes/HDR); choose VIZRA for pre-production intelligence, grounded research, WebGL/GLSL shaders, WAV audio, and 10-stage workspaces.',
      sections: [
        {
          heading: 'Transparent Video Status & Pricing',
          body: 'Runway offers Free (125 one-time credits), Standard ($15/mo), Pro ($35/mo), Max ($95/mo), and Team ($69/seat/mo). VIZRA’s Temporal Video Engine is currently in staging while Omnia 1.0, shaders, research, and audio are live on Creator Free ($0).',
        },
      ],
    },
  },
  '/vizra-vs-krea-ai': {
    canonicalPath: '/vizra-vs-krea-ai',
    title: 'VIZRA vs Krea AI (2026): Workspace vs Real-Time Canvas',
    description:
      'Compare VIZRA vs Krea AI with verified 2026 pricing (~$9–$105/mo Krea compute units) and honest tradeoffs between real-time LoRA painting and VIZRA’s multimodal creative studio.',
    isIndexable: false,
    robots: 'noindex, follow',
    ogType: 'website',
    breadcrumbLabel: 'VIZRA vs Krea AI',
    jsonLd: [
      buildWebPageSchema(
        'VIZRA vs Krea AI (2026): Workspace vs Real-Time Canvas',
        'Verified 2026 comparison of VIZRA and Krea AI across real-time image generation, LoRA training, conversational AI, research citations, code/shaders, and pricing.',
        '/vizra-vs-krea-ai'
      ),
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
          { '@type': 'ListItem', position: 2, name: 'Alternatives', item: `${SITE_ORIGIN}/alternatives` },
          { '@type': 'ListItem', position: 3, name: 'VIZRA vs Krea AI', item: `${SITE_ORIGIN}/vizra-vs-krea-ai` },
        ],
      },
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: 'Does VIZRA support custom LoRA model training like Krea AI?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'No. VIZRA does not offer custom diffusion LoRA fine-tuning. Instead, VIZRA focuses on Omnia 1.0 multimodal reasoning, procedural concept canvases, React/GLSL shader coding, local 25 MB RAG style guides, and instrumental audio.',
            },
          },
          {
            '@type': 'Question',
            name: 'Are my VIZRA Creator Free projects published to a public gallery?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'No. Signed-in VIZRA conversations and workspace projects are private to your Firebase user account and are not published to a public feed.',
            },
          },
        ],
      },
    ],
    prehydration: {
      eyebrow: 'HONEST COMPARISON · VERIFIED NOV 2026',
      h1: 'VIZRA vs Krea AI: Unified Creative Workspace vs Real-Time Visual Canvas',
      lead: 'Pick Krea AI for real-time diffusion painting, upscaling, and custom LoRA training; pick VIZRA for Omnia 1.0 reasoning, grounded citations, 5-file audits, GLSL/React code, audio, and 10-stage pipelines.',
      sections: [
        {
          heading: 'Verified Pricing & Tradeoffs',
          body: 'Krea AI offers Free (100 daily units, non-commercial/public), Basic (~$9/mo), Pro (~$35/mo), Max (~$105/mo), and Business (~$200/mo). VIZRA Creator Free ($0) keeps signed-in projects private with live reasoning, code, research, and audio.',
        },
      ],
    },
  },
  '/free-ai-prompt-optimizer': {
    canonicalPath: '/free-ai-prompt-optimizer',
    title: 'Free AI Prompt Optimizer for Creators (No Sign-Up) — VIZRA',
    description:
      'Optimize creative AI prompts free with zero sign-up. Structure motion design, art direction, GLSL shader, storyboard, research, and Lyria 3 music prompts with instant copy.',
    isIndexable: true,
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbLabel: 'Free AI Prompt Optimizer',
    jsonLd: [
      buildWebPageSchema(
        'Free AI Prompt Optimizer for Creators (No Sign-Up) — VIZRA',
        'Standalone zero-registration AI prompt optimizer for motion design, visual art direction, WebGL/GLSL coding, storyboarding, brand systems, grounded research, and AI music.',
        '/free-ai-prompt-optimizer'
      ),
      {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: 'VIZRA Free AI Prompt Optimizer',
        url: `${SITE_ORIGIN}/free-ai-prompt-optimizer`,
        applicationCategory: 'DesignApplication',
        operatingSystem: 'Web Browser',
        isAccessibleForFree: true,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
        description:
          'Browser-based creative AI prompt optimizer with 7 studio presets, deterministic 6-point structural rubric audit, instant copy, and one-click Omnia 1.0 handoff.',
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
          { '@type': 'ListItem', position: 2, name: 'Tools', item: `${SITE_ORIGIN}/tools` },
          {
            '@type': 'ListItem',
            position: 3,
            name: 'Free AI Prompt Optimizer',
            item: `${SITE_ORIGIN}/free-ai-prompt-optimizer`,
          },
        ],
      },
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: PROMPT_OPTIMIZER_FAQS.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: faq.answer,
          },
        })),
      },
    ],
    prehydration: {
      eyebrow: 'FREE CREATIVE UTILITY · NO REGISTRATION REQUIRED',
      h1: 'Free AI Prompt Optimizer for Creative Workflows',
      lead: 'Turn rough creative ideas into structured, production-ready prompts for motion design, art direction, WebGL/GLSL shaders, storyboards, brand systems, grounded research, and AI music — directly in your browser with zero registration or API keys.',
      sections: [
        {
          heading: 'How the 6-Point Structural Rubric Works',
          body: 'Vague single-line prompts force AI models to guess your aesthetic direction, technical boundaries, and deliverable layout. Whenever you optimize a draft, the browser-local VIZRA engine audits six verifiable prompt components and supplies any missing blocks deterministically:',
          bullets: PROMPT_OPTIMIZER_RUBRIC_GUIDE.map(
            (item) =>
              `**${item.step}. ${item.title}**: ${item.whatItChecks} ${item.whyItMatters} Auto-fill behavior: ${item.autoFillBehavior}`
          ),
        },
        {
          heading: 'When to Use Each of the 7 Creative Presets',
          body: 'Choose the creative discipline that matches your output so the optimizer anchors domain terminology, unit specs, and deliverable checklists accurately:',
          table: {
            caption: 'VIZRA Prompt Optimizer — 7 Discipline Presets & Deliverable Shapes',
            headers: ['Preset', 'Best Used For', 'Deliverable Structure', 'Suggested Mode'],
            rows: PROMPT_OPTIMIZER_PRESET_GUIDES.map((g) => [
              g.name,
              g.bestFor,
              g.deliverableShape,
              g.recommendedMode,
            ]),
          },
        },
        ...PROMPT_OPTIMIZER_EXAMPLES.map((ex, idx) => ({
          heading: `Example ${idx + 1}: ${ex.discipline} (${ex.presetName})`,
          body: `${ex.afterSummary} **Before (Rough One-Liner):** "${ex.beforePrompt}"`,
          bullets: ex.keyUpgrades.slice(),
          blocks: [
            {
              type: 'code' as const,
              language: 'text',
              code: ex.afterPrompt,
              caption: `After — Structured ${ex.discipline} prompt generated with the VIZRA 6-Point Rubric`,
            },
          ],
        })),
        {
          heading: 'Frequently Asked Questions About the AI Prompt Optimizer',
          body: 'Practical answers on privacy, compatibility, detail depths, and deterministic rubric scoring:',
          faqs: PROMPT_OPTIMIZER_FAQS.map((f) => ({ q: f.question, a: f.answer })),
        },
      ],
    },
  },
};

const NOT_FOUND_DEFINITION: Omit<RouteSeoDefinition, 'canonicalPath'> = {
  title: '404 Page Not Found — Vizra AI Creative Studio',
  description:
    'The requested route could not be found on the Vizra AI Creative Studio platform.',
  isIndexable: false,
  robots: 'noindex, nofollow',
  ogType: 'website',
  jsonLd: [],
  prehydration: {
    eyebrow: 'HTTP 404 · ROUTE NOT FOUND',
    h1: 'This route does not exist in the Vizra workspace.',
    lead: 'The requested URL could not be resolved. Return to the Vizra homepage or browse our public documentation.',
    sections: [],
  },
};

export function normalizePathname(rawPathname: string): string {
  const withoutQuery = (rawPathname || '/').split('?')[0].split('#')[0].trim();
  if (!withoutQuery || withoutQuery === '/') return '/';
  const withLeadingSlash = withoutQuery.startsWith('/')
    ? withoutQuery
    : `/${withoutQuery}`;
  return withLeadingSlash.length > 1 && withLeadingSlash.endsWith('/')
    ? withLeadingSlash.slice(0, -1)
    : withLeadingSlash;
}

const DEFAULT_FALLBACK_META_DESCRIPTION =
  'Explore practical AI, machine learning, hardware, and cybersecurity technical guides on the VIZRA Blog.';

/**
 * Ensures any meta description stays concise (25–155 chars by default, strictly <= 160)
 * and never ends with truncation ellipses ("..." or "…").
 */
export function formatSeoMetaDescription(
  rawDescription: string,
  maxLength = 155
): string {
  const limit = Math.max(60, Math.min(160, maxLength));
  let clean = (rawDescription || '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/(?:\u2026|\.{2,})\s*$/g, '')
    .trim();

  if (clean.length < 25) {
    return DEFAULT_FALLBACK_META_DESCRIPTION;
  }

  if (clean.length <= limit) {
    return clean;
  }

  // Prefer trimming cleanly at the end of a complete sentence within the limit
  const head = clean.slice(0, limit);
  const lastSentenceEnd = Math.max(
    head.lastIndexOf('. '),
    head.lastIndexOf('! '),
    head.lastIndexOf('? ')
  );
  if (lastSentenceEnd >= 60) {
    return head.slice(0, lastSentenceEnd + 1).trim();
  }

  // Otherwise trim to the last complete word boundary and end with a clean period (no ellipses)
  const wordBudget = head.slice(0, limit - 1);
  const lastSpace = wordBudget.lastIndexOf(' ');
  const trimmed = (lastSpace >= 40 ? wordBudget.slice(0, lastSpace) : wordBudget)
    .replace(/[,;:\-–—\s]+$/g, '')
    .replace(/(?:\u2026|\.{2,})$/g, '')
    .trim();

  if (trimmed.length < 25) {
    return DEFAULT_FALLBACK_META_DESCRIPTION;
  }
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

export interface SeoOverrides {
  title?: string;
  description?: string;
  canonicalPath?: string | null;
  noindex?: boolean;
  htmlLang?: string;
  htmlDir?: 'ltr' | 'rtl';
  ogLocale?: string;
  ogLocaleAlternates?: string[];
  hreflangAlternates?: HreflangAlternateLink[];
  robotsOverride?: 'index, follow' | 'noindex, follow' | 'noindex, nofollow';
}

/**
 * Builds a complete multilingual RouteSeoPayload for a published blog post in any of the 105 languages.
 * Enforces self-referencing canonicals, reciprocal hreflang + x-default, og:locale:alternate,
 * JSON-LD inLanguage, and automatic `noindex, follow` if the translation is incomplete/fallback.
 */
export function buildLocalizedBlogArticleSeoPayload(params: {
  post: BlogPost | BlogPostSummary;
  requestedLanguageCode: string;
  isTranslatedAndPublished: boolean;
  publishedLanguageCodes: string[];
}): RouteSeoPayload {
  const { post, requestedLanguageCode, isTranslatedAndPublished, publishedLanguageCodes } = params;
  const langMeta = getBlogLanguage(requestedLanguageCode) || getBlogLanguage(DEFAULT_BLOG_LANGUAGE)!;
  const isDefaultLang = langMeta.code === DEFAULT_BLOG_LANGUAGE;
  const routePath = getLocalizedBlogPath(langMeta.code, post.slug);
  const defaultArticleUrl = `${SITE_ORIGIN}/blog/${post.slug}`;
  const canonicalUrl = `${SITE_ORIGIN}${routePath}`;
  const articleOg = resolveBlogArticleOgImage(post);
  const articleOgImage = articleOg.url;
  const resolvedTitle = post.seoTitle || `${post.title} — Vizra Blog`;
  const resolvedDescription = formatSeoMetaDescription(post.description, 155);

  const isIndexable = isDefaultLang || isTranslatedAndPublished;
  const robots: 'index, follow' | 'noindex, follow' = isIndexable
    ? 'index, follow'
    : 'noindex, follow';

  // Emit hreflang ONLY for verified completed & published language versions + x-default
  const uniquePublished = Array.from(new Set([DEFAULT_BLOG_LANGUAGE, ...publishedLanguageCodes]));
  const hreflangAlternates: HreflangAlternateLink[] = [
    { hreflang: 'x-default', href: defaultArticleUrl },
  ];
  const ogLocaleAlternates: string[] = [];

  for (const code of uniquePublished) {
    const meta = getBlogLanguage(code);
    if (!meta) continue;
    hreflangAlternates.push({
      hreflang: meta.bcp47,
      href: `${SITE_ORIGIN}${getLocalizedBlogPath(meta.code, post.slug)}`,
    });
    if (meta.code !== langMeta.code && !ogLocaleAlternates.includes(meta.ogLocale)) {
      ogLocaleAlternates.push(meta.ogLocale);
    }
  }

  const keyTakeaways = 'keyTakeaways' in post ? post.keyTakeaways : [];
  const sections = 'sections' in post ? post.sections : [];
  const faqs = 'faqs' in post ? post.faqs : [];
  const sources = 'sources' in post ? post.sources : [];

  const authorKey = post.author.toLowerCase().includes('anish') ? 'anish' : 'aditya';
  const authorProfile = VIZRA_HUMAN_EDITORS[authorKey];
  const reviewerProfile = VIZRA_HUMAN_EDITORS[authorKey === 'aditya' ? 'anish' : 'aditya'];

  const blogHubUrl = `${SITE_ORIGIN}${getLocalizedBlogPath(langMeta.code)}`;
  const editorialCategory = getArticleEditorialCategory(post);
  const categoryUrl = `${SITE_ORIGIN}/blog/category/${editorialCategory.slug}`;

  // Resolve 3–4 related articles for prerendered "Related Reading" block
  const candidateRelatedSlugs = Array.from(
    new Set([
      ...('internalLinks' in post
        ? post.internalLinks.map((l) => l.href.replace(/^\/blog\//, ''))
        : []),
      ...('relatedSlugs' in post ? post.relatedSlugs : []),
      ...getArticlesForCategory(getPublishedBlogSummaries(), editorialCategory.slug).map((p) => p.slug),
    ])
  ).filter((s) => s !== post.slug);

  const relatedArticles = candidateRelatedSlugs
    .map((s) => getPublishedBlogSummary(s))
    .filter((p): p is BlogPostSummary => Boolean(p))
    .slice(0, 4);

  const prehydrationSections: RoutePrehydrationSection[] = [
    {
      heading: 'Author & Technical Review',
      body: `Written by [${authorProfile.name}](/authors/${authorProfile.slug}) (${post.authorRole || authorProfile.shortCredential}) · Technical accuracy review by [${reviewerProfile.name}](/authors/${reviewerProfile.slug}) · Filed under [${editorialCategory.name}](/blog/category/${editorialCategory.slug}) · Published ${post.publishedAt}${post.updatedAt && post.updatedAt !== post.publishedAt ? ` · Updated ${post.updatedAt}` : ''}.`,
    },
  ];
  if (keyTakeaways.length > 0) {
    prehydrationSections.push({
      heading: 'Key Takeaways',
      body: '',
      bullets: keyTakeaways,
    });
  }
  for (const sec of sections) {
    prehydrationSections.push({
      heading: sec.heading,
      body: '',
      level: sec.level,
      blocks: sec.blocks,
    });
  }
  if (faqs.length > 0) {
    prehydrationSections.push({
      heading: 'Frequently Asked Questions',
      body: '',
      faqs: faqs.map((f) => ({ q: f.question, a: f.answer })),
    });
  }
  if (sources.length > 0) {
    prehydrationSections.push({
      heading: 'Primary Sources',
      body: '',
      sourceLinks: sources.map((s) => ({
        id: s.id,
        label: `[${s.id}] ${s.title}${s.venue ? ` — ${s.venue}` : ''}`,
        url: s.url,
      })),
    });
  }
  if (relatedArticles.length > 0) {
    prehydrationSections.push({
      heading: 'Related Reading',
      body: `Continue exploring related technical guides from VIZRA’s ${editorialCategory.name} library:`,
      articleLinks: relatedArticles.map((rel) => ({
        href: `/blog/${rel.slug}`,
        title: rel.title,
        category: getArticleEditorialCategory(rel).name,
        date: rel.publishedAt,
        excerpt: rel.excerpt,
      })),
    });
  }

  const articleJsonLd: Record<string, unknown>[] = [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
        { '@type': 'ListItem', position: 2, name: 'Blog', item: blogHubUrl },
        { '@type': 'ListItem', position: 3, name: editorialCategory.name, item: categoryUrl },
        { '@type': 'ListItem', position: 4, name: post.title, item: canonicalUrl },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: post.title,
      description: resolvedDescription,
      inLanguage: isIndexable ? langMeta.bcp47 : 'en',
      image: articleOgImage,
      datePublished: post.publishedAt,
      dateModified: post.updatedAt || post.publishedAt,
      url: canonicalUrl,
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': canonicalUrl,
      },
      articleSection: editorialCategory.name,
      keywords: [post.primaryKeyword, ...post.secondaryKeywords].join(', '),
      author: {
        '@type': 'Person',
        name: authorProfile.name,
        url: `${SITE_ORIGIN}/authors/${authorProfile.slug}`,
        jobTitle: authorProfile.designation,
        worksFor: {
          '@id': `${SITE_ORIGIN}/#organization`,
        },
      },
      reviewedBy: {
        '@type': 'Person',
        name: reviewerProfile.name,
        url: `${SITE_ORIGIN}/authors/${reviewerProfile.slug}`,
      },
      publishingPrinciples: `${SITE_ORIGIN}/editorial-policy`,
      publisher: {
        '@type': 'Organization',
        '@id': `${SITE_ORIGIN}/#organization`,
        name: 'VIZRA',
        url: `${SITE_ORIGIN}/`,
        logo: {
          '@type': 'ImageObject',
          url: BRAND_LOGO_URL,
          width: 512,
          height: 512,
        },
      },
    },
  ];

  if (faqs.length > 0) {
    articleJsonLd.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      inLanguage: isIndexable ? langMeta.bcp47 : 'en',
      mainEntity: faqs.map((faq) => ({
        '@type': 'Question',
        name: formatFaqPlainTextForJsonLd(faq.question),
        acceptedAnswer: {
          '@type': 'Answer',
          text: formatFaqPlainTextForJsonLd(faq.answer),
        },
      })),
    });
  }

  return {
    requestedPath: routePath,
    canonicalPath: isIndexable ? routePath : `/blog/${post.slug}`,
    canonicalUrl: isIndexable ? canonicalUrl : defaultArticleUrl,
    httpStatus: 200,
    isIndexable,
    includeSocialPreview: true,
    robots,
    xRobotsTag: robots,
    htmlLang: isIndexable ? langMeta.bcp47 : 'en',
    htmlDir: isIndexable ? langMeta.dir : 'ltr',
    hreflangAlternates,
    ogLocaleAlternates: ogLocaleAlternates.slice(0, 20),
    title: resolvedTitle,
    description: resolvedDescription,
    ogTitle: resolvedTitle,
    ogDescription: resolvedDescription,
    ogType: 'article',
    ogUrl: isIndexable ? canonicalUrl : defaultArticleUrl,
    ogImage: articleOg.url,
    ogImageWidth: articleOg.width,
    ogImageHeight: articleOg.height,
    ogImageAlt: articleOg.alt,
    ogSiteName: SITE_NAME,
    ogLocale: isIndexable ? langMeta.ogLocale : 'en_US',
    articlePublishedTime: post.publishedAt || null,
    articleModifiedTime: post.updatedAt || post.publishedAt || null,
    articleAuthor: post.author || null,
    articleSection: post.category || null,
    twitterCard: 'summary_large_image',
    twitterTitle: resolvedTitle,
    twitterDescription: resolvedDescription,
    twitterImage: articleOg.url,
    twitterImageAlt: articleOg.alt,
    jsonLd: articleJsonLd,
    prehydration: {
      eyebrow: `VIZRA BLOG · ${langMeta.nativeName} (${langMeta.bcp47}) · ${post.series}`,
      h1: post.title,
      lead: post.excerpt,
      sections: prehydrationSections,
    },
  };
}

/**
 * Resolves the complete, deterministic SEO payload for any route path.
 */
export function resolveRouteSeoPayload(
  rawPathname: string,
  overrides?: SeoOverrides
): RouteSeoPayload {
  const normalizedPath = normalizePathname(rawPathname);
  const redirectTarget = REDIRECT_ALIASES[normalizedPath];
  const effectivePath = redirectTarget || normalizedPath;

  if (effectivePath === '/admin/translations' || effectivePath === '/admin/knowledge') {
    const isKnowledgeAdmin = effectivePath === '/admin/knowledge';
    const title =
      overrides?.title ||
      (isKnowledgeAdmin
        ? 'AI Knowledge & Model Intelligence Console — VIZRA Admin'
        : 'Multilingual Blog Publishing Dashboard — VIZRA Admin');
    const description =
      overrides?.description ||
      (isKnowledgeAdmin
        ? 'Internal VIZRA knowledge database, AI model catalog synchronization, achievement governance, and AEO/GEO publishing console.'
        : 'Internal multilingual blog translation queue, editorial governance, and 105-language publishing console.');
    return {
      requestedPath: normalizedPath,
      canonicalPath: null,
      canonicalUrl: null,
      httpStatus: 200,
      isIndexable: false,
      includeSocialPreview: false,
      robots: 'noindex, nofollow',
      xRobotsTag: 'noindex, nofollow',
      htmlLang: 'en',
      htmlDir: 'ltr',
      title,
      description,
      ogTitle: null,
      ogDescription: null,
      ogType: null,
      ogUrl: null,
      ogImage: null,
      ogImageWidth: null,
      ogImageHeight: null,
      ogImageAlt: null,
      ogSiteName: null,
      ogLocale: null,
      twitterCard: null,
      twitterTitle: null,
      twitterDescription: null,
      twitterImage: null,
      twitterImageAlt: null,
      jsonLd: [],
      prehydration: {
        eyebrow: isKnowledgeAdmin
          ? 'VIZRA ADMIN · AI KNOWLEDGE INFRASTRUCTURE'
          : 'VIZRA ADMIN · MULTILINGUAL PUBLISHING',
        h1: isKnowledgeAdmin
          ? 'Global AI Knowledge & Model Intelligence Console'
          : 'Multilingual Blog Translation Dashboard',
        lead: isKnowledgeAdmin
          ? 'Administrator authentication is required to manage VIZRA knowledge records, milestones, and AI model catalogs.'
          : 'Administrator authentication is required to manage the 105-language translation pipeline.',
        sections: [],
      },
    };
  }

  if (effectivePath.startsWith('/blog/')) {
    const parsedBlog = parseBlogRoutePath(effectivePath);

    // 1. Localized blog index: /blog/:lang (non-English)
    if (parsedBlog.isBlogRoute && parsedBlog.isExplicitLanguageRoute && !parsedBlog.slug) {
      const langMeta = getBlogLanguage(parsedBlog.languageCode);
      if (langMeta) {
        if (langMeta.code === DEFAULT_BLOG_LANGUAGE) {
          // /blog/en canonicalizes to /blog
          return resolveRouteSeoPayload('/blog', overrides);
        }
        const canonicalPath = `/blog/${langMeta.code}`;
        const canonicalUrl = `${SITE_ORIGIN}${canonicalPath}`;
        const title =
          overrides?.title ||
          `VIZRA Blog (${langMeta.nativeName} · ${langMeta.englishName}) — AI & Machine Learning Monographs`;
        const description =
          overrides?.description ||
          `Read VIZRA's fact-checked AI, machine learning, and generative AI technical monographs localized into ${langMeta.englishName} (${langMeta.nativeName}).`;
        const isIndexable = overrides?.noindex === true ? false : true;
        const robots = overrides?.robotsOverride || (isIndexable ? 'index, follow' : 'noindex, follow');

        const blogIndexOg = resolveRouteOgImage('/blog', title);

        return {
          requestedPath: normalizedPath,
          canonicalPath,
          canonicalUrl,
          httpStatus: 200,
          isIndexable,
          includeSocialPreview: true,
          robots,
          xRobotsTag: robots,
          htmlLang: overrides?.htmlLang || langMeta.bcp47,
          htmlDir: overrides?.htmlDir || langMeta.dir,
          hreflangAlternates: overrides?.hreflangAlternates || [
            { hreflang: 'x-default', href: `${SITE_ORIGIN}/blog` },
            { hreflang: 'en', href: `${SITE_ORIGIN}/blog` },
            { hreflang: langMeta.bcp47, href: canonicalUrl },
          ],
          ogLocaleAlternates: overrides?.ogLocaleAlternates || ['en_US'],
          title,
          description,
          ogTitle: title,
          ogDescription: description,
          ogType: 'website',
          ogUrl: canonicalUrl,
          ogImage: blogIndexOg.url,
          ogImageWidth: blogIndexOg.width,
          ogImageHeight: blogIndexOg.height,
          ogImageAlt: blogIndexOg.alt,
          ogSiteName: SITE_NAME,
          ogLocale: overrides?.ogLocale || langMeta.ogLocale,
          articlePublishedTime: null,
          articleModifiedTime: null,
          articleAuthor: null,
          articleSection: null,
          twitterCard: 'summary_large_image',
          twitterTitle: title,
          twitterDescription: description,
          twitterImage: blogIndexOg.url,
          twitterImageAlt: blogIndexOg.alt,
          jsonLd: [
            buildBreadcrumbSchema(`Blog (${langMeta.nativeName})`, canonicalPath),
            {
              '@context': 'https://schema.org',
              '@type': 'Blog',
              name: title,
              url: canonicalUrl,
              inLanguage: langMeta.bcp47,
              description,
              publisher: { '@id': `${SITE_ORIGIN}/#organization` },
            },
          ],
          prehydration: {
            eyebrow: `VIZRA GLOBAL BLOG · ${langMeta.nativeName} (${langMeta.bcp47})`,
            h1: `VIZRA AI Research & Technical Blog — ${langMeta.nativeName}`,
            lead: description,
            sections: [],
          },
        };
      }
    }

    // 2. English or localized article: /blog/:slug or /blog/:lang/:slug
    if (parsedBlog.isBlogRoute && parsedBlog.slug) {
      const publishedPost = getPublishedBlogSummary(parsedBlog.slug);
      if (publishedPost) {
        const isDefault = parsedBlog.languageCode === DEFAULT_BLOG_LANGUAGE;
        const basePayload = buildLocalizedBlogArticleSeoPayload({
          post: publishedPost,
          requestedLanguageCode: parsedBlog.languageCode,
          // Default static resolution treats non-English as noindex until hydrated/verified by live store
          isTranslatedAndPublished: isDefault,
          publishedLanguageCodes: [DEFAULT_BLOG_LANGUAGE],
        });

        if (overrides) {
          const isIndexable =
            overrides.noindex === true
              ? false
              : overrides.noindex === false
              ? true
              : basePayload.isIndexable;
          const robots =
            overrides.robotsOverride ||
            (isIndexable ? 'index, follow' : 'noindex, follow');
          const canonicalPath =
            overrides.canonicalPath === undefined
              ? basePayload.canonicalPath
              : overrides.canonicalPath;
          const canonicalUrl = canonicalPath ? `${SITE_ORIGIN}${canonicalPath}` : null;
          return {
            ...basePayload,
            title: overrides.title || basePayload.title,
            description: overrides.description || basePayload.description,
            ogTitle: overrides.title || basePayload.ogTitle,
            ogDescription: overrides.description || basePayload.ogDescription,
            twitterTitle: overrides.title || basePayload.twitterTitle,
            twitterDescription: overrides.description || basePayload.twitterDescription,
            canonicalPath,
            canonicalUrl,
            ogUrl: canonicalUrl,
            isIndexable,
            robots,
            xRobotsTag: robots,
            htmlLang: overrides.htmlLang || basePayload.htmlLang,
            htmlDir: overrides.htmlDir || basePayload.htmlDir,
            ogLocale: overrides.ogLocale || basePayload.ogLocale,
            ogLocaleAlternates: overrides.ogLocaleAlternates || basePayload.ogLocaleAlternates,
            hreflangAlternates: overrides.hreflangAlternates || basePayload.hreflangAlternates,
          };
        }
        return basePayload;
      }
    }
  }

  const matchedDef = ROUTE_DEFINITIONS[effectivePath];

  if (!matchedDef) {
    // Unknown 404 Route — must never receive a self-referencing canonical or misleading homepage social preview
    const title = overrides?.title || NOT_FOUND_DEFINITION.title;
    const description =
      overrides?.description || NOT_FOUND_DEFINITION.description;

    return {
      requestedPath: normalizedPath,
      canonicalPath: null,
      canonicalUrl: null,
      httpStatus: 404,
      isIndexable: false,
      includeSocialPreview: false,
      robots: 'noindex, nofollow',
      xRobotsTag: 'noindex, nofollow',
      title,
      description,
      ogTitle: null,
      ogDescription: null,
      ogType: null,
      ogUrl: null,
      ogImage: null,
      ogImageWidth: null,
      ogImageHeight: null,
      ogImageAlt: null,
      ogSiteName: null,
      ogLocale: null,
      twitterCard: null,
      twitterTitle: null,
      twitterDescription: null,
      twitterImage: null,
      twitterImageAlt: null,
      jsonLd: [],
      prehydration: NOT_FOUND_DEFINITION.prehydration,
    };
  }

  const title = overrides?.title || matchedDef.title;
  const description = overrides?.description || matchedDef.description;
  const isIndexable =
    overrides?.noindex === true ? false : matchedDef.isIndexable;
  const robots: 'index, follow' | 'noindex, follow' | 'noindex, nofollow' =
    overrides?.robotsOverride ||
    (overrides?.noindex === true
      ? matchedDef.robots === 'noindex, follow'
        ? 'noindex, follow'
        : 'noindex, nofollow'
      : matchedDef.robots);

  const resolvedCanonicalPath =
    overrides?.canonicalPath === null
      ? null
      : overrides?.canonicalPath || matchedDef.canonicalPath;

  const canonicalUrl =
    resolvedCanonicalPath !== null
      ? `${SITE_ORIGIN}${resolvedCanonicalPath === '/' ? '/' : resolvedCanonicalPath}`
      : null;

  // Exclude private, utility, diagnostic (`noindex, nofollow`) routes from public social preview cards,
  // while keeping social previews and JSON-LD intact for live public `noindex, follow` pages.
  const isPrivateOrUtility = robots === 'noindex, nofollow';
  const includeSocialPreview = !isPrivateOrUtility && canonicalUrl !== null;
  const pageOg = includeSocialPreview
    ? resolveRouteOgImage(resolvedCanonicalPath || effectivePath, title)
    : null;

  return {
    requestedPath: normalizedPath,
    canonicalPath: resolvedCanonicalPath,
    canonicalUrl,
    httpStatus: redirectTarget ? 301 : 200,
    redirectTo: redirectTarget,
    isIndexable,
    includeSocialPreview,
    robots,
    xRobotsTag: robots,
    title,
    description,
    ogTitle: includeSocialPreview ? title : null,
    ogDescription: includeSocialPreview ? description : null,
    ogType: includeSocialPreview ? matchedDef.ogType : null,
    ogUrl: includeSocialPreview ? canonicalUrl : null,
    ogImage: pageOg ? pageOg.url : null,
    ogImageWidth: pageOg ? pageOg.width : null,
    ogImageHeight: pageOg ? pageOg.height : null,
    ogImageAlt: pageOg ? pageOg.alt : null,
    ogSiteName: includeSocialPreview ? SITE_NAME : null,
    ogLocale: includeSocialPreview ? 'en_US' : null,
    articlePublishedTime: null,
    articleModifiedTime: null,
    articleAuthor: null,
    articleSection: null,
    twitterCard: includeSocialPreview ? 'summary_large_image' : null,
    twitterTitle: includeSocialPreview ? title : null,
    twitterDescription: includeSocialPreview ? description : null,
    twitterImage: pageOg ? pageOg.url : null,
    twitterImageAlt: pageOg ? pageOg.alt : null,
    jsonLd: !isPrivateOrUtility ? matchedDef.jsonLd : [],
    prehydration: matchedDef.prehydration,
  };
}

/**
 * Updates browser DOM <head> metadata deterministically without duplicates or stale tags.
 */
export function applySeoToDocument(payload: RouteSeoPayload): void {
  if (typeof document === 'undefined') return;

  // Synchronize <html lang="..." dir="..."> deterministically
  if (document.documentElement) {
    document.documentElement.setAttribute('lang', payload.htmlLang || 'en');
    document.documentElement.setAttribute('dir', payload.htmlDir || 'ltr');
  }

  document.title = payload.title;

  const upsertMeta = (
    attrName: 'name' | 'property',
    attrValue: string,
    content: string | null
  ) => {
    const selector = `meta[${attrName}="${attrValue}"]`;
    const matches = Array.from(document.head.querySelectorAll(selector));

    if (content === null) {
      matches.forEach((el) => el.remove());
      return;
    }

    if (matches.length > 0) {
      matches[0].setAttribute('content', content);
      for (let i = 1; i < matches.length; i++) {
        matches[i].remove();
      }
    } else {
      const meta = document.createElement('meta');
      meta.setAttribute(attrName, attrValue);
      meta.setAttribute('content', content);
      document.head.appendChild(meta);
    }
  };

  const cleanMetaDesc = formatSeoMetaDescription(payload.description, 160);
  upsertMeta('name', 'description', cleanMetaDesc);
  upsertMeta('name', 'robots', payload.robots);
  upsertMeta('name', 'googlebot', payload.robots);

  upsertMeta('property', 'og:title', payload.ogTitle);
  upsertMeta(
    'property',
    'og:description',
    payload.ogDescription ? formatSeoMetaDescription(payload.ogDescription, 160) : null
  );
  upsertMeta('property', 'og:type', payload.ogType);
  upsertMeta('property', 'og:url', payload.ogUrl);
  upsertMeta('property', 'og:image', payload.ogImage);
  upsertMeta('property', 'og:image:width', payload.ogImageWidth);
  upsertMeta('property', 'og:image:height', payload.ogImageHeight);
  upsertMeta('property', 'og:image:alt', payload.ogImageAlt);
  upsertMeta('property', 'og:site_name', payload.ogSiteName);
  upsertMeta('property', 'og:locale', payload.ogLocale);

  // Sync article:* Open Graph tags cleanly (emit only for article routes; strip on all other routes)
  const isArticleOg = payload.includeSocialPreview && payload.ogType === 'article';
  upsertMeta(
    'property',
    'article:published_time',
    isArticleOg ? payload.articlePublishedTime ?? null : null
  );
  upsertMeta(
    'property',
    'article:modified_time',
    isArticleOg ? payload.articleModifiedTime ?? null : null
  );
  upsertMeta(
    'property',
    'article:author',
    isArticleOg ? payload.articleAuthor ?? null : null
  );
  upsertMeta(
    'property',
    'article:section',
    isArticleOg ? payload.articleSection ?? null : null
  );

  // Sync og:locale:alternate tags cleanly
  Array.from(document.head.querySelectorAll('meta[property="og:locale:alternate"]')).forEach(
    (el) => el.remove()
  );
  if (payload.ogLocaleAlternates && payload.ogLocaleAlternates.length > 0) {
    for (const loc of payload.ogLocaleAlternates) {
      const meta = document.createElement('meta');
      meta.setAttribute('property', 'og:locale:alternate');
      meta.setAttribute('content', loc);
      document.head.appendChild(meta);
    }
  }

  upsertMeta('name', 'twitter:card', payload.twitterCard);
  upsertMeta('name', 'twitter:title', payload.twitterTitle);
  upsertMeta(
    'name',
    'twitter:description',
    payload.twitterDescription ? formatSeoMetaDescription(payload.twitterDescription, 160) : null
  );
  upsertMeta('name', 'twitter:image', payload.twitterImage);
  upsertMeta('name', 'twitter:image:alt', payload.twitterImageAlt);

  const canonicalLinks = Array.from(
    document.head.querySelectorAll('link[rel="canonical"]')
  );
  if (payload.canonicalUrl) {
    if (canonicalLinks.length > 0) {
      canonicalLinks[0].setAttribute('href', payload.canonicalUrl);
      for (let i = 1; i < canonicalLinks.length; i++) {
        canonicalLinks[i].remove();
      }
    } else {
      const link = document.createElement('link');
      link.setAttribute('rel', 'canonical');
      link.setAttribute('href', payload.canonicalUrl);
      document.head.appendChild(link);
    }
  } else {
    canonicalLinks.forEach((el) => el.remove());
  }

  // Sync <link rel="alternate" hreflang="..."> tags deterministically
  Array.from(document.head.querySelectorAll('link[rel="alternate"][hreflang]')).forEach(
    (el) => el.remove()
  );
  if (payload.hreflangAlternates && payload.hreflangAlternates.length > 0) {
    for (const alt of payload.hreflangAlternates) {
      const link = document.createElement('link');
      link.setAttribute('rel', 'alternate');
      link.setAttribute('hreflang', alt.hreflang);
      link.setAttribute('href', alt.href);
      document.head.appendChild(link);
    }
  }

  const existingJsonLd = Array.from(
    document.head.querySelectorAll('script[type="application/ld+json"]')
  );
  if (payload.jsonLd && payload.jsonLd.length > 0) {
    const serialized = JSON.stringify(
      payload.jsonLd.length === 1 ? payload.jsonLd[0] : payload.jsonLd
    ).replace(/</g, '\\u003c');

    if (existingJsonLd.length > 0) {
      existingJsonLd[0].id = 'vizra-jsonld';
      existingJsonLd[0].textContent = serialized;
      for (let i = 1; i < existingJsonLd.length; i++) {
        existingJsonLd[i].remove();
      }
    } else {
      const script = document.createElement('script');
      script.id = 'vizra-jsonld';
      script.type = 'application/ld+json';
      script.textContent = serialized;
      document.head.appendChild(script);
    }
  } else {
    existingJsonLd.forEach((el) => el.remove());
  }

  // Keep passive Google AdSense account verification meta tag on public routes;
  // strip adsbygoogle.js script on any non-ad-eligible route.
  if (typeof document.head?.querySelectorAll === 'function') {
    const reqPath = (payload.requestedPath || payload.canonicalPath || '/').toLowerCase();
    const allowAdSenseMeta =
      payload.httpStatus === 200 &&
      payload.robots !== 'noindex, nofollow' &&
      (isAdSenseVerificationMetaAllowed(reqPath) || isAdEligibleRoute(reqPath));
    const allowAdSenseScript =
      payload.httpStatus === 200 &&
      payload.isIndexable &&
      isAdEligibleRoute(reqPath);

    const existingMeta = Array.from(
      document.head.querySelectorAll('meta[name="google-adsense-account"]')
    );
    const existingScripts = Array.from(
      document.head.querySelectorAll(
        'script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]'
      )
    );

    if (allowAdSenseMeta) {
      if (existingMeta.length === 0) {
        const meta = document.createElement('meta');
        meta.setAttribute('name', 'google-adsense-account');
        meta.setAttribute('content', 'ca-pub-2808034055890408');
        document.head.appendChild(meta);
      }
    } else {
      existingMeta.forEach((el) => el.remove());
    }

    if (!allowAdSenseScript) {
      existingScripts.forEach((el) => el.remove());
    }
  }
}

function escapeHtmlAttr(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlText(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export type PrehydrationKatexRenderer = (
  rawLatex: string,
  displayMode: boolean
) => string;

let prehydrationKatexRenderer: PrehydrationKatexRenderer | null = null;

/**
 * Registers the server/prerender-only KaTeX renderer so client bundles that
 * import `routeMetadata.ts` for SPA head synchronization never pull in the
 * 253 KB `katex` library on non-math routes.
 */
export function registerPrehydrationKatexRenderer(
  renderer: PrehydrationKatexRenderer
): void {
  prehydrationKatexRenderer = renderer;
}

function renderPrehydrationKatex(rawLatex: string, displayMode: boolean): string {
  if (!prehydrationKatexRenderer) {
    return escapeHtmlText(rawLatex);
  }
  try {
    return prehydrationKatexRenderer(rawLatex.trim(), displayMode);
  } catch {
    return escapeHtmlText(rawLatex);
  }
}

/**
 * Formats markdown & inline LaTeX math into clean, readable plain text for
 * FAQPage JSON-LD snippets (prevents raw `\\frac` or `$...$` in rich results).
 */
function formatFaqPlainTextForJsonLd(raw: string): string {
  return raw
    .replace(/\[([^\]\n]+)\]\((?:mailto:|https:\/\/|\/)[^)\s]+\)/g, '$1')
    .replace(/\*\*\*([^*\n]+?)\*\*\*/g, '$1')
    .replace(/\*\*([^*\n]+?)\*\*/g, '$1')
    .replace(/`([^`\n]+?)`/g, '$1')
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1/$2)')
    .replace(/\\alpha\b/g, 'α')
    .replace(/\\beta\b/g, 'β')
    .replace(/\\gamma\b/g, 'γ')
    .replace(/\\theta\b/g, 'θ')
    .replace(/\\lambda\b/g, 'λ')
    .replace(/\\eta\b/g, 'η')
    .replace(/\\sigma\b/g, 'σ')
    .replace(/\\nabla\b/g, '∇')
    .replace(/\\partial\b/g, '∂')
    .replace(/\\sum\b/g, '∑')
    .replace(/\\times\b/g, '×')
    .replace(/\\cdot\b/g, '·')
    .replace(/\\approx\b/g, '≈')
    .replace(/\\leq?\b/g, '≤')
    .replace(/\\geq?\b/g, '≥')
    .replace(/\\neq\b/g, '≠')
    .replace(/\\rightarrow\b/g, '→')
    .replace(/\\text\{([^{}]+)\}/g, '$1')
    .replace(/(?<!\\)\$(?!\s)([^$\n]+?)(?<![\\\s(])\$(?![0-9])/g, '$1')
    .replace(/\\\$/g, '$')
    .replace(/\s+/g, ' ')
    .trim();
}

function renderPrehydrationInlineHtml(input: string): string {
  const pattern =
    /\[([^\]\n]+)\]\(((?:mailto:|https:\/\/|\/)[^)\s]+)\)|\$\$([^$]+?)\$\$|(?<!\\)\$(?!\s)([^$\n]+?)(?<![\\\s(])\$(?![0-9])|`([^`\n]+?)`|\*\*\*([^*\n]+?)\*\*\*|\*\*([^*\n]+?)\*\*|\*([^*\n]+?)\*/g;
  let out = '';
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(input)) !== null) {
    if (match.index > lastIndex) {
      out += escapeHtmlText(input.slice(lastIndex, match.index).replace(/\\\$/g, '$'));
    }
    if (match[1] !== undefined && match[2] !== undefined) {
      const href = match[2];
      const relAttr = href.startsWith('https://') ? ' rel="noopener noreferrer"' : '';
      out += `<a href="${escapeHtmlAttr(href)}"${relAttr} style="color:#eb3b2d;text-decoration:underline;">${escapeHtmlText(match[1])}</a>`;
    } else if (match[3] !== undefined) {
      out += renderPrehydrationKatex(match[3], true);
    } else if (match[4] !== undefined) {
      out += renderPrehydrationKatex(match[4], false);
    } else if (match[5] !== undefined) {
      out += `<code style="font-family:monospace;background:#1a1a1a;padding:1px 4px;border-radius:4px;">${escapeHtmlText(match[5])}</code>`;
    } else if (match[6] !== undefined) {
      out += `<strong><em>${renderPrehydrationInlineHtml(match[6])}</em></strong>`;
    } else if (match[7] !== undefined) {
      out += `<strong>${renderPrehydrationInlineHtml(match[7])}</strong>`;
    } else if (match[8] !== undefined) {
      out += `<em>${renderPrehydrationInlineHtml(match[8])}</em>`;
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < input.length) {
    out += escapeHtmlText(input.slice(lastIndex).replace(/\\\$/g, '$'));
  }
  return out;
}

function renderPrehydrationBlogBlockHtml(block: BlogBlock): string {
  switch (block.type) {
    case 'paragraph':
      return `<p style="font-size:0.95rem;line-height:1.65;color:#d4d4d4;margin:0.75rem 0 0;">${renderPrehydrationInlineHtml(block.text)}</p>`;
    case 'math':
      return `<figure style="margin:1rem 0;padding:0.9rem;border:1px solid #262626;border-radius:8px;background:#0a0a0a;overflow-x:auto;">${renderPrehydrationKatex(block.latex, true)}${block.caption ? `<figcaption style="margin-top:0.5rem;font-size:0.8rem;color:#a3a3a3;text-align:center;">${renderPrehydrationInlineHtml(block.caption)}</figcaption>` : ''}</figure>`;
    case 'list': {
      const tag = block.ordered ? 'ol' : 'ul';
      const itemsHtml = block.items
        .map((item) => `<li style="margin-bottom:0.45rem;">${renderPrehydrationInlineHtml(item)}</li>`)
        .join('');
      return `<${tag} style="margin:0.75rem 0 0;padding-left:1.35rem;color:#d4d4d4;line-height:1.7;">${itemsHtml}</${tag}>`;
    }
    case 'table': {
      const capHtml = block.caption
        ? `<caption style="caption-side:bottom;margin-top:0.5rem;font-size:0.8rem;color:#a3a3a3;text-align:left;">${renderPrehydrationInlineHtml(block.caption)}</caption>`
        : '';
      const headHtml = block.headers
        .map((h) => `<th style="padding:10px 8px;color:#ffffff;">${renderPrehydrationInlineHtml(h)}</th>`)
        .join('');
      const rowsHtml = block.rows
        .map(
          (row) =>
            `<tr style="border-bottom:1px solid #171717;">${row
              .map((cell) => `<td style="padding:10px 8px;color:#d4d4d4;">${renderPrehydrationInlineHtml(cell)}</td>`)
              .join('')}</tr>`
        )
        .join('');
      return `<table style="width:100%;border-collapse:collapse;margin-top:1rem;font-size:13px;text-align:left;color:#e5e5e5;">${capHtml}<thead><tr style="border-bottom:1px solid #262626;">${headHtml}</tr></thead><tbody>${rowsHtml}</tbody></table>`;
    }
    case 'callout':
      return `<aside style="margin:1rem 0;padding:1rem;border-left:3px solid #eb3b2d;background:#161616;"><p style="margin:0 0 0.35rem;font-weight:600;color:#ffffff;">${renderPrehydrationInlineHtml(block.title)}</p><p style="margin:0;font-size:0.92rem;line-height:1.6;color:#d4d4d4;">${renderPrehydrationInlineHtml(block.text)}</p></aside>`;
    case 'code':
      return `<figure style="margin:1rem 0;padding:0.9rem;border:1px solid #262626;border-radius:8px;background:#0a0a0a;"><pre style="margin:0;white-space:pre-wrap;font-family:monospace;color:#e5e5e5;font-size:0.85rem;"><code>${escapeHtmlText(block.code)}</code></pre>${block.caption ? `<figcaption style="margin-top:0.4rem;font-size:0.8rem;color:#a3a3a3;">${renderPrehydrationInlineHtml(block.caption)}</figcaption>` : ''}</figure>`;
    case 'image':
      return `<figure style="margin:1rem 0;"><img src="${escapeHtmlAttr(block.src)}" alt="${escapeHtmlAttr(block.alt)}" loading="lazy" style="max-width:100%;height:auto;border-radius:8px;" />${block.caption ? `<figcaption style="margin-top:0.4rem;font-size:0.8rem;color:#a3a3a3;">${renderPrehydrationInlineHtml(block.caption)}</figcaption>` : ''}</figure>`;
  }
}

/**
 * Generates visible, Obsidian dark-themed semantic HTML for `<div id="root">`
 * with zero nested `<div>` elements so any crawler or HTML parser extracts
 * complete headings, navigation links, feature lists, tables, and FAQs cleanly
 * prior to React mount. React cleanly replaces `#root` contents on boot.
 */
export function buildPrehydrationRootHtml(payload: RouteSeoPayload): string {
  if (payload.httpStatus !== 200 || payload.robots === 'noindex, nofollow') {
    return `<!-- VIZRA_PRERENDER_START -->
      <main style="background:#050505;color:#e5e5e5;font-family:Inter,system-ui,sans-serif;max-width:48rem;margin:4rem auto;padding:2rem;">
        <p style="font-size:12px;letter-spacing:0.14em;text-transform:uppercase;color:#eb3b2d;margin:0 0 0.75rem;">${escapeHtmlText(payload.prehydration.eyebrow)}</p>
        <h1 style="font-size:2rem;line-height:1.2;color:#ffffff;margin:0 0 0.75rem;">${escapeHtmlText(payload.prehydration.h1)}</h1>
        <p style="font-size:1rem;line-height:1.6;color:#a3a3a3;margin:0 0 1.5rem;">${escapeHtmlText(payload.prehydration.lead)}</p>
        <nav aria-label="Primary recovery links"><a href="/" style="color:#ffffff;text-decoration:underline;margin-right:1.25rem;">Return to VIZRA Home</a><a href="/docs" style="color:#d4d4d4;text-decoration:underline;">Technical Documentation</a></nav>
      </main>
      <!-- VIZRA_PRERENDER_END -->`;
  }

  const navLinks = [
    { href: '/', label: 'Home' },
    { href: '/ai-creative-studio', label: 'AI Studio' },
    { href: '/features', label: 'Features' },
    { href: '/tools', label: 'AI Tools' },
    { href: '/free-ai-prompt-optimizer', label: 'Prompt Optimizer' },
    { href: '/studio', label: 'Creative Studio' },
    { href: '/compare', label: 'Compare' },
    { href: '/pricing', label: 'Pricing' },
    { href: '/knowledge', label: 'Knowledge Base' },
    { href: '/achievements', label: 'Milestones' },
    { href: '/docs', label: 'Docs' },
    { href: '/blog', label: 'Blog' },
    { href: '/about', label: 'About' },
    { href: '/collaborations', label: 'Collaborations' },
    { href: '/contact', label: 'Contact' },
  ];

  const navHtml = navLinks
    .map(
      (link) =>
        `<a href="${escapeHtmlAttr(link.href)}" style="color:${
          payload.canonicalPath === link.href ? '#ffffff' : '#a3a3a3'
        };text-decoration:none;font-size:13px;margin-right:16px;">${escapeHtmlText(link.label)}</a>`
    )
    .join('');

  const sectionsHtml = payload.prehydration.sections
    .map((sec) => {
      const headingTag = sec.level === 3 ? 'h3' : 'h2';
      const headingStyle =
        sec.level === 3
          ? 'font-size:1.1rem;color:#ffffff;margin:0 0 0.6rem;'
          : 'font-size:1.25rem;color:#ffffff;margin:0 0 0.6rem;';
      const bodyHtml = sec.body
        ? `<p style="font-size:0.95rem;line-height:1.65;color:#a3a3a3;margin:0;">${renderPrehydrationInlineHtml(sec.body)}</p>`
        : '';

      const paragraphsHtml =
        sec.paragraphs && sec.paragraphs.length > 0
          ? sec.paragraphs
              .map(
                (p) =>
                  `<p style="font-size:0.95rem;line-height:1.7;color:#d4d4d4;margin:0.75rem 0 0;">${renderPrehydrationInlineHtml(p)}</p>`
              )
              .join('')
          : '';

      const blocksHtml =
        sec.blocks && sec.blocks.length > 0
          ? sec.blocks.map((block) => renderPrehydrationBlogBlockHtml(block)).join('')
          : '';

      const bulletsHtml =
        sec.bullets && sec.bullets.length > 0
          ? `<ul style="margin:0.75rem 0 0;padding-left:1.25rem;color:#d4d4d4;line-height:1.7;">${sec.bullets
              .map((b) => `<li style="margin-bottom:0.4rem;">${renderPrehydrationInlineHtml(b)}</li>`)
              .join('')}</ul>`
          : '';

      const categoryLinksHtml =
        sec.categoryLinks && sec.categoryLinks.length > 0
          ? `<ul style="list-style:none;margin:0.9rem 0 0;padding:0;display:grid;gap:0.85rem;">${sec.categoryLinks
              .map(
                (cat) =>
                  `<li style="padding:0.9rem 1rem;border:1px solid #262626;border-radius:10px;background:#0c0c0c;"><a href="${escapeHtmlAttr(cat.href)}" style="color:#ffffff;font-weight:600;text-decoration:underline;font-size:1rem;">${escapeHtmlText(cat.name)}</a> <span style="font-size:0.8rem;color:#ff6b5e;margin-left:0.5rem;">${escapeHtmlText(cat.countLabel)}</span><p style="margin:0.4rem 0 0;font-size:0.9rem;line-height:1.55;color:#a3a3a3;">${escapeHtmlText(cat.description)}</p></li>`
              )
              .join('')}</ul>`
          : '';

      const articleLinksHtml =
        sec.articleLinks && sec.articleLinks.length > 0
          ? `<ul style="list-style:none;margin:0.9rem 0 0;padding:0;display:grid;gap:0.85rem;">${sec.articleLinks
              .map(
                (art) =>
                  `<li style="padding:0.9rem 1rem;border:1px solid #262626;border-radius:10px;background:#0c0c0c;"><article><a href="${escapeHtmlAttr(art.href)}" style="color:#ffffff;font-weight:600;text-decoration:underline;font-size:1rem;">${escapeHtmlText(art.title)}</a>${art.category || art.date ? `<p style="margin:0.35rem 0 0;font-size:0.8rem;color:#a3a3a3;">${art.category ? `<span style="color:#ff6b5e;font-weight:600;">${escapeHtmlText(art.category)}</span>` : ''}${art.category && art.date ? ' · ' : ''}${art.date ? `<time datetime="${escapeHtmlAttr(art.date)}">${escapeHtmlText(art.date)}</time>` : ''}</p>` : ''}${art.excerpt ? `<p style="margin:0.4rem 0 0;font-size:0.9rem;line-height:1.55;color:#d4d4d4;">${escapeHtmlText(art.excerpt)}</p>` : ''}</article></li>`
              )
              .join('')}</ul>`
          : '';

      const sourceLinksHtml =
        sec.sourceLinks && sec.sourceLinks.length > 0
          ? `<ol style="margin:0.75rem 0 0;padding-left:1.35rem;color:#d4d4d4;line-height:1.7;">${sec.sourceLinks
              .map((s) => {
                const safeHref = s.url.startsWith('https://') ? escapeHtmlAttr(s.url) : '#';
                return `<li value="${s.id}" style="margin-bottom:0.45rem;">${escapeHtmlText(s.label)} — <a href="${safeHref}" rel="noopener noreferrer" style="color:#eb3b2d;text-decoration:underline;">${escapeHtmlText(s.url)}</a></li>`;
              })
              .join('')}</ol>`
          : '';

      const tableCaptionHtml = sec.table?.caption
        ? `<caption style="caption-side:top;text-align:left;font-weight:600;color:#ffffff;padding-bottom:8px;">${escapeHtmlText(sec.table.caption)}</caption>`
        : '';

      const tableHtml = sec.table
        ? `<table style="width:100%;border-collapse:collapse;margin-top:1rem;font-size:13px;text-align:left;color:#e5e5e5;">
            ${tableCaptionHtml}
            <thead><tr style="border-bottom:1px solid #262626;">${sec.table.headers
              .map((h) => `<th scope="col" style="padding:10px 8px;color:#ffffff;">${escapeHtmlText(h)}</th>`)
              .join('')}</tr></thead>
            <tbody>${sec.table.rows
              .map(
                (row) =>
                  `<tr style="border-bottom:1px solid #171717;">${row
                    .map((cell, idx) =>
                      idx === 0
                        ? `<th scope="row" style="padding:10px 8px;color:#ffffff;font-weight:600;text-align:left;">${escapeHtmlText(cell)}</th>`
                        : `<td style="padding:10px 8px;color:#d4d4d4;">${escapeHtmlText(cell)}</td>`
                    )
                    .join('')}</tr>`
              )
              .join('')}</tbody>
          </table>`
        : '';

      const faqsHtml =
        sec.faqs && sec.faqs.length > 0
          ? `<dl style="margin:1rem 0 0;">${sec.faqs
              .map(
                (f) =>
                  `<dt style="font-weight:600;color:#ffffff;margin-top:0.9rem;">${renderPrehydrationInlineHtml(f.q)}</dt><dd style="margin:0.35rem 0 0;color:#a3a3a3;line-height:1.6;">${renderPrehydrationInlineHtml(f.a)}</dd>`
              )
              .join('')}</dl>`
          : '';

      return `<section style="margin-top:2rem;padding:1.5rem;border:1px solid #1f1f1f;border-radius:12px;background:#111111;">
          <${headingTag} style="${headingStyle}">${escapeHtmlText(sec.heading)}</${headingTag}>
          ${bodyHtml}${paragraphsHtml}${blocksHtml}${bulletsHtml}${categoryLinksHtml}${articleLinksHtml}${sourceLinksHtml}${tableHtml}${faqsHtml}
        </section>`;
    })
    .join('\n');

  return `<!-- VIZRA_PRERENDER_START -->
      <header style="background:#050505;border-bottom:1px solid #1a1a1a;padding:18px 24px;">
        <nav aria-label="Main navigation" style="max-width:68rem;margin:0 auto;display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
          <a href="/" style="color:#ffffff;font-weight:700;letter-spacing:0.08em;text-decoration:none;margin-right:24px;">VIZRA</a>
          ${navHtml}
        </nav>
      </header>
      <main style="background:#050505;color:#e5e5e5;font-family:Inter,system-ui,sans-serif;max-width:68rem;margin:0 auto;padding:48px 24px 56px;">
        <p style="font-size:12px;letter-spacing:0.14em;text-transform:uppercase;color:#ff6b5e;margin:0 0 0.75rem;">${escapeHtmlText(payload.prehydration.eyebrow)}</p>
        <h1 style="font-size:2.25rem;line-height:1.15;color:#ffffff;margin:0 0 1rem;">${escapeHtmlText(payload.prehydration.h1)}</h1>
        <p style="font-size:1.05rem;line-height:1.65;color:#d4d4d4;margin:0 0 2rem;max-width:52rem;">${escapeHtmlText(payload.prehydration.lead)}</p>
        ${sectionsHtml}
      </main>
      <footer style="background:#050505;border-top:1px solid #1a1a1a;padding:24px;color:#a3a3a3;font-size:12px;">
        <nav aria-label="Footer navigation" style="max-width:68rem;margin:0 auto;display:flex;flex-wrap:wrap;gap:16px;">
          <span>VIZRA — AI Creative Studio &amp; Omnia 1.0</span>
          <a href="/about" style="color:#d4d4d4;text-decoration:none;">About</a>
          <a href="/contact" style="color:#d4d4d4;text-decoration:none;">Contact</a>
          <a href="/authors" style="color:#d4d4d4;text-decoration:none;">Authors &amp; Editors</a>
          <a href="/editorial-policy" style="color:#d4d4d4;text-decoration:none;">Editorial Policy</a>
          <a href="/advertising-disclosure" style="color:#d4d4d4;text-decoration:none;">Advertising Disclosure</a>
          <a href="/privacy-policy" style="color:#d4d4d4;text-decoration:none;">Privacy Policy</a>
          <a href="/terms-and-conditions" style="color:#d4d4d4;text-decoration:none;">Terms &amp; Conditions</a>
          <a href="/cookie-policy" style="color:#d4d4d4;text-decoration:none;">Cookie Policy</a>
          <a href="/knowledge" style="color:#d4d4d4;text-decoration:none;">Knowledge Base</a>
          <a href="/collaborations" style="color:#d4d4d4;text-decoration:none;">Collaborations</a>
          <a href="/ai-disclaimer" style="color:#d4d4d4;text-decoration:none;">AI Disclaimer</a>
          <a href="/acceptable-use-policy" style="color:#d4d4d4;text-decoration:none;">Acceptable Use Policy</a>
          <a href="/childrens-privacy" style="color:#d4d4d4;text-decoration:none;">Children&apos;s Privacy</a>
          <a href="/data-deletion" style="color:#d4d4d4;text-decoration:none;">Account &amp; Data Deletion</a>
          <a href="/llms.txt" style="color:#d4d4d4;text-decoration:none;">llms.txt</a>
          <a href="/sitemap.xml" style="color:#d4d4d4;text-decoration:none;">Sitemap</a>
        </nav>
      </footer>
      <!-- VIZRA_PRERENDER_END -->`;
}

/**
 * Injects route-specific metadata, JSON-LD, and complete visible semantic HTML
 * inside `<div id="root">` for initial server responses and prerendered static files.
 */
export function injectSeoIntoHtml(
  rawHtml: string,
  payload: RouteSeoPayload
): string {
  const safeTitle = escapeHtmlText(payload.title);
  const safeDesc = escapeHtmlAttr(formatSeoMetaDescription(payload.description, 160));
  const safeRobots = escapeHtmlAttr(payload.robots);

  const canonicalTag = payload.canonicalUrl
    ? `\n    <link rel="canonical" href="${escapeHtmlAttr(payload.canonicalUrl)}" />`
    : '';

  const hreflangTags =
    payload.hreflangAlternates && payload.hreflangAlternates.length > 0
      ? payload.hreflangAlternates
          .map(
            (alt) =>
              `\n    <link rel="alternate" hreflang="${escapeHtmlAttr(alt.hreflang)}" href="${escapeHtmlAttr(alt.href)}" />`
          )
          .join('')
      : '';

  const ogLocaleAlternatesTags =
    payload.ogLocaleAlternates && payload.ogLocaleAlternates.length > 0
      ? payload.ogLocaleAlternates
          .map(
            (loc) =>
              `\n    <meta property="og:locale:alternate" content="${escapeHtmlAttr(loc)}" />`
          )
          .join('')
      : '';

  const articleMetaTags =
    payload.includeSocialPreview && payload.ogType === 'article'
      ? [
          payload.articlePublishedTime
            ? `\n    <meta property="article:published_time" content="${escapeHtmlAttr(payload.articlePublishedTime)}" />`
            : '',
          payload.articleModifiedTime
            ? `\n    <meta property="article:modified_time" content="${escapeHtmlAttr(payload.articleModifiedTime)}" />`
            : '',
          payload.articleAuthor
            ? `\n    <meta property="article:author" content="${escapeHtmlAttr(payload.articleAuthor)}" />`
            : '',
          payload.articleSection
            ? `\n    <meta property="article:section" content="${escapeHtmlAttr(payload.articleSection)}" />`
            : '',
        ].join('')
      : '';

  const socialTagsBlock =
    payload.includeSocialPreview &&
    payload.ogTitle &&
    payload.ogDescription &&
    payload.ogType &&
    payload.ogUrl &&
    payload.ogImage &&
    payload.ogImageWidth &&
    payload.ogImageHeight &&
    payload.ogImageAlt &&
    payload.ogSiteName &&
    payload.ogLocale &&
    payload.twitterCard &&
    payload.twitterTitle &&
    payload.twitterDescription &&
    payload.twitterImage &&
    payload.twitterImageAlt
      ? `\n    <meta property="og:title" content="${escapeHtmlAttr(payload.ogTitle)}" />
    <meta property="og:description" content="${escapeHtmlAttr(formatSeoMetaDescription(payload.ogDescription, 160))}" />
    <meta property="og:type" content="${escapeHtmlAttr(payload.ogType)}" />
    <meta property="og:url" content="${escapeHtmlAttr(payload.ogUrl)}" />
    <meta property="og:image" content="${escapeHtmlAttr(payload.ogImage)}" />
    <meta property="og:image:width" content="${escapeHtmlAttr(payload.ogImageWidth)}" />
    <meta property="og:image:height" content="${escapeHtmlAttr(payload.ogImageHeight)}" />
    <meta property="og:image:alt" content="${escapeHtmlAttr(payload.ogImageAlt)}" />
    <meta property="og:site_name" content="${escapeHtmlAttr(payload.ogSiteName)}" />
    <meta property="og:locale" content="${escapeHtmlAttr(payload.ogLocale)}" />${ogLocaleAlternatesTags}${articleMetaTags}
    <meta name="twitter:card" content="${escapeHtmlAttr(payload.twitterCard)}" />
    <meta name="twitter:title" content="${escapeHtmlAttr(payload.twitterTitle)}" />
    <meta name="twitter:description" content="${escapeHtmlAttr(formatSeoMetaDescription(payload.twitterDescription, 160))}" />
    <meta name="twitter:image" content="${escapeHtmlAttr(payload.twitterImage)}" />
    <meta name="twitter:image:alt" content="${escapeHtmlAttr(payload.twitterImageAlt)}" />`
      : '';

  const jsonLdTag =
    payload.jsonLd && payload.jsonLd.length > 0
      ? `\n    <script id="vizra-jsonld" type="application/ld+json">${JSON.stringify(
          payload.jsonLd.length === 1 ? payload.jsonLd[0] : payload.jsonLd
        ).replace(/</g, '\\u003c')}</script>`
      : '';

  const headBlock = `<!-- VIZRA_SEO_HEAD_START -->
    <title>${safeTitle}</title>
    <meta name="description" content="${safeDesc}" />
    <meta name="robots" content="${safeRobots}" />
    <meta name="googlebot" content="${safeRobots}" />${canonicalTag}${hreflangTags}${socialTagsBlock}${jsonLdTag}
    <!-- VIZRA_SEO_HEAD_END -->`;

  const markerPattern =
    /<!--\s*VIZRA_SEO_HEAD_START\s*-->[\s\S]*?<!--\s*VIZRA_SEO_HEAD_END\s*-->/i;
  const fallbackPattern =
    /<title>[\s\S]*<\/script>|<title>[\s\S]*?<meta\s+name="twitter:image:alt"[^>]*>/i;

  let html = rawHtml;
  const targetHtmlLang = escapeHtmlAttr(payload.htmlLang || 'en');
  const targetHtmlDir = payload.htmlDir === 'rtl' ? 'rtl' : 'ltr';
  html = html.replace(/<html\b([^>]*)>/i, (_full, attrs: string) => {
    let nextAttrs = attrs
      .replace(/\s+lang=["'][^"']*["']/i, '')
      .replace(/\s+dir=["'][^"']*["']/i, '');
    return `<html lang="${targetHtmlLang}" dir="${targetHtmlDir}"${nextAttrs}>`;
  });

  if (markerPattern.test(html)) {
    html = html.replace(markerPattern, () => headBlock);
  } else if (fallbackPattern.test(html)) {
    html = html.replace(fallbackPattern, () => headBlock);
  }

  // Include passive Google AdSense site-ownership verification meta tag on all public 200 routes
  // (including all 32 blog articles, category hubs, E-E-A-T pages, and legal pages), while still
  // excluding private/interactive/API/404 routes.
  const reqPath = (payload.requestedPath || payload.canonicalPath || '/').toLowerCase();
  const allowAdSenseHead =
    payload.httpStatus === 200 &&
    payload.robots !== 'noindex, nofollow' &&
    (isAdSenseVerificationMetaAllowed(reqPath) || isAdEligibleRoute(reqPath));

  const adSenseTag = allowAdSenseHead
    ? `<!-- VIZRA_ADSENSE_HEAD_START -->
    <meta name="google-adsense-account" content="ca-pub-2808034055890408" />
    <!-- VIZRA_ADSENSE_HEAD_END -->`
    : '<!-- VIZRA_ADSENSE_HEAD_START --><!-- VIZRA_ADSENSE_HEAD_END -->';

  const adSenseMarkerPattern =
    /<!--\s*VIZRA_ADSENSE_HEAD_START\s*-->[\s\S]*?<!--\s*VIZRA_ADSENSE_HEAD_END\s*-->/i;
  if (adSenseMarkerPattern.test(html)) {
    html = html.replace(adSenseMarkerPattern, () => adSenseTag);
  }
  // Never ship an unconditional pre-consent adsbygoogle.js script tag in prerendered HTML
  html = html.replace(
    /<script[^>]+pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js[^>]*>\s*<\/script>/gi,
    ''
  );

  const prerenderHtml = buildPrehydrationRootHtml(payload);
  const prerenderMarkerPattern =
    /<!--\s*VIZRA_PRERENDER_START\s*-->[\s\S]*?<!--\s*VIZRA_PRERENDER_END\s*-->/i;
  const mainPattern = /<main\b[^>]*>[\s\S]*?<\/main>/i;
  const rootEmptyPattern = /(<div\b[^>]*id=["']root["'][^>]*>)[\s\S]*?(<\/div>)/i;

  if (prerenderMarkerPattern.test(html)) {
    html = html.replace(prerenderMarkerPattern, () => prerenderHtml);
  } else if (mainPattern.test(html)) {
    html = html.replace(mainPattern, () => prerenderHtml);
  } else if (rootEmptyPattern.test(html)) {
    html = html.replace(
      rootEmptyPattern,
      (_match, openTag: string, closeTag: string) =>
        `${openTag}\n      ${prerenderHtml}\n    ${closeTag}`
    );
  }

  return html;
}
