import React from 'react';
import { ArrowUpRight } from 'lucide-react';

interface LiquidGlassPillProps {
  className?: string;
  onClick?: () => void;
}

export const LiquidGlassPill: React.FC<LiquidGlassPillProps> = ({
  className = '',
  onClick,
}) => {
  return (
    <button
      type="button"
      aria-label="VIZRA — AI Creative Studio"
      onClick={onClick}
      className={`group inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full mb-5 bg-white/90 hover:bg-white dark:bg-[#121216]/90 dark:hover:bg-[#18181E] border border-neutral-300/90 hover:border-neutral-400 dark:border-white/[0.12] dark:hover:border-white/[0.22] shadow-sm dark:shadow-none cursor-pointer select-none transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb3b2d] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F8F8FA] dark:focus-visible:ring-offset-[#050505] ${className}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-[#EB3B2D] shrink-0" aria-hidden="true" />
      <span className="text-[11px] sm:text-xs font-mono uppercase tracking-[0.14em] text-neutral-700 group-hover:text-neutral-950 dark:text-neutral-300 dark:group-hover:text-white transition-colors whitespace-nowrap">
        VIZRA — AI Creative Studio
      </span>
      <ArrowUpRight
        size={13}
        className="text-neutral-500 group-hover:text-[#EB3B2D] transition-colors shrink-0"
      />
    </button>
  );
};
