import React, { useState, useEffect, useCallback } from 'react';
import {
  Activity,
  Download,
  Eye,
  Plus,
  Printer,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  adminFetch,
  downloadCsvFile,
  formatCompactNumber,
  formatShortDateTime,
  formatUptimeDuration,
  hasAdminPermission,
  type AdminSessionUser,
} from '../../utils/adminApi';
import {
  AdminCard,
  ErrorState,
  InfoBanner,
  LoadingSkeleton,
  PermissionGuard,
  SectionHeader,
  StatCard,
  StatusIndicator,
} from './AdminUI';
import { AreaSplineChart, HorizontalBarBreakdown } from './AnalyticsChart';
import { DataTable, type DataTableColumn } from './DataTable';

// ============================================================================
// 1. ANALYTICS & REPORTING (+ SAFE CSV EXPORT & PRINT)
// ============================================================================

export const AdminAnalyticsView: React.FC<{ session: AdminSessionUser }> = ({ session }) => {
  const [range, setRange] = useState<'7d' | '30d' | '90d'>('30d');
  const [trafficMetric, setTrafficMetric] = useState<'visitors' | 'pageViews'>('visitors');
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAddMilestone, setShowAddMilestone] = useState(false);
  const [milestoneForm, setMilestoneForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    visitorsMillions: '',
    pageViewsMillions: '',
    notes: '',
  });
  const [savingMilestone, setSavingMilestone] = useState(false);

  const canExport = hasAdminPermission(session, 'analytics:export');
  const canRecordMilestone = hasAdminPermission(session, 'settings:manage');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminFetch<any>(`/api/admin/analytics?range=${range}`);
      setData(res);
    } catch (err: any) {
      setError(err?.message || 'Unable to load analytics.');
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleRecordMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingMilestone(true);
    setError(null);
    try {
      await adminFetch('/api/admin/analytics/milestones', {
        method: 'POST',
        body: {
          date: milestoneForm.date,
          visitorsMillions: Number(milestoneForm.visitorsMillions),
          pageViewsMillions: Number(milestoneForm.pageViewsMillions),
          notes: milestoneForm.notes,
        },
      });
      setShowAddMilestone(false);
      setMilestoneForm({
        date: new Date().toISOString().slice(0, 10),
        visitorsMillions: '',
        pageViewsMillions: '',
        notes: '',
      });
      await load();
    } catch (err: any) {
      setError(err?.message || 'Unable to record traffic milestone.');
    } finally {
      setSavingMilestone(false);
    }
  };

  const handleExportCsv = () => {
    if (!data?.series) return;
    downloadCsvFile(
      `vizra-analytics-${range}.csv`,
      [
        'Date',
        'API Requests',
        'AI Requests',
        'Chat',
        'Music',
        'Science',
        'Research',
        'Errors',
        'Projects',
        'Tickets',
        'Safety Reports',
      ],
      data.series.map((b: any) => [
        b.date,
        b.apiRequests,
        b.aiRequests,
        b.chatRequests,
        b.musicRequests,
        b.scienceRequests,
        b.researchRequests,
        b.errors,
        b.projectSubmissions,
        b.contactTickets,
        b.safetyReports,
      ])
    );
  };

  const milestones: any[] = data?.reportedTraffic?.milestones || [];
  const latestMilestone = data?.reportedTraffic?.latest || null;
  const visitorsGrowthPct: number | null = data?.reportedTraffic?.visitorsGrowthPct ?? null;
  const pageViewsGrowthPct: number | null = data?.reportedTraffic?.pageViewsGrowthPct ?? null;

  // Build smooth growing chart points strictly from persisted internal milestones
  const reportedSeries = milestones.map((m) => ({
    label: m.label || String(m.date || '').slice(5),
    value: Number(trafficMetric === 'visitors' ? m.visitorsMillions : m.pageViewsMillions),
  }));

  const visitorSpark = milestones.map((m) => Number(m.visitorsMillions || 0));
  const pageViewSpark = milestones.map((m) => Number(m.pageViewsMillions || 0));

  return (
    <PermissionGuard session={session} permission="analytics:read">
      <SectionHeader
        title="Analytics & Reports"
        description="Internally reported traffic milestones alongside live server-side observability buckets."
        actions={
          <>
            <select
              value={range}
              onChange={(e) => setRange(e.target.value as '7d' | '30d' | '90d')}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200"
            >
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="90d">Last 90 Days</option>
            </select>
            {canRecordMilestone && (
              <button
                type="button"
                onClick={() => setShowAddMilestone(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200"
              >
                <Plus className="h-3.5 w-3.5" /> Record Snapshot
              </button>
            )}
            {canExport && data?.series && (
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200"
              >
                <Download className="h-3.5 w-3.5" /> Export CSV
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#DC143C] px-3 py-2 text-xs font-semibold text-white hover:bg-[#B91032]"
            >
              <Printer className="h-3.5 w-3.5" /> Print Report
            </button>
          </>
        }
      />

      {error && <ErrorState message={error} onRetry={load} />}
      {loading && !data && <LoadingSkeleton kpis rows={5} />}

      {data && (
        <div className="space-y-5">
          {/* Primary Reported Traffic KPIs + Live Observed API Metrics */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              tone="crimson"
              icon={<Users className="h-5 w-5" />}
              value={latestMilestone?.visitorsDisplay || 'Data unavailable'}
              unavailable={!latestMilestone}
              label="Total Visitors"
              delta={
                visitorsGrowthPct !== null
                  ? {
                      value: `${visitorsGrowthPct >= 0 ? '+' : ''}${visitorsGrowthPct}% vs ${data.reportedTraffic?.previous?.label || 'prior'} (reported)`,
                      positive: visitorsGrowthPct >= 0,
                    }
                  : undefined
              }
              sublabel={latestMilestone ? 'Reported internal milestone' : undefined}
              sparkline={visitorSpark}
              source={latestMilestone?.source}
            />
            <StatCard
              tone="blue"
              icon={<Eye className="h-5 w-5" />}
              value={latestMilestone?.pageViewsDisplay || 'Data unavailable'}
              unavailable={!latestMilestone}
              label="Page Views"
              delta={
                pageViewsGrowthPct !== null
                  ? {
                      value: `${pageViewsGrowthPct >= 0 ? '+' : ''}${pageViewsGrowthPct}% vs ${data.reportedTraffic?.previous?.label || 'prior'} (reported)`,
                      positive: pageViewsGrowthPct >= 0,
                    }
                  : undefined
              }
              sublabel={latestMilestone ? 'Reported internal milestone' : undefined}
              sparkline={pageViewSpark}
              source={latestMilestone?.source}
            />
            <StatCard
              tone="violet"
              icon={<Activity className="h-5 w-5" />}
              value={formatCompactNumber(data.totals?.apiRequests ?? 0)}
              label="Observed API Requests"
              sublabel={`AI calls: ${formatCompactNumber(data.totals?.aiRequests ?? 0)}`}
              source="Express observability daily buckets"
            />
            <StatCard
              tone="emerald"
              icon={<Zap className="h-5 w-5" />}
              value={`${data.runtimeSnapshot?.avgLatencyMs ?? 0} ms`}
              label="Avg Latency"
              sublabel={`P95: ${data.runtimeSnapshot?.p95LatencyMs ?? 0} ms · Errors: ${formatCompactNumber(data.totals?.errors ?? 0)}`}
              source="Express observability middleware"
            />
          </div>

          <InfoBanner tone="info">
            <strong>Data source transparency:</strong> Visitors (<strong>{latestMilestone?.visitorsDisplay || '—'}</strong>) and
            Page Views (<strong>{latestMilestone?.pageViewsDisplay || '—'}</strong>) are stored as{' '}
            <strong>reported internal milestones</strong> (awaiting external third-party verification).{' '}
            {data.dataSource?.externalGa4Note} Server API requests and latency below reflect live
            observed Express traffic only.
          </InfoBanner>

          {/* Growing Traffic Milestones Graph */}
          <AdminCard>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-[#DC143C] dark:bg-rose-500/15 dark:text-rose-400">
                  <TrendingUp className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
                    Reported Traffic Growth ({trafficMetric === 'visitors' ? 'Visitors' : 'Page Views'} in Millions)
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Progression across {milestones.length} recorded internal milestone{milestones.length === 1 ? '' : 's'} · Status: Reported Internal
                  </p>
                </div>
              </div>

              <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setTrafficMetric('visitors')}
                  className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${
                    trafficMetric === 'visitors'
                      ? 'bg-[#DC143C] text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  Visitors ({latestMilestone?.visitorsDisplay || '—'})
                </button>
                <button
                  type="button"
                  onClick={() => setTrafficMetric('pageViews')}
                  className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${
                    trafficMetric === 'pageViews'
                      ? 'bg-[#2563EB] text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  Page Views ({latestMilestone?.pageViewsDisplay || '—'})
                </button>
              </div>
            </div>

            <AreaSplineChart
              data={reportedSeries}
              height={250}
              color={trafficMetric === 'visitors' ? '#DC143C' : '#2563EB'}
              valueLabel={trafficMetric === 'visitors' ? 'M visitors (reported)' : 'M page views (reported)'}
              emptyMessage="No internal traffic milestones recorded yet."
            />

            {milestones.length > 0 && (
              <div className="mt-4 grid grid-cols-1 gap-2 border-t border-slate-100 pt-3 sm:grid-cols-2 lg:grid-cols-3 dark:border-white/[0.07]">
                {milestones.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-white/[0.03]"
                  >
                    <div>
                      <div className="font-semibold text-slate-800 dark:text-slate-200">{m.date}</div>
                      <div className="text-[10px] text-slate-500">Reported internal</div>
                    </div>
                    <div className="text-right tabular-nums">
                      <div className="font-bold text-[#DC143C] dark:text-rose-400">{m.visitorsDisplay} visitors</div>
                      <div className="text-[11px] font-medium text-blue-600 dark:text-blue-400">{m.pageViewsDisplay} views</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </AdminCard>

          <AdminCard>
            <h2 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
              Live Observed Server API Request Trend ({range.toUpperCase()})
            </h2>
            <AreaSplineChart
              data={(data.series || []).map((b: any) => ({
                label: String(b.date || '').slice(5),
                value: Number(b.apiRequests || 0),
              }))}
              height={220}
              valueLabel="API requests"
            />
          </AdminCard>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <AdminCard>
              <h2 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
                AI Workload Breakdown ({range.toUpperCase()})
              </h2>
              <HorizontalBarBreakdown
                items={[
                  { label: 'AI Chat', value: data.totals?.chatRequests || 0, color: '#DC143C' },
                  { label: 'Search Grounding', value: data.totals?.researchRequests || 0, color: '#2563EB' },
                  { label: 'Music Generation', value: data.totals?.musicRequests || 0, color: '#7C3AED' },
                  { label: 'Science Workbench', value: data.totals?.scienceRequests || 0, color: '#16A34A' },
                ]}
              />
            </AdminCard>

            <AdminCard>
              <h2 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
                Status Code Distribution (Since Boot)
              </h2>
              <HorizontalBarBreakdown
                items={Object.entries(data.runtimeSnapshot?.statusCodes || {})
                  .map(([code, count]) => ({
                    label: `HTTP ${code}`,
                    value: Number(count || 0),
                    color: code.startsWith('2')
                      ? '#16A34A'
                      : code.startsWith('4')
                        ? '#D97706'
                        : code.startsWith('5')
                          ? '#DC143C'
                          : '#64748B',
                  }))
                  .sort((a, b) => b.value - a.value)
                  .slice(0, 6)}
              />
            </AdminCard>
          </div>
        </div>
      )}

      {showAddMilestone && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={handleRecordMilestone}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#16161C]"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Record Internal Traffic Snapshot
              </h2>
              <button
                type="button"
                onClick={() => setShowAddMilestone(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Logged as a self-reported internal milestone in the audit trail.
            </p>
            <div className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">Date</label>
                <input
                  required
                  type="date"
                  value={milestoneForm.date}
                  onChange={(e) => setMilestoneForm({ ...milestoneForm, date: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                    Visitors (Millions)
                  </label>
                  <input
                    required
                    type="number"
                    step="0.1"
                    min="0"
                    placeholder="e.g. 43.5"
                    value={milestoneForm.visitorsMillions}
                    onChange={(e) => setMilestoneForm({ ...milestoneForm, visitorsMillions: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 tabular-nums dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                    Page Views (Millions)
                  </label>
                  <input
                    required
                    type="number"
                    step="0.1"
                    min="0"
                    placeholder="e.g. 45"
                    value={milestoneForm.pageViewsMillions}
                    onChange={(e) => setMilestoneForm({ ...milestoneForm, pageViewsMillions: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 tabular-nums dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">Notes (optional)</label>
                <input
                  value={milestoneForm.notes}
                  onChange={(e) => setMilestoneForm({ ...milestoneForm, notes: e.target.value })}
                  placeholder="Source or reporting context..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddMilestone(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold dark:border-white/10"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingMilestone}
                className="rounded-xl bg-[#DC143C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91032] disabled:opacity-50"
              >
                {savingMilestone ? 'Saving...' : 'Save Snapshot'}
              </button>
            </div>
          </form>
        </div>
      )}
    </PermissionGuard>
  );
};

// ============================================================================
// 2. FEATURE USAGE & FEATURE FLAGS
// ============================================================================

export const AdminFeaturesView: React.FC<{ session: AdminSessionUser }> = ({ session }) => {
  const [features, setFeatures] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const canManage = hasAdminPermission(session, 'features:manage');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminFetch<{ features: any[] }>('/api/admin/features');
      setFeatures(res.features || []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load feature flags.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleFlag = async (flag: any) => {
    setUpdatingId(flag.id);
    try {
      await adminFetch(`/api/admin/features/${encodeURIComponent(flag.id)}`, {
        method: 'PATCH',
        body: { enabled: !flag.enabled },
      });
      await load();
    } catch (err: any) {
      setError(err?.message || 'Unable to update feature flag.');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <PermissionGuard session={session} permission="features:read">
      <SectionHeader
        title="Feature Usage & Flags"
        description="Observed usage over the last 30 days and administrative feature visibility toggles."
      />

      {error && <ErrorState message={error} onRetry={load} />}
      {loading && features.length === 0 && <LoadingSkeleton rows={5} />}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {features.map((flag) => (
          <AdminCard key={flag.id} className="flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{flag.name}</h3>
                  <StatusIndicator
                    status={
                      flag.status === 'live'
                        ? 'online'
                        : flag.status === 'beta'
                          ? 'info'
                          : flag.status === 'paused'
                            ? 'warning'
                            : 'neutral'
                    }
                    label={flag.status}
                  />
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {flag.description}
                </p>
              </div>
              {canManage && (
                <button
                  type="button"
                  disabled={updatingId === flag.id}
                  onClick={() => void toggleFlag(flag)}
                  className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                    flag.enabled ? 'bg-[#DC143C]' : 'bg-slate-300 dark:bg-white/15'
                  } disabled:opacity-50`}
                  aria-label={`Toggle ${flag.name}`}
                >
                  <span
                    className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                      flag.enabled ? 'left-[22px]' : 'left-0.5'
                    }`}
                  />
                </button>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs dark:border-white/[0.06]">
              <div className="text-slate-500">
                30d requests:{' '}
                <span className="font-semibold text-slate-900 tabular-nums dark:text-white">
                  {flag.usageRequests30d === null ? 'Unreleased' : formatCompactNumber(flag.usageRequests30d)}
                </span>
              </div>
              <div className="text-slate-500">
                Credits:{' '}
                <span className="font-semibold text-slate-900 tabular-nums dark:text-white">
                  {flag.creditsConsumed === null ? '—' : formatCompactNumber(flag.creditsConsumed)}
                </span>
              </div>
            </div>
          </AdminCard>
        ))}
      </div>
    </PermissionGuard>
  );
};

// ============================================================================
// 3. AI MODELS & API CONTROL CENTER
// ============================================================================

export const AdminAiModelsView: React.FC<{ session: AdminSessionUser }> = ({ session }) => {
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [probing, setProbing] = useState(false);
  const [probeResults, setProbeResults] = useState<any[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const canManage = hasAdminPermission(session, 'ai:manage');
  const canProbe = hasAdminPermission(session, 'ai:probe');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminFetch<any>('/api/admin/ai');
      setData(res);
    } catch (err: any) {
      setError(err?.message || 'Unable to load AI routing control center.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const updateConfig = async (patch: Record<string, unknown>) => {
    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await adminFetch('/api/admin/ai/config', { method: 'PATCH', body: patch });
      setSuccessMsg('AI routing configuration saved.');
      await load();
    } catch (err: any) {
      setError(err?.message || 'Failed to update AI routing config.');
    } finally {
      setSaving(false);
    }
  };

  const runProbe = async () => {
    setProbing(true);
    setError(null);
    try {
      const res = await adminFetch<{ probes: any[] }>('/api/admin/ai/probe', { method: 'POST' });
      setProbeResults(res.probes || []);
    } catch (err: any) {
      setError(err?.message || 'Provider probe failed.');
    } finally {
      setProbing(false);
    }
  };

  return (
    <PermissionGuard session={session} permission="ai:read">
      <SectionHeader
        title="AI Models & API Control Center"
        description="Manage Gemini, Groq, and OpenRouter routing, failover behavior, Google Search grounding, and live server-side connectivity probes."
        actions={
          canProbe && (
            <button
              type="button"
              disabled={probing}
              onClick={() => void runProbe()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#DC143C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#B91032] disabled:opacity-50"
            >
              <Zap className={`h-3.5 w-3.5 ${probing ? 'animate-pulse' : ''}`} />
              {probing ? 'Probing Providers...' : 'Test Provider Connectivity'}
            </button>
          )
        }
      />

      {successMsg && (
        <InfoBanner tone="success" className="mb-4">
          {successMsg}
        </InfoBanner>
      )}
      {error && <ErrorState message={error} onRetry={load} />}
      {loading && !data && <LoadingSkeleton kpis rows={5} />}

      {data && (
        <div className="space-y-5">
          {/* Usage KPIs */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <AdminCard className="p-4">
              <div className="text-[11px] text-slate-500">Total Model Calls</div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {formatCompactNumber(data.usage?.totalModelCalls ?? 0)}
              </div>
            </AdminCard>
            <AdminCard className="p-4">
              <div className="text-[11px] text-slate-500">Successful / Failed</div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {data.usage?.successful ?? 0}{' '}
                <span className="text-sm text-rose-500">/ {data.usage?.failed ?? 0}</span>
              </div>
            </AdminCard>
            <AdminCard className="p-4">
              <div className="text-[11px] text-slate-500">Failovers Triggered</div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {data.usage?.fallbacksTriggered ?? 0}
              </div>
            </AdminCard>
            <AdminCard className="p-4">
              <div className="text-[11px] text-slate-500">Estimated Tokens</div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {formatCompactNumber(data.usage?.estimatedTokens ?? 0)}
              </div>
            </AdminCard>
          </div>

          {/* Live probe results */}
          {probeResults && (
            <AdminCard>
              <h2 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
                Latest Server-Side Connectivity Probe
              </h2>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {probeResults.map((p: any) => (
                  <div
                    key={p.provider}
                    className="rounded-xl border border-slate-200/80 p-3.5 text-xs dark:border-white/10"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold uppercase text-slate-900 dark:text-white">
                        {p.provider}
                      </span>
                      <StatusIndicator
                        status={
                          !p.configured
                            ? 'not_configured'
                            : p.reachable
                              ? 'online'
                              : 'offline'
                        }
                        label={!p.configured ? 'Not Configured' : p.reachable ? 'Reachable' : 'Failed'}
                      />
                    </div>
                    <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {p.detail}
                    </p>
                    {typeof p.latencyMs === 'number' && (
                      <div className="mt-1 font-mono text-[10px] text-slate-400">
                        Latency: {p.latencyMs} ms
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </AdminCard>
          )}

          {/* Routing Controls */}
          <AdminCard>
            <h2 className="mb-4 text-sm font-bold text-slate-900 dark:text-white">
              Routing & Grounding Controls
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Default Provider
                </label>
                <select
                  disabled={!canManage || saving}
                  value={data.routingConfig?.defaultProvider || 'gemini'}
                  onChange={(e) => void updateConfig({ defaultProvider: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                >
                  <option value="gemini">Google AI / Gemini</option>
                  <option value="groq">Groq</option>
                  <option value="openrouter">OpenRouter</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Default Model ID
                </label>
                <input
                  disabled={!canManage || saving}
                  defaultValue={data.routingConfig?.defaultModelId || ''}
                  onBlur={(e) => {
                    const v = e.target.value.trim();
                    if (v && v !== data.routingConfig?.defaultModelId) {
                      void updateConfig({ defaultModelId: v });
                    }
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                />
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-3">
              {(['gemini', 'groq', 'openrouter'] as const).map((prov) => {
                const enabled = Boolean(data.routingConfig?.enabledProviders?.[prov]);
                return (
                  <button
                    key={prov}
                    type="button"
                    disabled={!canManage || saving}
                    onClick={() =>
                      void updateConfig({
                        enabledProviders: {
                          ...data.routingConfig?.enabledProviders,
                          [prov]: !enabled,
                        },
                      })
                    }
                    className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold capitalize transition ${
                      enabled
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
                        : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-400'
                    }`}
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {prov}: {enabled ? 'Enabled' : 'Disabled'}
                  </button>
                );
              })}

              <button
                type="button"
                disabled={!canManage || saving}
                onClick={() =>
                  void updateConfig({
                    searchGroundingEnabled: !data.routingConfig?.searchGroundingEnabled,
                  })
                }
                className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                  data.routingConfig?.searchGroundingEnabled
                    ? 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-300'
                    : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-white/10 dark:bg-white/5'
                }`}
              >
                Google Search Grounding:{' '}
                {data.routingConfig?.searchGroundingEnabled ? 'ON' : 'OFF'}
              </button>

              <button
                type="button"
                disabled={!canManage || saving}
                onClick={() =>
                  void updateConfig({
                    failoverEnabled: !data.routingConfig?.failoverEnabled,
                  })
                }
                className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                  data.routingConfig?.failoverEnabled
                    ? 'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-300'
                    : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-white/10 dark:bg-white/5'
                }`}
              >
                Auto Failover: {data.routingConfig?.failoverEnabled ? 'ON' : 'OFF'}
              </button>
            </div>
          </AdminCard>

          {/* Provider Catalog */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {(data.providers || []).map((p: any) => (
              <AdminCard key={p.provider}>
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{p.label}</h3>
                  <StatusIndicator
                    status={p.configured ? 'online' : 'not_configured'}
                    label={p.configured ? 'Key Present' : 'Unconfigured'}
                  />
                </div>
                <div className="mt-2 text-xs text-slate-500">
                  Models discovered:{' '}
                  <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
                    {p.modelCount}
                  </span>
                </div>
                <div className="mt-1 truncate font-mono text-[11px] text-slate-400">
                  Default: {p.defaultModelId}
                </div>
                {p.error && (
                  <p className="mt-2 rounded-lg bg-rose-50 p-2 text-[11px] text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                    {p.error}
                  </p>
                )}
              </AdminCard>
            ))}
          </div>
        </div>
      )}
    </PermissionGuard>
  );
};

// ============================================================================
// 4. API MONITORING
// ============================================================================

export const AdminApiMonitoringView: React.FC<{ session: AdminSessionUser }> = ({ session }) => {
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
      setError(err?.message || 'Unable to load API monitoring.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const logs = data?.recentApiLogs?.logs || [];

  const columns: DataTableColumn<any>[] = [
    {
      key: 'method',
      header: 'Method',
      render: (l) => <span className="font-mono text-[11px] font-bold">{l.method}</span>,
    },
    {
      key: 'path',
      header: 'Endpoint',
      render: (l) => <span className="font-mono text-[11px]">{l.path}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (l) => (
        <StatusIndicator
          status={l.status >= 500 ? 'offline' : l.status >= 400 ? 'warning' : 'online'}
          label={String(l.status)}
        />
      ),
    },
    {
      key: 'latency',
      header: 'Latency',
      render: (l) => <span className="tabular-nums">{l.durationMs} ms</span>,
    },
    { key: 'time', header: 'Timestamp', render: (l) => formatShortDateTime(l.timestamp) },
  ];

  return (
    <PermissionGuard session={session} permission="monitoring:read">
      <SectionHeader
        title="API Monitoring"
        description="Real-time Express request telemetry, latency percentiles, rate-limit events, and sanitized API logs."
        actions={
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        }
      />

      {error && <ErrorState message={error} onRetry={load} />}
      {loading && !data && <LoadingSkeleton kpis rows={5} />}

      {data && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <AdminCard className="p-4">
              <div className="text-[11px] text-slate-500">Requests Since Boot</div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {formatCompactNumber(data.metrics?.totalRequests ?? 0)}
              </div>
            </AdminCard>
            <AdminCard className="p-4">
              <div className="text-[11px] text-slate-500">Avg / P95 Latency</div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {data.metrics?.avgLatencyMs ?? 0}{' '}
                <span className="text-sm text-slate-400">/ {data.metrics?.p95LatencyMs ?? 0} ms</span>
              </div>
            </AdminCard>
            <AdminCard className="p-4">
              <div className="text-[11px] text-slate-500">Rate Limit Hits</div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {data.metrics?.rateLimitHits ?? 0}
              </div>
            </AdminCard>
            <AdminCard className="p-4">
              <div className="text-[11px] text-slate-500">Uptime</div>
              <div className="mt-1 flex items-center gap-1.5 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                <Activity className="h-5 w-5 text-emerald-500" />
                {formatUptimeDuration(data.metrics?.uptimeSeconds ?? 0)}
              </div>
            </AdminCard>
          </div>

          <DataTable
            data={logs}
            columns={columns}
            rowKey={(l) => l.id}
            loading={loading}
            emptyMessage="No recent API requests captured yet."
          />
        </div>
      )}
    </PermissionGuard>
  );
};
