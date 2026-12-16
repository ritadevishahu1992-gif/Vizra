import React from 'react';
import { ArrowUpRight } from 'lucide-react';

interface LiquidGlassPillProps {
  className?: string;
  onClick?: () => void;
  label?: string;
}

export const LiquidGlassPill: React.FC<LiquidGlassPillProps> = ({
  className = '',
  onClick,
  label = 'VIZRA · All-in-One AI Workspace',
}) => {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full mb-5 bg-white/95 dark:bg-[#121216]/90 border border-neutral-300/90 dark:border-white/[0.12] shadow-sm dark:shadow-none cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb3b2d] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F8F8FA] dark:focus-visible:ring-offset-[#050505] ${className}`}
    >
      <span className="text-[11px] sm:text-xs font-mono uppercase tracking-[0.14em] text-neutral-700 dark:text-neutral-300 whitespace-nowrap">
        {label}
      </span>
      <ArrowUpRight
        size={13}
        className="text-neutral-500 shrink-0"
        aria-hidden="true"
      />
    </button>
  );
};
