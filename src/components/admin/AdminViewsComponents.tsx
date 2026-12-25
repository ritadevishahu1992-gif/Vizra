import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Cpu,
  Database,
  GitBranch,
  HardDrive,
  History,
  KeyRound,
  Mail,
  Mic,
  Music,
  RefreshCw,
  Rocket,
  Search,
  Sparkles,
  CreditCard,
  FileText,
  Image,
  Video,
  MessageSquare,
} from 'lucide-react';
import {
  adminFetch,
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
  StatusIndicator,
  type StatusKind,
} from './AdminUI';

interface ComponentEnvFlag {
  name: string;
  configured: boolean;
  required: boolean;
}

interface PlatformComponent {
  id: string;
  name: string;
  category: 'core' | 'ai' | 'creative' | 'infrastructure' | 'growth';
  description: string;
  integrationStatus: 'connected' | 'disconnected' | 'disabled' | 'configuration_required';
  operationalHealth: 'operational' | 'degraded' | 'disconnected' | 'unknown';
  routePath?: string;
  apiEndpoint?: string;
  featureFlagId?: string;
  featureFlagKey?: string;
  featureEnabled?: boolean;
  provider?: string;
  dependencies: string[];
  dependents: string[];
  envFlags: ComponentEnvFlag[];
  connectionSummary: string;
  metrics: Record<string, string | number | boolean | null>;
  limitations?: string;
  recentErrors: Array<{ timestamp: string; message: string; status?: number }>;
  configHistory: Array<{
    id: string;
    version: number;
    summary: string;
    changedBy: string;
    changedAt: string;
    result: string;
  }>;
}

interface RegistryResponse {
  evaluatedAt: string;
  summary: {
    total: number;
    connected: number;
    disabled: number;
    configurationRequired: number;
    disconnected: number;
    operational: number;
    degraded: number;
  };
  components: PlatformComponent[];
}

function integrationStatusBadge(s: PlatformComponent['integrationStatus']): { kind: StatusKind; label: string } {
  switch (s) {
    case 'connected':
      return { kind: 'approved', label: 'Connected' };
    case 'disabled':
      return { kind: 'warning', label: 'Disabled' };
    case 'configuration_required':
      return { kind: 'not_configured', label: 'Config Required' };
    case 'disconnected':
      return { kind: 'offline', label: 'Disconnected' };
  }
}

function healthStatusBadge(h: PlatformComponent['operationalHealth']): { kind: StatusKind; label: string } {
  switch (h) {
    case 'operational':
      return { kind: 'online', label: 'Operational' };
    case 'degraded':
      return { kind: 'degraded', label: 'Degraded' };
    case 'disconnected':
      return { kind: 'offline', label: 'Down' };
    case 'unknown':
      return { kind: 'neutral', label: 'Unknown' };
  }
}

function componentIcon(id: string) {
  switch (id) {
    case 'authentication':
      return <KeyRound className="h-4 w-4" />;
    case 'database':
      return <Database className="h-4 w-4" />;
    case 'omnia-studio':
      return <Sparkles className="h-4 w-4" />;
    case 'ai-chat':
      return <MessageSquare className="h-4 w-4" />;
    case 'image-generator':
      return <Image className="h-4 w-4" />;
    case 'music-generator':
      return <Music className="h-4 w-4" />;
    case 'video-workflows':
      return <Video className="h-4 w-4" />;
    case 'voice-services':
      return <Mic className="h-4 w-4" />;
    case 'search-grounding':
      return <Search className="h-4 w-4" />;
    case 'file-storage':
      return <HardDrive className="h-4 w-4" />;
    case 'email-notifications':
      return <Mail className="h-4 w-4" />;
    case 'payments':
      return <CreditCard className="h-4 w-4" />;
    case 'content-cms':
      return <FileText className="h-4 w-4" />;
    case 'deployment':
      return <Rocket className="h-4 w-4" />;
    default:
      return <Cpu className="h-4 w-4" />;
  }
}

export const AdminComponentsView: React.FC<{
  session: AdminSessionUser | null;
  selectedComponentId?: string | null;
  onSelectComponent: (id: string | null) => void;
  onNavigateAiControl?: () => void;
}> = ({ session, selectedComponentId, onSelectComponent, onNavigateAiControl }) => {
  const canManageFeatures = hasAdminPermission(session, 'features:manage');
  const [data, setData] = useState<RegistryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<'all' | PlatformComponent['integrationStatus']>('all');
  const [search, setSearch] = useState('');
  const [toggling, setToggling] = useState(false);
  const [toast, setToast] = useState<{ tone: 'success' | 'warning'; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminFetch<RegistryResponse>('/api/admin/components');
      setData(res);
    } catch (err: any) {
      setError(err?.message || 'Unable to load platform components registry.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const activeComponent = useMemo(
    () =>
      selectedComponentId && data
        ? data.components.find((c) => c.id === selectedComponentId) || null
        : null,
    [data, selectedComponentId]
  );

  const filteredComponents = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.components.filter((c) => {
      if (filterStatus !== 'all' && c.integrationStatus !== filterStatus) return false;
      if (
        q &&
        !c.name.toLowerCase().includes(q) &&
        !c.id.toLowerCase().includes(q) &&
        !(c.provider || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [data, filterStatus, search]);

  const toggleFeatureFlag = async (comp: PlatformComponent) => {
    if (!comp.featureFlagId) return;
    setToggling(true);
    try {
      await adminFetch(`/api/admin/features/${encodeURIComponent(comp.featureFlagId)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          enabled: !comp.featureEnabled,
          reason: `${comp.featureEnabled ? 'Disabled' : 'Enabled'} ${comp.name} from Components Registry`,
        }),
      });
      await load();
      setToast({
        tone: 'success',
        text: `${comp.name} ${comp.featureEnabled ? 'disabled' : 'enabled'} successfully.`,
      });
      window.setTimeout(() => setToast(null), 4000);
    } catch (err: any) {
      setToast({ tone: 'warning', text: err?.message || 'Failed to update component state.' });
      window.setTimeout(() => setToast(null), 4000);
    } finally {
      setToggling(false);
    }
  };

  return (
    <PermissionGuard session={session} permission="monitoring:read">
      <SectionHeader
        title={activeComponent ? activeComponent.name : 'Platform Components'}
        description={
          activeComponent
            ? activeComponent.description
            : 'Real-time registry distinguishing integration wiring from operational health across every VIZRA subsystem.'
        }
        actions={
          <>
            {activeComponent && (
              <button
                type="button"
                onClick={() => onSelectComponent(null)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                All Components
              </button>
            )}
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh Status
            </button>
          </>
        }
      />

      {toast && (
        <InfoBanner tone={toast.tone} className="mb-4">
          {toast.text}
        </InfoBanner>
      )}

      {loading && !data ? (
        <LoadingSkeleton rows={6} kpis />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : data && activeComponent ? (
        /* Component Detail View */
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <AdminCard className="lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-[#DC143C] dark:bg-rose-500/15 dark:text-rose-400">
                    {componentIcon(activeComponent.id)}
                  </div>
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      {activeComponent.name}
                    </div>
                    <div className="text-xs text-slate-500">
                      Provider: {activeComponent.provider || 'Internal'}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusIndicator
                    status={integrationStatusBadge(activeComponent.integrationStatus).kind}
                    label={integrationStatusBadge(activeComponent.integrationStatus).label}
                  />
                  <StatusIndicator
                    status={healthStatusBadge(activeComponent.operationalHealth).kind}
                    label={healthStatusBadge(activeComponent.operationalHealth).label}
                  />
                </div>
              </div>

              <p className="mt-4 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                {activeComponent.connectionSummary}
              </p>

              {activeComponent.limitations && (
                <InfoBanner tone="warning" className="mt-4">
                  {activeComponent.limitations}
                </InfoBanner>
              )}

              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {Object.entries(activeComponent.metrics).map(([k, v]) => (
                  <div
                    key={k}
                    className="rounded-xl bg-slate-50 p-3 dark:bg-white/[0.03]"
                  >
                    <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                      {k.replace(/([A-Z])/g, ' $1').trim()}
                    </div>
                    <div className="mt-1 truncate text-xs font-bold tabular-nums text-slate-900 dark:text-white">
                      {v === null || v === undefined ? '—' : typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v)}
                    </div>
                  </div>
                ))}
              </div>
            </AdminCard>

            <AdminCard className="space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Controls & Links
              </h3>
              <div className="space-y-2 text-xs">
                {activeComponent.routePath && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">App Route</span>
                    <span className="font-mono text-slate-800 dark:text-slate-200">
                      {activeComponent.routePath}
                    </span>
                  </div>
                )}
                {activeComponent.apiEndpoint && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">API Path</span>
                    <span className="font-mono text-slate-800 dark:text-slate-200">
                      {activeComponent.apiEndpoint}
                    </span>
                  </div>
                )}
                {activeComponent.featureFlagKey && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Feature Flag</span>
                    <span className="font-mono text-slate-800 dark:text-slate-200">
                      {activeComponent.featureFlagKey}
                    </span>
                  </div>
                )}
              </div>

              {activeComponent.featureFlagId &&
                activeComponent.integrationStatus !== 'configuration_required' &&
                canManageFeatures && (
                  <button
                    type="button"
                    disabled={toggling}
                    onClick={() => void toggleFeatureFlag(activeComponent)}
                    className={`w-full rounded-xl px-4 py-2 text-xs font-semibold transition ${
                      activeComponent.featureEnabled
                        ? 'border border-rose-200 bg-rose-50 text-[#DC143C] hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300'
                        : 'bg-[#DC143C] text-white hover:bg-[#B91032]'
                    }`}
                  >
                    {toggling
                      ? 'Updating...'
                      : activeComponent.featureEnabled
                        ? 'Disable Component'
                        : 'Enable Component'}
                  </button>
                )}

              {(activeComponent.id === 'ai-chat' || activeComponent.id === 'search-grounding') &&
                onNavigateAiControl && (
                  <button
                    type="button"
                    onClick={onNavigateAiControl}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
                  >
                    Open AI Control Center →
                  </button>
                )}

              {activeComponent.envFlags.length > 0 && (
                <div className="border-t border-slate-100 pt-3 dark:border-white/[0.06]">
                  <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Server Env Readiness (Masked)
                  </div>
                  <div className="space-y-1.5">
                    {activeComponent.envFlags.map((flag) => (
                      <div key={flag.name} className="flex items-center justify-between text-[11px]">
                        <span className="font-mono text-slate-600 dark:text-slate-400">
                          {flag.name}
                        </span>
                        <StatusIndicator
                          compact
                          status={flag.configured ? 'online' : flag.required ? 'offline' : 'neutral'}
                          label={flag.configured ? 'Set' : 'Unset'}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </AdminCard>
          </div>

          {/* Dependencies */}
          <AdminCard>
            <h3 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
              <GitBranch className="h-3.5 w-3.5" />
              Component Dependencies
            </h3>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <div className="mb-2 text-[11px] font-semibold text-slate-500">Depends On</div>
                {activeComponent.dependencies.length === 0 ? (
                  <p className="text-xs text-slate-400">No upstream dependencies.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {activeComponent.dependencies.map((depId) => {
                      const dep = data.components.find((c) => c.id === depId);
                      return (
                        <button
                          key={depId}
                          type="button"
                          onClick={() => onSelectComponent(depId)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#DC143C] hover:text-[#DC143C] dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200"
                        >
                          {dep?.name || depId}
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              <div>
                <div className="mb-2 text-[11px] font-semibold text-slate-500">Used By</div>
                {activeComponent.dependents.length === 0 ? (
                  <p className="text-xs text-slate-400">No downstream dependents.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {activeComponent.dependents.map((depId) => {
                      const dep = data.components.find((c) => c.id === depId);
                      return (
                        <button
                          key={depId}
                          type="button"
                          onClick={() => onSelectComponent(depId)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#DC143C] hover:text-[#DC143C] dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200"
                        >
                          {dep?.name || depId}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </AdminCard>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <AdminCard>
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
                Recent Errors
              </h3>
              {activeComponent.recentErrors.length === 0 ? (
                <p className="text-xs text-slate-500">No recent errors observed for this component.</p>
              ) : (
                <div className="space-y-2">
                  {activeComponent.recentErrors.map((e, i) => (
                    <div
                      key={`${e.timestamp}-${i}`}
                      className="rounded-lg border border-rose-100 bg-rose-50/70 p-2.5 text-[11px] text-rose-800 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-200"
                    >
                      <div className="font-mono text-[10px] opacity-75">
                        {new Date(e.timestamp).toLocaleString()}
                      </div>
                      <div className="mt-0.5">{e.message}</div>
                    </div>
                  ))}
                </div>
              )}
            </AdminCard>

            <AdminCard>
              <h3 className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                <History className="h-3.5 w-3.5" />
                Configuration History
              </h3>
              {activeComponent.configHistory.length === 0 ? (
                <p className="text-xs text-slate-500">No recorded configuration changes yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                  {activeComponent.configHistory.map((h) => (
                    <div key={h.id} className="py-2 text-xs">
                      <div className="font-medium text-slate-800 dark:text-slate-200">
                        <span className="font-mono text-[#DC143C]">v{h.version}</span> {h.summary}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {h.changedBy} · {new Date(h.changedAt).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </AdminCard>
          </div>
        </div>
      ) : data ? (
        /* All Components Overview */
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <AdminCard>
              <div className="text-[11px] font-semibold text-slate-500">Total Subsystems</div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {data.summary.total}
              </div>
            </AdminCard>
            <AdminCard>
              <div className="text-[11px] font-semibold text-slate-500">Connected</div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {data.summary.connected}
              </div>
            </AdminCard>
            <AdminCard>
              <div className="text-[11px] font-semibold text-slate-500">Config Required</div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-slate-600 dark:text-slate-300">
                {data.summary.configurationRequired}
              </div>
            </AdminCard>
            <AdminCard>
              <div className="text-[11px] font-semibold text-slate-500">Degraded / Disabled</div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
                {data.summary.degraded + data.summary.disabled}
              </div>
            </AdminCard>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter components..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs outline-none focus:border-[#DC143C] dark:border-white/10 dark:bg-[#131318] dark:text-white"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['all', 'All'],
                  ['connected', 'Connected'],
                  ['configuration_required', 'Config Required'],
                  ['disabled', 'Disabled'],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFilterStatus(k)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                    filterStatus === k
                      ? 'border-[#DC143C] bg-[#FCEBEF] text-[#DC143C] dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300'
                      : 'border-slate-200 bg-white text-slate-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-400'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredComponents.map((comp) => {
              const intBadge = integrationStatusBadge(comp.integrationStatus);
              const healthBadge = healthStatusBadge(comp.operationalHealth);
              return (
                <button
                  key={comp.id}
                  type="button"
                  onClick={() => onSelectComponent(comp.id)}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 text-left transition hover:-translate-y-0.5 hover:border-[#DC143C]/40 hover:shadow-md dark:border-white/10 dark:bg-[#131318]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-[#DC143C] dark:bg-rose-500/15 dark:text-rose-400">
                          {componentIcon(comp.id)}
                        </div>
                        <div>
                          <div className="text-xs font-bold text-slate-900 dark:text-white">
                            {comp.name}
                          </div>
                          <div className="text-[10px] font-medium text-slate-500">
                            {comp.provider || 'Internal'}
                          </div>
                        </div>
                      </div>
                      <StatusIndicator status={intBadge.kind} label={intBadge.label} />
                    </div>
                    <p className="mt-3 line-clamp-2 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                      {comp.connectionSummary}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] dark:border-white/[0.06]">
                    <StatusIndicator compact status={healthBadge.kind} label={healthBadge.label} />
                    <span className="font-semibold text-[#DC143C]">Inspect →</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </PermissionGuard>
  );
};
