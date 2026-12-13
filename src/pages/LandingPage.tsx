import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  Compass,
  Sparkles,
  MessageSquare,
  Sliders,
  Layers,
  X,
} from 'lucide-react';
import { PageLayout } from '../components/PageLayout';
import { HeroSection } from '../components/HeroSection';
import {
  AUDIENCE_USE_CASES,
  CAPABILITY_GOAL_TABS,
  WORKSPACE_CAPABILITIES,
  type CapabilityAvailability,
  type CapabilityGoalCategory,
  type WorkspaceCapability,
} from '../data/capabilitiesCatalog';
import { HOMEPAGE_BEGINNER_FAQS } from '../data/geoFaqs';
import { useOnboarding } from '../context/OnboardingContext';
import {
  hasCompletedFirstTask,
  markFirstTaskStarted,
  trackConversionEvent,
  trackFirstVisitActivation,
} from '../services/conversionTracking';

const GeoFaqSection = lazy(() =>
  import('../components/GeoFaqSection').then((m) => ({
    default: m.GeoFaqSection,
  }))
);

const FEATURED_BLOG_HIGHLIGHTS = [
  {
    slug: 'what-is-artificial-intelligence-complete-guide',
    category: 'AI Foundations',
    title: 'What Is Artificial Intelligence? Complete Guide',
    summary:
      'Foundational definitions, history, machine learning paradigms, and real-world capabilities of modern AI.',
  },
  {
    slug: 'why-usb-c-cables-differ-in-speed',
    category: 'Technology & Cybersecurity',
    title: 'Why Two Identical USB-C Cables Can Differ by 160x in Speed',
    summary:
      'Inside 24-pin vs. 16-pin X-rays, E-Marker chips, USB PD 3.1 240W physics, PAM3, and USB4 tunneling.',
  },
  {
    slug: 'why-vpn-doesnt-make-you-anonymous',
    category: 'Technology & Cybersecurity',
    title: 'Why a Consumer VPN Doesn’t Make You Anonymous',
    summary:
      'How trust shifting, 18.1-bit browser fingerprinting, JA4 TLS handshakes, and IPv6/DNS leaks still identify you.',
  },
  {
    slug: 'prompt-engineering-communicating-effectively-with-ai',
    category: 'Generative AI & LLMs',
    title: 'Prompt Engineering: Communicating Effectively with AI',
    summary:
      'Structured prompting patterns, few-shot conditioning, chain-of-thought reasoning, and prompt-injection defenses.',
  },
  {
    slug: 'fine-tuning-vs-rag-adapting-ai-models',
    category: 'Generative AI & LLMs',
    title: 'Fine-Tuning vs RAG: Adapting AI Models',
    summary:
      'When to retrieve external knowledge vs. adapt weights with LoRA, QLoRA, and hybrid RAG architectures.',
  },
  {
    slug: 'understanding-transformers-architecture-behind-modern-ai',
    category: 'Machine Learning & Systems',
    title: 'Understanding Transformers: The Architecture Behind Modern AI',
    summary:
      'Self-attention math, multi-head projections, positional encodings, and why Transformers dominate modern LLMs.',
  },
] as const;

const DeferredSection: React.FC<{
  minHeightClass: string;
  children: React.ReactNode;
}> = ({ minHeightClass, children }) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (visible) return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '500px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [visible]);

  return (
    <div ref={ref} className={`cv-auto ${!visible ? minHeightClass : ''}`}>
      {visible ? (
        <Suspense fallback={<div className={minHeightClass} aria-hidden="true" />}>
          {children}
        </Suspense>
      ) : null}
    </div>
  );
};

const AvailabilityLabel: React.FC<{ status: CapabilityAvailability }> = ({ status }) => {
  if (status === 'Available') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
        <CheckCircle2 size={13} aria-hidden="true" />
        <span>Available</span>
      </span>
    );
  }
  if (status === 'Coming Soon') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
        <Clock size={13} aria-hidden="true" />
        <span>Coming Soon</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300">
      <ExternalLink size={13} aria-hidden="true" />
      <span>Available via Integration</span>
    </span>
  );
};

const BEGINNER_STARTER_PROMPTS = [
  {
    label: 'Ask a clear question',
    prompt: 'Explain how AI workspaces help with everyday tasks in 4 simple points.',
    mode: 'quick',
  },
  {
    label: 'Research with sources',
    prompt: 'Compare the most reliable ways to organize personal study notes, with verified sources.',
    mode: 'research',
  },
  {
    label: 'Outline an idea',
    prompt: 'Help me turn a rough idea for a community workshop into a clear 5-step plan.',
    mode: 'create',
  },
];

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    isFirstVisitPromptVisible,
    openOnboarding,
    dismissInlinePrompt,
    status: onboardingStatus,
  } = useOnboarding();
  const [selectedGoal, setSelectedGoal] = useState<'all' | CapabilityGoalCategory>('all');

  // Privacy-safe first-visit activation & first-session abandonment measurement (consent-gated)
  useEffect(() => {
    const isFirstVisit = trackFirstVisitActivation('/');
    if (!isFirstVisit) return;

    const handlePageHide = () => {
      if (!hasCompletedFirstTask()) {
        trackConversionEvent('first_session_exit', {
          page: '/',
          isFirstVisit: true,
        });
      }
    };

    window.addEventListener('pagehide', handlePageHide);
    return () => window.removeEventListener('pagehide', handlePageHide);
  }, []);

  const visibleCapabilities = useMemo(() => {
    if (selectedGoal === 'all') {
      return WORKSPACE_CAPABILITIES.filter((item) => item.featuredOnHome);
    }
    return WORKSPACE_CAPABILITIES.filter((item) => item.goalCategory === selectedGoal);
  }, [selectedGoal]);

  const handleGetStarted = (location = 'landing_hero_cta') => {
    trackConversionEvent('signup_cta_click', {
      source: '/',
      location,
      target: '/ai',
    });
    markFirstTaskStarted(location);
    navigate('/ai');
  };

  const handleScrollToHowItWorks = () => {
    const el = document.getElementById('how-it-works');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleLaunchCapability = (cap: WorkspaceCapability) => {
    trackConversionEvent('capability_discovered', {
      source: '/',
      capabilityId: cap.id,
      goal: cap.goalCategory,
      availability: cap.availability,
      target: cap.to,
    });

    if (cap.availability === 'Available' && cap.to.startsWith('/ai')) {
      try {
        sessionStorage.setItem('vizra_initial_prompt', cap.starterPrompt);
      } catch {
        // Ignore storage restrictions
      }
      markFirstTaskStarted('homepage_capability_card', cap.id);
    }

    navigate(cap.to);
  };

  const handleLaunchStarterPrompt = (prompt: string, mode: string, source: string) => {
    try {
      sessionStorage.setItem('vizra_initial_prompt', prompt);
    } catch {
      // Ignore storage restrictions
    }
    markFirstTaskStarted(source, mode);
    navigate(`/ai?mode=${mode}`);
  };

  return (
    <PageLayout
      title="VIZRA — All-in-One AI Workspace powered by Omnia"
      description="Everything you need to work with AI. All in one workspace. Explore AI, get answers, research ideas and create with Omnia inside VIZRA."
      canonicalPath="/"
    >
      {/* Hero Section */}
      <HeroSection
        onExplore={() => openOnboarding('hero_kicker')}
        onLaunchOmnia={() => handleGetStarted('hero_get_started')}
        onHowItWorks={handleScrollToHowItWorks}
        onOpenBeginnerGuide={() => openOnboarding('hero_guide_link')}
      />

      {/* Optional Non-Blocking First-Visit Welcome Strip (never blocks workspace; dismissed permanently once skipped/completed) */}
      {isFirstVisitPromptVisible && (
        <section
          aria-label="Optional beginner introduction"
          className="px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto pt-4 pb-2"
        >
          <div className="rounded-2xl bg-white dark:bg-[#111115] border border-neutral-200 dark:border-white/[0.1] p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm dark:shadow-none">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-neutral-100 dark:bg-[#18181F] text-[#C81E1E] dark:text-[#FF6B5E] shrink-0 mt-0.5">
                <Compass size={17} aria-hidden="true" />
              </div>
              <div className="space-y-0.5">
                <p className="font-display text-sm font-semibold text-neutral-950 dark:text-white">
                  First time here? Want a 60-second walkthrough?
                </p>
                <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400">
                  Pick what you want to accomplish and we will set up a starter prompt inside Omnia—completely optional and skippable anytime.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => openOnboarding('first_visit_banner')}
                className="px-4 py-2 rounded-xl bg-neutral-950 hover:bg-neutral-800 text-white dark:bg-white dark:hover:bg-neutral-100 dark:text-neutral-950 font-display text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                Start Quick Guide
              </button>
              <button
                type="button"
                onClick={dismissInlinePrompt}
                aria-label="Dismiss welcome guide suggestion"
                className="p-2 rounded-lg text-neutral-500 hover:text-neutral-950 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Section 01: What Can You Do With VIZRA (Goal-Based Capability Cards) */}
      <section
        id="capabilities"
        className="cv-auto py-14 md:py-20 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-t border-neutral-200 dark:border-white/[0.06] mt-6"
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8 md:mb-10">
          <div className="max-w-2xl space-y-3">
            <div className="typo-eyebrow">What You Can Do With VIZRA</div>
            <h2 className="typo-section-title text-neutral-950 dark:text-white text-balance">
              Organized around your goals, not AI jargon.
            </h2>
            <p className="typo-body text-neutral-600 dark:text-neutral-400">
              Every capability below clearly shows what it does, what you can accomplish, how to begin, and whether it is available today, coming soon, or connects with an external tool.
            </p>
          </div>

          <Link
            to="/tools"
            className="text-xs sm:text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white inline-flex items-center gap-1.5 self-start lg:self-auto transition-colors"
          >
            <span>Browse all tools &amp; integrations</span>
            <ArrowRight size={14} className="text-[#C81E1E] dark:text-[#FF6B5E]" aria-hidden="true" />
          </Link>
        </div>

        {/* Goal Filter Tabs */}
        <div
          role="tablist"
          aria-label="Filter VIZRA capabilities by goal"
          className="flex flex-wrap items-center gap-1.5 mb-8"
        >
          {CAPABILITY_GOAL_TABS.map((tab) => {
            const active = selectedGoal === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedGoal(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap border ${
                  active
                    ? 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950 dark:border-white font-semibold'
                    : 'bg-white dark:bg-[#111115] text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-white/[0.08] hover:border-neutral-400 dark:hover:border-white/[0.22]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Goal-Based Capability Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
          {visibleCapabilities.map((cap) => (
            <div
              key={cap.id}
              className="rounded-2xl bg-white dark:bg-[#111115] border border-neutral-200 dark:border-white/[0.08] p-6 sm:p-7 flex flex-col justify-between gap-6 shadow-sm dark:shadow-none hover:border-neutral-300 dark:hover:border-white/[0.18] transition-colors"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                    {cap.goalLabel}
                  </span>
                  <AvailabilityLabel status={cap.availability} />
                </div>

                <h3 className="typo-card-title text-lg sm:text-xl text-neutral-950 dark:text-white">
                  {cap.title}
                </h3>

                <dl className="space-y-2.5 text-xs sm:text-sm leading-relaxed">
                  <div>
                    <dt className="font-semibold text-neutral-900 dark:text-neutral-100 inline">
                      What it does:{' '}
                    </dt>
                    <dd className="text-neutral-600 dark:text-neutral-400 inline">
                      {cap.whatItDoes}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-neutral-900 dark:text-neutral-100 inline">
                      What you can accomplish:{' '}
                    </dt>
                    <dd className="text-neutral-600 dark:text-neutral-400 inline">
                      {cap.whatYouAccomplish}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-neutral-900 dark:text-neutral-100 inline">
                      How to get started:{' '}
                    </dt>
                    <dd className="text-neutral-600 dark:text-neutral-400 inline">
                      {cap.howToGetStarted}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="pt-4 border-t border-neutral-100 dark:border-white/[0.06] flex items-center justify-between gap-3">
                <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  {cap.availability === 'Available'
                    ? 'Ready to use now'
                    : cap.availability === 'Coming Soon'
                    ? 'Tracked on public roadmap'
                    : 'Pairs with external platforms'}
                </span>
                <button
                  type="button"
                  onClick={() => handleLaunchCapability(cap)}
                  className={`px-4 py-2 rounded-xl text-xs font-display font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                    cap.availability === 'Available'
                      ? 'bg-neutral-950 hover:bg-neutral-800 text-white dark:bg-white dark:hover:bg-neutral-100 dark:text-neutral-950'
                      : 'bg-neutral-100 hover:bg-neutral-200 text-neutral-900 dark:bg-[#19191F] dark:hover:bg-[#23232C] dark:text-neutral-100 border border-neutral-200 dark:border-white/[0.1]'
                  }`}
                >
                  <span>{cap.ctaLabel}</span>
                  <ArrowUpRight size={13} aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Section 02: Simple Explanation of VIZRA vs Omnia */}
      <section className="cv-auto py-14 md:py-20 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-t border-neutral-200 dark:border-white/[0.06]">
        <div className="max-w-2xl space-y-3 mb-10">
          <div className="typo-eyebrow">Meet Omnia</div>
          <h2 className="typo-section-title text-neutral-950 dark:text-white text-balance">
            VIZRA is your workspace. Omnia is your AI assistant inside it.
          </h2>
          <p className="typo-body text-neutral-600 dark:text-neutral-400">
            You never need to learn complicated model names or technical settings to get great results. Just tell Omnia what you are working on—and open advanced controls only if you want them.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#111115] border border-neutral-200 dark:border-white/[0.08] p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-neutral-600 dark:text-neutral-400">
                <Layers size={14} className="text-[#C81E1E] dark:text-[#FF6B5E]" aria-hidden="true" />
                <span>The Workspace</span>
              </div>
              <h3 className="font-display text-2xl font-semibold text-neutral-950 dark:text-white">
                VIZRA
              </h3>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                The all-in-one place where your AI work lives—bringing together conversations, uploaded documents, prompt tools, interactive visual modules, and saved multi-step projects.
              </p>
            </div>
            <div className="pt-4 border-t border-neutral-100 dark:border-white/[0.06] text-xs text-neutral-600 dark:text-neutral-400">
              Includes Omnia workspace, Creative Studio, Free Prompt Optimizer, and public guides.
            </div>
          </div>

          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#111115] border border-neutral-200 dark:border-white/[0.08] p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#C81E1E] dark:text-[#FF6B5E]">
                <MessageSquare size={14} aria-hidden="true" />
                <span>The AI Assistant Inside VIZRA</span>
              </div>
              <h3 className="font-display text-2xl font-semibold text-neutral-950 dark:text-white">
                Omnia
              </h3>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                Omnia listens in plain language and adapts to what you need—whether that is a quick everyday answer, step-by-step explanations, source-checked research, writing help, file review, or code.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="p-4 rounded-xl bg-neutral-50 dark:bg-[#17171D] border border-neutral-200/80 dark:border-white/[0.06]">
                  <p className="font-display text-xs font-semibold text-neutral-950 dark:text-white mb-1">
                    Simple by default
                  </p>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    Omnia automatically handles setup behind the scenes so beginners can start typing immediately.
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-neutral-50 dark:bg-[#17171D] border border-neutral-200/80 dark:border-white/[0.06]">
                  <div className="flex items-center gap-1.5 font-display text-xs font-semibold text-neutral-950 dark:text-white mb-1">
                    <Sliders size={12} className="text-[#C81E1E] dark:text-[#FF6B5E]" aria-hidden="true" />
                    <span>Control when you want it</span>
                  </div>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    Experienced users can open the model selector and reasoning controls inside Omnia anytime.
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-neutral-100 dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
              <Link
                to="/knowledge/ai-models"
                className="text-xs font-medium text-neutral-700 hover:text-neutral-950 dark:text-neutral-300 dark:hover:text-white transition-colors"
              >
                Power user? View supported AI models →
              </Link>
              <button
                type="button"
                onClick={() => handleGetStarted('meet_omnia_cta')}
                className="px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-display text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>Try Omnia Now</span>
                <ArrowRight size={13} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Section 03: How VIZRA Works */}
      <section
        id="how-it-works"
        className="cv-auto py-14 md:py-20 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-t border-neutral-200 dark:border-white/[0.06] scroll-mt-20"
      >
        <div className="max-w-2xl space-y-3 mb-10">
          <div className="typo-eyebrow">How VIZRA Works</div>
          <h2 className="typo-section-title text-neutral-950 dark:text-white text-balance">
            Three straightforward steps from first question to finished result.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              step: '01',
              title: 'Start with what you want to do',
              desc: 'Open Omnia and type a question in everyday language, upload a file, or pick a ready-made starter prompt. No account is required to try the Free Prompt Optimizer.',
            },
            {
              step: '02',
              title: 'Work with clear answers & real sources',
              desc: 'Omnia drafts, explains, codes, or searches the live web with clickable source links—so you can review and verify every step.',
            },
            {
              step: '03',
              title: 'Refine, export, or go deeper',
              desc: 'Ask follow-up questions to adjust tone or detail, export your work cleanly, or switch to Creative Studio and advanced model settings as your skills grow.',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-2xl bg-white dark:bg-[#111115] border border-neutral-200 dark:border-white/[0.08] p-6 sm:p-7 space-y-3"
            >
              <div className="font-mono text-sm font-semibold text-[#C81E1E] dark:text-[#FF6B5E]">
                {item.step}
              </div>
              <h3 className="font-display text-lg font-semibold text-neutral-950 dark:text-white">
                {item.title}
              </h3>
              <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Section 04: Audience-Based Use Cases */}
      <section className="cv-auto py-14 md:py-20 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-t border-neutral-200 dark:border-white/[0.06]">
        <div className="max-w-2xl space-y-3 mb-10">
          <div className="typo-eyebrow">Built for Every Level</div>
          <h2 className="typo-section-title text-neutral-950 dark:text-white text-balance">
            Whether you are trying AI for the first time or shipping daily work.
          </h2>
          <p className="typo-body text-neutral-600 dark:text-neutral-400">
            VIZRA adapts to beginners, students, creators, designers, developers, and professionals in the same workspace.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
          {AUDIENCE_USE_CASES.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl bg-white dark:bg-[#111115] border border-neutral-200 dark:border-white/[0.08] p-6 sm:p-7 flex flex-col justify-between gap-5"
            >
              <div className="space-y-3">
                <div className="text-xs font-mono uppercase tracking-wider text-[#C81E1E] dark:text-[#FF6B5E]">
                  {item.audience}
                </div>
                <h3 className="font-display text-lg sm:text-xl font-semibold text-neutral-950 dark:text-white">
                  {item.headline}
                </h3>
                <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                  {item.summary}
                </p>
                <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-[#17171D] border border-neutral-200/80 dark:border-white/[0.06] text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block mb-1">
                    Example task
                  </span>
                  {item.exampleTask}
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() =>
                    handleLaunchStarterPrompt(item.starterPrompt, item.mode, `audience_${item.id}`)
                  }
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-display font-semibold text-neutral-950 dark:text-white hover:text-[#C81E1E] dark:hover:text-[#FF6B5E] transition-colors cursor-pointer"
                >
                  <span>{item.ctaLabel}</span>
                  <ArrowUpRight size={14} aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Section 05: Beginner-Friendly Getting-Started Section */}
      <section className="cv-auto py-14 md:py-20 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-t border-neutral-200 dark:border-white/[0.06]">
        <div className="rounded-3xl bg-white dark:bg-[#111115] border border-neutral-200 dark:border-white/[0.08] p-7 sm:p-10 lg:p-12 space-y-8 shadow-sm dark:shadow-none">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <div className="typo-eyebrow">New to AI? Start Here</div>
              <h2 className="typo-section-title text-neutral-950 dark:text-white text-balance">
                Not sure what to type first? Pick an example or take the 60-second guide.
              </h2>
              <p className="typo-body text-neutral-600 dark:text-neutral-400">
                Clicking any beginner-friendly example below opens it pre-filled in Omnia, or launch our optional walkthrough whenever you want a refresher.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => openOnboarding('getting_started_section')}
                className="px-5 py-3 rounded-xl bg-neutral-950 hover:bg-neutral-800 text-white dark:bg-white dark:hover:bg-neutral-100 dark:text-neutral-950 font-display text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Compass size={15} aria-hidden="true" />
                <span>
                  {onboardingStatus === 'new'
                    ? 'Take 60-Second Guide'
                    : 'Revisit Beginner Guide'}
                </span>
              </button>
              <Link
                to="/free-ai-prompt-optimizer"
                className="px-5 py-3 rounded-xl bg-neutral-100 hover:bg-neutral-200 dark:bg-[#19191F] dark:hover:bg-[#23232C] border border-neutral-200 dark:border-white/[0.1] text-neutral-900 dark:text-white font-display text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors"
              >
                <Sparkles size={14} className="text-[#C81E1E] dark:text-[#FF6B5E]" aria-hidden="true" />
                <span>Free Prompt Optimizer</span>
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {BEGINNER_STARTER_PROMPTS.map((starter) => (
              <button
                key={starter.label}
                type="button"
                onClick={() =>
                  handleLaunchStarterPrompt(starter.prompt, starter.mode, 'getting_started_prompt')
                }
                className="text-left p-5 rounded-2xl bg-neutral-50 hover:bg-neutral-100 dark:bg-[#16161C] dark:hover:bg-[#1D1D25] border border-neutral-200 dark:border-white/[0.08] hover:border-[#C81E1E]/50 transition-colors cursor-pointer group flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#C81E1E] dark:text-[#FF6B5E]">
                      {starter.label}
                    </span>
                    <ArrowUpRight
                      size={14}
                      className="text-neutral-400 group-hover:text-[#C81E1E] dark:group-hover:text-[#FF6B5E] transition-colors"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="text-xs sm:text-sm text-neutral-800 dark:text-neutral-200 leading-relaxed">
                    “{starter.prompt}”
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Section 05B: Featured from the VIZRA Blog */}
      <section
        aria-labelledby="featured-vizra-blog-heading"
        className="cv-auto py-14 md:py-20 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-t border-neutral-200 dark:border-white/[0.06]"
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8 md:mb-10">
          <div className="max-w-2xl space-y-3">
            <div className="typo-eyebrow">VIZRA Technical Research</div>
            <h2
              id="featured-vizra-blog-heading"
              className="typo-section-title text-neutral-950 dark:text-white text-balance"
            >
              Featured from the VIZRA Blog
            </h2>
            <p className="typo-body text-neutral-600 dark:text-neutral-400">
              Primary-source monographs and hardware investigations written and peer-reviewed by our engineering team.
            </p>
          </div>
          <Link
            to="/blog"
            className="text-xs sm:text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white inline-flex items-center gap-1.5 self-start lg:self-auto transition-colors"
          >
            <span>Explore all 32 articles</span>
            <ArrowRight size={14} className="text-[#C81E1E] dark:text-[#FF6B5E]" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURED_BLOG_HIGHLIGHTS.map((item) => (
            <article key={item.slug} className="h-full">
              <Link
                to={`/blog/${item.slug}`}
                className="group h-full rounded-2xl bg-white dark:bg-[#111115] border border-neutral-200 dark:border-white/[0.08] hover:border-neutral-400 dark:hover:border-white/[0.22] p-6 flex flex-col justify-between gap-4 transition-colors shadow-sm dark:shadow-none"
              >
                <div className="space-y-2.5">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-[#C81E1E] dark:text-[#FF6B5E]">
                    {item.category}
                  </div>
                  <h3 className="typo-card-title text-base sm:text-lg text-neutral-950 dark:text-white group-hover:text-[#C81E1E] dark:group-hover:text-[#FF6B5E] transition-colors leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    {item.summary}
                  </p>
                </div>
                <div className="pt-3 border-t border-neutral-100 dark:border-white/[0.06] inline-flex items-center gap-1.5 text-xs font-display font-semibold text-neutral-900 dark:text-neutral-100 group-hover:text-[#C81E1E] dark:group-hover:text-[#FF6B5E] transition-colors">
                  <span>Read guide</span>
                  <ArrowUpRight size={13} aria-hidden="true" />
                </div>
              </Link>
            </article>
          ))}
        </div>
      </section>

      {/* Section 06: Concise Beginner-Friendly FAQ (lazy below-the-fold) */}
      <DeferredSection minHeightClass="min-h-[380px]">
        <GeoFaqSection
          compact
          eyebrow="Common Questions"
          title="Quick answers before you start"
          subtitle="Plain-language answers about VIZRA, Omnia, what is available today, free access, and advanced options."
          items={HOMEPAGE_BEGINNER_FAQS}
        />
      </DeferredSection>

      {/* Section 07: Clean Final Conversion Callout */}
      <section className="cv-auto py-14 md:py-20 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-t border-neutral-200 dark:border-white/[0.06]">
        <div className="rounded-3xl bg-white dark:bg-[#111115] border border-neutral-200 dark:border-white/[0.08] p-7 sm:p-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8 shadow-sm dark:shadow-none">
          <div className="max-w-2xl space-y-3">
            <div className="flex items-center gap-3 flex-wrap text-xs">
              <span className="typo-eyebrow">Ready When You Are</span>
            </div>

            <h2 className="typo-section-title text-neutral-950 dark:text-white text-balance">
              Everything you need to work with AI, ready in one place.
            </h2>

            <p className="typo-body text-neutral-600 dark:text-neutral-300">
              Start free in the Omnia workspace—no credit card or technical setup required—or explore our engineering monographs and documentation.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3.5 shrink-0">
            <button
              type="button"
              onClick={() => handleGetStarted('landing_bottom_cta')}
              className="px-7 py-3.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-display font-semibold text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] transition-colors inline-flex items-center gap-2 cursor-pointer"
            >
              <span>Get Started Free</span>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
            <Link
              to="/pricing"
              className="px-6 py-3.5 rounded-xl bg-neutral-100 dark:bg-white/[0.05] hover:bg-neutral-200 dark:hover:bg-white/[0.1] border border-neutral-300 dark:border-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] text-neutral-950 dark:text-white font-display font-medium text-sm transition-colors inline-flex items-center gap-2"
            >
              <span>View Pricing</span>
              <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </PageLayout>
  );
};
