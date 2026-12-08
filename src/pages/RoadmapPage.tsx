import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  FlaskConical,
  Eye,
  Clock,
  ArrowUpRight,
  Layers,
  ShieldCheck,
} from 'lucide-react';
import { PageLayout } from '../components/PageLayout';
import { VizraComingSoon } from '../components/VizraComingSoon';

type CapabilityStage = 'Live' | 'Beta' | 'Preview' | 'Planned';

interface CapabilityStatusRow {
  capability: string;
  stage: CapabilityStage;
  route?: string;
  summary: string;
}

const CAPABILITY_STATUS_MATRIX: CapabilityStatusRow[] = [
  {
    capability: 'Omnia 1.0 Multi-Provider Conversational AI',
    stage: 'Live',
    route: '/ai',
    summary:
      'Production workspace routing across Google Gemini, Groq LPU, and OpenRouter free models with adaptive Quick, Think, Deep Think, Research, Writing, Design, and Code modes.',
  },
  {
    capability: 'Grounded Web Research & Citation Verification',
    stage: 'Live',
    route: '/ai',
    summary:
      'Live Google Search grounding with HTTPS citation verification and server-side SSRF protections. Citations are shown only when retrieved.',
  },
  {
    capability: '10-Stage Creative Project Memory & File Analysis',
    stage: 'Live',
    route: '/workspace',
    summary:
      'Persistent project stages, local multimodal uploads (PDF, CSV, code, images up to 10 MB), and browser-local RAG indexing.',
  },
  {
    capability: 'Creative Studio Interactive Modules & Free Prompt Optimizer',
    stage: 'Live',
    route: '/studio',
    summary:
      'Four interactive visual studio modules (motion, art direction, procedural shaders, kinetic typography) plus the standalone Prompt Optimizer utility.',
  },
  {
    capability: 'Editorial Blog & 105-Language Technical Library',
    stage: 'Live',
    route: '/blog',
    summary:
      'Human-reviewed AI & creative engineering monographs with transparent author attribution, source citations, and editorial governance.',
  },
  {
    capability: 'Lyria 3 Instrumental Audio Studio & Science Explorer',
    stage: 'Beta',
    route: '/ai',
    summary:
      'Server-proxied instrumental audio generation and public scientific reference lookups (EMBL-EBI AlphaFold DB, NCBI PubChem & PubMed) in active public beta.',
  },
  {
    capability: 'Omnia Pro & VIZRA Studio Team Plans (Waitlist)',
    stage: 'Preview',
    route: '/pricing',
    summary:
      'Early-access tier preview via waitlist inquiries. No live recurring billing or credit card checkout is currently active; Creator Free ($0) is live today.',
  },
  {
    capability: 'Omnia Youth (Ages 13–17) Verifiable Parental Consent Portal',
    stage: 'Preview',
    route: '/parental-consent',
    summary:
      'Fail-closed safety architecture and guardian portal built into server routes; activation remains locked until an accredited external VPC vendor is configured.',
  },
  {
    capability: 'Temporal Video Direction, Spatial Director & Stem Decomposer',
    stage: 'Planned',
    summary:
      'Conceptual R&D initiatives documented below. Not available in production today and subject to architectural change.',
  },
  {
    capability: 'External Cloud OAuth Connectors (Drive, Figma, GitHub, Notion)',
    stage: 'Planned',
    summary:
      'Planned third-party workspace integrations currently displayed as unavailable in staging pending OAuth verification.',
  },
];

const STAGE_STYLES: Record<
  CapabilityStage,
  { badge: string; icon: React.ComponentType<{ size?: number; className?: string }> }
> = {
  Live: {
    badge:
      'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30',
    icon: CheckCircle2,
  },
  Beta: {
    badge: 'bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/30',
    icon: FlaskConical,
  },
  Preview: {
    badge: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30',
    icon: Eye,
  },
  Planned: {
    badge: 'bg-red-500/10 text-[#C81E1E] dark:text-red-400 border-red-500/30',
    icon: Clock,
  },
};

export const RoadmapPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <PageLayout
      title="Product Roadmap & Feature Status — VIZRA AI Creative Studio"
      description="Transparent breakdown of Live, Beta, Preview, and Planned capabilities across VIZRA AI Creative Studio and Omnia 1.0."
      canonicalPath="/roadmap"
      noindex={true}
    >
      {/* Header */}
      <section className="pt-28 md:pt-36 pb-14 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-b border-neutral-200 dark:border-white/[0.06]">
        <div className="max-w-3xl space-y-5">
          <div className="typo-eyebrow">Product Roadmap · Architectural Transparency</div>
          <h1 className="typo-page-title text-neutral-950 dark:text-white">
            Live capabilities, active previews, and planned R&amp;D concepts.
          </h1>
          <p className="typo-body-lg text-neutral-600 dark:text-neutral-400">
            VIZRA separates production capabilities from upcoming experimental research so creators and reviewers always know what works today versus what remains in planning.
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/studio')}
              className="px-6 py-3 rounded-xl bg-neutral-950 dark:bg-white text-white dark:text-black font-display font-semibold text-sm hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors inline-flex items-center gap-2 cursor-pointer"
            >
              <Layers size={15} className="text-[#EB3B2D] dark:text-[#DC2626]" />
              <span>Explore Live Creative Studio</span>
              <ArrowUpRight size={15} />
            </button>
            <Link
              to="/tools"
              className="px-5 py-3 rounded-xl bg-white dark:bg-[#111115] border border-neutral-300 dark:border-white/[0.1] hover:border-neutral-400 dark:hover:border-white/[0.2] text-sm font-medium text-neutral-800 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white transition-colors"
            >
              View Live AI Tools
            </Link>
          </div>
        </div>
      </section>

      {/* Live / Beta / Preview / Planned Status Matrix */}
      <section className="py-16 md:py-20 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div className="space-y-2 max-w-2xl">
            <div className="typo-eyebrow">Capability Status Matrix</div>
            <h2 className="typo-section-title text-neutral-950 dark:text-white">
              Live vs. Beta vs. Preview vs. Planned
            </h2>
          </div>
          <div className="inline-flex items-center gap-2 text-xs font-mono text-neutral-600 dark:text-neutral-400">
            <ShieldCheck size={14} className="text-[#DC2626] dark:text-[#EB3B2D]" />
            <span>Ad-free transparency page · No fabricated metrics</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {CAPABILITY_STATUS_MATRIX.map((row) => {
            const style = STAGE_STYLES[row.stage];
            const Icon = style.icon;
            return (
              <div
                key={row.capability}
                className="p-5 rounded-2xl bg-white dark:bg-[#111111] border border-neutral-200 dark:border-white/[0.08] flex flex-col justify-between gap-3 shadow-sm dark:shadow-none"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-sm sm:text-base font-semibold text-neutral-950 dark:text-white leading-snug">
                      {row.capability}
                    </h3>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md border text-[11px] font-mono font-semibold shrink-0 ${style.badge}`}
                    >
                      <Icon size={12} />
                      <span>{row.stage}</span>
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    {row.summary}
                  </p>
                </div>

                {row.route && (
                  <div className="pt-2 border-t border-neutral-100 dark:border-white/[0.06]">
                    <Link
                      to={row.route}
                      className="text-xs font-medium text-[#DC2626] dark:text-[#EB3B2D] hover:underline inline-flex items-center gap-1"
                    >
                      <span>Open {row.route}</span>
                      <ArrowUpRight size={12} />
                    </Link>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Conceptual Future R&D Prototypes */}
      <VizraComingSoon />
    </PageLayout>
  );
};

export default RoadmapPage;
