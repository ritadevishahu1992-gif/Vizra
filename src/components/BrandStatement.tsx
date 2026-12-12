import React from 'react';
import { VizraMark } from './VizraLogo';

export const BrandStatement: React.FC = () => {
  return (
    <section
      aria-label="VIZRA Philosophy"
      className="py-16 md:py-24 px-6 sm:px-10 lg:px-16 bg-neutral-100/80 dark:bg-[#050505] border-b border-neutral-200 dark:border-white/[0.06] relative selection:bg-[#eb3b2d] selection:text-white"
    >
      <div className="max-w-4xl mx-auto text-center space-y-8">
        {/* Minimal Brand Mark */}
        <div className="flex justify-center">
          <VizraMark className="w-12 h-9 object-contain" />
        </div>

        {/* Main Editorial Statement — full readable contrast immediately with zero scroll-reveal opacity delay */}
        <h2 className="font-display text-2xl sm:text-3xl md:text-4xl lg:text-[2.75rem] font-medium leading-[1.22] tracking-tight text-neutral-950 dark:text-white [text-wrap:balance]">
          The future of creativity belongs to people who can turn ideas into experiences.{' '}
          <span className="text-[#C81E1E] dark:text-[#FF6B5E]">Vizra</span> gives creators
          intelligent tools to imagine, build, animate, and experiment faster.
        </h2>

        {/* Closing Brand Line */}
        <div>
          <span className="text-xs sm:text-sm font-mono font-medium tracking-[0.18em] text-neutral-600 dark:text-neutral-400 uppercase">
            Vizra · Omnia 1.0
          </span>
        </div>
      </div>
    </section>
  );
};
