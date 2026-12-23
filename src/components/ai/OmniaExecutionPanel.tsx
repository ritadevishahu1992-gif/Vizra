import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  RotateCcw,
  Send,
  Square,
  X,
} from 'lucide-react';
import {
  getNextReadyStep,
  type OmniaExecution,
  type OutputVersionMeta,
  type QuotaSnapshot,
} from '../../shared/omniaAgentTypes';
import {
  controlOmniaExecution,
  executeOmniaStepRequest,
  generateIdempotencyKey,
} from '../../services/omniaAgentService';
import { OmniaOutputViewer } from './OmniaOutputViewer';

interface OmniaExecutionPanelProps {
  execution: OmniaExecution;
  versions: OutputVersionMeta[];
  quota: QuotaSnapshot | null;
  onExecutionUpdate: (
    nextExecution: OmniaExecution,
    nextVersions?: OutputVersionMeta[],
    nextQuota?: QuotaSnapshot
  ) => void;
  onRefreshQuota: (executionId: string) => void;
  onClose?: () => void;
}

const STEP_STATUS_TEXT: Record<string, string> = {
  pending: 'Queued',
  running: 'Running',
  completed: 'Done',
  failed: 'Failed',
  skipped: 'Skipped',
  awaiting_approval: 'Needs review',
};

export const OmniaExecutionPanel: React.FC<OmniaExecutionPanelProps> = ({
  execution,
  versions,
  quota,
  onExecutionUpdate,
  onRefreshQuota,
  onClose,
}) => {
  const [isStepping, setIsStepping] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [steeringNote, setSteeringNote] = useState('');
  const [openOutputStepId, setOpenOutputStepId] = useState<string | null>(null);
  const [pendingFlagConfirmStepId, setPendingFlagConfirmStepId] = useState<string | null>(null);

  const runningRef = useRef(false);
  const cancelledRef = useRef(false);

  const enabledSteps = execution.planSnapshot.steps.filter((s) => s.enabled);
  const completedCount = enabledSteps.filter(
    (s) => execution.stepStates[s.stepId]?.status === 'completed'
  ).length;
  const nextReadyStep = getNextReadyStep(execution.planSnapshot, execution.stepStates);

  const runNextStep = useCallback(
    async (execSnapshot: OmniaExecution, allowRetry = false): Promise<OmniaExecution | null> => {
      const targetStep = getNextReadyStep(execSnapshot.planSnapshot, execSnapshot.stepStates);
      if (!targetStep) return execSnapshot;

      if (runningRef.current) return null;
      runningRef.current = true;
      setIsStepping(true);
      setErrorMsg(null);
      setPendingFlagConfirmStepId(null);

      try {
        const attempts = (execSnapshot.stepStates[targetStep.stepId]?.attempts || 0) + 1;
        const idempotencyKey = generateIdempotencyKey(execSnapshot.executionId, targetStep.stepId, attempts);
        const result = await executeOmniaStepRequest({
          executionId: execSnapshot.executionId,
          stepId: targetStep.stepId,
          idempotencyKey,
          allowRetry,
        });

        const nextVersions = result.version
          ? [...versions.filter((v) => v.versionId !== result.version!.versionId), result.version]
          : versions;

        onExecutionUpdate(result.execution, nextVersions, result.quota);
        setOpenOutputStepId(targetStep.stepId);
        return result.execution;
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Step execution failed.');
        return null;
      } finally {
        runningRef.current = false;
        setIsStepping(false);
      }
    },
    [onExecutionUpdate, versions]
  );

  // Bounded 1-step-per-request runner honoring autonomy mode
  useEffect(() => {
    cancelledRef.current = false;
    if (
      execution.status !== 'running' ||
      execution.pendingMaterialChange ||
      isStepping ||
      !nextReadyStep
    ) {
      return;
    }

    if (execution.autonomyMode === 'ask_per_step') {
      return;
    }

    if (execution.autonomyMode === 'run_pause_on_flags' && nextReadyStep.flagForApproval) {
      setPendingFlagConfirmStepId(nextReadyStep.stepId);
      return;
    }

    const timer = window.setTimeout(() => {
      if (!cancelledRef.current) {
        void runNextStep(execution);
      }
    }, 250);

    return () => {
      cancelledRef.current = true;
      window.clearTimeout(timer);
    };
  }, [
    execution.executionId,
    execution.status,
    execution.autonomyMode,
    execution.pendingMaterialChange,
    nextReadyStep?.stepId,
    isStepping,
  ]);

  const handleControl = async (
    action: 'pause' | 'resume' | 'stop' | 'retry' | 'steer' | 'approve_change' | 'reject_change',
    extra: { stepId?: string; note?: string; materialChange?: boolean } = {}
  ) => {
    setErrorMsg(null);
    try {
      const res = await controlOmniaExecution({
        executionId: execution.executionId,
        action,
        ...extra,
      });
      onExecutionUpdate(res.execution, versions, res.quota);
      if (action === 'steer') setSteeringNote('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Control action failed.');
    }
  };

  const handleSteerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!steeringNote.trim()) return;
    void handleControl('steer', { note: steeringNote.trim() });
  };

  const handleVersionCreated = (ver: OutputVersionMeta) => {
    const nextVersions = [...versions.filter((v) => v.versionId !== ver.versionId), ver];
    const nextStepStates = { ...execution.stepStates };
    if (nextStepStates[ver.stepId]) {
      nextStepStates[ver.stepId] = {
        ...nextStepStates[ver.stepId],
        activeVersionId: ver.versionId,
        versionCount: Math.max(nextStepStates[ver.stepId].versionCount, ver.versionNumber),
      };
    }
    onExecutionUpdate({ ...execution, stepStates: nextStepStates }, nextVersions, quota || undefined);
  };

  return (
    <section
      aria-label="Omnia execution run"
      className="my-3 w-full max-w-full overflow-hidden rounded-xl border border-[var(--vizra-border)] bg-[var(--vizra-surface)]"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-[var(--vizra-border)] px-4 py-3.5 sm:px-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--vizra-text-muted)]">
            <span className="font-semibold text-[var(--vizra-accent)] capitalize">
              {execution.status.replace('_', ' ')}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {completedCount}/{enabledSteps.length} steps
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {execution.consumedUnits} units used
            </span>
            {quota && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{quota.dailyRemaining} daily left</span>
              </>
            )}
          </div>
          <h3 className="mt-1 text-sm font-semibold text-[var(--vizra-text)] sm:text-base break-words">
            {execution.goal}
          </h3>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {execution.status === 'running' && (
            <button
              type="button"
              onClick={() => handleControl('pause')}
              aria-label="Pause execution"
              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[var(--vizra-border)] px-2.5 text-xs font-medium text-[var(--vizra-text-secondary)] hover:bg-[var(--vizra-surface-hover)]"
            >
              <Pause className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Pause</span>
            </button>
          )}
          {execution.status === 'paused' && (
            <button
              type="button"
              onClick={() => handleControl('resume')}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-[var(--vizra-accent)] px-3 text-xs font-medium text-white hover:opacity-90"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Resume</span>
            </button>
          )}
          {(execution.status === 'running' || execution.status === 'paused' || execution.status === 'awaiting_approval') && (
            <button
              type="button"
              onClick={() => handleControl('stop')}
              aria-label="Stop execution"
              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[var(--vizra-border)] px-2.5 text-xs font-medium text-[var(--vizra-text-secondary)] hover:bg-[var(--vizra-surface-hover)] hover:text-[var(--vizra-accent)]"
            >
              <Square className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Stop</span>
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close run panel"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--vizra-text-muted)] hover:bg-[var(--vizra-surface-hover)]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Material Change Approval Gate */}
      {execution.pendingMaterialChange && (
        <div className="border-b border-[var(--vizra-border)] bg-[var(--vizra-bg)]/80 px-4 py-3.5 sm:px-5">
          <p className="text-xs font-semibold text-[var(--vizra-accent)]">Approval required before continuing</p>
          <p className="mt-1 text-xs text-[var(--vizra-text)]">{execution.pendingMaterialChange.summary}</p>
          <p className="mt-0.5 text-xs text-[var(--vizra-text-muted)]">
            {execution.pendingMaterialChange.reason}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleControl('approve_change')}
              className="min-h-[40px] rounded-lg bg-[var(--vizra-accent)] px-3.5 text-xs font-medium text-white hover:opacity-90"
            >
              Approve & continue
            </button>
            <button
              type="button"
              onClick={() => handleControl('reject_change')}
              className="min-h-[40px] rounded-lg border border-[var(--vizra-border)] px-3.5 text-xs font-medium text-[var(--vizra-text-secondary)] hover:bg-[var(--vizra-surface-hover)]"
            >
              Keep original plan
            </button>
          </div>
        </div>
      )}

      {/* Steps */}
      <div className="divide-y divide-[var(--vizra-border)]">
        {execution.planSnapshot.steps.map((step, idx) => {
          const st = execution.stepStates[step.stepId] || {
            stepId: step.stepId,
            status: step.enabled ? 'pending' : 'skipped',
            attempts: 0,
            versionCount: 0,
          };
          const stepVersions = versions.filter((v) => v.stepId === step.stepId);
          const hasOutput = stepVersions.length > 0;
          const isOutputOpen = openOutputStepId === step.stepId;
          const isNext = nextReadyStep?.stepId === step.stepId && execution.status === 'running';
          const needsFlagConfirm = pendingFlagConfirmStepId === step.stepId;

          return (
            <div key={step.stepId} className="px-4 py-3 sm:px-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-medium text-[var(--vizra-text)]">
                    <span className="tabular-nums text-xs text-[var(--vizra-text-muted)]">{idx + 1}.</span>
                    <span className={!step.enabled ? 'line-through text-[var(--vizra-text-muted)]' : ''}>
                      {step.title}
                    </span>
                    <span aria-hidden="true" className="text-[var(--vizra-text-subtle)]">·</span>
                    <span
                      className={`text-xs font-normal ${
                        st.status === 'completed'
                          ? 'text-[var(--vizra-text-secondary)]'
                          : st.status === 'failed'
                            ? 'text-[var(--vizra-accent)]'
                            : 'text-[var(--vizra-text-muted)]'
                      }`}
                    >
                      {st.status === 'completed' && (
                        <CheckCircle2 className="mr-1 inline h-3.5 w-3.5 align-[-2px]" />
                      )}
                      {isStepping && isNext ? 'Running...' : STEP_STATUS_TEXT[st.status] || st.status}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--vizra-text-muted)]">
                    {step.outputFormat} · {step.estimatedUnits} unit{step.estimatedUnits === 1 ? '' : 's'}
                    {hasOutput ? ` · ${stepVersions.length} version${stepVersions.length === 1 ? '' : 's'}` : ''}
                  </p>
                  {st.error && (
                    <p className="mt-1 text-xs text-[var(--vizra-accent)]">{st.error}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {needsFlagConfirm && (
                    <button
                      type="button"
                      onClick={() => void runNextStep(execution)}
                      disabled={isStepping}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--vizra-accent)] px-3 text-xs font-medium text-white hover:opacity-90"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>Run flagged step</span>
                    </button>
                  )}
                  {isNext && execution.autonomyMode === 'ask_per_step' && !isStepping && (
                    <button
                      type="button"
                      onClick={() => void runNextStep(execution)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--vizra-accent)] px-3 text-xs font-medium text-white hover:opacity-90"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>Run step</span>
                    </button>
                  )}
                  {st.status === 'failed' && (
                    <button
                      type="button"
                      onClick={() => void handleControl('retry', { stepId: step.stepId })}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[var(--vizra-border)] px-2.5 text-xs font-medium text-[var(--vizra-text-secondary)] hover:bg-[var(--vizra-surface-hover)]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Retry</span>
                    </button>
                  )}
                  {hasOutput && (
                    <button
                      type="button"
                      onClick={() => setOpenOutputStepId(isOutputOpen ? null : step.stepId)}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[var(--vizra-border)] px-2.5 text-xs font-medium text-[var(--vizra-text)] hover:bg-[var(--vizra-surface-hover)]"
                    >
                      <span>{isOutputOpen ? 'Hide output' : 'View output'}</span>
                      {isOutputOpen ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}
                </div>
              </div>

              {isOutputOpen && hasOutput && (
                <OmniaOutputViewer
                  executionId={execution.executionId}
                  stepId={step.stepId}
                  stepTitle={step.title}
                  versions={versions}
                  onVersionCreated={handleVersionCreated}
                  onQuotaUpdated={() => onRefreshQuota(execution.executionId)}
                  onClose={() => setOpenOutputStepId(null)}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Steering input */}
      {execution.status !== 'stopped' && execution.status !== 'completed' && (
        <form
          onSubmit={handleSteerSubmit}
          className="flex flex-col gap-2 border-t border-[var(--vizra-border)] bg-[var(--vizra-bg)]/40 px-4 py-3 sm:flex-row sm:px-5"
        >
          <input
            type="text"
            value={steeringNote}
            onChange={(e) => setSteeringNote(e.target.value)}
            placeholder="Steer upcoming steps (major pivots pause for approval)..."
            className="flex-1 min-h-[42px] rounded-lg border border-[var(--vizra-border)] bg-[var(--vizra-surface)] px-3 text-xs text-[var(--vizra-text)] placeholder:text-[var(--vizra-text-muted)] focus:border-[var(--vizra-accent)] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!steeringNote.trim()}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-[var(--vizra-border)] bg-[var(--vizra-surface)] px-3.5 text-xs font-medium text-[var(--vizra-text)] hover:bg-[var(--vizra-surface-hover)] disabled:opacity-45"
          >
            <Send className="h-3.5 w-3.5" />
            <span>Apply note</span>
          </button>
        </form>
      )}

      {errorMsg && (
        <div className="border-t border-[var(--vizra-border)] px-4 py-2.5 text-xs text-[var(--vizra-accent)] sm:px-5">
          {errorMsg}
        </div>
      )}
    </section>
  );
};
