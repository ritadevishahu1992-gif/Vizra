import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import { PRICING_COMPARISON_MATRIX } from '../data/pricingData';

interface PricingComparisonTableProps {
  headingId?: string;
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  compact?: boolean;
  showCtaLink?: boolean;
}

export const PricingComparisonTable: React.FC<PricingComparisonTableProps> = ({
  headingId = 'pricing-comparison-heading',
  eyebrow = 'Transparent Plan & Compute Breakdown',
  title = 'Compare VIZRA Plans & Quotas',
  subtitle = 'Creator Free ($0/month) is live now with zero credit card required. Omnia Pro and VIZRA Studio & Team are in commercial preview and waitlist stages without active card billing.',
  compact = false,
  showCtaLink = false,
}) => {
  return (
    <section
      aria-labelledby={headingId}
      className={
        compact
          ? 'py-12 md:py-16 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-t border-neutral-200 dark:border-white/[0.06]'
          : 'py-16 md:py-24 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-t border-neutral-200 dark:border-white/[0.06]'
      }
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
        <div className="max-w-2xl space-y-3">
          <div className="typo-eyebrow">{eyebrow}</div>
          <h2
            id={headingId}
            className="typo-section-title text-neutral-950 dark:text-white"
          >
            {title}
          </h2>
          <p className="typo-body text-neutral-600 dark:text-neutral-400">
            {subtitle}
          </p>
        </div>

        {showCtaLink && (
          <Link
            to="/pricing"
            className="text-xs sm:text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white inline-flex items-center gap-1.5 rounded-md px-1 py-0.5 transition-colors self-start md:self-auto shrink-0"
          >
            <span>Explore Interactive Pricing</span>
            <ArrowRight size={14} className="text-[#C81E1E] dark:text-[#FF6B5E]" aria-hidden="true" />
          </Link>
        )}
      </div>

      <div className="rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111115] overflow-x-auto shadow-sm dark:shadow-none">
        <table className="w-full text-left border-collapse min-w-[680px]">
          <caption className="sr-only">
            Comparison of VIZRA Creator Free, Omnia Pro, and VIZRA Studio &amp; Team plans across prices, billing frequency, features, usage limits, AI models, and support.
          </caption>
          <thead>
            <tr className="border-b border-neutral-200 dark:border-white/[0.08] bg-neutral-50 dark:bg-[#090909] text-xs font-display uppercase tracking-wider text-neutral-600 dark:text-neutral-400">
              <th scope="col" className="py-4 px-5 sm:px-6 w-[20%]">
                Plan Attribute
              </th>
              <th scope="col" className="py-4 px-5 sm:px-6 w-[26%]">
                Creator Free ($0)
              </th>
              <th
                scope="col"
                className="py-4 px-5 sm:px-6 w-[27%] text-[#C81E1E] dark:text-[#FF6B5E]"
              >
                Omnia Pro ($19/mo annual)
              </th>
              <th scope="col" className="py-4 px-5 sm:px-6 w-[27%]">
                VIZRA Studio &amp; Team ($64/mo annual)
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200 dark:divide-white/[0.06] text-xs sm:text-sm tabular-nums">
            {PRICING_COMPARISON_MATRIX.map((row) => (
              <tr
                key={row.attribute}
                className="hover:bg-neutral-50/80 dark:hover:bg-white/[0.02] transition-colors align-top"
              >
                <th
                  scope="row"
                  className="py-4 px-5 sm:px-6 font-semibold text-neutral-950 dark:text-white text-left"
                >
                  {row.attribute}
                </th>
                <td className="py-4 px-5 sm:px-6 text-neutral-700 dark:text-neutral-300 leading-relaxed">
                  {row.starter}
                </td>
                <td className="py-4 px-5 sm:px-6 text-neutral-950 dark:text-white font-medium leading-relaxed">
                  <span className="inline-flex items-start gap-2">
                    <Check
                      size={14}
                      className="text-[#C81E1E] dark:text-[#FF6B5E] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{row.pro}</span>
                  </span>
                </td>
                <td className="py-4 px-5 sm:px-6 text-neutral-700 dark:text-neutral-200 leading-relaxed">
                  {row.studio}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
