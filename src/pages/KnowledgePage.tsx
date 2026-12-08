import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, BookOpen, ChevronRight } from 'lucide-react';
import { PageLayout } from '../components/PageLayout';
import {
  KNOWLEDGE_LAST_UPDATED,
  KNOWLEDGE_PAGES,
  getKnowledgePageBySlug,
} from '../data/knowledgePagesData';
import { SITE_ORIGIN } from '../config/siteConfig';
import { NotFoundPage } from './NotFoundPage';

interface IntegratedModelRow {
  uid: string;
  providerId: string;
  providerName: string;
  exactModelId: string;
  vizraAliasId?: string;
  modelName: string;
  availabilityStatus: string;
  integrationStatus: string;
  capabilities: string[];
  contextWindow: number | null;
  pricingCategory: string;
  lastVerifiedAt: string;
  usageRestrictions: string;
}

const BASELINE_INTEGRATED_MODELS: IntegratedModelRow[] = [
  {
    uid: 'google_gemini:omnia-1.0',
    providerId: 'google_gemini',
    providerName: 'Google AI (Gemini)',
    exactModelId: 'gemini-4-hydrogen',
    vizraAliasId: 'omnia-1.0',
    modelName: 'Omnia 1.0 (Gemini 4 Hydrogen)',
    availabilityStatus: 'available',
    integrationStatus: 'integrated_live',
    capabilities: ['chat', 'reasoning', 'coding', 'vision', 'multimodal', 'web_search', 'streaming'],
    contextWindow: 1048576,
    pricingCategory: 'tiered_platform',
    lastVerifiedAt: KNOWLEDGE_LAST_UPDATED,
    usageRestrictions: 'Protected server proxy (/api/chat, /api/research)',
  },
  {
    uid: 'google_gemini:gemini-3.1-flash-lite',
    providerId: 'google_gemini',
    providerName: 'Google AI (Gemini)',
    exactModelId: 'gemini-3.1-flash-lite',
    vizraAliasId: 'omnia-fast',
    modelName: 'Gemini 3.1 Flash Lite',
    availabilityStatus: 'available',
    integrationStatus: 'integrated_live',
    capabilities: ['chat', 'reasoning', 'coding', 'multimodal', 'web_search', 'streaming'],
    contextWindow: 1048576,
    pricingCategory: 'usage_based',
    lastVerifiedAt: KNOWLEDGE_LAST_UPDATED,
    usageRestrictions: 'Protected server proxy & automatic failover chain',
  },
  {
    uid: 'google_gemini:gemini-4-live',
    providerId: 'google_gemini',
    providerName: 'Google AI (Gemini)',
    exactModelId: 'gemini-4-live',
    modelName: 'Gemini 4 Live Voice',
    availabilityStatus: 'available',
    integrationStatus: 'integrated_live',
    capabilities: ['audio', 'realtime_voice', 'streaming'],
    contextWindow: 131072,
    pricingCategory: 'tiered_platform',
    lastVerifiedAt: KNOWLEDGE_LAST_UPDATED,
    usageRestrictions: 'Authenticated Omnia Adult (18+) only via /live',
  },
  {
    uid: 'google_gemini:lyria-3-clip-preview',
    providerId: 'google_gemini',
    providerName: 'Google AI (Lyria)',
    exactModelId: 'lyria-3-clip-preview',
    modelName: 'Lyria 3 AI Music Studio Preview',
    availabilityStatus: 'available',
    integrationStatus: 'integrated_live',
    capabilities: ['audio', 'music_generation'],
    contextWindow: null,
    pricingCategory: 'tiered_platform',
    lastVerifiedAt: KNOWLEDGE_LAST_UPDATED,
    usageRestrictions: 'Authenticated Adult (18+) only; embeds EU AI Act provenance',
  },
  {
    uid: 'groq:llama-3.3-70b-versatile',
    providerId: 'groq',
    providerName: 'Groq LPU',
    exactModelId: 'llama-3.3-70b-versatile',
    modelName: 'Llama 3.3 70B Versatile',
    availabilityStatus: 'available',
    integrationStatus: 'integrated_live',
    capabilities: ['chat', 'reasoning', 'coding', 'streaming'],
    contextWindow: 131072,
    pricingCategory: 'free',
    lastVerifiedAt: KNOWLEDGE_LAST_UPDATED,
    usageRestrictions: 'Requires server GROQ_API_KEY configuration',
  },
  {
    uid: 'groq:llama-3.1-8b-instant',
    providerId: 'groq',
    providerName: 'Groq LPU',
    exactModelId: 'llama-3.1-8b-instant',
    modelName: 'Llama 3.1 8B Instant',
    availabilityStatus: 'available',
    integrationStatus: 'integrated_live',
    capabilities: ['chat', 'coding', 'streaming'],
    contextWindow: 131072,
    pricingCategory: 'free',
    lastVerifiedAt: KNOWLEDGE_LAST_UPDATED,
    usageRestrictions: 'Low-latency Groq fallback route',
  },
  {
    uid: 'groq:deepseek-r1-distill-llama-70b',
    providerId: 'groq',
    providerName: 'Groq LPU',
    exactModelId: 'deepseek-r1-distill-llama-70b',
    modelName: 'DeepSeek R1 Distill Llama 70B',
    availabilityStatus: 'available',
    integrationStatus: 'integrated_live',
    capabilities: ['chat', 'reasoning', 'coding', 'streaming'],
    contextWindow: 131072,
    pricingCategory: 'free',
    lastVerifiedAt: KNOWLEDGE_LAST_UPDATED,
    usageRestrictions: 'Server Groq inference route',
  },
  {
    uid: 'openrouter:openrouter/free',
    providerId: 'openrouter',
    providerName: 'OpenRouter',
    exactModelId: 'openrouter/free',
    modelName: 'OpenRouter Free Router',
    availabilityStatus: 'limited_rate',
    integrationStatus: 'integrated_live',
    capabilities: ['chat', 'reasoning', 'coding', 'streaming'],
    contextWindow: 128000,
    pricingCategory: 'free',
    lastVerifiedAt: KNOWLEDGE_LAST_UPDATED,
    usageRestrictions: 'Subject to upstream OpenRouter free-tier rate limits and changes',
  },
];

function formatPricingStatus(cat: string): string {
  if (cat === 'free') return 'Free (Upstream / Platform)';
  if (cat === 'tiered_platform') return 'Included in VIZRA Tiers';
  if (cat === 'usage_based') return 'Included in Creator Free & Tiers';
  return cat;
}

function formatStatusLabel(avail: string, integration: string): string {
  if (integration === 'integrated_pending_credentials') return 'Integrated (Awaiting Runtime Key)';
  if (avail === 'limited_rate') return 'Integrated · Rate-Limited';
  if (avail === 'unavailable') return 'Temporarily Unavailable';
  return 'Integrated · Available';
}

export const KnowledgePage: React.FC = () => {
  const { topic } = useParams<{ topic?: string }>();
  const [models, setModels] = useState<IntegratedModelRow[]>(BASELINE_INTEGRATED_MODELS);
  const [modelsLastSync, setModelsLastSync] = useState<string | null>(null);

  const activePage = useMemo(
    () => (topic ? getKnowledgePageBySlug(topic) : undefined),
    [topic]
  );

  useEffect(() => {
    if (topic && !activePage?.modelFilter) return;
    let active = true;
    fetch('/api/knowledge/models')
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!active || !Array.isArray(payload?.models) || payload.models.length === 0) {
          return;
        }
        setModels(payload.models);
        if (typeof payload.lastSyncAt === 'string') {
          setModelsLastSync(payload.lastSyncAt);
        }
      })
      .catch(() => {
        // Keep static verified baseline
      });
    return () => {
      active = false;
    };
  }, [topic, activePage?.modelFilter]);

  if (topic && !activePage) {
    return <NotFoundPage />;
  }

  // Hub Page (/knowledge)
  if (!activePage) {
    return (
      <PageLayout
        title="Public Knowledge Base — VIZRA AI Creative Studio"
        description="Structured public documentation and factual reference hub covering VIZRA, Omnia 1.0, integrated AI models, Groq, OpenRouter, pricing, technical limits, security, governance, and FAQs."
        canonicalPath="/knowledge"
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
              Public Knowledge Base
            </span>
          </nav>

          <div className="max-w-3xl space-y-4">
            <div className="typo-eyebrow">
              VIZRA Public Knowledge Base · Last Updated {KNOWLEDGE_LAST_UPDATED}
            </div>
            <h1 className="typo-page-title text-neutral-950 dark:text-white">
              VIZRA Public Knowledge Base
            </h1>
            <p className="typo-body-lg text-neutral-600 dark:text-neutral-400">
              Canonical, human-readable and AI-indexable guides explaining VIZRA, Omnia 1.0, integrated AI models, pricing, technical limits, security, editorial governance, and milestones.
            </p>
            <div className="text-xs font-mono text-neutral-500 dark:text-neutral-400 pt-1">
              Canonical URL: {SITE_ORIGIN}/knowledge · Machine Index:{' '}
              <a href="/llms.txt" className="text-[#DC2626] dark:text-[#EB3B2D] hover:underline">
                /llms.txt
              </a>{' '}
              &amp;{' '}
              <a href="/llms-full.txt" className="text-[#DC2626] dark:text-[#EB3B2D] hover:underline">
                /llms-full.txt
              </a>
            </div>
          </div>
        </section>

        <section className="py-14 md:py-20 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {KNOWLEDGE_PAGES.map((page) => (
              <Link
                key={page.slug}
                to={page.path}
                className="group rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111115] hover:border-[#DC2626]/60 p-6 flex flex-col justify-between gap-5 transition-colors shadow-sm dark:shadow-none"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-neutral-500 dark:text-neutral-400">
                    <span className="uppercase">{page.category}</span>
                    <span>{page.lastUpdated}</span>
                  </div>
                  <h2 className="font-display text-lg font-semibold text-neutral-950 dark:text-white group-hover:text-[#DC2626] dark:group-hover:text-[#EB3B2D] transition-colors">
                    {page.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    {page.description}
                  </p>
                </div>
                <div className="text-xs font-medium text-neutral-950 dark:text-white inline-flex items-center gap-1.5">
                  <BookOpen size={13} className="text-[#DC2626] dark:text-[#EB3B2D]" />
                  <span>Read Guide</span>
                  <ArrowRight size={13} />
                </div>
              </Link>
            ))}
          </div>
        </section>
      </PageLayout>
    );
  }

  const filteredModels = activePage.modelFilter
    ? models.filter((m) => {
        if (activePage.modelFilter === 'groq') return m.providerId === 'groq';
        if (activePage.modelFilter === 'openrouter') return m.providerId === 'openrouter';
        return true;
      })
    : [];

  return (
    <PageLayout
      title={activePage.metaTitle}
      description={activePage.description}
      canonicalPath={activePage.path}
    >
      <section className="pt-28 md:pt-36 pb-12 px-6 sm:px-10 lg:px-16 max-w-6xl mx-auto border-b border-neutral-200 dark:border-white/[0.06]">
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 mb-6"
        >
          <Link to="/" className="hover:text-neutral-950 dark:hover:text-white transition-colors">
            Home
          </Link>
          <ChevronRight size={13} aria-hidden="true" />
          <Link
            to="/knowledge"
            className="hover:text-neutral-950 dark:hover:text-white transition-colors"
          >
            Knowledge Base
          </Link>
          <ChevronRight size={13} aria-hidden="true" />
          <span className="text-neutral-950 dark:text-neutral-200">
            {activePage.navLabel}
          </span>
        </nav>

        <div className="max-w-3xl space-y-4">
          <div className="typo-eyebrow">
            {activePage.category} · Last Updated {activePage.lastUpdated}
          </div>
          <h1 className="typo-page-title text-neutral-950 dark:text-white">
            {activePage.title}
          </h1>
          <p className="typo-body-lg text-neutral-600 dark:text-neutral-400">
            {activePage.summary}
          </p>
          <div className="text-xs font-mono text-neutral-500 dark:text-neutral-400">
            Canonical URL: {SITE_ORIGIN}
            {activePage.path}
          </div>
        </div>
      </section>

      <section className="py-12 md:py-16 px-6 sm:px-10 lg:px-16 max-w-6xl mx-auto space-y-8">
        {activePage.sections.map((sec) => (
          <article
            key={sec.heading}
            className="rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111115] p-6 sm:p-8 space-y-4 shadow-sm dark:shadow-none"
          >
            <h2 className="font-display text-lg sm:text-xl font-semibold text-neutral-950 dark:text-white">
              {sec.heading}
            </h2>
            <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
              {sec.body}
            </p>
            {sec.bullets && sec.bullets.length > 0 && (
              <ul className="space-y-2 text-xs sm:text-sm text-neutral-700 dark:text-neutral-300 list-disc pl-5">
                {sec.bullets.map((b) => (
                  <li key={b} className="leading-relaxed">
                    {b}
                  </li>
                ))}
              </ul>
            )}
            {sec.table && (
              <div className="overflow-x-auto pt-2">
                <table className="w-full text-left border-collapse min-w-[600px] text-xs sm:text-sm tabular-nums">
                  {sec.table.caption && (
                    <caption className="sr-only">{sec.table.caption}</caption>
                  )}
                  <thead>
                    <tr className="border-b border-neutral-200 dark:border-white/[0.08] bg-neutral-50 dark:bg-[#090909] text-xs font-display uppercase tracking-wider text-neutral-600 dark:text-neutral-400">
                      {sec.table.headers.map((h) => (
                        <th key={h} scope="col" className="py-3 px-4">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200 dark:divide-white/[0.06]">
                    {sec.table.rows.map((row) => (
                      <tr key={row[0]} className="align-top">
                        {row.map((cell, idx) =>
                          idx === 0 ? (
                            <th
                              key={cell}
                              scope="row"
                              className="py-3.5 px-4 font-semibold text-neutral-950 dark:text-white text-left"
                            >
                              {cell}
                            </th>
                          ) : (
                            <td
                              key={`${row[0]}-${idx}`}
                              className="py-3.5 px-4 text-neutral-700 dark:text-neutral-300"
                            >
                              {cell}
                            </td>
                          )
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </article>
        ))}

        {/* Integrated-Only Model Directory Table */}
        {activePage.modelFilter && (
          <div className="rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111115] p-6 sm:p-8 space-y-4 shadow-sm dark:shadow-none">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="font-display text-lg sm:text-xl font-semibold text-neutral-950 dark:text-white">
                Verified Integrated Models ({filteredModels.length})
              </h2>
              <span className="text-xs font-mono text-neutral-500 dark:text-neutral-400">
                Last Sync: {modelsLastSync ? modelsLastSync.slice(0, 10) : activePage.lastUpdated}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400">
              Only AI models actively integrated and routable inside VIZRA are listed below. Unintegrated upstream catalog models are excluded.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[780px] text-xs tabular-nums">
                <caption className="sr-only">
                  Verified integrated AI models supported inside VIZRA with provider, exact model ID, availability, capabilities, context window, pricing status, and last verification date.
                </caption>
                <thead>
                  <tr className="border-b border-neutral-200 dark:border-white/[0.08] bg-neutral-50 dark:bg-[#090909] font-display uppercase tracking-wider text-neutral-600 dark:text-neutral-400">
                    <th scope="col" className="py-3 px-4">Provider</th>
                    <th scope="col" className="py-3 px-4">Exact Model ID</th>
                    <th scope="col" className="py-3 px-4">Availability Status</th>
                    <th scope="col" className="py-3 px-4">Capabilities</th>
                    <th scope="col" className="py-3 px-4">Context Window</th>
                    <th scope="col" className="py-3 px-4">Free / Paid Status</th>
                    <th scope="col" className="py-3 px-4">Last Verified</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-white/[0.06]">
                  {filteredModels.map((model) => (
                    <tr key={model.uid} className="align-top">
                      <th
                        scope="row"
                        className="py-3.5 px-4 font-semibold text-neutral-950 dark:text-white text-left"
                      >
                        {model.providerName}
                      </th>
                      <td className="py-3.5 px-4 font-mono text-neutral-900 dark:text-neutral-200">
                        <code>{model.exactModelId}</code>
                      </td>
                      <td className="py-3.5 px-4 text-neutral-700 dark:text-neutral-300">
                        {formatStatusLabel(model.availabilityStatus, model.integrationStatus)}
                      </td>
                      <td className="py-3.5 px-4 text-neutral-600 dark:text-neutral-400">
                        {model.capabilities.join(', ')}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-neutral-700 dark:text-neutral-300">
                        {model.contextWindow
                          ? `${model.contextWindow.toLocaleString()} tokens`
                          : 'Media / Fixed'}
                      </td>
                      <td className="py-3.5 px-4 text-neutral-700 dark:text-neutral-300">
                        {formatPricingStatus(model.pricingCategory)}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-neutral-600 dark:text-neutral-400">
                        {model.lastVerifiedAt.slice(0, 10)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Related Documentation & Back to Knowledge Base */}
        <div className="rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-neutral-50 dark:bg-[#090909] p-6 space-y-4">
          <div className="font-display text-sm font-semibold text-neutral-950 dark:text-white">
            Related Documentation
          </div>
          <div className="flex flex-wrap gap-3">
            {activePage.relatedLinks.map((lnk) => (
              <Link
                key={lnk.to}
                to={lnk.to}
                className="px-4 py-2 rounded-xl bg-white dark:bg-[#111115] border border-neutral-200 dark:border-white/[0.08] hover:border-[#DC2626]/60 text-xs font-medium text-neutral-800 dark:text-neutral-200 inline-flex items-center gap-1.5 transition-colors"
              >
                <span>{lnk.label}</span>
                <ArrowRight size={12} />
              </Link>
            ))}
            <Link
              to="/knowledge"
              className="px-4 py-2 rounded-xl bg-neutral-950 dark:bg-white text-white dark:text-black text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <span>All Knowledge Guides</span>
              <ArrowRight size={12} />
            </Link>
          </div>
        </div>
      </section>
    </PageLayout>
  );
};
