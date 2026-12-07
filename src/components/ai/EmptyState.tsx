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
  Cpu,
  Compass,
  Wand2,
  Lightbulb,
} from 'lucide-react';
import { AIMode } from '../../types/ai';
import { Tooltip } from '../ui/Tooltip';

interface EmptyStateProps {
  onSelectPrompt: (prompt: string, mode?: AIMode) => void;
  activeMode?: AIMode;
  onSelectMode?: (mode: AIMode) => void;
  isTemporaryChat?: boolean;
  temporaryTtlMinutes?: number;
  onChangeTemporaryTtl?: (minutes: number) => void;
  temporaryInstructions?: string;
  onChangeTemporaryInstructions?: (value: string) => void;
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

const WORKSPACE_DESTINATIONS = [
  {
    label: 'Creative Studio',
    desc: 'Motion, visual direction & interactive concepts',
    to: '/studio',
    icon: Cpu,
    status: 'Available',
  },
  {
    label: 'AI Tools',
    desc: 'Writing, design, code & research workflows',
    to: '/tools',
    icon: Wrench,
    status: 'Available',
  },
  {
    label: 'Prompt Optimizer',
    desc: 'Structure creative prompts with zero sign-up',
    to: '/free-ai-prompt-optimizer',
    icon: Wand2,
    status: 'Available',
  },
  {
    label: '3D Showcase',
    desc: 'Curated visual inspiration & prompt ideas',
    to: '/explore',
    icon: Compass,
    status: 'Preview',
  },
];

const suggestions = [
  {
    category: 'Explain a Concept',
    icon: Lightbulb,
    mode: 'quick' as AIMode,
    prompt: 'Explain how modern creative AI workflows combine language models, visual tools, and human art direction.',
    desc: 'Clear breakdown without jargon',
  },
  {
    category: 'Project Brief',
    icon: Sparkles,
    mode: 'create' as AIMode,
    prompt: 'Create a structured creative brief and 5-scene visual storyboard for a 30-second product launch film.',
    desc: 'Ready-to-use brief, pacing & shot list',
  },
  {
    category: 'Creative Coding',
    icon: Code,
    mode: 'code' as AIMode,
    prompt: 'Write a clean, accessible React and TypeScript component for an interactive feature comparison table.',
    desc: 'Production-ready code with clear explanations',
  },
  {
    category: 'Explore & Research',
    icon: Globe,
    mode: 'research' as AIMode,
    prompt: 'Compare the strengths of visual design systems, motion guidelines, and accessible color palettes for web apps.',
    desc: 'Structured comparison & practical takeaways',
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
}) => {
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
    <div className="flex-1 flex flex-col items-center justify-center px-4 py-6 sm:p-6 max-w-3xl w-full mx-auto select-none my-auto">
      {/* Brand Symbol & Welcoming First-Time Introduction */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="text-center mb-6 flex flex-col items-center"
      >
        <div className="mb-4 w-12 h-12 rounded-2xl bg-white dark:bg-[#141418] border border-neutral-200 dark:border-[#23232A] flex items-center justify-center shadow-sm dark:shadow-[0_0_14px_rgba(220,20,60,0.2)]">
          <VizraLogo size={26} />
        </div>

        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-950 dark:text-zinc-100 mb-2 [text-wrap:balance]">
          Welcome to Omnia.
        </h1>

        <p className="text-neutral-600 dark:text-zinc-400 text-sm sm:text-[15px] max-w-lg leading-relaxed">
          Your intelligent workspace for thinking, exploring and creating inside VIZRA. Ask a question below, switch modes, or jump into a creative studio tool.
        </p>
      </motion.div>

      {/* Mode Quick Select */}
      {onSelectMode && (
        <div className="flex flex-wrap items-center justify-center gap-1.5 mb-6 max-w-xl">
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

      {/* Starter Prompt Cards */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
        className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full mb-5"
      >
        {suggestions.map((item, idx) => {
          const Icon = item.icon;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => onSelectPrompt(item.prompt, item.mode)}
              className="text-left p-4 rounded-2xl bg-white hover:bg-neutral-50 dark:bg-[#141418] dark:hover:bg-[#1B1B21] border border-neutral-200 dark:border-[#23232A] hover:border-[#DC143C]/45 transition-all duration-150 cursor-pointer group flex flex-col justify-between shadow-sm dark:shadow-none"
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Icon size={14} className="text-[#DC143C]" />
                  <span className="text-xs font-medium text-neutral-600 dark:text-zinc-400">
                    {item.category}
                  </span>
                </div>
                <ArrowUpRight
                  size={14}
                  className="text-neutral-400 dark:text-zinc-500 group-hover:text-[#DC143C] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all"
                />
              </div>

              <div className="space-y-1">
                <span className="text-sm font-medium text-neutral-900 dark:text-zinc-100 block group-hover:text-neutral-950 dark:group-hover:text-white transition-colors line-clamp-2 leading-snug">
                  &ldquo;{item.prompt}&rdquo;
                </span>
                <span className="text-[11px] text-neutral-500 dark:text-zinc-500 block leading-snug">
                  {item.desc}
                </span>
              </div>
            </button>
          );
        })}
      </motion.div>

      {/* VIZRA Ecosystem Discovery Bar */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
        className="w-full pt-4 border-t border-neutral-200 dark:border-white/[0.06]"
      >
        <div className="flex items-center justify-between mb-2.5 px-0.5">
          <span className="text-[11px] font-mono uppercase tracking-wider text-neutral-500 dark:text-zinc-500">
            Explore VIZRA Workspace
          </span>
          <Link
            to="/features"
            className="text-[11px] font-medium text-neutral-600 hover:text-[#DC143C] dark:text-zinc-400 dark:hover:text-white transition-colors inline-flex items-center gap-1"
          >
            <span>All features</span>
            <ArrowUpRight size={11} />
          </Link>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {WORKSPACE_DESTINATIONS.map((dest) => {
            const Icon = dest.icon;
            return (
              <Link
                key={dest.to}
                to={dest.to}
                className="p-3 rounded-xl bg-white hover:bg-neutral-50 dark:bg-[#111115] dark:hover:bg-[#18181F] border border-neutral-200 dark:border-[#23232A] hover:border-[#DC143C]/40 transition-colors group flex flex-col justify-between gap-1.5"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <Icon size={14} className="text-[#DC143C] shrink-0" />
                  <span
                    className={`text-[9px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded ${
                      dest.status === 'Preview'
                        ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
                        : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                    }`}
                  >
                    {dest.status}
                  </span>
                </div>
                <div>
                  <div className="text-xs font-semibold text-neutral-900 dark:text-zinc-100 group-hover:text-[#DC143C] dark:group-hover:text-white transition-colors">
                    {dest.label}
                  </div>
                  <div className="text-[10px] text-neutral-500 dark:text-zinc-400 leading-snug line-clamp-2 mt-0.5">
                    {dest.desc}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
};
