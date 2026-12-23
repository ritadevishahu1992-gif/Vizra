import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { trackConversionEvent } from '../services/conversionTracking';

export const OmniaPlanModeAnnouncement: React.FC = () => {
  const handleAnnouncementClick = () => {
    trackConversionEvent('signup_cta_click', {
      source: '/',
      location: 'landing_plan_mode_announcement',
      target: '/ai?mode=plan',
    });
  };

  return (
    <section
      aria-labelledby="omnia-plan-mode-heading"
      className="cv-auto py-12 md:py-16 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-t border-neutral-200 dark:border-white/[0.06]"
    >
      <Link
        to="/ai?mode=plan"
        onClick={handleAnnouncementClick}
        className="group block overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-sm transition-[border-color,box-shadow] duration-300 hover:border-[#DC2626]/35 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626] focus-visible:ring-offset-2 focus-visible:ring-offset-neutral-50 dark:border-white/[0.08] dark:bg-[#111115] dark:shadow-none dark:hover:border-[#DC2626]/45 dark:focus-visible:ring-offset-[#090909] motion-reduce:transition-none"
      >
        {/* Visual Centerpiece — exact 16:9 ratio, zero overlaid text, zero cropping */}
        <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-neutral-200/80 bg-neutral-100 dark:border-white/[0.06] dark:bg-[#141418]">
          <img
            src="/images/omnia-plan-mode-announcement.webp"
            alt="Omnia 1.0 Plan Mode showing an editable multi-step creative plan with copywriting, hero visual, motion spec, Brand Brain context, and Run Plan control"
            width={2400}
            height={1350}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-contain transition-transform duration-500 ease-out motion-safe:group-hover:scale-[1.012] motion-reduce:transition-none"
          />
        </div>

        {/* Release Details & CTA */}
        <div className="flex flex-col gap-5 p-6 sm:p-8 lg:flex-row lg:items-center lg:justify-between lg:gap-8 lg:p-10">
          <div className="max-w-2xl space-y-2.5">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center rounded-md bg-[#DC2626] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-white">
                New
              </span>
              <span className="text-xs font-medium tracking-wide text-neutral-500 dark:text-neutral-400">
                Omnia 1.0 Release
              </span>
            </div>

            <h2
              id="omnia-plan-mode-heading"
              className="typo-section-title text-neutral-950 dark:text-white [text-wrap:balance]"
            >
              Meet Omnia 1.0 Plan Mode
            </h2>

            <p className="typo-body text-neutral-600 dark:text-neutral-300">
              Turn your ideas into structured creative plans. Review, customize and approve every step before Omnia brings your vision to life.
            </p>
          </div>

          <div className="shrink-0">
            <span className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-neutral-950 px-6 py-3 font-display text-sm font-semibold text-white transition-colors duration-200 group-hover:bg-[#DC2626] dark:bg-white dark:text-neutral-950 dark:group-hover:bg-[#DC2626] dark:group-hover:text-white motion-reduce:transition-none">
              <span>Explore Plan Mode</span>
              <ArrowRight
                size={15}
                aria-hidden="true"
                className="transition-transform duration-200 motion-safe:group-hover:translate-x-0.5 motion-reduce:transition-none"
              />
            </span>
          </div>
        </div>
      </Link>
    </section>
  );
};
