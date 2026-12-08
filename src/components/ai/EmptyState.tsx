import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { VizraLogo } from '../VizraLogo';
import {
  Code,
  Globe,
  ArrowUpRight,
  EyeOff,
  Clock,
  Sliders,
  ShieldAlert,
  Sparkles,
  Wrench,
  Wand2,
  Film,
  Layers,
  Music,
  FilePenLine,
  MessageSquare,
  Search,
  FileText,
  Compass,
} from 'lucide-react';
import { AIMode } from '../../types/ai';
import { Tooltip } from '../ui/Tooltip';
import { useOnboarding } from '../../context/OnboardingContext';

interface EmptyStateProps {
  onSelectPrompt: (prompt: string, mode?: AIMode) => void;
  activeMode?: AIMode;
  onSelectMode?: (mode: AIMode) => void;
  isTemporaryChat?: boolean;
  temporaryTtlMinutes?: number;
  onChangeTemporaryTtl?: (minutes: number) => void;
  temporaryInstructions?: string;
  onChangeTemporaryInstructions?: (value: string) => void;
  onOpenCreateHub?: () => void;
  onOpenCreationTools?: () => void;
  onOpenMusicStudio?: () => void;
  onOpenScienceHub?: () => void;
  onOpenKnowledgeBase?: () => void;
  onOpenLiveVoice?: () => void;
}

const MODE_TOOLTIPS: Record<AIMode, string> = {
  quick: 'Fast, clear answers for everyday creative and technical questions.',
  think: 'Step-by-step reasoning for complex strategy, logic, and planning.',
  research: 'Structured research and synthesis with clear references.',
  science: 'Experimental science explorer for research topics and structured study.',
  create: 'Draft scripts, project briefs, storyboards, and creative concepts.',
  code: 'Write, debug, and refine clean code for web and creative tools.',
  analyze: 'Inspect uploaded documents, notes, spreadsheets, and images.',
};

const suggestions: Array<{
  category: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  mode?: AIMode;
  action?: 'tools' | 'music' | 'create_hub';
  prompt: string;
  desc: string;
}> = [
  {
    category: 'Ask & Learn',
    icon: MessageSquare,
    mode: 'quick',
    prompt: 'Explain how artificial intelligence workspaces work in simple everyday language, with 3 practical examples I can try today.',
    desc: 'Plain-English answers and step-by-step explanations',
  },
  {
    category: 'Research with Sources',
    icon: Search,
    mode: 'research',
    prompt: 'Compare the most effective evidence-based study methods for retaining new concepts, and include clickable sources.',
    desc: 'Live web search with verified HTTPS references',
  },
  {
    category: 'Write & Plan',
    icon: FilePenLine,
    mode: 'create',
    prompt: 'Help me turn a rough idea into a clear 5-slide presentation outline with talking points for each slide.',
    desc: 'Draft scripts, articles, outlines & structured plans',
  },
  {
    category: 'Review Files & Notes',
    icon: FileText,
    mode: 'analyze',
    prompt: 'Summarize the key points from my notes, highlight unclear sections, and suggest 3 simple next steps.',
    desc: 'Inspect uploaded PDFs, docs, CSVs & images',
  },
  {
    category: 'Creative & Visual Tools',
    icon: Wand2,
    action: 'tools',
    mode: 'create',
    prompt: 'Explore color palettes, visual framing, storyboards, and creative direction tools.',
    desc: 'Open Creation Tools for palettes, framing & prompts',
  },
  {
    category: 'Write & Explain Code',
    icon: Code,
    mode: 'code',
    prompt: 'Build a clean, accessible React FAQ accordion component in TypeScript and explain how each section works.',
    desc: 'Generate, explain & debug clean web code',
  },
];

export const EmptyState: React.FC<EmptyStateProps> = ({
  onSelectPrompt,
  activeMode,
  onSelectMode,
  isTemporaryChat = false,
  temporaryTtlMinutes = 30,
  onChangeTemporaryTtl,
  temporaryInstructions = '',
  onChangeTemporaryInstructions,
  onOpenCreateHub,
  onOpenCreationTools,
  onOpenMusicStudio,
  onOpenScienceHub,
}) => {
  const { openOnboarding } = useOnboarding();
  if (isTemporaryChat) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 max-w-2xl mx-auto my-auto">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="w-full space-y-5 text-center"
        >
          <div className="flex flex-col items-center">
            <div className="mb-3 p-3 rounded-2xl bg-[#eb3b2d]/10 border border-[#eb3b2d]/30 text-[#eb3b2d]">
              <EyeOff size={24} />
            </div>
            <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white">
              Temporary Chat
            </h1>
            <p className="text-neutral-600 dark:text-neutral-400 text-sm max-w-lg mt-2 leading-relaxed">
              Messages in this session stay strictly in browser memory, are never saved to your sidebar history or account storage, and automatically clear when the timer expires.
            </p>
          </div>

          {/* Session TTL & Custom Instructions Card */}
          <div className="text-left rounded-2xl bg-white dark:bg-[#0e0e0e] border border-neutral-200 dark:border-neutral-800 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-neutral-200 dark:border-neutral-800/80">
              <div className="flex items-center gap-2 text-xs font-medium text-neutral-950 dark:text-white">
                <Clock size={14} className="text-[#eb3b2d]" />
                <span>Auto-Wipe Session Expiration</span>
              </div>
              {onChangeTemporaryTtl && (
                <div className="flex items-center gap-1.5">
                  {[15, 30, 60].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => onChangeTemporaryTtl(mins)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-mono border transition-colors cursor-pointer ${
                        temporaryTtlMinutes === mins
                          ? 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-black dark:border-white font-semibold'
                          : 'bg-neutral-100 text-neutral-700 border-neutral-200 hover:text-neutral-950 dark:bg-neutral-900 dark:text-neutral-400 dark:border-neutral-800 dark:hover:text-white'
                      }`}
                    >
                      {mins}m
                    </button>
                  ))}
                </div>
              )}
            </div>

            {onChangeTemporaryInstructions && (
              <div className="space-y-1.5">
                <label
                  htmlFor="temp-session-instructions"
                  className="flex items-center gap-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300"
                >
                  <Sliders size={12} className="text-[#eb3b2d]" />
                  <span>Session-Only Instructions (Optional)</span>
                </label>
                <textarea
                  id="temp-session-instructions"
                  rows={2}
                  maxLength={1500}
                  value={temporaryInstructions}
                  onChange={(e) => onChangeTemporaryInstructions(e.target.value)}
                  placeholder="e.g., Reply in concise bullet points. Focus strictly on visual layout..."
                  className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 focus:border-[#eb3b2d] focus:outline-none text-xs text-neutral-950 dark:text-white placeholder-neutral-500 resize-none"
                />
              </div>
            )}

            <div className="flex items-start gap-2.5 pt-2 border-t border-neutral-200 dark:border-neutral-800/80 text-[11px] text-neutral-600 dark:text-neutral-400 leading-relaxed">
              <ShieldAlert size={14} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <p>
                <strong className="text-neutral-900 dark:text-neutral-200 font-medium">Retention Disclosure:</strong> VIZRA does not persist Temporary Chat transcripts to your account or local history. Prompts sent for AI generation are transmitted securely to your selected model provider under our{' '}
                <Link
                  to="/terms-and-conditions"
                  className="text-neutral-950 dark:text-white underline underline-offset-2 hover:text-[#eb3b2d]"
                >
                  Terms &amp; Conditions
                </Link>{' '}
                and{' '}
                <Link
                  to="/privacy-policy"
                  className="text-neutral-950 dark:text-white underline underline-offset-2 hover:text-[#eb3b2d]"
                >
                  Privacy Policy
                </Link>
                .
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col items-center justify-center px-4 py-6 sm:p-6 max-w-4xl w-full mx-auto select-none my-auto">
      {/* Brand Symbol & Welcoming First-Time Introduction */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="text-center mb-5 flex flex-col items-center"
      >
        <div className="mb-3.5 w-11 h-11 rounded-2xl bg-white dark:bg-[#141418] border border-neutral-200 dark:border-[#23232A] flex items-center justify-center shadow-sm dark:shadow-[0_0_14px_rgba(220,20,60,0.2)]">
          <VizraLogo size={24} />
        </div>

        <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#C81E1E] dark:text-[#FF6B5E] mb-1.5">
          Omnia · Your AI Assistant inside VIZRA
        </div>

        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-950 dark:text-zinc-100 mb-2 [text-wrap:balance]">
          What would you like to work on today?
        </h1>

        <p className="text-neutral-600 dark:text-zinc-400 text-sm sm:text-[15px] max-w-xl leading-relaxed">
          Type in plain language below to get answers, research with real sources, review files, or draft ideas. No technical setup required—and advanced model controls stay available in the top bar anytime.
        </p>

        <button
          type="button"
          onClick={() => openOnboarding('omnia_empty_state')}
          className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-neutral-700 hover:text-[#C81E1E] dark:text-zinc-300 dark:hover:text-[#FF6B5E] transition-colors cursor-pointer"
        >
          <Compass size={13} aria-hidden="true" />
          <span>New to VIZRA? Open the 60-second beginner guide</span>
        </button>
      </motion.div>

      {/* Plain-Language Workspace Feature Guide */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
        className="w-full mb-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2"
      >
        <button
          type="button"
          onClick={() => (onOpenCreateHub ? onOpenCreateHub() : onSelectMode?.('create'))}
          className="text-left p-2.5 rounded-xl bg-white hover:bg-neutral-50 dark:bg-[#121216] dark:hover:bg-[#18181F] border border-neutral-200 dark:border-[#23232A] hover:border-[#DC143C]/45 transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-950 dark:text-white">
              <Sparkles size={13} className="text-[#DC143C]" />
              <span>Create Hub</span>
            </span>
            <ArrowUpRight size={11} className="text-neutral-400 group-hover:text-[#DC143C]" />
          </div>
          <p className="text-[11px] text-neutral-600 dark:text-zinc-400 leading-snug">
            Guided templates for videos, campaigns &amp; briefs.
          </p>
        </button>

        <button
          type="button"
          onClick={() => (onOpenScienceHub ? onOpenScienceHub() : onSelectMode?.('research'))}
          className="text-left p-2.5 rounded-xl bg-white hover:bg-neutral-50 dark:bg-[#121216] dark:hover:bg-[#18181F] border border-neutral-200 dark:border-[#23232A] hover:border-[#DC143C]/45 transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-950 dark:text-white">
              <Layers size={13} className="text-[#DC143C]" />
              <span>Studio Hubs</span>
            </span>
            <ArrowUpRight size={11} className="text-neutral-400 group-hover:text-[#DC143C]" />
          </div>
          <p className="text-[11px] text-neutral-600 dark:text-zinc-400 leading-snug">
            Science, Knowledge Base, Audio &amp; Live Voice engines.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onSelectMode?.('create')}
          className="text-left p-2.5 rounded-xl bg-white hover:bg-neutral-50 dark:bg-[#121216] dark:hover:bg-[#18181F] border border-neutral-200 dark:border-[#23232A] hover:border-[#DC143C]/45 transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-950 dark:text-white">
              <FilePenLine size={13} className="text-[#DC143C]" />
              <span>Draft</span>
            </span>
            <ArrowUpRight size={11} className="text-neutral-400 group-hover:text-[#DC143C]" />
          </div>
          <p className="text-[11px] text-neutral-600 dark:text-zinc-400 leading-snug">
            Structured scripts, briefs &amp; 10-stage plans.
          </p>
        </button>

        <button
          type="button"
          onClick={() =>
            onOpenCreationTools
              ? onOpenCreationTools()
              : onSelectPrompt('Help me build a clean color palette and visual direction brief.', 'create')
          }
          className="text-left p-2.5 rounded-xl bg-white hover:bg-neutral-50 dark:bg-[#121216] dark:hover:bg-[#18181F] border border-neutral-200 dark:border-[#23232A] hover:border-[#DC143C]/45 transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-950 dark:text-white">
              <Wrench size={13} className="text-[#DC143C]" />
              <span>Tools</span>
            </span>
            <ArrowUpRight size={11} className="text-neutral-400 group-hover:text-[#DC143C]" />
          </div>
          <p className="text-[11px] text-neutral-600 dark:text-zinc-400 leading-snug">
            Generators for VFX keyframes, cameras &amp; logos.
          </p>
        </button>

        <button
          type="button"
          onClick={() =>
            onOpenMusicStudio
              ? onOpenMusicStudio()
              : onSelectPrompt('Compose an instrumental soundtrack concept with tempo and mood notes.', 'create')
          }
          className="text-left p-2.5 rounded-xl bg-white hover:bg-neutral-50 dark:bg-[#121216] dark:hover:bg-[#18181F] border border-neutral-200 dark:border-[#23232A] hover:border-[#DC143C]/45 transition-colors cursor-pointer group col-span-2 sm:col-span-1"
        >
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-950 dark:text-white">
              <Music size={13} className="text-[#DC143C]" />
              <span>Music</span>
            </span>
            <ArrowUpRight size={11} className="text-neutral-400 group-hover:text-[#DC143C]" />
          </div>
          <p className="text-[11px] text-neutral-600 dark:text-zinc-400 leading-snug">
            Generate original background tracks in Omnia Audio.
          </p>
        </button>
      </motion.div>

      {/* Mode Quick Select */}
      {onSelectMode && (
        <div className="flex flex-wrap items-center justify-center gap-1.5 mb-5 max-w-2xl">
          {[
            { id: 'quick' as AIMode, label: 'Quick' },
            { id: 'think' as AIMode, label: 'Think' },
            { id: 'research' as AIMode, label: 'Research' },
            { id: 'create' as AIMode, label: 'Create' },
            { id: 'code' as AIMode, label: 'Code' },
            { id: 'analyze' as AIMode, label: 'Analyze' },
            { id: 'science' as AIMode, label: 'Science (Preview)' },
          ].map((m) => (
            <Tooltip
              key={m.id}
              label={`${m.label} Mode`}
              text={MODE_TOOLTIPS[m.id]}
              position="top"
            >
              <button
                type="button"
                onClick={() => onSelectMode(m.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer border whitespace-nowrap ${
                  activeMode === m.id
                    ? 'bg-[#DC143C] text-white border-[#DC143C] shadow-[0_0_12px_rgba(220,20,60,0.25)]'
                    : 'bg-white dark:bg-[#141418] text-neutral-700 dark:text-zinc-300 border-neutral-200 dark:border-[#23232A] hover:bg-neutral-100 dark:hover:bg-[#1B1B21] hover:text-neutral-950 dark:hover:text-white hover:border-[#DC143C]/40'
                }`}
              >
                {m.label}
              </button>
            </Tooltip>
          ))}
        </div>
      )}

      {/* Creative & General Starter Prompts */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 w-full mb-4"
      >
        {suggestions.map((item, idx) => {
          const Icon = item.icon;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => {
                if (item.action === 'tools' && onOpenCreationTools) {
                  onOpenCreationTools();
                  return;
                }
                if (item.action === 'music' && onOpenMusicStudio) {
                  onOpenMusicStudio();
                  return;
                }
                onSelectPrompt(item.prompt, item.mode);
              }}
              className="text-left p-3.5 rounded-2xl bg-white hover:bg-neutral-50 dark:bg-[#141418] dark:hover:bg-[#1B1B21] border border-neutral-200 dark:border-[#23232A] hover:border-[#DC143C]/45 transition-all duration-150 cursor-pointer group flex flex-col justify-between shadow-sm dark:shadow-none"
            >
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-1.5">
                  <Icon size={13} className="text-[#DC143C]" />
                  <span className="text-[11px] font-semibold text-neutral-700 dark:text-zinc-300">
                    {item.category}
                  </span>
                </div>
                <ArrowUpRight
                  size={13}
                  className="text-neutral-400 dark:text-zinc-500 group-hover:text-[#DC143C] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all"
                />
              </div>

              <div className="space-y-1">
                <span className="text-xs sm:text-[13px] font-medium text-neutral-900 dark:text-zinc-100 block group-hover:text-neutral-950 dark:group-hover:text-white transition-colors line-clamp-2 leading-snug">
                  &ldquo;{item.prompt}&rdquo;
                </span>
                <span className="text-[11px] text-neutral-500 dark:text-zinc-400 block leading-snug">
                  {item.desc}
                </span>
              </div>
            </button>
          );
        })}
      </motion.div>

      {/* Compact Ecosystem Footer Links */}
      <div className="w-full pt-3 border-t border-neutral-200 dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="font-mono uppercase tracking-wider text-neutral-500 dark:text-zinc-500">
          More VIZRA Destinations
        </span>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/studio"
            className="text-neutral-700 hover:text-[#DC143C] dark:text-zinc-300 dark:hover:text-white font-medium inline-flex items-center gap-1 transition-colors"
          >
            <span>Creative Studio</span>
            <ArrowUpRight size={11} />
          </Link>
          <Link
            to="/tools"
            className="text-neutral-700 hover:text-[#DC143C] dark:text-zinc-300 dark:hover:text-white font-medium inline-flex items-center gap-1 transition-colors"
          >
            <span>AI Tools</span>
            <ArrowUpRight size={11} />
          </Link>
          <Link
            to="/free-ai-prompt-optimizer"
            className="text-neutral-700 hover:text-[#DC143C] dark:text-zinc-300 dark:hover:text-white font-medium inline-flex items-center gap-1 transition-colors"
          >
            <span>Prompt Optimizer</span>
            <ArrowUpRight size={11} />
          </Link>
          <Link
            to="/explore"
            className="text-neutral-700 hover:text-[#DC143C] dark:text-zinc-300 dark:hover:text-white font-medium inline-flex items-center gap-1 transition-colors"
          >
            <span>3D Showcase</span>
            <Globe size={11} />
          </Link>
        </div>
      </div>
    </div>
  );
};
