import React, { useState, useEffect } from 'react';
import {
  MailCheck,
  RefreshCw,
  Send,
  LogOut,
  ShieldAlert,
  CheckCircle2,
  AlertCircle,
  Clock,
} from 'lucide-react';
import { VizraLogo } from '../VizraLogo';
import { useAuth } from '../../context/AuthContext';

interface VerificationPendingScreenProps {
  /** Render compactly inside LoginModal vs full-page protection overlay */
  embedded?: boolean;
  featureName?: string;
}

export const VerificationPendingScreen: React.FC<VerificationPendingScreenProps> = ({
  embedded = false,
  featureName = 'VIZRA Omnia & Studio Workspace',
}) => {
  const {
    user,
    resendVerificationEmail,
    refreshUserVerificationStatus,
    signOutUser,
    error,
    statusMessage,
  } = useAuth();

  const [cooldownSec, setCooldownSec] = useState<number>(0);
  const [isResending, setIsResending] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [localFeedback, setLocalFeedback] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSec((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSec]);

  const handleResend = async () => {
    if (cooldownSec > 0 || isResending) return;
    setIsResending(true);
    setLocalFeedback(null);
    const res = await resendVerificationEmail();
    setIsResending(false);

    if (res.alreadyVerified) {
      setLocalFeedback({ type: 'success', text: res.message });
      return;
    }

    if (typeof res.retryAfterSec === 'number' && res.retryAfterSec > 0) {
      setCooldownSec(res.retryAfterSec);
    } else if (res.ok) {
      setCooldownSec(60);
    }

    setLocalFeedback({
      type: res.ok ? 'success' : 'error',
      text: res.message,
    });
  };

  const handleRefreshStatus = async () => {
    if (isChecking) return;
    setIsChecking(true);
    setLocalFeedback(null);
    const res = await refreshUserVerificationStatus();
    setIsChecking(false);

    setLocalFeedback({
      type: res.verified ? 'success' : 'info',
      text: res.message,
    });
  };

  const emailDisplay = user?.email || 'your email address';

  const cardContent = (
    <div className="w-full max-w-lg rounded-3xl bg-[#0e0e11] border border-white/[0.1] p-6 sm:p-8 text-white shadow-2xl space-y-6">
      <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
        <div className="flex items-center gap-3">
          <VizraLogo size={26} />
          <div>
            <span className="text-sm font-bold tracking-tight text-white block leading-none">
              VIZRA
            </span>
            <span className="text-[10px] font-mono text-[#eb3b2d] uppercase tracking-wider">
              Verification Required
            </span>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-500/10 border border-amber-500/30 text-[11px] font-mono text-amber-400">
          <Clock size={12} />
          <span>Pending</span>
        </span>
      </div>

      <div className="space-y-2.5">
        <div className="w-11 h-11 rounded-2xl bg-[#eb3b2d]/15 border border-[#eb3b2d]/30 flex items-center justify-center text-[#eb3b2d]">
          <MailCheck size={22} />
        </div>
        <h2 className="text-xl sm:text-2xl font-serif font-normal tracking-tight text-white">
          Verify your email to unlock {featureName}
        </h2>
        <p className="text-xs sm:text-sm text-neutral-400 leading-relaxed">
          We sent a verification link to{' '}
          <span className="text-white font-medium font-mono break-all">{emailDisplay}</span>.
          Open the link in that email to confirm ownership of your address before accessing
          protected workspace features.
        </p>
      </div>

      {(localFeedback || statusMessage || error) && (
        <div
          role={localFeedback?.type === 'error' || error ? 'alert' : 'status'}
          className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
            localFeedback?.type === 'error' || (!localFeedback && error)
              ? 'bg-red-950/40 border-red-800/50 text-red-200'
              : localFeedback?.type === 'success' || (!localFeedback && statusMessage)
              ? 'bg-emerald-950/40 border-emerald-800/50 text-emerald-200'
              : 'bg-amber-950/30 border-amber-700/40 text-amber-200'
          }`}
        >
          {localFeedback?.type === 'error' || (!localFeedback && error) ? (
            <AlertCircle size={15} className="text-[#eb3b2d] shrink-0 mt-0.5" />
          ) : localFeedback?.type === 'success' || (!localFeedback && statusMessage) ? (
            <CheckCircle2 size={15} className="text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <ShieldAlert size={15} className="text-amber-400 shrink-0 mt-0.5" />
          )}
          <span>{localFeedback?.text || error || statusMessage}</span>
        </div>
      )}

      <div className="space-y-3">
        <button
          type="button"
          onClick={handleRefreshStatus}
          disabled={isChecking}
          className="w-full py-3 px-4 rounded-xl bg-[#eb3b2d] hover:bg-[#dc2626] disabled:opacity-60 text-white font-semibold text-xs sm:text-sm transition-colors cursor-pointer flex items-center justify-center gap-2 shadow-sm"
        >
          <RefreshCw size={15} className={isChecking ? 'animate-spin' : ''} />
          <span>{isChecking ? 'Checking Verification…' : "I've Verified — Refresh Access"}</span>
        </button>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleResend}
            disabled={isResending || cooldownSec > 0}
            className="py-2.5 px-3.5 rounded-xl bg-[#16161a] hover:bg-[#1e1e24] border border-white/[0.1] disabled:opacity-50 text-neutral-200 text-xs font-medium transition-colors cursor-pointer flex items-center justify-center gap-2"
          >
            <Send size={13} />
            <span>
              {isResending
                ? 'Sending…'
                : cooldownSec > 0
                ? `Resend in ${cooldownSec}s`
                : 'Resend Verification Email'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => signOutUser()}
            className="py-2.5 px-3.5 rounded-xl bg-[#16161a] hover:bg-[#1e1e24] border border-white/[0.1] text-neutral-300 hover:text-white text-xs font-medium transition-colors cursor-pointer flex items-center justify-center gap-2"
          >
            <LogOut size={13} />
            <span>Sign Out / Switch Account</span>
          </button>
        </div>
      </div>

      <div className="pt-3 border-t border-white/[0.08] text-[11px] text-neutral-500 leading-relaxed">
        Didn&apos;t receive the message? Check your spam/promotions folder or request a new link after the cooldown timer expires.
      </div>
    </div>
  );

  if (embedded) {
    return cardContent;
  }

  return (
    <div className="min-h-screen bg-[#09090b] text-white flex items-center justify-center p-4 sm:p-6">
      {cardContent}
    </div>
  );
};
