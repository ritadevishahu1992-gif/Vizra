export interface RubricPointGuide {
  step: string;
  id: string;
  title: string;
  whatItChecks: string;
  whyItMatters: string;
  autoFillBehavior: string;
}

export interface PresetUsageGuide {
  presetId: string;
  name: string;
  bestFor: string;
  deliverableShape: string;
  recommendedMode: string;
}

export interface BeforeAfterExample {
  id: string;
  discipline: string;
  presetName: string;
  beforePrompt: string;
  afterSummary: string;
  afterPrompt: string;
  keyUpgrades: string[];
}

export interface OptimizerFaqItem {
  question: string;
  answer: string;
}

export interface PromptingMistakeGuide {
  id: string;
  mistake: string;
  whyItFails: string;
  betterPattern: string;
}

export const PROMPT_OPTIMIZER_RUBRIC_GUIDE: readonly RubricPointGuide[] = [
  {
    step: '01',
    id: 'subject',
    title: 'Subject & Core Objective',
    whatItChecks:
      'Verifies that the raw draft states a concrete creative goal with enough specificity (at least six substantive words) rather than a fragment like "make a cool shader".',
    whyItMatters:
      'Without a clear subject and end goal, language models default to broad textbook summaries instead of producing an actionable creative or technical artifact.',
    autoFillBehavior:
      'Frames your draft inside an explicit ROLE + OBJECTIVE header anchored to the selected creative discipline so the downstream model immediately adopts the right studio craft vocabulary.',
  },
  {
    step: '02',
    id: 'context',
    title: 'Audience & Context',
    whatItChecks:
      'Detects whether you specified who will view, review, or ship the output (such as a client pitch, indie studio team, product launch page, or motion director).',
    whyItMatters:
      'Audience cues calibrate terminology density, visual restraint, and tone—preventing consumer hype copy from leaking into technical architecture specs or vice versa.',
    autoFillBehavior:
      'When omitted, injects a Target Audience & Context directive aligned with professional studio handoff standards rather than generic beginner commentary.',
  },
  {
    step: '03',
    id: 'specs',
    title: 'Visual or Technical Specifications',
    whatItChecks:
      'Scans for measurable parameters such as duration in seconds, target frame rate (60fps), tempo (BPM), lighting temperature, aspect ratio, color hierarchy, or WebGL/React constraints.',
    whyItMatters:
      'Concrete physical and engineering parameters dramatically reduce revision loops because the model cannot guess ambiguous aesthetics or skip performance limits.',
    autoFillBehavior:
      'Appends discipline-specific Creative & Technical Directives tailored to your chosen preset and Detail Depth (Concise, Production, or Exhaustive).',
  },
  {
    step: '04',
    id: 'format',
    title: 'Deliverable Format',
    whatItChecks:
      'Checks whether the draft locks down an explicit output skeleton—such as a beat-by-beat timeline table, two-column AV script, typed JSON schema, or modular GLSL uniform contract.',
    whyItMatters:
      'Unconstrained prompts produce dense walls of prose that have to be rewritten manually before a designer, engineer, or producer can use them.',
    autoFillBehavior:
      'Attaches a numbered Deliverable Format & Tone section with a mandatory section checklist so every response arrives ready for studio review.',
  },
  {
    step: '05',
    id: 'constraints',
    title: 'Negative Constraints & Guardrails',
    whatItChecks:
      'Looks for explicit boundaries stating what the model must avoid—such as cliché visual tropes, unverified statistics, deprecated browser APIs, or vocal tracks in instrumental music.',
    whyItMatters:
      'Negative constraints remove predictable failure modes before generation starts, cutting down wasted iterations and preventing fabricated benchmarks or citations.',
    autoFillBehavior:
      'Isolates your custom exclusions inside a dedicated Constraints & Guardrails block alongside baseline zero-fabrication and anti-fluff rules.',
  },
  {
    step: '06',
    id: 'criteria',
    title: 'Quality & Verification Criteria',
    whatItChecks:
      'Identifies explicit acceptance criteria such as 60fps performance budgets, WCAG AA contrast targets, loopable audio tails, or primary-source HTTPS verification.',
    whyItMatters:
      'Giving the model an explicit finish line lets you audit the resulting draft objectively—and unlocks an automatic Final Self-Check block in Exhaustive mode.',
    autoFillBehavior:
      'Supplies clear craft and verification requirements matched to the selected discipline so outputs are immediately testable.',
  },
] as const;

export const PROMPT_OPTIMIZER_PRESET_GUIDES: readonly PresetUsageGuide[] = [
  {
    presetId: 'motion-design',
    name: 'Motion Design & Kinetic Concept',
    bestFor:
      'Product reveals, title sequences, UI choreography, and kinetic typography reels where timing beats, cubic-bezier easing, lighting contrast, and rhythm cues matter.',
    deliverableShape:
      'Shot-by-shot motion treatment with exact timestamps, lighting/material response, typography choreography, and sound sync notes.',
    recommendedMode: 'Omnia Think Mode',
  },
  {
    presetId: 'visual-direction',
    name: 'Visual & Art Direction',
    bestFor:
      'Styleframes, architectural moodboards, editorial photography concepts, and key art briefs that require lens feel, depth planes, color ratios, and tactile lighting physics.',
    deliverableShape:
      'Structured visual direction prompt separating Subject & Composition, Lighting & Atmosphere, Materials/Lens Specs, and Negative Constraints.',
    recommendedMode: 'Omnia Think Mode',
  },
  {
    presetId: 'creative-code',
    name: 'WebGL / GLSL Shader & Creative Code',
    bestFor:
      'Interactive fragment shaders, Three.js canvases, procedural visual studies, and high-craft React/TypeScript UI modules that must hold 60fps and clean up GPU memory.',
    deliverableShape:
      'Modular implementation prompt specifying the uniform/state contract, complete code structure, devicePixelRatio caps, reduced-motion handling, and disposal rules.',
    recommendedMode: 'Omnia Code Mode',
  },
  {
    presetId: 'storyboard-script',
    name: 'Scriptwriting & Storyboard',
    bestFor:
      'Launch films, product walkthroughs, and short-form commercials where every spoken line must map cleanly to a readable visual frame at ~2.2 words per second.',
    deliverableShape:
      'Two-column Audio/Visual script with a 3-second opening hook, proof moment, pacing notes, and closing call-to-action options.',
    recommendedMode: 'Omnia Think Mode',
  },
  {
    presetId: 'brand-system',
    name: 'Brand Identity & Design System',
    bestFor:
      'Typography pairings, dark/light surface hierarchies, WCAG AA contrast tokens, and editorial voice guidelines for studios, software products, and creative agencies.',
    deliverableShape:
      'Actionable design system specification with color/surface token tables, spacing scales, and concrete UI & copy anti-patterns.',
    recommendedMode: 'Omnia Think Mode',
  },
  {
    presetId: 'research-brief',
    name: 'Grounded Research & Technical Brief',
    bestFor:
      'Architecture comparisons, browser capability audits, and technical literature reviews where verified primary HTTPS sources and explicit unknowns are mandatory.',
    deliverableShape:
      'Evidence-backed brief containing an executive summary, structured tradeoff matrix, clickable source citations, and open verification steps.',
    recommendedMode: 'Omnia Research Mode',
  },
  {
    presetId: 'music-audio',
    name: 'AI Music & Audio Direction (Lyria 3)',
    bestFor:
      'Instrumental background beds, sonic logos, and demo soundtracks generated inside VIZRA Lyria 3 Audio Studio (Adult 18+) or external audio tools.',
    deliverableShape:
      'Single-paragraph instrumental prompt plus BPM, key, instrumentation, stereo/reverb space, dynamic arc, and clean loop/fade constraints.',
    recommendedMode: 'Omnia Quick Mode / Audio Studio',
  },
] as const;

export const PROMPT_OPTIMIZER_EXAMPLES: readonly BeforeAfterExample[] = [
  {
    id: 'motion-design-example',
    discipline: 'Motion Design',
    presetName: 'Motion Design & Kinetic Concept',
    beforePrompt: 'Make a cool 12 second product reveal animation for a black synth.',
    afterSummary:
      'Transforms an 11-word rough request into a director-grade motion brief with material contrast, timestamped pacing, easing curves, and explicit cliché exclusions.',
    afterPrompt: `ROLE
Act as a Senior Motion Director and Kinetic Typography Specialist.

OBJECTIVE
Create a 12-second product reveal motion concept for a matte obsidian hardware synthesizer with crimson LED indicators and Swiss kinetic typography for a flagship launch teaser.

CREATIVE & TECHNICAL DIRECTIVES
- Break the reveal into four exact beats (0.0–2.5s silhouette rim reveal, 2.5–6.0s macro knob/LED sweep, 6.0–9.5s isometric hardware lockup, 9.5–12.0s end-card hold) using cubic-bezier(0.16, 1, 0.3, 1) deceleration.
- Define matte anodized aluminum absorption versus crisp specular rim highlights and subtle crimson LED bloom.
- Keep hero typography static during peak macro camera moves so legibility stays razor-sharp.

DELIVERABLE FORMAT & TONE
- Shot-by-shot motion treatment table with timestamps, lens notes, easing profiles, and percussion sync cues.

CONSTRAINTS & GUARDRAILS
- Explicitly avoid neon cyberpunk clichés, handheld camera shake, and lens flare spam.`,
    keyUpgrades: [
      'Locked exact 4-beat timestamp breakdown across the 12-second runtime.',
      'Specified surface reflectance (matte obsidian vs specular rim) and cubic-bezier easing.',
      'Removed generic cyberpunk tropes via explicit negative constraints.',
    ],
  },
  {
    id: 'webgl-shader-example',
    discipline: 'WebGL / GLSL Shader',
    presetName: 'WebGL / GLSL Shader & Creative Code',
    beforePrompt: 'Write a WebGL ripple shader that reacts to the mouse.',
    afterSummary:
      'Converts a 10-word snippet into an engineering specification covering uniforms, 60fps performance budgets, high-DPI caps, accessibility, and GPU cleanup.',
    afterPrompt: `ROLE
Act as a Staff Creative Technologist specializing in WebGL, GLSL, React, and TypeScript.

OBJECTIVE
Build a smooth interactive WebGL fragment shader producing velocity-weighted ripple distortion with subtle chromatic dispersion that responds to pointer movement at 60fps.

CREATIVE & TECHNICAL DIRECTIVES
- Define explicit uniforms (uTime, uResolution, uPointer, uPointerVelocity, uDispersionStrength) and cap devicePixelRatio at 2.0 for thermal stability on laptops and mobile GPUs.
- Respect prefers-reduced-motion by freezing ripple propagation to a clean static frame when enabled.
- Implement deterministic cleanup for WebGL programs, buffers, resize observers, and requestAnimationFrame handles on React unmount.

DELIVERABLE FORMAT & TONE
- Modular TypeScript + GLSL implementation with uniform contract, performance notes, and integration instructions.

CONSTRAINTS & GUARDRAILS
- No deprecated WebGL helpers, no unthrottled window resize loops, and no heavy external physics libraries.`,
    keyUpgrades: [
      'Established a typed GLSL uniform contract (uPointerVelocity, uDispersionStrength).',
      'Added explicit DPR caps, prefers-reduced-motion fallback, and unmount disposal rules.',
      'Prevented bloated library imports and resize memory leaks.',
    ],
  },
  {
    id: 'research-brief-example',
    discipline: 'Grounded Research Brief',
    presetName: 'Grounded Research & Technical Brief',
    beforePrompt: 'Compare WebGPU support in browsers for web apps in 2026.',
    afterSummary:
      'Elevates a broad query into a non-speculative technical audit demanding verified primary sources, mobile fallback tradeoffs, and explicit gap reporting.',
    afterPrompt: `ROLE
Act as a Senior Technical Researcher and Strategy Analyst.

OBJECTIVE
Compare desktop and mobile browser WebGPU adoption, WebGL2 fallback strategies, and shader compilation constraints for production interactive creative web applications in 2026.

CREATIVE & TECHNICAL DIRECTIVES
- Ground every browser version and API support claim in primary specifications or vendor release notes (W3C, MDN, Chromium, WebKit, Mozilla) with clickable HTTPS URLs.
- Separate verified production support from behind-flag or experimental status—never fabricate market-share percentages or synthetic benchmarks.
- Conclude with a concrete feature-detection and graceful-degradation architecture recommendation.

DELIVERABLE FORMAT & TONE
- Evidence-backed technical brief with Executive Summary, Browser Tradeoff Matrix, Verified Source References, and Open Unknowns.

CONSTRAINTS & GUARDRAILS
- Do not invent statistics, release dates, or URLs; flag unverified items explicitly.`,
    keyUpgrades: [
      'Enforced primary-source HTTPS citation rules (W3C, MDN, browser release notes).',
      'Separated verified production availability from behind-flag browser support.',
      'Required an explicit Open Unknowns section to prevent hallucinated benchmarks.',
    ],
  },
] as const;

export const PROMPT_OPTIMIZER_FAQS: readonly OptimizerFaqItem[] = [
  {
    question: 'Do I need to sign up or enter an API key to use the AI Prompt Optimizer?',
    answer:
      'No. The VIZRA AI Prompt Optimizer runs deterministically inside your browser with zero account registration, zero credit card, and zero external API keys required.',
  },
  {
    question: 'Which AI models and creative tools work with the generated prompts?',
    answer:
      'Every structured prompt works immediately inside VIZRA Omnia 1.0 (via the one-click "Run in Omnia 1.0" button) as well as external text, code, visual direction, storyboard, and instrumental audio models.',
  },
  {
    question: 'Does VIZRA store, log, or publish the draft prompts I type here?',
    answer:
      'No. Prompt parsing and rubric evaluation happen locally inside your browser session. Clicking "Run in Omnia 1.0" hands the optimized text to your own Omnia composer via local browser sessionStorage without publishing it.',
  },
  {
    question: 'How does the 6-Point Structural Rubric differ from arbitrary AI prompt scores?',
    answer:
      'Instead of returning an opaque 1–100 score, the deterministic rubric checks six verifiable components—Subject & Objective, Audience/Context, Visual or Technical Specs, Deliverable Format, Negative Constraints, and Quality Criteria—and visibly marks which ones were present in your draft versus supplied automatically.',
  },
  {
    question: 'When should I pick Concise, Production, or Exhaustive detail depth?',
    answer:
      'Use Concise for fast single-turn iterations and tight copywriting; Production (default) for ready-to-ship creative briefs, shaders, and storyboards; and Exhaustive when you want full edge-case coverage plus an automatic Final Self-Check verification block.',
  },
] as const;

export const PROMPT_OPTIMIZER_COMMON_MISTAKES: readonly PromptingMistakeGuide[] = [
  {
    id: 'vague-aesthetic-adjectives',
    mistake: 'Relying on vague adjectives like "modern", "epic", or "high-quality"',
    whyItFails:
      'Models map generic praise words to average stock patterns—producing generic gradients, boilerplate prose, or mismatched tone that still requires heavy manual editing.',
    betterPattern:
      'Replace subjective adjectives with measurable craft parameters: exact focal length, lighting ratio, surface finish (matte anodized aluminum vs brushed steel), target word count, or easing curve.',
  },
  {
    id: 'omitting-deliverable-skeleton',
    mistake: 'Describing the topic without locking the output format',
    whyItFails:
      'When you omit a structural template, models return unbroken multi-paragraph essays instead of a shot list, TypeScript interface, comparison table, or two-column script.',
    betterPattern:
      'Specify the exact deliverable skeleton (e.g., "4-row timestamp table with Camera, Lighting, and Audio columns") and enforce explicit section headings.',
  },
  {
    id: 'stacking-contradictory-goals',
    mistake: 'Combining multiple unrelated objectives into one overloaded prompt',
    whyItFails:
      'Asking for brand strategy, full React implementation, SEO copy, and a sound brief in a single turn dilutes attention and causes shallow compromises across every section.',
    betterPattern:
      'Isolate one concrete deliverable per prompt, lock acceptance criteria for that artifact, and feed the verified output into the next workflow stage.',
  },
  {
    id: 'skipping-negative-constraints',
    mistake: 'Forgetting to specify what the output must avoid',
    whyItFails:
      'Without negative constraints, models fall back on default clichés—inventing fake benchmark numbers, adding unnecessary dependencies, or inserting generic marketing buzzwords.',
    betterPattern:
      'Include a dedicated Constraints & Guardrails section that bans fabricated statistics, deprecated APIs, cliché visual tropes, or unrequested stylistic flourishes.',
  },
  {
    id: 'no-verification-criteria',
    mistake: 'Shipping prompts with no testable definition of "done"',
    whyItFails:
      'If a prompt never defines performance budgets, accessibility contrast rules, or primary-source citation rules, the model cannot self-audit before returning its answer.',
    betterPattern:
      'End with concrete acceptance checks—such as 60fps DPR caps, WCAG AA contrast ratios, clean React unmount disposal, or primary HTTPS source verification.',
  },
] as const;
