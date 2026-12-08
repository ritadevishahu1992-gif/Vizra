import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpRight, ArrowRight, Cpu, Layers, Clock } from 'lucide-react';
import { PageLayout } from '../components/PageLayout';
import { StudioEngines } from '../components/StudioEngines';
import { StudioPresenceIndicator } from '../components/studio/StudioPresenceOverlay';

export const StudioPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <PageLayout
      title="Creative Studio Modules — VIZRA AI Creative Studio"
      description="Explore VIZRA’s four live interactive creative studio modules for motion synthesis, art direction, procedural shaders, and kinetic typography."
      canonicalPath="/studio"
    >
      {/* Page Header */}
      <section className="pt-28 md:pt-36 pb-16 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-b border-neutral-200 dark:border-white/[0.06]">
        <div className="max-w-3xl space-y-5">
          <div className="typo-eyebrow">Creative Studio · Live Interactive Modules</div>
          <h1 className="typo-page-title text-neutral-950 dark:text-white">
            Creative modules for motion, art direction, shaders, and typography.
          </h1>
          <p className="typo-body-lg text-neutral-600 dark:text-neutral-400">
            Explore the four live interactive visual studio modules available inside VIZRA today. Looking for planned R&amp;D concepts? Inspect our dedicated Product Roadmap.
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/ai')}
              className="px-6 py-3 rounded-xl bg-neutral-950 dark:bg-white text-white dark:text-black font-display font-semibold text-sm hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors inline-flex items-center gap-2 cursor-pointer"
            >
              <Cpu size={15} className="text-[#EB3B2D] dark:text-[#DC2626]" />
              <span>Open Omnia Workspace</span>
              <ArrowUpRight size={15} />
            </button>
            <Link
              to="/roadmap"
              className="px-5 py-3 rounded-xl bg-white dark:bg-[#111115] border border-neutral-300 dark:border-white/[0.1] hover:border-neutral-400 dark:hover:border-white/[0.2] text-sm font-medium text-neutral-800 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white transition-colors inline-flex items-center gap-2"
            >
              <Layers size={15} className="text-[#DC2626] dark:text-[#EB3B2D]" />
              <span>View Dedicated Product Roadmap</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </section>

      {/* Section 01: Four Live Core Studio Engines */}
      <div id="engines">
        <StudioEngines onLaunch={() => navigate('/ai')} />
      </div>

      {/* Dedicated Roadmap Handoff Banner (Separating Live Studio from Planned R&D) */}
      <section className="py-16 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-t border-neutral-200 dark:border-white/[0.06]">
        <div className="rounded-2xl bg-neutral-50 dark:bg-[#111111] border border-neutral-200 dark:border-white/[0.08] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.14em] text-[#DC2626] dark:text-[#EB3B2D]">
              <Clock size={13} />
              <span>Planned R&amp;D Separated from Live Studio</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-display font-semibold text-neutral-950 dark:text-white">
              Want to see what&apos;s planned next?
            </h2>
            <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
              Upcoming experimental concepts — including Spatial Director, Audio Stem Decomposition, Team Production Canvas, and Edge Local Runtime — live on our dedicated Product Roadmap with transparent Live, Beta, Preview, and Planned status labels.
            </p>
          </div>
          <Link
            to="/roadmap"
            className="px-5 py-3 rounded-xl bg-neutral-950 dark:bg-white text-white dark:text-black font-display font-semibold text-sm hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors inline-flex items-center gap-2 shrink-0 self-start md:self-center"
          >
            <span>Open Product Roadmap</span>
            <ArrowRight size={15} />
          </Link>
        </div>
      </section>

      {/* Live Firebase RTDB Presence Control */}
      <StudioPresenceIndicator variant="floating" />
    </PageLayout>
  );
};
