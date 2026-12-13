import { SITE_HOST, SITE_ORIGIN, OG_IMAGE_WIDTH, OG_IMAGE_HEIGHT } from '../config/siteConfig';
import { KNOWLEDGE_PAGES } from '../data/knowledgePagesData';
import { BLOG_CATEGORIES } from '../data/blogCategories';

export type OgCompositionVariant =
  | 'home-workspace'
  | 'features-pipeline'
  | 'tools-matrix'
  | 'studio-frame'
  | 'explore-perspective'
  | 'pricing-tiers'
  | 'docs-index'
  | 'about-creed'
  | 'blog-masthead'
  | 'contact-bridge'
  | 'collab-bridge'
  | 'legal-seal'
  | 'compare-axis'
  | 'knowledge-graph'
  | 'roadmap-horizon'
  | 'article-editorial';

export interface PageOgSpec {
  /** Canonical route path (e.g., '/', '/features', '/privacy-policy') */
  routePath: string;
  /** Relative path under public/ (e.g., '/og/home.png') */
  ogPath: string;
  /** Short editorial category eyebrow shown in the card */
  eyebrow: string;
  /** Distinct page-specific headline rendered on the 1200x630 card */
  headline: string;
  /** Concise single-sentence supporting line matching the actual page */
  subheadline: string;
  /** Unique, descriptive og:image:alt & twitter:image:alt text */
  alt: string;
  /** Distinct visual composition motif for this route */
  composition: OgCompositionVariant;
  /** Subtle footer path label */
  footerPath: string;
  /** Optional variation index to differentiate sibling pages sharing a motif */
  variantSeed?: number;
}

export interface ResolvedOgImage {
  url: string;
  path: string;
  width: string;
  height: string;
  alt: string;
}

const RAW_STATIC_PAGE_OG_SPECS: readonly PageOgSpec[] = [
  {
    routePath: '/',
    ogPath: '/og/home.png',
    eyebrow: 'VIZRA · OMNIA 1.0',
    headline: 'Your Ideas. One Intelligent Workspace.',
    subheadline: 'Explore AI, get verified answers, research deeply, and create with Omnia in one studio.',
    alt: 'VIZRA Homepage — Your Ideas. One Intelligent Workspace.',
    composition: 'home-workspace',
    footerPath: 'vizra.vercel.app',
    variantSeed: 1,
  },
  {
    routePath: '/features',
    ogPath: '/og/features.png',
    eyebrow: 'VIZRA · PLATFORM FEATURES',
    headline: 'Everything Your Workflow Needs.',
    subheadline: 'Adaptive reasoning modes, grounded citations, multimodal uploads, and 10-stage memory.',
    alt: 'VIZRA Features — Everything Your Workflow Needs.',
    composition: 'features-pipeline',
    footerPath: 'vizra.vercel.app/features',
    variantSeed: 2,
  },
  {
    routePath: '/tools',
    ogPath: '/og/tools.png',
    eyebrow: 'VIZRA · AI TOOLS & CREATE HUB',
    headline: 'The Tools to Turn Ideas Into Reality.',
    subheadline: 'Write, design, code, analyze files, build presentations, and compose audio in one hub.',
    alt: 'VIZRA AI Tools — The Tools to Turn Ideas Into Reality.',
    composition: 'tools-matrix',
    footerPath: 'vizra.vercel.app/tools',
    variantSeed: 3,
  },
  {
    routePath: '/studio',
    ogPath: '/og/studio.png',
    eyebrow: 'VIZRA · CREATIVE STUDIO',
    headline: 'Precision Meets Creative Intelligence.',
    subheadline: 'Browser-native creative modules, kinetic motion workflows, GLSL shaders, and Lyria audio.',
    alt: 'VIZRA Creative Studio — Precision Meets Creative Intelligence.',
    composition: 'studio-frame',
    footerPath: 'vizra.vercel.app/studio',
    variantSeed: 4,
  },
  {
    routePath: '/explore',
    ogPath: '/og/explore.png',
    eyebrow: 'VIZRA · SHOWCASE GALLERY',
    headline: 'Enter the Creative Universe.',
    subheadline: 'Curated creative prompts, visual studies, and spatial inspiration built inside VIZRA.',
    alt: 'VIZRA Explore Showcase — Enter the Creative Universe.',
    composition: 'explore-perspective',
    footerPath: 'vizra.vercel.app/explore',
    variantSeed: 5,
  },
  {
    routePath: '/pricing',
    ogPath: '/og/pricing.png',
    eyebrow: 'VIZRA · PLANS & COMPUTE',
    headline: 'Choose Your Creative Power.',
    subheadline: 'Transparent tiers across Creator Free, Omnia Pro, and VIZRA Studio workspaces.',
    alt: 'VIZRA Pricing — Choose Your Creative Power.',
    composition: 'pricing-tiers',
    footerPath: 'vizra.vercel.app/pricing',
    variantSeed: 6,
  },
  {
    routePath: '/docs',
    ogPath: '/og/docs.png',
    eyebrow: 'VIZRA · DOCUMENTATION CENTRE',
    headline: 'Everything You Need to Master VIZRA.',
    subheadline: 'Guides, Omnia reasoning modes, feature status matrices, security docs, and FAQs.',
    alt: 'VIZRA Documentation — Everything You Need to Master VIZRA.',
    composition: 'docs-index',
    footerPath: 'vizra.vercel.app/docs',
    variantSeed: 7,
  },
  {
    routePath: '/about',
    ogPath: '/og/about.png',
    eyebrow: 'VIZRA · STUDIO PHILOSOPHY',
    headline: "Don't Just Ask AI. Work With It.",
    subheadline: 'Meet the founders, architectural principles, and transparency standards behind VIZRA.',
    alt: "About VIZRA — Don't Just Ask AI. Work With It.",
    composition: 'about-creed',
    footerPath: 'vizra.vercel.app/about',
    variantSeed: 8,
  },
  {
    routePath: '/blog',
    ogPath: '/og/blog.png',
    eyebrow: 'VIZRA · EDITORIAL & TECHNICAL GUIDES',
    headline: 'Knowledge for a World Powered by AI.',
    subheadline: 'Explore practical AI guides, development tutorials, technical troubleshooting, and technology insights.',
    alt: 'VIZRA Blog — Knowledge for a World Powered by AI.',
    composition: 'blog-masthead',
    footerPath: 'vizra.vercel.app/blog',
    variantSeed: 9,
  },
  {
    routePath: '/contact',
    ogPath: '/og/contact.png',
    eyebrow: 'VIZRA · STUDIO INQUIRIES',
    headline: "Let's Build Something Together.",
    subheadline: 'Connect with our engineering and studio desk for onboarding, support, or partnerships.',
    alt: "Contact VIZRA — Let's Build Something Together.",
    composition: 'contact-bridge',
    footerPath: 'vizra.vercel.app/contact',
    variantSeed: 10,
  },
  {
    routePath: '/collaborations',
    ogPath: '/og/collaborations.png',
    eyebrow: 'VIZRA · RUNNING COLLABORATIONS',
    headline: 'Shared Value Through Open Collaborations.',
    subheadline: 'Running collaborations like VIZRA × ChatGPT with clear benefits for users and VIZRA.',
    alt: 'VIZRA Collaborations — Running Partnerships Including VIZRA × ChatGPT.',
    composition: 'collab-bridge',
    footerPath: 'vizra.vercel.app/collaborations',
    variantSeed: 11,
  },
  {
    routePath: '/privacy-policy',
    ogPath: '/og/privacy.png',
    eyebrow: 'VIZRA · LEGAL & PRIVACY',
    headline: 'Privacy Built Around Creator Trust.',
    subheadline: 'Clear disclosures on data handling, retention, subprocessors, and user privacy rights.',
    alt: 'VIZRA Privacy Policy — Privacy Built Around Creator Trust.',
    composition: 'legal-seal',
    footerPath: 'vizra.vercel.app/privacy-policy',
    variantSeed: 12,
  },
  {
    routePath: '/terms-and-conditions',
    ogPath: '/og/terms.png',
    eyebrow: 'VIZRA · TERMS OF SERVICE',
    headline: 'Clear Standards for Using VIZRA.',
    subheadline: 'Platform usage rights, workspace ownership, content responsibilities, and service terms.',
    alt: 'VIZRA Terms & Conditions — Clear Standards for Using VIZRA.',
    composition: 'legal-seal',
    footerPath: 'vizra.vercel.app/terms-and-conditions',
    variantSeed: 13,
  },
  {
    routePath: '/cookie-policy',
    ogPath: '/og/cookies.png',
    eyebrow: 'VIZRA · CONSENT GOVERNANCE',
    headline: 'Transparent Consent & Cookie Control.',
    subheadline: 'Google Consent Mode v2 default-denied gating and granular preference management.',
    alt: 'VIZRA Cookie Policy — Transparent Consent & Cookie Control.',
    composition: 'legal-seal',
    footerPath: 'vizra.vercel.app/cookie-policy',
    variantSeed: 14,
  },
  {
    routePath: '/ai-disclaimer',
    ogPath: '/og/ai-disclaimer.png',
    eyebrow: 'VIZRA · AI TRANSPARENCY',
    headline: 'Honest Boundaries for AI-Assisted Work.',
    subheadline: 'Responsible disclosure on probabilistic outputs, citation checks, and human review.',
    alt: 'VIZRA AI Disclaimer — Honest Boundaries for AI-Assisted Work.',
    composition: 'legal-seal',
    footerPath: 'vizra.vercel.app/ai-disclaimer',
    variantSeed: 15,
  },
  // Additional public informational, editorial, comparison & legal pages discovered during audit
  {
    routePath: '/roadmap',
    ogPath: '/og/roadmap.png',
    eyebrow: 'VIZRA · PRODUCT ROADMAP',
    headline: 'Where VIZRA Is Heading Next.',
    subheadline: 'Transparent boundary between live Omnia 1.0 production tools and upcoming studio R&D.',
    alt: 'VIZRA Product Roadmap — Where VIZRA Is Heading Next.',
    composition: 'roadmap-horizon',
    footerPath: 'vizra.vercel.app/roadmap',
    variantSeed: 16,
  },
  {
    routePath: '/free-ai-prompt-optimizer',
    ogPath: '/og/prompt-optimizer.png',
    eyebrow: 'VIZRA · FREE STUDIO UTILITY',
    headline: 'Structure Better Prompts in Seconds.',
    subheadline: 'Refine motion, shader, visual, research, and audio prompts with zero sign-up required.',
    alt: 'VIZRA Free AI Prompt Optimizer — Structure Better Prompts in Seconds.',
    composition: 'tools-matrix',
    footerPath: 'vizra.vercel.app/free-ai-prompt-optimizer',
    variantSeed: 17,
  },
  {
    routePath: '/knowledge',
    ogPath: '/og/knowledge.png',
    eyebrow: 'VIZRA · PUBLIC KNOWLEDGE BASE',
    headline: 'Canonical Technical Guides & Architecture.',
    subheadline: 'Structured documentation covering Omnia 1.0, integrated AI models, limits, and governance.',
    alt: 'VIZRA Public Knowledge Base — Canonical Technical Guides & Architecture.',
    composition: 'knowledge-graph',
    footerPath: 'vizra.vercel.app/knowledge',
    variantSeed: 18,
  },
  {
    routePath: '/compare',
    ogPath: '/og/compare.png',
    eyebrow: 'VIZRA · WORKSPACE COMPARISON',
    headline: 'VIZRA vs Traditional AI Chat.',
    subheadline: 'Factual side-by-side look at persistent memory, citations, file audits, and multi-model flow.',
    alt: 'VIZRA vs Traditional AI — Factual Workspace Comparison.',
    composition: 'compare-axis',
    footerPath: 'vizra.vercel.app/compare',
    variantSeed: 19,
  },
  {
    routePath: '/alternatives',
    ogPath: '/og/alternatives.png',
    eyebrow: 'VIZRA · PLATFORM ALTERNATIVES',
    headline: 'Honest Creative Platform Comparisons.',
    subheadline: 'How VIZRA compares alongside Canva, Runway, Krea AI, and browser creative suites.',
    alt: 'VIZRA Platform Alternatives — Honest Creative Platform Comparisons.',
    composition: 'compare-axis',
    footerPath: 'vizra.vercel.app/alternatives',
    variantSeed: 20,
  },
  {
    routePath: '/achievements',
    ogPath: '/og/achievements.png',
    eyebrow: 'VIZRA · PLATFORM HISTORY',
    headline: 'Public Milestones & Verified Releases.',
    subheadline: 'Chronological engineering record, launch milestones, and attributed reporting.',
    alt: 'VIZRA Achievements & Milestones — Public Milestones & Verified Releases.',
    composition: 'roadmap-horizon',
    footerPath: 'vizra.vercel.app/achievements',
    variantSeed: 21,
  },
  {
    routePath: '/editorial-policy',
    ogPath: '/og/editorial-policy.png',
    eyebrow: 'VIZRA · EDITORIAL STANDARDS',
    headline: 'Verified Authorship & Citation Rigor.',
    subheadline: 'Human editorial review, primary HTTPS source verification, and correction standards.',
    alt: 'VIZRA Editorial Policy — Verified Authorship & Citation Rigor.',
    composition: 'docs-index',
    footerPath: 'vizra.vercel.app/editorial-policy',
    variantSeed: 22,
  },
  {
    routePath: '/authors',
    ogPath: '/og/authors.png',
    eyebrow: 'VIZRA · AUTHORS & EDITORS',
    headline: 'The People Behind VIZRA Research.',
    subheadline: 'Meet founder Aditya and co-founder Anish leading VIZRA architecture and technical review.',
    alt: 'VIZRA Authors & Editors — The People Behind VIZRA Research.',
    composition: 'about-creed',
    footerPath: 'vizra.vercel.app/authors',
    variantSeed: 23,
  },
  {
    routePath: '/authors/aditya',
    ogPath: '/og/author-aditya.png',
    eyebrow: 'VIZRA · AUTHOR PROFILE',
    headline: 'Aditya — Founder & Product Architect.',
    subheadline: 'AI developer and creative technologist leading VIZRA architecture and Omnia 1.0.',
    alt: 'Aditya — Founder & Product Architect at VIZRA.',
    composition: 'about-creed',
    footerPath: 'vizra.vercel.app/authors/aditya',
    variantSeed: 24,
  },
  {
    routePath: '/authors/anish',
    ogPath: '/og/author-anish.png',
    eyebrow: 'VIZRA · AUTHOR PROFILE',
    headline: 'Anish — Co-Founder & Technical Reviewer.',
    subheadline: 'Co-founder overseeing platform quality, testing, bug verification, and technical accuracy.',
    alt: 'Anish — Co-Founder & Technical Reviewer at VIZRA.',
    composition: 'about-creed',
    footerPath: 'vizra.vercel.app/authors/anish',
    variantSeed: 25,
  },
  {
    routePath: '/advertising-disclosure',
    ogPath: '/og/advertising-disclosure.png',
    eyebrow: 'VIZRA · COMPLIANCE DISCLOSURE',
    headline: 'Transparent Advertising Standards.',
    subheadline: 'Consent-gated monetization boundaries across editorial pages and ad-free studio workspaces.',
    alt: 'VIZRA Advertising Disclosure — Transparent Advertising Standards.',
    composition: 'legal-seal',
    footerPath: 'vizra.vercel.app/advertising-disclosure',
    variantSeed: 26,
  },
  {
    routePath: '/acceptable-use-policy',
    ogPath: '/og/acceptable-use.png',
    eyebrow: 'VIZRA · SAFETY & CONDUCT',
    headline: 'Safe & Responsible Creative Use.',
    subheadline: 'Clear usage boundaries protecting creators, studio integrity, and platform safety.',
    alt: 'VIZRA Acceptable Use Policy — Safe & Responsible Creative Use.',
    composition: 'legal-seal',
    footerPath: 'vizra.vercel.app/acceptable-use-policy',
    variantSeed: 27,
  },
  {
    routePath: '/childrens-privacy',
    ogPath: '/og/childrens-privacy.png',
    eyebrow: 'VIZRA · YOUTH SAFEGUARDS',
    headline: "Age Assurance & Children's Privacy.",
    subheadline: 'Omnia Youth protections, parental consent standards, and strict minor data safeguards.',
    alt: "VIZRA Children's Privacy Policy — Age Assurance & Youth Safeguards.",
    composition: 'legal-seal',
    footerPath: 'vizra.vercel.app/childrens-privacy',
    variantSeed: 28,
  },
  {
    routePath: '/data-deletion',
    ogPath: '/og/data-deletion.png',
    eyebrow: 'VIZRA · USER DATA RIGHTS',
    headline: 'Self-Service Account & Data Erasure.',
    subheadline: 'Permanent deletion controls for your workspace history, projects, and account records.',
    alt: 'VIZRA Account & Data Deletion — Self-Service User Data Erasure.',
    composition: 'legal-seal',
    footerPath: 'vizra.vercel.app/data-deletion',
    variantSeed: 29,
  },
  {
    routePath: '/ai-creative-studio',
    ogPath: '/og/ai-creative-studio.png',
    eyebrow: 'VIZRA · BROWSER STUDIO',
    headline: 'The AI Creative Studio Built for Execution.',
    subheadline: 'Unite ideation, visual direction, code, shaders, and Lyria audio in one browser workspace.',
    alt: 'VIZRA AI Creative Studio — Built for End-to-End Execution.',
    composition: 'studio-frame',
    footerPath: 'vizra.vercel.app/ai-creative-studio',
    variantSeed: 30,
  },
  {
    routePath: '/ai-workspace-for-creators',
    ogPath: '/og/ai-workspace-for-creators.png',
    eyebrow: 'VIZRA · FOR CREATORS',
    headline: 'An AI Workspace Designed for Creators.',
    subheadline: '10-stage persistent pipelines, multi-file audits, and local RAG context built for real work.',
    alt: 'VIZRA AI Workspace for Creators — Persistent Creative Pipelines.',
    composition: 'features-pipeline',
    footerPath: 'vizra.vercel.app/ai-workspace-for-creators',
    variantSeed: 31,
  },
  {
    routePath: '/ai-tools-for-motion-designers',
    ogPath: '/og/ai-tools-for-motion-designers.png',
    eyebrow: 'VIZRA · FOR MOTION DESIGNERS',
    headline: 'Precision AI Tools for Motion Designers.',
    subheadline: 'WebGL & GLSL shader prototyping, kinetic concepts, storyboards, and original soundtracks.',
    alt: 'VIZRA AI Tools for Motion Designers — Shaders, Storyboards & Audio.',
    composition: 'explore-perspective',
    footerPath: 'vizra.vercel.app/ai-tools-for-motion-designers',
    variantSeed: 32,
  },
  {
    routePath: '/ai-assistant-for-creative-work',
    ogPath: '/og/ai-assistant-for-creative-work.png',
    eyebrow: 'VIZRA · OMNIA ASSISTANT',
    headline: 'An AI Assistant Built for Creative Work.',
    subheadline: 'Quick, Think, Research, Code, and Analyze modes with grounded citations in one workspace.',
    alt: 'VIZRA AI Assistant for Creative Work — Omnia 1.0 Modes.',
    composition: 'home-workspace',
    footerPath: 'vizra.vercel.app/ai-assistant-for-creative-work',
    variantSeed: 33,
  },
  {
    routePath: '/vizra-vs-canva',
    ogPath: '/og/vizra-vs-canva.png',
    eyebrow: 'VIZRA · PLATFORM COMPARISON',
    headline: 'VIZRA vs Canva: Honest Workflow Breakdown.',
    subheadline: 'Compare deep multi-model AI research, coding, and 10-stage studio flows against templates.',
    alt: 'VIZRA vs Canva — Honest Creative Workflow Comparison.',
    composition: 'compare-axis',
    footerPath: 'vizra.vercel.app/vizra-vs-canva',
    variantSeed: 34,
  },
  {
    routePath: '/vizra-vs-runway',
    ogPath: '/og/vizra-vs-runway.png',
    eyebrow: 'VIZRA · PLATFORM COMPARISON',
    headline: 'VIZRA vs Runway: Creative Studio Scope.',
    subheadline: 'Compare unified ideation, grounded research, shaders, and audio against video-only suites.',
    alt: 'VIZRA vs Runway — Creative Studio Comparison.',
    composition: 'compare-axis',
    footerPath: 'vizra.vercel.app/vizra-vs-runway',
    variantSeed: 35,
  },
  {
    routePath: '/vizra-vs-krea-ai',
    ogPath: '/og/vizra-vs-krea-ai.png',
    eyebrow: 'VIZRA · PLATFORM COMPARISON',
    headline: 'VIZRA vs Krea AI: End-to-End Workflows.',
    subheadline: 'Compare persistent 10-stage creative pipelines and multimodal intelligence with visual canvas tools.',
    alt: 'VIZRA vs Krea AI — End-to-End Creative Workflow Comparison.',
    composition: 'compare-axis',
    footerPath: 'vizra.vercel.app/vizra-vs-krea-ai',
    variantSeed: 36,
  },
  // All 13 Public Knowledge Base Subpages
  ...KNOWLEDGE_PAGES.map((kp, idx): PageOgSpec => ({
    routePath: kp.path,
    ogPath: `/og/knowledge-${kp.slug}.png`,
    eyebrow: `VIZRA KNOWLEDGE · ${kp.category.toUpperCase()}`,
    headline: kp.title,
    subheadline: kp.summary,
    alt: `${kp.title} — VIZRA Public Knowledge Base`,
    composition: 'knowledge-graph',
    footerPath: `${SITE_HOST}${kp.path}`,
    variantSeed: 40 + idx,
  })),
  // All 6 Blog Editorial Category Hubs (1200x630 PNG social cards)
  ...BLOG_CATEGORIES.map((cat, idx): PageOgSpec => ({
    routePath: `/blog/category/${cat.slug}`,
    ogPath: `/og/category-${cat.slug}.png`,
    eyebrow: `VIZRA BLOG · CATEGORY`,
    headline: `${cat.name}: Technical Guides & Research.`,
    subheadline: cat.description,
    alt: `${cat.name} — VIZRA Blog Category (${cat.topics.slice(0, 4).join(', ')})`,
    composition: 'blog-masthead',
    footerPath: `${SITE_HOST}/blog/category/${cat.slug}`,
    variantSeed: 60 + idx,
  })),
];

export const STATIC_PAGE_OG_SPECS: readonly PageOgSpec[] = RAW_STATIC_PAGE_OG_SPECS.map((spec) => ({
  ...spec,
  footerPath: `${SITE_HOST}${spec.routePath === '/' ? '' : spec.routePath}`,
}));

const STATIC_OG_BY_ROUTE: ReadonlyMap<string, PageOgSpec> = new Map(
  STATIC_PAGE_OG_SPECS.map((spec) => [spec.routePath, spec])
);

const STATIC_OG_BY_PATH: ReadonlyMap<string, PageOgSpec> = new Map(
  STATIC_PAGE_OG_SPECS.map((spec) => [spec.ogPath, spec])
);

export function getPageOgSpecByRoute(routePath: string): PageOgSpec | undefined {
  const clean =
    !routePath || routePath === '/'
      ? '/'
      : `/${routePath.replace(/^\/+|\/+$/g, '')}`.toLowerCase();
  return STATIC_OG_BY_ROUTE.get(clean);
}

export function getPageOgSpecByOgPath(ogPath: string): PageOgSpec | undefined {
  return STATIC_OG_BY_PATH.get(ogPath);
}

export function resolveAbsoluteOgUrl(ogPath: string): string {
  if (/^https?:\/\//i.test(ogPath)) return ogPath;
  const clean = ogPath.startsWith('/') ? ogPath : `/${ogPath}`;
  return `${SITE_ORIGIN}${clean}`;
}

export function resolveRouteOgImage(
  canonicalPath: string,
  fallbackAlt?: string
): ResolvedOgImage {
  const spec = getPageOgSpecByRoute(canonicalPath);
  if (spec) {
    return {
      url: resolveAbsoluteOgUrl(spec.ogPath),
      path: spec.ogPath,
      width: OG_IMAGE_WIDTH,
      height: OG_IMAGE_HEIGHT,
      alt: spec.alt,
    };
  }

  // Localized blog index (/blog/:lang) uses the Blog OG image with localized alt
  if (canonicalPath.startsWith('/blog/') && canonicalPath.split('/').length === 3) {
    const blogSpec = STATIC_OG_BY_ROUTE.get('/blog')!;
    return {
      url: resolveAbsoluteOgUrl(blogSpec.ogPath),
      path: blogSpec.ogPath,
      width: OG_IMAGE_WIDTH,
      height: OG_IMAGE_HEIGHT,
      alt: fallbackAlt || blogSpec.alt,
    };
  }

  const homeSpec = STATIC_OG_BY_ROUTE.get('/')!;
  return {
    url: resolveAbsoluteOgUrl(homeSpec.ogPath),
    path: homeSpec.ogPath,
    width: OG_IMAGE_WIDTH,
    height: OG_IMAGE_HEIGHT,
    alt: fallbackAlt || homeSpec.alt,
  };
}

export function sanitizeOgSlug(slug: string): string {
  return slug
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function resolveBlogArticleOgImage(post: {
  slug: string;
  title: string;
  category?: string;
}): ResolvedOgImage {
  const safeSlug = sanitizeOgSlug(post.slug) || 'article';
  const ogPath = `/og/articles/${safeSlug}.png`;
  return {
    url: resolveAbsoluteOgUrl(ogPath),
    path: ogPath,
    width: OG_IMAGE_WIDTH,
    height: OG_IMAGE_HEIGHT,
    alt: `${post.title} — VIZRA Blog${post.category ? ` (${post.category})` : ''}`,
  };
}
