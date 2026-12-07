import React from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Compass } from 'lucide-react';

export interface HeroCTAProps {
  onStartCreating: () => void;
  onExploreFeatures?: () => void;
  onWatchDemo?: () => void;
  isDemoActive?: boolean;
  className?: string;
}

export const HeroCTA: React.FC<HeroCTAProps> = ({
  onStartCreating,
  onExploreFeatures,
  onWatchDemo,
  className = '',
}) => {
  const handleSecondary = onExploreFeatures || onWatchDemo || onStartCreating;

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
      {/* Primary Hero CTA: Start Creating -> */}
      <motion.button
        type="button"
        whileHover={{ y: -1 }}
        whileTap={{ scale: 0.98 }}
        transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
        onClick={onStartCreating}
        onKeyDown={(e) => handleTriggerKey(e, onStartCreating)}
        aria-label="Start Creating in Omnia workspace"
        className="group relative w-full sm:w-auto h-12 inline-flex items-center justify-center gap-2.5 bg-neutral-950 hover:bg-neutral-800 text-white dark:bg-white dark:hover:bg-neutral-100 dark:text-[#09090B] rounded-xl px-6 sm:px-7 text-sm sm:text-[15px] font-display font-semibold shadow-lg dark:shadow-[0_8px_28px_rgba(0,0,0,0.45)] transition-colors cursor-pointer select-none whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb3b2d] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F8F8FA] dark:focus-visible:ring-offset-[#050505]"
      >
        <span>Start Creating</span>
        <ArrowRight
          size={15}
          className="transition-transform duration-150 group-hover:translate-x-0.5 shrink-0"
          aria-hidden="true"
        />
      </motion.button>

      {/* Secondary Hero CTA: Explore Features */}
      <motion.button
        type="button"
        whileHover={{ y: -1 }}
        whileTap={{ scale: 0.98 }}
        transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
        onClick={handleSecondary}
        onKeyDown={(e) => handleTriggerKey(e, handleSecondary)}
        aria-label="Explore VIZRA features"
        className="group relative w-full sm:w-auto h-12 inline-flex items-center justify-center gap-2.5 rounded-xl px-6 text-sm sm:text-[15px] font-display font-medium border bg-white/95 hover:bg-neutral-100 border-neutral-300 hover:border-neutral-400 text-neutral-900 dark:bg-[#121216]/90 dark:hover:bg-[#19191F] dark:border-white/[0.14] dark:hover:border-white/[0.25] dark:text-neutral-100 dark:hover:text-white transition-colors duration-150 cursor-pointer select-none whitespace-nowrap shrink-0 shadow-sm dark:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb3b2d] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F8F8FA] dark:focus-visible:ring-offset-[#050505]"
      >
        <Compass
          size={15}
          className="text-[#EB3B2D] shrink-0 transition-transform duration-150 group-hover:rotate-12"
          aria-hidden="true"
        />
        <span>Explore Features</span>
      </motion.button>
    </div>
  );
};
