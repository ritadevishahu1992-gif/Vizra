import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LiquidGlassPill } from './LiquidGlassPill';
import { HeroCTA } from './HeroCTA';
import { HeroBackground } from './HeroBackground';

const OmniaPreview = lazy(() =>
  import('./OmniaPreview').then((m) => ({ default: m.OmniaPreview }))
);

interface HeroSectionProps {
  onExplore: () => void;
  onLaunchOmnia?: () => void;
  onHowItWorks?: () => void;
  onOpenBeginnerGuide?: () => void;
  /** Optional looping video URL to replace/augment the procedural abstract hero background */
  backgroundVideoSrc?: string;
  /** Optional WebM video URL for multi-format video delivery */
  backgroundVideoWebmSrc?: string;
  /** Optional poster image URL when using a background video asset */
  backgroundPosterSrc?: string;
}

const OmniaPreviewShell: React.FC = () => (
  <div
    id="omnia-preview"
    aria-label="Omnia Interactive Workspace Preview inside VIZRA"
    className="w-full max-w-5xl mx-auto px-4 sm:px-6"
  >
    <div className="rounded-2xl border border-neutral-200/80 dark:border-white/[0.1] bg-white/90 dark:bg-[#0D0D10]/95 shadow-2xl overflow-hidden min-h-[480px] sm:min-h-[530px] flex flex-col">
      <div className="h-11 px-4 border-b border-neutral-200/80 dark:border-white/[0.07] flex items-center justify-between bg-neutral-50/90 dark:bg-[#111115]">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-neutral-300 dark:bg-white/15" />
          <span className="w-2.5 h-2.5 rounded-full bg-neutral-300 dark:bg-white/15" />
          <span className="w-2.5 h-2.5 rounded-full bg-neutral-300 dark:bg-white/15" />
          <span className="ml-2 text-xs font-mono text-neutral-600 dark:text-neutral-400">
            OMNIA · AI ASSISTANT INSIDE VIZRA
          </span>
        </div>
        <span className="text-[11px] font-mono text-neutral-600 dark:text-neutral-400">
          Interactive Preview
        </span>
      </div>
      <div className="flex-1 p-6 flex items-center justify-center">
        <div className="text-center space-y-2">
          <p className="text-xs font-mono uppercase tracking-widest text-[#C81E1E] dark:text-[#FF6B5E]">
            VIZRA Workspace · Powered by Omnia
          </p>
          <p className="text-sm text-neutral-600 dark:text-neutral-400">
            Preparing interactive workspace preview…
          </p>
        </div>
      </div>
    </div>
  </div>
);

export const HeroSection: React.FC<HeroSectionProps> = ({
  onExplore,
  onLaunchOmnia,
  onHowItWorks,
  onOpenBeginnerGuide,
  backgroundVideoSrc,
  backgroundVideoWebmSrc,
  backgroundPosterSrc,
}) => {
  const navigate = useNavigate();
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [shouldMountPreview, setShouldMountPreview] = useState(false);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);

  // Hydrate OmniaPreview after initial LCP paint or as soon as it enters viewport / user triggers demo
  useEffect(() => {
    if (shouldMountPreview) return;
    let cancelled = false;
    const mount = () => {
      if (!cancelled) setShouldMountPreview(true);
    };

    const el = previewContainerRef.current;
    let observer: IntersectionObserver | null = null;
    if (el && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            observer?.disconnect();
            const idleWin = window as Window & {
              requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
            };
            if (typeof idleWin.requestIdleCallback === 'function') {
              idleWin.requestIdleCallback(mount, { timeout: 350 });
            } else {
              window.setTimeout(mount, 120);
            }
          }
        },
        { rootMargin: '200px' }
      );
      observer.observe(el);
    }

    const fallbackTimer = window.setTimeout(mount, 1400);

    return () => {
      cancelled = true;
      observer?.disconnect();
      window.clearTimeout(fallbackTimer);
    };
  }, [shouldMountPreview]);

  const handleGetStarted = () => {
    if (onLaunchOmnia) {
      onLaunchOmnia();
    } else {
      navigate('/ai');
    }
  };

  const handleHowItWorksClick = () => {
    if (onHowItWorks) {
      onHowItWorks();
      return;
    }
    const el = document.getElementById('how-it-works');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      navigate('/features');
    }
  };

  const handleToggleDemo = () => {
    setShouldMountPreview(true);
    setIsDemoMode((prev) => {
      const next = !prev;
      if (next) {
        const previewEl = document.getElementById('omnia-preview');
        if (previewEl) {
          previewEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
      return next;
    });
  };

  return (
    <section
      id="hero"
      className="relative w-full overflow-hidden bg-[#F8F8FA] dark:bg-[#050505] pt-24 sm:pt-28 md:pt-32 pb-10 sm:pb-14 flex flex-col items-center justify-start selection:bg-[#eb3b2d] selection:text-white"
    >
      {/* Dynamic Looping Abstract Background (theme-aware light & dark surfaces) */}
      <HeroBackground
        videoSrc={backgroundVideoSrc}
        videoWebmSrc={backgroundVideoWebmSrc}
        posterSrc={backgroundPosterSrc}
      />

      {/* Hero Content: Centered Editorial Column — immediately visible on first paint for optimal LCP */}
      <div className="w-full max-w-4xl mx-auto text-center px-5 sm:px-6 mt-4 sm:mt-6 md:mt-8 flex flex-col items-center z-10">
        {/* Official Product Positioning Kicker */}
        <div>
          <LiquidGlassPill
            onClick={onExplore}
            label="VIZRA · All-in-One AI Workspace"
          />
        </div>

        {/* Primary Display Headline */}
        <h1 className="font-display font-semibold tracking-[-0.03em] text-neutral-950 dark:text-white text-[2.15rem] sm:text-5xl md:text-[3.65rem] leading-[1.08] max-w-3xl text-balance mb-5">
          Everything you need to work with AI.{' '}
          <span className="font-instrument-serif italic font-normal text-neutral-800 dark:text-neutral-200 tracking-normal">
            All in one workspace.
          </span>
        </h1>

        {/* Supporting Description */}
        <p className="text-[15px] sm:text-base md:text-[17px] leading-[1.65] text-neutral-700 dark:text-neutral-300 max-w-2xl mx-auto mb-7">
          Explore AI, get answers, research ideas and create — all within one accessible workspace.
        </p>

        {/* Hero CTA Group: Primary 'Get Started' + Secondary 'How It Works' */}
        <div className="w-full sm:w-auto mb-4 z-20">
          <HeroCTA
            onStartCreating={handleGetStarted}
            onHowItWorks={handleHowItWorksClick}
            onWatchDemo={handleToggleDemo}
            isDemoActive={isDemoMode}
          />
        </div>

        {/* Quiet Optional Beginner Guide Entry & Plain-Language Clarifier */}
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-neutral-600 dark:text-neutral-400">
          <span>Free to start · No technical AI knowledge required</span>
          {onOpenBeginnerGuide && (
            <>
              <span aria-hidden="true" className="hidden sm:inline">
                ·
              </span>
              <button
                type="button"
                onClick={onOpenBeginnerGuide}
                className="font-medium text-[#C81E1E] dark:text-[#FF6B5E] hover:underline underline-offset-4 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] rounded-sm"
              >
                New to AI? Take the 60-second guide
              </button>
            </>
          )}
        </div>
      </div>

      {/* Hero Visual / Interactive Omnia Studio Preview (code-split with zero-CLS shell) */}
      <div ref={previewContainerRef} className="w-full relative mt-8 sm:mt-10 z-10">
        {shouldMountPreview ? (
          <Suspense fallback={<OmniaPreviewShell />}>
            <OmniaPreview
              onOpenWorkspace={handleGetStarted}
              isDemoMode={isDemoMode}
              onToggleDemo={handleToggleDemo}
              onStopDemo={() => setIsDemoMode(false)}
            />
          </Suspense>
        ) : (
          <OmniaPreviewShell />
        )}
      </div>
    </section>
  );
};
