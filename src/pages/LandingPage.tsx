import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Layers,
  Wrench,
  Cpu,
  Compass,
  CreditCard,
  BookOpen,
  ArrowUpRight,
  ArrowRight,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import { PageLayout } from '../components/PageLayout';
import { HeroSection } from '../components/HeroSection';
import { trackConversionEvent } from '../services/conversionTracking';
import { useSystemStatus } from '../context/SystemStatusContext';

const PricingComparisonTable = lazy(() =>
  import('../components/PricingComparisonTable').then((m) => ({
    default: m.PricingComparisonTable,
  }))
);
const GeoFaqSection = lazy(() =>
  import('../components/GeoFaqSection').then((m) => ({
    default: m.GeoFaqSection,
  }))
);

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

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const { availability, availabilityLabel, details } = useSystemStatus();
  const statusMessage = details.reason;

  const isServiceInterrupted =
    availability === 'unavailable' ||
    availability === 'maintenance' ||
    availability === 'offline';

  const handleNavigateToAI = () => {
    trackConversionEvent('signup_cta_click', {
      source: '/',
      location: 'landing_omnia_cta',
      target: '/ai',
    });
    navigate('/ai');
  };

  const handleNavigateToExplore = () => {
    navigate('/explore');
  };

  const handleLinkSpaceKey = (
    e: React.KeyboardEvent<HTMLAnchorElement>,
    to: string
  ) => {
    if (e.key === ' ') {
      e.preventDefault();
      navigate(to);
    }
  };

  const handleButtonKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    action: () => void
  ) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      action();
    }
  };

  const platformDestinations = [
    {
      index: '01',
      title: 'Features & Creative Workflow',
      eyebrow: 'How VIZRA Works',
      statusBadge: 'Available',
      description:
        'See how VIZRA brings ideation, design, writing, and building together into guided workflows that remember your project context from start to finish.',
      to: '/features',
      cta: 'Explore Features',
      icon: Layers,
      span: 'lg:col-span-7',
      metrics: 'Think · Create · Build · Explore',
    },
    {
      index: '02',
      title: 'AI Tools & Create Hub',
      eyebrow: '8 Creative Tools',
      statusBadge: 'Available',
      description:
        'Jump straight into focused tools for writing scripts, generating brand concepts, visual prompts, clean code, slide outlines, and web-backed research.',
      to: '/tools',
      cta: 'Browse AI Tools',
      icon: Wrench,
      span: 'lg:col-span-5',
      metrics: 'Write · Design · Visuals · Code · Research',
    },
    {
      index: '03',
      title: 'Creative Studio & Roadmap',
      eyebrow: 'Visual & Audio Engines',
      statusBadge: 'Available & Preview',
      description:
        'Explore VIZRA’s interactive visual modules—motion studies, art direction, shaders, and kinetic typography—plus upcoming experimental labs.',
      to: '/studio',
      cta: 'Open Creative Studio',
      icon: Cpu,
      span: 'lg:col-span-5',
      metrics: '4 Interactive Modules · Upcoming Labs',
    },
    {
      index: '04',
      title: '3D Creative Showcase',
      eyebrow: 'Interactive Gallery',
      statusBadge: 'Preview',
      description:
        'Browse curated AI visual studies inside an interactive spatial gallery, inspect the prompts behind each piece, and remix ideas in Omnia.',
      to: '/explore',
      cta: 'Enter Showcase',
      icon: Compass,
      span: 'lg:col-span-7',
      metrics: 'Curated Gallery · Prompt Remixing',
    },
  ];

  const secondaryRoutes = [
    {
      title: 'Free AI Prompt Optimizer',
      desc: 'Refine motion, visual, design, and audio prompts instantly — no account required.',
      to: '/free-ai-prompt-optimizer',
      icon: Sparkles,
    },
    {
      title: 'Compare Creative Platforms',
      desc: 'Honest side-by-side comparisons with Canva, Runway, Krea AI, and Adobe Express.',
      to: '/alternatives',
      icon: CreditCard,
    },
    {
      title: 'Help & Documentation',
      desc: 'Quick-start guides for Omnia, creative workflows, plans, and privacy controls.',
      to: '/docs',
      icon: BookOpen,
    },
  ];

  return (
    <PageLayout
      title="VIZRA — AI Creative Studio powered by Omnia"
      description="Think, explore, and create with AI. VIZRA brings intelligent conversations, creative tools, and visual workflows together in one workspace, powered by Omnia."
      canonicalPath="/"
    >
      {/* Section 01: Hero with Omnia Workspace Preview */}
      <HeroSection
        onExplore={handleNavigateToExplore}
        onLaunchOmnia={handleNavigateToAI}
      />

      {/* Section 02: Platform Ecosystem Bento Grid */}
      <section className="cv-auto py-14 md:py-20 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-t border-neutral-200 dark:border-white/[0.06]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10 md:mb-12">
          <div className="max-w-2xl space-y-3">
            <div className="typo-eyebrow">01. Inside VIZRA</div>
            <h2 className="typo-section-title text-neutral-950 dark:text-white">
              Everything you need to go from idea to finished work.
            </h2>
            <p className="typo-body text-neutral-600 dark:text-neutral-400">
              Start in Omnia for intelligent brainstorming and research, or jump directly into dedicated creative tools, interactive visual modules, and galleries.
            </p>
          </div>

          <Link
            to="/about"
            onKeyDown={(e) => handleLinkSpaceKey(e, '/about')}
            className="text-xs sm:text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white inline-flex items-center gap-1.5 rounded-md px-1 py-0.5 transition-colors self-start md:self-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D]"
          >
            <span>Read the VIZRA Story</span>
            <ArrowRight size={14} className="text-[#C81E1E] dark:text-[#FF6B5E]" aria-hidden="true" />
          </Link>
        </div>

        {/* Primary 4-Destination Asymmetric Bento Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
          {platformDestinations.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.to}
                to={card.to}
                onKeyDown={(e) => handleLinkSpaceKey(e, card.to)}
                className={`${card.span} group rounded-2xl bg-white dark:bg-[#111115] border border-neutral-200 dark:border-white/[0.08] hover:border-[#C81E1E]/60 hover:-translate-y-0.5 hover:scale-[1.01] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] p-6 sm:p-8 flex flex-col justify-between transition-all duration-150 shadow-sm dark:shadow-none`}
              >
                <div>
                  <div className="flex items-center justify-between gap-3 mb-5">
                    <div className="flex items-center gap-2.5 text-xs font-mono flex-wrap">
                      <span className="text-[#C81E1E] dark:text-[#FF6B5E] font-semibold">
                        {card.index}.
                      </span>
                      <span className="text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
                        {card.eyebrow}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-neutral-100 dark:bg-white/[0.05] border border-neutral-200 dark:border-white/[0.08] text-[10px] text-neutral-700 dark:text-neutral-300">
                        {card.statusBadge}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-neutral-100 dark:bg-[#17171C] border border-neutral-200 dark:border-white/[0.08] text-neutral-700 dark:text-neutral-300 group-hover:text-[#C81E1E] dark:group-hover:text-[#FF6B5E] group-hover:border-[#C81E1E]/40 transition-colors shrink-0">
                      <Icon size={18} aria-hidden="true" />
                    </div>
                  </div>

                  <h3 className="typo-card-title text-xl sm:text-2xl text-neutral-950 dark:text-white mb-2.5 group-hover:text-[#C81E1E] dark:group-hover:text-[#FF6B5E] transition-colors">
                    {card.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed max-w-xl">
                    {card.description}
                  </p>
                </div>

                <div className="mt-7 pt-4 border-t border-neutral-100 dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
                  <span className="text-[11px] font-mono text-neutral-600 dark:text-neutral-300 leading-snug break-words">
                    {card.metrics}
                  </span>
                  <span className="text-xs font-display font-semibold text-neutral-950 dark:text-white group-hover:text-[#C81E1E] dark:group-hover:text-[#FF6B5E] inline-flex items-center gap-1.5 shrink-0 transition-colors">
                    <span>{card.cta}</span>
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>

        {/* Secondary 3-Route Strip */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6 mt-6">
          {secondaryRoutes.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                onKeyDown={(e) => handleLinkSpaceKey(e, item.to)}
                className="p-6 rounded-2xl bg-white dark:bg-[#111115]/80 border border-neutral-200 dark:border-white/[0.08] hover:border-neutral-300 dark:hover:border-white/[0.2] hover:-translate-y-0.5 hover:scale-[1.01] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] flex items-start justify-between gap-4 transition-all duration-150 group shadow-sm dark:shadow-none"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <Icon size={15} className="text-[#C81E1E] dark:text-[#FF6B5E]" aria-hidden="true" />
                    <h3 className="font-display text-base font-semibold text-neutral-950 dark:text-white group-hover:text-[#C81E1E] dark:group-hover:text-[#FF6B5E] transition-colors">
                      {item.title}
                    </h3>
                  </div>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
                <ArrowUpRight
                  size={15}
                  aria-hidden="true"
                  className="text-neutral-500 dark:text-neutral-400 group-hover:text-neutral-950 dark:group-hover:text-white shrink-0 mt-1"
                />
              </Link>
            );
          })}
        </div>
      </section>

      {/* Section 03: Transparent Pricing & Compute Comparison (lazy below-the-fold) */}
      <DeferredSection minHeightClass="min-h-[480px]">
        <PricingComparisonTable compact showCtaLink />
      </DeferredSection>

      {/* Section 04: Key Questions & Answers (GEO FAQ, lazy below-the-fold) */}
      <DeferredSection minHeightClass="min-h-[420px]">
        <GeoFaqSection compact />
      </DeferredSection>

      {/* Section 05: Primary Conversion Callout (Availability-Aware) */}
      <section className="cv-auto py-14 md:py-20 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-t border-neutral-200 dark:border-white/[0.06]">
        <div className="rounded-3xl bg-white dark:bg-[#111115] border border-neutral-200 dark:border-white/[0.08] p-7 sm:p-12 lg:p-14 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8 shadow-sm dark:shadow-none">
          <div className="max-w-2xl space-y-3">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="typo-eyebrow">Ready to Create</span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                  availability === 'operational'
                    ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                    : availability === 'checking' || availability === 'offline'
                    ? 'bg-neutral-100 dark:bg-neutral-800/70 border-neutral-300 dark:border-neutral-600/50 text-neutral-700 dark:text-neutral-300'
                    : availability === 'degraded' || availability === 'preview'
                    ? 'bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300'
                    : 'bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-300'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    availability === 'operational'
                      ? 'bg-emerald-500'
                      : availability === 'checking' || availability === 'offline'
                      ? 'bg-neutral-500 dark:bg-neutral-400'
                      : availability === 'degraded' || availability === 'preview'
                      ? 'bg-amber-500'
                      : 'bg-red-500'
                  }`}
                />
                <span>Omnia · {availabilityLabel}</span>
              </span>
            </div>

            <h2 className="typo-section-title text-neutral-950 dark:text-white">
              Start creating with Omnia inside VIZRA.
            </h2>

            {isServiceInterrupted ? (
              <p className="typo-body text-neutral-700 dark:text-neutral-300 flex items-start gap-2">
                <AlertCircle size={16} className="text-[#DC2626] shrink-0 mt-1" />
                <span>
                  {statusMessage ||
                    'Live AI generation is temporarily unavailable. You can still browse VIZRA tools, explore the studio, or use the Prompt Optimizer while service recovers.'}
                </span>
              </p>
            ) : (
              <p className="typo-body text-neutral-600 dark:text-neutral-400">
                Open the Omnia workspace to brainstorm, research, write, and design — or reach out to our team for studio and team onboarding.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3.5 shrink-0">
            <button
              type="button"
              onClick={handleNavigateToAI}
              onKeyDown={(e) => handleButtonKeyDown(e, handleNavigateToAI)}
              className="px-7 py-3.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white border border-transparent dark:border-white/20 shadow-[0_0_25px_rgba(220,38,38,0.25)] font-display font-semibold text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] transition-colors inline-flex items-center gap-2 cursor-pointer"
            >
              <Sparkles size={15} className="text-white" />
              <span>{isServiceInterrupted ? 'Open Workspace' : 'Start Creating'}</span>
              <ArrowUpRight size={15} />
            </button>
            <Link
              to="/contact"
              onKeyDown={(e) => handleLinkSpaceKey(e, '/contact')}
              className="px-6 py-3.5 rounded-xl bg-neutral-100 dark:bg-[#17171C] hover:bg-neutral-200 dark:hover:bg-neutral-800 border border-neutral-300 dark:border-white/[0.1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] text-neutral-950 dark:text-white font-display font-medium text-sm transition-colors inline-flex items-center gap-2"
            >
              <span>Contact Team</span>
              <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </section>
    </PageLayout>
  );
};
