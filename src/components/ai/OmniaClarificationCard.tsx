import React, { useState } from 'react';
import { ArrowRight, MessageSquare, X } from 'lucide-react';

interface OmniaClarificationCardProps {
  goal: string;
  reason: string;
  questions: string[];
  onSubmitAnswers: (combinedAnswers: string) => void;
  onRunDirectAnyway: () => void;
  onDismiss: () => void;
  isSubmitting?: boolean;
}

export const OmniaClarificationCard: React.FC<OmniaClarificationCardProps> = ({
  goal,
  reason,
  questions,
  onSubmitAnswers,
  onRunDirectAnyway,
  onDismiss,
  isSubmitting = false,
}) => {
  const safeQuestions = questions.length > 0 ? questions.slice(0, 3) : ['Who is the target audience and what primary format should this produce?'];
  const [answers, setAnswers] = useState<string[]>(() => safeQuestions.map(() => ''));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const compiled = safeQuestions
      .map((q, idx) => {
        const val = (answers[idx] || '').trim();
        return val ? `${q} -> ${val}` : null;
      })
      .filter(Boolean)
      .join('\n');
    if (!compiled) return;
    onSubmitAnswers(compiled);
  };

  const hasAnyAnswer = answers.some((a) => a.trim().length > 0);

  return (
    <div className="my-3 rounded-xl border border-[var(--vizra-border)] bg-[var(--vizra-surface)] p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--vizra-accent)]">
            <MessageSquare className="h-3.5 w-3.5 shrink-0" />
            <span>Quick clarification</span>
          </div>
          <p className="mt-1 text-sm font-medium text-[var(--vizra-text)] break-words">
            {goal}
          </p>
          <p className="mt-0.5 text-xs text-[var(--vizra-text-muted)]">{reason}</p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss clarification card"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--vizra-text-muted)] transition hover:bg-[var(--vizra-surface-hover)] hover:text-[var(--vizra-text)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        {safeQuestions.map((q, idx) => (
          <label key={idx} className="block">
            <span className="block text-xs font-medium text-[var(--vizra-text-secondary)]">
              {idx + 1}. {q}
            </span>
            <input
              type="text"
              value={answers[idx] || ''}
              onChange={(e) =>
                setAnswers((prev) => {
                  const next = [...prev];
                  next[idx] = e.target.value;
                  return next;
                })
              }
              placeholder="Your answer..."
              className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[var(--vizra-border)] bg-[var(--vizra-bg)] px-3 py-2 text-sm text-[var(--vizra-text)] placeholder:text-[var(--vizra-text-muted)] focus:border-[var(--vizra-accent)] focus:outline-none"
            />
          </label>
        ))}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="submit"
            disabled={!hasAnyAnswer || isSubmitting}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--vizra-accent)] px-4 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <span>{isSubmitting ? 'Building plan...' : 'Generate plan'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onRunDirectAnyway}
            disabled={isSubmitting}
            className="inline-flex min-h-[44px] items-center rounded-lg border border-[var(--vizra-border)] px-3.5 text-xs font-medium text-[var(--vizra-text-secondary)] transition hover:bg-[var(--vizra-surface-hover)] hover:text-[var(--vizra-text)]"
          >
            Answer directly instead
          </button>
        </div>
      </form>
    </div>
  );
};
