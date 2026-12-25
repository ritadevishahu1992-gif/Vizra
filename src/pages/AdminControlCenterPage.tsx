import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { KeyRound, Lock, Search, ShieldAlert, X } from 'lucide-react';
import { supabaseLoginWithEmail, supabaseLogout, getCurrentSupabaseUserSnapshot } from '../lib/supabase';
import {
  clearInMemoryAdminKey,
  getInMemoryAdminKey,
  setInMemoryAdminKey,
} from '../utils/adminSession';
import {
  adminFetch,
  hasAdminPermission,
  type AdminSessionUser,
} from '../utils/adminApi';
import {
  AdminSidebar,
  VizraStarLogo,
  type AdminSectionId,
} from '../components/admin/AdminSidebar';
import { AdminHeader, type HeaderNotification } from '../components/admin/AdminHeader';
import { AdminOverviewView } from '../components/admin/AdminViewsOverview';
import {
  AdminAnnouncementsView,
  AdminContentView,
  AdminProjectsView,
  AdminSupportView,
  AdminUsersView,
} from '../components/admin/AdminViewsManagement';
import {
  AdminAnalyticsView,
  AdminApiMonitoringView,
  AdminFeaturesView,
} from '../components/admin/AdminViewsIntelligence';
import {
  AdminAIControlView,
  type AIControlSubTab,
} from '../components/admin/AdminViewsAIControl';
import { AdminComponentsView } from '../components/admin/AdminViewsComponents';
import {
  AdminAuditLogsView,
  AdminConfigHistoryView,
  AdminMonetizationView,
  AdminNotificationsView,
  AdminProfileView,
  AdminRolesView,
  AdminSecurityView,
  AdminSettingsView,
  AdminSystemHealthView,
} from '../components/admin/AdminViewsOps';
import { useTheme } from '../context/ThemeContext';

const ALL_SEARCH_ITEMS: Array<{
  id: AdminSectionId;
  label: string;
  group: string;
  keywords: string;
  permission?: string;
}> = [
  { id: 'dashboard', label: 'Dashboard Overview', group: 'Overview', keywords: 'home kpi stats' },
  { id: 'users', label: 'User Management', group: 'Platform Management', keywords: 'accounts members supabase', permission: 'users:read' },
  { id: 'projects', label: 'Project Submissions', group: 'Platform Management', keywords: 'review approve reject moderation', permission: 'projects:read' },
  { id: 'content', label: 'Content & Blog CMS', group: 'Platform Management', keywords: 'articles seo geo translations knowledge', permission: 'content:read' },
  { id: 'announcements', label: 'Announcements', group: 'Platform Management', keywords: 'banner updates release', permission: 'announcements:read' },
  { id: 'support', label: 'Support & Safety Reports', group: 'Platform Management', keywords: 'tickets contact moderation', permission: 'support:read' },
  { id: 'ai-providers', label: 'AI Providers', group: 'AI Control Center', keywords: 'gemini groq openrouter keys', permission: 'ai:read' },
  { id: 'ai-models', label: 'Available AI Models', group: 'AI Control Center', keywords: 'catalog enable disable custom test', permission: 'ai:read' },
  { id: 'ai-routing', label: 'Model Routing Policy', group: 'AI Control Center', keywords: 'default timeout retry grounding', permission: 'ai:read' },
  { id: 'ai-fallback', label: 'Fallback Configuration', group: 'AI Control Center', keywords: 'failover chain priority', permission: 'ai:read' },
  { id: 'ai-health', label: 'AI Provider Health', group: 'AI Control Center', keywords: 'probe diagnostics telemetry latency', permission: 'ai:read' },
  { id: 'components-all', label: 'All Platform Components', group: 'Platform Components', keywords: 'registry dependencies integration', permission: 'monitoring:read' },
  { id: 'comp-authentication', label: 'Authentication Component', group: 'Platform Components', keywords: 'supabase auth allowlist', permission: 'monitoring:read' },
  { id: 'comp-database', label: 'Database Component', group: 'Platform Components', keywords: 'firestore redis json', permission: 'monitoring:read' },
  { id: 'comp-email-notifications', label: 'Email & Notifications', group: 'Platform Components', keywords: 'agentmail smtp', permission: 'monitoring:read' },
  { id: 'comp-music-generator', label: 'Music Generator', group: 'Platform Components', keywords: 'lyria audio', permission: 'monitoring:read' },
  { id: 'comp-voice-services', label: 'Voice Services', group: 'Platform Components', keywords: 'live websocket', permission: 'monitoring:read' },
  { id: 'comp-deployment', label: 'Deployment & Runtime', group: 'Platform Components', keywords: 'vercel env commit', permission: 'monitoring:read' },
  { id: 'analytics', label: 'Analytics & Reports', group: 'Analytics', keywords: 'csv export print traffic', permission: 'analytics:read' },
  { id: 'features', label: 'Feature Flags', group: 'Configuration', keywords: 'toggle beta rollout', permission: 'features:read' },
  { id: 'config-history', label: 'Configuration History & Rollback', group: 'Configuration', keywords: 'snapshot revert undo version', permission: 'settings:read' },
  { id: 'api-monitoring', label: 'API Monitoring', group: 'Analytics', keywords: 'latency logs status', permission: 'monitoring:read' },
  { id: 'monetization', label: 'Monetization & Revenue', group: 'Monetization', keywords: 'billing webhook', permission: 'monetization:read' },
  { id: 'subscriptions', label: 'Plans & Pricing Tiers', group: 'Monetization', keywords: 'starter pro studio', permission: 'monetization:read' },
  { id: 'payments', label: 'Payment Records', group: 'Monetization', keywords: 'ledger invoices refills', permission: 'monetization:read' },
  { id: 'system-health', label: 'System Health', group: 'Analytics', keywords: 'uptime firestore redis supabase', permission: 'monitoring:read' },
  { id: 'security', label: 'Security Center', group: 'Security', keywords: 'ssrf rate limit lockout', permission: 'security:read' },
  { id: 'audit-logs', label: 'Immutable Audit Logs', group: 'Security', keywords: 'trail history actions', permission: 'audit:read' },
  { id: 'settings', label: 'Platform Settings', group: 'Configuration', keywords: 'maintenance timeout env', permission: 'settings:read' },
  { id: 'roles', label: 'Roles & Permissions', group: 'Configuration', keywords: 'rbac provision admin', permission: 'roles:read' },
  { id: 'profile', label: 'Administrator Profile', group: 'Account', keywords: 'session permissions' },
  { id: 'notifications', label: 'Notifications Center', group: 'Account', keywords: 'alerts unread' },
];

export const AdminControlCenterPage: React.FC = () => {
  const { setTheme, theme: resolvedTheme } = useTheme();
  const [session, setSession] = useState<AdminSessionUser | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [authConfig, setAuthConfig] = useState<{
    adminKeyConfigured?: boolean;
    allowlistConfigured?: boolean;
    supabaseConfigured?: boolean;
  } | null>(null);

  // Login gate state
  const [loginMode, setLoginMode] = useState<'account' | 'key'>('account');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [adminKeyInput, setAdminKeyInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [submittingAuth, setSubmittingAuth] = useState(false);

  // Shell state
  const [activeSection, setActiveSection] = useState<AdminSectionId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notifications, setNotifications] = useState<HeaderNotification[]>([]);
  const [badgeCounts, setBadgeCounts] = useState<{
    pendingProjects: number;
    openTickets: number;
    unreadNotifications: number;
    status: 'online' | 'degraded' | 'offline' | 'unknown';
  }>({
    pendingProjects: 0,
    openTickets: 0,
    unreadNotifications: 0,
    status: 'unknown',
  });

  // Default to clean light theme on initial entry to /admin if the user hasn't explicitly toggled
  useEffect(() => {
    try {
      const saved = localStorage.getItem('vizra-admin-theme-init');
      if (!saved) {
        setTheme('light');
        localStorage.setItem('vizra-admin-theme-init', '1');
      }
    } catch {
      // Ignore storage errors
    }
  }, [setTheme]);

  // Verify existing server-authoritative admin session on mount
  const verifyExistingSession = useCallback(async () => {
    setCheckingSession(true);
    try {
      const cfg = await fetch('/api/admin/auth/config').then((r) => (r.ok ? r.json() : null)).catch(() => null);
      if (cfg) setAuthConfig(cfg);

      const hasKey = Boolean(getInMemoryAdminKey());
      const sbUser = await getCurrentSupabaseUserSnapshot();
      if (!hasKey && !sbUser) {
        setSession(null);
        return;
      }

      const res = await adminFetch<{ success: boolean; admin: AdminSessionUser }>('/api/admin/me');
      if (res?.admin) {
        setSession(res.admin);
      } else {
        setSession(null);
      }
    } catch {
      setSession(null);
    } finally {
      setCheckingSession(false);
    }
  }, []);

  useEffect(() => {
    void verifyExistingSession();
  }, [verifyExistingSession]);

  // Fetch notifications when signed in
  const loadNotifications = useCallback(async () => {
    if (!session) return;
    try {
      const res = await adminFetch<{
        unreadCount: number;
        notifications: Array<{
          id: string;
          title: string;
          message: string;
          severity: 'info' | 'warning' | 'critical';
          read: boolean;
          createdAt: string;
          linkSection?: AdminSectionId;
        }>;
      }>('/api/admin/notifications');
      setNotifications(
        (res.notifications || []).map((n) => ({
          id: n.id,
          title: n.title,
          message: n.message,
          severity: n.severity,
          read: n.read,
          createdAt: n.createdAt,
          targetSection: n.linkSection,
        }))
      );
      setBadgeCounts((prev) => ({
        ...prev,
        unreadNotifications: res.unreadCount ?? 0,
      }));
    } catch {
      // Non-fatal
    }
  }, [session]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  // Enforce session expiration timer client-side (server also enforces on every call)
  useEffect(() => {
    if (!session?.sessionExpiresAt) return;
    const msLeft = Date.parse(session.sessionExpiresAt) - Date.now();
    if (!Number.isFinite(msLeft)) return;
    if (msLeft <= 0) {
      clearInMemoryAdminKey();
      setSession(null);
      setAuthError('Your administrator session expired. Please sign in again.');
      return;
    }
    const timer = window.setTimeout(() => {
      clearInMemoryAdminKey();
      setSession(null);
      setAuthError('Your administrator session expired. Please sign in again.');
    }, Math.min(msLeft, 2_147_000_000));
    return () => window.clearTimeout(timer);
  }, [session]);

  // Global Cmd/Ctrl + K search shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleAccountLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingAuth(true);
    setAuthError(null);
    try {
      clearInMemoryAdminKey();
      const { error } = await supabaseLoginWithEmail(email, password);
      if (error) {
        setAuthError(error.message || 'Sign-in failed.');
        return;
      }
      const res = await adminFetch<{ admin: AdminSessionUser }>('/api/admin/auth/verify', {
        method: 'POST',
      });
      setSession(res.admin);
      setPassword('');
    } catch (err: any) {
      setAuthError(
        err?.message ||
          'This account does not have administrator access. Public registration is disabled.'
      );
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handleAdminKeyLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = adminKeyInput.trim();
    if (!cleaned) return;
    setSubmittingAuth(true);
    setAuthError(null);
    try {
      const res = await adminFetch<{ admin: AdminSessionUser }>('/api/admin/auth/verify', {
        method: 'POST',
        adminKeyOverride: cleaned,
      });
      // Store only in volatile JS memory (never localStorage/sessionStorage)
      setInMemoryAdminKey(cleaned);
      setAdminKeyInput('');
      setSession(res.admin);
    } catch (err: any) {
      clearInMemoryAdminKey();
      setAuthError(err?.message || 'Invalid administrator key.');
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handleLogout = async () => {
    try {
      await adminFetch('/api/admin/auth/logout', { method: 'POST' });
    } catch {
      // Ignore logout request errors
    }
    clearInMemoryAdminKey();
    if (session?.authMethod === 'supabase_allowlist') {
      await supabaseLogout().catch(() => undefined);
    }
    setSession(null);
    setActiveSection('dashboard');
  };

  const handleMarkAllRead = async () => {
    await adminFetch('/api/admin/notifications/read-all', { method: 'POST' }).catch(() => undefined);
    await loadNotifications();
  };

  const handleMarkRead = async (id: string) => {
    await adminFetch(`/api/admin/notifications/${encodeURIComponent(id)}/read`, {
      method: 'POST',
    }).catch(() => undefined);
    await loadNotifications();
  };

  const filteredSearchItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ALL_SEARCH_ITEMS.filter(
      (item) =>
        (!item.permission || hasAdminPermission(session, item.permission)) &&
        (!q ||
          item.label.toLowerCase().includes(q) ||
          item.group.toLowerCase().includes(q) ||
          item.keywords.includes(q))
    );
  }, [searchQuery, session]);

  if (checkingSession) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F8FC] text-slate-600 dark:bg-[#0B0B0F] dark:text-slate-300">
        <div className="flex items-center gap-3 text-xs font-medium">
          <VizraStarLogo className="h-6 w-6 animate-pulse" />
          <span>Verifying administrator session...</span>
        </div>
      </div>
    );
  }

  // Protected Login Gate (zero public admin registration)
  if (!session) {
    return (
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#F7F8FC] p-4 dark:bg-[#0B0B0F]">
        {/* Ambient crimson wash echoing dashboard aesthetic */}
        <div
          className="pointer-events-none absolute -right-32 -top-32 h-[520px] w-[520px] rounded-full bg-[radial-gradient(circle,rgba(220,20,60,0.14)_0%,rgba(220,20,60,0)_70%)] dark:bg-[radial-gradient(circle,rgba(220,20,60,0.18)_0%,rgba(220,20,60,0)_70%)]"
          aria-hidden="true"
        />

        <div className="relative w-full max-w-md rounded-3xl border border-slate-200/90 bg-white p-8 shadow-[0_18px_50px_rgba(15,23,42,0.08)] dark:border-white/10 dark:bg-[#131318]">
          <div className="flex flex-col items-center text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 dark:bg-rose-500/15">
              <VizraStarLogo className="h-7 w-7" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              VIZRA Admin Control Center
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Restricted operational environment. Authorized administrators only.
            </p>
          </div>

          <div className="mt-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-xs font-semibold dark:bg-white/[0.06]">
            <button
              type="button"
              onClick={() => {
                setLoginMode('account');
                setAuthError(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 transition ${
                loginMode === 'account'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-[#23232C] dark:text-white'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Lock className="h-3.5 w-3.5" /> Admin Account
            </button>
            <button
              type="button"
              onClick={() => {
                setLoginMode('key');
                setAuthError(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 transition ${
                loginMode === 'key'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-[#23232C] dark:text-white'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" /> Admin API Key
            </button>
          </div>

          {authError && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          {loginMode === 'account' ? (
            <form onSubmit={handleAccountLogin} className="mt-5 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Administrator Email
                </label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@vizra.app"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 outline-none focus:border-[#DC143C] focus:bg-white focus:ring-2 focus:ring-[#DC143C]/15 dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Password
                </label>
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 outline-none focus:border-[#DC143C] focus:bg-white focus:ring-2 focus:ring-[#DC143C]/15 dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                />
              </div>
              <button
                type="submit"
                disabled={submittingAuth}
                className="w-full rounded-xl bg-[#DC143C] py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#B91032] disabled:opacity-50"
              >
                {submittingAuth ? 'Verifying Credentials...' : 'Sign In to Control Center'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleAdminKeyLogin} className="mt-5 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Server ADMIN_API_KEY
                </label>
                <input
                  type="password"
                  required
                  autoComplete="off"
                  value={adminKeyInput}
                  onChange={(e) => setAdminKeyInput(e.target.value)}
                  placeholder="Enter server-configured admin key"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-900 outline-none focus:border-[#DC143C] focus:bg-white focus:ring-2 focus:ring-[#DC143C]/15 dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                />
                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Held strictly in volatile memory for this tab only — never stored in browser storage.
                </p>
              </div>
              <button
                type="submit"
                disabled={submittingAuth}
                className="w-full rounded-xl bg-[#DC143C] py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#B91032] disabled:opacity-50"
              >
                {submittingAuth ? 'Validating Key...' : 'Unlock Control Center'}
              </button>
            </form>
          )}

          {authConfig && !authConfig.adminKeyConfigured && !authConfig.allowlistConfigured && (
            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] leading-relaxed text-amber-900 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-200">
              <strong>Setup required:</strong> Configure{' '}
              <code className="font-mono">ADMIN_ALLOWLIST_EMAILS</code> and/or{' '}
              <code className="font-mono">ADMIN_API_KEY</code> in your server environment variables
              before signing in.
            </div>
          )}

          <p className="mt-6 text-center text-[11px] text-slate-400">
            No public admin registration. All access attempts are audited.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative flex min-h-screen bg-[#F7F8FC] text-slate-900 dark:bg-[#0B0B0F] dark:text-slate-100 ${
        resolvedTheme === 'dark' ? 'dark' : ''
      }`}
    >
      {/* Top-right soft crimson blush ambient wash matching reference screenshot */}
      <div
        className="pointer-events-none fixed right-0 top-0 z-0 h-[420px] w-[620px] bg-[radial-gradient(ellipse_at_top_right,rgba(225,29,72,0.12)_0%,rgba(225,29,72,0.03)_42%,transparent_72%)] dark:bg-[radial-gradient(ellipse_at_top_right,rgba(225,29,72,0.10)_0%,transparent_65%)]"
        aria-hidden="true"
      />

      <AdminSidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        session={session}
        pendingProjects={badgeCounts.pendingProjects}
        openTickets={badgeCounts.openTickets}
        unreadNotifications={badgeCounts.unreadNotifications}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onLogout={() => void handleLogout()}
      />

      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <AdminHeader
          session={session}
          systemStatus={badgeCounts.status}
          notifications={notifications}
          onMarkAllRead={() => void handleMarkAllRead()}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onNavigate={setActiveSection}
          onLogout={() => void handleLogout()}
        />

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {activeSection === 'dashboard' && (
            <AdminOverviewView
              session={session}
              onNavigate={setActiveSection}
              onCountsSync={(c) => setBadgeCounts(c)}
            />
          )}
          {activeSection === 'users' && <AdminUsersView session={session} />}
          {activeSection === 'projects' && <AdminProjectsView session={session} />}
          {activeSection === 'content' && <AdminContentView session={session} />}
          {activeSection === 'announcements' && <AdminAnnouncementsView session={session} />}
          {activeSection === 'support' && <AdminSupportView session={session} />}
          {activeSection === 'analytics' && <AdminAnalyticsView session={session} />}
          {activeSection === 'features' && <AdminFeaturesView session={session} />}
          {(activeSection === 'ai-providers' ||
            activeSection === 'ai-models' ||
            activeSection === 'ai-routing' ||
            activeSection === 'ai-fallback' ||
            activeSection === 'ai-health') && (
            <AdminAIControlView
              session={session}
              subtab={activeSection.replace('ai-', '') as AIControlSubTab}
              onSubtabChange={(tab) => setActiveSection(`ai-${tab}` as AdminSectionId)}
            />
          )}
          {(activeSection === 'components-all' || activeSection.startsWith('comp-')) && (
            <AdminComponentsView
              session={session}
              selectedComponentId={
                activeSection === 'components-all' ? null : activeSection.replace('comp-', '')
              }
              onSelectComponent={(id) =>
                setActiveSection(id ? (`comp-${id}` as AdminSectionId) : 'components-all')
              }
              onNavigateAiControl={() => setActiveSection('ai-routing')}
            />
          )}
          {activeSection === 'api-monitoring' && <AdminApiMonitoringView session={session} />}
          {activeSection === 'monetization' && (
            <AdminMonetizationView session={session} subtab="overview" />
          )}
          {activeSection === 'subscriptions' && (
            <AdminMonetizationView session={session} subtab="plans" />
          )}
          {activeSection === 'payments' && (
            <AdminMonetizationView session={session} subtab="payments" />
          )}
          {activeSection === 'system-health' && <AdminSystemHealthView session={session} />}
          {activeSection === 'security' && <AdminSecurityView session={session} />}
          {activeSection === 'audit-logs' && <AdminAuditLogsView session={session} />}
          {activeSection === 'settings' && <AdminSettingsView session={session} />}
          {activeSection === 'roles' && <AdminRolesView session={session} />}
          {activeSection === 'config-history' && <AdminConfigHistoryView session={session} />}
          {activeSection === 'profile' && <AdminProfileView session={session} />}
          {activeSection === 'notifications' && (
            <AdminNotificationsView
              notifications={notifications}
              onMarkAllRead={() => void handleMarkAllRead()}
              onMarkRead={(id) => void handleMarkRead(id)}
              onNavigate={setActiveSection}
            />
          )}
        </main>
      </div>

      {/* Global Command Search Modal (⌘ + K) */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/50 p-4 pt-24 backdrop-blur-[2px]"
          onClick={() => setSearchOpen(false)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#16161C]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 border-b border-slate-100 px-4 py-3 dark:border-white/[0.07]">
              <Search className="h-4 w-4 text-slate-400" />
              <input
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Jump to any admin module..."
                className="flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-white"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto p-2">
              {filteredSearchItems.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-slate-500">
                  No matching admin modules.
                </div>
              ) : (
                filteredSearchItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveSection(item.id);
                      setSearchOpen(false);
                      setSearchQuery('');
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs transition hover:bg-rose-50/70 dark:hover:bg-white/[0.06]"
                  >
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {item.label}
                    </span>
                    <span className="text-[11px] text-slate-400">{item.group}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
