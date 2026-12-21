import { SITE_URL } from '../config/siteConfig';
import { CORE_GEO_FAQS } from './geoFaqs';
import { PRICING_COMPARISON_MATRIX, VIZRA_PRICING_PLANS } from './pricingData';

export type KnowledgeSlug =
  | 'about-vizra'
  | 'omnia'
  | 'ai-models'
  | 'groq-models'
  | 'openrouter-models'
  | 'creative-tools'
  | 'features'
  | 'pricing'
  | 'technical-specifications'
  | 'security'
  | 'governance'
  | 'achievements'
  | 'faq';

export interface KnowledgeDocSection {
  heading: string;
  body: string;
  bullets?: string[];
  table?: {
    caption?: string;
    headers: string[];
    rows: string[][];
  };
}

export interface KnowledgePageRecord {
  slug: KnowledgeSlug;
  path: `/knowledge/${KnowledgeSlug}`;
  navLabel: string;
  category: string;
  title: string;
  metaTitle: string;
  description: string;
  lastUpdated: string;
  summary: string;
  sections: KnowledgeDocSection[];
  relatedLinks: { label: string; to: string }[];
  modelFilter?: 'all' | 'groq' | 'openrouter';
}

export const KNOWLEDGE_LAST_UPDATED = '2026-12-07';

export interface IntegratedModelRow {
  uid: string;
  providerId: string;
  providerName: string;
  exactModelId: string;
  vizraAliasId?: string;
  modelName: string;
  availabilityStatus: string;
  integrationStatus: string;
  capabilities: string[];
  contextWindow: number | null;
  pricingCategory: string;
  lastVerifiedAt: string;
  usageRestrictions: string;
}

export const BASELINE_INTEGRATED_MODELS: IntegratedModelRow[] = [
  {
    uid: 'google_gemini:omnia-1.0',
    providerId: 'google_gemini',
    providerName: 'Google AI (Gemini)',
    exactModelId: 'gemini-4-hydrogen',
    vizraAliasId: 'omnia-1.0',
    modelName: 'Omnia 1.0 (Gemini 4 Hydrogen)',
    availabilityStatus: 'available',
    integrationStatus: 'integrated_live',
    capabilities: ['chat', 'reasoning', 'coding', 'vision', 'multimodal', 'web_search', 'streaming'],
    contextWindow: 1048576,
    pricingCategory: 'tiered_platform',
    lastVerifiedAt: KNOWLEDGE_LAST_UPDATED,
    usageRestrictions: 'Protected server proxy (/api/chat, /api/research)',
  },
  {
    uid: 'google_gemini:gemini-3.1-flash-lite',
    providerId: 'google_gemini',
    providerName: 'Google AI (Gemini)',
    exactModelId: 'gemini-3.1-flash-lite',
    vizraAliasId: 'omnia-fast',
    modelName: 'Gemini 3.1 Flash Lite',
    availabilityStatus: 'available',
    integrationStatus: 'integrated_live',
    capabilities: ['chat', 'reasoning', 'coding', 'multimodal', 'web_search', 'streaming'],
    contextWindow: 1048576,
    pricingCategory: 'usage_based',
    lastVerifiedAt: KNOWLEDGE_LAST_UPDATED,
    usageRestrictions: 'Protected server proxy & automatic failover chain',
  },
  {
    uid: 'google_gemini:gemini-4-live',
    providerId: 'google_gemini',
    providerName: 'Google AI (Gemini)',
    exactModelId: 'gemini-4-live',
    modelName: 'Gemini 4 Live Voice',
    availabilityStatus: 'available',
    integrationStatus: 'integrated_live',
    capabilities: ['audio', 'realtime_voice', 'streaming'],
    contextWindow: 131072,
    pricingCategory: 'tiered_platform',
    lastVerifiedAt: KNOWLEDGE_LAST_UPDATED,
    usageRestrictions: 'Authenticated Omnia Adult (18+) only inside /ai',
  },
  {
    uid: 'google_gemini:lyria-3-clip-preview',
    providerId: 'google_gemini',
    providerName: 'Google AI (Lyria)',
    exactModelId: 'lyria-3-clip-preview',
    modelName: 'Lyria 3 AI Music Studio Preview',
    availabilityStatus: 'available',
    integrationStatus: 'integrated_live',
    capabilities: ['audio', 'music_generation'],
    contextWindow: null,
    pricingCategory: 'tiered_platform',
    lastVerifiedAt: KNOWLEDGE_LAST_UPDATED,
    usageRestrictions: 'Authenticated Adult (18+) only; embeds EU AI Act provenance',
  },
  {
    uid: 'groq:llama-3.3-70b-versatile',
    providerId: 'groq',
    providerName: 'Groq LPU',
    exactModelId: 'llama-3.3-70b-versatile',
    modelName: 'Llama 3.3 70B Versatile',
    availabilityStatus: 'available',
    integrationStatus: 'integrated_live',
    capabilities: ['chat', 'reasoning', 'coding', 'streaming'],
    contextWindow: 131072,
    pricingCategory: 'free',
    lastVerifiedAt: KNOWLEDGE_LAST_UPDATED,
    usageRestrictions: 'Requires server GROQ_API_KEY configuration',
  },
  {
    uid: 'groq:llama-3.1-8b-instant',
    providerId: 'groq',
    providerName: 'Groq LPU',
    exactModelId: 'llama-3.1-8b-instant',
    modelName: 'Llama 3.1 8B Instant',
    availabilityStatus: 'available',
    integrationStatus: 'integrated_live',
    capabilities: ['chat', 'coding', 'streaming'],
    contextWindow: 131072,
    pricingCategory: 'free',
    lastVerifiedAt: KNOWLEDGE_LAST_UPDATED,
    usageRestrictions: 'Low-latency Groq fallback route',
  },
  {
    uid: 'groq:deepseek-r1-distill-llama-70b',
    providerId: 'groq',
    providerName: 'Groq LPU',
    exactModelId: 'deepseek-r1-distill-llama-70b',
    modelName: 'DeepSeek R1 Distill Llama 70B',
    availabilityStatus: 'available',
    integrationStatus: 'integrated_live',
    capabilities: ['chat', 'reasoning', 'coding', 'streaming'],
    contextWindow: 131072,
    pricingCategory: 'free',
    lastVerifiedAt: KNOWLEDGE_LAST_UPDATED,
    usageRestrictions: 'Server Groq inference route',
  },
  {
    uid: 'openrouter:openrouter/free',
    providerId: 'openrouter',
    providerName: 'OpenRouter',
    exactModelId: 'openrouter/free',
    modelName: 'OpenRouter Free Router',
    availabilityStatus: 'limited_rate',
    integrationStatus: 'integrated_live',
    capabilities: ['chat', 'reasoning', 'coding', 'streaming'],
    contextWindow: 128000,
    pricingCategory: 'free',
    lastVerifiedAt: KNOWLEDGE_LAST_UPDATED,
    usageRestrictions: 'Subject to upstream OpenRouter free-tier rate limits and changes',
  },
];

export const KNOWLEDGE_PAGES: KnowledgePageRecord[] = [
  {
    slug: 'about-vizra',
    path: '/knowledge/about-vizra',
    navLabel: 'About VIZRA',
    category: 'Identity & Mission',
    title: 'About VIZRA — AI Creative Studio',
    metaTitle: 'About VIZRA — Founders & Mission | VIZRA Docs',
    description:
      'Verified identity overview of VIZRA AI Creative Studio, founders Aditya and Anish, core engineering principles, and the Omnia 1.0 platform mission.',
    lastUpdated: KNOWLEDGE_LAST_UPDATED,
    summary: `VIZRA (${SITE_URL}/) is a web-first AI creative studio and unified multimodal workspace powered by Omnia 1.0. Launched November 11, 2026 by Founder Aditya and Co-Founder Anish, VIZRA bridges conversational AI with structured 10-stage creative project execution.`,
    sections: [
      {
        heading: 'Official Platform Identity',
        body: 'VIZRA unites research, writing, design systems, code generation, scientific exploration, and project memory inside a single web workspace. Rather than separating chat prompts from finished creative deliverables, VIZRA preserves workspace context across iterations.',
        bullets: [
          'Product Name: VIZRA AI Creative Studio (powered by Omnia 1.0)',
          `Official Website: ${SITE_URL}/`,
          'Public Launch Date: November 11, 2026',
          'Leadership: Aditya (Founder — AI Developer, Product Architect, Creator) and Anish (Co-Founder — Development Collaborator & Technical Accuracy Reviewer)',
          'Editorial & Research Output: 32 audited AI & ML technical monographs localized across 105 world languages (/blog)',
        ],
      },
      {
        heading: 'Four Core Engineering Commitments',
        body: 'Every VIZRA surface adheres to transparent product disclosure and strict factual boundaries:',
        bullets: [
          'Response Proportionality: Direct, concise replies for simple questions; structured depth when engineering or creative complexity requires it.',
          'Zero Fabricated Citations: Research mode only displays verified HTTPS sources returned during retrieval and states uncertainty openly when evidence is missing.',
          'Honest Capability Labeling: Live features are separated explicitly from staged R&D modules (such as Temporal Video & Scene Synthesis and VIZRA Trade AI).',
          'Server-Side Credential Isolation: All AI provider keys remain exclusively in protected server proxies (/api/*).',
        ],
      },
    ],
    relatedLinks: [
      { label: 'About VIZRA Story Page', to: '/about' },
      { label: 'Omnia 1.0 Architecture', to: '/knowledge/omnia' },
      { label: 'Authors & Editorial Governance', to: '/knowledge/governance' },
      { label: 'Compare VIZRA vs Traditional Tools', to: '/compare' },
    ],
  },
  {
    slug: 'omnia',
    path: '/knowledge/omnia',
    navLabel: 'Omnia 1.0',
    category: 'Core AI Engine',
    title: 'Omnia 1.0 — Unified Multi-Provider AI Workspace',
    metaTitle: 'Omnia 1.0 Architecture & Modes | VIZRA Knowledge Base',
    description:
      'Technical guide to Omnia 1.0: reasoning modes, live Google Search grounding, Science Explorer, Browser-Local RAG, Audio Studio, and multi-provider routing.',
    lastUpdated: KNOWLEDGE_LAST_UPDATED,
    summary:
      'Omnia 1.0 is VIZRA’s conversational and multimodal workspace engine (/ai). It selects the appropriate reasoning depth, retrieves live web or scientific context, and routes requests across integrated Google Gemini, Groq LPU, and OpenRouter models with server-side failover.',
    sections: [
      {
        heading: 'Adaptive Omnia Workspace Modes',
        body: 'Users switch modes inside the Omnia composer depending on task speed and reasoning depth:',
        bullets: [
          'Quick Mode: Low-latency conversational synthesis for everyday ideation, drafting, and rapid Q&A.',
          'Think & Deep Think Modes: Extended step-by-step analytical reasoning for technical architecture, debugging, and structured planning.',
          'Research Mode: Live Google Search grounding paired with HTTPS source verification and clickable citation cards.',
          'Writing, Design & Code Modes: Tailored instruction profiles for bilingual/multilingual scripts (English, Hindi, Hinglish), dark/light UI systems, React/TypeScript, and GLSL fragment shaders.',
        ],
      },
      {
        heading: 'Connected Workspace Subsystems',
        body: 'Omnia 1.0 integrates directly with browser-local and server-protected tools inside VIZRA:',
        bullets: [
          'Multimodal File Inspection: Upload up to 5 images, PDFs, or code files per turn (10 MB max per file in standard chat) with server-side magic-byte checks.',
          'Browser-Local RAG: Client-side vector/document indexing up to 25 MB for private reference files.',
          'Science Explorer: Direct retrieval helpers for EMBL-EBI AlphaFold DB, NCBI PubChem, and PubMed.',
          'Audio Studio & Live Voice (Adult 18+ Only): Lyria 3 music generation previews (5–120s WAV with provenance) and WebSocket-backed Gemini Live Voice.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Integrated AI Models', to: '/knowledge/ai-models' },
      { label: 'Creative Tools Overview', to: '/knowledge/creative-tools' },
      { label: 'Technical Specifications', to: '/knowledge/technical-specifications' },
    ],
  },
  {
    slug: 'ai-models',
    path: '/knowledge/ai-models',
    navLabel: 'AI Models Directory',
    category: 'Model Intelligence',
    title: 'VIZRA Integrated AI Models Directory',
    metaTitle: 'Integrated AI Models Directory | VIZRA Knowledge Base',
    description:
      'Verified directory of AI models integrated inside VIZRA across Google AI, Groq, and OpenRouter with exact model IDs, capabilities, and context windows.',
    lastUpdated: KNOWLEDGE_LAST_UPDATED,
    summary:
      'VIZRA only lists models here that are actually integrated and configured for VIZRA routing. External provider catalog entries that have not been integrated into VIZRA are intentionally excluded from this supported models directory.',
    sections: [
      {
        heading: 'Model Integration Verification Policy',
        body: 'Each entry below displays the exact provider, exact model identifier, availability status in VIZRA, supported modalities/capabilities, verified context window, pricing status, and last verification date. Server runtime environment keys determine whether a fallback provider is live or waiting on credentials.',
      },
    ],
    relatedLinks: [
      { label: 'Groq Models in VIZRA', to: '/knowledge/groq-models' },
      { label: 'OpenRouter Models in VIZRA', to: '/knowledge/openrouter-models' },
      { label: 'Machine-Readable /llms.txt', to: '/llms.txt' },
    ],
    modelFilter: 'all',
  },
  {
    slug: 'groq-models',
    path: '/knowledge/groq-models',
    navLabel: 'Groq Models',
    category: 'Provider Integration',
    title: 'Groq LPU Models Integrated in VIZRA',
    metaTitle: 'Groq LPU Models in VIZRA | VIZRA Knowledge Base',
    description:
      'Exact Groq LPU chat and reasoning models integrated into VIZRA multi-provider routing with verified context windows, capabilities, and live status.',
    lastUpdated: KNOWLEDGE_LAST_UPDATED,
    summary:
      'VIZRA integrates Groq LPU inference strictly on the server for low-latency chat and reasoning failover. Only Groq models vetted and mapped into VIZRA’s router appear in the table below.',
    sections: [
      {
        heading: 'Role of Groq in VIZRA Multi-Provider Routing',
        body: 'Groq serves as VIZRA’s ultra-low-latency LPU inference layer alongside Google Gemini. Non-chat audio/guard utility models in Groq’s upstream catalog are excluded from VIZRA’s chat directory unless explicitly integrated.',
      },
    ],
    relatedLinks: [
      { label: 'All Integrated AI Models', to: '/knowledge/ai-models' },
      { label: 'OpenRouter Models in VIZRA', to: '/knowledge/openrouter-models' },
      { label: 'Omnia 1.0 Engine', to: '/knowledge/omnia' },
    ],
    modelFilter: 'groq',
  },
  {
    slug: 'openrouter-models',
    path: '/knowledge/openrouter-models',
    navLabel: 'OpenRouter Models',
    category: 'Provider Integration',
    title: 'OpenRouter Models Integrated in VIZRA',
    metaTitle: 'OpenRouter Free Models in VIZRA | VIZRA Docs',
    description:
      'Verified OpenRouter free-tier models integrated into VIZRA routing, separated from unintegrated catalog models with availability and rate-limit details.',
    lastUpdated: KNOWLEDGE_LAST_UPDATED,
    summary:
      'VIZRA integrates curated OpenRouter free-tier routing (such as openrouter/free) for resilient multi-model failover. Upstream free OpenRouter routes remain subject to upstream rate limits and provider availability changes.',
    sections: [
      {
        heading: 'Strict Separation from Unintegrated Catalog Models',
        body: 'Although VIZRA’s backend monitors OpenRouter’s public catalog for health and pricing audits, only models actively integrated and vetted inside VIZRA’s router are presented as supported VIZRA models here.',
      },
    ],
    relatedLinks: [
      { label: 'All Integrated AI Models', to: '/knowledge/ai-models' },
      { label: 'Groq Models in VIZRA', to: '/knowledge/groq-models' },
      { label: 'Pricing & Usage Limits', to: '/knowledge/pricing' },
    ],
    modelFilter: 'openrouter',
  },
  {
    slug: 'creative-tools',
    path: '/knowledge/creative-tools',
    navLabel: 'Creative Tools',
    category: 'Workflows & Studios',
    title: 'VIZRA Creative Tools & Studio Workflows',
    metaTitle: 'VIZRA Creative Tools & Studio Workflows | VIZRA Docs',
    description:
      'Complete guide to VIZRA live creative workflows, 60fps studio modules, 10-stage project manager, Prompt Optimizer, and clearly labeled staged prototypes.',
    lastUpdated: KNOWLEDGE_LAST_UPDATED,
    summary:
      'VIZRA combines seven live specialized creative workflows inside Omnia 1.0 with interactive studio engines, a 10-stage persistent project workspace (/workspace), a 3D showcase (/explore), and a signup-free Prompt Optimizer.',
    sections: [
      {
        heading: 'Live Creative Workflows (/tools & /ai)',
        body: 'All live workflows share project goals, design tokens, and uploaded references:',
        bullets: [
          'Editorial & Script Writing (Live): Long-form essays, video scripts, pitch decks, and multilingual drafting.',
          'Design System & Token Architect (Live): Dark/light typographic scales, contrast tokens, and component specs.',
          'Visual & Procedural Canvas Synthesis (Live): Concept art prompts, SVG compositions, and generative art helpers.',
          'React, TypeScript & GLSL Code (Live): Clean frontend components, state hooks, and 60fps WebGL fragment shaders.',
          'Executive Presentation Builder (Live): Structured slide narratives and concise talking points.',
          'Grounded Live Web Research (Live): Verified clickable HTTPS citations backed by Google Search grounding.',
          'Multimodal File & Code Audit (Live): Analyze uploaded PDFs, code repositories, logs, and screenshots.',
        ],
      },
      {
        heading: 'Staged & Experimental Modules (Transparently Labeled)',
        body: 'In keeping with VIZRA’s architectural honesty policy, in-development prototypes are never advertised as full production services:',
        bullets: [
          'Temporal Video & Scene Synthesis (/tools & /studio): In Staging — interactive storyboard concept preview only.',
          'Studio Roadmap Prototypes (/studio): Project Aether (Spatial Director), Harmonix, Chronos, Syndicate, Silicon, and Tactile remain in staging/planning.',
          'External OAuth Cloud Drive Connectors: Google Drive, GitHub, Figma, Canva, YouTube, Notion, and Dropbox remain staged pending external OAuth setup.',
          'VIZRA Trade AI: Pre-release ecosystem track in development — not live in production.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'AI Tools Hub', to: '/tools' },
      { label: 'Creative Studio & Roadmap', to: '/studio' },
      { label: 'Free AI Prompt Optimizer', to: '/free-ai-prompt-optimizer' },
    ],
  },
  {
    slug: 'features',
    path: '/knowledge/features',
    navLabel: 'Platform Features',
    category: 'Architecture',
    title: 'VIZRA Platform Features & 10-Stage Workflow',
    metaTitle: 'VIZRA Features & 10-Stage Memory | VIZRA Docs',
    description:
      'Architectural guide to VIZRA Four Core Pillars (Think, Create, Build, Explore), 5-step Idea-to-Finish pipeline, and 10-stage persistent workspace memory.',
    lastUpdated: KNOWLEDGE_LAST_UPDATED,
    summary:
      'VIZRA organizes creation around Four Core Pillars—Think, Create, Build, and Explore—connected by a 10-stage workspace that carries decisions, brand rules, and research citations from concept to final output.',
    sections: [
      {
        heading: 'Four Core Pillars',
        body: 'Every workspace route maps cleanly to four sequential creative phases:',
        bullets: [
          'Think: Multi-step reasoning, web-grounded verification, and Science Explorer lookups.',
          'Create: Scriptwriting, design tokens, visual direction, and audio composition previews.',
          'Build: React, TypeScript, GLSL shaders, and 10-stage structured project execution.',
          'Explore: 3D showcase inspection (/explore), starter prompts, and 105-language editorial learning (/blog).',
        ],
      },
      {
        heading: 'Persistent 10-Stage Project Context',
        body: 'Signed-in creators store project checkpoints in owner-isolated Cloud Firestore, while guest sessions can experiment locally in browser storage with JSON export.',
      },
    ],
    relatedLinks: [
      { label: 'Features Page', to: '/features' },
      { label: 'Public Documentation', to: '/docs' },
      { label: 'Compare VIZRA vs Alternatives', to: '/compare' },
    ],
  },
  {
    slug: 'pricing',
    path: '/knowledge/pricing',
    navLabel: 'Pricing & Compute',
    category: 'Plans & Quotas',
    title: 'VIZRA Pricing, Plans & Compute Allowances',
    metaTitle: 'VIZRA Pricing, Plans & Quotas | VIZRA Knowledge Base',
    description:
      'Transparent breakdown of VIZRA Creator Free ($0), Omnia Pro ($19/mo annual preview), and Studio & Team ($64/mo annual) plans with compute quotas.',
    lastUpdated: KNOWLEDGE_LAST_UPDATED,
    summary:
      'Creator Free ($0/month) is live now with zero credit card required. Omnia Pro ($19/mo annual or $24/mo monthly) is in commercial preview without active card billing yet, and VIZRA Studio & Team ($64/mo annual or $79/mo monthly) is open for waitlist registration.',
    sections: [
      {
        heading: 'Verified Plan Matrix',
        body: 'All prices, billing frequencies, compute quotas, AI model access levels, and support tiers below mirror the live VIZRA pricing surface:',
        table: {
          caption: 'VIZRA Official Plan & Compute Matrix',
          headers: ['Attribute', 'Creator Free', 'Omnia Pro', 'VIZRA Studio & Team'],
          rows: PRICING_COMPARISON_MATRIX.map((row) => [
            row.attribute,
            row.starter,
            row.pro,
            row.studio,
          ]),
        },
      },
      {
        heading: 'Commercial Billing Disclosure',
        body: 'Selecting Omnia Pro or VIZRA Studio & Team registers early-access interest or waitlist preference via /api/early-access for signed-in accounts without charging payment cards until commercial billing launches.',
        bullets: VIZRA_PRICING_PLANS.map(
          (p) => `${p.name} [${p.availabilityStatus}]: ${p.usageLimits}`
        ),
      },
    ],
    relatedLinks: [
      { label: 'Interactive Pricing Page', to: '/pricing' },
      { label: 'Compare VIZRA vs Traditional AI Tools', to: '/compare' },
      { label: 'Technical Limitations', to: '/knowledge/technical-specifications' },
    ],
  },
  {
    slug: 'technical-specifications',
    path: '/knowledge/technical-specifications',
    navLabel: 'Technical Specifications',
    category: 'System Bounds',
    title: 'VIZRA Technical Specifications & Operational Limits',
    metaTitle: 'VIZRA Technical Specifications & Limits | VIZRA Docs',
    description:
      'Published technical limits for VIZRA and Omnia 1.0: prompt length caps, file upload bounds, Browser-Local RAG quotas, rate limits, and stack details.',
    lastUpdated: KNOWLEDGE_LAST_UPDATED,
    summary:
      'VIZRA enforces deterministic input validation, file size boundaries, magic-byte inspection, and age-based safety gating on all backend APIs.',
    sections: [
      {
        heading: 'Input, Upload & Context Specifications',
        body: 'Verified operational limits enforced in VIZRA backend routes and client upload validators:',
        table: {
          caption: 'VIZRA Operational Boundaries (Verified Dec 2026)',
          headers: ['Specification', 'Verified Limit / Behavior'],
          rows: [
            ['Max Prompt Length', '50,000 characters (Omnia Adult 18+) · 25,000 characters (Omnia Youth)'],
            ['Chat Multimodal Uploads', 'Up to 5 files/turn, 10 MB/file (Adult) · 2 files/turn, 5 MB/file (Youth); up to 15 MB on Pro/Studio spec'],
            ['Binary Video Upload Analysis', 'Not supported in chat attachment inspection'],
            ['Browser-Local RAG Limit', 'Up to 25 MB local document index'],
            ['Rate Limits', '60 req/min on Creator Free; 240 req/min target on Omnia Pro (Preview)'],
            ['Audio Studio Clip Length', '5–120 seconds WAV synthesis (Adult 18+ only)'],
            ['External OAuth Connectors', 'In Staging / Unavailable (Drive, GitHub, Figma, Canva, YouTube, Notion, Dropbox)'],
            ['Web App Stack', 'React 19 + TypeScript + Vite + Tailwind CSS + Express/Vercel Serverless'],
          ],
        },
      },
    ],
    relatedLinks: [
      { label: 'Security & SSRF Architecture', to: '/knowledge/security' },
      { label: 'Public Documentation Centre', to: '/docs' },
      { label: 'Integrated AI Models', to: '/knowledge/ai-models' },
    ],
  },
  {
    slug: 'security',
    path: '/knowledge/security',
    navLabel: 'Security & Privacy',
    category: 'Trust & Safety',
    title: 'VIZRA Security, Privacy & Age Assurance Architecture',
    metaTitle: 'VIZRA Security, SSRF & Privacy Architecture | VIZRA Docs',
    description:
      'Overview of VIZRA server-side API proxy isolation, SSRF protection, magic-byte upload checks, Google Consent Mode v2, and Omnia Youth safety controls.',
    lastUpdated: KNOWLEDGE_LAST_UPDATED,
    summary:
      'VIZRA protects user data and platform infrastructure through strict server-side credential isolation, deterministic SSRF filtering, attachment verification, consent-gated analytics/advertising, and age assurance routing. VIZRA makes no unverified third-party certification claims.',
    sections: [
      {
        heading: 'Application & Network Security Controls',
        body: 'Implemented security boundaries active in the VIZRA production codebase:',
        bullets: [
          'Zero Client-Exposed API Keys: Google Gemini, Groq, and OpenRouter secrets live exclusively in server-side runtime environment variables and protected /api/* routes.',
          'Deterministic SSRF Defense: External URL verification checks DNS resolution and blocks loopback (127.0.0.1, ::1), RFC1918 private networks, and cloud metadata IPs (169.254.169.254).',
          'Upload Verification: Uploaded files undergo strict extension, MIME, size, and binary magic-byte inspection.',
          'Prompt Boundary Isolation: Untrusted retrieved data and user documents are wrapped with prompt-injection boundary protections.',
        ],
      },
      {
        heading: 'Privacy, Consent & Youth Safeguards',
        body: 'Privacy compliance controls implemented across VIZRA public and workspace surfaces:',
        bullets: [
          'Google Consent Mode v2 (Basic Consent Mode): Analytics and pending advertising scripts stay blocked until explicit user opt-in.',
          'Ad-Free Protected Workspaces: /ai, /workspace, /history, /settings, legal pages, /contact, and Omnia Youth accounts never load third-party ad tags.',
          'Omnia Adult (18+) & Omnia Youth Separation: Parental consent portal (/parental-consent) isolates minor accounts from Live Voice, unrestricted audio synthesis, and commercial placements.',
          'Data Rights & Erasure: Self-service JSON export and permanent account deletion are documented at /data-deletion.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Privacy Policy', to: '/privacy-policy' },
      { label: 'Account & Data Deletion', to: '/data-deletion' },
      { label: 'Editorial & Governance Standards', to: '/knowledge/governance' },
      { label: 'Cookie & Storage Policy', to: '/cookie-policy' },
    ],
  },
  {
    slug: 'governance',
    path: '/knowledge/governance',
    navLabel: 'Trust & Governance',
    category: 'Editorial & Legal',
    title: 'VIZRA Editorial Governance, Policies & Source Standards',
    metaTitle: 'Trust & Editorial Governance | VIZRA Knowledge Base',
    description:
      'VIZRA governance directory covering Editorial Policy, fact verification, AI Disclaimer, human editors Aditya and Anish, Privacy Policy, and Terms.',
    lastUpdated: KNOWLEDGE_LAST_UPDATED,
    summary:
      'Every technical article, platform comparison, and knowledge page published on VIZRA follows strict human editorial governance led by Founder Aditya and Co-Founder Anish, alongside clear legal, privacy, and AI usage disclosures.',
    sections: [
      {
        heading: 'Editorial Accountability & Citation Verification',
        body: 'AI tools assist with drafting and verification workflows, but AI systems never hold independent publishing authority:',
        bullets: [
          'Dual Human Approval: Aditya (AI Research Editor) and Anish (Technical Accuracy Reviewer) jointly sign off on editorial publications.',
          'Primary HTTPS Citations: Technical monographs cite primary papers, documentation, and standards rather than unverified blogs.',
          'Probabilistic AI Disclosure: Omnia outputs are probabilistic and require human review before production or professional reliance (/ai-disclaimer).',
          'Corrections Workflow: Readers can submit factual correction requests directly via /contact?topic=editorial-correction.',
        ],
      },
      {
        heading: 'Connected Governance & Legal Documents',
        body: 'Authoritative public policies accessible across VIZRA:',
        bullets: [
          'Editorial Policy & Fact Verification: /editorial-policy',
          'Authors, Editors & Technical Reviewers: /authors (/authors/aditya, /authors/anish)',
          'AI Content Disclaimer: /ai-disclaimer',
          'Privacy Policy: /privacy-policy',
          'Terms & Conditions: /terms-and-conditions',
          'Cookie & Storage Policy: /cookie-policy',
          'Advertising Disclosure: /advertising-disclosure',
          'Acceptable Use Policy: /acceptable-use-policy',
          "Children's Privacy: /childrens-privacy",
        ],
      },
    ],
    relatedLinks: [
      { label: 'Editorial Policy', to: '/editorial-policy' },
      { label: 'Authors & Editors', to: '/authors' },
      { label: 'AI Content Disclaimer', to: '/ai-disclaimer' },
      { label: 'Privacy Policy', to: '/privacy-policy' },
    ],
  },
  {
    slug: 'achievements',
    path: '/knowledge/achievements',
    navLabel: 'Achievements & Milestones',
    category: 'Platform History',
    title: 'VIZRA Public Milestones & Platform History',
    metaTitle: 'VIZRA Milestones & Platform History | VIZRA Docs',
    description:
      'Verified chronological milestones for VIZRA AI Creative Studio and Omnia 1.0, plus transparently sourced internal traffic reporting and metric standards.',
    lastUpdated: KNOWLEDGE_LAST_UPDATED,
    summary:
      'Chronological record of VIZRA’s public launch (November 11, 2026), engineering releases, 105-language editorial expansion, and reported early post-launch traffic milestones.',
    sections: [
      {
        heading: 'Traffic Metric Definitions & Reporting Standards',
        body: 'VIZRA distinguishes strictly between traffic metrics and never converts page views into active users or publishes unverified ranking claims:',
        bullets: [
          'Reported Post-Launch Traffic (Measurement Period: 12–13 days after launch; Reporting Date: November 24, 2026): 30M+ Daily Visitors and 35M+ Daily Page Views.',
          'Reporting Source: VIZRA Internal Traffic Analytics (self-reported internal analytics milestone; awaiting independent third-party audit).',
          'Metric Distinction: Daily Visitors and Unique Visitors measure visiting sessions/browsers; Daily Page Views measure total page impressions across routes; Active Users measure engaged workspace users—VIZRA never conflates page views with active users.',
        ],
      },
      {
        heading: 'Verified Engineering & Editorial Releases',
        body: 'Key documented releases in the VIZRA platform changelog:',
        bullets: [
          '2026-11-11: Public launch of VIZRA AI Creative Studio and Omnia 1.0 workspace.',
          '2026-11-30: Completion of 32 fact-checked technical AI & ML monographs (/blog).',
          '2026-12-03: Publication of Editorial Policy and human governance profiles (/editorial-policy, /authors).',
          '2026-12-06: Privacy, Cookie Consent Mode v2, Age Assurance, and Multi-Provider Failover v1.0.',
          '2026-12-07: 105-language blog localization, public /knowledge hub, /compare page, and /achievements page.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Full Achievements & Timeline Page', to: '/achievements' },
      { label: 'Structured Milestones API', to: '/ai-information/milestones' },
      { label: 'Editorial Blog', to: '/blog' },
    ],
  },
  {
    slug: 'faq',
    path: '/knowledge/faq',
    navLabel: 'Knowledge FAQ',
    category: 'Answers (GEO)',
    title: 'Frequently Asked Questions About VIZRA & Omnia 1.0',
    metaTitle: 'VIZRA FAQ — Models, Pricing & Limits | VIZRA Docs',
    description:
      'Direct, verifiable answers to common questions about VIZRA, Omnia 1.0, Groq and OpenRouter support, free access, technical limits, and documentation.',
    lastUpdated: KNOWLEDGE_LAST_UPDATED,
    summary:
      'Verified question-and-answer reference covering what VIZRA does, supported integrated models, pricing structure, operational boundaries, research grounding, and where to find documentation.',
    sections: CORE_GEO_FAQS.map((item) => ({
      heading: item.q,
      body: item.a,
    })),
    relatedLinks: [
      { label: 'Public Documentation Centre', to: '/docs' },
      { label: 'Compare VIZRA vs Traditional AI Tools', to: '/compare' },
      { label: 'Integrated AI Models', to: '/knowledge/ai-models' },
    ],
  },
];

export function getKnowledgePageBySlug(slug?: string): KnowledgePageRecord | undefined {
  if (!slug) return undefined;
  const clean = slug.trim().toLowerCase();
  return KNOWLEDGE_PAGES.find((p) => p.slug === clean);
}
