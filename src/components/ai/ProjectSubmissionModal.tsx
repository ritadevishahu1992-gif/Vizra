import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Send, CheckCircle2, AlertCircle, Lock, ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getActiveSupabaseAccessToken } from '../../lib/supabase';
import {
  PendingProjectSubmissionDraft,
  savePendingProjectSubmission,
  clearPendingProjectSubmission,
} from '../../services/pendingProjectSubmission';
import type { Project } from '../../types/ai';

interface ProjectSubmissionModalProps {
  isOpen: boolean;
  initialDraft: PendingProjectSubmissionDraft | null;
  onClose: () => void;
  onSubmitted?: (receipt: { submissionId: string; projectTitle: string; submittedAt: string }) => void;
}

const CATEGORY_OPTIONS: Array<{ value: Project['category']; label: string }> = [
  { value: 'video', label: 'Video Production' },
  { value: 'animation', label: 'Animation & Motion' },
  { value: 'campaign', label: 'Campaign & Launch' },
  { value: 'app', label: 'App / Web Product' },
  { value: 'research', label: 'Research & Strategy' },
  { value: 'writing', label: 'Writing & Editorial' },
  { value: 'general', label: 'General Studio Project' },
];

export const ProjectSubmissionModal: React.FC<ProjectSubmissionModalProps> = ({
  isOpen,
  initialDraft,
  onClose,
  onSubmitted,
}) => {
  const { user, openLoginModal } = useAuth();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<Project['category']>('video');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{
    submissionId: string;
    projectTitle: string;
    submittedAt: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setTitle(initialDraft?.title || '');
    setCategory(initialDraft?.category || 'video');
    setDescription(initialDraft?.description || '');
    setNotes(initialDraft?.notes || '');
    setError(null);
    setReceipt(null);
  }, [isOpen, initialDraft]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const submitToServer = async (payload: {
    sourceProjectId?: string;
    title: string;
    category: Project['category'];
    description: string;
    notes?: string;
  }) => {
    setError(null);
    setIsSubmitting(true);

    try {
      const token = await getActiveSupabaseAccessToken();
      if (!token) {
        savePendingProjectSubmission({
          ...payload,
          returnPath: window.location.pathname || '/ai',
        });
        setIsSubmitting(false);
        openLoginModal({
          reason: 'project_submission',
          initialMode: 'signin',
        });
        return;
      }

      const res = await fetch('/api/projects/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => null);
      if (res.status === 401 || res.status === 403) {
        savePendingProjectSubmission({
          ...payload,
          returnPath: window.location.pathname || '/ai',
        });
        setIsSubmitting(false);
        openLoginModal({
          reason: 'project_submission',
          initialMode: 'signin',
        });
        return;
      }

      if (!res.ok || !data?.success) {
        setError(
          data?.error?.message ||
            'Unable to submit your project right now. Your details are preserved — please try again.'
        );
        setIsSubmitting(false);
        return;
      }

      clearPendingProjectSubmission();
      const confirmed = {
        submissionId: data.submissionId,
        projectTitle: data.projectTitle || payload.title,
        submittedAt: data.submittedAt || new Date().toISOString(),
      };
      setReceipt(confirmed);
      onSubmitted?.(confirmed);
    } catch {
      setError('Network error while submitting your project. Your details are preserved — please retry.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanDescription = description.trim();
    const cleanNotes = notes.trim();

    if (cleanTitle.length < 3) {
      setError('Please enter a project title (at least 3 characters).');
      return;
    }
    if (cleanDescription.length < 10) {
      setError('Please include a brief project description (at least 10 characters).');
      return;
    }

    const draft = {
      sourceProjectId: initialDraft?.sourceProjectId,
      title: cleanTitle,
      category,
      description: cleanDescription,
      notes: cleanNotes || undefined,
    };

    // Always persist draft while authenticating so zero input is lost across sign-in or OAuth redirects
    if (!user || !user.emailVerified) {
      savePendingProjectSubmission({
        ...draft,
        returnPath: window.location.pathname || '/ai',
      });
      openLoginModal({
        reason: 'project_submission',
        initialMode: 'signin',
      });
      return;
    }

    await submitToServer(draft);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[180] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-submission-title"
        className="relative w-full max-w-xl bg-white dark:bg-[#0B0B0F] border border-neutral-200 dark:border-white/[0.1] rounded-2xl shadow-2xl text-neutral-950 dark:text-white overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-neutral-200 dark:border-white/[0.08] flex items-center justify-between gap-3">
          <div>
            <h2
              id="project-submission-title"
              className="font-display text-base sm:text-lg font-semibold tracking-tight text-neutral-950 dark:text-white"
            >
              Submit Project to VIZRA
            </h2>
            <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">
              Review your brief before sending it for studio tracking and management.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full text-neutral-500 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
            aria-label="Close project submission modal"
          >
            <X size={17} />
          </button>
        </div>

        {/* Receipt View */}
        {receipt ? (
          <div className="p-6 sm:p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 size={24} />
            </div>
            <div className="space-y-1.5">
              <h3 className="font-display text-lg font-semibold text-neutral-950 dark:text-white">
                Project Submitted
              </h3>
              <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 max-w-md mx-auto leading-relaxed">
                <span className="font-medium text-neutral-950 dark:text-white">
                  {receipt.projectTitle}
                </span>{' '}
                has been saved under your account for review and management.
              </p>
            </div>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-neutral-100 dark:bg-white/[0.05] border border-neutral-200 dark:border-white/[0.08] font-mono text-[11px] text-neutral-700 dark:text-neutral-300">
              <span>Reference ID:</span>
              <span className="font-semibold text-neutral-950 dark:text-white">
                {receipt.submissionId}
              </span>
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
              >
                Return to Studio
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {!user && (
              <div className="p-3 rounded-xl bg-neutral-100 dark:bg-white/[0.04] border border-neutral-200 dark:border-white/[0.08] flex items-start gap-2.5 text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed">
                <Lock size={14} className="text-[#EB3B2D] shrink-0 mt-0.5" />
                <span>
                  You&apos;re in <strong>Guest Mode</strong>. Your details will be preserved while you sign in or create an account to complete submission.
                </span>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/50 text-xs text-red-800 dark:text-red-200 flex items-start gap-2"
              >
                <AlertCircle size={15} className="text-[#DC2626] dark:text-[#EB3B2D] shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="vizra-project-title"
                className="block text-xs font-medium text-neutral-800 dark:text-neutral-200"
              >
                Project Title
              </label>
              <input
                id="vizra-project-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={160}
                placeholder="e.g., Launch Campaign Film Brief"
                className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-[#14141A] border border-neutral-300 dark:border-white/[0.1] focus:border-[#DC2626] focus:outline-none text-xs sm:text-sm text-neutral-950 dark:text-white"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="vizra-project-category"
                className="block text-xs font-medium text-neutral-800 dark:text-neutral-200"
              >
                Category
              </label>
              <select
                id="vizra-project-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as Project['category'])}
                className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-[#14141A] border border-neutral-300 dark:border-white/[0.1] focus:border-[#DC2626] focus:outline-none text-xs sm:text-sm text-neutral-950 dark:text-white"
              >
                {CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="vizra-project-description"
                className="block text-xs font-medium text-neutral-800 dark:text-neutral-200"
              >
                Project Summary
              </label>
              <textarea
                id="vizra-project-description"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={4000}
                placeholder="Describe your goals, deliverables, and creative direction..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-[#14141A] border border-neutral-300 dark:border-white/[0.1] focus:border-[#DC2626] focus:outline-none text-xs sm:text-sm text-neutral-950 dark:text-white resize-y"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="vizra-project-notes"
                className="block text-xs font-medium text-neutral-800 dark:text-neutral-200"
              >
                Additional Notes <span className="text-neutral-500 font-normal">(optional)</span>
              </label>
              <textarea
                id="vizra-project-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={4000}
                placeholder="Deadlines, references, or review notes..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-[#14141A] border border-neutral-300 dark:border-white/[0.1] focus:border-[#DC2626] focus:outline-none text-xs sm:text-sm text-neutral-950 dark:text-white resize-y"
              />
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-end gap-2.5 border-t border-neutral-200 dark:border-white/[0.06]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-white/[0.12] text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2 rounded-xl bg-[#DC2626] hover:bg-red-700 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                {user ? <Send size={13} /> : <ArrowRight size={13} />}
                <span>
                  {isSubmitting
                    ? 'Submitting…'
                    : user
                    ? 'Send Project'
                    : 'Continue to Submit'}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
};
