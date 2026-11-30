import React, { useEffect, useState, useMemo } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import {
  CheckCircle2,
  AlertCircle,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  RefreshCw,
  ShieldCheck,
  KeyRound,
} from 'lucide-react';
import { VizraLogo } from '../components/VizraLogo';
import {
  auth,
  applyActionCode,
  checkActionCode,
  verifyPasswordResetCode,
  confirmPasswordReset,
  reload,
} from '../lib/firebase';
import {
  supabase,
  formatSupabaseAuthError,
  supabaseUpdatePassword,
} from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

type ActionPhase =
  | 'validating'
  | 'verify_success'
  | 'reset_form'
  | 'reset_submitting'
  | 'reset_success'
  | 'error';

function resolveSafeInternalContinuePath(rawContinueUrl: string | null): string {
  if (!rawContinueUrl) return '/ai';
  try {
    const trimmed = rawContinueUrl.trim();
    if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
      return trimmed;
    }
    const parsed = new URL(trimmed);
    if (typeof window !== 'undefined' && parsed.origin === window.location.origin) {
      return `${parsed.pathname}${parsed.search}${parsed.hash}` || '/ai';
    }
  } catch {
    // Ignore malformed continueUrl
  }
  return '/ai';
}

function classifyFirebaseActionError(err: any): {
  title: string;
  message: string;
} {
  const code = String(err?.code || '').toLowerCase();
  if (code.includes('expired-action-code')) {
    return {
      title: 'Verification or reset link expired',
      message:
        'This action link has expired for your security. Please request a fresh verification or password reset email from VIZRA.',
    };
  }
  if (code.includes('invalid-action-code')) {
    return {
      title: 'Link already used or invalid',
      message:
        'This link has already been consumed or is malformed. If you already verified your email, refresh your session or sign in directly.',
    };
  }
  if (code.includes('user-disabled')) {
    return {
      title: 'Account unavailable',
      message: 'This account has been disabled. Contact VIZRA support for assistance.',
    };
  }
  if (code.includes('weak-password')) {
    return {
      title: 'Password does not meet security requirements',
      message: 'Choose a stronger password with at least 8 characters, numbers, and symbols.',
    };
  }
  return {
    title: 'Action could not be completed',
    message:
      err?.message ||
      'Unable to validate this security link. Please request a new email and try again.',
  };
}

export const AuthActionPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, refreshUserVerificationStatus, openLoginModal } = useAuth();

  const mode = searchParams.get('mode') || '';
  const oobCode = searchParams.get('oobCode') || '';
  const providerParam = searchParams.get('provider') || '';
  const supabaseCode = searchParams.get('code') || '';
  const supabaseTokenHash = searchParams.get('token_hash') || '';
  const supabaseType = searchParams.get('type') || '';
  const safeContinuePath = useMemo(
    () => resolveSafeInternalContinuePath(searchParams.get('continueUrl')),
    [searchParams]
  );

  const [actionProvider, setActionProvider] = useState<'firebase' | 'supabase'>('firebase');
  const [phase, setPhase] = useState<ActionPhase>('validating');
  const [statusTitle, setStatusTitle] = useState('Validating security link…');
  const [statusDetail, setStatusDetail] = useState(
    'Verifying your authentication link with VIZRA servers.'
  );
  const [targetEmail, setTargetEmail] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmedSessionVerified, setConfirmedSessionVerified] = useState(false);

  const passwordMetrics = useMemo(() => {
    const hasLength = newPassword.length >= 8;
    const hasUpper = /[A-Z]/.test(newPassword);
    const hasNumber = /[0-9]/.test(newPassword);
    const hasSymbol = /[^A-Za-z0-9]/.test(newPassword);
    const score = [hasLength, hasUpper, hasNumber, hasSymbol].filter(Boolean).length;
    return { score, hasLength };
  }, [newPassword]);

  useEffect(() => {
    let cancelled = false;

    const processActionLink = async () => {
      const hashParams =
        typeof window !== 'undefined' && window.location.hash
          ? new URLSearchParams(window.location.hash.replace(/^#/, ''))
          : null;
      const hashType = hashParams?.get('type') || '';
      const hashAccessToken = hashParams?.get('access_token') || '';
      const hashError = hashParams?.get('error_description') || hashParams?.get('error') || '';
      const queryError = searchParams.get('error_description') || searchParams.get('error') || '';

      const isSupabaseCallback =
        providerParam === 'supabase' ||
        Boolean(supabaseCode) ||
        Boolean(supabaseTokenHash) ||
        Boolean(hashAccessToken) ||
        Boolean(hashType);

      if (isSupabaseCallback && !oobCode) {
        setActionProvider('supabase');

        if (!supabase) {
          if (cancelled) return;
          setPhase('error');
          setStatusTitle('Supabase authentication not configured');
          setStatusDetail(
            'Supabase client credentials are not configured in this environment.'
          );
          return;
        }

        if (hashError || queryError) {
          if (cancelled) return;
          setPhase('error');
          setStatusTitle('Verification or reset link expired');
          setStatusDetail(formatSupabaseAuthError(hashError || queryError));
          return;
        }

        try {
          let activeUserEmail: string | null = null;
          let resolvedSessionActive = false;

          if (supabaseCode) {
            const { data, error } = await supabase.auth.exchangeCodeForSession(supabaseCode);
            if (error) throw error;
            activeUserEmail = data.user?.email ?? data.session?.user?.email ?? null;
            resolvedSessionActive = Boolean(data.session);
          } else if (supabaseTokenHash && supabaseType) {
            const validOtpType =
              supabaseType === 'recovery' ||
              supabaseType === 'signup' ||
              supabaseType === 'email' ||
              supabaseType === 'email_change'
                ? supabaseType
                : 'email';
            const { data, error } = await supabase.auth.verifyOtp({
              token_hash: supabaseTokenHash,
              type: validOtpType,
            });
            if (error) throw error;
            activeUserEmail = data.user?.email ?? data.session?.user?.email ?? null;
            resolvedSessionActive = Boolean(data.session);
          } else {
            const { data, error } = await supabase.auth.getSession();
            if (error) throw error;
            activeUserEmail = data.session?.user?.email ?? null;
            resolvedSessionActive = Boolean(data.session);
          }

          if (cancelled) return;
          if (activeUserEmail) {
            setTargetEmail(activeUserEmail);
          }

          const isRecovery =
            mode === 'recovery' ||
            mode === 'resetPassword' ||
            supabaseType === 'recovery' ||
            hashType === 'recovery';

          if (isRecovery) {
            if (!resolvedSessionActive) {
              setPhase('error');
              setStatusTitle('Password reset session expired');
              setStatusDetail(
                'This recovery link has expired or was already used. Request a new password reset email from VIZRA.'
              );
              return;
            }
            setPhase('reset_form');
            setStatusTitle('Set a new VIZRA password');
            setStatusDetail(
              activeUserEmail
                ? `Choose a strong new password for ${activeUserEmail}.`
                : 'Choose a strong new password for your VIZRA account.'
            );
            return;
          }

          setConfirmedSessionVerified(resolvedSessionActive);
          setPhase('verify_success');
          setStatusTitle('Email address verified');
          setStatusDetail(
            resolvedSessionActive
              ? 'Your VIZRA account is verified and unlocked. You can continue straight into the studio.'
              : 'Your email address has been confirmed. Sign in to VIZRA to continue.'
          );
          return;
        } catch (err) {
          if (cancelled) return;
          setPhase('error');
          setStatusTitle('Action could not be completed');
          setStatusDetail(formatSupabaseAuthError(err));
          return;
        }
      }

      // Existing Firebase Auth action handler (preserved intact)
      setActionProvider('firebase');
      if (!mode || !oobCode) {
        if (cancelled) return;
        setPhase('error');
        setStatusTitle('Invalid or incomplete security link');
        setStatusDetail(
          'This URL is missing required verification parameters. Request a new link from VIZRA.'
        );
        return;
      }

      if (mode === 'verifyEmail' || mode === 'verifyAndChangeEmail') {
        try {
          const info = await checkActionCode(auth, oobCode);
          if (cancelled) return;
          if (info?.data?.email) {
            setTargetEmail(info.data.email);
          }

          await applyActionCode(auth, oobCode);
          if (cancelled) return;

          let liveConfirmed = false;
          if (auth.currentUser) {
            try {
              await reload(auth.currentUser);
              const refreshOutcome = await refreshUserVerificationStatus();
              liveConfirmed = refreshOutcome.verified;
            } catch {
              liveConfirmed = Boolean(auth.currentUser?.emailVerified);
            }
          }

          if (cancelled) return;
          setConfirmedSessionVerified(liveConfirmed);
          setPhase('verify_success');
          setStatusTitle('Email address verified');
          setStatusDetail(
            liveConfirmed
              ? 'Your VIZRA account is verified and unlocked. You can continue straight into the studio.'
              : 'Your email address has been confirmed with Firebase. Sign in or refresh your VIZRA session to enter the studio.'
          );
        } catch (err: any) {
          if (cancelled) return;
          const classified = classifyFirebaseActionError(err);
          setPhase('error');
          setStatusTitle(classified.title);
          setStatusDetail(classified.message);
        }
        return;
      }

      if (mode === 'resetPassword') {
        try {
          const verifiedEmail = await verifyPasswordResetCode(auth, oobCode);
          if (cancelled) return;
          setTargetEmail(verifiedEmail);
          setPhase('reset_form');
          setStatusTitle('Set a new VIZRA password');
          setStatusDetail(`Choose a strong new password for ${verifiedEmail}.`);
        } catch (err: any) {
          if (cancelled) return;
          const classified = classifyFirebaseActionError(err);
          setPhase('error');
          setStatusTitle(classified.title);
          setStatusDetail(classified.message);
        }
        return;
      }

      setPhase('error');
      setStatusTitle('Unsupported authentication action');
      setStatusDetail('This action mode is not recognized by VIZRA.');
    };

    processActionLink();
    return () => {
      cancelled = true;
    };
  }, [mode, oobCode, providerParam, supabaseCode, supabaseTokenHash, supabaseType]);

  const handleConfirmPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (newPassword.length < 8) {
      setFormError('Password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setFormError('Passwords do not match. Please re-enter carefully.');
      return;
    }

    setPhase('reset_submitting');
    try {
      if (actionProvider === 'supabase') {
        const { error } = await supabaseUpdatePassword(newPassword);
        if (error) {
          setFormError(formatSupabaseAuthError(error));
          setPhase('reset_form');
          return;
        }
        setPhase('reset_success');
        setStatusTitle('Password updated successfully');
        setStatusDetail(
          'Your VIZRA password has been reset. You can now sign in with your new credentials.'
        );
        return;
      }

      await confirmPasswordReset(auth, oobCode, newPassword);

      // Notify VIZRA backend to send password-changed security confirmation via AgentMail
      if (targetEmail) {
        fetch('/api/auth/password-reset-completed', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: targetEmail }),
        }).catch(() => {});
      }

      setPhase('reset_success');
      setStatusTitle('Password updated successfully');
      setStatusDetail(
        'Your VIZRA password has been reset. You can now sign in with your new credentials.'
      );
    } catch (err: any) {
      const classified = classifyFirebaseActionError(err);
      setFormError(classified.message);
      setPhase('reset_form');
    }
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-white flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md rounded-3xl bg-[#111114] border border-white/[0.1] p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
          <Link to="/" className="flex items-center gap-2.5">
            <VizraLogo size={26} />
            <div>
              <span className="text-base font-bold tracking-tight text-white block leading-none">
                VIZRA
              </span>
              <span className="text-[10px] font-mono text-neutral-400 uppercase tracking-wider">
                Account Security
              </span>
            </div>
          </Link>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-neutral-400">
            <ShieldCheck size={14} className="text-[#eb3b2d]" />
            <span>Verified Action</span>
          </span>
        </div>

        {phase === 'validating' && (
          <div className="py-8 text-center space-y-4">
            <RefreshCw size={28} className="mx-auto text-[#eb3b2d] animate-spin" />
            <div className="space-y-1">
              <h1 className="text-lg font-semibold text-white">{statusTitle}</h1>
              <p className="text-xs text-neutral-400 leading-relaxed">{statusDetail}</p>
            </div>
          </div>
        )}

        {phase === 'verify_success' && (
          <div className="space-y-5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <CheckCircle2 size={24} />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-2xl font-serif font-normal text-white">{statusTitle}</h1>
              {targetEmail && (
                <p className="text-xs font-mono text-neutral-300">{targetEmail}</p>
              )}
              <p className="text-xs sm:text-sm text-neutral-400 leading-relaxed">{statusDetail}</p>
            </div>

            {confirmedSessionVerified || user?.emailVerified ? (
              <button
                type="button"
                onClick={() => navigate(safeContinuePath, { replace: true })}
                className="w-full py-3 px-4 rounded-xl bg-[#eb3b2d] hover:bg-[#dc2626] text-white font-semibold text-xs sm:text-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                <span>Continue to VIZRA Studio</span>
                <ArrowRight size={15} />
              </button>
            ) : (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    navigate('/ai');
                    openLoginModal();
                  }}
                  className="w-full py-3 px-4 rounded-xl bg-[#eb3b2d] hover:bg-[#dc2626] text-white font-semibold text-xs sm:text-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
                >
                  <span>Sign In to VIZRA</span>
                  <ArrowRight size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/', { replace: true })}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#18181c] hover:bg-[#202026] border border-white/[0.1] text-neutral-300 text-xs font-medium transition-colors cursor-pointer"
                >
                  Return to Home
                </button>
              </div>
            )}
          </div>
        )}

        {(phase === 'reset_form' || phase === 'reset_submitting') && (
          <form onSubmit={handleConfirmPasswordReset} className="space-y-4">
            <div className="space-y-1.5">
              <div className="w-11 h-11 rounded-2xl bg-[#eb3b2d]/15 border border-[#eb3b2d]/30 flex items-center justify-center text-[#eb3b2d]">
                <KeyRound size={20} />
              </div>
              <h1 className="text-xl font-serif font-normal text-white">{statusTitle}</h1>
              <p className="text-xs text-neutral-400 leading-relaxed">{statusDetail}</p>
            </div>

            {formError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-red-950/40 border border-red-800/50 text-xs text-red-200 flex items-start gap-2"
              >
                <AlertCircle size={15} className="text-[#eb3b2d] shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="vizra-reset-password"
                className="block text-[11px] font-medium text-neutral-300 mb-1"
              >
                New Password
              </label>
              <div className="relative">
                <Lock
                  size={14}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-500"
                />
                <input
                  id="vizra-reset-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  required
                  minLength={8}
                  className="w-full pl-9 pr-10 py-2.5 rounded-xl bg-[#09090b] border border-white/[0.1] focus:border-[#eb3b2d] focus:outline-none text-xs text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
              {newPassword.length > 0 && (
                <div className="mt-2 grid grid-cols-4 gap-1.5">
                  {[1, 2, 3, 4].map((seg) => (
                    <div
                      key={seg}
                      className={`h-1 rounded-full ${
                        passwordMetrics.score >= seg
                          ? passwordMetrics.score >= 3
                            ? 'bg-emerald-500'
                            : passwordMetrics.score === 2
                            ? 'bg-amber-500'
                            : 'bg-[#eb3b2d]'
                          : 'bg-neutral-800'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="vizra-reset-confirm"
                className="block text-[11px] font-medium text-neutral-300 mb-1"
              >
                Confirm New Password
              </label>
              <div className="relative">
                <Lock
                  size={14}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-500"
                />
                <input
                  id="vizra-reset-confirm"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  required
                  minLength={8}
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[#09090b] border border-white/[0.1] focus:border-[#eb3b2d] focus:outline-none text-xs text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={phase === 'reset_submitting'}
              className="w-full py-3 px-4 rounded-xl bg-[#eb3b2d] hover:bg-[#dc2626] disabled:opacity-60 text-white font-semibold text-xs sm:text-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <span>{phase === 'reset_submitting' ? 'Updating Password…' : 'Update Password'}</span>
              <ArrowRight size={15} />
            </button>
          </form>
        )}

        {phase === 'reset_success' && (
          <div className="space-y-5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <CheckCircle2 size={24} />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-2xl font-serif font-normal text-white">{statusTitle}</h1>
              <p className="text-xs sm:text-sm text-neutral-400 leading-relaxed">{statusDetail}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                navigate('/ai');
                openLoginModal();
              }}
              className="w-full py-3 px-4 rounded-xl bg-[#eb3b2d] hover:bg-[#dc2626] text-white font-semibold text-xs sm:text-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <span>Sign In with New Password</span>
              <ArrowRight size={15} />
            </button>
          </div>
        )}

        {phase === 'error' && (
          <div className="space-y-5">
            <div className="w-12 h-12 rounded-2xl bg-[#eb3b2d]/15 border border-[#eb3b2d]/30 flex items-center justify-center text-[#eb3b2d]">
              <AlertCircle size={24} />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-xl font-serif font-normal text-white">{statusTitle}</h1>
              <p className="text-xs sm:text-sm text-neutral-400 leading-relaxed">{statusDetail}</p>
            </div>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  navigate('/ai');
                  openLoginModal();
                }}
                className="w-full py-3 px-4 rounded-xl bg-[#eb3b2d] hover:bg-[#dc2626] text-white font-semibold text-xs sm:text-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                <span>Open VIZRA Sign In</span>
                <ArrowRight size={15} />
              </button>
              <button
                type="button"
                onClick={() => navigate('/', { replace: true })}
                className="w-full py-2.5 px-4 rounded-xl bg-[#18181c] hover:bg-[#202026] border border-white/[0.1] text-neutral-300 text-xs font-medium transition-colors cursor-pointer"
              >
                Return to Home
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
