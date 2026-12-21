import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import motionDesignImg from '../assets/images/studio_motion_design_1797337362602.jpg';
import generativeVisualsImg from '../assets/images/studio_generative_visuals_1797337361900.jpg';
import workflowAutomationImg from '../assets/images/studio_workflow_automation_1797337360405.jpg';
import { markFirstTaskStarted, trackConversionEvent } from '../services/conversionTracking';

interface StudioFeatureSpec {
  id: 'motion' | 'visuals' | 'automation';
  index: string;
  discipline: string;
  metric: string;
  title: string;
  summary: string;
  highlights: string[];
  image: string;
  imageAlt: string;
  caption: string;
  ctaLabel: string;
  secondaryLabel: string;
  secondaryTo: string;
  starterPrompt: string;
}

const STUDIO_FEATURES: StudioFeatureSpec[] = [
  {
    id: 'motion',
    index: '01',
    discipline: 'Motion Systems',
    metric: '60 fps timing',
    title: 'Real-time Motion Design',
    summary:
      'Direct camera trajectories, spring choreography, and kinetic typography in plain language. Omnia generates frame-accurate timing curves, reusable easing presets, and production motion code directly inside your workspace.',
    highlights: [
      'Procedural spline trajectories and spring-damped choreography',
      'Clean CSS, Motion, and WebGL animation code ready for production',
      'Interactive timing controls tuned for smooth 60 fps playback',
    ],
    image: motionDesignImg,
    imageAlt:
      'Minimalist dark studio composition of sculpted obsidian kinetic ribbons intersected by a single thin crimson light trajectory line',
    caption: 'Trajectory & Easing Synthesis · 60 fps',
    ctaLabel: 'Launch Motion Brief',
    secondaryLabel: 'Studio Modules',
    secondaryTo: '/studio',
    starterPrompt:
      'Design a 60fps real-time motion choreography brief and reusable easing specification for a dark editorial product launch hero.',
  },
  {
    id: 'visuals',
    index: '02',
    discipline: 'Art Direction & Shaders',
    metric: 'GLSL & Stills',
    title: 'Generative Visuals',
    summary:
      'Compose lighting mood, lens optics, surface materials, and custom GLSL fragment shaders through structured visual direction briefs that maintain stylistic continuity across every frame.',
    highlights: [
      'Structured lighting, lens, and palette direction briefs',
      'Custom WebGL2 and GLSL shader studies with instant code export',
      'Repeatable prompt architecture for cohesive visual series',
    ],
    image: generativeVisualsImg,
    imageAlt:
      'Dark studio photograph of a smoked obsidian glass prism refracting a single crisp crimson light beam across honed basalt stone',
    caption: 'Optical Refraction & Shader Studies',
    ctaLabel: 'Draft Visual Concept',
    secondaryLabel: 'Explore AI Tools',
    secondaryTo: '/tools',
    starterPrompt:
      'Create a structured visual art direction brief and custom GLSL fragment shader concept with obsidian surfaces and a single crimson optical highlight.',
  },
  {
    id: 'automation',
    index: '03',
    discipline: 'Orchestrated Pipelines',
    metric: '10-stage continuity',
    title: 'AI Workflow Automation',
    summary:
      'Connect grounded research, uploaded reference documents, creative drafts, and review checkpoints into repeatable multi-stage workflows so every decision carries forward automatically.',
    highlights: [
      'Ten structured project stages from brief intake to final export',
      'Persistent context memory across threads, PDFs, and code files',
      'Automated research synthesis backed by verifiable HTTPS sources',
    ],
    image: workflowAutomationImg,
    imageAlt:
      'Architectural studio still life of matte black modular graphite blocks arranged in sequence and linked by a fine crimson illuminated channel',
    caption: 'Multi-Stage Studio Orchestration',
    ctaLabel: 'Build Automated Flow',
    secondaryLabel: 'Workspace Console',
    secondaryTo: '/workspace',
    starterPrompt:
      'Build a repeatable multi-stage creative production workflow in Omnia that links research, visual direction, copy drafting, and export review.',
  },
];

const EditorialFallbackGraphic: React.FC<{ featureId: StudioFeatureSpec['id'] }> = ({
  featureId,
}) => (
  <div className="w-full h-full bg-gradient-to-br from-[#121217] via-[#0B0B0F] to-[#070709] flex items-center justify-center p-8">
    <svg
      viewBox="0 0 320 180"
      className="w-full max-w-[260px] h-auto opacity-85"
      aria-hidden="true"
    >
      {featureId === 'motion' && (
        <>
          <path
            d="M 16 126 C 82 32, 168 152, 304 52"
            fill="none"
            stroke="rgba(255,255,255,0.18)"
            strokeWidth="1.5"
          />
          <path
            d="M 16 138 C 96 58, 184 134, 304 68"
            fill="none"
            stroke="#EB3B2D"
            strokeWidth="1.5"
          />
          <circle cx="158" cy="96" r="3.5" fill="#EB3B2D" />
        </>
      )}
      {featureId === 'visuals' && (
        <>
          <polygon
            points="160,26 226,144 94,144"
            fill="none"
            stroke="rgba(255,255,255,0.2)"
            strokeWidth="1.25"
          />
          <line x1="28" y1="104" x2="160" y2="88" stroke="#EB3B2D" strokeWidth="1.5" />
          <line x1="160" y1="88" x2="292" y2="62" stroke="rgba(235,59,45,0.55)" strokeWidth="1.25" />
        </>
      )}
      {featureId === 'automation' && (
        <>
          <rect
            x="38"
            y="64"
            width="58"
            height="52"
            rx="4"
            fill="none"
            stroke="rgba(255,255,255,0.18)"
            strokeWidth="1.25"
          />
          <rect
            x="131"
            y="64"
            width="58"
            height="52"
            rx="4"
            fill="none"
            stroke="rgba(255,255,255,0.28)"
            strokeWidth="1.25"
          />
          <rect
            x="224"
            y="64"
            width="58"
            height="52"
            rx="4"
            fill="none"
            stroke="rgba(255,255,255,0.18)"
            strokeWidth="1.25"
          />
          <line x1="96" y1="90" x2="131" y2="90" stroke="#EB3B2D" strokeWidth="1.5" />
          <line x1="189" y1="90" x2="224" y2="90" stroke="#EB3B2D" strokeWidth="1.5" />
        </>
      )}
    </svg>
  </div>
);

const EditorialVisualFrame: React.FC<{
  feature: StudioFeatureSpec;
  className?: string;
}> = ({ feature, className = '' }) => {
  const [hasError, setHasError] = useState(false);

  return (
    <div
      className={`relative overflow-hidden bg-[#09090C] ${className}`}
    >
      {hasError ? (
        <EditorialFallbackGraphic featureId={feature.id} />
      ) : (
        <img
          src={feature.image}
          alt={feature.imageAlt}
          width={1200}
          height={675}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setHasError(true)}
          className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03] motion-reduce:group-hover:scale-100"
        />
      )}

      {/* Measured contrast scrim so bottom editorial caption remains legible on all luminance frames */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#0D0D11]/90 via-[#0D0D11]/20 to-transparent pointer-events-none"
      />

      <div className="absolute bottom-4 left-5 right-5 flex items-center justify-between gap-3 pointer-events-none">
        <span className="text-[11px] font-mono tracking-wide text-neutral-300 truncate">
          {feature.caption}
        </span>
        <span
          aria-hidden="true"
          className="h-px w-6 bg-[#EB3B2D] shrink-0 opacity-85"
        />
      </div>
    </div>
  );
};

export const StudioFeatures: React.FC = () => {
  const navigate = useNavigate();

  const handleLaunchFeature = (feature: StudioFeatureSpec) => {
    trackConversionEvent('capability_discovered', {
      source: 'studio_features_section',
      capabilityId: feature.id,
      target: '/ai',
    });

    try {
      sessionStorage.setItem('vizra_initial_prompt', feature.starterPrompt);
    } catch {
      // Ignore storage restrictions
    }

    markFirstTaskStarted('studio_features_section', feature.id);
    navigate('/ai?mode=create');
  };

  const [leadFeature, ...secondaryFeatures] = STUDIO_FEATURES;

  return (
    <section
      id="studio-features"
      aria-labelledby="studio-features-heading"
      data-keep-dark="true"
      className="cv-auto bg-[#070709] text-white border-b border-white/[0.08] py-20 md:py-28 px-6 sm:px-10 lg:px-16 selection:bg-[#EB3B2D] selection:text-white"
    >
      <div className="max-w-7xl mx-auto">
        {/* Editorial Section Masthead */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:items-end mb-12 md:mb-16">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center gap-3 text-xs font-mono uppercase tracking-[0.16em] text-[#FF6B5E]">
              <span aria-hidden="true" className="h-px w-5 bg-[#EB3B2D]" />
              <span>Studio Features</span>
            </div>

            <h2
              id="studio-features-heading"
              className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-semibold leading-[1.12] tracking-[-0.025em] text-white [text-wrap:balance]"
            >
              Core capabilities built inside Omnia for{' '}
              <span className="font-instrument-serif italic font-normal text-neutral-300 tracking-normal">
                motion, visuals, and flow.
              </span>
            </h2>
          </div>

          <div className="lg:col-span-5 lg:pl-8 space-y-4">
            <p className="text-sm sm:text-[15px] leading-relaxed text-neutral-400">
              Three foundational disciplines united on one dark studio canvas—giving creators and technical teams precision control from first frame to automated delivery.
            </p>
            <div className="flex items-center gap-4 text-xs text-neutral-400">
              <span>Omnia 1.0 Architecture</span>
              <span aria-hidden="true">·</span>
              <Link
                to="/studio"
                className="inline-flex items-center gap-1.5 font-display font-medium text-white hover:text-[#FF6B5E] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] rounded-sm whitespace-nowrap shrink-0"
              >
                <span>Explore Studio Modules</span>
                <ArrowUpRight size={13} className="text-[#EB3B2D]" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        {/* Multi-Column Architectural Editorial Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
          {/* 01. Marquee Feature Plate: Real-time Motion Design (Full-Width 2-Column Split) */}
          <article className="group relative z-0 hover:z-10 lg:col-span-12 rounded-2xl overflow-hidden bg-[#0D0D11] hover:bg-[#101015] border border-white/[0.08] hover:border-[#EB3B2D]/60 shadow-[0_0_0_1px_rgba(235,59,45,0)] hover:shadow-[0_0_0_1px_rgba(235,59,45,0.3),0_16px_40px_-14px_rgba(235,59,45,0.28)] transition-[transform,border-color,box-shadow,background-color] duration-300 ease-out hover:scale-[1.01] motion-reduce:hover:scale-100 grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-5 p-7 sm:p-9 lg:p-10 flex flex-col justify-between gap-8">
              <div className="space-y-5">
                <div className="flex items-center gap-2.5 text-xs font-mono text-neutral-400">
                  <span className="text-[#EB3B2D] font-semibold tabular-nums">
                    {leadFeature.index}.
                  </span>
                  <span>{leadFeature.discipline}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums text-neutral-300">{leadFeature.metric}</span>
                </div>

                <h3 className="font-display text-2xl sm:text-[1.75rem] font-semibold tracking-tight text-white leading-tight [text-wrap:balance]">
                  {leadFeature.title}
                </h3>

                <p className="text-sm sm:text-[15px] leading-relaxed text-neutral-300">
                  {leadFeature.summary}
                </p>

                <ul className="space-y-2.5 pt-2">
                  {leadFeature.highlights.map((point) => (
                    <li
                      key={point}
                      className="flex items-start gap-3 text-xs sm:text-sm text-neutral-400 leading-snug"
                    >
                      <span
                        aria-hidden="true"
                        className="mt-2 h-px w-3 bg-[#EB3B2D] shrink-0"
                      />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-6 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => handleLaunchFeature(leadFeature)}
                  className="px-4 py-2.5 rounded-lg bg-white text-[#09090B] hover:bg-neutral-200 font-display text-xs font-semibold inline-flex items-center gap-2 transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D]"
                >
                  <span>{leadFeature.ctaLabel}</span>
                  <ArrowUpRight size={13} className="text-[#DC2626]" aria-hidden="true" />
                </button>

                <Link
                  to={leadFeature.secondaryTo}
                  className="text-xs font-medium text-neutral-400 hover:text-white inline-flex items-center gap-1.5 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] rounded-sm"
                >
                  <span>{leadFeature.secondaryLabel}</span>
                  <ArrowRight size={12} className="text-[#EB3B2D]" aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7 border-t lg:border-t-0 lg:border-l border-white/[0.08]">
              <EditorialVisualFrame
                feature={leadFeature}
                className="aspect-[16/10] lg:aspect-auto lg:h-full min-h-[260px]"
              />
            </div>
          </article>

          {/* 02 & 03. Paired Editorial Columns: Generative Visuals & AI Workflow Automation */}
          {secondaryFeatures.map((feature) => (
            <article
              key={feature.id}
              className="group relative z-0 hover:z-10 lg:col-span-6 rounded-2xl overflow-hidden bg-[#0D0D11] hover:bg-[#101015] border border-white/[0.08] hover:border-[#EB3B2D]/60 shadow-[0_0_0_1px_rgba(235,59,45,0)] hover:shadow-[0_0_0_1px_rgba(235,59,45,0.3),0_16px_40px_-14px_rgba(235,59,45,0.28)] transition-[transform,border-color,box-shadow,background-color] duration-300 ease-out hover:scale-[1.012] motion-reduce:hover:scale-100 flex flex-col justify-between"
            >
              <div>
                <EditorialVisualFrame
                  feature={feature}
                  className="aspect-[16/10] border-b border-white/[0.07]"
                />

                <div className="p-7 sm:p-9 space-y-5">
                  <div className="flex items-center gap-2.5 text-xs font-mono text-neutral-400">
                    <span className="text-[#EB3B2D] font-semibold tabular-nums">
                      {feature.index}.
                    </span>
                    <span>{feature.discipline}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums text-neutral-300">{feature.metric}</span>
                  </div>

                  <h3 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-white leading-snug [text-wrap:balance]">
                    {feature.title}
                  </h3>

                  <p className="text-sm leading-relaxed text-neutral-300">
                    {feature.summary}
                  </p>

                  <ul className="space-y-2.5 pt-1">
                    {feature.highlights.map((point) => (
                      <li
                        key={point}
                        className="flex items-start gap-3 text-xs sm:text-sm text-neutral-400 leading-snug"
                      >
                        <span
                          aria-hidden="true"
                          className="mt-2 h-px w-3 bg-[#EB3B2D] shrink-0"
                        />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="px-7 sm:px-9 pb-7 sm:pb-9">
                <div className="pt-5 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => handleLaunchFeature(feature)}
                    className="px-4 py-2 rounded-lg bg-[#16161C] hover:bg-[#1E1E26] border border-white/[0.1] hover:border-[#EB3B2D]/45 text-white font-display text-xs font-semibold inline-flex items-center gap-2 transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D]"
                  >
                    <span>{feature.ctaLabel}</span>
                    <ArrowUpRight size={13} className="text-[#FF6B5E]" aria-hidden="true" />
                  </button>

                  <Link
                    to={feature.secondaryTo}
                    className="text-xs font-medium text-neutral-400 hover:text-white inline-flex items-center gap-1.5 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] rounded-sm"
                  >
                    <span>{feature.secondaryLabel}</span>
                    <ArrowRight size={12} className="text-[#EB3B2D]" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>

        {/* Quiet Editorial Index Bar */}
        <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-neutral-400">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono">
            <span className="text-neutral-200">Omnia Core Suite</span>
            <span aria-hidden="true">·</span>
            <span>Real-time Motion Design</span>
            <span aria-hidden="true">/</span>
            <span>Generative Visuals</span>
            <span aria-hidden="true">/</span>
            <span>AI Workflow Automation</span>
          </div>

          <button
            type="button"
            onClick={() => {
              markFirstTaskStarted('studio_features_footer_cta');
              navigate('/ai');
            }}
            className="inline-flex items-center gap-1.5 font-display font-medium text-white hover:text-[#FF6B5E] transition-colors duration-150 cursor-pointer self-start sm:self-auto whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] rounded-sm"
          >
            <span>Open Omnia Workspace</span>
            <ArrowRight size={13} className="text-[#EB3B2D]" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
};
