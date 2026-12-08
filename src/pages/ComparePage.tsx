import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronRight, Layers, Sparkles } from 'lucide-react';
import { PageLayout } from '../components/PageLayout';
import { PricingComparisonTable } from '../components/PricingComparisonTable';
import { GeoFaqSection } from '../components/GeoFaqSection';
import { resolveRouteSeoPayload } from '../seo/routeMetadata';

const COMPARE_SECTIONS = [
  {
    id: 'what-makes-vizra-different',
    num: '01',
    title: 'What makes VIZRA different?',
    body: 'Most AI tools operate as isolated single-turn chat boxes or separate single-purpose utilities. VIZRA unites conversational reasoning (Omnia 1.0), live web-grounded research, scriptwriting, design system generation, React and WebGL/GLSL code synthesis, browser-local RAG, and a 10-stage project manager inside one cohesive workspace so goals and assets persist across every phase of work.',
  },
  {
    id: 'unified-vs-fragmented',
    num: '02',
    title: 'Unified creative workspace vs fragmented AI tools',
    body: 'In a fragmented setup, users move prompts manually between research tabs, note apps, chat tools, code editors, and asset trackers. VIZRA keeps decisions, uploaded references, and 10-stage checkpoints together. At the same time, specialized standalone suites—such as Figma for real-time multiplayer vector layouts or Runway for production video rendering—remain stronger in those single dedicated niches.',
  },
  {
    id: 'ai-research-assistance',
    num: '03',
    title: 'AI research and conversational assistance',
    body: 'Omnia 1.0 adapts across Quick, Think, Deep Think, and Research modes. In Research mode, queries execute live Google Search grounding, inspect URLs through SSRF-safe validation, and present clickable HTTPS citations—or explicitly acknowledge gaps when authoritative sources are unavailable rather than inventing citations.',
  },
  {
    id: 'scriptwriting-content-creation',
    num: '04',
    title: 'Scriptwriting and content creation',
    body: 'Writers and editors can draft essays, structured video scripts, technical documentation, and presentation outlines in English, Hindi, or Hinglish while keeping consistent tone, research notes, and prompt revisions attached to their active project.',
  },
  {
    id: 'react-glsl-code-generation',
    num: '05',
    title: 'React and GLSL code generation',
    body: 'Creative developers use VIZRA to generate modular React, TypeScript, Tailwind CSS, and 60fps WebGL/GLSL fragment shader code alongside architectural explanations, while keeping all AI provider keys and verification logic strictly server-side.',
  },
  {
    id: 'motion-graphics-workflows',
    num: '06',
    title: 'Motion graphics and creative workflows',
    body: 'Inside /studio, creators can explore four interactive creative engines—Temporal Motion Synthesis, Omnia Neural Direction, Procedural Shader Synthesis, and Kinetic Spatial Typography—paired with the free Prompt Optimizer. Temporal Video & Scene Synthesis and experimental R&D labs (Aether, Harmonix, Chronos, Syndicate) are transparently labeled In Staging.',
  },
  {
    id: 'ai-model-flexibility',
    num: '07',
    title: 'AI model flexibility',
    body: 'Instead of relying on a single vendor endpoint, VIZRA routes server requests across primary Google Gemini models (Omnia 1.0 / gemini-4-hydrogen, gemini-3.1-flash-lite, gemini-4-live, Lyria preview) plus integrated Groq LPU chat models and curated OpenRouter free-tier failover routes.',
  },
];

const AUDIENCE_PROFILES = [
  {
    role: 'Creators & Creative Directors',
    fit: 'Ideal when uniting research, scripts, art direction, and prompt iteration inside one 10-stage workspace.',
  },
  {
    role: 'Frontend & Creative Developers',
    fit: 'Built for iterating on React components, TypeScript state logic, UI tokens, and GLSL fragment shaders with persistent context.',
  },
  {
    role: 'Students, Writers & Researchers',
    fit: 'Helpful for source-grounded web exploration, EMBL-EBI/PubChem/PubMed Science Explorer lookups, and 25 MB browser-local RAG.',
  },
  {
    role: 'Teams Needing Dedicated Video or Vector Canvas Today',
    fit: 'For live timeline video rendering or collaborative multiplayer vector layout today, pair VIZRA with Runway or Figma while VIZRA’s Temporal Video engine remains in staging.',
  },
];

export const ComparePage: React.FC = () => {
  const seo = resolveRouteSeoPayload('/compare');

  return (
    <PageLayout
      title={seo.title}
      description={seo.description}
      canonicalPath="/compare"
    >
      {/* Header */}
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
            VIZRA vs Traditional AI Tools
          </span>
        </nav>

        <div className="max-w-3xl space-y-4">
          <div className="typo-eyebrow">Factual Platform Comparison · Last Updated Dec 2026</div>
          <h1 className="typo-page-title text-neutral-950 dark:text-white">
            VIZRA vs Traditional AI Tools — Unified AI Creative Workspace
          </h1>
          <p className="typo-body-lg text-neutral-600 dark:text-neutral-400">
            A balanced comparison of how VIZRA and Omnia 1.0 differ from fragmented AI chatbots and single-purpose creative tools, including clear boundaries around live vs. staged features.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              to="/ai"
              className="px-5 py-2.5 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white font-display font-semibold text-xs inline-flex items-center gap-2 transition-colors"
            >
              <Sparkles size={14} />
              <span>Try Omnia 1.0 Free</span>
            </Link>
            <Link
              to="/knowledge/ai-models"
              className="px-5 py-2.5 rounded-xl bg-white dark:bg-[#111115] border border-neutral-200 dark:border-white/[0.1] hover:border-neutral-400 text-neutral-950 dark:text-white font-display font-medium text-xs inline-flex items-center gap-2 transition-colors"
            >
              <Layers size={14} className="text-[#DC2626] dark:text-[#EB3B2D]" />
              <span>Inspect Integrated Models</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Sections 1 - 7 */}
      <section className="py-14 md:py-20 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto space-y-10">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {COMPARE_SECTIONS.map((sec) => (
            <article
              key={sec.id}
              id={sec.id}
              className="rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111115] p-6 sm:p-7 space-y-3 shadow-sm dark:shadow-none"
            >
              <div className="font-mono text-xs text-[#DC2626] dark:text-[#EB3B2D] font-semibold">
                {sec.num}.
              </div>
              <h2 className="font-display text-lg sm:text-xl font-semibold text-neutral-950 dark:text-white">
                {sec.title}
              </h2>
              <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                {sec.body}
              </p>
            </article>
          ))}
        </div>

        {/* Summary Matrix */}
        <div className="rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111115] overflow-x-auto shadow-sm dark:shadow-none">
          <table className="w-full text-left border-collapse min-w-[640px]">
            <caption className="sr-only">
              Objective comparison between fragmented single-purpose AI tools and VIZRA Omnia 1.0 workspace.
            </caption>
            <thead>
              <tr className="border-b border-neutral-200 dark:border-white/[0.08] bg-neutral-50 dark:bg-[#090909] text-xs font-display uppercase tracking-wider text-neutral-600 dark:text-neutral-400">
                <th scope="col" className="py-4 px-6">Capability Area</th>
                <th scope="col" className="py-4 px-6">Traditional Single-Purpose Tools</th>
                <th scope="col" className="py-4 px-6 text-[#DC2626] dark:text-[#EB3B2D]">
                  VIZRA + Omnia 1.0
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-white/[0.06] text-xs sm:text-sm">
              {[
                [
                  'Project Continuity',
                  'Separate chat history, notes, and folders per tool',
                  'Unified 10-stage project workspace with persistent memory',
                ],
                [
                  'Search & Citations',
                  'Manual web browsing or unverified LLM recall',
                  'Grounded Google Search with HTTPS reachability & SSRF checks',
                ],
                [
                  'Writing, Design & Code',
                  'Separate apps for scripts, UI tokens, and React/GLSL code',
                  'Dedicated Writing, Design, and Code modes sharing one context',
                ],
                [
                  'Provider Routing',
                  'Locked to a single AI vendor interface',
                  'Multi-provider server routing (Google Gemini, Groq, OpenRouter)',
                ],
                [
                  'Video Rendering & Cloud Connectors',
                  'Production video editing (Runway) or OAuth drive sync',
                  'Transparently labeled In Staging / Unavailable pending rollout',
                ],
              ].map(([area, trad, vizra]) => (
                <tr key={area} className="align-top">
                  <th
                    scope="row"
                    className="py-4 px-6 font-semibold text-neutral-950 dark:text-white text-left"
                  >
                    {area}
                  </th>
                  <td className="py-4 px-6 text-neutral-600 dark:text-neutral-400">
                    {trad}
                  </td>
                  <td className="py-4 px-6 text-neutral-950 dark:text-white font-medium">
                    {vizra}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 08: Pricing Comparison */}
      <PricingComparisonTable
        headingId="compare-pricing-heading"
        eyebrow="08. Pricing Comparison"
        title="Plan Pricing, Billing & Usage Limits"
        showCtaLink
      />

      {/* Section 09: Who should use VIZRA? */}
      <section className="py-14 md:py-20 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-t border-neutral-200 dark:border-white/[0.06]">
        <div className="max-w-2xl mb-8 space-y-2.5">
          <div className="typo-eyebrow">09. Audience Fit</div>
          <h2 className="typo-section-title text-neutral-950 dark:text-white">
            Who should use VIZRA?
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {AUDIENCE_PROFILES.map((item) => (
            <div
              key={item.role}
              className="rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111115] p-6 space-y-2"
            >
              <h3 className="font-display text-base font-semibold text-neutral-950 dark:text-white">
                {item.role}
              </h3>
              <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                {item.fit}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap gap-3 text-xs">
          <Link
            to="/alternatives"
            className="inline-flex items-center gap-1.5 font-medium text-[#DC2626] dark:text-[#EB3B2D] hover:underline"
          >
            <span>Compare against Canva, Runway &amp; Krea AI</span>
            <ArrowRight size={13} />
          </Link>
        </div>
      </section>

      {/* Section 10: Frequently Asked Questions */}
      <GeoFaqSection
        headingId="compare-faq-heading"
        eyebrow="10. Frequently Asked Questions"
        title="Common Questions About VIZRA vs Alternatives"
        compact
      />
    </PageLayout>
  );
};
