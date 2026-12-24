import type { BlogPost, BlogPostSummary } from './blog/types';

export type BlogCategorySlug =
  | 'ai-foundations'
  | 'machine-learning-and-systems'
  | 'generative-ai-and-llms'
  | 'technology-and-cybersecurity'
  | 'ai-automation';

export interface CuratedReadingStep {
  slug: string;
  label: string;
  rationale: string;
}

export interface BlogCategoryDefinition {
  slug: BlogCategorySlug;
  name: string;
  shortName: string;
  description: string;
  editorialIntro: readonly string[];
  curatedReadingOrder: readonly CuratedReadingStep[];
  topics: readonly string[];
  image: string;
  imageAlt: string;
  seoTitle: string;
  seoDescription: string;
}

export const BLOG_CATEGORIES: readonly BlogCategoryDefinition[] = [
  {
    slug: 'ai-foundations',
    name: 'AI Foundations',
    shortName: 'AI Foundations',
    description:
      'First-principles guides covering the history, mathematics, neural architectures, data pipelines, language processing, and computer vision foundations of modern artificial intelligence.',
    editorialIntro: [
      'Artificial intelligence did not emerge overnight from a single breakthrough in chatbots. Today’s frontier models rest on seven decades of foundational ideas spanning symbolic logic, statistical decision theory, gradient-optimized neural networks, specialized silicon hardware, large-scale data engineering, and domain-specific perception in language and vision. The AI Foundations collection on the VIZRA Blog is designed as a rigorous, self-contained curriculum for engineers, researchers, product builders, and technical readers who want to move past surface-level analogies and understand how intelligent systems actually operate from first principles.',
      'Rather than repeating press-release narratives, each monograph in this collection traces how core theoretical ideas connect to real-world engineering constraints. You will examine how symbolic rule engines gave way to statistical machine learning, how multi-layer perceptrons and convolutional networks learn hierarchical representations from raw pixels and tokens, why high-bandwidth memory and accelerator hardware dictate what architectures become practical, and how supervised, unsupervised, and reinforcement learning formulate fundamentally different optimization problems. Every mathematical equation is rendered cleanly alongside historical milestones, benchmark tables, and primary peer-reviewed literature from NeurIPS, ICML, ICLR, IEEE, Nature, and arXiv.',
      'We recommend approaching AI Foundations in a structured sequence. Begin with the complete architectural overview of artificial intelligence and its historical trajectory from symbolic systems to generative models, then build quantitative fluency through machine learning, deep learning, and neural networks. From there, examine the compute and data infrastructure that made modern scale possible—from GPUs and Google TPU v7 (Ironwood) to curated pre-training corpora—before completing the foundation with natural language processing and computer vision. By the end of this ten-article sequence, you will have the conceptual vocabulary and mathematical intuition needed to navigate advanced training systems, Transformers, and generative AI with precision.',
    ],
    curatedReadingOrder: [
      {
        slug: 'what-is-artificial-intelligence-complete-guide',
        label: 'Start Here — Complete AI Architecture Overview',
        rationale: 'Establishes the core taxonomy, capabilities, real-world deployments, and limits of modern AI.',
      },
      {
        slug: 'evolution-of-artificial-intelligence-rules-to-generative-ai',
        label: 'Step 2 — Historical Lineage from Rules to Foundation Models',
        rationale: 'Connects symbolic AI, expert systems, statistical learning, and deep learning milestones.',
      },
      {
        slug: 'machine-learning-explained-how-machines-learn-from-data',
        label: 'Step 3 — Statistical Learning & Generalization',
        rationale: 'Introduces loss functions, feature spaces, model families, and empirical risk minimization.',
      },
      {
        slug: 'neural-networks-explained-how-ai-processes-information',
        label: 'Step 4 — Neural Networks & Deep Representations',
        rationale: 'Explains forward propagation, nonlinear activations, backpropagation, and representation geometry.',
      },
      {
        slug: 'natural-language-processing-how-machines-understand-human-language',
        label: 'Step 5 — Language & Visual Perception Pillars',
        rationale: 'Bridges foundational representation learning directly into modern NLP and computer vision.',
      },
    ],
    topics: [
      'AI Architecture',
      'Machine Learning',
      'Deep Learning',
      'Neural Networks',
      'AI Hardware & Data',
      'NLP & Computer Vision',
    ],
    image: '/images/blog/categories/artificial-intelligence.jpg',
    imageAlt:
      'Minimalist glass and aluminum neural network sculpture with a crimson optical core representing AI Foundations',
    seoTitle: 'AI Foundations: Core Guides & Architecture — VIZRA Blog',
    seoDescription:
      'Explore ten primary-source guides on AI history, machine learning, deep learning, neural networks, compute hardware, data pipelines, NLP, and vision.',
  },
  {
    slug: 'machine-learning-and-systems',
    name: 'Machine Learning & Systems',
    shortName: 'ML & Systems',
    description:
      'Deep engineering monographs on model training pipelines, algorithms, gradient descent, overfitting, Transformers, foundation models, evaluation, edge deployment, and future computing.',
    editorialIntro: [
      'Knowing what a neural network looks like on a whiteboard is only half the story. Building machine learning systems that converge reliably, generalize beyond their training distribution, run within strict latency and power budgets, and behave predictably in production requires deep mastery of optimization, algorithms, architecture design, and statistical evaluation. The Machine Learning & Systems collection dives directly into the engineering mechanics that separate toy prototypes from durable, high-stakes AI infrastructure.',
      'Across ten peer-reviewed technical monographs, this track dissects the complete lifecycle of modern intelligent systems. We begin with end-to-end model training workflows—covering data splits, distributed parallelism, mixed-precision numerics, and checkpoint governance—alongside the algorithmic complexity principles that govern search, graph traversal, and dynamic programming. We then unpack the calculus of optimization through gradient descent, backpropagation, and adaptive optimizers like AdamW, followed by a rigorous treatment of overfitting, bias–variance trade-offs, regularization, and modern double descent.',
      'The second half of the collection focuses on modern architectural scale and deployment physics. You will study how foundation models unify pre-training across domains, how the Transformer self-attention mechanism replaced recurrence to unlock massive parallelism, and how production teams measure model quality using calibration metrics, ROC/PR curves, and contamination-resistant benchmarks. Finally, we examine the boundary between Narrow AI and AGI claims, explore hardware quantization and pruning for Edge AI on phones and embedded silicon, and survey the next decade of neuromorphic, photonic, and memory-centric computing. Follow the curated sequence below to progress systematically from training mechanics to frontier systems engineering.',
    ],
    curatedReadingOrder: [
      {
        slug: 'how-machine-learning-models-are-trained',
        label: 'Start Here — End-to-End ML Training Pipeline',
        rationale: 'Maps data preparation, optimization loops, distributed training, and production validation.',
      },
      {
        slug: 'gradient-descent-and-backpropagation-explained',
        label: 'Step 2 — Optimization Calculus & Backpropagation',
        rationale: 'Derives exact gradient flow, chain-rule updates, momentum, and AdamW stability.',
      },
      {
        slug: 'overfitting-and-underfitting-in-machine-learning',
        label: 'Step 3 — Generalization, Regularization & Double Descent',
        rationale: 'Diagnoses variance failures and explains why overparameterized models still generalize.',
      },
      {
        slug: 'understanding-transformers-architecture-behind-modern-ai',
        label: 'Step 4 — Canonical Transformer Architecture Guide',
        rationale: 'Breaks down scaled dot-product attention, multi-head projections, RoPE, and FlashAttention.',
      },
      {
        slug: 'how-ai-models-evaluate-and-generate-predictions',
        label: 'Step 5 — Evaluation Metrics, Calibration & Edge Systems',
        rationale: 'Connects rigorous benchmark evaluation directly to Foundation Models and Edge AI deployment.',
      },
    ],
    topics: [
      'Model Training',
      'Optimization & Math',
      'Transformers',
      'Foundation Models',
      'Evaluation & Calibration',
      'Edge AI & Systems',
    ],
    image: '/images/blog/categories/technical-troubleshooting.jpg',
    imageAlt:
      'Precision modular diagnostic hardware and circuit schematics representing Machine Learning and Systems engineering',
    seoTitle: 'Machine Learning & Systems Engineering Guides — VIZRA Blog',
    seoDescription:
      'Master ML model training, gradient descent, overfitting, Transformers, foundation models, evaluation calibration, and Edge AI hardware engineering.',
  },
  {
    slug: 'generative-ai-and-llms',
    name: 'Generative AI & LLMs',
    shortName: 'Generative AI & LLMs',
    description:
      'Comprehensive technical monographs on generative modeling, large language models, diffusion image and video synthesis, multimodal AI, neural speech, prompting, context memory, RAG, and reliability.',
    editorialIntro: [
      'Generative AI transformed computing from deterministic software that retrieves and classifies information into probabilistic engines capable of synthesizing fluent language, photorealistic imagery, coherent video, expressive speech, and executable code. Yet the rapid pace of commercial releases has left a wide gap between flashy demos and genuine architectural understanding. The Generative AI & LLMs collection provides ten deeply sourced engineering guides built to explain how modern generative systems work under the hood—and where they predictably fail in production.',
      'This series covers every major generative modality alongside the applied engineering disciplines required to ship reliable AI products. Starting from the mathematical distinction between discriminative and generative probability distributions, you will trace how large language models progress from next-token pre-training through post-training alignment (SFT, DPO, and RLVR), how latent diffusion and flow-matching models synthesize high-resolution images, how 3D causal VAEs and spatiotemporal Transformers generate video, and how native multimodal encoders and full-duplex speech architectures fuse vision, audio, and text.',
      'Because model selection alone rarely determines production success, the final four monographs focus on applied LLM engineering and reliability governance. You will learn evidence-based prompt engineering grounded in evaluation harnesses, dissect subword tokenization, KV cache scaling, and million-token context limits, compare LoRA/QLoRA fine-tuning against hybrid Retrieval-Augmented Generation (RAG) and RAFT, and confront the root causes of hallucinations, sycophancy, and algorithmic bias. Use the reading order below to move cleanly from generative fundamentals to production-ready LLM architecture.',
    ],
    curatedReadingOrder: [
      {
        slug: 'what-is-generative-ai-and-how-does-it-work',
        label: 'Start Here — Generative AI Systems Blueprint',
        rationale: 'Unifies autoregression, diffusion, flow matching, and multimodal synthesis in one framework.',
      },
      {
        slug: 'large-language-models-technology-behind-ai-chatbots',
        label: 'Step 2 — Inside Large Language Models',
        rationale: 'Explains pre-training, post-training alignment, KV caching, and reasoning-model decoding.',
      },
      {
        slug: 'understanding-tokens-context-windows-ai-memory',
        label: 'Step 3 — Tokens, Context Windows & AI Memory',
        rationale: 'Quantifies BPE tokenization, attention memory walls, and lost-in-the-middle degradation.',
      },
      {
        slug: 'fine-tuning-vs-rag-adapting-ai-models',
        label: 'Step 4 — Adapting Models: Fine-Tuning vs. RAG',
        rationale: 'Provides concrete engineering trade-offs across LoRA, DPO, Hybrid RAG, and RAFT.',
      },
      {
        slug: 'limitations-of-generative-ai-hallucinations-bias-reliability',
        label: 'Step 5 — Reliability, Hallucinations & Mitigation',
        rationale: 'Audits statistical failure modes, documented incidents, and production verification controls.',
      },
    ],
    topics: [
      'Large Language Models',
      'Diffusion & Video AI',
      'Multimodal & Voice AI',
      'Prompt Engineering',
      'Tokens & Context Memory',
      'Fine-Tuning, RAG & Safety',
    ],
    image: '/images/blog/categories/tutorials-and-guides.jpg',
    imageAlt:
      'Serene technical documentation workspace with architectural guidebooks representing Generative AI and LLMs',
    seoTitle: 'Generative AI & LLMs: Architecture & Guides — VIZRA Blog',
    seoDescription:
      'Deep technical guides on LLMs, diffusion image and video models, multimodal AI, neural speech, prompting, context windows, RAG, and AI reliability.',
  },
  {
    slug: 'technology-and-cybersecurity',
    name: 'Technology & Cybersecurity',
    shortName: 'Tech & Cybersecurity',
    description:
      'Affiliate-free technical investigations into network privacy, defensive cybersecurity, hardware protocols, signal physics, and everyday computing infrastructure.',
    editorialIntro: [
      'Everyday technology hides extraordinary layers of protocol engineering, cryptography, and physical constraints beneath deceptively simple consumer interfaces. A green shield icon in a VPN client promises total online invisibility; an identical stainless-steel USB-C plug promises universal compatibility across every laptop, display, and charger on your desk. When those abstractions leak—when targeted ads still follow you across VPN servers or an external 4K monitor stays stubbornly black—marketing brochures rarely explain why. The Technology & Cybersecurity collection publishes independent, affiliate-free deep dives that open the black box and trace every claim back to primary IETF RFCs, hardware specifications, and empirical studies.',
      'Unlike affiliate-driven consumer review sites that rank subscriptions or cables by commission payout, every investigation in this collection is strictly educational, vendor-independent, and grounded in verifiable engineering evidence. Our cybersecurity reporting examines defense-in-depth across all seven networking layers: how Layer 3 WireGuard tunnels shift trust rather than erasing it, how stateless browser fingerprinting accumulates identifying entropy without cookies, how JA4 TLS handshakes and plaintext SNI expose metadata, and how dual-stack IPv6 and WebRTC STUN packets bypass running tunnels.',
      'Our companion hardware explainers apply the exact same primary-source rigor to physical computing infrastructure—dissecting CT scans of 24-pin versus 16-pin USB-C connectors, VCONN E-Marker microcontrollers, USB Power Delivery 3.1 Extended Power Range 240W safety physics, PAM3 three-level voltage signaling, and packet-switched USB4 tunneling. Every article pairs plain-English intuition callouts and interactive technical diagrams with step-by-step defensive audits you can run on your own devices without specialized laboratory gear. Start with either flagship investigation below to explore how hidden protocol layers shape modern privacy and hardware performance.',
    ],
    curatedReadingOrder: [
      {
        slug: 'why-vpn-doesnt-make-you-anonymous',
        label: 'Flagship Investigation 01 — Network Privacy & Defensive Cybersecurity',
        rationale: 'Deconstructs VPN trust shifting, 18.1-bit browser fingerprinting, JA4 TLS handshakes, and DNS/IPv6/WebRTC leaks.',
      },
      {
        slug: 'why-usb-c-cables-differ-in-speed',
        label: 'Flagship Investigation 02 — Hardware Protocols & Signal Physics',
        rationale: 'Reveals 24-pin vs. 16-pin wiring, E-Marker VCONN handshakes, USB PD 3.1 240W safety, PAM3 signaling, and USB4 tunneling.',
      },
    ],
    topics: [
      'Defensive Cybersecurity',
      'Network Privacy & VPNs',
      'Browser Fingerprinting',
      'Hardware Protocols',
      'USB4 & Signal Physics',
      'Systems Investigations',
    ],
    image: '/images/blog/categories/technology-and-innovation.jpg',
    imageAlt:
      'Macro studio photograph of silicon circuitry and optical waveguides representing Technology and Cybersecurity',
    seoTitle: 'Technology & Cybersecurity Investigations — VIZRA Blog',
    seoDescription:
      'Independent, affiliate-free technical investigations into VPN privacy myths, browser fingerprinting, DNS leaks, USB-C E-Marker chips, and USB4 physics.',
  },
  {
    slug: 'ai-automation',
    name: 'AI Automation',
    shortName: 'AI Automation',
    description:
      'Practical engineering blueprints for building guarded AI agents, n8n workflows, Gemini structured outputs, MCP tool integrations, and production-ready automations.',
    editorialIntro: [
      'Moving an AI prototype from a fragile weekend demo into a dependable automation that handles real customer messages, API rate limits, and overnight traffic spikes requires a different discipline than prompt tweaking alone. The AI Automation collection on the VIZRA Blog publishes step-by-step engineering tutorials grounded in hybrid orchestration: deterministic workflow pipes handling triggers, validation, deduplication, and audit logging, wrapped around tightly bounded LLM reasoning and authenticated human approval gates.',
      'Every guide in this track focuses on verifiable unit economics and transparent trade-offs—comparing execution-based versus credit-based and task-based billing across n8n, Make.com, Zapier, Activepieces, and Lindy.ai, breaking down live input/output/cached token math across Google Gemini, OpenAI, and Anthropic Claude, and documenting stateless Model Context Protocol (MCP) integrations, schema-constrained JSON decoding, and real-world failure modes such as webhook echo loops, HTTP 200 schema drift, WhatsApp Business error 131047, runaway iteration bills, and HTTP 429 bursts.',
      'Start with our flagship 2027 tutorial below to build a guarded support-triage and lead-qualification agent with n8n and Gemini from scratch, complete with copy-paste prompts, a strict cross-provider JSON Schema, CSV templates, an illustrative starter workflow JSON, twelve architectural diagrams, and a staged deployment checklist.',
    ],
    curatedReadingOrder: [
      {
        slug: 'how-to-build-ai-agent-n8n-gemini-2027',
        label: 'Flagship Guide — Build Your First AI Agent with n8n and Gemini (2027)',
        rationale: 'Walks from beginner hybrid architecture through a guarded support-triage build, MCP 2026-07-28, API pricing math, failure prevention, and pre-deployment evals.',
      },
    ],
    topics: [
      'AI Agents & Workflows',
      'n8n & Gemini',
      'Model Context Protocol',
      'Structured JSON Outputs',
      'Human-in-the-Loop Safety',
      'API Cost Economics',
    ],
    image: '/images/blog/categories/ai-automation.jpg',
    imageAlt:
      'Dark slate and crimson isometric illustration of a guarded AI automation control room with structured routing and human approval shield representing AI Automation',
    seoTitle: 'AI Automation Guides: n8n, Gemini & MCP — VIZRA Blog',
    seoDescription:
      'Practical tutorials on building guarded AI agents, n8n workflows, Gemini structured JSON outputs, MCP integrations, and reliable automation systems.',
  },
] as const;

const CATEGORY_MAP = new Map<string, BlogCategoryDefinition>(
  BLOG_CATEGORIES.map((cat) => [cat.slug, cat])
);

/**
 * Legacy category slug redirect map for clean 301 consolidation.
 */
export const LEGACY_CATEGORY_REDIRECTS: Record<string, string> = {
  '/blog/category/artificial-intelligence': '/blog/category/ai-foundations',
  '/blog/category/technology-and-innovation': '/blog/category/technology-and-cybersecurity',
  '/blog/category/tutorials-and-guides': '/blog/category/generative-ai-and-llms',
  '/blog/category/technical-troubleshooting': '/blog/category/technology-and-cybersecurity',
  '/blog/category/development-and-no-code': '/blog',
  '/blog/category/search-and-digital-visibility': '/blog',
};

/**
 * Explicit primary editorial taxonomy mapping for all 33 published VIZRA monographs:
 * - AI Foundations: Articles #01–#10
 * - Machine Learning & Systems: Articles #11–#20
 * - Generative AI & LLMs: Articles #21–#30
 * - Technology & Cybersecurity: Articles #31–#32
 * - AI Automation: Article #33+
 */
const SLUG_TO_EDITORIAL_CATEGORY: Record<string, BlogCategorySlug> = {
  // AI Foundations (Articles #01–#10)
  'evolution-of-artificial-intelligence-rules-to-generative-ai': 'ai-foundations',
  'what-is-artificial-intelligence-complete-guide': 'ai-foundations',
  'machine-learning-explained-how-machines-learn-from-data': 'ai-foundations',
  'deep-learning-understanding-modern-ai': 'ai-foundations',
  'neural-networks-explained-how-ai-processes-information': 'ai-foundations',
  'history-of-computing-and-role-in-artificial-intelligence': 'ai-foundations',
  'supervised-unsupervised-reinforcement-learning-explained': 'ai-foundations',
  'how-data-powers-modern-artificial-intelligence': 'ai-foundations',
  'natural-language-processing-how-machines-understand-human-language': 'ai-foundations',
  'computer-vision-how-ai-interprets-images-and-videos': 'ai-foundations',

  // Machine Learning & Systems (Articles #11–#20)
  'how-machine-learning-models-are-trained': 'machine-learning-and-systems',
  'understanding-algorithms-foundation-of-intelligent-systems': 'machine-learning-and-systems',
  'gradient-descent-and-backpropagation-explained': 'machine-learning-and-systems',
  'overfitting-and-underfitting-in-machine-learning': 'machine-learning-and-systems',
  'what-are-foundation-models': 'machine-learning-and-systems',
  'understanding-transformers-architecture-behind-modern-ai': 'machine-learning-and-systems',
  'how-ai-models-evaluate-and-generate-predictions': 'machine-learning-and-systems',
  'narrow-ai-vs-general-ai-vs-superintelligence': 'machine-learning-and-systems',
  'edge-ai-bringing-artificial-intelligence-to-everyday-devices': 'machine-learning-and-systems',
  'future-of-machine-learning-and-intelligent-computing': 'machine-learning-and-systems',

  // Generative AI & LLMs (Articles #21–#30)
  'what-is-generative-ai-and-how-does-it-work': 'generative-ai-and-llms',
  'large-language-models-technology-behind-ai-chatbots': 'generative-ai-and-llms',
  'how-ai-image-generation-works': 'generative-ai-and-llms',
  'how-ai-video-generation-is-transforming-digital-media': 'generative-ai-and-llms',
  'understanding-multimodal-artificial-intelligence': 'generative-ai-and-llms',
  'how-ai-voice-and-speech-generation-work': 'generative-ai-and-llms',
  'prompt-engineering-communicating-effectively-with-ai': 'generative-ai-and-llms',
  'understanding-tokens-context-windows-ai-memory': 'generative-ai-and-llms',
  'fine-tuning-vs-rag-adapting-ai-models': 'generative-ai-and-llms',
  'limitations-of-generative-ai-hallucinations-bias-reliability': 'generative-ai-and-llms',

  // Technology & Cybersecurity (Articles #31–#32)
  'why-vpn-doesnt-make-you-anonymous': 'technology-and-cybersecurity',
  'why-usb-c-cables-differ-in-speed': 'technology-and-cybersecurity',

  // AI Automation (Article #33+)
  'how-to-build-ai-agent-n8n-gemini-2027': 'ai-automation',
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
  if (/\b(ai automation|ai agent|n8n|mcp|model context protocol|webhook|zapier|make\.com|activepieces|lindy|human-in-the-loop|workflow automation)\b/.test(combined)) {
    return 'ai-automation';
  }
  if (/\b(vpn|cybersecurity|privacy|dns|usb-c|usb4|hardware|security|protocol|network)\b/.test(combined)) {
    return 'technology-and-cybersecurity';
  }
  if (/\b(generative|llm|chatbot|diffusion|multimodal|voice|speech|prompt|token|context window|rag|fine-tuning|hallucination)\b/.test(combined)) {
    return 'generative-ai-and-llms';
  }
  if (/\b(train|algorithm|gradient|backprop|overfitting|foundation model|transformer|evaluat|edge ai|superintelligence|systems)\b/.test(combined)) {
    return 'machine-learning-and-systems';
  }
  return 'ai-foundations';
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
    'ai-foundations': 0,
    'machine-learning-and-systems': 0,
    'generative-ai-and-llms': 0,
    'technology-and-cybersecurity': 0,
    'ai-automation': 0,
  };
  for (const post of posts) {
    const slug = resolveArticleCategorySlug(post);
    counts[slug] = (counts[slug] || 0) + 1;
  }
  return counts;
}

/**
 * Curated editorial selection from real published monographs:
 * 1 lead featured article + 3 supporting articles spanning all 4 canonical categories.
 */
const FEATURED_SLUGS = [
  'what-is-artificial-intelligence-complete-guide',
  'why-usb-c-cables-differ-in-speed',
  'fine-tuning-vs-rag-adapting-ai-models',
  'understanding-transformers-architecture-behind-modern-ai',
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
