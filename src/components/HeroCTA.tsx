import React from 'react';
import { ArrowRight, Compass } from 'lucide-react';

export interface HeroCTAProps {
  onStartCreating: () => void;
  onHowItWorks?: () => void;
  onExploreFeatures?: () => void;
  onWatchDemo?: () => void;
  isDemoActive?: boolean;
  className?: string;
}

export const HeroCTA: React.FC<HeroCTAProps> = ({
  onStartCreating,
  onHowItWorks,
  onExploreFeatures,
  onWatchDemo,
  className = '',
}) => {
  const handleSecondary = onHowItWorks || onExploreFeatures || onWatchDemo || onStartCreating;

  const handleTriggerKey = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    callback: () => void
  ) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      callback();
    }
  };

  return (
    <div
      role="group"
      aria-label="Hero primary actions"
      className={`flex flex-col sm:flex-row items-center justify-center gap-3 w-full sm:w-auto ${className}`}
    >
      {/* Primary Hero CTA: Get Started */}
      <button
        type="button"
        onClick={onStartCreating}
        onKeyDown={(e) => handleTriggerKey(e, onStartCreating)}
        aria-label="Get Started Free in VIZRA workspace with Omnia"
        className="group relative w-full sm:w-auto h-12 inline-flex items-center justify-center gap-2.5 bg-[#DC2626] hover:bg-[#B91C1C] hover:-translate-y-0.5 active:scale-[0.98] text-white rounded-xl px-7 text-sm sm:text-[15px] font-display font-semibold shadow-md dark:shadow-[0_8px_28px_rgba(220,38,38,0.28)] transition-all duration-150 cursor-pointer select-none whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb3b2d] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F8F8FA] dark:focus-visible:ring-offset-[#050505]"
      >
        <span>Get Started Free</span>
        <ArrowRight
          size={15}
          className="transition-transform duration-150 group-hover:translate-x-0.5 shrink-0"
          aria-hidden="true"
        />
      </button>

      {/* Secondary Hero CTA: How It Works */}
      <button
        type="button"
        onClick={handleSecondary}
        onKeyDown={(e) => handleTriggerKey(e, handleSecondary)}
        aria-label="How VIZRA Works"
        className="group relative w-full sm:w-auto h-12 inline-flex items-center justify-center gap-2.5 rounded-xl px-6 text-sm sm:text-[15px] font-display font-medium border bg-white/95 hover:bg-neutral-100 hover:-translate-y-0.5 active:scale-[0.98] border-neutral-300 hover:border-neutral-400 text-neutral-900 dark:bg-[#121216]/90 dark:hover:bg-[#19191F] dark:border-white/[0.14] dark:hover:border-white/[0.25] dark:text-neutral-100 dark:hover:text-white transition-all duration-150 cursor-pointer select-none whitespace-nowrap shrink-0 shadow-sm dark:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb3b2d] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F8F8FA] dark:focus-visible:ring-offset-[#050505]"
      >
        <Compass
          size={15}
          className="text-[#C81E1E] dark:text-[#FF6B5E] shrink-0 transition-transform duration-150 group-hover:rotate-12"
          aria-hidden="true"
        />
        <span>How It Works</span>
      </button>
    </div>
  );
};
