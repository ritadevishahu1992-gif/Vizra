import React, { useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, ExternalLink, ShieldCheck, AlertTriangle, Globe } from 'lucide-react';
import type { BlogSource } from '../../data/blog/types';
import { toSafeExternalHref } from '../../utils/safeUrl';

export interface SourcePreviewModalProps {
  source: BlogSource | null;
  isOpen: boolean;
  onClose: () => void;
  returnFocusTo?: HTMLElement | null;
}

function extractDomainAndScheme(safeUrl?: string): { domain: string; scheme: string } | null {
  if (!safeUrl) return null;
  try {
    const parsed = new URL(safeUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return {
      domain: parsed.hostname.replace(/^www\./i, ''),
      scheme: parsed.protocol.replace(':', '').toUpperCase(),
    };
  } catch {
    return null;
  }
}

function buildSourceDescription(source: BlogSource): string {
  const parts: string[] = [];
  if (source.authors) parts.push(`Authors: ${source.authors}.`);
  if (source.venue) parts.push(`Publication / Source: ${source.venue}.`);
  if (source.date) parts.push(`Published: ${source.date}.`);
  if (source.verificationNote) parts.push(source.verificationNote);
  if (parts.length === 0) {
    parts.push('Primary technical reference verified for this VIZRA Batch 3 monograph.');
  }
  return parts.join(' ');
}

/**
 * Centered rectangular glassmorphism modal displaying verified source metadata
 * exclusively for Batch 3 monographs (Articles 21–30). Preserves reading scroll
 * position, validates HTTP/HTTPS URLs strictly, and provides full keyboard & ARIA support.
 */
export const SourcePreviewModal: React.FC<SourcePreviewModalProps> = ({
  source,
  isOpen,
  onClose,
  returnFocusTo,
}) => {
  const modalRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const safeHref = useMemo(
    () => (source ? toSafeExternalHref(source.url) : undefined),
    [source]
  );

  const urlMeta = useMemo(() => extractDomainAndScheme(safeHref), [safeHref]);
  const descriptionText = useMemo(
    () => (source ? buildSourceDescription(source) : ''),
    [source]
  );

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current =
      returnFocusTo || (document.activeElement as HTMLElement | null);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      if (closeBtnRef.current) {
        closeBtnRef.current.focus({ preventScroll: true });
      } else {
        modalRef.current?.focus({ preventScroll: true });
      }
    }, 15);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
        return;
      }

      if (event.key === 'Tab' && modalRef.current) {
        const focusables = Array.from(
          modalRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus({ preventScroll: true });
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus({ preventScroll: true });
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown, true);
      document.body.style.overflow = prevOverflow;
      const target = previousFocusRef.current;
      if (target && typeof target.focus === 'function' && target.isConnected) {
        target.focus({ preventScroll: true });
      }
    };
  }, [isOpen, onClose, returnFocusTo]);

  if (typeof document === 'undefined' || !isOpen || !source) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      role="presentation"
    >
      {/* Blurred backdrop (outside-click closes) */}
      <div
        onClick={onClose}
        aria-hidden="true"
        className="fixed inset-0 bg-black/45 dark:bg-black/75 backdrop-blur-md transition-opacity"
      />

      {/* Centered rectangular modal */}
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="vizra-source-modal-title"
        aria-describedby="vizra-source-modal-desc"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-xl rounded-xl bg-white/95 dark:bg-[#111114]/90 backdrop-blur-2xl border border-[#E5E7EB] dark:border-white/[0.12] border-t-2 border-t-[#C81E1E] dark:border-t-[#EB3B2D] shadow-[0_24px_64px_rgba(15,23,42,0.22)] dark:shadow-[0_28px_84px_rgba(0,0,0,0.85)] text-[#1F2328] dark:text-white overflow-hidden focus:outline-none max-h-[88vh] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-5 sm:px-6 pt-5 pb-4 border-b border-[#E5E7EB] dark:border-white/[0.08] bg-[#F8F9FA] dark:bg-white/[0.02]">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-mono uppercase tracking-[0.15em] tabular-nums">
              <span className="text-[#C81E1E] dark:text-[#EB3B2D] font-semibold">
                Source [{String(source.id).padStart(2, '0')}]
              </span>
              {urlMeta && (
                <>
                  <span className="text-[#9CA3AF] dark:text-white/25" aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1.5 text-[#3C4043] dark:text-neutral-300">
                    <Globe size={12} className="text-[#C81E1E] dark:text-[#EB3B2D]" />
                    <span>{urlMeta.domain}</span>
                  </span>
                  <span className="text-[#9CA3AF] dark:text-white/25" aria-hidden="true">·</span>
                  <span className="text-[#5F6368] dark:text-neutral-400">{urlMeta.scheme}</span>
                </>
              )}
            </div>
            <h2
              id="vizra-source-modal-title"
              className="font-display text-base sm:text-lg font-semibold leading-snug text-[#1F2328] dark:text-white [text-wrap:balance]"
            >
              {source.title}
            </h2>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close source preview"
            className="shrink-0 p-2 -mr-1 -mt-1 rounded-lg text-[#5F6368] dark:text-neutral-400 hover:text-[#1F2328] dark:hover:text-white hover:bg-[#E5E7EB]/60 dark:hover:bg-white/[0.08] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E] dark:focus-visible:ring-[#EB3B2D]"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 sm:px-6 py-5 space-y-4 overflow-y-auto">
          {/* Structured description / attribution */}
          <div id="vizra-source-modal-desc" className="space-y-2.5 text-sm leading-relaxed text-[#3C4043] dark:text-neutral-300">
            <p>{descriptionText}</p>
          </div>

          {/* Full Destination URL */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-[0.14em] text-[#5F6368] dark:text-neutral-400">
              <span>Destination URL</span>
              {safeHref ? (
                <span className="inline-flex items-center gap-1 text-[#15803D] dark:text-emerald-400">
                  <ShieldCheck size={12} />
                  <span>Verified Protocol</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[#C81E1E] dark:text-[#EB3B2D]">
                  <AlertTriangle size={12} />
                  <span>Unsafe Protocol Blocked</span>
                </span>
              )}
            </div>
            <div className="p-3 rounded-lg bg-[#F8F9FA] dark:bg-[#09090b]/90 border border-[#E5E7EB] dark:border-white/[0.09] font-mono text-xs text-[#1F2328] dark:text-neutral-200 break-all select-all leading-relaxed">
              {safeHref || source.url}
            </div>
          </div>

          {!safeHref && (
            <div className="p-3 rounded-lg bg-[#FEF2F2] dark:bg-[#EB3B2D]/10 border border-[#FECACA] dark:border-[#EB3B2D]/30 text-xs text-[#991B1B] dark:text-red-200 leading-relaxed">
              Navigation disabled: VIZRA Source Preview permits HTTP and HTTPS destinations only.
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-4 border-t border-[#E5E7EB] dark:border-white/[0.08] bg-[#F8F9FA] dark:bg-[#0a0a0d]/85 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-white/[0.12] bg-white dark:bg-white/[0.04] hover:bg-[#F3F4F6] dark:hover:bg-white/[0.09] text-xs font-mono uppercase tracking-[0.12em] text-[#3C4043] dark:text-neutral-300 hover:text-[#1F2328] dark:hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E] dark:focus-visible:ring-[#EB3B2D]"
          >
            Close
          </button>

          {safeHref ? (
            <a
              href={safeHref}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#C81E1E] hover:bg-[#B91C1C] dark:bg-[#EB3B2D] dark:hover:bg-[#d63225] text-white font-display font-semibold text-xs sm:text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E] dark:focus-visible:ring-white"
            >
              <span>Open Source</span>
              <ExternalLink size={14} />
            </a>
          ) : (
            <button
              type="button"
              disabled
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#E5E7EB] dark:bg-neutral-800 text-[#9CA3AF] dark:text-neutral-500 font-display font-semibold text-xs sm:text-sm cursor-not-allowed"
            >
              <span>Open Source</span>
              <ExternalLink size={14} />
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
