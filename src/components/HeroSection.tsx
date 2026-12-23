import React from 'react';
import { useNavigate } from 'react-router-dom';
import { LiquidGlassPill } from './LiquidGlassPill';
import { HeroCTA } from './HeroCTA';
import { HeroBackground } from './HeroBackground';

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

  return (
    <section
      id="hero"
      className="relative w-full overflow-hidden bg-[#F8F8FA] dark:bg-[#050505] pt-24 sm:pt-28 md:pt-32 pb-16 sm:pb-20 md:pb-24 flex flex-col items-center justify-start selection:bg-[#eb3b2d] selection:text-white"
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
                className="font-medium text-[#C81E1E] dark:text-[#FF6B5E] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] rounded-sm"
              >
                New to AI? Take the 60-second guide
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
};
