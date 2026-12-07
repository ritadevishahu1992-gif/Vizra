import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpRight, ArrowRight, Cpu, Layers } from 'lucide-react';
import { PageLayout } from '../components/PageLayout';
import { StudioEngines } from '../components/StudioEngines';
import { VizraComingSoon } from '../components/VizraComingSoon';
import { StudioPresenceIndicator } from '../components/studio/StudioPresenceOverlay';

export const StudioPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <PageLayout
      title="Creative Studio & Roadmap — VIZRA AI Creative Studio"
      description="Explore VIZRA’s interactive creative modules for motion, art direction, shaders, and typography, plus upcoming experimental roadmap previews."
      canonicalPath="/studio"
    >
      {/* Page Header */}
      <section className="pt-28 md:pt-36 pb-16 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-b border-neutral-200 dark:border-white/[0.06]">
        <div className="max-w-3xl space-y-5">
          <div className="typo-eyebrow">Creative Studio · Modules & Roadmap</div>
          <h1 className="typo-page-title text-neutral-950 dark:text-white">
            Creative modules for motion, art direction, shaders, and typography.
          </h1>
          <p className="typo-body-lg text-neutral-600 dark:text-neutral-400">
            Explore the interactive visual modules available inside VIZRA today, and preview upcoming experimental concepts on our product roadmap below.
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
              to="/studio?section=roadmap"
              className="px-5 py-3 rounded-xl bg-white dark:bg-[#111115] border border-neutral-300 dark:border-white/[0.1] hover:border-neutral-400 dark:hover:border-white/[0.2] text-sm font-medium text-neutral-800 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white transition-colors inline-flex items-center gap-2"
            >
              <Layers size={15} className="text-[#DC2626] dark:text-[#EB3B2D]" />
              <span>View Upcoming Concepts</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </section>

      {/* Section 01: Four Core Studio Engines */}
      <div id="engines">
        <StudioEngines onLaunch={() => navigate('/ai')} />
      </div>

      {/* Section 02: Future of VIZRA Interactive Roadmap */}
      <div id="roadmap">
        <VizraComingSoon />
      </div>

      {/* Live Firebase RTDB Presence Control */}
      <StudioPresenceIndicator variant="floating" />
    </PageLayout>
  );
};
