import React, { useState, useMemo, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Sparkles,
  Shield,
  Cpu,
  ArrowRight,
  Eye,
  EyeOff,
  Mail,
  Lock,
  User as UserIcon,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
} from 'lucide-react';
import { VizraLogo } from '../VizraLogo';
import { VerificationPendingScreen } from './VerificationPendingScreen';
import { useAuth } from '../../context/AuthContext';
import { trackConversionEvent } from '../../services/conversionTracking';

export type AuthTabMode = 'signin' | 'signup' | 'forgot';

/**
 * Authentication Modal rendered via React Portal into document.body at z-[200]
 * so it always sits above Navbar (z-50), sticky TOC/progress bars, CookieConsent (z-[75]),
 * Dialogs (z-[90]), and article/workspace layouts with proper scroll-locking and focus trapping.
 */
export const LoginModal: React.FC = () => {
  const {
    isLoginModalOpen,
    loginModalReason,
    loginModalInitialMode,
    closeLoginModal,
    signInWithGitHub,
    signInWithEmail,
    signUpWithEmail,
    resetPassword,
    clearAuthMessages,
    error,
    statusMessage,
    user,
  } = useAuth();

  const [mode, setMode] = useState<AuthTabMode>('signin');
  const isProjectSubmissionTrigger = loginModalReason === 'project_submission';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [ageAndTermsConfirmed, setAgeAndTermsConfirmed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [localValidationError, setLocalValidationError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);

  const isVisible = Boolean(isLoginModalOpen && !(user && user.emailVerified));

  useEffect(() => {
    if (isLoginModalOpen) {
      setMode(loginModalInitialMode);
      setLocalValidationError(null);
    }
  }, [isLoginModalOpen, loginModalInitialMode]);

  const passwordMetrics = useMemo(() => {
    const hasLength = password.length >= 8;
    const hasUpper = /[A-Z]/.test(password);
    const hasNumber = /[0-9]/.test(password);
    const hasSymbol = /[^A-Za-z0-9]/.test(password);
    const score = [hasLength, hasUpper, hasNumber, hasSymbol].filter(Boolean).length;
    const label =
      score === 0
        ? 'Enter password'
        : score === 1
        ? 'Weak'
        : score === 2
        ? 'Fair'
        : score === 3
        ? 'Good'
        : 'Strong';
    return { score, label, hasLength, hasUpper, hasNumber, hasSymbol };
  }, [password]);

  // Lock body scroll and listen for Escape while modal is visible
  useEffect(() => {
    if (!isVisible) return;

    const previousOverflow = document.body.style.overflow;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      if (emailInputRef.current) {
        emailInputRef.current.focus();
      } else {
        dialogRef.current?.focus();
      }
    }, 30);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeLoginModal();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      if (previouslyFocused && typeof previouslyFocused.focus === 'function') {
        previouslyFocused.focus();
      }
    };
  }, [isVisible, closeLoginModal]);

  if (!isVisible || typeof document === 'undefined') return null;

  if (user && !user.emailVerified) {
    return createPortal(
      <div
        className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/75 dark:bg-black/85 backdrop-blur-md animate-in fade-in duration-200 overflow-y-auto"
        onClick={(e) => {
          if (e.target === e.currentTarget) closeLoginModal();
        }}
      >
        <div
          ref={dialogRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label="Email verification pending"
          className="relative w-full max-w-lg max-h-[92dvh] overflow-y-auto focus:outline-none"
        >
          <button
            type="button"
            onClick={closeLoginModal}
            className="absolute right-4 top-4 z-10 p-1.5 rounded-full text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
            aria-label="Close verification dialog"
          >
            <X size={18} />
          </button>
          <VerificationPendingScreen embedded />
        </div>
      </div>,
      document.body
    );
  }

  const switchMode = (nextMode: AuthTabMode) => {
    setMode(nextMode);
    setLocalValidationError(null);
    clearAuthMessages();
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalValidationError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setLocalValidationError('Please enter a valid email address.');
      return;
    }

    if (mode === 'signin') {
      if (!password) {
        setLocalValidationError('Please enter your password.');
        return;
      }
      setIsSubmitting(true);
      await signInWithEmail(trimmedEmail, password);
      setIsSubmitting(false);
      return;
    }

    if (mode === 'signup') {
      if (!name.trim()) {
        setLocalValidationError('Please enter your full name or studio handle.');
        return;
      }
      if (password.length < 8) {
        setLocalValidationError('Password must be at least 8 characters long.');
        return;
      }
      if (!ageAndTermsConfirmed) {
        setLocalValidationError(
          'You must confirm that you are at least 18 years old and agree to VIZRA\'s Terms & Conditions and Privacy Policy. Active live accounts are restricted to adults (18+); Omnia Youth (ages 13–17) remains locked pending external Verifiable Parental Consent provider integration.'
        );
        return;
      }
      setIsSubmitting(true);
      trackConversionEvent('registration_started', {
        method: 'email',
        source: 'login_modal',
      });
      const succeeded = await signUpWithEmail(name, trimmedEmail, password);
      if (succeeded) {
        trackConversionEvent('registration_completed', {
          method: 'email',
          source: 'login_modal',
        });
      }
      setIsSubmitting(false);
      return;
    }

    if (mode === 'forgot') {
      setIsSubmitting(true);
      await resetPassword(trimmedEmail);
      setIsSubmitting(false);
      return;
    }
  };

  const activeError = localValidationError || error;

  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-4 bg-black/75 dark:bg-black/85 backdrop-blur-md animate-in fade-in duration-200 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeLoginModal();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="relative w-full max-w-4xl max-h-[92dvh] overflow-y-auto bg-white dark:bg-[#090909] border border-neutral-200 dark:border-white/[0.1] rounded-3xl shadow-2xl text-neutral-950 dark:text-white grid grid-cols-1 md:grid-cols-12 my-auto focus:outline-none"
        role="dialog"
        aria-modal="true"
        aria-labelledby="login-title"
      >
        {/* Left Editorial Brand Panel (Desktop — intentionally dark studio surface) */}
        <div
          data-keep-dark="true"
          className="hidden md:flex md:col-span-5 bg-[#111111] border-r border-white/[0.08] p-8 flex-col justify-between relative overflow-hidden text-white"
        >
          <div className="absolute -top-24 -left-24 w-56 h-56 bg-[#DC2626]/15 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -right-24 w-56 h-56 bg-white/[0.03] rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 space-y-6">
            <div className="flex items-center gap-3">
              <VizraLogo size={28} />
              <div>
                <span className="text-lg font-bold tracking-tight text-white block leading-none">
                  VIZRA
                </span>
                <span className="text-[10px] font-mono text-neutral-400 block mt-0.5 tracking-wider uppercase">
                  AI Creative Studio
                </span>
              </div>
            </div>

            <div className="pt-4 space-y-2.5">
              <span className="inline-block px-2.5 py-0.5 rounded-md bg-[#DC2626]/20 border border-[#DC2626]/35 text-[10px] font-mono uppercase tracking-wider text-[#F87171]">
                {isProjectSubmissionTrigger ? 'Project Submission' : 'Powered by Omnia'}
              </span>
              <h3 className="text-2xl font-serif font-normal tracking-tight text-white leading-snug">
                {isProjectSubmissionTrigger
                  ? 'One Last Step Before Project Submission'
                  : 'Think, explore, and create in one intelligent workspace.'}
              </h3>
              <p className="text-xs text-neutral-300 leading-relaxed">
                {isProjectSubmissionTrigger
                  ? "You've reached the project submission stage. To help us receive, review and manage your project properly, please sign in or create an account."
                  : 'Sign in to save your Omnia conversations, keep creative projects synced across devices, and access your full studio history.'}
              </p>
              {isProjectSubmissionTrigger && (
                <p className="text-[11px] text-neutral-400 leading-relaxed pt-1 border-t border-white/[0.08]">
                  Your AI chat experience does not require an account. Authentication is only needed for project submission.
                </p>
              )}
            </div>
          </div>

          <div className="relative z-10 space-y-3 pt-6 border-t border-white/[0.08]">
            <div className="flex items-start gap-2.5 text-xs text-neutral-300">
              <Sparkles size={14} className="text-[#EB3B2D] shrink-0 mt-0.5" />
              <span>Sync projects and conversation history across devices</span>
            </div>
            <div className="flex items-start gap-2.5 text-xs text-neutral-300">
              <Cpu size={14} className="text-[#EB3B2D] shrink-0 mt-0.5" />
              <span>Omnia intelligent workspace with web-backed answers</span>
            </div>
            <div className="flex items-start gap-2.5 text-xs text-neutral-300">
              <Shield size={14} className="text-[#EB3B2D] shrink-0 mt-0.5" />
              <span>Private, account-isolated creative workspaces</span>
            </div>
          </div>
        </div>

        {/* Right Interactive Authentication Form Panel */}
        <div className="md:col-span-7 p-5 sm:p-8 flex flex-col justify-between relative bg-white dark:bg-[#090909]">
          {/* Top Header Row */}
          <div className="flex items-center justify-between pb-4 border-b border-neutral-200 dark:border-white/[0.06]">
            <div className="flex items-center gap-2">
              {mode === 'signin' || mode === 'signup' ? (
                <div className="inline-flex p-0.5 rounded-xl bg-neutral-100 dark:bg-[#111111] border border-neutral-200 dark:border-white/[0.08] text-xs">
                  <button
                    type="button"
                    onClick={() => switchMode('signin')}
                    className={`px-3.5 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
                      mode === 'signin'
                        ? 'bg-white dark:bg-[#1C1C22] text-neutral-950 dark:text-white shadow-sm border border-neutral-200 dark:border-white/[0.1]'
                        : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode('signup')}
                    className={`px-3.5 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
                      mode === 'signup'
                        ? 'bg-white dark:bg-[#1C1C22] text-neutral-950 dark:text-white shadow-sm border border-neutral-200 dark:border-white/[0.1]'
                        : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                    }`}
                  >
                    Create Account
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className="inline-flex items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white transition-colors cursor-pointer"
                >
                  <ArrowLeft size={14} />
                  <span>Back to Sign In</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={closeLoginModal}
              className="p-2 rounded-full text-neutral-500 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D]"
              aria-label="Close authentication modal"
            >
              <X size={18} />
            </button>
          </div>

          {/* Main Form Body */}
          <div className="py-5 space-y-5">
            <div>
              <h2
                id="login-title"
                className="text-xl sm:text-2xl font-serif font-normal tracking-tight text-neutral-950 dark:text-white"
              >
                {mode === 'forgot'
                  ? 'Reset your password'
                  : isProjectSubmissionTrigger
                  ? 'One Last Step Before Project Submission'
                  : mode === 'signin'
                  ? 'Sign in to VIZRA'
                  : 'Create your VIZRA account'}
              </h2>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1 leading-relaxed">
                {mode === 'forgot'
                  ? 'Enter your account email and we will send a password reset link.'
                  : isProjectSubmissionTrigger
                  ? "You've reached the project submission stage. To help us receive, review and manage your project properly, please sign in or create an account."
                  : mode === 'signin'
                  ? 'Continue with GitHub or sign in with your email and password.'
                  : 'Create a free account to save chats, projects, and creative preferences.'}
              </p>
              {isProjectSubmissionTrigger && mode !== 'forgot' && (
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-2 px-3 py-2 rounded-lg bg-neutral-100 dark:bg-white/[0.04] border border-neutral-200 dark:border-white/[0.08] leading-relaxed">
                  Your AI chat experience does not require an account. Authentication is only needed for project submission.
                </p>
              )}
            </div>

            {/* Error Alert */}
            {activeError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/50 text-xs text-red-800 dark:text-red-200 flex items-start gap-2"
              >
                <AlertCircle size={15} className="text-[#DC2626] dark:text-[#EB3B2D] shrink-0 mt-0.5" />
                <span>{activeError}</span>
              </div>
            )}

            {/* Status / Success Banner */}
            {statusMessage && (
              <div
                role="status"
                className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 text-xs text-emerald-800 dark:text-emerald-200 flex items-start gap-2"
              >
                <CheckCircle2 size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <span>{statusMessage}</span>
              </div>
            )}

            {/* GitHub Single Sign-On (Shown on Sign In & Sign Up) */}
            {(mode === 'signin' || mode === 'signup') && (
              <>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={async () => {
                    if (isSubmitting) return;
                    if (mode === 'signup' && !ageAndTermsConfirmed) {
                      setLocalValidationError(
                        'Please confirm that you are at least 18 years old and agree to the Terms & Conditions and Privacy Policy before creating an account.'
                      );
                      return;
                    }
                    setLocalValidationError(null);
                    setIsSubmitting(true);
                    try {
                      trackConversionEvent('registration_started', {
                        method: 'github',
                        source: mode === 'signup' ? 'login_modal_signup' : 'login_modal_signin',
                      });
                      await signInWithGitHub();
                    } finally {
                      setIsSubmitting(false);
                    }
                  }}
                  className="w-full flex items-center justify-center gap-3 py-3 px-4 rounded-xl bg-neutral-950 dark:bg-white text-white dark:text-black font-semibold text-xs sm:text-sm hover:bg-neutral-800 dark:hover:bg-neutral-200 disabled:opacity-60 transition-all duration-200 shadow-sm cursor-pointer group"
                >
                  <svg className="w-4 h-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fillRule="evenodd"
                      clipRule="evenodd"
                      d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z"
                    />
                  </svg>
                  <span>{isSubmitting ? 'Opening GitHub Sign-In…' : 'Continue with GitHub'}</span>
                  <ArrowRight
                    size={14}
                    className="group-hover:translate-x-0.5 transition-transform opacity-75"
                  />
                </button>

                <div className="relative flex items-center justify-center">
                  <div className="border-t border-neutral-200 dark:border-white/[0.08] w-full" />
                  <span className="bg-white dark:bg-[#090909] px-3 text-[10px] font-mono uppercase tracking-wider text-neutral-500 shrink-0">
                    or continue with email
                  </span>
                  <div className="border-t border-neutral-200 dark:border-white/[0.08] w-full" />
                </div>
              </>
            )}

            {/* Email / Password Form */}
            <form onSubmit={handleFormSubmit} className="space-y-3.5">
              {mode === 'signup' && (
                <div>
                  <label
                    htmlFor="vizra-auth-name"
                    className="block text-[11px] font-medium text-neutral-700 dark:text-neutral-300 mb-1"
                  >
                    Full Name / Studio Handle
                  </label>
                  <div className="relative">
                    <UserIcon
                      size={14}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400 dark:text-neutral-500"
                    />
                    <input
                      id="vizra-auth-name"
                      type="text"
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ada Lovelace"
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-[#111111] border border-neutral-300 dark:border-white/[0.1] focus:border-[#DC2626] focus:outline-none text-xs text-neutral-950 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 transition-colors"
                    />
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="vizra-auth-email"
                  className="block text-[11px] font-medium text-neutral-700 dark:text-neutral-300 mb-1"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail
                    size={14}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400 dark:text-neutral-500"
                  />
                  <input
                    ref={emailInputRef}
                    id="vizra-auth-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="creator@vizra.ai"
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-[#111111] border border-neutral-300 dark:border-white/[0.1] focus:border-[#DC2626] focus:outline-none text-xs text-neutral-950 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 transition-colors"
                  />
                </div>
              </div>

              {(mode === 'signin' || mode === 'signup') && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="vizra-auth-password"
                      className="text-[11px] font-medium text-neutral-700 dark:text-neutral-300"
                    >
                      Password
                    </label>
                    {mode === 'signin' && (
                      <button
                        type="button"
                        onClick={() => switchMode('forgot')}
                        className="text-[11px] text-neutral-600 dark:text-neutral-400 hover:text-[#DC2626] dark:hover:text-[#EB3B2D] transition-colors cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock
                      size={14}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400 dark:text-neutral-500"
                    />
                    <input
                      id="vizra-auth-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={
                        mode === 'signin' ? 'current-password' : 'new-password'
                      }
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full pl-9 pr-10 py-2.5 rounded-xl bg-neutral-50 dark:bg-[#111111] border border-neutral-300 dark:border-white/[0.1] focus:border-[#DC2626] focus:outline-none text-xs text-neutral-950 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>

                  {/* Password Strength Meter (Sign Up Mode) */}
                  {mode === 'signup' && password.length > 0 && (
                    <div className="mt-2 space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] font-mono">
                        <span className="text-neutral-500 dark:text-neutral-400">Password strength</span>
                        <span
                          className={
                            passwordMetrics.score >= 3
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : passwordMetrics.score === 2
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-[#DC2626] dark:text-[#EB3B2D]'
                          }
                        >
                          {passwordMetrics.label}
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {[1, 2, 3, 4].map((seg) => (
                          <div
                            key={seg}
                            className={`h-1 rounded-full transition-colors ${
                              passwordMetrics.score >= seg
                                ? passwordMetrics.score >= 3
                                  ? 'bg-emerald-500'
                                  : passwordMetrics.score === 2
                                  ? 'bg-amber-500'
                                  : 'bg-[#DC2626]'
                                : 'bg-neutral-200 dark:bg-neutral-800'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Mandatory 18+ Age & Terms Confirmation on Sign Up */}
              {mode === 'signup' && (
                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-neutral-50 dark:bg-[#111111] border border-neutral-200 dark:border-white/[0.08] cursor-pointer text-[11px] text-neutral-700 dark:text-neutral-300 leading-relaxed">
                  <input
                    type="checkbox"
                    checked={ageAndTermsConfirmed}
                    onChange={(e) => {
                      setAgeAndTermsConfirmed(e.target.checked);
                      setLocalValidationError(null);
                    }}
                    className="mt-0.5 accent-[#DC2626] rounded cursor-pointer"
                  />
                  <span>
                    I confirm that I am at least <strong>18 years of age</strong> and agree to VIZRA&apos;s Terms &amp; Conditions and Privacy Policy.
                  </span>
                </label>
              )}

              <div className="pt-1 flex items-center justify-between gap-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#DC2626] hover:bg-red-700 disabled:opacity-50 text-white font-semibold text-xs sm:text-sm transition-colors cursor-pointer flex items-center justify-center gap-2 shadow-sm"
                >
                  <span>
                    {isSubmitting
                      ? 'Authenticating…'
                      : mode === 'signin'
                      ? 'Sign In with Email'
                      : mode === 'signup'
                      ? 'Create Account'
                      : 'Send Reset Instructions'}
                  </span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </form>
          </div>

          {/* Footer Note */}
          <div className="pt-3 border-t border-neutral-200 dark:border-white/[0.06] text-center text-[11px] text-neutral-500 font-sans leading-relaxed">
            Active live accounts currently require users to be <strong>18+</strong>. Users under 13 are strictly prohibited, and Omnia Youth (13–17) remains fail-closed pending accredited Verifiable Parental Consent provider activation. By signing in, you agree to our{' '}
            <a href="/terms-and-conditions" className="underline hover:text-neutral-900 dark:hover:text-white">
              Terms &amp; Conditions
            </a>
            ,{' '}
            <a href="/privacy-policy" className="underline hover:text-neutral-900 dark:hover:text-white">
              Privacy Policy
            </a>
            , and{' '}
            <a href="/childrens-privacy" className="underline hover:text-neutral-900 dark:hover:text-white">
              Children&apos;s Privacy Policy
            </a>
            .
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
