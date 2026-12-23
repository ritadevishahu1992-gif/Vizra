import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  ChevronDown,
  ChevronRight,
  Layers,
  Play,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import {
  OMNIA_LIVE_TOOL_REGISTRY,
  sanitizePlanAfterStepEdit,
  type BrandProfile,
  type OmniaAutonomyMode,
  type OmniaPlan,
  type OmniaPlanStep,
  type QuotaSnapshot,
} from '../../shared/omniaAgentTypes';

interface OmniaPlanCardProps {
  plan: OmniaPlan;
  quota: QuotaSnapshot | null;
  quotaEstimate: {
    estimatedOutputs: number;
    estimatedUnits: number;
    dailyLimit: number;
    projectLimit: number;
    resetAtIso: string;
  } | null;
  brandProfiles: BrandProfile[];
  isAuthenticated: boolean;
  isBusy?: boolean;
  errorMessage?: string | null;
  onPlanChange: (next: OmniaPlan) => void;
  onRunPlan: (plan: OmniaPlan) => void;
  onSavePlan: (plan: OmniaPlan) => void;
  onOpenBrandBrain: () => void;
  onSwitchToCampaign: () => void;
  onDismiss: () => void;
}

const AUTONOMY_LABELS: Record<OmniaAutonomyMode, { label: string; hint: string }> = {
  run_pause_on_flags: {
    label: 'Run all & pause on flags',
    hint: 'Runs steps automatically and pauses before flagged research/audio or material changes.',
  },
  ask_per_step: {
    label: 'Ask before each step',
    hint: 'Confirms every step before consuming quota units.',
  },
  just_run: {
    label: 'Just run',
    hint: 'Runs all ready enabled steps straight through, stopping only on errors or limits.',
  },
};

export const OmniaPlanCard: React.FC<OmniaPlanCardProps> = ({
  plan,
  quota,
  quotaEstimate,
  brandProfiles,
  isAuthenticated,
  isBusy = false,
  errorMessage,
  onPlanChange,
  onRunPlan,
  onSavePlan,
  onOpenBrandBrain,
  onSwitchToCampaign,
  onDismiss,
}) => {
  const [expandedStepId, setExpandedStepId] = useState<string | null>(null);

  const updateSteps = (nextSteps: OmniaPlanStep[]) => {
    onPlanChange(sanitizePlanAfterStepEdit(plan, nextSteps));
  };

  const toggleStep = (stepId: string) => {
    const next = plan.steps.map((s) =>
      s.stepId === stepId ? { ...s, enabled: !s.enabled } : s
    );
    updateSteps(next);
  };

  const moveStep = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= plan.steps.length) return;
    const next = [...plan.steps];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    updateSteps(next);
  };

  const deleteStep = (stepId: string) => {
    const next = plan.steps
      .filter((s) => s.stepId !== stepId)
      .map((s) => ({
        ...s,
        dependencies: s.dependencies.filter((d) => d !== stepId),
      }));
    updateSteps(next);
  };

  const patchStep = (stepId: string, patch: Partial<OmniaPlanStep>) => {
    const next = plan.steps.map((s) => (s.stepId === stepId ? { ...s, ...patch } : s));
    updateSteps(next);
  };

  const handleBrandChange = (profileId: string) => {
    if (!profileId) {
      onPlanChange({ ...plan, brandProfileId: null, brandProfileContext: null });
      return;
    }
    const found = brandProfiles.find((bp) => bp.id === profileId);
    onPlanChange({
      ...plan,
      brandProfileId: found ? found.id : null,
      brandProfileContext: found
        ? {
            profileId: found.id,
            name: found.name,
            colorPalette: found.colorPalette,
            typography: found.typography,
            logoRules: found.logoRules,
            brandTone: found.brandTone,
            targetAudience: found.targetAudience,
            designGuidelines: found.designGuidelines,
            referenceTitles: found.referenceExamples.map((r) => r.title),
          }
        : null,
    });
  };

  const enabledCount = plan.steps.filter((s) => s.enabled).length;
  const dailyLimit = quota?.dailyLimit ?? quotaEstimate?.dailyLimit ?? 25;
  const dailyRemaining = quota?.dailyRemaining ?? dailyLimit;
  const projectLimit = quota?.projectLimit ?? quotaEstimate?.projectLimit ?? 12;
  const overLimit = plan.estimatedTotalUnits > projectLimit || (quota ? plan.estimatedTotalUnits > dailyRemaining : false);

  return (
    <section
      aria-label="Omnia execution plan"
      className="my-3 w-full max-w-full overflow-hidden rounded-xl border border-[var(--vizra-border)] bg-[var(--vizra-surface)]"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-[var(--vizra-border)] px-4 py-3.5 sm:px-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--vizra-text-muted)]">
            <span className="font-semibold text-[var(--vizra-accent)]">
              {plan.intent === 'CAMPAIGN' ? 'Campaign Plan' : 'Execution Plan'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{enabledCount} of {plan.steps.length} active</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{plan.estimatedTotalUnits} units est.</span>
          </div>
          <h3 className="mt-1 text-sm font-semibold text-[var(--vizra-text)] sm:text-base break-words">
            {plan.goal}
          </h3>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Close plan card"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--vizra-text-muted)] transition hover:bg-[var(--vizra-surface-hover)] hover:text-[var(--vizra-text)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Brand Brain & Autonomy row */}
      <div className="flex flex-col gap-2.5 border-b border-[var(--vizra-border)] bg-[var(--vizra-bg)]/40 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <label className="flex items-center gap-2 text-xs text-[var(--vizra-text-secondary)]">
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-[var(--vizra-text-muted)]" />
            <span className="sr-only">Brand context</span>
            <select
              value={plan.brandProfileId || ''}
              onChange={(e) => handleBrandChange(e.target.value)}
              disabled={!isAuthenticated}
              className="min-h-[38px] max-w-[200px] rounded-lg border border-[var(--vizra-border)] bg-[var(--vizra-surface)] px-2.5 text-xs text-[var(--vizra-text)] focus:border-[var(--vizra-accent)] focus:outline-none disabled:opacity-60"
            >
              <option value="">No brand context</option>
              {brandProfiles.map((bp) => (
                <option key={bp.id} value={bp.id}>
                  {bp.name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={onOpenBrandBrain}
            className="min-h-[38px] rounded-lg border border-[var(--vizra-border)] px-2.5 text-xs font-medium text-[var(--vizra-text-secondary)] transition hover:bg-[var(--vizra-surface-hover)] hover:text-[var(--vizra-text)]"
          >
            Brand Brain
          </button>
          {plan.intent !== 'CAMPAIGN' && (
            <button
              type="button"
              onClick={onSwitchToCampaign}
              disabled={isBusy}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--vizra-border)] px-2.5 text-xs font-medium text-[var(--vizra-text-secondary)] transition hover:bg-[var(--vizra-surface-hover)] hover:text-[var(--vizra-text)]"
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Campaign flow</span>
            </button>
          )}
        </div>

        <label className="flex items-center gap-2 text-xs text-[var(--vizra-text-secondary)]">
          <span className="shrink-0 text-[var(--vizra-text-muted)]">Mode:</span>
          <select
            value={plan.autonomyMode}
            onChange={(e) =>
              onPlanChange({ ...plan, autonomyMode: e.target.value as OmniaAutonomyMode })
            }
            className="min-h-[38px] rounded-lg border border-[var(--vizra-border)] bg-[var(--vizra-surface)] px-2.5 text-xs text-[var(--vizra-text)] focus:border-[var(--vizra-accent)] focus:outline-none"
          >
            {(Object.keys(AUTONOMY_LABELS) as OmniaAutonomyMode[]).map((mode) => (
              <option key={mode} value={mode}>
                {AUTONOMY_LABELS[mode].label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Editable Step List */}
      <div className="divide-y divide-[var(--vizra-border)]">
        {plan.steps.map((step, index) => {
          const toolMeta = OMNIA_LIVE_TOOL_REGISTRY[step.toolId];
          const isExpanded = expandedStepId === step.stepId;
          return (
            <div
              key={step.stepId}
              className={`px-4 py-3 sm:px-5 transition ${
                step.enabled ? 'bg-transparent' : 'bg-[var(--vizra-bg)]/50 opacity-60'
              }`}
            >
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={step.enabled}
                  onChange={() => toggleStep(step.stepId)}
                  aria-label={`Enable step ${step.title}`}
                  className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-[var(--vizra-accent)]"
                />

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setExpandedStepId(isExpanded ? null : step.stepId)}
                      className="flex min-w-0 items-center gap-1.5 text-left text-sm font-medium text-[var(--vizra-text)] hover:text-[var(--vizra-accent)]"
                    >
                      {isExpanded ? (
                        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--vizra-text-muted)]" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--vizra-text-muted)]" />
                      )}
                      <span className="tabular-nums text-xs text-[var(--vizra-text-muted)]">
                        {index + 1}.
                      </span>
                      <span className="truncate">{step.title}</span>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveStep(index, -1)}
                        disabled={index === 0}
                        aria-label={`Move ${step.title} up`}
                        className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--vizra-text-muted)] hover:bg-[var(--vizra-surface-hover)] hover:text-[var(--vizra-text)] disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveStep(index, 1)}
                        disabled={index === plan.steps.length - 1}
                        aria-label={`Move ${step.title} down`}
                        className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--vizra-text-muted)] hover:bg-[var(--vizra-surface-hover)] hover:text-[var(--vizra-text)] disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteStep(step.stepId)}
                        disabled={plan.steps.length <= 1}
                        aria-label={`Remove ${step.title}`}
                        className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--vizra-text-muted)] hover:bg-[var(--vizra-surface-hover)] hover:text-[var(--vizra-accent)] disabled:opacity-30"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="mt-0.5 text-xs text-[var(--vizra-text-muted)] break-words">
                    {step.description}
                  </p>

                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--vizra-text-subtle)]">
                    <span>{toolMeta?.displayName || step.toolId}</span>
                    <span aria-hidden="true">·</span>
                    <span>{step.outputFormat}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{step.estimatedUnits} unit{step.estimatedUnits === 1 ? '' : 's'}</span>
                    {step.flagForApproval && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[var(--vizra-accent)]">Flagged for review</span>
                      </>
                    )}
                    {step.dependencies.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Depends on {step.dependencies.join(', ')}</span>
                      </>
                    )}
                  </div>

                  {isExpanded && (
                    <div className="mt-3 space-y-2.5 rounded-lg border border-[var(--vizra-border)] bg-[var(--vizra-bg)]/60 p-3">
                      <label className="block">
                        <span className="text-[11px] font-medium text-[var(--vizra-text-secondary)]">
                          Step title
                        </span>
                        <input
                          type="text"
                          value={step.title}
                          onChange={(e) => patchStep(step.stepId, { title: e.target.value.slice(0, 90) })}
                          className="mt-1 w-full min-h-[38px] rounded-lg border border-[var(--vizra-border)] bg-[var(--vizra-surface)] px-2.5 text-xs text-[var(--vizra-text)] focus:border-[var(--vizra-accent)] focus:outline-none"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[11px] font-medium text-[var(--vizra-text-secondary)]">
                          Instructions
                        </span>
                        <textarea
                          rows={2}
                          value={step.description}
                          onChange={(e) =>
                            patchStep(step.stepId, { description: e.target.value.slice(0, 400) })
                          }
                          className="mt-1 w-full rounded-lg border border-[var(--vizra-border)] bg-[var(--vizra-surface)] px-2.5 py-2 text-xs text-[var(--vizra-text)] focus:border-[var(--vizra-accent)] focus:outline-none"
                        />
                      </label>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <label className="block">
                          <span className="text-[11px] font-medium text-[var(--vizra-text-secondary)]">
                            Tone override (optional)
                          </span>
                          <input
                            type="text"
                            value={step.parameters.tone || ''}
                            onChange={(e) =>
                              patchStep(step.stepId, {
                                parameters: { ...step.parameters, tone: e.target.value.slice(0, 80) },
                              })
                            }
                            placeholder="Use Brand Brain or default"
                            className="mt-1 w-full min-h-[38px] rounded-lg border border-[var(--vizra-border)] bg-[var(--vizra-surface)] px-2.5 text-xs text-[var(--vizra-text)] focus:border-[var(--vizra-accent)] focus:outline-none"
                          />
                        </label>
                        <label className="block">
                          <span className="text-[11px] font-medium text-[var(--vizra-text-secondary)]">
                            Output format
                          </span>
                          <select
                            value={step.outputFormat}
                            onChange={(e) =>
                              patchStep(step.stepId, {
                                outputFormat: e.target.value as OmniaPlanStep['outputFormat'],
                              })
                            }
                            className="mt-1 w-full min-h-[38px] rounded-lg border border-[var(--vizra-border)] bg-[var(--vizra-surface)] px-2.5 text-xs text-[var(--vizra-text)] focus:border-[var(--vizra-accent)] focus:outline-none"
                          >
                            {(toolMeta?.allowedFormats || [step.outputFormat]).map((fmt) => (
                              <option key={fmt} value={fmt}>
                                {fmt}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                      {step.rationale && (
                        <p className="text-[11px] text-[var(--vizra-text-muted)]">
                          Rationale: {step.rationale}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Assumptions & Open Questions (collapsed gently) */}
      {(plan.assumptions.length > 0 || plan.openQuestions.length > 0) && (
        <div className="border-t border-[var(--vizra-border)] px-4 py-2.5 text-xs text-[var(--vizra-text-muted)] sm:px-5 space-y-1">
          {plan.assumptions.length > 0 && (
            <p className="break-words">
              <span className="font-medium text-[var(--vizra-text-secondary)]">Assumptions: </span>
              {plan.assumptions.slice(0, 3).join(' · ')}
            </p>
          )}
          {plan.openQuestions.length > 0 && (
            <p className="break-words">
              <span className="font-medium text-[var(--vizra-text-secondary)]">Open questions: </span>
              {plan.openQuestions.slice(0, 2).join(' · ')}
            </p>
          )}
        </div>
      )}

      {/* Quota & Action Footer */}
      <div className="flex flex-col gap-3 border-t border-[var(--vizra-border)] bg-[var(--vizra-bg)]/40 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="text-xs text-[var(--vizra-text-muted)] tabular-nums">
          <span className={overLimit ? 'font-medium text-[var(--vizra-accent)]' : 'text-[var(--vizra-text-secondary)]'}>
            Est. {plan.estimatedTotalUnits} units
          </span>
          <span aria-hidden="true"> · </span>
          <span>
            {quota
              ? `${dailyRemaining}/${dailyLimit} daily remaining`
              : `Project cap ${projectLimit} units`}
          </span>
          {!isAuthenticated && (
            <>
              <span aria-hidden="true"> · </span>
              <span>Sign in to run or save</span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onSavePlan(plan)}
            disabled={isBusy}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--vizra-border)] px-3.5 text-xs font-medium text-[var(--vizra-text-secondary)] transition hover:bg-[var(--vizra-surface-hover)] hover:text-[var(--vizra-text)] disabled:opacity-45"
          >
            <Bookmark className="h-3.5 w-3.5" />
            <span>{isAuthenticated ? 'Save plan' : 'Sign in to save'}</span>
          </button>
          <button
            type="button"
            onClick={() => onRunPlan(plan)}
            disabled={isBusy || enabledCount === 0 || (isAuthenticated && overLimit)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--vizra-accent)] px-4 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Play className="h-4 w-4" />
            <span>{isAuthenticated ? 'Run plan' : 'Sign in & run'}</span>
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="border-t border-[var(--vizra-border)] px-4 py-2.5 text-xs text-[var(--vizra-accent)] sm:px-5">
          {errorMessage}
        </div>
      )}
    </section>
  );
};
