export type CollaborationStatus = 'running' | 'active-integration' | 'open-program';

export interface CollaborationBenefit {
  id: string;
  index: string;
  title: string;
  description: string;
  deliverable: string;
}

export interface CollaborationWorkflowStep {
  id: string;
  label: string;
  scenario: string;
  partnerStageTitle: string;
  partnerStageDetail: string;
  vizraStageTitle: string;
  vizraStageDetail: string;
  userOutcome: string;
  vizraOutcome: string;
  actionLabel: string;
  actionPath: string;
}

export interface CollaborationProgram {
  id: string;
  slug: string;
  partnerName: string;
  title: string;
  status: CollaborationStatus;
  statusLabel: string;
  category: string;
  startedLabel: string;
  isFlagship?: boolean;
  headline: string;
  summary: string;
  accessPath: string;
  accessLabel: string;
  userFeatures: CollaborationBenefit[];
  vizraFeatures: CollaborationBenefit[];
  workflows?: CollaborationWorkflowStep[];
}

export const COLLABORATION_PROGRAMS: CollaborationProgram[] = [
  {
    id: 'vizra-chatgpt',
    slug: 'vizra-chatgpt',
    partnerName: 'ChatGPT',
    title: 'VIZRA × ChatGPT',
    status: 'running',
    statusLabel: 'Running Collaboration',
    category: 'Conversational AI & Creative Studio Workflow',
    startedLabel: 'Running Now · 2026 Program',
    isFlagship: true,
    headline:
      'Bridge everyday ChatGPT ideation directly into VIZRA Omnia 1.0’s persistent 10-stage creative studio.',
    summary:
      'Our flagship running collaboration aligns ChatGPT’s conversational drafting and prompt ideation with VIZRA’s structured multimodal production workspace—so creators move smoothly from raw ideas to finished visuals, shaders, grounded research, code, and audio while both ecosystems grow together.',
    accessPath: '/ai',
    accessLabel: 'Try in Omnia 1.0',
    userFeatures: [
      {
        id: 'cgpt-u-1',
        index: '01',
        title: 'Direct ChatGPT-to-VIZRA Context Handoff',
        description:
          'Bring scripts, campaign briefs, research outlines, and rough prompts drafted in ChatGPT straight into VIZRA’s 10-stage creative project pipeline without rebuilding context from scratch.',
        deliverable: 'Persistent 10-stage studio memory',
      },
      {
        id: 'cgpt-u-2',
        index: '02',
        title: 'Production-Ready Prompt Optimization',
        description:
          'Convert conversational ChatGPT concepts into structured art-direction, motion storyboarding, WebGL/GLSL shader, and Lyria 3 audio prompts using VIZRA’s free optimizer and Omnia presets.',
        deliverable: 'Structured multimodal prompt blueprints',
      },
      {
        id: 'cgpt-u-3',
        index: '03',
        title: 'Multimodal Execution Beyond Chat',
        description:
          'Extend text-first ChatGPT threads with VIZRA’s 8 creative disciplines—visual design briefs, presentation decks, multi-file PDF/CSV audits, code prototyping, and instrumental audio generation.',
        deliverable: '8 unified creative studio disciplines',
      },
      {
        id: 'cgpt-u-4',
        index: '04',
        title: 'Grounded Citation & Verification Continuity',
        description:
          'Validate ChatGPT-assisted drafts inside VIZRA Research Mode using live web grounding, explicit source links, and the 25 MB local RAG Knowledge Base explorer before publishing.',
        deliverable: 'Verified citations & RAG document checks',
      },
      {
        id: 'cgpt-u-5',
        index: '05',
        title: 'Shared Workflow Starters & Creative Templates',
        description:
          'Access curated co-workflow templates tailored for ChatGPT users—covering product launches, video storyboards, technical monographs, and brand identity systems.',
        deliverable: 'Ready-to-run joint creative templates',
      },
      {
        id: 'cgpt-u-6',
        index: '06',
        title: 'Zero Switching Friction Across Plans',
        description:
          'Works alongside ChatGPT Free, Plus, or Team accounts with transparent export formats, no lock-in, and immediate access to VIZRA Creator Free and Omnia Pro tools.',
        deliverable: 'Cross-tier compatibility with zero lock-in',
      },
    ],
    vizraFeatures: [
      {
        id: 'cgpt-v-1',
        index: '01',
        title: 'High-Intent Creator Discovery & Reach',
        description:
          'Connect VIZRA with active ChatGPT builders, writers, designers, and teams who already rely on conversational AI and are actively seeking a dedicated multimodal finishing studio.',
        deliverable: 'Qualified creator acquisition channel',
      },
      {
        id: 'cgpt-v-2',
        index: '02',
        title: 'Co-Positioned Ecosystem Credibility',
        description:
          'Joint workflow showcases, documented handoff guides, and practical prompt playbooks establish VIZRA as a trusted creative companion alongside the world’s largest conversational AI audience.',
        deliverable: 'Shared brand trust & ecosystem visibility',
      },
      {
        id: 'cgpt-v-3',
        index: '03',
        title: 'Real-World Workflow Demand Signals',
        description:
          'Privacy-respecting, aggregate adoption patterns reveal exactly which creative handoffs users repeat most—directly guiding Omnia 1.0’s studio tooling and roadmap priorities.',
        deliverable: 'Data-backed product roadmap validation',
      },
      {
        id: 'cgpt-v-4',
        index: '04',
        title: 'Agency & Team Workspace Expansion',
        description:
          'Create a natural upgrade path for creative agencies and product teams standardized on ChatGPT who need VIZRA’s persistent project tracking, asset management, and studio consoles.',
        deliverable: 'B2B & studio tier conversion funnel',
      },
      {
        id: 'cgpt-v-5',
        index: '05',
        title: 'Community-Driven Template Co-Creation',
        description:
          'Power users moving between ChatGPT and VIZRA stress-test prompt rubrics, shader recipes, and research structures—accelerating the quality and breadth of VIZRA’s template library.',
        deliverable: 'Faster template & rubric iteration',
      },
      {
        id: 'cgpt-v-6',
        index: '06',
        title: 'Long-Term Retention via Persistent Memory',
        description:
          'While initial ideation may start anywhere, housing finished assets, 10-stage milestones, and verified citations in VIZRA turns one-off visits into repeat studio sessions.',
        deliverable: 'Higher multi-session studio retention',
      },
    ],
    workflows: [
      {
        id: 'storyboard',
        label: 'Prompt & Storyboarding',
        scenario: 'Campaign film & visual concepting',
        partnerStageTitle: 'Draft concept & script beats in ChatGPT',
        partnerStageDetail:
          'Brainstorm narrative angles, dialogue variations, audience hooks, and shot-by-shot outlines inside your existing ChatGPT thread.',
        vizraStageTitle: 'Structure & produce inside VIZRA Studio',
        vizraStageDetail:
          'Paste the outline into VIZRA’s Prompt Optimizer and Omnia Create Hub to lock visual art direction, lighting cues, camera framing, and a 10-stage production checklist.',
        userOutcome:
          'Users keep their conversational speed in ChatGPT while gaining studio-grade visual structure and persistent project tracking in VIZRA.',
        vizraOutcome:
          'VIZRA captures end-to-end visual production sessions and grows its template ecosystem with real campaign workflows.',
        actionLabel: 'Open Prompt Optimizer',
        actionPath: '/free-ai-prompt-optimizer',
      },
      {
        id: 'research',
        label: 'Research to Publication',
        scenario: 'Long-form technical & editorial monographs',
        partnerStageTitle: 'Explore thesis & structure arguments in ChatGPT',
        partnerStageDetail:
          'Pressure-test section outlines, counterarguments, and reader questions rapidly through conversational iteration.',
        vizraStageTitle: 'Ground citations & audit files in VIZRA',
        vizraStageDetail:
          'Run Omnia Research Mode with verified web grounding and inspect uploaded PDFs or CSV datasets in the local RAG explorer before final publication.',
        userOutcome:
          'Users avoid unverified claims and publish fact-checked, citation-backed work with structured tables and math formatting.',
        vizraOutcome:
          'VIZRA differentiates on verifiable research rigor and deepens engagement across Knowledge Base and Analyze Mode.',
        actionLabel: 'Launch Research Mode',
        actionPath: '/ai?mode=research',
      },
      {
        id: 'shaders',
        label: 'Code & Shader Prototyping',
        scenario: 'Interactive motion & full-stack prototypes',
        partnerStageTitle: 'Spec architecture & edge cases in ChatGPT',
        partnerStageDetail:
          'Draft component requirements, algorithm logic, and UX states conversationally before touching production code.',
        vizraStageTitle: 'Build shaders, UI & audio in VIZRA',
        vizraStageDetail:
          'Move directly into Omnia Code Mode and Creative Studio to refine WebGL/GLSL motion shaders, responsive interfaces, and matching Lyria 3 instrumental cues.',
        userOutcome:
          'Developers and motion designers combine rapid planning with unified code, visual shader, and audio tooling in one tab.',
        vizraOutcome:
          'VIZRA strengthens developer retention and showcases multi-discipline studio performance across technical communities.',
        actionLabel: 'Launch Code Mode',
        actionPath: '/ai?mode=code',
      },
    ],
  },
  {
    id: 'vizra-gemini-lyria',
    slug: 'vizra-gemini-lyria',
    partnerName: 'Google Gemini & Lyria',
    title: 'VIZRA × Google Gemini & Lyria Ecosystem',
    status: 'active-integration',
    statusLabel: 'Active Integration',
    category: 'Multimodal Reasoning, Search Grounding & Audio',
    startedLabel: 'Live in Production · Omnia 1.0 Core',
    headline:
      'Powering Omnia 1.0’s grounded web citations, multimodal file understanding, and Lyria 3 instrumental audio studio.',
    summary:
      'Through deep model integration across Gemini and Lyria 3, VIZRA brings real-time Google Search grounding, large-context file analysis, and original instrumental soundtrack generation directly into the browser studio.',
    accessPath: '/knowledge/ai-models',
    accessLabel: 'View Model Architecture',
    userFeatures: [
      {
        id: 'gem-u-1',
        index: '01',
        title: 'Grounded Web Search with Verified Sources',
        description:
          'Research Mode pulls live web context with explicit clickable source attributions so users never rely on guessed or fabricated links.',
        deliverable: 'Verified live-search citations',
      },
      {
        id: 'gem-u-2',
        index: '02',
        title: 'Native Lyria 3 Instrumental Audio Studio',
        description:
          'Compose custom background scores, motion loops, and mood-matched instrumental tracks directly alongside visual projects.',
        deliverable: 'Browser-native audio composition',
      },
      {
        id: 'gem-u-3',
        index: '03',
        title: 'Multi-File Multimodal Understanding',
        description:
          'Upload PDFs, images, datasets, and source files simultaneously for deep cross-document analysis and creative direction.',
        deliverable: 'Up to 5-file simultaneous audits',
      },
    ],
    vizraFeatures: [
      {
        id: 'gem-v-1',
        index: '01',
        title: 'Unified Multimodal Backbone',
        description:
          'Allows VIZRA to deliver text, vision, search grounding, and music synthesis through one cohesive architectural layer without fragmented UX.',
        deliverable: 'Lower integration complexity',
      },
      {
        id: 'gem-v-2',
        index: '02',
        title: 'Enterprise-Grade Reliability & Scale',
        description:
          'Supports high-concurrency creative sessions and consistent latency across global regions as VIZRA scales user traffic.',
        deliverable: 'Resilient global inference capacity',
      },
      {
        id: 'gem-v-3',
        index: '03',
        title: 'Distinctive Audio-Visual Studio Positioning',
        description:
          'Integrating Lyria 3 directly inside Omnia differentiates VIZRA from text-only chat tools and static graphic editors.',
        deliverable: 'Unique multimodal product moat',
      },
    ],
  },
  {
    id: 'vizra-groq-openrouter',
    slug: 'vizra-groq-openrouter',
    partnerName: 'Groq & OpenRouter',
    title: 'VIZRA × Groq & OpenRouter Model Network',
    status: 'active-integration',
    statusLabel: 'Active Integration',
    category: 'High-Speed LPU Inference & Open-Weight Routing',
    startedLabel: 'Live in Production · Multi-Provider Layer',
    headline:
      'Delivering sub-second LPU responses and transparent multi-model choice across Omnia’s Quick, Think, and Code modes.',
    summary:
      'VIZRA routes workloads dynamically across Groq’s ultra-fast LPU hardware and OpenRouter’s open-weight model catalog so creators get speed when iterating and model breadth when specializing.',
    accessPath: '/knowledge/groq-models',
    accessLabel: 'Inspect Routing Docs',
    userFeatures: [
      {
        id: 'grq-u-1',
        index: '01',
        title: 'Near-Instant Quick Mode Turnaround',
        description:
          'Rapid brainstorming, code edits, and copy rewrites stream at high token throughput without breaking creative flow.',
        deliverable: 'Ultra-low-latency LPU streaming',
      },
      {
        id: 'grq-u-2',
        index: '02',
        title: 'Multi-Model Freedom in One Workspace',
        description:
          'Switch seamlessly across specialized reasoning, coding, and lightweight open-weight models without juggling separate API keys or subscriptions.',
        deliverable: 'Unified multi-provider model picker',
      },
      {
        id: 'grq-u-3',
        index: '03',
        title: 'Resilient Automatic Failover',
        description:
          'If one provider experiences congestion, Omnia maintains continuity through intelligent fallback routing.',
        deliverable: 'Higher uptime during peak hours',
      },
    ],
    vizraFeatures: [
      {
        id: 'grq-v-1',
        index: '01',
        title: 'Cost-Optimized Free & Pro Tiers',
        description:
          'Smart routing across fast open-weight and hosted models keeps VIZRA’s Creator Free tier generous while sustaining healthy unit economics.',
        deliverable: 'Sustainable per-session inference cost',
      },
      {
        id: 'grq-v-2',
        index: '02',
        title: 'Provider Independence & Agility',
        description:
          'Avoids single-vendor bottlenecks and allows VIZRA to onboard breakthrough open models within days of release.',
        deliverable: 'Fast model-adoption velocity',
      },
      {
        id: 'grq-v-3',
        index: '03',
        title: 'Benchmarked Mode Specialization',
        description:
          'Enables VIZRA to pair each Omnia mode with the strongest speed-to-quality model profile for coding, analysis, or quick replies.',
        deliverable: 'Higher response satisfaction scores',
      },
    ],
  },
  {
    id: 'vizra-creator-studios',
    slug: 'vizra-creator-studios',
    partnerName: 'Creator Collectives & Studios',
    title: 'VIZRA × Independent Motion & Design Studios',
    status: 'open-program',
    statusLabel: 'Open Partner Program',
    category: 'Co-Authored Templates, Shaders & Case Studies',
    startedLabel: 'Accepting Applications · Rolling Cohort',
    headline:
      'Partner with VIZRA to publish signature workflow packs, GLSL shader studies, and featured studio showcases.',
    summary:
      'We collaborate directly with independent creative directors, motion designers, educators, and boutique studios to co-build public workflow packs and showcase finished work built with Omnia 1.0.',
    accessPath: '#propose-collaboration',
    accessLabel: 'Apply as a Partner',
    userFeatures: [
      {
        id: 'stu-u-1',
        index: '01',
        title: 'Studio-Tested Creative Templates',
        description:
          'Users gain direct access to real production checklists, motion prompts, and brand systems authored by practicing creative directors.',
        deliverable: 'Curated community template packs',
      },
      {
        id: 'stu-u-2',
        index: '02',
        title: 'Transparent Behind-the-Scenes Breakdowns',
        description:
          'Step-by-step walkthroughs showing exact prompts, revisions, and shader parameters—not vague black-box galleries.',
        deliverable: 'Reproducible case-study guides',
      },
      {
        id: 'stu-u-3',
        index: '03',
        title: 'Early Beta Access to Studio Engines',
        description:
          'Participating communities preview upcoming kinetic motion, storyboard, and collaborative timeline tools before general release.',
        deliverable: 'Priority beta invitations',
      },
    ],
    vizraFeatures: [
      {
        id: 'stu-v-1',
        index: '01',
        title: 'Authentic Proof of Production Craft',
        description:
          'Real client-grade showcases and studio testimonials validate VIZRA’s creative quality far more effectively than synthetic demos.',
        deliverable: 'High-trust portfolio & social proof',
      },
      {
        id: 'stu-v-2',
        index: '02',
        title: 'Domain-Expert Product Feedback',
        description:
          'Working motion designers and art directors surface nuanced UX friction early, keeping Omnia aligned with professional standards.',
        deliverable: 'Direct pro-creator design loop',
      },
      {
        id: 'stu-v-3',
        index: '03',
        title: 'Organic Community Co-Distribution',
        description:
          'Co-authored guides and templates reach engaged design, filmmaking, and developer audiences through partner channels.',
        deliverable: 'Compounding organic referral growth',
      },
    ],
  },
];

export interface CollaborationTrackOption {
  id: string;
  label: string;
  summary: string;
}

export const COLLABORATION_TRACKS: CollaborationTrackOption[] = [
  {
    id: 'AI Platform & Model Collab',
    label: 'AI Platform & Model Collab',
    summary: 'Cross-platform workflows, prompt handoffs, and model routing partnerships.',
  },
  {
    id: 'Creator & Studio Partnership',
    label: 'Creator & Studio Partnership',
    summary: 'Co-authored creative templates, showcases, and educational workshops.',
  },
  {
    id: 'Workflow & Tool Integration',
    label: 'Workflow & Tool Integration',
    summary: 'Plugin bridges, asset pipelines, and export format integrations.',
  },
  {
    id: 'Co-Marketing & Editorial',
    label: 'Co-Marketing & Editorial',
    summary: 'Joint research monographs, benchmarks, and ecosystem announcements.',
  },
];
