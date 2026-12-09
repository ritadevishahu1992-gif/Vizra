import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ArrowRight } from 'lucide-react';
import { CORE_GEO_FAQS, type GeoFaqItem } from '../data/geoFaqs';

interface GeoFaqSectionProps {
  headingId?: string;
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  items?: GeoFaqItem[];
  compact?: boolean;
}

export const GeoFaqSection: React.FC<GeoFaqSectionProps> = ({
  headingId = 'geo-faq-heading',
  eyebrow = 'Frequently Asked Questions',
  title = 'VIZRA & Omnia 1.0 Key Questions',
  subtitle = 'Direct, verified answers covering VIZRA capabilities, integrated AI providers, pricing transparency, operational limits, and documentation.',
  items = CORE_GEO_FAQS,
  compact = false,
}) => {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <section
      aria-labelledby={headingId}
      className={
        compact
          ? 'py-12 md:py-16 px-6 sm:px-10 lg:px-16 max-w-5xl mx-auto border-t border-neutral-200 dark:border-white/[0.06]'
          : 'py-16 md:py-24 px-6 sm:px-10 lg:px-16 max-w-5xl mx-auto border-t border-neutral-200 dark:border-white/[0.06]'
      }
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 sm:mb-10">
        <div className="max-w-2xl space-y-2.5">
          <div className="typo-eyebrow">{eyebrow}</div>
          <h2
            id={headingId}
            className="typo-section-title text-neutral-950 dark:text-white"
          >
            {title}
          </h2>
          {subtitle && (
            <p className="typo-body text-neutral-600 dark:text-neutral-400">
              {subtitle}
            </p>
          )}
        </div>
        <Link
          to="/knowledge/faq"
          className="text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white inline-flex items-center gap-1.5 shrink-0"
        >
          <span>Full Knowledge FAQ</span>
          <ArrowRight size={13} className="text-[#C81E1E] dark:text-[#FF6B5E]" aria-hidden="true" />
        </Link>
      </div>

      <div className="space-y-3">
        {items.map((item, idx) => {
          const isOpen = openIndex === idx;
          return (
            <div
              key={item.id}
              className="rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111115] overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setOpenIndex(isOpen ? null : idx)}
                aria-expanded={isOpen}
                className="w-full px-6 py-4 sm:py-5 text-left flex items-center justify-between gap-4 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D]"
              >
                <span className="font-display text-sm sm:text-base font-semibold text-neutral-950 dark:text-white">
                  {item.q}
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
                    ? 'px-6 pb-5 pt-2.5 text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed border-t border-neutral-100 dark:border-white/[0.05] space-y-2.5'
                    : 'hidden'
                }
              >
                <p>{item.a}</p>
                {item.linkPath && item.linkLabel && (
                  <div>
                    <Link
                      to={item.linkPath}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#C81E1E] dark:text-[#FF6B5E] hover:underline"
                    >
                      <span>{item.linkLabel}</span>
                      <ArrowRight size={12} aria-hidden="true" />
                    </Link>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
