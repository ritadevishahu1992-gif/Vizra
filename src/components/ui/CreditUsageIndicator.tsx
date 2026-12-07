import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Zap,
  Sparkles,
  ArrowUpRight,
  AlertTriangle,
  RefreshCw,
  CheckCircle2,
  Layers,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getActiveSupabaseAccessToken } from '../../lib/supabase';

export type CreditIndicatorVariant = 'header' | 'sidebar' | 'rail';

export interface CreditUsageState {
  used: number;
  limit: number;
  remaining: number;
  percentRemaining: number;
  percentUsed: number;
  planId: 'starter' | 'pro' | 'studio';
  planName: string;
  isLow: boolean;
  isExhausted: boolean;
}

export interface CreditUsageIndicatorProps {
  /** Placement layout: 'header' (compact pill + popover), 'sidebar' (expanded card), or 'rail' (collapsed icon rail) */
  variant?: CreditIndicatorVariant;
  /** Optional explicit override for used credits */
  usedOverride?: number;
  /** Optional explicit override for total credit limit */
  limitOverride?: number;
  /** Optional explicit override for plan name */
  planNameOverride?: string;
  /** Optional className */
  className?: string;
}

const CREDITS_USED_STORAGE_KEY = 'vizra_ai_credits_used_v1';
const PLAN_STORAGE_KEY = 'vizra_active_plan_v1';
export const CREDITS_EVENT_NAME = 'vizra:credits-updated';

const PLAN_LIMITS: Record<'starter' | 'pro' | 'studio', { name: string; limit: number }> = {
  starter: { name: 'Creator Free', limit: 60 },
  pro: { name: 'Omnia Pro', limit: 240 },
  studio: { name: 'VIZRA Studio', limit: 1000 },
};

/**
 * Smoothly interpolates a numeric value up or down whenever targetValue changes.
 * Respects `prefers-reduced-motion` and returns both the current animated integer
 * and the active transition direction ('up' | 'down' | 'idle').
 */
export function useAnimatedNumber(
  targetValue: number,
  durationMs: number = 680
): { displayValue: number; direction: 'up' | 'down' | 'idle'; delta: number } {
  const prefersReducedMotion = useReducedMotion();
  const [displayValue, setDisplayValue] = useState<number>(targetValue);
  const [direction, setDirection] = useState<'up' | 'down' | 'idle'>('idle');
  const [delta, setDelta] = useState<number>(0);
  const currentRef = useRef<number>(targetValue);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const startVal = currentRef.current;
    const diff = targetValue - startVal;
    if (diff === 0) return;

    setDelta(diff);
    setDirection(diff > 0 ? 'up' : 'down');

    if (prefersReducedMotion || durationMs <= 0) {
      currentRef.current = targetValue;
      setDisplayValue(targetValue);
      const resetTimer = window.setTimeout(() => setDirection('idle'), 300);
      return () => window.clearTimeout(resetTimer);
    }

    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      // Cubic ease-out for crisp deceleration
      const eased = 1 - Math.pow(1 - progress, 3);
      const nextVal = Math.round(startVal + diff * eased);
      currentRef.current = nextVal;
      setDisplayValue(nextVal);

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        currentRef.current = targetValue;
        setDisplayValue(targetValue);
        window.setTimeout(() => setDirection('idle'), 450);
      }
    };

    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(step);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [targetValue, durationMs, prefersReducedMotion]);

  return { displayValue, direction, delta };
}

/**
 * Requests mounted credit indicators and analytics dashboards to refresh their
 * read-only balance from the authoritative `/api/credits/usage` backend endpoint.
 */
export function requestCreditBalanceRefresh(): void {
  try {
    window.dispatchEvent(
      new CustomEvent(CREDITS_EVENT_NAME, { detail: { refresh: true } })
    );
  } catch {
    // Ignore dispatch error in non-DOM environments
  }
}

export function getStoredCreditState(
  usedOverride?: number,
  limitOverride?: number,
  planNameOverride?: string
): CreditUsageState {
  let planId: 'starter' | 'pro' | 'studio' = 'starter';
  try {
    const savedPlan = localStorage.getItem(PLAN_STORAGE_KEY);
    if (savedPlan === 'pro' || savedPlan === 'studio' || savedPlan === 'starter') {
      planId = savedPlan;
    }
  } catch {
    // Ignore storage error
  }

  let storedUsed = 0;
  try {
    const rawUsed = localStorage.getItem(CREDITS_USED_STORAGE_KEY);
    if (rawUsed !== null) {
      const parsed = parseInt(rawUsed, 10);
      if (Number.isFinite(parsed) && parsed >= 0) {
        storedUsed = parsed;
      }
    }
  } catch {
    // Ignore storage error
  }

  const planMeta = PLAN_LIMITS[planId];
  const limit =
    typeof limitOverride === 'number' && limitOverride > 0
      ? limitOverride
      : planMeta.limit;
  const used =
    typeof usedOverride === 'number' && usedOverride >= 0
      ? usedOverride
      : storedUsed;
  const planName = planNameOverride || planMeta.name;

  const remaining = Math.max(0, limit - used);
  const percentRemaining = Math.max(
    0,
    Math.min(100, Math.round((remaining / Math.max(limit, 1)) * 100))
  );
  const percentUsed = Math.max(0, Math.min(100, 100 - percentRemaining));
  const isExhausted = remaining === 0;
  const isLow = !isExhausted && percentRemaining <= 25;

  return {
    used,
    limit,
    remaining,
    percentRemaining,
    percentUsed,
    planId,
    planName,
    isLow,
    isExhausted,
  };
}

/**
 * VIZRA Credit Usage Indicator
 * Displays the user's remaining AI generation credits in the header or sidebar
 * with smooth numerical count-up/count-down animations when updated via the backend,
 * and links directly to the pricing section (/#pricing) to upgrade when needed.
 */
export const CreditUsageIndicator: React.FC<CreditUsageIndicatorProps> = ({
  variant = 'header',
  usedOverride,
  limitOverride,
  planNameOverride,
  className = '',
}) => {
  const navigate = useNavigate();
  const { user, openLoginModal } = useAuth();
  const [state, setState] = useState<CreditUsageState>(() =>
    getStoredCreditState(usedOverride, limitOverride, planNameOverride)
  );
  const [isOpen, setIsOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Smoothly animated numerical counters
  const {
    displayValue: animatedRemaining,
    direction: remainingDirection,
    delta: remainingDelta,
  } = useAnimatedNumber(state.remaining, 680);
  const { displayValue: animatedUsed } = useAnimatedNumber(state.used, 680);
  const { displayValue: animatedLimit } = useAnimatedNumber(state.limit, 680);
  const { displayValue: animatedPercent } = useAnimatedNumber(
    state.percentRemaining,
    680
  );

  const syncWithBackendCredits = useCallback(async () => {
    if (!user) {
      return;
    }
    setIsSyncing(true);
    try {
      const accessToken = await getActiveSupabaseAccessToken().catch(() => null);
      if (!accessToken) {
        return;
      }
      const res = await fetch('/api/credits/usage', {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });
      if (res.ok) {
        const data = await res.json();
        const serverUsed = Number(data?.balance?.used);
        const serverLimit = Number(data?.balance?.limit);
        if (
          data?.authenticated === true &&
          Number.isFinite(serverUsed) &&
          serverUsed >= 0 &&
          Number.isFinite(serverLimit) &&
          serverLimit > 0
        ) {
          try {
            localStorage.setItem(CREDITS_USED_STORAGE_KEY, String(serverUsed));
            if (
              data?.balance?.planId === 'starter' ||
              data?.balance?.planId === 'pro' ||
              data?.balance?.planId === 'studio'
            ) {
              localStorage.setItem(PLAN_STORAGE_KEY, data.balance.planId);
            }
            window.dispatchEvent(
              new CustomEvent(CREDITS_EVENT_NAME, { detail: data })
            );
          } catch {
            // Ignore
          }
        }
      }
    } catch {
      // Non-fatal fallback
    } finally {
      setState(getStoredCreditState(usedOverride, limitOverride, planNameOverride));
      window.setTimeout(() => setIsSyncing(false), 260);
    }
  }, [user, usedOverride, limitOverride, planNameOverride]);

  useEffect(() => {
    setState(getStoredCreditState(usedOverride, limitOverride, planNameOverride));
  }, [usedOverride, limitOverride, planNameOverride]);

  // Initial backend sync on mount / auth transition
  useEffect(() => {
    if (user) {
      syncWithBackendCredits();
    }
  }, [user, syncWithBackendCredits]);

  useEffect(() => {
    const handleUpdate = (e: Event) => {
      const custom = e as CustomEvent;
      if (custom.detail?.refresh) {
        syncWithBackendCredits();
        return;
      }
      setState(getStoredCreditState(usedOverride, limitOverride, planNameOverride));
    };
    window.addEventListener(CREDITS_EVENT_NAME, handleUpdate);
    window.addEventListener('storage', handleUpdate);
    return () => {
      window.removeEventListener(CREDITS_EVENT_NAME, handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, [syncWithBackendCredits, usedOverride, limitOverride, planNameOverride]);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const handleNavigateToPricing = () => {
    setIsOpen(false);
    navigate('/pricing');
  };

  const barColorClass = state.isExhausted
    ? 'bg-[#DC2626]'
    : state.isLow
    ? 'bg-amber-500'
    : 'bg-[#DC2626]';

  const statusTextColor = state.isExhausted
    ? 'text-[#EB3B2D]'
    : state.isLow
    ? 'text-amber-400'
    : 'text-emerald-400';

  const numberHighlightClass =
    remainingDirection === 'up'
      ? 'text-emerald-400 scale-105'
      : remainingDirection === 'down'
      ? 'text-[#EB3B2D] scale-105'
      : 'text-white scale-100';

  const handleNavigateToSignIn = () => {
    setIsOpen(false);
    openLoginModal();
  };

  if (!user) {
    if (variant === 'rail') {
      return (
        <button
          type="button"
          onClick={handleNavigateToSignIn}
          className={`group flex flex-col items-center justify-center w-11 py-1.5 rounded-xl bg-white hover:bg-neutral-100 dark:bg-[#111111] dark:hover:bg-[#171717] border border-neutral-200 dark:border-white/[0.08] hover:border-[#DC2626]/50 transition-all cursor-pointer select-none ${className}`}
          title="Guest Session — Sign in to save history and track monthly usage"
          aria-label="Guest Session. Sign in to save workspace history"
        >
          <Zap size={14} className="text-[#EB3B2D]" />
          <span className="text-[8px] font-mono font-semibold text-neutral-700 group-hover:text-neutral-950 dark:text-neutral-300 dark:group-hover:text-white mt-0.5">
            Sign in
          </span>
        </button>
      );
    }

    if (variant === 'sidebar') {
      return (
        <div
          className={`p-3 rounded-xl bg-white dark:bg-[#090909] border border-neutral-200 dark:border-white/[0.08] space-y-2 select-none ${className}`}
          role="region"
          aria-label="Guest Account Status"
        >
          <div className="flex items-center justify-between text-[11px]">
            <div className="flex items-center gap-1.5 font-semibold text-neutral-950 dark:text-white">
              <Zap size={12} className="text-[#EB3B2D] shrink-0" />
              <span>Guest Access</span>
            </div>
            <span className="font-mono text-[10px] text-neutral-500 dark:text-neutral-400">Free Plan</span>
          </div>
          <p className="text-[10px] text-neutral-600 dark:text-neutral-400 leading-relaxed">
            Sign in to save your chats across devices, organize creative projects, and track your free monthly usage.
          </p>
          <button
            type="button"
            onClick={handleNavigateToSignIn}
            className="w-full py-1.5 px-2.5 rounded-lg bg-[#DC2626] hover:bg-red-700 text-white font-semibold text-[11px] transition-colors flex items-center justify-center gap-1 cursor-pointer"
          >
            <span>Sign In / Create Account</span>
            <ArrowUpRight size={11} />
          </button>
        </div>
      );
    }

    return (
      <button
        type="button"
        onClick={handleNavigateToSignIn}
        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border bg-neutral-100 hover:bg-neutral-200/80 border-neutral-200 text-neutral-800 hover:text-neutral-950 dark:bg-[#111111] dark:hover:bg-[#171717] dark:border-white/[0.09] dark:text-neutral-200 dark:hover:text-white text-xs transition-all cursor-pointer select-none ${className}`}
        title="Sign in to save chat history and track monthly usage"
      >
        <Zap size={13} className="text-[#EB3B2D] shrink-0" />
        <span className="font-mono text-[11px] font-semibold whitespace-nowrap">
          Free · Sign in
        </span>
      </button>
    );
  }

  // ---------------------------------------------------------------------------
  // VARIANT 1: COLLAPSED ICON RAIL (60px / 68px width)
  // ---------------------------------------------------------------------------
  if (variant === 'rail') {
    return (
      <button
        type="button"
        onClick={handleNavigateToPricing}
        className={`group flex flex-col items-center justify-center w-11 py-1.5 rounded-xl bg-[#111111] hover:bg-[#171717] border border-white/[0.08] hover:border-[#DC2626]/50 transition-all cursor-pointer select-none ${className}`}
        title={`${state.remaining} of ${state.limit} AI generation credits remaining (${state.planName}) — Click to upgrade`}
        aria-label={`${state.remaining} AI credits remaining. Upgrade plan`}
      >
        <Zap
          size={14}
          className={
            state.isExhausted || state.isLow
              ? 'text-[#EB3B2D] animate-pulse'
              : 'text-[#EB3B2D]'
          }
        />
        <span
          className={`text-[9px] font-mono font-semibold tabular-nums transition-all duration-200 mt-0.5 ${
            remainingDirection === 'up'
              ? 'text-emerald-400'
              : remainingDirection === 'down'
              ? 'text-[#EB3B2D]'
              : 'text-neutral-300 group-hover:text-white'
          }`}
        >
          {animatedRemaining}
        </span>
      </button>
    );
  }

  // ---------------------------------------------------------------------------
  // VARIANT 2: EXPANDED SIDEBAR CARD
  // ---------------------------------------------------------------------------
  if (variant === 'sidebar') {
    return (
      <div
        className={`p-3 rounded-xl bg-[#090909] border border-white/[0.08] space-y-2 select-none ${className}`}
        role="region"
        aria-label="AI Generation Credit Usage"
      >
        <div className="flex items-center justify-between text-[11px]">
          <div className="flex items-center gap-1.5 font-semibold text-white">
            <Zap size={12} className="text-[#EB3B2D] shrink-0" />
            <span>AI Credits</span>
            <AnimatePresence>
              {remainingDirection !== 'idle' && remainingDelta !== 0 && (
                <motion.span
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  className={`text-[9px] font-mono px-1 py-0.2 rounded ${
                    remainingDirection === 'up'
                      ? 'bg-emerald-950/70 text-emerald-400 border border-emerald-800/50'
                      : 'bg-red-950/70 text-[#EB3B2D] border border-red-800/50'
                  }`}
                >
                  {remainingDelta > 0 ? `+${remainingDelta}` : remainingDelta}
                </motion.span>
              )}
            </AnimatePresence>
          </div>
          <span className="font-mono text-[10px] text-neutral-300 tabular-nums">
            <strong
              className={`inline-block transition-all duration-200 ${numberHighlightClass}`}
            >
              {animatedRemaining}
            </strong>{' '}
            / {animatedLimit} left
          </span>
        </div>

        {/* Smooth Spring Remaining / Used Progress Bar */}
        <div
          className="w-full h-1.5 rounded-full bg-neutral-900 overflow-hidden"
          role="progressbar"
          aria-valuenow={state.remaining}
          aria-valuemin={0}
          aria-valuemax={state.limit}
          aria-label="Remaining AI generation credits"
        >
          <motion.div
            initial={false}
            animate={{ width: `${Math.max(6, state.percentRemaining)}%` }}
            transition={{ type: 'spring', stiffness: 140, damping: 22 }}
            className={`h-full ${barColorClass} rounded-full`}
          />
        </div>

        {/* Low / Exhausted Warning Callout */}
        {(state.isLow || state.isExhausted) && (
          <div className="flex items-center gap-1.5 text-[10px] text-amber-300 bg-amber-950/30 border border-amber-800/40 rounded-lg px-2 py-1">
            <AlertTriangle size={11} className="text-amber-400 shrink-0" />
            <span className="truncate">
              {state.isExhausted
                ? 'Credits depleted — upgrade for priority compute'
                : `Low credit balance (${animatedRemaining} remaining)`}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between text-[10px] font-mono pt-0.5">
          <span className="text-neutral-500 truncate">Tier: {state.planName}</span>
          <button
            type="button"
            onClick={handleNavigateToPricing}
            className="text-[#EB3B2D] hover:text-white font-semibold flex items-center gap-0.5 transition-colors cursor-pointer shrink-0"
          >
            <span>{state.planId === 'studio' ? 'Manage Plan' : 'Upgrade'}</span>
            <ArrowUpRight size={10} />
          </button>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // VARIANT 3: COMPACT HEADER PILL WITH INTERACTIVE POPOVER
  // ---------------------------------------------------------------------------
  return (
    <div ref={containerRef} className={`relative select-none ${className}`}>
      <button
        type="button"
        onClick={() => {
          setIsOpen((prev) => !prev);
          if (!isOpen) syncWithBackendCredits();
        }}
        className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-xs transition-all cursor-pointer ${
          state.isExhausted
            ? 'bg-red-950/40 border-[#DC2626]/60 text-white'
            : state.isLow
            ? 'bg-amber-950/30 border-amber-700/50 text-white'
            : 'bg-[#111111] hover:bg-[#171717] border-white/[0.09] text-neutral-200 hover:text-white'
        }`}
        aria-expanded={isOpen}
        aria-label={`AI Credits: ${state.remaining} of ${state.limit} remaining`}
        title="Inspect AI generation credits & upgrade options"
      >
        <Zap
          size={13}
          className={
            state.isExhausted || state.isLow
              ? 'text-[#EB3B2D] animate-pulse shrink-0'
              : 'text-[#EB3B2D] shrink-0'
          }
        />
        <span className="font-mono text-[11px] font-semibold whitespace-nowrap tabular-nums">
          <span
            className={`inline-block transition-all duration-200 ${numberHighlightClass}`}
          >
            {animatedRemaining}
          </span>
          <span className="text-neutral-500 font-normal hidden sm:inline">
            /{animatedLimit}
          </span>
        </span>
        <span className="hidden lg:inline text-[11px] text-neutral-400">
          Credits
        </span>

        {/* Mini visual progress pill on desktop */}
        <div className="hidden md:block w-10 h-1.5 rounded-full bg-neutral-900 overflow-hidden shrink-0">
          <motion.div
            initial={false}
            animate={{ width: `${Math.max(8, state.percentRemaining)}%` }}
            transition={{ type: 'spring', stiffness: 140, damping: 22 }}
            className={`h-full ${barColorClass} rounded-full`}
          />
        </div>
      </button>

      {/* Detailed Credit Breakdown & Upgrade Popover */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="absolute right-0 mt-2 w-80 rounded-2xl bg-[#111111] border border-white/[0.1] shadow-2xl p-4 z-50 text-white space-y-3.5"
          >
            {/* Popover Header */}
            <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-white/[0.06]">
              <div>
                <div className="flex items-center gap-1.5">
                  <Sparkles size={13} className="text-[#EB3B2D]" />
                  <h4 className="text-xs font-semibold text-white tracking-tight">
                    AI Generation Credits
                  </h4>
                </div>
                <span className="text-[10px] font-mono text-neutral-400 block mt-0.5">
                  Active Plan: {state.planName}
                </span>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={syncWithBackendCredits}
                  className="p-1.5 rounded-lg bg-[#171717] hover:bg-neutral-800 border border-white/[0.07] text-neutral-400 hover:text-white transition-colors cursor-pointer"
                  title="Sync live usage telemetry from backend"
                  aria-label="Sync credit usage"
                >
                  <RefreshCw
                    size={12}
                    className={isSyncing ? 'animate-spin text-[#EB3B2D]' : ''}
                  />
                </button>
              </div>
            </div>

            {/* Primary Remaining Balance Readout */}
            <div className="p-3 rounded-xl bg-[#090909] border border-white/[0.07] space-y-2">
              <div className="flex items-baseline justify-between">
                <div className="tabular-nums">
                  <span
                    className={`text-2xl font-bold tracking-tight inline-block transition-all duration-200 ${numberHighlightClass}`}
                  >
                    {animatedRemaining}
                  </span>
                  <span className="text-xs font-mono text-neutral-400 ml-1.5">
                    / {animatedLimit} remaining
                  </span>
                </div>
                <span
                  className={`text-[10px] font-mono font-semibold tabular-nums ${statusTextColor}`}
                >
                  {animatedPercent}% available
                </span>
              </div>

              <div className="w-full h-2 rounded-full bg-neutral-900 overflow-hidden">
                <motion.div
                  initial={false}
                  animate={{ width: `${Math.max(4, state.percentRemaining)}%` }}
                  transition={{ type: 'spring', stiffness: 140, damping: 22 }}
                  className={`h-full ${barColorClass} rounded-full`}
                />
              </div>

              <div className="flex items-center justify-between text-[10px] font-mono text-neutral-500 tabular-nums">
                <span>Used this cycle: {animatedUsed} credits</span>
                <span className="flex items-center gap-1 text-neutral-400">
                  <CheckCircle2 size={10} className="text-emerald-400" />
                  Auto-renews
                </span>
              </div>
            </div>

            {/* Credit Allocation Breakdown */}
            <div className="space-y-1.5 text-[11px]">
              <div className="flex items-center justify-between text-neutral-400">
                <span className="flex items-center gap-1.5">
                  <Layers size={11} className="text-[#EB3B2D]" />
                  Omnia Reasoning & Web Grounding
                </span>
                <span className="font-mono text-neutral-300">1 credit / turn</span>
              </div>
              <div className="flex items-center justify-between text-neutral-400">
                <span className="flex items-center gap-1.5">
                  <Sparkles size={11} className="text-[#EB3B2D]" />
                  Visual & Lyria 3 Audio Synthesis
                </span>
                <span className="font-mono text-neutral-300">Included</span>
              </div>
            </div>

            {/* Upgrade Call to Action linking to /#pricing */}
            <div className="pt-2 border-t border-white/[0.06] space-y-2">
              <button
                type="button"
                onClick={handleNavigateToPricing}
                className="w-full py-2.5 px-3.5 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
              >
                <Zap size={13} />
                <span>
                  {state.planId === 'starter'
                    ? 'Need more credits? Upgrade to Pro'
                    : 'View Pricing & Upgrade Options'}
                </span>
                <ArrowUpRight size={13} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
