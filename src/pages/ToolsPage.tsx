import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FileText,
  Palette,
  ArrowUpRight,
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  HardDrive,
  FileSpreadsheet,
  Github,
  Figma,
  Youtube,
  FileCheck,
  Compass,
} from 'lucide-react';
import { PageLayout } from '../components/PageLayout';
import {
  CAPABILITY_GOAL_TABS,
  WORKSPACE_CAPABILITIES,
  type CapabilityAvailability,
  type CapabilityGoalCategory,
  type WorkspaceCapability,
} from '../data/capabilitiesCatalog';
import { useOnboarding } from '../context/OnboardingContext';
import {
  markFirstTaskStarted,
  trackConversionEvent,
} from '../services/conversionTracking';

const AvailabilityBadge: React.FC<{ status: CapabilityAvailability }> = ({ status }) => {
  if (status === 'Available') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
        <CheckCircle2 size={13} aria-hidden="true" />
        <span>Available</span>
      </span>
    );
  }
  if (status === 'Coming Soon') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
        <Clock size={13} aria-hidden="true" />
        <span>Coming Soon</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300">
      <ExternalLink size={13} aria-hidden="true" />
      <span>External Tool</span>
    </span>
  );
};

export const ToolsPage: React.FC = () => {
  const navigate = useNavigate();
  const { openOnboarding } = useOnboarding();
  const [activeFilter, setActiveFilter] = useState<'all' | CapabilityGoalCategory>('all');

  const filteredTools = useMemo(() => {
    if (activeFilter === 'all') return WORKSPACE_CAPABILITIES;
    return WORKSPACE_CAPABILITIES.filter((item) => item.goalCategory === activeFilter);
  }, [activeFilter]);

  const handleLaunchCapability = (cap: WorkspaceCapability) => {
    trackConversionEvent('capability_discovered', {
      source: '/tools',
      capabilityId: cap.id,
      goal: cap.goalCategory,
      availability: cap.availability,
      target: cap.to,
    });

    if (cap.availability === 'Available' && cap.to.startsWith('/ai')) {
      try {
        sessionStorage.setItem('vizra_initial_prompt', cap.starterPrompt);
      } catch {
        // Ignore storage errors
      }
      markFirstTaskStarted('tools_page', cap.id);
    }

    if (cap.to === '/tools#integrations') {
      const el = document.getElementById('integrations');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }

    navigate(cap.to);
  };

  return (
    <PageLayout
      title="AI Tools & Capabilities — VIZRA All-in-One AI Workspace"
      description="Explore what you can do inside VIZRA organized by your goals: ask questions, research with sources, write drafts, review files, design visuals, and write code with Omnia."
      canonicalPath="/tools"
    >
      {/* Page Header */}
      <section className="pt-28 md:pt-36 pb-14 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-b border-neutral-200 dark:border-white/[0.06]">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="max-w-3xl space-y-4">
            <div className="typo-eyebrow">VIZRA Capabilities · Organized by Goal</div>
            <h1 className="typo-page-title text-neutral-950 dark:text-white text-balance">
              Find the right tool for what you want to accomplish.
            </h1>
            <p className="typo-body-lg text-neutral-600 dark:text-neutral-400">
              Every capability below is written in plain language and clearly marked as{' '}
              <strong className="font-semibold text-neutral-900 dark:text-white">Available</strong>,{' '}
              <strong className="font-semibold text-neutral-900 dark:text-white">Coming Soon</strong>, or{' '}
              <strong className="font-semibold text-neutral-900 dark:text-white">External Tool</strong>.
            </p>
          </div>

          <button
            type="button"
            onClick={() => openOnboarding('tools_header')}
            className="px-4 py-2.5 rounded-xl bg-white hover:bg-neutral-100 dark:bg-[#141418] dark:hover:bg-[#1B1B21] border border-neutral-300 dark:border-white/[0.12] text-xs font-display font-semibold text-neutral-900 dark:text-white inline-flex items-center gap-2 self-start lg:self-auto transition-colors cursor-pointer shrink-0"
          >
            <Compass size={14} className="text-[#C81E1E] dark:text-[#FF6B5E]" aria-hidden="true" />
            <span>Not sure where to start? Take 60s guide</span>
          </button>
        </div>

        {/* Interactive Goal Filter Bar */}
        <div
          role="tablist"
          aria-label="Filter tools by user goal"
          className="mt-8 flex flex-wrap items-center gap-1.5"
        >
          {CAPABILITY_GOAL_TABS.map((tab) => {
            const active = activeFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveFilter(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap border ${
                  active
                    ? 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950 dark:border-white font-semibold'
                    : 'bg-white dark:bg-[#111115] text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-white/[0.08] hover:border-neutral-400 dark:hover:border-white/[0.22]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 01: Goal-Based Capability Grid */}
      <section className="py-14 md:py-20 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredTools.map((tool) => (
            <div
              key={tool.id}
              className="p-6 sm:p-7 rounded-2xl bg-white dark:bg-[#111115] border border-neutral-200 dark:border-white/[0.08] hover:border-neutral-300 dark:hover:border-white/[0.18] transition-colors flex flex-col justify-between gap-6 shadow-sm dark:shadow-none"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                    {tool.goalLabel}
                  </span>
                  <AvailabilityBadge status={tool.availability} />
                </div>

                <h2 className="typo-card-title text-lg sm:text-xl text-neutral-950 dark:text-white">
                  {tool.title}
                </h2>

                <dl className="space-y-2.5 text-xs sm:text-sm leading-relaxed">
                  <div>
                    <dt className="font-semibold text-neutral-900 dark:text-neutral-100 inline">
                      What it does:{' '}
                    </dt>
                    <dd className="text-neutral-600 dark:text-neutral-400 inline">
                      {tool.whatItDoes}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-neutral-900 dark:text-neutral-100 inline">
                      What you can accomplish:{' '}
                    </dt>
                    <dd className="text-neutral-600 dark:text-neutral-400 inline">
                      {tool.whatYouAccomplish}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-neutral-900 dark:text-neutral-100 inline">
                      How to get started:{' '}
                    </dt>
                    <dd className="text-neutral-600 dark:text-neutral-400 inline">
                      {tool.howToGetStarted}
                    </dd>
                  </div>
                </dl>

                {tool.availability === 'Available' && (
                  <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-[#0B0B0F] border border-neutral-200 dark:border-white/[0.06]">
                    <span className="text-[10px] font-mono uppercase text-neutral-500 dark:text-neutral-400 block mb-1">
                      Example starter prompt
                    </span>
                    <p className="text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed">
                      “{tool.starterPrompt}”
                    </p>
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-neutral-200 dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-neutral-500 dark:text-neutral-400">
                  {tool.availability === 'Available'
                    ? 'Ready inside VIZRA today'
                    : tool.availability === 'Coming Soon'
                    ? 'Tracked on the Product Roadmap'
                    : 'Works alongside external services'}
                </span>
                <button
                  type="button"
                  onClick={() => handleLaunchCapability(tool)}
                  className={`px-4 py-2 rounded-xl text-xs font-display font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer shrink-0 ${
                    tool.availability === 'Available'
                      ? 'bg-[#DC2626] hover:bg-[#B91C1C] text-white'
                      : 'bg-neutral-100 hover:bg-neutral-200 dark:bg-[#19191F] dark:hover:bg-[#23232C] text-neutral-900 dark:text-white border border-neutral-200 dark:border-white/[0.1]'
                  }`}
                >
                  <span>{tool.ctaLabel}</span>
                  <ArrowUpRight size={13} aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Section 02: Inside the Omnia Workspace */}
      <section className="py-14 md:py-20 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-t border-neutral-200 dark:border-white/[0.06]">
        <div className="max-w-3xl mb-10 space-y-3">
          <div className="typo-eyebrow">Omnia Inside VIZRA</div>
          <h2 className="typo-section-title text-neutral-950 dark:text-white">
            One calm workspace — simple for beginners, flexible for pros.
          </h2>
          <p className="typo-body text-neutral-600 dark:text-neutral-400">
            Start typing in plain English right away. Advanced model selection and reasoning controls remain tucked cleanly in the header whenever experienced users want them.
          </p>
        </div>

        <div className="rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111115] p-6 sm:p-8 shadow-sm dark:shadow-none">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-5 space-y-3 flex flex-col justify-between">
              {[
                {
                  title: 'Searchable Conversation History',
                  desc: 'Find past answers quickly, export clean Markdown, or use Temporary Chat when you prefer a private session.',
                },
                {
                  title: 'Goal-Based Modes',
                  desc: 'Switch between Quick, Think, Research, Create, Code, and Analyze—or let Omnia help automatically.',
                },
                {
                  title: 'Easy File & Image Uploads',
                  desc: 'Drop PDFs, spreadsheets, text notes, code, or images directly into your conversation.',
                },
                {
                  title: 'Optional Advanced Model Controls',
                  desc: 'Beginners never have to configure models; power users can choose available models anytime.',
                },
              ].map((feat) => (
                <div
                  key={feat.title}
                  className="p-4 rounded-xl bg-neutral-50 dark:bg-[#0B0B0F] border border-neutral-200 dark:border-white/[0.06]"
                >
                  <h3 className="font-display text-sm font-semibold text-neutral-950 dark:text-white mb-1">
                    {feat.title}
                  </h3>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    {feat.desc}
                  </p>
                </div>
              ))}
            </div>

            <div className="lg:col-span-7 rounded-xl bg-neutral-50 dark:bg-[#0B0B0F] border border-neutral-200 dark:border-white/[0.08] p-6 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs text-neutral-600 dark:text-neutral-400 pb-3 border-b border-neutral-200 dark:border-white/[0.06]">
                  <span className="font-mono">Omnia · AI Assistant inside VIZRA</span>
                  <AvailabilityBadge status="Available" />
                </div>
                <div className="p-5 rounded-xl bg-white dark:bg-[#141418] border border-neutral-200 dark:border-white/[0.06] text-xs sm:text-sm text-neutral-800 dark:text-neutral-200 leading-relaxed">
                  “Hi! I’m Omnia, your AI assistant inside VIZRA. You can ask everyday questions, research topics with real web links, review uploaded files, draft scripts or presentations, or write code. What would you like to start with?”
                </div>
              </div>

              <div className="p-4 rounded-xl bg-white dark:bg-[#141418] border border-neutral-200 dark:border-white/[0.08] space-y-3">
                <div className="text-xs text-neutral-600 dark:text-neutral-400">
                  Type naturally, attach a file, or try a beginner starter prompt…
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-neutral-200 dark:border-white/[0.06]">
                  <div className="flex items-center gap-2 text-xs text-neutral-600 dark:text-neutral-400">
                    <span>Attach Files</span>
                    <span aria-hidden="true">·</span>
                    <span>Verified Sources</span>
                    <span aria-hidden="true">·</span>
                    <span>Saved Projects</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Link
                      to="/free-ai-prompt-optimizer"
                      className="px-3.5 py-2 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-900 dark:bg-[#1C1C22] dark:hover:bg-neutral-800 dark:text-neutral-200 text-xs font-medium transition-colors"
                    >
                      Prompt Optimizer
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        markFirstTaskStarted('tools_omnia_preview');
                        navigate('/ai');
                      }}
                      className="px-4 py-2 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white font-display font-semibold text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Open Omnia</span>
                      <ArrowRight size={13} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 03: Transparent Integrations & External Tools */}
      <section
        id="integrations"
        className="py-14 md:py-20 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-t border-neutral-200 dark:border-white/[0.06] scroll-mt-20"
      >
        <div className="max-w-3xl mb-10 space-y-3">
          <div className="typo-eyebrow">Integrations &amp; External Tools</div>
          <h2 className="typo-section-title text-neutral-950 dark:text-white">
            Transparent separation between live tools, external services, and upcoming connectors.
          </h2>
          <p className="typo-body text-neutral-600 dark:text-neutral-400">
            We never present planned connectors or third-party external websites as built-in native integrations.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Available Now & External Tool Handoffs */}
          <div className="p-6 sm:p-8 rounded-2xl bg-white dark:bg-[#111115] border border-neutral-200 dark:border-white/[0.08] space-y-5 shadow-sm dark:shadow-none">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-200 dark:border-white/[0.06]">
              <h3 className="typo-card-title text-neutral-950 dark:text-white">
                Working Today
              </h3>
              <AvailabilityBadge status="Available" />
            </div>

            <div className="space-y-3">
              {[
                {
                  name: 'Direct File & Image Uploads',
                  status: 'Available' as const,
                  desc: 'Upload PDFs, text documents, CSV spreadsheets, code files, and images directly into Omnia.',
                },
                {
                  name: 'Live Web Search Citations',
                  status: 'Available' as const,
                  desc: 'Real-time research with clickable HTTPS source links to external websites.',
                },
                {
                  name: 'GitHub Account Sign-In',
                  status: 'External Tool' as const,
                  desc: 'Sign in with your external GitHub account via Supabase OAuth in Account Settings.',
                },
                {
                  name: 'Markdown, Design Token & Code Export',
                  status: 'External Tool' as const,
                  desc: 'Copy clean Markdown, CSS tokens, or TypeScript/React code to use in external apps like Notion, Figma, or GitHub.',
                },
              ].map((item) => (
                <div
                  key={item.name}
                  className="p-4 rounded-xl bg-neutral-50 dark:bg-[#0B0B0F] border border-neutral-200 dark:border-white/[0.06] space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <strong className="font-display text-sm font-semibold text-neutral-950 dark:text-white">
                      {item.name}
                    </strong>
                    <AvailabilityBadge status={item.status} />
                  </div>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Coming Soon Direct Third-Party Connectors */}
          <div className="p-6 sm:p-8 rounded-2xl bg-white dark:bg-[#111115] border border-neutral-200 dark:border-white/[0.08] space-y-5 flex flex-col justify-between shadow-sm dark:shadow-none">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-neutral-200 dark:border-white/[0.06] mb-5">
                <h3 className="typo-card-title text-neutral-950 dark:text-white">
                  Direct Third-Party Sync Connectors
                </h3>
                <AvailabilityBadge status="Coming Soon" />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {[
                  { name: 'Google Drive', icon: HardDrive },
                  { name: 'Google Docs', icon: FileText },
                  { name: 'Google Sheets', icon: FileSpreadsheet },
                  { name: 'GitHub Repos', icon: Github },
                  { name: 'Figma Tokens', icon: Figma },
                  { name: 'Canva Studio', icon: Palette },
                  { name: 'YouTube Transcripts', icon: Youtube },
                  { name: 'Notion Pages', icon: FileCheck },
                  { name: 'Dropbox Sync', icon: HardDrive },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.name}
                      className="p-3.5 rounded-xl bg-neutral-50 dark:bg-[#0B0B0F] border border-neutral-200 dark:border-white/[0.06] text-center space-y-1.5"
                    >
                      <Icon size={17} className="text-neutral-500 dark:text-neutral-400 mx-auto" aria-hidden="true" />
                      <div className="text-xs font-medium text-neutral-800 dark:text-neutral-200 truncate">
                        {item.name}
                      </div>
                      <span className="text-[10px] font-medium text-amber-700 dark:text-amber-400 block">
                        Coming Soon
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-neutral-200 dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-600 dark:text-neutral-400">
              <span>Track release updates on our public roadmap.</span>
              <Link
                to="/roadmap"
                className="text-neutral-950 dark:text-white hover:text-[#DC2626] dark:hover:text-[#FF6B5E] font-medium inline-flex items-center gap-1"
              >
                <span>View Product Roadmap</span>
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PageLayout>
  );
};
