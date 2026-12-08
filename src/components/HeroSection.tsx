import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LiquidGlassPill } from './LiquidGlassPill';
import { HeroCTA } from './HeroCTA';
import { OmniaPreview } from './OmniaPreview';
import { HeroBackground } from './HeroBackground';

interface HeroSectionProps {
  onExplore: () => void;
  onLaunchOmnia?: () => void;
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
  backgroundVideoSrc,
  backgroundVideoWebmSrc,
  backgroundPosterSrc,
}) => {
  const navigate = useNavigate();
  const [isDemoMode, setIsDemoMode] = useState(false);

  const handleStartCreating = () => {
    if (onLaunchOmnia) {
      onLaunchOmnia();
    } else {
      navigate('/ai');
    }
  };

  const handleExploreFeatures = () => {
    navigate('/features');
  };

  const handleToggleDemo = () => {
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
          <LiquidGlassPill onClick={onExplore} />
        </div>

        {/* Primary Display Headline with Harmonized Omnia Complement */}
        <h1 className="font-display font-semibold tracking-[-0.03em] text-neutral-950 dark:text-white text-[2.2rem] sm:text-5xl md:text-[3.75rem] leading-[1.08] max-w-3xl text-balance mb-5">
          <span>An intelligent creative workspace.</span>
          <span className="mt-2 sm:mt-2.5 block font-normal text-neutral-600 dark:text-neutral-300 text-[1.45rem] sm:text-[2.1rem] md:text-[2.55rem] leading-[1.15] tracking-[-0.02em]">
            Powered by{' '}
            <span className="font-instrument-serif italic font-normal text-neutral-950 dark:text-white tracking-normal text-[1.12em]">
              Omnia
            </span>
          </span>
        </h1>

        {/* Hero Subtitle: Clear Value Proposition with WCAG AA Contrast */}
        <p className="text-[15px] sm:text-base md:text-[17px] leading-[1.65] text-neutral-700 dark:text-neutral-300 max-w-2xl mx-auto mb-8">
          Think, explore, and create with AI. VIZRA brings intelligent conversations, creative tools and visual workflows together in one workspace, powered by Omnia.
        </p>

        {/* Hero CTA Group: Primary 'Start Creating ->' + Secondary 'Explore Features' */}
        <div className="w-full sm:w-auto mb-2 z-20">
          <HeroCTA
            onStartCreating={handleStartCreating}
            onExploreFeatures={handleExploreFeatures}
            onWatchDemo={handleToggleDemo}
            isDemoActive={isDemoMode}
          />
        </div>
      </div>

      {/* Hero Visual / Interactive Omnia Studio Preview */}
      <div className="w-full relative mt-8 sm:mt-10 z-10">
        <OmniaPreview
          onOpenWorkspace={handleStartCreating}
          isDemoMode={isDemoMode}
          onToggleDemo={handleToggleDemo}
          onStopDemo={() => setIsDemoMode(false)}
        />
      </div>
    </section>
  );
};
