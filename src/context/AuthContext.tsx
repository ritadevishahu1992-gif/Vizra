import React, { createContext, useContext, useEffect, useState } from 'react';
import { setMonitoringUser } from '../lib/monitoring';
import {
  supabase,
  isSupabaseConfigured,
  formatSupabaseAuthError,
  mapSupabaseUserToVizraUser,
  supabaseRegisterWithEmail,
  supabaseLoginWithEmail,
  supabaseLogout,
  supabaseRequestPasswordReset,
  supabaseUpdatePassword,
  supabaseUpdateEmail,
  supabaseResendConfirmationEmail,
  type Session as SupabaseSession,
  type SupabaseUser,
  type VizraAuthUser,
} from '../lib/supabase';

export type AuthUser = VizraAuthUser;
export type AuthProviderType = 'supabase' | null;

export interface PersistedAuthSessionSnapshot {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
  restoredFromStorageAt: number;
}

interface AuthContextType {
  user: AuthUser | null;
  authProvider: AuthProviderType;
  supabaseSession: SupabaseSession | null;
  supabaseUser: SupabaseUser | null;
  isPasswordRecovery: boolean;
  isSupabaseReady: boolean;
  loading: boolean;
  isVerificationPending: boolean;
  error: string | null;
  statusMessage: string | null;
  isLoginModalOpen: boolean;
  openLoginModal: () => void;
  closeLoginModal: () => void;
  clearAuthMessages: () => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<boolean>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<boolean>;
  resetPassword: (email: string) => Promise<boolean>;
  signOutUser: () => Promise<void>;
  linkGoogleProvider: () => Promise<{ ok: boolean; message: string }>;
  linkEmailPasswordProvider: (email: string, password: string) => Promise<{ ok: boolean; message: string }>;
  unlinkAuthProvider: (providerId: string) => Promise<{ ok: boolean; message: string }>;
  resendVerificationEmail: () => Promise<{ ok: boolean; message: string; retryAfterSec?: number; alreadyVerified?: boolean }>;
  refreshUserVerificationStatus: () => Promise<{ verified: boolean; message: string }>;
  updateUserPassword: (newPassword: string) => Promise<{ ok: boolean; message: string }>;
  updateUserEmail: (newEmail: string) => Promise<{ ok: boolean; message: string }>;
}

const unavailable = 'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.';
const AuthContext = createContext<AuthContextType>({
  user: null,
  authProvider: null,
  supabaseSession: null,
  supabaseUser: null,
  isPasswordRecovery: false,
  isSupabaseReady: !isSupabaseConfigured,
  loading: true,
  isVerificationPending: false,
  error: null,
  statusMessage: null,
  isLoginModalOpen: false,
  openLoginModal: () => {},
  closeLoginModal: () => {},
  clearAuthMessages: () => {},
  signInWithGoogle: async () => {},
  signInWithEmail: async () => false,
  signUpWithEmail: async () => false,
  resetPassword: async () => false,
  signOutUser: async () => {},
  linkGoogleProvider: async () => ({ ok: false, message: 'Not signed in.' }),
  linkEmailPasswordProvider: async () => ({ ok: false, message: 'Not signed in.' }),
  unlinkAuthProvider: async () => ({ ok: false, message: 'Not signed in.' }),
  resendVerificationEmail: async () => ({ ok: false, message: 'Not signed in.' }),
  refreshUserVerificationStatus: async () => ({ verified: false, message: 'Not signed in.' }),
  updateUserPassword: async () => ({ ok: false, message: 'Not signed in.' }),
  updateUserEmail: async () => ({ ok: false, message: 'Not signed in.' }),
});

const ACTIVE_USER_UID_STORAGE_KEY = 'vizra_active_user_uid_v1';
const USER_SCOPED_LOCAL_KEYS = [
  'omnia_conversations_v1', 'omnia_active_conv_id', 'omnia_draft_prompt',
  'vizra_omnia_projects_v1', 'vizra_omnia_active_project_id_v1',
  'vizra_omnia_personal_memories_v1', 'vizra_workspace_uploaded_assets_v1',
  'vizra_workspace_client_tokens_v1',
];

function recordActiveUserUid(uid: string): void {
  try { localStorage.setItem(ACTIVE_USER_UID_STORAGE_KEY, uid); } catch { /* storage is optional */ }
}

export function purgeUserSessionStorage(): void {
  try {
    for (const key of USER_SCOPED_LOCAL_KEYS) localStorage.removeItem(key);
    localStorage.removeItem(ACTIVE_USER_UID_STORAGE_KEY);
  } catch { /* storage is optional */ }
  try { sessionStorage.removeItem('vizra_admin_key'); } catch { /* storage is optional */ }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [supabaseSession, setSupabaseSession] = useState<SupabaseSession | null>(null);
  const [supabaseUser, setSupabaseUser] = useState<SupabaseUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);

  const user = supabaseUser ? mapSupabaseUserToVizraUser(supabaseUser, supabaseSession) : null;
  const isVerificationPending = Boolean(user && !user.emailVerified);
  const clearAuthMessages = () => { setError(null); setStatusMessage(null); };
  const openLoginModal = () => { clearAuthMessages(); setIsLoginModalOpen(true); };
  const closeLoginModal = () => setIsLoginModalOpen(false);

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    let mounted = true;
    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!mounted) return;
      if (sessionError) console.warn('[Supabase Auth] Session restore warning:', sessionError.message);
      setSupabaseSession(data.session);
      setSupabaseUser(data.session?.user ?? null);
      if (data.session?.user.id) {
        recordActiveUserUid(data.session.user.id);
        setMonitoringUser(data.session.user.id);
      }
      setLoading(false);
    }).catch(() => { if (mounted) setLoading(false); });

    const { data: subscription } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      setSupabaseSession(session);
      setSupabaseUser(session?.user ?? null);
      setLoading(false);
      if (event === 'PASSWORD_RECOVERY') setIsPasswordRecovery(true);
      if (event === 'SIGNED_OUT') {
        setIsPasswordRecovery(false);
        purgeUserSessionStorage();
        setMonitoringUser(null);
      } else if (session?.user.id) {
        try {
          const previousUid = localStorage.getItem(ACTIVE_USER_UID_STORAGE_KEY);
          if (previousUid && previousUid !== session.user.id) purgeUserSessionStorage();
        } catch { /* storage is optional */ }
        recordActiveUserUid(session.user.id);
        setMonitoringUser(session.user.id);
      }
    });
    return () => { mounted = false; subscription.subscription.unsubscribe(); };
  }, []);

  const signInWithGoogle = async () => {
    clearAuthMessages();
    if (!supabase) { setError(unavailable); return; }
    try {
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/auth/action?provider=supabase` },
      });
      if (authError) setError(formatSupabaseAuthError(authError));
    } catch (err) { setError(formatSupabaseAuthError(err)); }
  };

  const signInWithEmail = async (email: string, password: string): Promise<boolean> => {
    clearAuthMessages();
    if (!supabase) { setError(unavailable); return false; }
    try {
      const { data, error: authError } = await supabaseLoginWithEmail(email, password);
      if (authError) { setError(formatSupabaseAuthError(authError)); return false; }
      if (!data.user || !data.session) { setError('Unable to establish an authenticated session. Please try again.'); return false; }
      recordActiveUserUid(data.user.id);
      setSupabaseSession(data.session); setSupabaseUser(data.user); setIsLoginModalOpen(false);
      return true;
    } catch (err) { setError(formatSupabaseAuthError(err)); return false; }
  };

  const signUpWithEmail = async (name: string, email: string, password: string): Promise<boolean> => {
    clearAuthMessages();
    if (!supabase) { setError(unavailable); return false; }
    try {
      const { data, error: authError } = await supabaseRegisterWithEmail(name, email, password);
      if (authError) { setError(formatSupabaseAuthError(authError)); return false; }
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setError('An account with this email already exists. Try signing in instead.'); return false;
      }
      if (!data.user) { setError('Registration did not return a user record. Please try again.'); return false; }
      setSupabaseUser(data.user); setSupabaseSession(data.session);
      if (data.session) {
        recordActiveUserUid(data.user.id); setIsLoginModalOpen(false);
        setStatusMessage('Account created and signed in.');
      } else {
        setStatusMessage('Account created. Check your inbox and confirm your email address to activate your account.');
      }
      return true;
    } catch (err) { setError(formatSupabaseAuthError(err)); return false; }
  };

  const resetPassword = async (email: string): Promise<boolean> => {
    clearAuthMessages();
    if (!supabase) { setError(unavailable); return false; }
    try {
      const { error: authError } = await supabaseRequestPasswordReset(email);
      if (authError) { setError(formatSupabaseAuthError(authError)); return false; }
      setStatusMessage('If an account exists for that email address, password reset instructions have been sent.');
      return true;
    } catch (err) { setError(formatSupabaseAuthError(err)); return false; }
  };

  const signOutUser = async () => {
    clearAuthMessages(); purgeUserSessionStorage();
    setSupabaseSession(null); setSupabaseUser(null); setIsPasswordRecovery(false); setMonitoringUser(null);
    try { await supabaseLogout(); } catch (err) { setError(formatSupabaseAuthError(err)); }
  };

  const linkGoogleProvider = async (): Promise<{ ok: boolean; message: string }> => {
    if (!supabase || !supabaseUser) return { ok: false, message: 'Sign in first to link Google to your account.' };
    try {
      const { error: authError } = await supabase.auth.linkIdentity({ provider: 'google', options: { redirectTo: `${window.location.origin}/auth/action?provider=supabase` } });
      if (authError) return { ok: false, message: formatSupabaseAuthError(authError) };
      return { ok: true, message: 'Google sign-in linking started.' };
    } catch (err) { return { ok: false, message: formatSupabaseAuthError(err) }; }
  };

  const linkEmailPasswordProvider = async (email: string, password: string): Promise<{ ok: boolean; message: string }> => {
    if (!supabase || !supabaseUser) return { ok: false, message: 'Sign in first to add Email & Password login.' };
    if (password.length < 8) return { ok: false, message: 'Password must be at least 8 characters long.' };
    if (email.trim().toLowerCase() !== (supabaseUser.email || '').toLowerCase()) return { ok: false, message: 'The email must match your signed-in account.' };
    try {
      const { error: authError } = await supabase.auth.updateUser({ password });
      if (authError) return { ok: false, message: formatSupabaseAuthError(authError) };
      const { data } = await supabase.auth.getUser(); if (data.user) setSupabaseUser(data.user);
      return { ok: true, message: 'Password sign-in enabled for your account.' };
    } catch (err) { return { ok: false, message: formatSupabaseAuthError(err) }; }
  };

  const unlinkAuthProvider = async (providerId: string): Promise<{ ok: boolean; message: string }> => {
    if (!supabase || !supabaseUser) return { ok: false, message: 'Sign in first to manage linked providers.' };
    const provider = providerId === 'google.com' ? 'google' : providerId;
    const identities = supabaseUser.identities || [];
    const target = identities.find((identity) => identity.provider === provider || identity.provider === providerId);
    if (!target || identities.length <= 1) return { ok: false, message: 'You cannot unlink your only remaining sign-in method.' };
    try {
      const { error: authError } = await supabase.auth.unlinkIdentity(target);
      if (authError) return { ok: false, message: formatSupabaseAuthError(authError) };
      const { data } = await supabase.auth.getUser(); if (data.user) setSupabaseUser(data.user);
      return { ok: true, message: 'Sign-in method unlinked successfully.' };
    } catch (err) { return { ok: false, message: formatSupabaseAuthError(err) }; }
  };

  const resendVerificationEmail = async () => {
    if (!supabaseUser?.email) return { ok: false, message: 'Sign in first to verify your email address.' };
    if (supabaseUser.email_confirmed_at || supabaseUser.confirmed_at) return { ok: true, alreadyVerified: true, message: 'Email address is already verified.' };
    try {
      const { error: authError } = await supabaseResendConfirmationEmail(supabaseUser.email);
      if (authError) { const message = formatSupabaseAuthError(authError); setError(message); return { ok: false, message }; }
      const message = 'Confirmation email dispatched. Please check your inbox and spam folder.';
      setStatusMessage(message); return { ok: true, retryAfterSec: 60, message };
    } catch (err) { const message = formatSupabaseAuthError(err); setError(message); return { ok: false, message }; }
  };

  const refreshUserVerificationStatus = async (): Promise<{ verified: boolean; message: string }> => {
    if (!supabase) return { verified: false, message: unavailable };
    try {
      const { data, error: authError } = await supabase.auth.getUser();
      if (authError || !data.user) return { verified: false, message: 'Email verification is still pending. Check your inbox for the confirmation link.' };
      setSupabaseUser(data.user);
      const verified = Boolean(data.user.email_confirmed_at || data.user.confirmed_at);
      const message = verified ? 'Email verified. Access granted.' : 'Email verification is still pending. Check your inbox for the confirmation link.';
      if (verified) { setStatusMessage('Email verified. Your VIZRA Studio access is now active.'); setIsLoginModalOpen(false); }
      return { verified, message };
    } catch (err) { return { verified: false, message: formatSupabaseAuthError(err) }; }
  };

  const updateUserPassword = async (newPassword: string): Promise<{ ok: boolean; message: string }> => {
    if (newPassword.length < 8) return { ok: false, message: 'New password must be at least 8 characters long.' };
    try {
      const { error: authError } = await supabaseUpdatePassword(newPassword);
      if (authError) return { ok: false, message: formatSupabaseAuthError(authError) };
      setIsPasswordRecovery(false); return { ok: true, message: 'Password updated successfully.' };
    } catch (err) { return { ok: false, message: formatSupabaseAuthError(err) }; }
  };

  const updateUserEmail = async (newEmail: string): Promise<{ ok: boolean; message: string }> => {
    const cleanEmail = newEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return { ok: false, message: 'Please enter a valid email address.' };
    try {
      const { error: authError } = await supabaseUpdateEmail(cleanEmail);
      if (authError) return { ok: false, message: formatSupabaseAuthError(authError) };
      return { ok: true, message: `Confirmation dispatched. Verify ${cleanEmail} to finalize your email change.` };
    } catch (err) { return { ok: false, message: formatSupabaseAuthError(err) }; }
  };

  return (
    <AuthContext.Provider value={{
      user, authProvider: user ? 'supabase' : null, supabaseSession, supabaseUser,
      isPasswordRecovery, isSupabaseReady: isSupabaseConfigured, loading,
      isVerificationPending, error, statusMessage, isLoginModalOpen,
      openLoginModal, closeLoginModal, clearAuthMessages, signInWithGoogle,
      signInWithEmail, signUpWithEmail, resetPassword, signOutUser,
      linkGoogleProvider, linkEmailPasswordProvider, unlinkAuthProvider,
      resendVerificationEmail, refreshUserVerificationStatus, updateUserPassword, updateUserEmail,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
