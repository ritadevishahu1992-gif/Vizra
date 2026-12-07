import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronDown, Check, ArrowRight } from 'lucide-react';
import { PageLayout } from '../components/PageLayout';
import { PricingSection } from '../components/PricingSection';

interface ComparisonRow {
  capability: string;
  starter: string;
  pro: string;
  studio: string;
}

const COMPARISON_MATRIX: ComparisonRow[] = [
  {
    capability: 'Omnia Workspace Speed & Limits',
    starter: '60 req / min',
    pro: '240 req / min (Preview)',
    studio: 'Custom Team Quota',
  },
  {
    capability: 'Guided Creative Projects',
    starter: 'Up to 3 Active',
    pro: 'Unlimited',
    studio: 'Unlimited + Team Sync',
  },
  {
    capability: 'File & Image Uploads',
    starter: '10 MB / file',
    pro: '15 MB / file',
    studio: '15 MB / file + Team Library',
  },
  {
    capability: 'Web-Backed Answers & Citations',
    starter: 'Included',
    pro: 'Priority Deep Research',
    studio: 'Priority + Custom Sources',
  },
  {
    capability: 'Audio Studio & Live Voice (Preview)',
    starter: 'Preview Access',
    pro: 'Extended Preview Access',
    studio: 'Team Preview Access',
  },
  {
    capability: 'Support & Team Management',
    starter: 'Help Docs & Community',
    pro: 'Priority Email Support',
    studio: 'Shared Roles & Dedicated Onboarding',
  },
];

const PRICING_FAQS = [
  {
    q: 'Can I start using VIZRA for free without a credit card?',
    a: 'Yes. Creator Free ($0 forever) lets you explore Omnia, try creative workflows, and use the Prompt Optimizer without entering any payment information.',
  },
  {
    q: 'Are paid Omnia Pro and Studio plans billing right now?',
    a: 'Paid plans are currently in commercial preview. Signed-in users can register their preferred tier for early access without being charged until full commercial billing launches.',
  },
  {
    q: 'What happens to my projects if I stay on or return to Creator Free?',
    a: 'Your saved projects, conversations, and files are never deleted. On Creator Free, up to 3 projects remain actively editable while additional projects stay safely archived in read-only mode.',
  },
  {
    q: 'Do you offer custom team or academic studio access?',
    a: 'Yes. Creative studios, schools, and research teams can request tailored quotas and dedicated onboarding through our Contact page.',
  },
];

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
      <section className="py-16 md:py-24 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-t border-neutral-200 dark:border-white/[0.06]">
        <div className="max-w-2xl mb-10 space-y-3">
          <div className="typo-eyebrow">Plan Comparison</div>
          <h2 className="typo-section-title text-neutral-950 dark:text-white">
            Compare VIZRA Plans
          </h2>
          <p className="typo-body text-neutral-600 dark:text-neutral-400">
            Side-by-side breakdown of what is available today and what is included in upcoming Pro and Studio tiers.
          </p>
        </div>

        <div className="rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111115] overflow-x-auto shadow-sm">
          <table className="w-full text-left border-collapse min-w-[600px]">
            <thead>
              <tr className="border-b border-neutral-200 dark:border-white/[0.08] bg-neutral-50 dark:bg-[#090909] text-xs font-display uppercase tracking-wider text-neutral-600 dark:text-neutral-400">
                <th className="py-4 px-6">Capability</th>
                <th className="py-4 px-6">Creator Free ($0)</th>
                <th className="py-4 px-6 text-[#DC2626] dark:text-[#EB3B2D]">
                  Omnia Pro ($19/mo)
                </th>
                <th className="py-4 px-6">VIZRA Studio ($64/mo)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-white/[0.06] text-xs sm:text-sm tabular-nums">
              {COMPARISON_MATRIX.map((row) => (
                <tr
                  key={row.capability}
                  className="hover:bg-neutral-50 dark:hover:bg-white/[0.02] transition-colors"
                >
                  <td className="py-4 px-6 font-medium text-neutral-950 dark:text-white">
                    {row.capability}
                  </td>
                  <td className="py-4 px-6 text-neutral-600 dark:text-neutral-400 font-mono text-xs">
                    {row.starter}
                  </td>
                  <td className="py-4 px-6 text-neutral-950 dark:text-white font-mono text-xs font-medium">
                    <span className="inline-flex items-center gap-1.5">
                      <Check size={13} className="text-[#DC2626] dark:text-[#EB3B2D]" />
                      <span>{row.pro}</span>
                    </span>
                  </td>
                  <td className="py-4 px-6 text-neutral-700 dark:text-neutral-200 font-mono text-xs">
                    {row.studio}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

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
