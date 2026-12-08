import React, { useState } from 'react';
import { X, ChevronRight, LogIn, RefreshCw, AlertTriangle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSystemStatus } from '../../context/SystemStatusContext';

interface DemoBannerProps {
  onOpenSettings?: () => void;
}

export const DemoBanner: React.FC<DemoBannerProps> = ({ onOpenSettings }) => {
  const { user, openLoginModal } = useAuth();
  const { availability, availabilityLabel, details, isChecking, refresh } = useSystemStatus();
  const [dismissed, setDismissed] = useState(false);

  const isServiceInterrupted =
    availability === 'unavailable' ||
    availability === 'maintenance' ||
    availability === 'degraded' ||
    availability === 'offline';

  // Always show an honest status notice if the AI backend is degraded/unavailable/offline;
  // otherwise show a subtle guest-sign-in bar only to signed-out visitors.
  if (!isServiceInterrupted && (user || dismissed)) return null;

  if (isServiceInterrupted) {
    const isCritical =
      availability === 'unavailable' ||
      availability === 'maintenance' ||
      availability === 'offline';
    return (
      <div
        role="status"
        aria-live="polite"
        className={`border-b px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] select-none ${
          isCritical
            ? 'bg-red-50 dark:bg-red-950/35 border-red-200 dark:border-red-500/30 text-red-900 dark:text-red-200'
            : 'bg-amber-50 dark:bg-amber-950/35 border-amber-200 dark:border-amber-500/30 text-amber-900 dark:text-amber-200'
        }`}
      >
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
          <AlertTriangle size={12} className="shrink-0" aria-hidden="true" />
          <span className="font-semibold">Omnia Status · {availabilityLabel}:</span>
          <span className="opacity-90">{details.reason}</span>
        </div>

        <button
          type="button"
          onClick={() => void refresh()}
          disabled={isChecking}
          className="inline-flex items-center gap-1 font-semibold hover:underline cursor-pointer whitespace-nowrap disabled:opacity-50"
        >
          <RefreshCw size={11} className={isChecking ? 'animate-spin' : ''} />
          <span>{isChecking ? 'Checking...' : 'Check Again'}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="bg-neutral-100 dark:bg-neutral-950 border-b border-neutral-200 dark:border-neutral-900 px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] select-none text-neutral-700 dark:text-neutral-400">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />
        <span className="font-semibold text-neutral-950 dark:text-neutral-200">Guest Session:</span>
        <span>
          Explore Omnia right away, or sign in to save your chat history, projects, and monthly usage allowance.
        </span>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => openLoginModal()}
          className="text-[#EB3B2D] hover:text-neutral-950 dark:hover:text-white flex items-center gap-1 font-semibold transition-colors whitespace-nowrap cursor-pointer"
        >
          <LogIn size={12} />
          <span>Sign In</span>
        </button>
        {onOpenSettings && (
          <button
            type="button"
            onClick={onOpenSettings}
            className="text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white flex items-center gap-1 cursor-pointer font-medium"
          >
            <span>Settings</span>
            <ChevronRight size={12} />
          </button>
        )}
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="p-0.5 text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-300 transition-colors cursor-pointer"
          title="Dismiss banner"
          aria-label="Dismiss guest session banner"
        >
          <X size={13} />
        </button>
      </div>
    </div>
  );
};
