import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  Brain,
  Sparkles,
  Layers,
  Globe,
  Check,
  CheckCircle2,
  ArrowRight,
  ArrowUpRight,
  FolderGit2,
} from 'lucide-react';
import { PageLayout } from '../components/PageLayout';
import { WhyVizraSection } from '../components/WhyVizraSection';
import { VizraLogo } from '../components/VizraLogo';

export const FeaturesPage: React.FC = () => {
  const navigate = useNavigate();
  const [activeDemo, setActiveDemo] = useState<'ask' | 'create' | 'build'>('ask');

  const handleLaunchWithPrompt = (prompt: string) => {
    sessionStorage.setItem('vizra_initial_prompt', prompt);
    navigate('/ai');
  };

  const pillars = [
    {
      index: '01',
      label: 'THINK',
      subtitle: 'Conversational Reasoning',
      desc: 'Ask general knowledge questions, brainstorm ideas, analyze concepts, or talk naturally in English, Hindi, or Hinglish.',
      icon: Brain,
    },
    {
      index: '02',
      label: 'CREATE',
      subtitle: 'Generative Synthesis',
      desc: 'Draft scripts, generate visual concepts, write clean React code, synthesize GLSL shaders, or create presentation slides.',
      icon: Sparkles,
    },
    {
      index: '03',
      label: 'BUILD',
      subtitle: 'Structured Projects',
      desc: 'Turn loose ideas into step-by-step milestones with saved files, research notes, and ongoing project context.',
      icon: Layers,
    },
    {
      index: '04',
      label: 'EXPLORE',
      subtitle: 'Web-Backed Research',
      desc: 'Live search with real source links and clear citations so you can verify facts without leaving your workspace.',
      icon: Globe,
    },
  ];

  const omniaCapabilities = [
    { title: 'Questions', desc: 'Direct, clear answers matched to the depth of your question.' },
    { title: 'Conversations', desc: 'Natural back-and-forth dialogue without unnecessary filler.' },
    { title: 'Context', desc: 'Remembers project files, notes, and earlier creative decisions.' },
    { title: 'Files', desc: 'Reads PDFs, images, spreadsheets, and code files directly.' },
    { title: 'Creative Tasks', desc: 'Drafts scripts, visual prompts, and structured slide outlines.' },
    { title: 'Research', desc: 'Live web search with clickable source links.' },
    { title: 'Code', desc: 'Writes clean React, TypeScript, CSS, and interactive visual code.' },
    { title: 'Projects', desc: 'Organizes multi-step creative projects in one place.' },
  ];

  return (
    <PageLayout
      title="Features — VIZRA AI Creative Studio"
      description="Explore how VIZRA unites thinking, creating, building, and exploring inside one intelligent AI creative studio powered by Omnia."
      canonicalPath="/features"
    >
      {/* Page Header */}
      <section className="pt-28 md:pt-36 pb-16 md:pb-20 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-b border-neutral-200 dark:border-white/[0.06]">
        <div className="max-w-3xl space-y-5">
          <div className="typo-eyebrow">VIZRA Features · Powered by Omnia</div>
          <h1 className="typo-page-title text-neutral-950 dark:text-white">
            Designed to carry your ideas from first spark to finished work.
          </h1>
          <p className="typo-body-lg text-neutral-600 dark:text-neutral-400">
            VIZRA brings intelligent conversations, creative tools, and organized project workflows into one workspace — eliminating scattered chats and lost context.
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/ai')}
              className="px-6 py-3 rounded-xl bg-neutral-950 dark:bg-white text-white dark:text-black font-display font-semibold text-sm hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors inline-flex items-center gap-2 cursor-pointer"
            >
              <span>Start Creating in Omnia</span>
              <ArrowUpRight size={15} className="text-[#EB3B2D] dark:text-[#DC2626]" />
            </button>
            <Link
              to="/tools"
              className="px-5 py-3 rounded-xl bg-white dark:bg-[#111115] border border-neutral-300 dark:border-white/[0.1] hover:border-neutral-400 dark:hover:border-white/[0.2] text-sm font-medium text-neutral-800 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white transition-colors inline-flex items-center gap-2"
            >
              <span>Browse AI Tools</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </section>

      {/* Section 01: The 4 Core Pillars */}
      <section className="py-20 md:py-24 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto">
        <div className="max-w-2xl mb-12 space-y-3">
          <div className="typo-eyebrow">01. Core Capabilities</div>
          <h2 className="typo-section-title">Four Pillars of the Vizra Platform</h2>
          <p className="typo-body">
            Every interaction in Vizra is routed intelligently across four foundational modes so simple questions get direct answers and ambitious projects get structured execution.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {pillars.map((col, idx) => {
            const Icon = col.icon;
            return (
              <motion.div
                key={col.label}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                whileHover={{
                  scale: 1.022,
                  y: -2,
                  transition: { duration: 0.18, ease: [0.16, 1, 0.3, 1], delay: 0 },
                }}
                whileTap={{
                  scale: 0.99,
                  transition: { duration: 0.1, delay: 0 },
                }}
                viewport={{ once: true }}
                transition={{ duration: 0.35, delay: idx * 0.06 }}
                className="p-6 rounded-2xl bg-white dark:bg-[#111111] border border-neutral-200 dark:border-white/[0.08] hover:border-[#DC2626]/50 transition-colors flex flex-col justify-between shadow-sm dark:shadow-none"
              >
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <span className="text-xs font-mono text-[#DC2626] dark:text-[#EB3B2D] font-medium">
                      {col.index} · {col.label}
                    </span>
                    <Icon size={18} className="text-neutral-500 dark:text-neutral-400" />
                  </div>
                  <h3 className="typo-card-title text-neutral-950 dark:text-white mb-2">{col.subtitle}</h3>
                  <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    {col.desc}
                  </p>
                </div>
                <div className="mt-6 pt-3 border-t border-neutral-200 dark:border-white/[0.06] text-[11px] font-mono text-neutral-500">
                  Omnia 1.0 Native
                </div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Section 02: 5-Step Unified Pipeline (Reusing WhyVizraSection) */}
      <WhyVizraSection />

      {/* Section 03: Meet Omnia 1.0 & Interactive Intent Demo */}
      <section
        id="meet-omnia"
        className="py-20 md:py-28 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-t border-neutral-200 dark:border-white/[0.06]"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Left Column: Omnia 1.0 Overview & 8 Capabilities */}
          <div className="lg:col-span-5 space-y-6">
            <div className="typo-eyebrow">03. Neural Operating Layer</div>
            <h2 className="typo-section-title text-neutral-950 dark:text-white">Meet Omnia 1.0</h2>
            <p className="typo-body text-neutral-600 dark:text-neutral-400">
              Omnia 1.0 is the intelligence engine inside Vizra. It classifies intent before acting—distinguishing between a conversational question, a multimodal synthesis task, and a multi-stage studio project.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              {omniaCapabilities.map((item) => (
                <motion.div
                  key={item.title}
                  whileHover={{ scale: 1.022, y: -1 }}
                  whileTap={{ scale: 0.99 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="p-4 rounded-xl bg-white dark:bg-[#111111] border border-neutral-200 dark:border-white/[0.07] hover:border-neutral-300 dark:hover:border-white/[0.18] transition-colors shadow-sm dark:shadow-none"
                >
                  <div className="flex items-center gap-2 text-xs font-display font-semibold text-neutral-950 dark:text-white mb-1">
                    <Check size={13} className="text-[#DC2626] dark:text-[#EB3B2D] shrink-0" />
                    <span>{item.title}</span>
                  </div>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">{item.desc}</p>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Right Column: Interactive Live Intent Switcher */}
          <div className="lg:col-span-7 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="typo-card-title text-neutral-950 dark:text-white">Interactive Intent Demonstration</h3>
                <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">
                  Switch modes below to inspect how Omnia adapts its output structure.
                </p>
              </div>

              <div className="inline-flex items-center p-1 rounded-xl bg-neutral-100 dark:bg-[#111111] border border-neutral-200 dark:border-white/[0.08]">
                {[
                  { id: 'ask' as const, label: '1. Ask Omnia' },
                  { id: 'create' as const, label: '2. Create' },
                  { id: 'build' as const, label: '3. Build Project' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveDemo(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      activeDemo === tab.id
                        ? 'bg-neutral-950 text-white dark:bg-white dark:text-black font-semibold'
                        : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-neutral-200 dark:border-white/[0.1] bg-white dark:bg-[#111111] shadow-xl dark:shadow-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-neutral-200 dark:border-white/[0.06] bg-neutral-50 dark:bg-[#090909] flex items-center justify-between text-xs text-neutral-600 dark:text-neutral-400">
                <span className="font-mono text-neutral-700 dark:text-neutral-300">
                  Omnia 1.0 Intent Router · {activeDemo.toUpperCase()}
                </span>
                <span className="font-mono text-[11px] text-[#DC2626] dark:text-[#EB3B2D]">
                  {activeDemo === 'ask' && 'Mode: Quick Answer'}
                  {activeDemo === 'create' && 'Mode: Creative Direction'}
                  {activeDemo === 'build' && 'Mode: Structured Plan'}
                </span>
              </div>

              <div className="p-6 space-y-5">
                {/* User Prompt */}
                <div className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-full bg-neutral-900 dark:bg-neutral-800 flex items-center justify-center text-xs font-semibold text-white dark:text-neutral-200 shrink-0">
                    U
                  </div>
                  <div className="p-3.5 rounded-xl bg-neutral-100 dark:bg-[#171717] border border-neutral-200 dark:border-white/[0.08] text-sm text-neutral-950 dark:text-white">
                    {activeDemo === 'ask' && 'Explain black holes simply.'}
                    {activeDemo === 'create' && 'Create a science exhibition poster concept.'}
                    {activeDemo === 'build' && 'Plan my portfolio website.'}
                  </div>
                </div>

                {/* Omnia Response */}
                <div className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-full bg-[#EB3B2D]/15 border border-[#EB3B2D]/40 flex items-center justify-center shrink-0">
                    <VizraLogo size={14} />
                  </div>
                  <div className="flex-1 space-y-4">
                    {activeDemo === 'ask' && (
                      <div className="p-5 rounded-xl bg-neutral-50 dark:bg-[#090909] border border-neutral-200 dark:border-white/[0.08] text-sm text-neutral-800 dark:text-neutral-200 leading-relaxed space-y-3">
                        <p>
                          A black hole is a region in space where gravity is so strong that nothing—not even light—can escape.
                        </p>
                        <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                          It forms when a massive star exhausts its nuclear fuel and collapses under its own weight, compressing mass into a dense center called a <strong>singularity</strong> surrounded by the <strong>event horizon</strong>.
                        </p>
                        <div className="pt-2 flex items-center gap-2 text-xs font-mono text-neutral-600 dark:text-neutral-400">
                          <CheckCircle2 size={13} className="text-[#DC2626] dark:text-[#EB3B2D]" />
                          <span>Direct conversational answer · Zero unrequested report bloat</span>
                        </div>
                      </div>
                    )}

                    {activeDemo === 'create' && (
                      <div className="p-5 rounded-xl bg-neutral-50 dark:bg-[#090909] border border-neutral-200 dark:border-white/[0.08] text-sm text-neutral-800 dark:text-neutral-200 space-y-3">
                        <div>
                          <span className="text-[11px] font-mono uppercase text-[#DC2626] dark:text-[#EB3B2D]">
                            Concept Blueprint
                          </span>
                          <h4 className="font-display text-base font-semibold text-neutral-950 dark:text-white mt-0.5">
                            “Cosmic Horizons: The Physics of Tomorrow”
                          </h4>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          <div className="p-3 rounded-lg bg-white dark:bg-[#141414] border border-neutral-200 dark:border-white/[0.06] space-y-1">
                            <strong className="text-neutral-950 dark:text-white block">Visual Direction</strong>
                            <p className="text-neutral-600 dark:text-neutral-400">
                              Deep obsidian background with a central refraction prism splitting crimson optical vectors.
                            </p>
                          </div>
                          <div className="p-3 rounded-lg bg-white dark:bg-[#141414] border border-neutral-200 dark:border-white/[0.06] space-y-1">
                            <strong className="text-neutral-950 dark:text-white block">Typography System</strong>
                            <p className="text-neutral-600 dark:text-neutral-400">
                              Space Grotesk geometric display headline paired with high-contrast Inter metadata tracks.
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {activeDemo === 'build' && (
                      <div className="p-5 rounded-xl bg-neutral-50 dark:bg-[#090909] border border-neutral-200 dark:border-white/[0.08] text-xs text-neutral-800 dark:text-neutral-200 space-y-4">
                        <div>
                          <span className="text-[11px] font-mono uppercase text-[#DC2626] dark:text-[#EB3B2D]">
                            Project Architecture
                          </span>
                          <h4 className="font-display text-base font-semibold text-neutral-950 dark:text-white mt-0.5">
                            Editorial Motion & Creative Dev Portfolio
                          </h4>
                        </div>
                        <div className="p-3.5 rounded-lg bg-white dark:bg-[#141414] border border-neutral-200 dark:border-white/[0.06] space-y-1.5 font-mono text-neutral-700 dark:text-neutral-300">
                          <div>01. Typography system & obsidian color tokens</div>
                          <div>02. Procedural kinetic ribbon hero canvas</div>
                          <div>03. Case study schema & interactive media embeds</div>
                          <div>04. Real-time WebGL shader playground</div>
                          <div>05. Performance audit & 60fps verification</div>
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-xs text-neutral-500">
                        Test this exact prompt inside the live workspace
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleLaunchWithPrompt(
                            activeDemo === 'ask'
                              ? 'Explain black holes simply.'
                              : activeDemo === 'create'
                              ? 'Create a science exhibition poster concept.'
                              : 'Plan my portfolio website.'
                          )
                        }
                        className="px-4 py-2 rounded-lg bg-neutral-950 text-white dark:bg-white dark:text-black text-xs font-display font-semibold hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>Run in Omnia</span>
                        <ArrowUpRight size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 04: Persistent Project Context Memory */}
      <section className="py-20 md:py-28 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-t border-neutral-200 dark:border-white/[0.06]">
        <div className="max-w-3xl mb-12 space-y-3">
          <div className="typo-eyebrow">04. Persistent Project Memory</div>
          <h2 className="typo-section-title text-neutral-950 dark:text-white">Keep the entire idea together.</h2>
          <p className="typo-body text-neutral-600 dark:text-neutral-400">
            A project in Vizra is more than a chat thread. It unites conversations, uploaded files, grounded web research, technical notes, and generated deliverables under one persistent context.
          </p>
        </div>

        <div className="rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111111] p-6 sm:p-8 space-y-6 shadow-sm dark:shadow-none">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-neutral-200 dark:border-white/[0.06]">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-neutral-100 dark:bg-[#171717] border border-neutral-200 dark:border-white/[0.08] text-[#DC2626] dark:text-[#EB3B2D]">
                <FolderGit2 size={20} />
              </div>
              <div>
                <span className="text-[11px] font-mono text-[#DC2626] dark:text-[#EB3B2D] uppercase">
                  Active Workspace Project
                </span>
                <h3 className="typo-card-title text-neutral-950 dark:text-white">Cinema Camera Motion Control Rig</h3>
              </div>
            </div>
            <div className="flex items-center gap-3 text-xs text-neutral-600 dark:text-neutral-400">
              <span>Cinematography & Robotics</span>
              <span aria-hidden="true">·</span>
              <Link
                to="/workspace"
                className="text-neutral-950 dark:text-white hover:text-[#DC2626] dark:hover:text-[#EB3B2D] font-medium inline-flex items-center gap-1 transition-colors"
              >
                <span>Open Workspace Console</span>
                <ArrowUpRight size={13} />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Conversations', count: '4 Threads' },
              { label: 'Files', count: '2 PDFs · 1 CSV' },
              { label: 'Research', count: '6 Citations' },
              { label: 'Notes', count: 'Hardware Specs' },
              { label: 'Content', count: 'Poster & Script' },
              { label: 'Outputs', count: 'Slide Deck' },
            ].map((item) => (
              <motion.div
                key={item.label}
                whileHover={{ scale: 1.025, y: -1 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="p-4 rounded-xl bg-neutral-50 dark:bg-[#090909] border border-neutral-200 dark:border-white/[0.06] hover:border-neutral-300 dark:hover:border-white/[0.16] transition-colors"
              >
                <div className="text-xs font-display font-semibold text-neutral-950 dark:text-white mb-1">
                  {item.label}
                </div>
                <div className="text-xs font-mono text-neutral-600 dark:text-neutral-400 tabular-nums">
                  {item.count}
                </div>
              </motion.div>
            ))}
          </div>

          <div className="p-5 rounded-xl bg-neutral-50 dark:bg-[#090909] border border-neutral-200 dark:border-white/[0.06] space-y-2.5 text-xs sm:text-sm">
            <div className="flex items-center gap-2 text-neutral-700 dark:text-neutral-300">
              <span className="font-semibold text-neutral-950 dark:text-white">Creator:</span>
              <span>“Generate the presentation deck from our current specs.”</span>
            </div>
            <div className="flex items-start gap-2 text-neutral-700 dark:text-neutral-300 pt-2.5 border-t border-neutral-200 dark:border-white/[0.06]">
              <span className="font-semibold text-[#DC2626] dark:text-[#EB3B2D] shrink-0">Omnia:</span>
              <span className="leading-relaxed">
                “Synthesizing the 6-slide architecture presentation for the <strong>Cinema Camera Motion Control Rig</strong> using your uploaded microcontroller pinout PDF, keyframe motion CSV, and studio monitor notes…”
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Section 05: 10-Stage Creative Workflows, Specialized Engines & Editorial Standards */}
      <section className="py-20 md:py-24 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-t border-neutral-200 dark:border-white/[0.06]">
        <div className="max-w-3xl mb-12 space-y-3">
          <div className="typo-eyebrow">05. Production Capabilities &amp; Governance</div>
          <h2 className="typo-section-title text-neutral-950 dark:text-white">
            10-Stage Creative Workflows, Specialized Engines &amp; Editorial Review
          </h2>
          <p className="typo-body text-neutral-600 dark:text-neutral-400">
            Beyond single-turn chat, VIZRA connects multi-stage project tracking, browser-local reference indexing, procedural shader synthesis, instrumental audio generation, and transparent human editorial governance.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <article className="p-6 sm:p-7 rounded-2xl bg-white dark:bg-[#111111] border border-neutral-200 dark:border-white/[0.08] space-y-3 shadow-sm dark:shadow-none">
            <div className="text-xs font-mono text-[#DC2626] dark:text-[#EB3B2D]">
              10-Stage Workspace Pipeline
            </div>
            <h3 className="typo-card-title text-neutral-950 dark:text-white">
              Structured Creative Continuity
            </h3>
            <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
              Projects inside <strong>/workspace</strong> progress across ten structured stages—from brief intake, audience definition, grounded research, and brand token architecture through copy drafting, interactive code prototyping, asset critique, QA checks, and export packaging. Signed-in accounts sync project checkpoints in owner-isolated Cloud Firestore, while guest sessions can save and export JSON snapshots locally.
            </p>
          </article>

          <article className="p-6 sm:p-7 rounded-2xl bg-white dark:bg-[#111111] border border-neutral-200 dark:border-white/[0.08] space-y-3 shadow-sm dark:shadow-none">
            <div className="text-xs font-mono text-[#DC2626] dark:text-[#EB3B2D]">
              Shaders, Audio &amp; Grounded Research
            </div>
            <h3 className="typo-card-title text-neutral-950 dark:text-white">
              Multimodal Engineering Tools
            </h3>
            <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
              Omnia 1.0 pairs multi-provider routing (Google Gemini primary plus Groq LPU and OpenRouter failover) with specialized live engines: 60fps WebGL/GLSL fragment shaders and React/TypeScript generation, authenticated Adult (18+) Lyria 3 instrumental WAV previews (5–120 seconds with EU AI Act provenance metadata), live Google Search grounding with HTTPS source cards, 25 MB Browser-Local RAG, and Science Explorer helpers for AlphaFold DB, PubChem, and PubMed.
            </p>
          </article>

          <article className="p-6 sm:p-7 rounded-2xl bg-white dark:bg-[#111111] border border-neutral-200 dark:border-white/[0.08] space-y-3 shadow-sm dark:shadow-none">
            <div className="text-xs font-mono text-[#DC2626] dark:text-[#EB3B2D]">
              Editorial Review &amp; Honesty Policy
            </div>
            <h3 className="typo-card-title text-neutral-950 dark:text-white">
              Dual Human Sign-Off &amp; Clear Boundaries
            </h3>
            <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
              VIZRA separates live production routes from staged R&amp;D modules—explicitly labeling Temporal Video &amp; Scene Synthesis and third-party OAuth cloud drive connectors as In Staging. All technical documentation and thirty AI &amp; ML monographs on <strong>/blog</strong> follow our dual human editorial review led by Founder Aditya (AI Research Editor) and Co-Founder Anish (Technical Accuracy Reviewer), with primary HTTPS citations and zero fabricated claims.
            </p>
          </article>
        </div>
      </section>
    </PageLayout>
  );
};
