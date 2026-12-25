import React, { useEffect, useState, useCallback } from 'react';
import {
  Activity,
  BarChart3,
  Calendar,
  CheckCircle2,
  Cpu,
  Eye,
  FileText,
  FolderKanban,
  Headphones,
  Megaphone,
  Music,
  RefreshCw,
  Rocket,
  ShieldAlert,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import {
  adminFetch,
  formatCompactNumber,
  formatRelativeTime,
  formatUptimeDuration,
  type AdminSessionUser,
} from '../../utils/adminApi';
import {
  AdminCard,
  ErrorState,
  InfoBanner,
  LoadingSkeleton,
  StatCard,
  StatusIndicator,
} from './AdminUI';
import { AreaSplineChart, type TimeSeriesPoint } from './AnalyticsChart';
import type { AdminSectionId } from './AdminSidebar';

interface DashboardResponse {
  success: boolean;
  rangeDays: number;
  generatedAt: string;
  kpis: {
    visitors: { value: number | null; label: string; status: string; source: string };
    pageViews: { value: number | null; label: string; status: string; source: string };
    registeredUsers: {
      value: number | null;
      newInRange: number | null;
      label: string;
      status: string;
      source: string;
    };
    projects: {
      value: number;
      pending: number;
      approved: number;
      rejected: number;
      label: string;
      status: string;
      source: string;
    };
    aiUsage: {
      totalRequests: number;
      successfulRequests: number;
      failedRequests: number;
      fallbacksTriggered: number;
      chatRequests: number;
      musicRequests: number;
      scienceRequests: number;
      researchRequests: number;
      estimatedTokens: number;
      byModel: Record<string, number>;
      status: string;
      source: string;
    };
    reliability: {
      uptimeSeconds: number;
      successRatePct: number;
      avgLatencyMs: number;
      p95LatencyMs: number;
      errorsInRange: number;
      overallStatus: 'online' | 'degraded' | 'offline';
      status: string;
    };
  };
  topFeatures: Array<{
    id: string;
    name: string;
    value: number;
    unit: string;
    status: string;
    source: string;
  }>;
  trafficSeries: Array<{
    date: string;
    apiRequests: number;
    aiRequests: number;
    chatRequests: number;
    musicRequests: number;
    scienceRequests: number;
    researchRequests: number;
    errors: number;
  }>;
  recentActivity: Array<{
    id: string;
    type: 'audit' | 'project' | 'support' | 'safety';
    title: string;
    subtitle: string;
    timestamp: string;
    section: AdminSectionId;
  }>;
  systemHealth: {
    overall: 'online' | 'degraded' | 'offline';
    services: Array<{
      id: string;
      name: string;
      status: 'online' | 'degraded' | 'offline' | 'not_configured';
      detail: string;
      latencyMs?: number;
    }>;
  };
  counts: {
    blogArticles: number;
    openTickets: number;
    earlyAccessSignups: number;
    unreadNotifications: number;
    publishedAnnouncements: number;
  };
}

const FEATURE_TONES = [
  {
    bg: 'bg-[#FFF3F5] border-[#F8DCE2] dark:bg-rose-500/[0.07] dark:border-rose-500/20',
    iconBg: 'bg-[#FFD8E1] text-[#DC143C] dark:bg-rose-500/20 dark:text-rose-400',
    icon: <Sparkles className="h-4 w-4" />,
  },
  {
    bg: 'bg-[#F5F1FF] border-[#E6DCFB] dark:bg-violet-500/[0.07] dark:border-violet-500/20',
    iconBg: 'bg-[#E5D6FF] text-[#7C3AED] dark:bg-violet-500/20 dark:text-violet-400',
    icon: <Cpu className="h-4 w-4" />,
  },
  {
    bg: 'bg-[#F0F6FF] border-[#D8E7FE] dark:bg-blue-500/[0.07] dark:border-blue-500/20',
    iconBg: 'bg-[#D6E6FF] text-[#2563EB] dark:bg-blue-500/20 dark:text-blue-400',
    icon: <Music className="h-4 w-4" />,
  },
  {
    bg: 'bg-[#EFFDF5] border-[#D1F2DE] dark:bg-emerald-500/[0.07] dark:border-emerald-500/20',
    iconBg: 'bg-[#CCF4DC] text-[#16A34A] dark:bg-emerald-500/20 dark:text-emerald-400',
    icon: <Activity className="h-4 w-4" />,
  },
];

export const AdminOverviewView: React.FC<{
  session: AdminSessionUser;
  onNavigate: (section: AdminSectionId) => void;
  onCountsSync?: (counts: { pendingProjects: number; openTickets: number; unreadNotifications: number; status: 'online' | 'degraded' | 'offline' }) => void;
}> = ({ session, onNavigate, onCountsSync }) => {
  const [range, setRange] = useState<'7d' | '30d' | '90d'>('30d');
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminFetch<DashboardResponse>(`/api/admin/dashboard?range=${range}`);
      setData(res);
      onCountsSync?.({
        pendingProjects: res.kpis.projects.pending,
        openTickets: res.counts.openTickets,
        unreadNotifications: res.counts.unreadNotifications,
        status: res.systemHealth.overall,
      });
    } catch (err: any) {
      setError(err?.message || 'Unable to load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  }, [range, onCountsSync]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const firstName = (session.displayName || 'Aditya').trim().split(/\s+/)[0] || 'Admin';

  const chartSeries: TimeSeriesPoint[] = (data?.trafficSeries || []).map((b) => ({
    label: b.date.slice(5),
    value: b.apiRequests,
    secondary: b.aiRequests,
  }));

  const apiSpark = (data?.trafficSeries || []).slice(-12).map((b) => b.apiRequests);
  const aiSpark = (data?.trafficSeries || []).slice(-12).map((b) => b.aiRequests);

  const statusLabel = (s: string) => {
    switch (s) {
      case 'online':
        return 'Online';
      case 'degraded':
        return 'Degraded';
      case 'offline':
        return 'Offline';
      default:
        return 'Not Configured';
    }
  };

  return (
    <div className="space-y-6">
      {/* Greeting row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[26px] font-bold tracking-tight text-slate-900 dark:text-white">
            Welcome back, {firstName}!
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Here&apos;s what&apos;s happening with VIZRA today.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative inline-flex items-center rounded-xl border border-slate-200/90 bg-white px-3 py-2 shadow-sm dark:border-white/10 dark:bg-white/[0.04]">
            <Calendar className="mr-2 h-4 w-4 text-slate-500 dark:text-slate-400" />
            <select
              value={range}
              onChange={(e) => setRange(e.target.value as '7d' | '30d' | '90d')}
              aria-label="Date range"
              className="bg-transparent pr-1 text-xs font-semibold text-slate-700 outline-none dark:text-slate-200"
            >
              <option value="7d" className="bg-white text-slate-900 dark:bg-[#16161C] dark:text-white">
                Last 7 Days
              </option>
              <option value="30d" className="bg-white text-slate-900 dark:bg-[#16161C] dark:text-white">
                Last 30 Days
              </option>
              <option value="90d" className="bg-white text-slate-900 dark:bg-[#16161C] dark:text-white">
                Last 90 Days
              </option>
            </select>
          </div>
          <button
            type="button"
            onClick={() => void loadDashboard()}
            className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-slate-200/90 bg-white text-slate-600 shadow-sm transition hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/[0.08]"
            aria-label="Refresh dashboard"
            title="Refresh live data"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={loadDashboard} />}
      {loading && !data && <LoadingSkeleton kpis rows={5} />}

      {data && (
        <>
          {/* 4-Card KPI Row matching reference aesthetic */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              tone="crimson"
              icon={<Users className="h-5 w-5" />}
              value={
                data.kpis.visitors.value !== null
                  ? formatCompactNumber(data.kpis.visitors.value)
                  : null
              }
              unavailable={data.kpis.visitors.status === 'unavailable'}
              label="Platform Visitors"
              sublabel="GA4 / Vercel API not linked"
              source={data.kpis.visitors.source}
              onClick={() => onNavigate('analytics')}
            />

            <StatCard
              tone="blue"
              icon={<Eye className="h-5 w-5" />}
              value={
                data.kpis.pageViews.value !== null
                  ? formatCompactNumber(data.kpis.pageViews.value)
                  : '0'
              }
              label="Observed API Requests"
              sublabel={`AI calls: ${formatCompactNumber(data.kpis.aiUsage.totalRequests)}`}
              sparkline={apiSpark}
              source={data.kpis.pageViews.source}
              onClick={() => onNavigate('api-monitoring')}
            />

            <StatCard
              tone="violet"
              icon={<Rocket className="h-5 w-5" />}
              value={formatCompactNumber(data.kpis.projects.value)}
              label="Submitted Projects"
              sublabel={`${data.kpis.projects.pending} awaiting review`}
              sparkline={aiSpark}
              source={data.kpis.projects.source}
              onClick={() => onNavigate('projects')}
            />

            <StatCard
              tone="emerald"
              icon={<Zap className="h-5 w-5" />}
              value={`${data.kpis.reliability.successRatePct.toFixed(1)}%`}
              label="AI Success Rate"
              sublabel={`Uptime: ${formatUptimeDuration(data.kpis.reliability.uptimeSeconds)}`}
              source="Server observability middleware"
              onClick={() => onNavigate('system-health')}
            />
          </div>

          {/* Middle row: Registered Users / AI Summary strip if unavailable notice */}
          {data.kpis.registeredUsers.status === 'unavailable' && (
            <InfoBanner tone="info">
              <span className="font-semibold">Live data notice:</span> Registered user directory
              counts require <code className="font-mono text-[11px]">SUPABASE_SERVICE_ROLE_KEY</code>{' '}
              on the server. External visitor analytics require a connected Reporting API. All
              other KPIs below reflect real server stores and runtime observability.
            </InfoBanner>
          )}

          {/* 2-Column Main Row: Analytics Overview + Recent Activity */}
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            <AdminCard className="xl:col-span-8">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-[#DC143C] dark:bg-rose-500/15 dark:text-rose-400">
                    <BarChart3 className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
                      Analytics Overview
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Observed server API traffic ({data.rangeDays} days)
                    </p>
                  </div>
                </div>

                <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-white/[0.06]">
                  {(['7d', '30d', '90d'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRange(r)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold uppercase transition ${
                        range === r
                          ? 'bg-[#DC143C] text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <AreaSplineChart
                data={chartSeries}
                height={235}
                color="#DC143C"
                valueLabel="requests"
                emptyMessage="No API traffic buckets recorded for this window yet. Live traffic populates automatically as requests arrive."
              />

              {/* Compact secondary real stats row */}
              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4 dark:border-white/[0.07]">
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Registered Users</div>
                  <div className="mt-0.5 text-sm font-bold text-slate-900 tabular-nums dark:text-white">
                    {data.kpis.registeredUsers.value !== null
                      ? formatCompactNumber(data.kpis.registeredUsers.value)
                      : 'Unavailable'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Avg Latency</div>
                  <div className="mt-0.5 text-sm font-bold text-slate-900 tabular-nums dark:text-white">
                    {data.kpis.reliability.avgLatencyMs} ms
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Published Posts</div>
                  <div className="mt-0.5 text-sm font-bold text-slate-900 tabular-nums dark:text-white">
                    {data.counts.blogArticles}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Open Tickets</div>
                  <div className="mt-0.5 text-sm font-bold text-slate-900 tabular-nums dark:text-white">
                    {data.counts.openTickets}
                  </div>
                </div>
              </div>
            </AdminCard>

            <AdminCard className="xl:col-span-4">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-[#DC143C]" />
                  <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
                    Recent Activity
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('audit-logs')}
                  className="text-xs font-semibold text-[#DC143C] hover:underline"
                >
                  View All →
                </button>
              </div>

              {data.recentActivity.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-10 text-center text-xs text-slate-500 dark:border-white/10 dark:bg-white/[0.02] dark:text-slate-400">
                  No recent events recorded yet. Submissions, support tickets, and admin actions appear here automatically.
                </div>
              ) : (
                <div className="space-y-3">
                  {data.recentActivity.slice(0, 5).map((item) => {
                    const iconStyle =
                      item.type === 'project'
                        ? 'bg-violet-100 text-violet-600 dark:bg-violet-500/20 dark:text-violet-400'
                        : item.type === 'support'
                          ? 'bg-blue-100 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400'
                          : item.type === 'safety'
                            ? 'bg-amber-100 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400'
                            : 'bg-rose-100 text-[#DC143C] dark:bg-rose-500/20 dark:text-rose-400';
                    const Icon =
                      item.type === 'project'
                        ? FolderKanban
                        : item.type === 'support'
                          ? Headphones
                          : item.type === 'safety'
                            ? ShieldAlert
                            : FileText;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onNavigate(item.section || 'audit-logs')}
                        className="flex w-full items-start gap-3 rounded-xl p-2 text-left transition hover:bg-slate-50 dark:hover:bg-white/[0.04]"
                      >
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconStyle}`}
                        >
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <span className="truncate text-xs font-semibold capitalize text-slate-900 dark:text-white">
                              {item.title}
                            </span>
                            <span className="shrink-0 text-[10px] text-slate-400">
                              {formatRelativeTime(item.timestamp)}
                            </span>
                          </div>
                          <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {item.subtitle}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </AdminCard>
          </div>

          {/* 3-Column Bottom Row: Top Features + System Status + Quick Actions */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Top Features */}
            <AdminCard className="lg:col-span-5">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#DC143C]" />
                  <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
                    Top Features
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('features')}
                  className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
                >
                  View Details →
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {data.topFeatures.slice(0, 4).map((feat, i) => {
                  const tone = FEATURE_TONES[i % FEATURE_TONES.length];
                  return (
                    <button
                      key={feat.id}
                      type="button"
                      onClick={() => onNavigate('features')}
                      className={`flex flex-col items-center rounded-xl border p-3.5 text-center transition hover:-translate-y-0.5 ${tone.bg}`}
                    >
                      <div
                        className={`mb-2 flex h-9 w-9 items-center justify-center rounded-full ${tone.iconBg}`}
                      >
                        {tone.icon}
                      </div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        {feat.name}
                      </div>
                      <div className="mt-0.5 text-[11px] font-medium text-slate-600 tabular-nums dark:text-slate-300">
                        {formatCompactNumber(feat.value)} {feat.unit}
                      </div>
                      <div className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        {feat.source === 'daily_buckets' ? 'Observed' : 'Ledger'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </AdminCard>

            {/* System Status */}
            <AdminCard className="lg:col-span-4">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
                    System Status
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('system-health')}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                >
                  Details
                </button>
              </div>

              <div
                className={`mb-3 rounded-xl border px-3 py-2.5 text-center text-xs font-bold ${
                  data.systemHealth.overall === 'online'
                    ? 'border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-400'
                    : data.systemHealth.overall === 'degraded'
                      ? 'border-amber-200/80 bg-amber-50 text-amber-700 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-400'
                      : 'border-rose-200/80 bg-rose-50 text-rose-700 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-400'
                }`}
              >
                {data.systemHealth.overall === 'online'
                  ? 'All Core Systems Operational'
                  : data.systemHealth.overall === 'degraded'
                    ? 'Partial Service Degradation'
                    : 'System Attention Required'}
              </div>

              <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                {data.systemHealth.services.slice(0, 5).map((svc) => (
                  <div key={svc.id} className="flex items-center justify-between py-2 text-xs">
                    <span className="truncate font-medium text-slate-700 dark:text-slate-300">
                      {svc.name}
                    </span>
                    <StatusIndicator
                      compact
                      status={svc.status}
                      label={statusLabel(svc.status)}
                    />
                  </div>
                ))}
              </div>
            </AdminCard>

            {/* Quick Actions */}
            <AdminCard className="lg:col-span-3">
              <div className="mb-4 flex items-center gap-2">
                <Zap className="h-4 w-4 text-[#DC143C]" />
                <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
                  Quick Actions
                </h2>
              </div>
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => onNavigate('announcements')}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#DC143C] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#B91032]"
                >
                  <Megaphone className="h-4 w-4" />
                  Create Announcement
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('users')}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#F0C8D2] bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 transition hover:bg-rose-50/60 dark:border-white/15 dark:bg-white/[0.04] dark:text-slate-100 dark:hover:bg-white/[0.08]"
                >
                  <Users className="h-4 w-4" />
                  Manage Users
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('projects')}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#F0C8D2] bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 transition hover:bg-rose-50/60 dark:border-white/15 dark:bg-white/[0.04] dark:text-slate-100 dark:hover:bg-white/[0.08]"
                >
                  <FolderKanban className="h-4 w-4" />
                  Review Projects
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('analytics')}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-200 dark:hover:bg-white/[0.07]"
                >
                  <BarChart3 className="h-4 w-4" />
                  View Reports
                </button>
              </div>
            </AdminCard>
          </div>
        </>
      )}
    </div>
  );
};
