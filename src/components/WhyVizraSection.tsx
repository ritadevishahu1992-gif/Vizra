import React from 'react';
import { motion } from 'motion/react';
import { MessageSquare, Brain, Sparkles, FolderGit2, CheckCircle2, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export const WhyVizraSection: React.FC = () => {
  const steps = [
    {
      step: '01',
      label: 'ASK',
      title: 'Natural Conversation',
      description: 'Start with raw intuition, questions, code snippets, or ideas in English, Hindi, or Hinglish.',
      icon: MessageSquare,
    },
    {
      step: '02',
      label: 'UNDERSTAND',
      title: 'Intent & Context',
      description: 'Omnia recognizes what you need: quick factual answer, deep research, code, or a structured project.',
      icon: Brain,
    },
    {
      step: '03',
      label: 'CREATE',
      title: 'Direct Creation',
      description: 'Generate real creative assets: scripts, visual concepts, clean code, or structured outlines.',
      icon: Sparkles,
    },
    {
      step: '04',
      label: 'ORGANIZE',
      title: 'Project Context',
      description: 'Keep prompts, uploaded files, research notes, and iterations organized inside one workspace.',
      icon: FolderGit2,
    },
    {
      step: '05',
      label: 'FINISH',
      title: 'Ready Deliverables',
      description: 'Export clean code, verified citations, and structured documents instead of scattered text snippets.',
      icon: CheckCircle2,
    },
  ];

  return (
    <section className="py-20 md:py-28 px-6 md:px-20 bg-white dark:bg-black border-t border-neutral-200 dark:border-neutral-900 relative selection:bg-[#eb3b2d] selection:text-white">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-14 md:mb-16">
          <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-neutral-600 dark:text-neutral-400 mb-3">
            <span className="w-1.5 h-1.5 rounded-full bg-[#eb3b2d]" />
            <span>How VIZRA Works</span>
          </div>

          <h2 className="text-3xl md:text-5xl font-medium tracking-tight text-neutral-950 dark:text-white mb-5">
            Why VIZRA?
          </h2>

          <p className="text-lg md:text-2xl text-neutral-800 dark:text-neutral-300 font-normal leading-snug">
            “Your ideas shouldn&apos;t have to live across disconnected conversations.”
          </p>

          <p className="text-sm md:text-base text-neutral-600 dark:text-neutral-400 mt-4 max-w-2xl mx-auto leading-relaxed">
            In typical AI chat tools, every session starts from scratch and ends in a pile of copy-pasted text.
            VIZRA unites conversation, research, and creative workflows into one workspace.
          </p>
        </div>

        {/* The 5-Step Unified Flow */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 relative">
          {steps.map((item, index) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={item.label}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                whileHover={{
                  scale: 1.02,
                  y: -2,
                  transition: { duration: 0.18, ease: [0.16, 1, 0.3, 1], delay: 0 },
                }}
                whileTap={{
                  scale: 0.99,
                  transition: { duration: 0.1, delay: 0 },
                }}
                viewport={{ once: true }}
                transition={{ duration: 0.45, delay: index * 0.08 }}
                className="p-5 sm:p-6 rounded-2xl bg-[#F8F8FA] dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800/80 hover:border-[#DC2626]/50 dark:hover:border-neutral-700 transition-colors flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-400 group-hover:text-[#DC2626] dark:group-hover:text-[#eb3b2d] transition-colors">
                      {item.step} · {item.label}
                    </span>
                    <Icon size={16} className="text-neutral-500 group-hover:text-neutral-950 dark:group-hover:text-white transition-colors" />
                  </div>

                  <h3 className="text-base font-semibold text-neutral-950 dark:text-white mb-2">
                    {item.title}
                  </h3>

                  <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    {item.description}
                  </p>
                </div>

                <div className="mt-6 pt-3 border-t border-neutral-200 dark:border-neutral-900/80 flex items-center justify-between text-[11px] font-mono text-neutral-500">
                  <span>Step {item.step}</span>
                  {index < steps.length - 1 && (
                    <span className="text-neutral-400 font-sans hidden md:inline">→</span>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Bottom Editorial Callout */}
        <div className="mt-10 p-5 sm:p-6 rounded-xl bg-[#F8F8FA] dark:bg-neutral-950/60 border border-neutral-200 dark:border-neutral-800/60 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-3 text-neutral-700 dark:text-neutral-300">
            <span className="w-2 h-2 rounded-full bg-[#eb3b2d] shrink-0" />
            <span>
              <strong>The VIZRA Workflow:</strong> Conversation + Context + Creative Tools = Finished Work.
            </span>
          </div>

          <Link
            to="/ai"
            className="text-xs text-neutral-700 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white transition-colors flex items-center gap-1 font-semibold whitespace-nowrap"
          >
            <span>Try Omnia Workspace</span>
            <ArrowRight size={13} />
          </Link>
        </div>
      </div>
    </section>
  );
};
