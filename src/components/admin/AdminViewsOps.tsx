import React, { useState, useEffect, useCallback } from 'react';
import {
  Bell,
  CheckCircle2,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserPlus,
} from 'lucide-react';
import {
  adminFetch,
  formatAdminRoleLabel,
  formatRelativeTime,
  formatShortDateTime,
  hasAdminPermission,
  type AdminRole,
  type AdminSessionUser,
} from '../../utils/adminApi';
import {
  AdminCard,
  ConfirmationDialog,
  ErrorState,
  InfoBanner,
  LoadingSkeleton,
  PermissionGuard,
  SectionHeader,
  StatusIndicator,
} from './AdminUI';
import { DataTable, type DataTableColumn } from './DataTable';

// ============================================================================
// 1. MONETIZATION, SUBSCRIPTIONS & PAYMENTS
// ============================================================================

export const AdminMonetizationView: React.FC<{
  session: AdminSessionUser;
  subtab?: 'overview' | 'plans' | 'payments';
}> = ({ session, subtab = 'overview' }) => {
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingPlan, setEditingPlan] = useState<any | null>(null);
  const [saving, setSaving] = useState(false);

  const canManage = hasAdminPermission(session, 'monetization:manage');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminFetch<any>('/api/admin/monetization');
      setData(res);
    } catch (err: any) {
      setError(err?.message || 'Unable to load monetization data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const savePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlan) return;
    setSaving(true);
    try {
      await adminFetch(`/api/admin/monetization/plans/${encodeURIComponent(editingPlan.planId)}`, {
        method: 'PATCH',
        body: {
          name: editingPlan.name,
          description: editingPlan.description,
          monthlyPriceUsd: Number(editingPlan.monthlyPriceUsd),
          yearlyPriceUsd: Number(editingPlan.yearlyPriceUsd),
          limit: Number(editingPlan.limit),
          available: Boolean(editingPlan.available),
          promoLabel: editingPlan.promoLabel,
        },
      });
      setEditingPlan(null);
      await load();
    } catch (err: any) {
      setError(err?.message || 'Unable to update plan.');
    } finally {
      setSaving(false);
    }
  };

  const title =
    subtab === 'plans'
      ? 'Subscription Plans & Tiers'
      : subtab === 'payments'
        ? 'Verified Payment Records'
        : 'Monetization & Revenue';

  const paymentCols: DataTableColumn<any>[] = [
    { key: 'id', header: 'Event ID', render: (r) => <span className="font-mono text-[11px]">{r.id}</span> },
    { key: 'tenant', header: 'Account', render: (r) => r.tenantKey },
    { key: 'plan', header: 'Plan', render: (r) => <span className="capitalize font-medium">{r.planId}</span> },
    { key: 'desc', header: 'Description', render: (r) => r.description },
    { key: 'delta', header: 'Credit Delta', render: (r) => <span className="tabular-nums font-semibold">+{r.delta}</span> },
    { key: 'time', header: 'Timestamp', render: (r) => formatShortDateTime(r.timestamp) },
  ];

  return (
    <PermissionGuard session={session} permission="monetization:read">
      <SectionHeader
        title={title}
        description="Verified billing webhook status, plan catalog configuration, and server-side credit ledger events."
      />

      {error && <ErrorState message={error} onRetry={load} />}
      {loading && !data && <LoadingSkeleton kpis rows={4} />}

      {data && (
        <div className="space-y-5">
          <InfoBanner tone={data.paymentProvider?.configured ? 'success' : 'warning'}>
            <strong>Payment provider status:</strong> {data.paymentProvider?.note}
          </InfoBanner>

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <AdminCard className="p-4">
              <div className="text-[11px] text-slate-500">Verified Revenue (USD)</div>
              <div className="mt-1 text-xl font-bold text-slate-700 dark:text-slate-200">
                {data.revenue?.verifiedTotalUsd !== null
                  ? `$${data.revenue.verifiedTotalUsd}`
                  : 'Data unavailable'}
              </div>
              <div className="mt-0.5 text-[10px] text-slate-400">
                Verified events: {data.revenue?.verifiedEventsCount ?? 0}
              </div>
            </AdminCard>
            <AdminCard className="p-4">
              <div className="text-[11px] text-slate-500">Starter Ledgers</div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {data.subscriptionsSummary?.starter ?? 0}
              </div>
            </AdminCard>
            <AdminCard className="p-4">
              <div className="text-[11px] text-slate-500">Pro Ledgers</div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {data.subscriptionsSummary?.pro ?? 0}
              </div>
            </AdminCard>
            <AdminCard className="p-4">
              <div className="text-[11px] text-slate-500">Studio Ledgers</div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {data.subscriptionsSummary?.studio ?? 0}
              </div>
            </AdminCard>
          </div>

          {subtab !== 'payments' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {(data.plans || []).map((plan: any) => (
                <AdminCard key={plan.planId} className="flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">
                        {plan.name}
                      </h3>
                      <StatusIndicator
                        status={plan.available ? 'online' : 'neutral'}
                        label={plan.available ? 'Available' : 'Hidden'}
                      />
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{plan.description}</p>
                    <div className="mt-4 flex items-baseline gap-1">
                      <span className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                        ${plan.monthlyPriceUsd}
                      </span>
                      <span className="text-xs text-slate-400">/ month</span>
                    </div>
                    <div className="mt-2 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                      <div>Yearly: ${plan.yearlyPriceUsd}</div>
                      <div>Credit quota: {Number(plan.limit || 0).toLocaleString()}</div>
                      <div>Active ledgers: {plan.activeLedgers}</div>
                    </div>
                  </div>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => setEditingPlan({ ...plan })}
                      className="mt-4 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/10"
                    >
                      Edit Plan
                    </button>
                  )}
                </AdminCard>
              ))}
            </div>
          )}

          {subtab !== 'plans' && (
            <div>
              <h2 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
                Billing & Refill Ledger Records
              </h2>
              <DataTable
                data={data.paymentRecords || []}
                columns={paymentCols}
                rowKey={(r) => r.id}
                emptyMessage="No verified payment or refill events recorded yet."
              />
            </div>
          )}
        </div>
      )}

      {editingPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={savePlan}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#16161C]"
          >
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Edit Plan: {editingPlan.planId}
            </h2>
            <div className="mt-4 space-y-3 text-xs">
              <input
                value={editingPlan.name}
                onChange={(e) => setEditingPlan({ ...editingPlan, name: e.target.value })}
                placeholder="Plan name"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
              />
              <textarea
                rows={2}
                value={editingPlan.description}
                onChange={(e) => setEditingPlan({ ...editingPlan, description: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  step="0.01"
                  value={editingPlan.monthlyPriceUsd}
                  onChange={(e) => setEditingPlan({ ...editingPlan, monthlyPriceUsd: e.target.value })}
                  placeholder="Monthly USD"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                />
                <input
                  type="number"
                  step="0.01"
                  value={editingPlan.yearlyPriceUsd}
                  onChange={(e) => setEditingPlan({ ...editingPlan, yearlyPriceUsd: e.target.value })}
                  placeholder="Yearly USD"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                />
              </div>
              <input
                type="number"
                value={editingPlan.limit}
                onChange={(e) => setEditingPlan({ ...editingPlan, limit: e.target.value })}
                placeholder="Quota limit"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
              />
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={Boolean(editingPlan.available)}
                  onChange={(e) => setEditingPlan({ ...editingPlan, available: e.target.checked })}
                />
                Plan available publicly
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingPlan(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold dark:border-white/10"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#DC143C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91032]"
              >
                {saving ? 'Saving...' : 'Save Plan'}
              </button>
            </div>
          </form>
        </div>
      )}
    </PermissionGuard>
  );
};

// ============================================================================
// 2. SYSTEM HEALTH
// ============================================================================

export const AdminSystemHealthView: React.FC<{ session: AdminSessionUser }> = ({ session }) => {
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminFetch<any>('/api/admin/monitoring/health');
      setData(res);
    } catch (err: any) {
      setError(err?.message || 'Unable to run live health checks.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <PermissionGuard session={session} permission="monitoring:read">
      <SectionHeader
        title="System Health"
        description="Live readiness checks across Express gateway, Firestore, Redis, Supabase Auth, AI providers, and external integrations."
        actions={
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#DC143C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#B91032]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Run Live Check
          </button>
        }
      />

      {error && <ErrorState message={error} onRetry={load} />}
      {loading && !data && <LoadingSkeleton rows={4} />}

      {data && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {(data.health?.services || []).map((svc: any) => (
              <AdminCard key={svc.id}>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{svc.name}</h3>
                  <StatusIndicator
                    status={svc.status}
                    label={
                      svc.status === 'online'
                        ? 'Online'
                        : svc.status === 'degraded'
                          ? 'Degraded'
                          : svc.status === 'offline'
                            ? 'Offline'
                            : 'Not Configured'
                    }
                  />
                </div>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{svc.detail}</p>
                {typeof svc.latencyMs === 'number' && (
                  <div className="mt-2 font-mono text-[11px] text-slate-400">
                    Response time: {svc.latencyMs} ms
                  </div>
                )}
              </AdminCard>
            ))}
          </div>

          <AdminCard>
            <h2 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
              Integration Readiness Matrix (No secret values exposed)
            </h2>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {(data.integrationsSummary || []).map((item: any) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 text-xs dark:border-white/[0.06]"
                >
                  <span className="truncate font-medium text-slate-700 dark:text-slate-300">
                    {item.label}
                  </span>
                  <StatusIndicator
                    compact
                    status={item.configured ? 'online' : 'not_configured'}
                    label={item.configured ? 'Configured' : 'Missing'}
                  />
                </div>
              ))}
            </div>
          </AdminCard>
        </div>
      )}
    </PermissionGuard>
  );
};

// ============================================================================
// 3. SECURITY CENTER
// ============================================================================

export const AdminSecurityView: React.FC<{ session: AdminSessionUser }> = ({ session }) => {
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminFetch<any>('/api/admin/security');
      setData(res);
    } catch (err: any) {
      setError(err?.message || 'Unable to load security posture.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <PermissionGuard session={session} permission="security:read">
      <SectionHeader
        title="Security Center"
        description="Active server-side security controls, rate-limiting metrics, SSRF blocks, and failed admin login attempts."
      />

      {error && <ErrorState message={error} onRetry={load} />}
      {loading && !data && <LoadingSkeleton kpis rows={4} />}

      {data && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <AdminCard className="p-4">
              <div className="text-[11px] text-slate-500">Rate Limit Hits</div>
              <div className="mt-1 text-2xl font-bold tabular-nums">{data.summary?.rateLimitHits ?? 0}</div>
            </AdminCard>
            <AdminCard className="p-4">
              <div className="text-[11px] text-slate-500">SSRF Blocks</div>
              <div className="mt-1 text-2xl font-bold tabular-nums">{data.summary?.ssrfBlocks ?? 0}</div>
            </AdminCard>
            <AdminCard className="p-4">
              <div className="text-[11px] text-slate-500">Failed Admin Logins</div>
              <div className="mt-1 text-2xl font-bold tabular-nums">{data.summary?.failedAdminLogins ?? 0}</div>
            </AdminCard>
            <AdminCard className="p-4">
              <div className="text-[11px] text-slate-500">Session Timeout</div>
              <div className="mt-1 text-2xl font-bold tabular-nums">
                {data.summary?.sessionTimeoutMinutes ?? 60}m
              </div>
            </AdminCard>
          </div>

          <AdminCard>
            <h2 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
              Active Enforcement Controls
            </h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {(data.controls || []).map((c: any) => (
                <div
                  key={c.name}
                  className="flex items-start gap-3 rounded-xl border border-slate-100 p-3 dark:border-white/[0.06]"
                >
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">{c.name}</div>
                    <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {c.detail}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </AdminCard>
        </div>
      )}
    </PermissionGuard>
  );
};

// ============================================================================
// 4. IMMUTABLE AUDIT LOGS
// ============================================================================

export const AdminAuditLogsView: React.FC<{ session: AdminSessionUser }> = ({ session }) => {
  const [logs, setLogs] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [resultFilter, setResultFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        perPage: '30',
        result: resultFilter,
        ...(search.trim() ? { search: search.trim() } : {}),
      });
      const res = await adminFetch<any>(`/api/admin/audit-logs?${qs.toString()}`);
      setLogs(res.logs || []);
      setTotalPages(res.pagination?.totalPages || 1);
      setTotal(res.pagination?.total || 0);
    } catch (err: any) {
      setError(err?.message || 'Unable to load audit logs.');
    } finally {
      setLoading(false);
    }
  }, [page, search, resultFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const columns: DataTableColumn<any>[] = [
    { key: 'time', header: 'Timestamp', render: (l) => <span className="whitespace-nowrap">{formatShortDateTime(l.timestamp)}</span> },
    { key: 'action', header: 'Action', render: (l) => <span className="font-mono text-[11px] font-semibold">{l.action}</span> },
    { key: 'actor', header: 'Administrator', render: (l) => <span>{l.adminEmail} <span className="text-slate-400">({l.role})</span></span> },
    { key: 'resource', header: 'Resource', render: (l) => <span className="font-mono text-[11px]">{l.resourceType}:{l.resourceId}</span> },
    {
      key: 'result',
      header: 'Result',
      render: (l) => (
        <StatusIndicator
          status={l.result === 'success' ? 'approved' : l.result === 'denied' ? 'warning' : 'rejected'}
          label={l.result}
        />
      ),
    },
    { key: 'reason', header: 'Reason', render: (l) => <span className="text-[11px] text-slate-500">{l.reason || '—'}</span> },
  ];

  return (
    <PermissionGuard session={session} permission="audit:read">
      <SectionHeader
        title="Immutable Audit Logs"
        description="Append-only record of administrative sign-ins, moderation decisions, config changes, and access revocations. Cannot be edited or deleted."
      />
      {error && <ErrorState message={error} onRetry={load} />}
      <DataTable
        data={logs}
        columns={columns}
        rowKey={(l) => l.eventId}
        searchValue={search}
        onSearchChange={(v) => {
          setPage(1);
          setSearch(v);
        }}
        searchPlaceholder="Search action, admin email, or resource..."
        loading={loading}
        page={page}
        totalPages={totalPages}
        totalItems={total}
        onPageChange={setPage}
        filters={
          <select
            value={resultFilter}
            onChange={(e) => {
              setPage(1);
              setResultFilter(e.target.value);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200"
          >
            <option value="all">All Results</option>
            <option value="success">Success</option>
            <option value="denied">Denied</option>
            <option value="failed">Failed</option>
          </select>
        }
      />
    </PermissionGuard>
  );
};

// ============================================================================
// 5. PLATFORM SETTINGS
// ============================================================================

export const AdminSettingsView: React.FC<{ session: AdminSessionUser }> = ({ session }) => {
  const [settings, setSettings] = useState<any | null>(null);
  const [envStatus, setEnvStatus] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [confirmMaint, setConfirmMaint] = useState(false);

  const canManage = hasAdminPermission(session, 'settings:manage');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminFetch<any>('/api/admin/settings');
      setSettings(res.settings);
      setEnvStatus(res.envStatus || {});
    } catch (err: any) {
      setError(err?.message || 'Unable to load settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const saveSettings = async (patch: Record<string, unknown>) => {
    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await adminFetch<any>('/api/admin/settings', {
        method: 'PATCH',
        body: patch,
      });
      setSettings(res.settings);
      setSuccessMsg('Platform settings saved and logged.');
    } catch (err: any) {
      setError(err?.message || 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <PermissionGuard session={session} permission="settings:read">
      <SectionHeader
        title="Platform Settings"
        description="Global configuration, maintenance mode safeguard, session timeout, and environment readiness flags."
      />

      {successMsg && (
        <InfoBanner tone="success" className="mb-4">
          {successMsg}
        </InfoBanner>
      )}
      {error && <ErrorState message={error} onRetry={load} />}
      {loading && !settings && <LoadingSkeleton rows={5} />}

      {settings && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <AdminCard className="lg:col-span-7 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">General Configuration</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                  Platform Name
                </label>
                <input
                  disabled={!canManage}
                  value={settings.platformName || ''}
                  onChange={(e) => setSettings({ ...settings, platformName: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                  Support Email
                </label>
                <input
                  disabled={!canManage}
                  value={settings.supportEmail || ''}
                  onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                />
              </div>
            </div>
            <div className="text-xs">
              <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                Admin Session Timeout (minutes)
              </label>
              <input
                type="number"
                min={15}
                max={480}
                disabled={!canManage}
                value={settings.sessionTimeoutMinutes || 60}
                onChange={(e) =>
                  setSettings({ ...settings, sessionTimeoutMinutes: Number(e.target.value) })
                }
                className="w-40 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 tabular-nums dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
              />
            </div>

            <div className="space-y-2 border-t border-slate-100 pt-3 text-xs dark:border-white/[0.06]">
              {[
                ['allowProjectSubmissions', 'Allow public project submissions'],
                ['allowNewsletterSignups', 'Allow newsletter & early-access signups'],
                ['requireEmailVerification', 'Require verified email on admin sign-in'],
                ['publicAnnouncementsBanner', 'Display published announcements banner'],
              ].map(([key, label]) => (
                <label key={key} className="flex items-center justify-between gap-2 py-1">
                  <span className="text-slate-700 dark:text-slate-300">{label}</span>
                  <input
                    type="checkbox"
                    disabled={!canManage}
                    checked={Boolean(settings[key])}
                    onChange={(e) => setSettings({ ...settings, [key]: e.target.checked })}
                  />
                </label>
              ))}
            </div>

            {canManage && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-white/[0.06]">
                <button
                  type="button"
                  onClick={() =>
                    settings.maintenanceMode
                      ? void saveSettings({ maintenanceMode: false, reason: 'Maintenance window completed' })
                      : setConfirmMaint(true)
                  }
                  className={`rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                    settings.maintenanceMode
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300'
                  }`}
                >
                  {settings.maintenanceMode ? 'Disable Maintenance Mode' : 'Enable Maintenance Mode'}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    void saveSettings({
                      platformName: settings.platformName,
                      supportEmail: settings.supportEmail,
                      sessionTimeoutMinutes: settings.sessionTimeoutMinutes,
                      allowProjectSubmissions: settings.allowProjectSubmissions,
                      allowNewsletterSignups: settings.allowNewsletterSignups,
                      requireEmailVerification: settings.requireEmailVerification,
                      publicAnnouncementsBanner: settings.publicAnnouncementsBanner,
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#DC143C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91032]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {saving ? 'Saving...' : 'Save Settings'}
                </button>
              </div>
            )}
          </AdminCard>

          <AdminCard className="lg:col-span-5">
            <h2 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
              Environment Readiness (Boolean Flags Only)
            </h2>
            <div className="divide-y divide-slate-100 text-xs dark:divide-white/[0.06]">
              {[
                ['Gemini API Key', envStatus.geminiConfigured],
                ['Groq API Key', envStatus.groqConfigured],
                ['OpenRouter API Key', envStatus.openRouterConfigured],
                ['Supabase Public Client', envStatus.supabaseConfigured],
                ['Supabase Service Role Key', envStatus.supabaseServiceRoleConfigured],
                ['Upstash Redis', envStatus.redisConfigured],
                ['Admin API Key', envStatus.adminKeyConfigured],
                ['Email Service', envStatus.emailConfigured],
              ].map(([label, ok]) => (
                <div key={String(label)} className="flex items-center justify-between py-2.5">
                  <span className="text-slate-600 dark:text-slate-300">{label}</span>
                  <StatusIndicator
                    compact
                    status={ok ? 'online' : 'not_configured'}
                    label={ok ? 'Configured' : 'Missing'}
                  />
                </div>
              ))}
            </div>
          </AdminCard>
        </div>
      )}

      <ConfirmationDialog
        open={confirmMaint}
        title="Enable Maintenance Mode?"
        description="This flags the platform as under maintenance and logs the change permanently in the audit log."
        confirmLabel="Enable Maintenance"
        destructive
        onConfirm={async (reason) => {
          setConfirmMaint(false);
          await saveSettings({ maintenanceMode: true, confirmed: true, reason });
        }}
        onClose={() => setConfirmMaint(false)}
      />
    </PermissionGuard>
  );
};

// ============================================================================
// 6. ROLES & PERMISSIONS
// ============================================================================

export const AdminRolesView: React.FC<{ session: AdminSessionUser }> = ({ session }) => {
  const [admins, setAdmins] = useState<any[]>([]);
  const [roleDefs, setRoleDefs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAssign, setShowAssign] = useState(false);
  const [form, setForm] = useState<{ email: string; displayName: string; role: AdminRole; reason: string }>({
    email: '',
    displayName: '',
    role: 'moderator',
    reason: '',
  });
  const [saving, setSaving] = useState(false);

  const canManage = hasAdminPermission(session, 'roles:manage');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminFetch<any>('/api/admin/roles');
      setAdmins(res.admins || []);
      setRoleDefs(res.roleDefinitions || []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load roles & access list.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await adminFetch('/api/admin/roles/assign', {
        method: 'POST',
        body: { ...form, confirmed: true },
      });
      setShowAssign(false);
      setForm({ email: '', displayName: '', role: 'moderator', reason: '' });
      await load();
    } catch (err: any) {
      setError(err?.message || 'Failed to assign admin role.');
    } finally {
      setSaving(false);
    }
  };

  const revokeRole = async (id: string) => {
    try {
      await adminFetch(`/api/admin/roles/${encodeURIComponent(id)}`, { method: 'DELETE' });
      await load();
    } catch (err: any) {
      setError(err?.message || 'Failed to revoke access.');
    }
  };

  return (
    <PermissionGuard session={session} permission="roles:read">
      <SectionHeader
        title="Roles & Permissions"
        description="Explicit administrator provisioning and server-enforced RBAC matrix. Public admin signup is permanently disabled."
        actions={
          canManage && (
            <button
              type="button"
              onClick={() => setShowAssign(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#DC143C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#B91032]"
            >
              <UserPlus className="h-3.5 w-3.5" /> Provision Admin
            </button>
          )
        }
      />

      {error && <ErrorState message={error} onRetry={load} />}
      {loading && admins.length === 0 && <LoadingSkeleton rows={4} />}

      <div className="space-y-5">
        <DataTable
          data={admins}
          rowKey={(a) => a.id}
          columns={[
            {
              key: 'admin',
              header: 'Administrator',
              render: (a) => (
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white">{a.displayName}</div>
                  <div className="text-[11px] text-slate-500">{a.email}</div>
                </div>
              ),
            },
            { key: 'role', header: 'Role', render: (a) => formatAdminRoleLabel(a.role) },
            {
              key: 'source',
              header: 'Provisioned Via',
              render: (a) => (
                <span className="font-mono text-[11px]">
                  {a.source === 'env_allowlist' ? 'ENV Allowlist' : 'Control Center'}
                </span>
              ),
            },
            {
              key: 'action',
              header: 'Revoke',
              render: (a) =>
                canManage && a.source !== 'env_allowlist' ? (
                  <button
                    type="button"
                    onClick={() => void revokeRole(a.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                    aria-label="Revoke admin access"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <span className="text-[11px] text-slate-400">Protected</span>
                ),
            },
          ]}
        />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {roleDefs.map((rd: any) => (
            <AdminCard key={rd.role}>
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-[#DC143C]" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">{rd.label}</h3>
              </div>
              <p className="mt-1 text-xs text-slate-500">{rd.description}</p>
              <div className="mt-3 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                {rd.permissions?.length || 0} granular permissions enforced server-side.
              </div>
            </AdminCard>
          ))}
        </div>
      </div>

      {showAssign && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={handleAssign}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#16161C]"
          >
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Provision Administrator Access
            </h2>
            <div className="mt-4 space-y-3 text-xs">
              <input
                required
                type="email"
                placeholder="Verified account email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
              />
              <input
                placeholder="Display name"
                value={form.displayName}
                onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
              />
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as AdminRole })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
              >
                <option value="super_admin">Super Admin</option>
                <option value="admin">Administrator</option>
                <option value="moderator">Moderator</option>
                <option value="analyst">Analyst</option>
                <option value="support">Support</option>
              </select>
              <textarea
                required
                minLength={4}
                rows={2}
                placeholder="Audit reason for granting admin access..."
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAssign(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold dark:border-white/10"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#DC143C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91032]"
              >
                {saving ? 'Provisioning...' : 'Grant Access'}
              </button>
            </div>
          </form>
        </div>
      )}
    </PermissionGuard>
  );
};

// ============================================================================
// 7. ADMIN PROFILE & NOTIFICATIONS
// ============================================================================

export const AdminProfileView: React.FC<{ session: AdminSessionUser }> = ({ session }) => (
  <div>
    <SectionHeader
      title="Administrator Profile"
      description="Your active server-verified administrative session and granted permission scope."
    />
    <AdminCard className="max-w-2xl space-y-4">
      <div className="flex items-center gap-4">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#B90E32] text-xl font-bold text-white">
          {(session.displayName || session.email || 'A').charAt(0).toUpperCase()}
        </div>
        <div>
          <div className="text-lg font-bold text-slate-900 dark:text-white">{session.displayName}</div>
          <div className="text-xs text-slate-500">{session.email}</div>
          <div className="mt-1">
            <StatusIndicator status="online" label={formatAdminRoleLabel(session.role)} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 text-xs sm:grid-cols-2 dark:border-white/[0.06]">
        <div className="rounded-xl bg-slate-50 p-3 dark:bg-white/[0.04]">
          <div className="text-slate-500">Authentication Method</div>
          <div className="mt-1 font-semibold">
            {session.authMethod === 'admin_api_key' ? 'Server Admin Key (in-memory)' : 'Supabase Verified Allowlist'}
          </div>
        </div>
        <div className="rounded-xl bg-slate-50 p-3 dark:bg-white/[0.04]">
          <div className="text-slate-500">Session Expires</div>
          <div className="mt-1 font-semibold">{formatShortDateTime(session.sessionExpiresAt)}</div>
        </div>
      </div>

      <div className="border-t border-slate-100 pt-4 dark:border-white/[0.06]">
        <div className="mb-2 text-xs font-bold text-slate-900 dark:text-white">
          Granted Permissions ({session.permissions.length})
        </div>
        <div className="flex flex-wrap gap-1.5">
          {session.permissions.map((perm) => (
            <span
              key={perm}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[10px] text-slate-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300"
            >
              {perm}
            </span>
          ))}
        </div>
      </div>
    </AdminCard>
  </div>
);

export const AdminNotificationsView: React.FC<{
  notifications: any[];
  onMarkAllRead: () => void;
  onMarkRead: (id: string) => void;
  onNavigate: (section: any) => void;
}> = ({ notifications, onMarkAllRead, onMarkRead, onNavigate }) => (
  <div>
    <SectionHeader
      title="Notifications"
      description="Real operational alerts triggered by provider probes, project submissions, and security events."
      actions={
        notifications.some((n) => !n.read) && (
          <button
            type="button"
            onClick={onMarkAllRead}
            className="rounded-xl bg-[#DC143C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#B91032]"
          >
            Mark All Read
          </button>
        )
      }
    />

    {notifications.length === 0 ? (
      <AdminCard className="py-12 text-center text-xs text-slate-500">
        <Bell className="mx-auto mb-2 h-6 w-6 text-slate-300 dark:text-slate-600" />
        No administrative alerts yet.
      </AdminCard>
    ) : (
      <div className="space-y-2.5">
        {notifications.map((n) => (
          <AdminCard
            key={n.id}
            className={`flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between ${
              !n.read ? 'border-rose-200 bg-rose-50/30 dark:border-rose-500/25 dark:bg-rose-500/[0.05]' : ''
            }`}
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-slate-900 dark:text-white">{n.title}</span>
                <StatusIndicator
                  status={n.severity === 'critical' ? 'offline' : n.severity === 'warning' ? 'warning' : 'info'}
                  label={n.severity}
                />
              </div>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{n.message}</p>
              <div className="mt-1 text-[10px] text-slate-400">{formatRelativeTime(n.createdAt)}</div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {n.linkSection && (
                <button
                  type="button"
                  onClick={() => onNavigate(n.linkSection)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-200"
                >
                  Open
                </button>
              )}
              {!n.read && (
                <button
                  type="button"
                  onClick={() => onMarkRead(n.id)}
                  className="rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-white dark:bg-[#DC143C]"
                >
                  Mark Read
                </button>
              )}
            </div>
          </AdminCard>
        ))}
      </div>
    )}
  </div>
);

// ============================================================================
// 8. UNIFIED CONFIGURATION HISTORY & ROLLBACK
// ============================================================================

export const AdminConfigHistoryView: React.FC<{ session: AdminSessionUser | null }> = ({
  session,
}) => {
  const canManage = hasAdminPermission(session, 'settings:manage');
  const [scope, setScope] = useState<'all' | 'ai_routing' | 'platform_settings' | 'feature_flag'>('all');
  const [snapshots, setSnapshots] = useState<
    Array<{
      id: string;
      scope: string;
      resourceId: string;
      version: number;
      summary: string;
      changedBy: string;
      changedAt: string;
      reason: string;
      result: string;
      rolledBackAt?: string;
      rolledBackBy?: string;
    }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rollbackTarget, setRollbackTarget] = useState<{ id: string; summary: string; version: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ tone: 'success' | 'warning'; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminFetch<{ snapshots: typeof snapshots }>(
        `/api/admin/config/history?scope=${encodeURIComponent(scope)}`
      );
      setSnapshots(res.snapshots || []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load configuration history.');
    } finally {
      setLoading(false);
    }
  }, [scope]);

  useEffect(() => {
    void load();
  }, [load]);

  const confirmRollback = async (reason: string) => {
    if (!rollbackTarget) return;
    setBusy(true);
    try {
      await adminFetch(`/api/admin/config/rollback/${encodeURIComponent(rollbackTarget.id)}`, {
        method: 'POST',
        body: JSON.stringify({ confirmed: true, reason }),
      });
      setRollbackTarget(null);
      await load();
      setToast({
        tone: 'success',
        text: `Rolled back snapshot v${rollbackTarget.version} and recorded a new restored version.`,
      });
      window.setTimeout(() => setToast(null), 4500);
    } catch (err: any) {
      setToast({ tone: 'warning', text: err?.message || 'Rollback failed.' });
      window.setTimeout(() => setToast(null), 4500);
    } finally {
      setBusy(false);
    }
  };

  return (
    <PermissionGuard session={session} permission="settings:read">
      <SectionHeader
        title="Configuration History"
        description="Versioned snapshots across AI routing, feature flags, and platform settings with audited rollback (zero secrets stored)."
        actions={
          <select
            value={scope}
            onChange={(e) => setScope(e.target.value as any)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 dark:border-white/10 dark:bg-[#1C1C24] dark:text-slate-200"
          >
            <option value="all">All Scopes</option>
            <option value="ai_routing">AI Routing</option>
            <option value="feature_flag">Feature Flags</option>
            <option value="platform_settings">Platform Settings</option>
          </select>
        }
      />

      {toast && (
        <InfoBanner tone={toast.tone} className="mb-4">
          {toast.text}
        </InfoBanner>
      )}

      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : snapshots.length === 0 ? (
        <AdminCard className="py-12 text-center text-xs text-slate-500">
          No configuration snapshots recorded yet. Changes to AI routing, feature flags, and platform settings automatically create snapshots here.
        </AdminCard>
      ) : (
        <DataTable
          data={snapshots}
          rowKey={(s) => s.id}
          columns={[
            {
              key: 'ver',
              header: 'Version',
              render: (s) => (
                <div>
                  <span className="font-mono text-xs font-bold text-[#DC143C]">v{s.version}</span>
                  <div className="text-[10px] uppercase text-slate-400">{s.scope.replace('_', ' ')}</div>
                </div>
              ),
            },
            {
              key: 'summary',
              header: 'Change Summary',
              render: (s) => (
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white">{s.summary}</div>
                  <div className="text-[11px] text-slate-500">{s.reason}</div>
                </div>
              ),
            },
            {
              key: 'actor',
              header: 'Changed By',
              render: (s) => (
                <div className="text-xs">
                  <div className="font-medium text-slate-700 dark:text-slate-300">{s.changedBy}</div>
                  <div className="text-[10px] text-slate-400">{formatShortDateTime(s.changedAt)}</div>
                </div>
              ),
            },
            {
              key: 'result',
              header: 'State',
              render: (s) => (
                <StatusIndicator
                  compact
                  status={s.result === 'rolled_back' ? 'warning' : s.result === 'failed' ? 'offline' : 'approved'}
                  label={s.result === 'rolled_back' ? 'Rolled back' : s.result === 'failed' ? 'Failed' : 'Applied'}
                />
              ),
            },
            {
              key: 'actions',
              header: 'Action',
              render: (s) =>
                canManage && s.result === 'applied' ? (
                  <button
                    type="button"
                    onClick={() =>
                      setRollbackTarget({ id: s.id, summary: s.summary, version: s.version })
                    }
                    className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-[#DC143C] hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                  >
                    Rollback
                  </button>
                ) : (
                  <span className="text-[11px] text-slate-400">—</span>
                ),
            },
          ]}
        />
      )}

      <ConfirmationDialog
        open={Boolean(rollbackTarget)}
        title={`Rollback Snapshot v${rollbackTarget?.version ?? ''}`}
        description={`This restores the previous configuration before "${rollbackTarget?.summary || ''}" and creates a new audited snapshot.`}
        confirmLabel="Confirm Rollback"
        destructive
        busy={busy}
        onConfirm={confirmRollback}
        onClose={() => setRollbackTarget(null)}
      />
    </PermissionGuard>
  );
};

