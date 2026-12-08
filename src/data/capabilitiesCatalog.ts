import type { AIMode } from '../types/ai';

export type CapabilityAvailability = 'Available' | 'Coming Soon' | 'External Tool';

export type CapabilityGoalCategory =
  | 'ask_learn'
  | 'research'
  | 'write_create'
  | 'design_visual'
  | 'build_code'
  | 'connectors';

export interface WorkspaceCapability {
  id: string;
  goalCategory: CapabilityGoalCategory;
  goalLabel: string;
  title: string;
  availability: CapabilityAvailability;
  whatItDoes: string;
  whatYouAccomplish: string;
  howToGetStarted: string;
  starterPrompt: string;
  ctaLabel: string;
  to: string;
  mode?: AIMode;
  featuredOnHome?: boolean;
}

export interface OnboardingGoalOption {
  id: 'ask' | 'learn' | 'research' | 'idea' | 'creative';
  label: string;
  shortDesc: string;
  recommendedCapabilityId: string;
  recommendedTitle: string;
  recommendedMode?: AIMode;
  targetPath: string;
  walkthroughSteps: string[];
  samplePrompts: string[];
  exampleOutcome: string;
}

export interface AudienceUseCase {
  id: string;
  audience: string;
  headline: string;
  summary: string;
  exampleTask: string;
  starterPrompt: string;
  mode: AIMode;
  ctaLabel: string;
}

export const CAPABILITY_GOAL_TABS: Array<{
  id: 'all' | CapabilityGoalCategory;
  label: string;
}> = [
  { id: 'all', label: 'All Goals' },
  { id: 'ask_learn', label: 'Ask & Learn' },
  { id: 'research', label: 'Research & Files' },
  { id: 'write_create', label: 'Write & Plan' },
  { id: 'design_visual', label: 'Visual & Creative' },
  { id: 'build_code', label: 'Build & Code' },
  { id: 'connectors', label: 'Integrations' },
];

export const WORKSPACE_CAPABILITIES: WorkspaceCapability[] = [
  {
    id: 'ask-and-learn',
    goalCategory: 'ask_learn',
    goalLabel: 'Ask & Learn',
    title: 'Ask Questions & Learn Clearly',
    availability: 'Available',
    whatItDoes:
      'Talk with Omnia in everyday language to get direct answers, clear explanations, and step-by-step breakdowns.',
    whatYouAccomplish:
      'Understand unfamiliar concepts, prepare study notes, compare options, or think through decisions without needing technical AI terms.',
    howToGetStarted:
      'Open Omnia in Quick or Think mode, type your question like you would ask a colleague, and follow up naturally.',
    starterPrompt:
      'Explain how cloud computing works in plain English using an everyday analogy, then give me 3 quick quiz questions.',
    ctaLabel: 'Ask Omnia',
    to: '/ai?mode=quick',
    mode: 'quick',
    featuredOnHome: true,
  },
  {
    id: 'research-with-sources',
    goalCategory: 'research',
    goalLabel: 'Research & Files',
    title: 'Research Topics with Verified Sources',
    availability: 'Available',
    whatItDoes:
      'Searches live web information and returns organized research summaries with real, clickable HTTPS source links.',
    whatYouAccomplish:
      'Fact-check ideas, gather references for papers or reports, and compare current developments with transparent citations.',
    howToGetStarted:
      'Open Omnia in Research mode and ask a topic you want summarized with verified web links.',
    starterPrompt:
      'Research the latest advances in grid-scale renewable energy storage and summarize the key trade-offs with verified sources.',
    ctaLabel: 'Start Research',
    to: '/ai?mode=research',
    mode: 'research',
    featuredOnHome: true,
  },
  {
    id: 'write-and-plan',
    goalCategory: 'write_create',
    goalLabel: 'Write & Plan',
    title: 'Write Drafts, Scripts & Presentation Outlines',
    availability: 'Available',
    whatItDoes:
      'Helps you structure articles, video scripts, pitch decks, emails, and multi-stage project plans inside one continuous thread.',
    whatYouAccomplish:
      'Move from a rough idea or bullet list to a polished outline, presentation structure, or first draft in minutes.',
    howToGetStarted:
      'Open Omnia in Create mode, describe who you are writing for, and refine sections step by step.',
    starterPrompt:
      'Help me outline a clear 6-slide presentation introducing a new community project, including key talking points for each slide.',
    ctaLabel: 'Start Writing',
    to: '/ai?mode=create',
    mode: 'create',
    featuredOnHome: true,
  },
  {
    id: 'review-files-and-images',
    goalCategory: 'research',
    goalLabel: 'Research & Files',
    title: 'Review Documents, Notes & Images',
    availability: 'Available',
    whatItDoes:
      'Reads uploaded PDFs, text notes, CSV spreadsheets, code files, and images directly inside your Omnia conversation.',
    whatYouAccomplish:
      'Summarize long readings, pull takeaways from tables, review drafts, or get constructive feedback on visual layouts.',
    howToGetStarted:
      'Open Omnia in Analyze mode, attach up to 5 files (up to 10 MB each), and ask what you want highlighted.',
    starterPrompt:
      'I am going to share a document outline—please summarize the main arguments, spot unclear sections, and suggest 3 improvements.',
    ctaLabel: 'Analyze Files',
    to: '/ai?mode=analyze',
    mode: 'analyze',
    featuredOnHome: true,
  },
  {
    id: 'visual-and-creative-studio',
    goalCategory: 'design_visual',
    goalLabel: 'Visual & Creative',
    title: 'Visual Concepts & Creative Studio',
    availability: 'Available',
    whatItDoes:
      'Combines color palettes, typography direction, procedural visual concepts, and interactive Creative Studio modules.',
    whatYouAccomplish:
      'Explore visual styles, design accessible light and dark palettes, and generate concept visuals with built-in AI provenance.',
    howToGetStarted:
      'Open Creative Studio to explore interactive visual modules or ask Omnia to draft a color and layout direction.',
    starterPrompt:
      'Create an accessible color palette and typography pairing for a calm modern personal portfolio in both light and dark modes.',
    ctaLabel: 'Open Creative Studio',
    to: '/studio',
    mode: 'create',
    featuredOnHome: true,
  },
  {
    id: 'build-and-debug-code',
    goalCategory: 'build_code',
    goalLabel: 'Build & Code',
    title: 'Write, Explain & Debug Code',
    availability: 'Available',
    whatItDoes:
      'Generates, reviews, and explains React, TypeScript, HTML/CSS, and interactive visual code with clear comments.',
    whatYouAccomplish:
      'Build working web components, fix tricky errors, or understand unfamiliar code snippets line by line.',
    howToGetStarted:
      'Open Omnia in Code mode, paste your snippet or describe the feature you want to build, and iterate cleanly.',
    starterPrompt:
      'Write a clean, accessible React accordion component with keyboard navigation and explain how each part works.',
    ctaLabel: 'Open Code Mode',
    to: '/ai?mode=code',
    mode: 'code',
    featuredOnHome: true,
  },
  {
    id: 'free-prompt-optimizer',
    goalCategory: 'ask_learn',
    goalLabel: 'Ask & Learn',
    title: 'Refine Any Prompt Without Signing In',
    availability: 'Available',
    whatItDoes:
      'Turns a short, rough sentence into a clear, well-structured prompt with instant readability feedback in your browser.',
    whatYouAccomplish:
      'Get noticeably better answers on your first try without having to memorize complex prompt-writing formulas.',
    howToGetStarted:
      'Open the Free Prompt Optimizer, type a simple idea, and copy or send the refined prompt straight into Omnia.',
    starterPrompt:
      'Help me write a clear prompt to plan a 4-week beginner study schedule for learning web design.',
    ctaLabel: 'Try Prompt Optimizer',
    to: '/free-ai-prompt-optimizer',
    featuredOnHome: false,
  },
  {
    id: 'video-scene-direction',
    goalCategory: 'design_visual',
    goalLabel: 'Visual & Creative',
    title: 'Video & Scene Direction',
    availability: 'Coming Soon',
    whatItDoes:
      'Planned storyboard pacing, multi-camera scene blocking, and temporal video synthesis tracked openly on our roadmap.',
    whatYouAccomplish:
      'Once launched, plan and generate motion sequences alongside your scripts. Today, you can draft full video scripts and shot lists in Omnia.',
    howToGetStarted:
      'Inspect release status on the Product Roadmap, or start drafting your video script in Omnia Create mode today.',
    starterPrompt:
      'Draft a 30-second product launch video script with scene-by-scene visuals and voiceover cues.',
    ctaLabel: 'View Roadmap',
    to: '/roadmap',
    featuredOnHome: true,
  },
  {
    id: 'cloud-workspace-connectors',
    goalCategory: 'connectors',
    goalLabel: 'Integrations',
    title: 'Direct Drive, Notion & Figma Sync',
    availability: 'Coming Soon',
    whatItDoes:
      'Planned direct connectors for Google Drive, Google Docs, Google Sheets, Notion, Figma, and Dropbox.',
    whatYouAccomplish:
      'Automatically sync cloud documents and design libraries into VIZRA once external workspace connectors launch.',
    howToGetStarted:
      'Check connector status on the Product Roadmap—today you can upload PDFs, docs, CSVs, and images directly in Omnia.',
    starterPrompt:
      'Help me organize my project notes into a clean Markdown brief I can share with my team.',
    ctaLabel: 'View Roadmap',
    to: '/roadmap',
    featuredOnHome: false,
  },
  {
    id: 'external-ecosystem-handoff',
    goalCategory: 'connectors',
    goalLabel: 'Integrations',
    title: 'External Platforms & Web Hand-Off',
    availability: 'External Tool',
    whatItDoes:
      'Pairs with external platforms you already use—such as GitHub sign-in, external reference websites, and third-party design or doc apps like Figma, Canva, or Notion.',
    whatYouAccomplish:
      'Sign in securely with GitHub and export clean Markdown, design tokens, or code from VIZRA to paste directly into external tools.',
    howToGetStarted:
      'Export any Omnia conversation or code block in one click, or manage GitHub sign-in in Account Settings.',
    starterPrompt:
      'Format a brand style guide as clean Markdown and CSS variables ready to copy into an external design or docs app.',
    ctaLabel: 'See Integrations',
    to: '/tools#integrations',
    featuredOnHome: true,
  },
];

export const ONBOARDING_GOALS: OnboardingGoalOption[] = [
  {
    id: 'ask',
    label: 'Ask AI questions',
    shortDesc: 'Get clear, everyday answers without technical jargon.',
    recommendedCapabilityId: 'ask-and-learn',
    recommendedTitle: 'Omnia Quick Answers (Available)',
    recommendedMode: 'quick',
    targetPath: '/ai?mode=quick',
    walkthroughSteps: [
      'Type your question naturally in the message box—no special keywords needed.',
      'Ask follow-up questions to make the answer shorter, simpler, or more detailed.',
      'Switch to Think mode anytime if you want step-by-step reasoning.',
    ],
    samplePrompts: [
      'Explain the difference between saving and investing in simple, practical terms.',
      'Give me 5 healthy 20-minute weeknight dinner ideas using basic pantry ingredients.',
      'Help me write a polite, clear email following up on a job application.',
    ],
    exampleOutcome:
      'Omnia gives you a clean, readable answer in seconds and suggests helpful follow-up questions so you never hit a blank wall.',
  },
  {
    id: 'learn',
    label: 'Learn something',
    shortDesc: 'Break down complex subjects with examples and practice checks.',
    recommendedCapabilityId: 'ask-and-learn',
    recommendedTitle: 'Omnia Think & Study Mode (Available)',
    recommendedMode: 'think',
    targetPath: '/ai?mode=think',
    walkthroughSteps: [
      'Tell Omnia your current level (for example, "complete beginner").',
      'Ask for a plain-English overview plus an everyday analogy.',
      'Request a short 3-question quiz to check your understanding.',
    ],
    samplePrompts: [
      'Teach me the basics of how artificial intelligence works as if I am a complete beginner, with 3 simple examples.',
      'Create a 7-day beginner study plan to learn personal budgeting fundamentals.',
      'Explain photosynthesis step by step and quiz me with 3 short questions at the end.',
    ],
    exampleOutcome:
      'Omnia adapts to your pace, avoids unnecessary jargon, and turns any topic into bite-sized explanations and study notes.',
  },
  {
    id: 'research',
    label: 'Research a topic',
    shortDesc: 'Explore topics with live web search and clickable sources.',
    recommendedCapabilityId: 'research-with-sources',
    recommendedTitle: 'Omnia Research Mode (Available)',
    recommendedMode: 'research',
    targetPath: '/ai?mode=research',
    walkthroughSteps: [
      'Choose Research mode so Omnia checks live web sources.',
      'Ask a specific question or compare two topics side by side.',
      'Click the attached source links to verify facts directly.',
    ],
    samplePrompts: [
      'Compare the pros and cons of electric vs. hybrid cars in 2026 with verified sources.',
      'Summarize recent findings on how sleep quality affects focus and memory, with clickable references.',
      'Research the top open-source web frameworks for small teams and cite official documentation.',
    ],
    exampleOutcome:
      'Omnia produces an organized brief with clickable HTTPS references—and tells you openly if reliable sources are unavailable.',
  },
  {
    id: 'idea',
    label: 'Develop an idea',
    shortDesc: 'Turn a rough thought into an outline, plan, or presentation.',
    recommendedCapabilityId: 'write-and-plan',
    recommendedTitle: 'Omnia Create & Planning Workspace (Available)',
    recommendedMode: 'create',
    targetPath: '/ai?mode=create',
    walkthroughSteps: [
      'Share your rough idea in 1–2 sentences—even if it feels incomplete.',
      'Ask Omnia to organize it into goals, steps, or a slide outline.',
      'Refine the tone or turn the plan into a saved workspace project.',
    ],
    samplePrompts: [
      'I want to start a weekend neighborhood photography club. Help me plan the first month and draft an invite message.',
      'Turn this rough concept into a clear 5-slide pitch outline: an app that helps students swap used textbooks locally.',
      'Help me brainstorm 5 newsletter topics and an editorial outline for freelance designers.',
    ],
    exampleOutcome:
      'Omnia structures your rough thought into actionable milestones, outlines, and ready-to-edit drafts.',
  },
  {
    id: 'creative',
    label: 'Explore creative capabilities',
    shortDesc: 'Try writing, design palettes, visual concepts, or code.',
    recommendedCapabilityId: 'visual-and-creative-studio',
    recommendedTitle: 'Omnia Create Mode & Creative Studio (Available)',
    recommendedMode: 'create',
    targetPath: '/ai?mode=create',
    walkthroughSteps: [
      'Describe the mood, audience, or style you want to explore.',
      'Generate color systems, storyboards, scripts, or interactive code in Omnia.',
      'Visit Creative Studio or the Free Prompt Optimizer anytime to polish ideas further.',
    ],
    samplePrompts: [
      'Design a warm, minimalist brand moodboard with color hex codes, font pairings, and tagline ideas for an artisan bakery.',
      'Write a short 30-second visual storyboard for a calm morning coffee commercial.',
      'Generate a clean HTML/CSS hero card layout with high contrast and explain how to customize the colors.',
    ],
    exampleOutcome:
      'Omnia walks you from a simple creative mood to concrete palettes, structured scripts, or clean visual code.',
  },
];

export const AUDIENCE_USE_CASES: AudienceUseCase[] = [
  {
    id: 'beginners',
    audience: 'Complete AI Beginners',
    headline: 'Start with plain English—no prompt tricks required.',
    summary:
      'Ask everyday questions, rewrite emails, plan trips, or use the Free Prompt Optimizer to see how clear prompts work.',
    exampleTask: '“Explain what AI can realistically help me with at work and give me 3 simple tasks to try today.”',
    starterPrompt:
      'Explain what AI can realistically help me with in my everyday work and give me 3 simple, beginner-friendly tasks to try right now.',
    mode: 'quick',
    ctaLabel: 'Try a Beginner Prompt',
  },
  {
    id: 'students',
    audience: 'Students & Learners',
    headline: 'Understand tough concepts and verify every reference.',
    summary:
      'Upload lecture PDFs, break down complex chapters step by step, and run source-backed research with clickable citations.',
    exampleTask: '“Break down cellular respiration simply, then test me with 4 practice questions.”',
    starterPrompt:
      'Break down how neural networks learn in plain language for a student, then test me with 3 short practice questions.',
    mode: 'think',
    ctaLabel: 'Open Study Mode',
  },
  {
    id: 'creators-designers',
    audience: 'Content Creators & Designers',
    headline: 'Move from moodboard and script to visual direction.',
    summary:
      'Draft scripts, campaign briefs, accessible color palettes, and explore interactive visual modules inside Creative Studio.',
    exampleTask: '“Create a 45-second video script with pacing cues and a matching dark/light color palette.”',
    starterPrompt:
      'Create a 45-second YouTube intro script for a design channel along with visual pacing cues and a clean color palette.',
    mode: 'create',
    ctaLabel: 'Launch Creative Draft',
  },
  {
    id: 'developers-professionals',
    audience: 'Developers, Professionals & Power Users',
    headline: 'Ship faster with Code mode, file review, and model control.',
    summary:
      'Debug TypeScript/React, audit spreadsheets and docs, ground reports in live search, and switch AI models whenever you want extra control.',
    exampleTask: '“Review this API architecture, flag accessibility or security gaps, and suggest a cleaner TypeScript structure.”',
    starterPrompt:
      'Help me structure a clean TypeScript service layer with proper error handling and input validation, with concise examples.',
    mode: 'code',
    ctaLabel: 'Open Code & Research',
  },
];
