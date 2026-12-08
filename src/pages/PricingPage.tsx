import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronDown, ArrowRight } from 'lucide-react';
import { PageLayout } from '../components/PageLayout';
import { PricingSection } from '../components/PricingSection';
import { PricingComparisonTable } from '../components/PricingComparisonTable';
import { PRICING_FAQS } from '../data/geoFaqs';

export const PricingPage: React.FC = () => {
  const navigate = useNavigate();
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  return (
    <PageLayout
      title="Pricing & Plans — VIZRA AI Creative Studio"
      description="Compare VIZRA Creator Free ($0), Omnia Pro ($19/mo preview), and VIZRA Studio ($64/mo preview) plans with clear features and transparent quotas."
      canonicalPath="/pricing"
    >
      {/* Page Intro Banner */}
      <section className="pt-28 md:pt-36 pb-6 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto">
        <div className="max-w-3xl space-y-4">
          <div className="typo-eyebrow">Pricing & Plans</div>
          <h1 className="typo-page-title text-neutral-950 dark:text-white">
            Clear plans built for individual creators and creative teams.
          </h1>
          <p className="typo-body-lg text-neutral-600 dark:text-neutral-400">
            Start free with Omnia conversations, grounded research, and creative tools — then expand when you need unlimited workspaces or team collaboration.
          </p>
        </div>
      </section>

      {/* Main Interactive Pricing Cards & Preview Modal */}
      <PricingSection onLaunchOmnia={() => navigate('/ai')} />

      {/* Plan Comparison Matrix */}
      <PricingComparisonTable />

      {/* Interactive FAQ Section */}
      <section className="py-16 md:py-24 px-6 sm:px-10 lg:px-16 max-w-5xl mx-auto border-t border-neutral-200 dark:border-white/[0.06]">
        <div className="max-w-2xl mb-10 space-y-3">
          <div className="typo-eyebrow">Frequently Asked Questions</div>
          <h2 className="typo-section-title text-neutral-950 dark:text-white">
            Plans & Access Questions
          </h2>
        </div>

        <div className="space-y-3">
          {PRICING_FAQS.map((faq, idx) => {
            const isOpen = openFaqIndex === idx;
            return (
              <div
                key={faq.q}
                className="rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111115] overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="w-full px-6 py-5 text-left flex items-center justify-between gap-4 cursor-pointer"
                >
                  <span className="font-display text-sm sm:text-base font-semibold text-neutral-950 dark:text-white">
                    {faq.q}
                  </span>
                  <ChevronDown
                    size={16}
                    className={`text-neutral-500 dark:text-neutral-400 shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[#DC2626] dark:text-[#EB3B2D]' : ''
                    }`}
                  />
                </button>
                <div
                  className={
                    isOpen
                      ? 'px-6 pb-5 pt-2 text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed border-t border-neutral-100 dark:border-white/[0.05]'
                      : 'hidden'
                  }
                >
                  {faq.a}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-12 p-6 rounded-2xl bg-white dark:bg-[#111115] border border-neutral-200 dark:border-white/[0.08] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h3 className="typo-card-title text-neutral-950 dark:text-white">
              Need custom team access or studio onboarding?
            </h3>
            <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1">
              Reach out to the VIZRA team to discuss custom studio quotas or academic grants.
            </p>
          </div>
          <Link
            to="/contact"
            className="px-5 py-2.5 rounded-xl bg-neutral-950 dark:bg-white text-white dark:text-black font-display font-semibold text-xs hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors inline-flex items-center gap-1.5 shrink-0"
          >
            <span>Contact VIZRA Team</span>
            <ArrowRight size={13} />
          </Link>
        </div>
      </section>
    </PageLayout>
  );
};
