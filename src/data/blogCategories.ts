import type { BlogPost, BlogPostSummary } from './blog/types';

export type BlogCategorySlug =
  | 'artificial-intelligence'
  | 'development-and-no-code'
  | 'technical-troubleshooting'
  | 'search-and-digital-visibility'
  | 'technology-and-innovation'
  | 'tutorials-and-guides';

export interface BlogCategoryDefinition {
  slug: BlogCategorySlug;
  name: string;
  shortName: string;
  description: string;
  topics: readonly string[];
  image: string;
  imageAlt: string;
  seoTitle: string;
  seoDescription: string;
}

export const BLOG_CATEGORIES: readonly BlogCategoryDefinition[] = [
  {
    slug: 'artificial-intelligence',
    name: 'Artificial Intelligence',
    shortName: 'Artificial Intelligence',
    description:
      'Foundational principles, neural architectures, large language models, multimodal systems, and practical AI applications.',
    topics: [
      'AI Tools',
      'AI Models',
      'AI Workflows',
      'Generative AI',
      'AI Productivity',
      'AI Applications',
    ],
    image: '/images/blog/categories/artificial-intelligence.jpg',
    imageAlt:
      'Minimalist glass and aluminum neural network sculpture with a crimson optical core representing Artificial Intelligence',
    seoTitle: 'Artificial Intelligence Articles & Research Guides — VIZRA Blog',
    seoDescription:
      'Explore audited guides on AI models, neural networks, generative AI, multimodal systems, AI tools, and practical AI workflows on the VIZRA Blog.',
  },
  {
    slug: 'development-and-no-code',
    name: 'Development & No-Code',
    shortName: 'Development & No-Code',
    description:
      'Modern web and application engineering, no-code builders, API integrations, cloud deployment pipelines, and developer tooling.',
    topics: [
      'Website Development',
      'App Development',
      'No-Code Platforms',
      'APIs & Integrations',
      'Cloud Deployment',
      'Developer Tools',
    ],
    image: '/images/blog/categories/development-and-no-code.jpg',
    imageAlt:
      'Minimalist software engineering desk with a laptop displaying clean interface wireframes and code representing Development and No-Code',
    seoTitle: 'Development & No-Code Tutorials & Architecture — VIZRA Blog',
    seoDescription:
      'Practical documentation on website development, app engineering, no-code platforms, APIs, cloud deployment, and modern developer tools.',
  },
  {
    slug: 'technical-troubleshooting',
    name: 'Technical Troubleshooting',
    shortName: 'Troubleshooting',
    description:
      'Systematic root-cause diagnostics for reliability failures, model calibration errors, performance bottlenecks, authentication, and security.',
    topics: [
      'Website Errors',
      'API Errors',
      'Authentication',
      'Deployment Issues',
      'Performance',
      'Security',
    ],
    image: '/images/blog/categories/technical-troubleshooting.jpg',
    imageAlt:
      'Precision modular diagnostic hardware and circuit schematics viewed through an optical magnifier representing Technical Troubleshooting',
    seoTitle: 'Technical Troubleshooting, Reliability & Diagnostics — VIZRA Blog',
    seoDescription:
      'Root-cause engineering guides covering reliability, calibration, hallucinations, website and API errors, performance, authentication, and security.',
  },
  {
    slug: 'search-and-digital-visibility',
    name: 'Search & Digital Visibility',
    shortName: 'Search & Visibility',
    description:
      'Technical documentation on how search engines and AI answer engines crawl, index, understand, and surface trustworthy content.',
    topics: ['SEO', 'GEO', 'AEO', 'SXO', 'LLMO', 'AIO'],
    image: '/images/blog/categories/search-and-digital-visibility.jpg',
    imageAlt:
      'Optical glass prisms and interconnected frosted quartz indexing nodes casting structured light paths representing Search and Digital Visibility',
    seoTitle: 'Search & Digital Visibility (SEO, GEO, AEO, SXO, LLMO, AIO) — VIZRA Blog',
    seoDescription:
      'Evidence-based guides on SEO, GEO, AEO, SXO, LLMO, and AIO aligned with modern search engine documentation and technical best practices.',
  },
  {
    slug: 'technology-and-innovation',
    name: 'Technology & Innovation',
    shortName: 'Technology & Innovation',
    description:
      'Deep analysis of emerging computing substrates, silicon accelerators, edge devices, algorithmic breakthroughs, and industry shifts.',
    topics: [
      'Emerging Technologies',
      'Industry Developments',
      'Technology Explained',
      'Research & Analysis',
    ],
    image: '/images/blog/categories/technology-and-innovation.jpg',
    imageAlt:
      'Macro studio photograph of an iridescent silicon chiplet wafer and optical fiber waveguides representing Technology and Innovation',
    seoTitle: 'Technology & Innovation Research & Analysis — VIZRA Blog',
    seoDescription:
      'In-depth analysis of emerging technologies, AI hardware evolution, edge computing, algorithms, and future intelligent systems.',
  },
  {
    slug: 'tutorials-and-guides',
    name: 'Tutorials & Guides',
    shortName: 'Tutorials & Guides',
    description:
      'Step-by-step engineering walkthroughs, architectural comparisons, practical prompting workflows, and structured beginner guides.',
    topics: [
      'Step-by-Step Tutorials',
      'Beginner Guides',
      'Practical Workflows',
      'Comparisons',
      'How-to Articles',
    ],
    image: '/images/blog/categories/tutorials-and-guides.jpg',
    imageAlt:
      'Serene technical documentation workspace with an open architectural guidebook, ruler, and tablet representing Tutorials and Guides',
    seoTitle: 'Tutorials, Comparisons & Practical Engineering Guides — VIZRA Blog',
    seoDescription:
      'Step-by-step tutorials, comparisons like Fine-Tuning vs RAG, prompt engineering workflows, and structured beginner guides on VIZRA Blog.',
  },
] as const;

const CATEGORY_MAP = new Map<string, BlogCategoryDefinition>(
  BLOG_CATEGORIES.map((cat) => [cat.slug, cat])
);

/**
 * Explicit primary editorial taxonomy mapping for the 30 published VIZRA monographs.
 * Keeps every article in exactly one canonical category so published counts are
 * 100% accurate and never double-counted or fabricated.
 */
const SLUG_TO_EDITORIAL_CATEGORY: Record<string, BlogCategorySlug> = {
  // Artificial Intelligence (17 published monographs)
  'evolution-of-artificial-intelligence-rules-to-generative-ai': 'artificial-intelligence',
  'what-is-artificial-intelligence-complete-guide': 'artificial-intelligence',
  'machine-learning-explained-how-machines-learn-from-data': 'artificial-intelligence',
  'deep-learning-understanding-modern-ai': 'artificial-intelligence',
  'neural-networks-explained-how-ai-processes-information': 'artificial-intelligence',
  'supervised-unsupervised-reinforcement-learning-explained': 'artificial-intelligence',
  'how-data-powers-modern-artificial-intelligence': 'artificial-intelligence',
  'natural-language-processing-how-machines-understand-human-language': 'artificial-intelligence',
  'computer-vision-how-ai-interprets-images-and-videos': 'artificial-intelligence',
  'what-are-foundation-models': 'artificial-intelligence',
  'understanding-transformers-architecture-behind-modern-ai': 'artificial-intelligence',
  'what-is-generative-ai-and-how-does-it-work': 'artificial-intelligence',
  'large-language-models-technology-behind-ai-chatbots': 'artificial-intelligence',
  'how-ai-image-generation-works': 'artificial-intelligence',
  'how-ai-video-generation-is-transforming-digital-media': 'artificial-intelligence',
  'understanding-multimodal-artificial-intelligence': 'artificial-intelligence',
  'how-ai-voice-and-speech-generation-work': 'artificial-intelligence',

  // Technology & Innovation (7 published monographs)
  'history-of-computing-and-role-in-artificial-intelligence': 'technology-and-innovation',
  'understanding-algorithms-foundation-of-intelligent-systems': 'technology-and-innovation',
  'narrow-ai-vs-general-ai-vs-superintelligence': 'technology-and-innovation',
  'edge-ai-bringing-artificial-intelligence-to-everyday-devices': 'technology-and-innovation',
  'future-of-machine-learning-and-intelligent-computing': 'technology-and-innovation',
  'why-vpn-doesnt-make-you-anonymous': 'technology-and-innovation',
  'why-usb-c-cables-differ-in-speed': 'technology-and-innovation',

  // Tutorials & Guides (5 published monographs)
  'how-machine-learning-models-are-trained': 'tutorials-and-guides',
  'gradient-descent-and-backpropagation-explained': 'tutorials-and-guides',
  'prompt-engineering-communicating-effectively-with-ai': 'tutorials-and-guides',
  'understanding-tokens-context-windows-ai-memory': 'tutorials-and-guides',
  'fine-tuning-vs-rag-adapting-ai-models': 'tutorials-and-guides',

  // Technical Troubleshooting (3 published monographs)
  'overfitting-and-underfitting-in-machine-learning': 'technical-troubleshooting',
  'how-ai-models-evaluate-and-generate-predictions': 'technical-troubleshooting',
  'limitations-of-generative-ai-hallucinations-bias-reliability': 'technical-troubleshooting',
};

export function getBlogCategoryBySlug(
  slug?: string | null
): BlogCategoryDefinition | undefined {
  if (!slug) return undefined;
  return CATEGORY_MAP.get(slug.trim().toLowerCase());
}

/**
 * Deterministically resolves the canonical editorial category for any static or
 * dynamically published article based on explicit assignment or metadata fields.
 */
export function resolveArticleCategorySlug(
  post: Pick<BlogPostSummary | BlogPost, 'slug' | 'category' | 'series' | 'title' | 'primaryKeyword'>
): BlogCategorySlug {
  const direct = SLUG_TO_EDITORIAL_CATEGORY[post.slug];
  if (direct) return direct;

  // Support dynamically published CMS/database articles whose category field
  // already matches one of the six taxonomy names or slugs.
  const normalizedCat = (post.category || '').trim().toLowerCase();
  for (const cat of BLOG_CATEGORIES) {
    if (
      normalizedCat === cat.slug ||
      normalizedCat === cat.name.toLowerCase() ||
      normalizedCat === cat.shortName.toLowerCase()
    ) {
      return cat.slug;
    }
  }

  const combined = `${post.category || ''} ${post.series || ''} ${post.title || ''} ${post.primaryKeyword || ''}`.toLowerCase();
  if (/\b(seo|geo|aeo|sxo|llmo|aio|search visibility|search engine|indexing|sitemap)\b/.test(combined)) {
    return 'search-and-digital-visibility';
  }
  if (/\b(troubleshoot|debug|error|auth|cors|latency|security|reliability|hallucination|overfitting)\b/.test(combined)) {
    return 'technical-troubleshooting';
  }
  if (/\b(no-code|nocode|web dev|app dev|api integration|cloud deployment|typescript|react|vite)\b/.test(combined)) {
    return 'development-and-no-code';
  }
  if (/\b(tutorial|guide|how to|how-to|vs\.?|comparison|workflow|prompt engineering)\b/.test(combined)) {
    return 'tutorials-and-guides';
  }
  if (/\b(future|hardware|edge ai|computing|algorithm|innovation|emerging)\b/.test(combined)) {
    return 'technology-and-innovation';
  }
  return 'artificial-intelligence';
}

export function getArticleEditorialCategory(
  post: Pick<BlogPostSummary | BlogPost, 'slug' | 'category' | 'series' | 'title' | 'primaryKeyword'>
): BlogCategoryDefinition {
  const slug = resolveArticleCategorySlug(post);
  return CATEGORY_MAP.get(slug) || BLOG_CATEGORIES[0];
}

export function getArticlesForCategory<T extends BlogPostSummary | BlogPost>(
  posts: readonly T[],
  categorySlug: BlogCategorySlug
): T[] {
  return posts.filter((post) => resolveArticleCategorySlug(post) === categorySlug);
}

export function getCategoryArticleCounts(
  posts: readonly Pick<BlogPostSummary | BlogPost, 'slug' | 'category' | 'series' | 'title' | 'primaryKeyword'>[]
): Record<BlogCategorySlug, number> {
  const counts: Record<BlogCategorySlug, number> = {
    'artificial-intelligence': 0,
    'development-and-no-code': 0,
    'technical-troubleshooting': 0,
    'search-and-digital-visibility': 0,
    'technology-and-innovation': 0,
    'tutorials-and-guides': 0,
  };
  for (const post of posts) {
    const slug = resolveArticleCategorySlug(post);
    counts[slug] = (counts[slug] || 0) + 1;
  }
  return counts;
}

/**
 * Curated editorial selection from real published monographs:
 * 1 lead featured article + 3 supporting articles spanning distinct categories.
 */
const FEATURED_SLUGS = [
  'what-is-artificial-intelligence-complete-guide',
  'fine-tuning-vs-rag-adapting-ai-models',
  'limitations-of-generative-ai-hallucinations-bias-reliability',
  'future-of-machine-learning-and-intelligent-computing',
] as const;

export function selectFeaturedArticles(posts: readonly BlogPostSummary[]): {
  lead: BlogPostSummary | undefined;
  supporting: BlogPostSummary[];
} {
  if (posts.length === 0) return { lead: undefined, supporting: [] };
  const bySlug = new Map(posts.map((p) => [p.slug, p]));
  const picked: BlogPostSummary[] = [];

  for (const slug of FEATURED_SLUGS) {
    const found = bySlug.get(slug);
    if (found) picked.push(found);
  }
  for (const post of posts) {
    if (picked.length >= 4) break;
    if (!picked.some((p) => p.slug === post.slug)) {
      picked.push(post);
    }
  }

  return {
    lead: picked[0],
    supporting: picked.slice(1, 4),
  };
}
