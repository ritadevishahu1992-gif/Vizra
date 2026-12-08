import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  Lightbulb,
  MessageSquare,
  Search,
  Sparkles,
  BookOpen,
  ThumbsUp,
  HelpCircle,
  X,
} from 'lucide-react';
import { useOnboarding } from '../../context/OnboardingContext';
import {
  ONBOARDING_GOALS,
  WORKSPACE_CAPABILITIES,
  type OnboardingGoalOption,
} from '../../data/capabilitiesCatalog';
import {
  markFirstTaskStarted,
  trackConversionEvent,
} from '../../services/conversionTracking';
import { VizraLogo } from '../VizraLogo';

const TOTAL_STEPS = 6;

const GOAL_ICONS: Record<
  OnboardingGoalOption['id'],
  React.ComponentType<{ size?: number; className?: string }>
> = {
  ask: MessageSquare,
  learn: BookOpen,
  research: Search,
  idea: Lightbulb,
  creative: Sparkles,
};

export const BeginnerOnboardingModal: React.FC = () => {
  const navigate = useNavigate();
  const { isOpen, skipOnboarding, completeOnboarding } = useOnboarding();
  const [step, setStep] = useState(1);
  const [selectedGoalId, setSelectedGoalId] = useState<OnboardingGoalOption['id']>('ask');
  const [selectedPromptIndex, setSelectedPromptIndex] = useState(0);
  const [customPrompt, setCustomPrompt] = useState('');
  const [clarityFeedback, setClarityFeedback] = useState<'yes' | 'no' | null>(null);

  const selectedGoal = useMemo(
    () => ONBOARDING_GOALS.find((g) => g.id === selectedGoalId) || ONBOARDING_GOALS[0],
    [selectedGoalId]
  );

  const recommendedCapability = useMemo(
    () =>
      WORKSPACE_CAPABILITIES.find((c) => c.id === selectedGoal.recommendedCapabilityId) ||
      WORKSPACE_CAPABILITIES[0],
    [selectedGoal.recommendedCapabilityId]
  );

  // Reset step cleanly whenever opened fresh
  useEffect(() => {
    if (isOpen) {
      setStep(1);
      setClarityFeedback(null);
      setSelectedPromptIndex(0);
      setCustomPrompt(ONBOARDING_GOALS[0].samplePrompts[0]);
    }
  }, [isOpen]);

  // Update starter prompt when goal changes
  useEffect(() => {
    setSelectedPromptIndex(0);
    setCustomPrompt(selectedGoal.samplePrompts[0]);
  }, [selectedGoal]);

  // Track step views (consent-gated, zero PII)
  useEffect(() => {
    if (!isOpen) return;
    trackConversionEvent('onboarding_step_viewed', {
      step,
      goal: step >= 3 ? selectedGoalId : undefined,
    });
  }, [isOpen, step, selectedGoalId]);

  // Escape key closes/skips cleanly
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        skipOnboarding(step, 'escape_key');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, step, skipOnboarding]);

  if (!isOpen) return null;

  const handleLaunchFeature = () => {
    const promptToUse = customPrompt.trim() || selectedGoal.samplePrompts[0];
    try {
      sessionStorage.setItem('vizra_initial_prompt', promptToUse);
    } catch {
      // Ignore storage errors
    }
    markFirstTaskStarted('beginner_onboarding', selectedGoal.id);
    completeOnboarding(selectedGoal.id);
    navigate(selectedGoal.targetPath);
  };

  const handleClarityChoice = (isClear: boolean) => {
    setClarityFeedback(isClear ? 'yes' : 'no');
    trackConversionEvent('beginner_comprehension_feedback', {
      clear: isClear,
      goal: selectedGoal.id,
      source: 'onboarding_step_6',
    });
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 sm:p-6 bg-black/55 dark:bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="beginner-onboarding-title"
    >
      <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-[#111115] border border-neutral-200 dark:border-white/[0.12] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header Bar with Progress & Persistent Skip */}
        <div className="px-5 sm:px-7 py-4 border-b border-neutral-200 dark:border-white/[0.08] flex items-center justify-between gap-4 bg-neutral-50/80 dark:bg-[#0D0D10]">
          <div className="flex items-center gap-2.5 min-w-0">
            <VizraLogo size={20} />
            <span className="font-display text-sm font-semibold text-neutral-950 dark:text-white truncate">
              VIZRA Quick Guide
            </span>
            <span className="text-xs font-mono text-neutral-500 dark:text-neutral-400 shrink-0">
              Step {step} of {TOTAL_STEPS}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => skipOnboarding(step, 'header_skip')}
              className="text-xs font-medium text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white transition-colors cursor-pointer px-2 py-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D]"
            >
              Skip guide
            </button>
            <button
              type="button"
              onClick={() => skipOnboarding(step, 'close_icon')}
              aria-label="Close beginner guide"
              className="p-1.5 rounded-lg text-neutral-500 hover:text-neutral-950 hover:bg-neutral-200/70 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Thin Step Progress Indicator */}
        <div className="h-1 w-full bg-neutral-200 dark:bg-white/[0.06]" aria-hidden="true">
          <div
            className="h-full bg-[#DC2626] transition-all duration-300"
            style={{ width: `${(step / TOTAL_STEPS) * 100}%` }}
          />
        </div>

        {/* Scrollable Step Content */}
        <div className="p-5 sm:p-7 overflow-y-auto flex-1 space-y-5">
          {step === 1 && (
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#C81E1E] dark:text-[#FF6B5E]">
                <Compass size={14} aria-hidden="true" />
                <span>Welcome · Takes under 60 seconds</span>
              </div>
              <h2
                id="beginner-onboarding-title"
                className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white text-balance"
              >
                Welcome to VIZRA.
              </h2>
              <p className="text-sm sm:text-base text-neutral-700 dark:text-neutral-300 leading-relaxed">
                Whether this is your very first time using AI or you work with AI every day, this short optional walkthrough helps you pick a starting goal and try a real capability right away.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                {[
                  {
                    title: 'No AI jargon needed',
                    desc: 'Write in everyday language—no special commands required.',
                  },
                  {
                    title: 'Skip anytime',
                    desc: 'You can jump straight to the workspace now or revisit this guide later.',
                  },
                  {
                    title: 'Live tools only',
                    desc: 'Every recommendation here works today—coming soon items are clearly marked.',
                  },
                ].map((item) => (
                  <div
                    key={item.title}
                    className="p-3.5 rounded-xl bg-neutral-50 dark:bg-[#16161B] border border-neutral-200 dark:border-white/[0.08]"
                  >
                    <p className="font-display text-xs font-semibold text-neutral-950 dark:text-white mb-1">
                      {item.title}
                    </p>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="text-xs font-mono uppercase tracking-wider text-[#C81E1E] dark:text-[#FF6B5E]">
                How VIZRA &amp; Omnia fit together
              </div>
              <h2
                id="beginner-onboarding-title"
                className="font-display text-2xl font-semibold tracking-tight text-neutral-950 dark:text-white text-balance"
              >
                Everything you need to work with AI. All in one workspace.
              </h2>
              <p className="text-sm sm:text-base text-neutral-700 dark:text-neutral-300 leading-relaxed p-4 rounded-xl bg-neutral-50 dark:bg-[#16161B] border border-neutral-200 dark:border-white/[0.08]">
                <strong className="font-semibold text-neutral-950 dark:text-white">
                  In one sentence:
                </strong>{' '}
                VIZRA is an all-in-one AI workspace where Omnia helps you ask questions, research topics with real sources, review files, and create—without needing technical AI knowledge.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                <div className="p-4 rounded-xl bg-white dark:bg-[#15151A] border border-neutral-200 dark:border-white/[0.08] space-y-1.5">
                  <div className="text-xs font-mono uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                    The Workspace
                  </div>
                  <h3 className="font-display text-base font-semibold text-neutral-950 dark:text-white">
                    VIZRA
                  </h3>
                  <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    Your overall workspace platform—bringing together your chats, files, prompt tools, creative studio, and saved projects.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-white dark:bg-[#15151A] border border-neutral-200 dark:border-white/[0.08] space-y-1.5">
                  <div className="text-xs font-mono uppercase tracking-wider text-[#C81E1E] dark:text-[#FF6B5E]">
                    The AI Assistant Inside
                  </div>
                  <h3 className="font-display text-base font-semibold text-neutral-950 dark:text-white">
                    Omnia
                  </h3>
                  <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    The assistant you talk to inside VIZRA. It picks a balanced setup automatically, while keeping advanced model controls available if you ever want them.
                  </p>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="text-xs font-mono uppercase tracking-wider text-[#C81E1E] dark:text-[#FF6B5E]">
                Choose a starting goal
              </div>
              <h2
                id="beginner-onboarding-title"
                className="font-display text-2xl font-semibold tracking-tight text-neutral-950 dark:text-white text-balance"
              >
                What would you like to accomplish first?
              </h2>
              <p className="text-sm text-neutral-600 dark:text-neutral-400">
                Pick one below and we will match you with the best available VIZRA capability right now.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {ONBOARDING_GOALS.map((goal) => {
                  const Icon = GOAL_ICONS[goal.id];
                  const selected = goal.id === selectedGoalId;
                  return (
                    <button
                      key={goal.id}
                      type="button"
                      onClick={() => setSelectedGoalId(goal.id)}
                      className={`text-left p-4 rounded-xl border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] ${
                        selected
                          ? 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950 dark:border-white shadow-sm'
                          : 'bg-white dark:bg-[#16161B] text-neutral-900 dark:text-neutral-100 border-neutral-200 dark:border-white/[0.1] hover:border-neutral-400 dark:hover:border-white/[0.25]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="inline-flex items-center gap-2 font-display text-sm font-semibold">
                          <Icon
                            size={15}
                            className={
                              selected
                                ? 'text-[#FF6B5E] dark:text-[#C81E1E]'
                                : 'text-[#C81E1E] dark:text-[#FF6B5E]'
                            }
                          />
                          <span>{goal.label}</span>
                        </span>
                        {selected && <CheckCircle2 size={15} aria-hidden="true" />}
                      </div>
                      <p
                        className={`text-xs leading-relaxed ${
                          selected
                            ? 'text-neutral-200 dark:text-neutral-700'
                            : 'text-neutral-600 dark:text-neutral-400'
                        }`}
                      >
                        {goal.shortDesc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-mono uppercase tracking-wider text-[#C81E1E] dark:text-[#FF6B5E]">
                  Recommended for your goal
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 size={13} aria-hidden="true" />
                  <span>{recommendedCapability.availability}</span>
                </span>
              </div>

              <h2
                id="beginner-onboarding-title"
                className="font-display text-2xl font-semibold tracking-tight text-neutral-950 dark:text-white text-balance"
              >
                Start with {selectedGoal.recommendedTitle.replace(' (Available)', '')}
              </h2>

              <div className="rounded-xl bg-neutral-50 dark:bg-[#16161B] border border-neutral-200 dark:border-white/[0.08] p-4 sm:p-5 space-y-3.5">
                <div>
                  <div className="text-[11px] font-mono uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1">
                    What it does
                  </div>
                  <p className="text-sm text-neutral-800 dark:text-neutral-200 leading-relaxed">
                    {recommendedCapability.whatItDoes}
                  </p>
                </div>
                <div className="pt-3 border-t border-neutral-200 dark:border-white/[0.06]">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1">
                    What you can accomplish
                  </div>
                  <p className="text-sm text-neutral-800 dark:text-neutral-200 leading-relaxed">
                    {recommendedCapability.whatYouAccomplish}
                  </p>
                </div>
                <div className="pt-3 border-t border-neutral-200 dark:border-white/[0.06]">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1">
                    How to get started
                  </div>
                  <p className="text-sm text-neutral-800 dark:text-neutral-200 leading-relaxed">
                    {recommendedCapability.howToGetStarted}
                  </p>
                </div>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4">
              <div className="text-xs font-mono uppercase tracking-wider text-[#C81E1E] dark:text-[#FF6B5E]">
                Interactive Walkthrough
              </div>
              <h2
                id="beginner-onboarding-title"
                className="font-display text-2xl font-semibold tracking-tight text-neutral-950 dark:text-white text-balance"
              >
                Pick or edit a starter prompt to try right now
              </h2>

              <ol className="space-y-2">
                {selectedGoal.walkthroughSteps.map((line, index) => (
                  <li
                    key={line}
                    className="flex items-start gap-2.5 text-xs sm:text-sm text-neutral-700 dark:text-neutral-300"
                  >
                    <span className="font-mono text-xs font-semibold text-[#C81E1E] dark:text-[#FF6B5E] mt-0.5 shrink-0">
                      0{index + 1}.
                    </span>
                    <span>{line}</span>
                  </li>
                ))}
              </ol>

              <div className="space-y-2 pt-1">
                <div className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Choose an example (or edit it below):
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {selectedGoal.samplePrompts.map((sample, idx) => {
                    const active = selectedPromptIndex === idx;
                    return (
                      <button
                        key={sample}
                        type="button"
                        onClick={() => {
                          setSelectedPromptIndex(idx);
                          setCustomPrompt(sample);
                        }}
                        className={`text-left px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm leading-snug transition-colors cursor-pointer ${
                          active
                            ? 'bg-neutral-100 dark:bg-white/[0.08] border-[#DC2626]/60 text-neutral-950 dark:text-white font-medium'
                            : 'bg-white dark:bg-[#16161B] border-neutral-200 dark:border-white/[0.08] text-neutral-700 dark:text-neutral-300 hover:border-neutral-400'
                        }`}
                      >
                        “{sample}”
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="onboarding-starter-prompt"
                  className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block"
                >
                  Your starting prompt (pre-filled when you launch):
                </label>
                <textarea
                  id="onboarding-starter-prompt"
                  rows={2}
                  value={customPrompt}
                  onChange={(e) => setCustomPrompt(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-[#0B0B0E] border border-neutral-300 dark:border-white/[0.12] focus:border-[#DC2626] focus:outline-none text-xs sm:text-sm text-neutral-950 dark:text-white resize-none"
                />
              </div>
            </div>
          )}

          {step === 6 && (
            <div className="space-y-4">
              <div className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 size={14} aria-hidden="true" />
                <span>You are all set</span>
              </div>
              <h2
                id="beginner-onboarding-title"
                className="font-display text-2xl font-semibold tracking-tight text-neutral-950 dark:text-white text-balance"
              >
                Ready to try Omnia inside VIZRA
              </h2>
              <p className="text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
                {selectedGoal.exampleOutcome}
              </p>

              <div className="p-4 rounded-xl bg-neutral-50 dark:bg-[#16161B] border border-neutral-200 dark:border-white/[0.08] space-y-2">
                <div className="text-[11px] font-mono uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                  Pre-filled prompt ready to send
                </div>
                <p className="text-xs sm:text-sm text-neutral-900 dark:text-neutral-100 leading-relaxed">
                  “{customPrompt.trim() || selectedGoal.samplePrompts[0]}”
                </p>
              </div>

              {/* Optional 1-click comprehension check */}
              <div className="pt-2 border-t border-neutral-200 dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span className="text-xs text-neutral-600 dark:text-neutral-400">
                  Quick optional check: did this guide make VIZRA easy to understand?
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleClarityChoice(true)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      clarityFeedback === 'yes'
                        ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-400 text-emerald-800 dark:text-emerald-300'
                        : 'bg-white dark:bg-[#16161B] border-neutral-300 dark:border-white/[0.12] text-neutral-700 dark:text-neutral-300 hover:border-neutral-400'
                    }`}
                  >
                    <ThumbsUp size={12} aria-hidden="true" />
                    <span>Yes, clear</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleClarityChoice(false)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      clarityFeedback === 'no'
                        ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-400 text-amber-800 dark:text-amber-300'
                        : 'bg-white dark:bg-[#16161B] border-neutral-300 dark:border-white/[0.12] text-neutral-700 dark:text-neutral-300 hover:border-neutral-400'
                    }`}
                  >
                    <HelpCircle size={12} aria-hidden="true" />
                    <span>Still unsure</span>
                  </button>
                </div>
              </div>
              {clarityFeedback === 'no' && (
                <p className="text-xs text-neutral-600 dark:text-neutral-400">
                  Thanks for letting us know—you can also ask Omnia directly: “What can I do here as a beginner?” or visit{' '}
                  <button
                    type="button"
                    onClick={() => {
                      completeOnboarding(selectedGoal.id);
                      navigate('/docs');
                    }}
                    className="text-[#C81E1E] dark:text-[#FF6B5E] underline cursor-pointer"
                  >
                    Help &amp; Documentation
                  </button>
                  .
                </p>
              )}
            </div>
          )}
        </div>

        {/* Footer Action Controls */}
        <div className="px-5 sm:px-7 py-4 border-t border-neutral-200 dark:border-white/[0.08] bg-neutral-50/80 dark:bg-[#0D0D10] flex items-center justify-between gap-3">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium text-neutral-700 hover:text-neutral-950 dark:text-neutral-300 dark:hover:text-white border border-neutral-300 dark:border-white/[0.12] hover:bg-neutral-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <ArrowLeft size={14} aria-hidden="true" />
              <span>Back</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                skipOnboarding(1, 'jump_workspace');
                navigate('/ai');
              }}
              className="text-xs font-medium text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white transition-colors cursor-pointer"
            >
              Go straight to workspace
            </button>
          )}

          {step < TOTAL_STEPS ? (
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(TOTAL_STEPS, s + 1))}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-neutral-950 hover:bg-neutral-800 text-white dark:bg-white dark:hover:bg-neutral-100 dark:text-neutral-950 font-display text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
            >
              <span>{step === 1 ? 'Start Guide' : 'Continue'}</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleLaunchFeature}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-display text-xs sm:text-sm font-semibold transition-colors cursor-pointer shadow-sm"
            >
              <span>Launch in Omnia</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
