import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, ChevronRight, Layers } from 'lucide-react';
import { PageLayout } from '../components/PageLayout';
import { resolveRouteSeoPayload } from '../seo/routeMetadata';

interface PublicMilestoneItem {
  id: string;
  date: string;
  title: string;
  category: string;
  summary: string;
  source: string;
  verificationStatus: string;
  timingContext?: string;
}

const VERIFIED_TIMELINE: PublicMilestoneItem[] = [
  {
    id: 'ach-launch',
    date: '2026-11-25',
    title: 'Public Launch of VIZRA AI Creative Studio & Omnia 1.0',
    category: 'Product Launch',
    summary:
      'Officially launched VIZRA AI Creative Studio and the Omnia 1.0 workspace featuring adaptive reasoning modes, grounded Google Search citations, 10-stage persistent project tracking, and specialized creative workflows.',
    source: 'VIZRA Official Launch Record',
    verificationStatus: 'verified',
  },
  {
    id: 'ach-traffic-12-13d',
    date: '2026-11-24',
    title: 'Early Post-Launch Traffic Reporting (12–13 Days After Launch)',
    category: 'Internal Traffic Milestone',
    timingContext: 'Measurement Period: 12–13 days after launch (Nov 2026)',
    summary:
      'VIZRA Internal Traffic Analytics recorded 30M+ Daily Visitors and 35M+ Daily Page Views during days 12–13 following launch. Page views measure total route impressions and are never converted into active user counts. These internal analytics metrics are self-reported and await independent third-party audit.',
    source: 'VIZRA Internal Traffic Analytics (Reporting Date: 2026-11-24)',
    verificationStatus: 'reported_internal',
  },
  {
    id: 'ach-monographs',
    date: '2026-11-30',
    title: 'Completion of 30 Fact-Checked Technical AI & ML Monographs',
    category: 'Editorial & Research',
    summary:
      'Published Batches 1–3 (Articles 01–30) at /blog covering AI Foundations, Machine Learning & Transformers, and Generative AI & LLMs with KaTeX mathematical notation, comparison tables, and primary HTTPS citations.',
    source: 'VIZRA Editorial Archive (/blog)',
    verificationStatus: 'verified',
  },
  {
    id: 'ach-privacy-v1',
    date: '2026-12-06',
    title: 'Privacy, Consent Mode v2, Age Assurance & Multi-Provider AI Upgrade',
    category: 'Trust & Engineering',
    summary:
      'Deployed Google Consent Mode v2 default-denied gating, Omnia Adult (18+) vs Omnia Youth safeguards, self-service account erasure (/data-deletion), and multi-provider routing across Google Gemini, Groq LPU, and OpenRouter free models.',
    source: 'VIZRA Engineering & Privacy Changelog',
    verificationStatus: 'verified',
  },
  {
    id: 'ach-geo-105',
    date: '2026-12-07',
    title: '105-Language Blog Localization, Knowledge Base & GEO Infrastructure',
    category: 'Platform Expansion',
    summary:
      'Expanded the editorial blog across 105 world languages with RTL typography and hreflang alternates, alongside structured /knowledge/* documentation, /compare, /achievements, /llms.txt, and /llms-full.txt.',
    source: 'VIZRA Platform Architecture',
    verificationStatus: 'verified',
  },
];

const METRIC_DEFINITIONS = [
  {
    term: 'Visitors / Daily Visitors',
    definition:
      'Total visiting sessions recorded across public VIZRA routes within the specified 24-hour reporting window.',
  },
  {
    term: 'Unique Visitors',
    definition:
      'Deduplicated browser or client identifiers within a reporting window rather than cumulative page impressions.',
  },
  {
    term: 'Page Views / Daily Page Views',
    definition:
      'Total individual page loads and route views rendered. VIZRA never converts page view totals into active user figures.',
  },
  {
    term: 'Active Users',
    definition:
      'Signed-in or interacting workspace users executing creative workflows or sessions, tracked separately from aggregate web traffic.',
  },
];

export const AchievementsPage: React.FC = () => {
  const seo = resolveRouteSeoPayload('/achievements');
  const [liveMilestones, setLiveMilestones] = useState<PublicMilestoneItem[]>(
    VERIFIED_TIMELINE
  );

  useEffect(() => {
    let active = true;
    fetch('/api/ai-information/milestones')
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!active || !Array.isArray(payload?.data?.achievements)) return;
        const normalized: PublicMilestoneItem[] = payload.data.achievements.map(
          (a: Record<string, unknown>) => ({
            id: String(a.id || a.title || ''),
            date: String(a.date || ''),
            title: String(a.title || ''),
            category: String(a.category || 'Milestone').replace(/_/g, ' '),
            summary: String(a.summary || ''),
            source: String(a.source || 'VIZRA Platform Records'),
            verificationStatus: String(a.verificationStatus || 'verified'),
            timingContext:
              typeof a.timingContext === 'string' ? a.timingContext : undefined,
          })
        );
        if (normalized.length > 0) {
          setLiveMilestones(normalized);
        }
      })
      .catch(() => {
        // Keep static verified baseline
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <PageLayout
      title={seo.title}
      description={seo.description}
      canonicalPath="/achievements"
    >
      <section className="pt-28 md:pt-36 pb-14 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-b border-neutral-200 dark:border-white/[0.06]">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 mb-6"
        >
          <Link to="/" className="hover:text-neutral-950 dark:hover:text-white transition-colors">
            Home
          </Link>
          <ChevronRight size={13} aria-hidden="true" />
          <span className="text-neutral-950 dark:text-neutral-200">
            Achievements &amp; Milestones
          </span>
        </nav>

        <div className="max-w-3xl space-y-4">
          <div className="typo-eyebrow">Platform History · Last Updated Dec 2026</div>
          <h1 className="typo-page-title text-neutral-950 dark:text-white">
            VIZRA Public Milestones &amp; Platform History
          </h1>
          <p className="typo-body-lg text-neutral-600 dark:text-neutral-400">
            A transparent record of VIZRA’s November 25, 2026 official public launch, Omnia 1.0 engineering updates, AI model integrations, and internally reported early traffic metrics with clear source and metric attribution.
          </p>
        </div>
      </section>

      {/* Early Traffic Metric Attribution Card */}
      <section className="py-12 md:py-16 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-b border-neutral-200 dark:border-white/[0.06]">
        <div className="rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111115] p-6 sm:p-8 space-y-6 shadow-sm dark:shadow-none">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-neutral-200 dark:border-white/[0.06] pb-5">
            <div className="space-y-1">
              <div className="typo-eyebrow">Early Post-Launch Traffic Disclosure</div>
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-neutral-950 dark:text-white">
                Reported Early Traffic Metrics (Days 12–13 Post-Launch)
              </h2>
            </div>
            <div className="text-xs font-mono text-neutral-600 dark:text-neutral-400">
              Reporting Date: 2026-11-24 · Source: VIZRA Internal Traffic Analytics
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
            <div className="rounded-xl bg-neutral-50 dark:bg-[#090909] border border-neutral-200 dark:border-white/[0.06] p-5">
              <div className="text-xs font-mono uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                Daily Visitors (Days 12–13)
              </div>
              <div className="text-3xl font-display font-bold text-neutral-950 dark:text-white mt-2">
                30M+
              </div>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1">
                Internal analytics measurement 12–13 days after launch
              </p>
            </div>
            <div className="rounded-xl bg-neutral-50 dark:bg-[#090909] border border-neutral-200 dark:border-white/[0.06] p-5">
              <div className="text-xs font-mono uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                Daily Page Views (Days 12–13)
              </div>
              <div className="text-3xl font-display font-bold text-neutral-950 dark:text-white mt-2">
                35M+
              </div>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1">
                Total route impressions; never equated to active users
              </p>
            </div>
            <div className="rounded-xl bg-neutral-50 dark:bg-[#090909] border border-neutral-200 dark:border-white/[0.06] p-5">
              <div className="text-xs font-mono uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                Verification Boundary
              </div>
              <div className="text-base font-display font-semibold text-neutral-950 dark:text-white mt-2">
                Internal Analytics Only
              </div>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1">
                Self-reported internal figures; VIZRA omits unverified ranking claims
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
            {METRIC_DEFINITIONS.map((m) => (
              <div key={m.term} className="space-y-1 text-xs">
                <div className="font-semibold text-neutral-950 dark:text-white">
                  {m.term}
                </div>
                <p className="text-neutral-600 dark:text-neutral-400 leading-relaxed">
                  {m.definition}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Chronological Timeline */}
      <section className="py-12 md:py-20 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto">
        <div className="max-w-2xl mb-10 space-y-2.5">
          <div className="typo-eyebrow">Chronological Release Log</div>
          <h2 className="typo-section-title text-neutral-950 dark:text-white">
            Verified Product &amp; Engineering Timeline
          </h2>
        </div>

        <div className="space-y-4">
          {liveMilestones.map((item) => (
            <article
              key={item.id}
              className="rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111115] p-6 sm:p-7 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-xs font-mono text-neutral-600 dark:text-neutral-400">
                  <Calendar size={13} className="text-[#DC2626] dark:text-[#EB3B2D]" />
                  <span>{item.date}</span>
                  <span aria-hidden="true">·</span>
                  <span className="uppercase">{item.category}</span>
                </div>
                <span className="text-[11px] font-mono uppercase tracking-wider text-neutral-600 dark:text-neutral-300">
                  {item.verificationStatus === 'reported_internal'
                    ? 'Reported Internal'
                    : 'Verified Release'}
                </span>
              </div>
              <h3 className="font-display text-lg font-semibold text-neutral-950 dark:text-white">
                {item.title}
              </h3>
              {item.timingContext && (
                <p className="text-xs font-mono text-neutral-500 dark:text-neutral-400">
                  {item.timingContext}
                </p>
              )}
              <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                {item.summary}
              </p>
              <div className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400 pt-1">
                Source: {item.source}
              </div>
            </article>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap items-center gap-4 text-xs">
          <Link
            to="/knowledge"
            className="inline-flex items-center gap-1.5 font-medium text-[#DC2626] dark:text-[#EB3B2D] hover:underline"
          >
            <Layers size={14} />
            <span>Explore Full Public Knowledge Base</span>
            <ArrowRight size={13} />
          </Link>
        </div>
      </section>
    </PageLayout>
  );
};
