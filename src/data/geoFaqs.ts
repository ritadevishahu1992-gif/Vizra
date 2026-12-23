export interface GeoFaqItem {
  id: string;
  q: string;
  a: string;
  linkPath?: string;
  linkLabel?: string;
}

export const CORE_GEO_FAQS: GeoFaqItem[] = [
  {
    id: 'what-is-vizra',
    q: 'What is VIZRA?',
    a: 'VIZRA is a web-based AI creative studio and unified workspace powered by Omnia 1.0. It brings conversational reasoning, web-grounded research, script and editorial writing, design system creation, React and GLSL code generation, browser-local RAG, AI music composition, and 10-stage project workflows together in one platform.',
    linkPath: '/about',
    linkLabel: 'Read About VIZRA',
  },
  {
    id: 'what-is-omnia',
    q: 'What is Omnia 1.0?',
    a: 'Omnia 1.0 is the core multi-provider AI workspace engine inside VIZRA (/ai). It supports Quick, Think, Deep Think, Research, Writing, Design, and Code modes with streaming responses, file and code analysis, clickable HTTPS search citations, and resilient multi-provider routing.',
    linkPath: '/knowledge/omnia',
    linkLabel: 'Explore Omnia 1.0',
  },
  {
    id: 'when-did-vizra-launch',
    q: 'When did VIZRA officially launch?',
    a: 'VIZRA AI Creative Studio and Omnia 1.0 officially launched to the public on November 25, 2026. Earlier dates—such as the November 11, 2026 legal policy effective date and November 17, 2026 documentation v2.0.0 baseline—reflect pre-launch baselines rather than the official public launch date.',
    linkPath: '/about',
    linkLabel: 'View Launch History',
  },
  {
    id: 'what-can-users-create',
    q: 'What can users create with VIZRA?',
    a: 'Users can draft long-form articles, scripts, and presentation decks; architect dark/light design systems; generate procedural canvas and SVG graphics; write React, TypeScript, and WebGL/GLSL shaders; conduct source-cited web and scientific research; compose short AI music clips (Adult 18+); and track 10-stage creative projects. Temporal Video & Scene Synthesis remains clearly labeled in staging.',
    linkPath: '/knowledge/creative-tools',
    linkLabel: 'View Creative Tools',
  },
  {
    id: 'which-models-supported',
    q: 'Which AI models does VIZRA support?',
    a: 'VIZRA integrates Google Gemini models as its primary engine (including gemini-4-hydrogen, gemini-3.1-flash-lite, gemini-4-live, gemini-embedding-2, and Lyria audio preview models), alongside integrated Groq LPU chat models and curated OpenRouter free-tier failover models. Only models verified and routed on VIZRA servers are listed as supported.',
    linkPath: '/knowledge/ai-models',
    linkLabel: 'Inspect Integrated Models',
  },
  {
    id: 'does-vizra-support-groq',
    q: 'Does VIZRA support Groq?',
    a: 'Yes. VIZRA integrates Groq LPU inference for fast chat and reasoning failover on the server when configured—supporting integrated models such as llama-3.3-70b-versatile, llama-3.1-8b-instant, deepseek-r1-distill-llama-70b, qwen-qwq-32b, and gemma2-9b-it while auditing compatibility before enabling new models.',
    linkPath: '/knowledge/ai-models',
    linkLabel: 'Integrated AI Models Directory',
  },
  {
    id: 'does-vizra-support-openrouter',
    q: 'Does VIZRA support OpenRouter?',
    a: 'Yes. VIZRA integrates curated OpenRouter free-tier chat routing (such as openrouter/free) for additional model diversity and failover. Upstream free OpenRouter models remain subject to external provider rate limits and periodic availability changes.',
    linkPath: '/knowledge/ai-models',
    linkLabel: 'Integrated AI Models Directory',
  },
  {
    id: 'is-vizra-free',
    q: 'Is VIZRA free?',
    a: 'Yes. Creator Free ($0 forever, no credit card required) is live today with Omnia 1.0 modes, grounded search citations, 60 requests/min rate limits, 10 MB uploads, up to 3 active 10-stage projects, and the Free AI Prompt Optimizer. Omnia Pro ($19/mo annual or $24/mo monthly) is in commercial preview without charging cards yet, and VIZRA Studio & Team ($64/mo annual or $79/mo monthly) is open for waitlist registration.',
    linkPath: '/pricing',
    linkLabel: 'Pricing & Compute Details',
  },
  {
    id: 'technical-limitations',
    q: "What are VIZRA's technical limitations?",
    a: 'Prompts are capped at 50,000 characters (25,000 for Omnia Youth), chat uploads support up to 5 files at 10 MB each (15 MB tier capacity; binary video uploads are not analyzed in chat), browser-local RAG indexes up to 25 MB, Temporal Video & Scene Synthesis and external OAuth drive connectors remain staged/unavailable, and Live Voice and AI Music Studio are restricted to verified Adult 18+ users.',
    linkPath: '/docs',
    linkLabel: 'Full Technical Documentation',
  },
  {
    id: 'who-is-vizra-designed-for',
    q: 'Who is VIZRA designed for?',
    a: 'VIZRA is built for individual creators, motion and visual designers, frontend and WebGL developers, students and researchers, writers and script editors, and creative teams looking to move from early prompts to finished multi-stage projects without juggling disconnected tools.',
    linkPath: '/compare',
    linkLabel: 'Compare Workflows',
  },
  {
    id: 'research-and-sources',
    q: 'How does VIZRA handle research and sources?',
    a: 'In Research mode, VIZRA grounds responses with live web search, verifies returned URLs for HTTPS reachability while blocking private/metadata networks (SSRF defense), and attaches clickable source links. When reliable sources cannot be retrieved, Omnia states the uncertainty openly instead of fabricating citations.',
    linkPath: '/editorial-policy',
    linkLabel: 'Editorial & Citation Policy',
  },
  {
    id: 'where-to-find-docs',
    q: 'Where can users find VIZRA documentation?',
    a: 'Complete user guides live in the A–Z Public Documentation Centre at /docs, structured reference guides live in the Public Knowledge Base at /knowledge, and machine-readable indexes are published at /llms.txt and /llms-full.txt.',
    linkPath: '/docs',
    linkLabel: 'Open Documentation',
  },
];

export const PRICING_FAQS: GeoFaqItem[] = [
  {
    id: 'pricing-free-start',
    q: 'Can I start using VIZRA for free without a credit card?',
    a: 'Yes. Creator Free ($0 forever) lets you use Omnia 1.0 conversations, grounded search citations, 3 active guided projects, and the Prompt Optimizer without entering any payment card.',
  },
  {
    id: 'pricing-preview-billing',
    q: 'Are paid Omnia Pro and Studio plans billing right now?',
    a: 'No. Omnia Pro ($19/mo annual or $24/mo monthly) is in commercial preview and VIZRA Studio ($64/mo annual or $79/mo monthly) is on waitlist. Signed-in users can register plan preferences without being charged until commercial checkout launches.',
  },
  {
    id: 'pricing-downgrade',
    q: 'What happens to my projects if I stay on or return to Creator Free?',
    a: 'Your saved projects, conversations, and files are never deleted. On Creator Free, up to 3 projects remain actively editable while additional projects stay archived safely in read-only mode.',
  },
  {
    id: 'pricing-team-academic',
    q: 'Do you offer custom team or academic studio access?',
    a: 'Yes. Studios, schools, and research teams can request tailored concurrency quotas and dedicated onboarding through /contact.',
  },
];

export const HOMEPAGE_BEGINNER_FAQS: GeoFaqItem[] = [
  {
    id: 'home-what-is-vizra',
    q: 'What is VIZRA?',
    a: 'VIZRA is an all-in-one AI workspace where you can ask questions, research topics with real sources, review files, write drafts, design visual concepts, and write code—all in one place.',
    linkPath: '/about',
    linkLabel: 'Learn more about VIZRA',
  },
  {
    id: 'home-what-is-omnia',
    q: 'What is Omnia, and how is it different from VIZRA?',
    a: 'VIZRA is the overall workspace platform, and Omnia is the AI assistant built inside it. When you open the workspace, Omnia helps you answer questions, research with citations, write, analyze files, and build ideas—and experienced users can also open advanced model controls whenever they want.',
    linkPath: '/ai',
    linkLabel: 'Open Omnia in VIZRA',
  },
  {
    id: 'home-beginner-friendly',
    q: 'Do I need technical AI knowledge to get started?',
    a: 'Not at all. You can type in plain, everyday language just like messaging a teammate. If you are completely new to AI, you can take our optional 60-second beginner guide or try the Free Prompt Optimizer to see helpful examples right away.',
    linkPath: '/free-ai-prompt-optimizer',
    linkLabel: 'Try the Free Prompt Optimizer',
  },
  {
    id: 'home-availability',
    q: 'Which features are available today vs. coming soon?',
    a: 'Available today: Omnia conversations (Quick, Think, Research, Create, Code, and Analyze modes), live web search citations, document and image uploads, Creative Studio visual modules, and the Free Prompt Optimizer. Video & Scene Direction and direct third-party cloud connectors (like Google Drive, Notion, and Figma sync) are clearly labeled Coming Soon on our Product Roadmap.',
    linkPath: '/roadmap',
    linkLabel: 'View the Product Roadmap',
  },
  {
    id: 'home-pricing',
    q: 'Can I use VIZRA for free?',
    a: 'Yes. Creator Free ($0 forever, no credit card required) is live today with Omnia modes, verified web research, file uploads, up to 3 active projects, and the Free Prompt Optimizer. Paid tiers are currently in preview/waitlist and do not charge cards yet.',
    linkPath: '/pricing',
    linkLabel: 'Compare plans',
  },
  {
    id: 'home-advanced-models',
    q: 'Can experienced users choose specific AI models?',
    a: 'Yes. Beginners never have to worry about model names—Omnia picks a balanced default automatically. Power users and developers can open the model selector inside Omnia anytime to switch between available models and adjust reasoning depth.',
    linkPath: '/knowledge/ai-models',
    linkLabel: 'View supported models',
  },
];

export function buildFaqPageSchema(items: GeoFaqItem[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.a,
      },
    })),
  };
}
