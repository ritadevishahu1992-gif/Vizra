import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Cpu,
  Globe,
  History,
  Layers,
  Play,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  X,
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

export type AIControlSubTab = 'providers' | 'models' | 'routing' | 'fallback' | 'health';
type ProviderId = 'gemini' | 'groq' | 'openrouter';

interface AIModelItem {
  id: string;
  apiModelId: string;
  name: string;
  shortName: string;
  provider: ProviderId;
  description: string;
  badge: string | null;
  isFree: boolean;
  supportsStreaming: boolean;
  supportsWebSearch: boolean;
  supportsVision: boolean;
  contextLength: number | null;
  capabilities: string[];
  inputModalities: string[];
  outputModalities: string[];
  adminEnabled: boolean;
  isAdminDefault: boolean;
  fallbackPriority: number | null;
  isCustom: boolean;
  providerConfigured: boolean;
}

interface AIProviderItem {
  provider: ProviderId;
  label: string;
  configured: boolean;
  apiKeyConfigured: boolean;
  envVarName: string;
  endpoint: string;
  enabled: boolean;
  defaultModelId: string;
  modelCount: number;
  enabledModelCount: number;
  lastFetchedAt: string;
  cached: boolean;
  error: string | null;
  models: AIModelItem[];
}

interface AIRoutingConfig {
  defaultModelId: string;
  defaultProvider: ProviderId;
  enabledProviders: Record<ProviderId, boolean>;
  disabledModels: string[];
  fallbackModels: Array<{ provider: ProviderId; modelId: string; priority: number }>;
  searchGroundingEnabled: boolean;
  failoverEnabled: boolean;
  failoverOrder: ProviderId[];
  maxFailoverAttempts: number;
  retryLimit: number;
  requestTimeoutMs: number;
  perAttemptTimeoutMs: number;
  updatedBy: string;
  updatedAt: string;
}

interface AIControlResponse {
  routingConfig: AIRoutingConfig;
  providerHealth: Record<
    string,
    {
      status: string;
      configured: boolean;
      lastSuccessAt?: string | null;
      lastErrorAt?: string | null;
      lastFailureCategory?: string | null;
      consecutiveFailures?: number;
      totalSuccess?: number;
      totalFailure?: number;
    }
  >;
  providers: AIProviderItem[];
  usage: {
    totalModelCalls: number;
    successful: number;
    failed: number;
    fallbacksTriggered: number;
    estimatedTokens: number;
    byModel: Record<string, number>;
  };
  recentEvents: Array<{
    requestId: string;
    selectedModel: string;
    provider: string;
    requestStartedAt: string;
    responseTimeMs: number;
    httpStatus: number;
    failureCategory: string;
    fallbackModel?: string | null;
    finalOutcome: string;
  }>;
  configHistory: Array<{
    id: string;
    version: number;
    summary: string;
    changedBy: string;
    changedAt: string;
    reason: string;
    result: string;
  }>;
}

const CAPABILITY_LABELS: Record<string, string> = {
  all: 'All Models',
  chat: 'Chat & Text',
  reasoning: 'Reasoning',
  coding: 'Coding',
  vision: 'Vision',
  web_search: 'Web Search',
  fast: 'Fast / Low Latency',
};

const PROVIDER_LABELS: Record<ProviderId, string> = {
  gemini: 'Google Gemini',
  groq: 'Groq',
  openrouter: 'OpenRouter',
};

function healthToStatus(status?: string, configured?: boolean): { kind: StatusKind; label: string } {
  if (!configured) return { kind: 'not_configured', label: 'Key Not Set' };
  if (status === 'healthy' || status === 'operational') return { kind: 'online', label: 'Operational' };
  if (status === 'degraded') return { kind: 'degraded', label: 'Degraded' };
  if (status === 'offline' || status === 'down') return { kind: 'offline', label: 'Offline' };
  return { kind: 'neutral', label: 'Unknown' };
}

function fmtTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export const AdminAIControlView: React.FC<{
  session: AdminSessionUser | null;
  subtab: AIControlSubTab;
  onSubtabChange: (tab: AIControlSubTab) => void;
}> = ({ session, subtab, onSubtabChange }) => {
  const canManage = hasAdminPermission(session, 'ai:manage');
  const canProbe = hasAdminPermission(session, 'ai:probe');

  const [data, setData] = useState<AIControlResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<{ tone: 'success' | 'warning'; text: string } | null>(null);

  // Models filter state
  const [providerFilter, setProviderFilter] = useState<'all' | ProviderId>('all');
  const [capabilityFilter, setCapabilityFilter] = useState<string>('all');
  const [modelSearch, setModelSearch] = useState('');
  const [modelTestResults, setModelTestResults] = useState<
    Record<string, { ok: boolean; latencyMs: number; status: number; detail: string }>
  >({});

  // Add custom model modal
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newModelProvider, setNewModelProvider] = useState<ProviderId>('openrouter');
  const [newModelId, setNewModelId] = useState('');
  const [newModelName, setNewModelName] = useState('');
  const [newModelDesc, setNewModelDesc] = useState('');
  const [newModelCtx, setNewModelCtx] = useState('');
  const [newModelVision, setNewModelVision] = useState(false);

  // Live probe results
  const [probeResults, setProbeResults] = useState<
    Array<{ provider: string; configured: boolean; reachable: boolean; latencyMs?: number; detail: string }>
  >([]);

  // Draft routing state for explicit save
  const [draftConfig, setDraftConfig] = useState<AIRoutingConfig | null>(null);

  const showToast = (tone: 'success' | 'warning', text: string) => {
    setToast({ tone, text });
    window.setTimeout(() => setToast(null), 4500);
  };

  const load = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminFetch<AIControlResponse>(
        `/api/admin/ai${forceRefresh ? '?refresh=true' : ''}`
      );
      setData(res);
      setDraftConfig(res.routingConfig);
    } catch (err: any) {
      setError(err?.message || 'Failed to load AI Control Center.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(false);
  }, [load]);

  const allModels = useMemo(
    () => (data?.providers || []).flatMap((p) => p.models),
    [data]
  );

  // Show only capability categories that genuinely exist in the live catalog
  const availableCapabilities = useMemo(() => {
    const counts: Record<string, number> = { all: allModels.length };
    for (const m of allModels) {
      for (const c of m.capabilities || ['chat']) {
        counts[c] = (counts[c] || 0) + 1;
      }
    }
    return Object.entries(counts)
      .filter(([key, count]) => key === 'all' || count > 0)
      .map(([key, count]) => ({ key, count, label: CAPABILITY_LABELS[key] || key }));
  }, [allModels]);

  const filteredModels = useMemo(() => {
    const q = modelSearch.trim().toLowerCase();
    return allModels.filter((m) => {
      if (providerFilter !== 'all' && m.provider !== providerFilter) return false;
      if (capabilityFilter !== 'all' && !(m.capabilities || []).includes(capabilityFilter)) return false;
      if (
        q &&
        !m.id.toLowerCase().includes(q) &&
        !m.name.toLowerCase().includes(q) &&
        !m.provider.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [allModels, providerFilter, capabilityFilter, modelSearch]);

  const patchConfig = async (patch: Record<string, unknown>, message: string) => {
    setBusy('config');
    try {
      const res = await adminFetch<{ routingConfig: AIRoutingConfig }>('/api/admin/ai/config', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setDraftConfig(res.routingConfig);
      await load(false);
      showToast('success', message);
    } catch (err: any) {
      showToast('warning', err?.message || 'Unable to update AI configuration.');
    } finally {
      setBusy(null);
    }
  };

  const toggleModel = async (m: AIModelItem) => {
    setBusy(`toggle:${m.provider}:${m.id}`);
    try {
      await adminFetch('/api/admin/ai/models/toggle', {
        method: 'POST',
        body: JSON.stringify({
          provider: m.provider,
          modelId: m.id,
          enabled: !m.adminEnabled,
        }),
      });
      await load(false);
      showToast(
        'success',
        `${m.name} ${m.adminEnabled ? 'disabled' : 'enabled'} in live AI routing.`
      );
    } catch (err: any) {
      showToast('warning', err?.message || 'Failed to toggle model.');
    } finally {
      setBusy(null);
    }
  };

  const testModel = async (m: AIModelItem) => {
    const key = `${m.provider}:${m.id}`;
    setBusy(`test:${key}`);
    try {
      const res = await adminFetch<{
        result: { ok: boolean; latencyMs: number; status: number; detail: string };
      }>('/api/admin/ai/models/test', {
        method: 'POST',
        body: JSON.stringify({ provider: m.provider, modelId: m.id }),
      });
      setModelTestResults((prev) => ({ ...prev, [key]: res.result }));
      showToast(res.result.ok ? 'success' : 'warning', res.result.detail);
    } catch (err: any) {
      showToast('warning', err?.message || 'Model connectivity probe failed.');
    } finally {
      setBusy(null);
    }
  };

  const runFullProbe = async () => {
    setBusy('probe');
    try {
      const res = await adminFetch<{
        probes: Array<{ provider: string; configured: boolean; reachable: boolean; latencyMs?: number; detail: string }>;
      }>('/api/admin/ai/probe', { method: 'POST' });
      setProbeResults(res.probes || []);
      await load(false);
      showToast('success', 'Live provider connectivity probe completed.');
    } catch (err: any) {
      showToast('warning', err?.message || 'Provider probe failed.');
    } finally {
      setBusy(null);
    }
  };

  const handleAddCustomModel = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('add-model');
    try {
      await adminFetch('/api/admin/ai/models/custom', {
        method: 'POST',
        body: JSON.stringify({
          provider: newModelProvider,
          id: newModelId.trim(),
          name: newModelName.trim() || newModelId.trim(),
          description: newModelDesc.trim(),
          contextLength: newModelCtx ? Number(newModelCtx) : undefined,
          supportsVision: newModelVision,
        }),
      });
      setAddModalOpen(false);
      setNewModelId('');
      setNewModelName('');
      setNewModelDesc('');
      setNewModelCtx('');
      setNewModelVision(false);
      await load(false);
      showToast('success', 'Custom model registered in routing catalog.');
    } catch (err: any) {
      showToast('warning', err?.message || 'Could not add custom model.');
    } finally {
      setBusy(null);
    }
  };

  const handleRemoveCustomModel = async (m: AIModelItem) => {
    setBusy(`del:${m.id}`);
    try {
      await adminFetch(`/api/admin/ai/models/custom/${encodeURIComponent(m.id)}`, {
        method: 'DELETE',
      });
      await load(false);
      showToast('success', `Removed custom model ${m.id}.`);
    } catch (err: any) {
      showToast('warning', err?.message || 'Could not remove custom model.');
    } finally {
      setBusy(null);
    }
  };

  const moveFailoverProvider = (idx: number, dir: -1 | 1) => {
    if (!draftConfig) return;
    const next = [...draftConfig.failoverOrder];
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= next.length) return;
    [next[idx], next[swapIdx]] = [next[swapIdx], next[idx]];
    setDraftConfig({ ...draftConfig, failoverOrder: next });
  };

  const addFallbackSlot = (m: AIModelItem) => {
    if (!data) return;
    const existing = data.routingConfig.fallbackModels || [];
    if (existing.some((f) => f.provider === m.provider && f.modelId.toLowerCase() === m.id.toLowerCase())) {
      return;
    }
    const updated = [
      ...existing,
      { provider: m.provider, modelId: m.id, priority: existing.length + 1 },
    ];
    void patchConfig({ fallbackModels: updated }, `Added ${m.name} to fallback chain.`);
  };

  const removeFallbackSlot = (idx: number) => {
    if (!data) return;
    const updated = (data.routingConfig.fallbackModels || [])
      .filter((_, i) => i !== idx)
      .map((s, i) => ({ ...s, priority: i + 1 }));
    void patchConfig({ fallbackModels: updated }, 'Updated fallback chain.');
  };

  const tabs: Array<{ id: AIControlSubTab; label: string }> = [
    { id: 'providers', label: 'AI Providers' },
    { id: 'models', label: `Available Models (${allModels.length})` },
    { id: 'routing', label: 'Model Routing' },
    { id: 'fallback', label: 'Fallback Chain' },
    { id: 'health', label: 'Provider Health' },
  ];

  return (
    <PermissionGuard session={session} permission="ai:read">
      <SectionHeader
        title="AI Control Center"
        description="Live management of connected AI providers, discovered models, central routing policy, fallback chains, and health monitoring."
        actions={
          <>
            <button
              type="button"
              onClick={() => void load(true)}
              disabled={loading || busy === 'probe'}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh Live Catalog
            </button>
            {canProbe && (
              <button
                type="button"
                onClick={() => void runFullProbe()}
                disabled={busy === 'probe'}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#DC143C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#B91032] disabled:opacity-50"
              >
                <Activity className="h-3.5 w-3.5" />
                {busy === 'probe' ? 'Probing...' : 'Test All Providers'}
              </button>
            )}
          </>
        }
      />

      {toast && (
        <InfoBanner tone={toast.tone} className="mb-4">
          {toast.text}
        </InfoBanner>
      )}

      {/* Sub-navigation */}
      <div className="mb-5 flex flex-wrap gap-1.5 rounded-2xl border border-slate-200/80 bg-white p-1.5 dark:border-white/10 dark:bg-[#131318]">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onSubtabChange(t.id)}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              subtab === t.id
                ? 'bg-[#FCEBEF] text-[#DC143C] dark:bg-rose-500/15 dark:text-rose-400'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/[0.06]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading && !data ? (
        <LoadingSkeleton rows={6} kpis />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load(false)} />
      ) : data && draftConfig ? (
        <div className="space-y-5">
          {/* 1. AI PROVIDERS */}
          {subtab === 'providers' && (
            <>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                {data.providers.map((p) => {
                  const h = data.providerHealth[p.provider];
                  const st = healthToStatus(h?.status, p.configured);
                  return (
                    <AdminCard key={p.provider} className="flex flex-col justify-between gap-4">
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-[#DC143C] dark:bg-rose-500/15 dark:text-rose-400">
                              <Cpu className="h-5 w-5" />
                            </div>
                            <div>
                              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                                {p.label}
                              </h3>
                              <div className="text-[11px] font-mono text-slate-500">{p.provider}</div>
                            </div>
                          </div>
                          <StatusIndicator status={st.kind} label={st.label} />
                        </div>

                        <div className="mt-4 space-y-2 rounded-xl bg-slate-50 p-3 text-xs dark:bg-white/[0.03]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-500">API Key ({p.envVarName})</span>
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              {p.apiKeyConfigured ? 'Configured (server-side)' : 'Missing'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-500">Endpoint</span>
                            <span className="truncate font-mono text-[11px] text-slate-600 dark:text-slate-400">
                              {p.endpoint.replace('https://', '')}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-500">Models Enabled</span>
                            <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
                              {p.enabledModelCount} / {p.modelCount}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-500">Last Catalog Sync</span>
                            <span className="text-slate-700 dark:text-slate-300">
                              {fmtTime(p.lastFetchedAt)}
                            </span>
                          </div>
                        </div>

                        {p.error && (
                          <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] text-amber-800 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-200">
                            {p.error}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between border-t border-slate-100 pt-3 dark:border-white/[0.06]">
                        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                          <input
                            type="checkbox"
                            disabled={!canManage || busy === 'config'}
                            checked={p.enabled}
                            onChange={(e) =>
                              void patchConfig(
                                {
                                  enabledProviders: {
                                    ...data.routingConfig.enabledProviders,
                                    [p.provider]: e.target.checked,
                                  },
                                },
                                `${p.label} ${e.target.checked ? 'enabled' : 'disabled'} in live routing.`
                              )
                            }
                            className="h-4 w-4 rounded border-slate-300 text-[#DC143C] focus:ring-[#DC143C]"
                          />
                          Routing {p.enabled ? 'Enabled' : 'Disabled'}
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setProviderFilter(p.provider);
                            onSubtabChange('models');
                          }}
                          className="text-xs font-semibold text-[#DC143C] hover:underline"
                        >
                          View Models →
                        </button>
                      </div>
                    </AdminCard>
                  );
                })}
              </div>

              <InfoBanner>
                API credentials are stored exclusively on the server and are never sent to browser code. Disabling a provider immediately prevents new requests from routing to it.
              </InfoBanner>
            </>
          )}

          {/* 2. AVAILABLE MODELS */}
          {subtab === 'models' && (
            <AdminCard>
              <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-1 flex-wrap items-center gap-2">
                  <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      value={modelSearch}
                      onChange={(e) => setModelSearch(e.target.value)}
                      placeholder="Search model ID or name..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs outline-none focus:border-[#DC143C] focus:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                    />
                  </div>
                  <select
                    value={providerFilter}
                    onChange={(e) => setProviderFilter(e.target.value as 'all' | ProviderId)}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 dark:border-white/10 dark:bg-[#1C1C24] dark:text-slate-200"
                  >
                    <option value="all">All Providers</option>
                    <option value="gemini">Google Gemini</option>
                    <option value="groq">Groq</option>
                    <option value="openrouter">OpenRouter (Free)</option>
                  </select>
                </div>

                {canManage && (
                  <button
                    type="button"
                    onClick={() => setAddModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#DC143C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#B91032]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Supported Model
                  </button>
                )}
              </div>

              {/* Dynamic Capability Category Filter */}
              <div className="mb-4 flex flex-wrap gap-1.5">
                {availableCapabilities.map((cap) => (
                  <button
                    key={cap.key}
                    type="button"
                    onClick={() => setCapabilityFilter(cap.key)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                      capabilityFilter === cap.key
                        ? 'border-[#DC143C] bg-[#FCEBEF] text-[#DC143C] dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300'
                        : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400'
                    }`}
                  >
                    {cap.label} ({cap.count})
                  </button>
                ))}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:border-white/[0.07]">
                      <th className="py-2.5 pr-4">Model</th>
                      <th className="py-2.5 pr-4">Provider</th>
                      <th className="py-2.5 pr-4">Capabilities</th>
                      <th className="py-2.5 pr-4">Context</th>
                      <th className="py-2.5 pr-4">Routing State</th>
                      <th className="py-2.5 text-right">Controls</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                    {filteredModels.map((m) => {
                      const testKey = `${m.provider}:${m.id}`;
                      const tRes = modelTestResults[testKey];
                      return (
                        <tr key={testKey} className="align-top">
                          <td className="py-3 pr-4">
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {m.name}
                              {m.isCustom && (
                                <span className="ml-1.5 rounded bg-violet-100 px-1.5 py-0.5 text-[10px] font-bold text-violet-700 dark:bg-violet-500/20 dark:text-violet-300">
                                  Custom
                                </span>
                              )}
                              {m.isFree && (
                                <span className="ml-1.5 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                                  Free
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 font-mono text-[11px] text-slate-500">{m.id}</div>
                            {tRes && (
                              <div
                                className={`mt-1 text-[11px] font-medium ${
                                  tRes.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                                }`}
                              >
                                {tRes.ok ? `OK · ${tRes.latencyMs}ms` : `Failed (${tRes.status || 'ERR'}): ${tRes.detail}`}
                              </div>
                            )}
                          </td>
                          <td className="py-3 pr-4">
                            <div className="font-medium text-slate-700 dark:text-slate-300">
                              {PROVIDER_LABELS[m.provider]}
                            </div>
                            {!m.providerConfigured && (
                              <div className="text-[10px] text-amber-600 dark:text-amber-400">
                                API key missing
                              </div>
                            )}
                          </td>
                          <td className="py-3 pr-4">
                            <div className="flex flex-wrap gap-1">
                              {(m.capabilities || ['chat']).map((c) => (
                                <span
                                  key={c}
                                  className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-white/[0.06] dark:text-slate-300"
                                >
                                  {c.replace('_', ' ')}
                                </span>
                              ))}
                            </div>
                            <div className="mt-1 text-[10px] text-slate-400">
                              In: {(m.inputModalities || ['text']).join(', ')} → Out: {(m.outputModalities || ['text']).join(', ')}
                            </div>
                          </td>
                          <td className="py-3 pr-4 tabular-nums text-slate-600 dark:text-slate-400">
                            {m.contextLength ? `${Math.round(m.contextLength / 1024)}K` : '—'}
                          </td>
                          <td className="py-3 pr-4">
                            <div className="flex flex-col gap-1">
                              <StatusIndicator
                                compact
                                status={m.adminEnabled ? 'online' : 'offline'}
                                label={m.adminEnabled ? 'Enabled' : 'Disabled'}
                              />
                              {m.isAdminDefault && (
                                <span className="text-[10px] font-bold text-[#DC143C]">
                                  Default Primary
                                </span>
                              )}
                              {m.fallbackPriority !== null && (
                                <span className="text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                                  Fallback #{m.fallbackPriority}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 text-right">
                            <div className="flex flex-wrap justify-end gap-1.5">
                              {canManage && (
                                <>
                                  <button
                                    type="button"
                                    disabled={busy === `toggle:${testKey}`}
                                    onClick={() => void toggleModel(m)}
                                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
                                  >
                                    {m.adminEnabled ? 'Disable' : 'Enable'}
                                  </button>
                                  {!m.isAdminDefault && m.adminEnabled && (
                                    <button
                                      type="button"
                                      disabled={busy === 'config'}
                                      onClick={() =>
                                        void patchConfig(
                                          { defaultProvider: m.provider, defaultModelId: m.id },
                                          `Default model updated to ${m.name}.`
                                        )
                                      }
                                      className="rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-[#DC143C] hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                                    >
                                      Set Default
                                    </button>
                                  )}
                                  {m.fallbackPriority === null && m.adminEnabled && (
                                    <button
                                      type="button"
                                      onClick={() => addFallbackSlot(m)}
                                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                                    >
                                      + Fallback
                                    </button>
                                  )}
                                </>
                              )}
                              {canProbe && (
                                <button
                                  type="button"
                                  disabled={busy === `test:${testKey}`}
                                  onClick={() => void testModel(m)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
                                >
                                  <Play className="h-3 w-3" />
                                  {busy === `test:${testKey}` ? '...' : 'Test'}
                                </button>
                              )}
                              {canManage && m.isCustom && (
                                <button
                                  type="button"
                                  onClick={() => void handleRemoveCustomModel(m)}
                                  className="rounded-lg border border-rose-200 p-1 text-rose-600 hover:bg-rose-50 dark:border-rose-500/30 dark:hover:bg-rose-500/10"
                                  aria-label={`Remove ${m.id}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {filteredModels.length === 0 && (
                  <div className="py-10 text-center text-xs text-slate-500">
                    No models match your current filter.
                  </div>
                )}
              </div>
            </AdminCard>
          )}

          {/* 3. MODEL ROUTING */}
          {subtab === 'routing' && (
            <div className="space-y-5">
              {/* Visual Routing Chain */}
              <AdminCard>
                <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <Layers className="h-4 w-4 text-[#DC143C]" />
                  Active Production Routing Chain
                </h2>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="rounded-xl border border-[#F6D5DD] bg-[#FFF4F6] px-4 py-3 dark:border-rose-500/30 dark:bg-rose-500/10">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#DC143C]">
                      Primary Route
                    </div>
                    <div className="mt-0.5 text-xs font-bold text-slate-900 dark:text-white">
                      {PROVIDER_LABELS[data.routingConfig.defaultProvider]}
                    </div>
                    <div className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                      {data.routingConfig.defaultModelId}
                    </div>
                  </div>
                  {(data.routingConfig.fallbackModels.length > 0
                    ? data.routingConfig.fallbackModels
                    : data.routingConfig.failoverOrder
                        .filter((p) => p !== data.routingConfig.defaultProvider && data.routingConfig.enabledProviders[p])
                        .map((p, idx) => ({
                          provider: p,
                          modelId: data.providers.find((x) => x.provider === p)?.defaultModelId || 'auto',
                          priority: idx + 1,
                        }))
                  ).map((slot, idx) => (
                    <React.Fragment key={`${slot.provider}:${slot.modelId}:${idx}`}>
                      <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                      <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-white/10 dark:bg-white/[0.04]">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          Fallback #{idx + 1}
                        </div>
                        <div className="mt-0.5 text-xs font-bold text-slate-900 dark:text-white">
                          {PROVIDER_LABELS[slot.provider]}
                        </div>
                        <div className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                          {slot.modelId}
                        </div>
                      </div>
                    </React.Fragment>
                  ))}
                </div>
              </AdminCard>

              <AdminCard>
                <h2 className="mb-4 text-sm font-bold text-slate-900 dark:text-white">
                  Routing Policy Controls
                </h2>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Default Provider
                    </label>
                    <select
                      disabled={!canManage}
                      value={draftConfig.defaultProvider}
                      onChange={(e) => {
                        const prov = e.target.value as ProviderId;
                        const firstModel =
                          data.providers.find((p) => p.provider === prov)?.defaultModelId ||
                          draftConfig.defaultModelId;
                        setDraftConfig({ ...draftConfig, defaultProvider: prov, defaultModelId: firstModel });
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-white/10 dark:bg-[#1C1C24] dark:text-white"
                    >
                      <option value="gemini">Google Gemini</option>
                      <option value="groq">Groq</option>
                      <option value="openrouter">OpenRouter (Free)</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Default Model ID
                    </label>
                    <select
                      disabled={!canManage}
                      value={draftConfig.defaultModelId}
                      onChange={(e) => setDraftConfig({ ...draftConfig, defaultModelId: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-white/10 dark:bg-[#1C1C24] dark:text-white"
                    >
                      {(data.providers.find((p) => p.provider === draftConfig.defaultProvider)?.models || []).map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.id}){!m.adminEnabled ? ' [Disabled]' : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Retry Limit (0–3)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={3}
                      disabled={!canManage}
                      value={draftConfig.retryLimit}
                      onChange={(e) => setDraftConfig({ ...draftConfig, retryLimit: Number(e.target.value) })}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-white/10 dark:bg-[#1C1C24] dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Total Request Timeout (ms)
                    </label>
                    <input
                      type="number"
                      min={10000}
                      max={60000}
                      step={1000}
                      disabled={!canManage}
                      value={draftConfig.requestTimeoutMs}
                      onChange={(e) =>
                        setDraftConfig({ ...draftConfig, requestTimeoutMs: Number(e.target.value) })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-white/10 dark:bg-[#1C1C24] dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Per-Attempt Timeout (ms)
                    </label>
                    <input
                      type="number"
                      min={4000}
                      max={30000}
                      step={1000}
                      disabled={!canManage}
                      value={draftConfig.perAttemptTimeoutMs}
                      onChange={(e) =>
                        setDraftConfig({ ...draftConfig, perAttemptTimeoutMs: Number(e.target.value) })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-white/10 dark:bg-[#1C1C24] dark:text-white"
                    />
                  </div>

                  <div className="flex items-end">
                    <label className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200">
                      <span className="inline-flex items-center gap-1.5">
                        <Globe className="h-3.5 w-3.5 text-[#DC143C]" />
                        Search Grounding
                      </span>
                      <input
                        type="checkbox"
                        disabled={!canManage}
                        checked={draftConfig.searchGroundingEnabled}
                        onChange={(e) =>
                          setDraftConfig({ ...draftConfig, searchGroundingEnabled: e.target.checked })
                        }
                        className="h-4 w-4 rounded border-slate-300 text-[#DC143C]"
                      />
                    </label>
                  </div>
                </div>

                {canManage && (
                  <div className="mt-5 flex items-center justify-end gap-2 border-t border-slate-100 pt-4 dark:border-white/[0.06]">
                    <button
                      type="button"
                      onClick={() => setDraftConfig(data.routingConfig)}
                      className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300"
                    >
                      Reset Draft
                    </button>
                    <button
                      type="button"
                      disabled={busy === 'config'}
                      onClick={() =>
                        void patchConfig(
                          {
                            defaultProvider: draftConfig.defaultProvider,
                            defaultModelId: draftConfig.defaultModelId,
                            retryLimit: draftConfig.retryLimit,
                            requestTimeoutMs: draftConfig.requestTimeoutMs,
                            perAttemptTimeoutMs: draftConfig.perAttemptTimeoutMs,
                            searchGroundingEnabled: draftConfig.searchGroundingEnabled,
                          },
                          'Production AI routing policy updated and snapshot saved.'
                        )
                      }
                      className="rounded-xl bg-[#DC143C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91032] disabled:opacity-50"
                    >
                      {busy === 'config' ? 'Saving...' : 'Save Routing Policy'}
                    </button>
                  </div>
                )}
              </AdminCard>

              {/* Recent AI Config History */}
              <AdminCard>
                <h3 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <History className="h-3.5 w-3.5" />
                  Recent AI Configuration Changes
                </h3>
                {data.configHistory.length === 0 ? (
                  <p className="text-xs text-slate-500">No configuration snapshots recorded yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                    {data.configHistory.slice(0, 6).map((snap) => (
                      <div key={snap.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                        <div>
                          <span className="font-mono text-[11px] font-bold text-[#DC143C]">
                            v{snap.version}
                          </span>{' '}
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            {snap.summary}
                          </span>
                          <div className="text-[11px] text-slate-500">
                            {snap.changedBy} · {fmtTime(snap.changedAt)}
                          </div>
                        </div>
                        <StatusIndicator
                          compact
                          status={snap.result === 'rolled_back' ? 'warning' : 'approved'}
                          label={snap.result === 'rolled_back' ? 'Rolled back' : 'Applied'}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </AdminCard>
            </div>
          )}

          {/* 4. FALLBACK CONFIGURATION */}
          {subtab === 'fallback' && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <AdminCard>
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Provider Failover Priority
                  </h2>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                    <input
                      type="checkbox"
                      disabled={!canManage}
                      checked={draftConfig.failoverEnabled}
                      onChange={(e) =>
                        setDraftConfig({ ...draftConfig, failoverEnabled: e.target.checked })
                      }
                      className="h-4 w-4 rounded border-slate-300 text-[#DC143C]"
                    />
                    Auto-Failover {draftConfig.failoverEnabled ? 'ON' : 'OFF'}
                  </label>
                </div>

                <div className="space-y-2">
                  {draftConfig.failoverOrder.map((prov, idx) => (
                    <div
                      key={prov}
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-white/10 dark:bg-white/[0.04]"
                    >
                      <div className="flex items-center gap-3">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[11px] font-bold text-[#DC143C] shadow-sm dark:bg-white/10">
                          {idx + 1}
                        </span>
                        <div>
                          <div className="text-xs font-bold text-slate-900 dark:text-white">
                            {PROVIDER_LABELS[prov]}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {data.routingConfig.enabledProviders[prov] ? 'Enabled' : 'Disabled'}
                          </div>
                        </div>
                      </div>
                      {canManage && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveFailoverProvider(idx, -1)}
                            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 disabled:opacity-30 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                            aria-label="Move up"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === draftConfig.failoverOrder.length - 1}
                            onClick={() => moveFailoverProvider(idx, 1)}
                            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 disabled:opacity-30 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                            aria-label="Move down"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <div className="mt-4">
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Max Failover Attempts (0–5)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={5}
                    disabled={!canManage}
                    value={draftConfig.maxFailoverAttempts}
                    onChange={(e) =>
                      setDraftConfig({ ...draftConfig, maxFailoverAttempts: Number(e.target.value) })
                    }
                    className="w-32 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-white/10 dark:bg-[#1C1C24] dark:text-white"
                  />
                </div>

                {canManage && (
                  <button
                    type="button"
                    disabled={busy === 'config'}
                    onClick={() =>
                      void patchConfig(
                        {
                          failoverEnabled: draftConfig.failoverEnabled,
                          failoverOrder: draftConfig.failoverOrder,
                          maxFailoverAttempts: draftConfig.maxFailoverAttempts,
                        },
                        'Failover policy updated.'
                      )
                    }
                    className="mt-4 rounded-xl bg-[#DC143C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91032] disabled:opacity-50"
                  >
                    Save Failover Order
                  </button>
                )}
              </AdminCard>

              <AdminCard>
                <h2 className="mb-2 text-sm font-bold text-slate-900 dark:text-white">
                  Pinned Fallback Models
                </h2>
                <p className="mb-4 text-xs text-slate-500">
                  Explicitly pinned fallback models are tried before general provider fallbacks. Add models from the Available Models tab.
                </p>
                {(data.routingConfig.fallbackModels || []).length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500 dark:border-white/10">
                    No pinned fallback models — automatic provider order applies.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {data.routingConfig.fallbackModels.map((slot, idx) => (
                      <div
                        key={`${slot.provider}:${slot.modelId}`}
                        className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs dark:border-white/10 dark:bg-white/[0.04]"
                      >
                        <div>
                          <span className="font-bold text-[#DC143C]">#{slot.priority}</span>{' '}
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {PROVIDER_LABELS[slot.provider]}
                          </span>
                          <div className="font-mono text-[11px] text-slate-500">{slot.modelId}</div>
                        </div>
                        {canManage && (
                          <button
                            type="button"
                            onClick={() => removeFallbackSlot(idx)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                            aria-label="Remove fallback"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </AdminCard>
            </div>
          )}

          {/* 5. PROVIDER HEALTH */}
          {subtab === 'health' && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <AdminCard>
                  <div className="text-[11px] font-semibold text-slate-500">Total Model Calls</div>
                  <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                    {data.usage.totalModelCalls}
                  </div>
                </AdminCard>
                <AdminCard>
                  <div className="text-[11px] font-semibold text-slate-500">Successful</div>
                  <div className="mt-1 text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {data.usage.successful}
                  </div>
                </AdminCard>
                <AdminCard>
                  <div className="text-[11px] font-semibold text-slate-500">Failed</div>
                  <div className="mt-1 text-2xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
                    {data.usage.failed}
                  </div>
                </AdminCard>
                <AdminCard>
                  <div className="text-[11px] font-semibold text-slate-500">Fallbacks Triggered</div>
                  <div className="mt-1 text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
                    {data.usage.fallbacksTriggered}
                  </div>
                </AdminCard>
              </div>

              {probeResults.length > 0 && (
                <AdminCard>
                  <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
                    Latest Live Probe Results
                  </h3>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                    {probeResults.map((p) => (
                      <div
                        key={p.provider}
                        className="rounded-xl border border-slate-200 p-3 text-xs dark:border-white/10"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold uppercase text-slate-900 dark:text-white">
                            {p.provider}
                          </span>
                          {p.reachable ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                          ) : (
                            <ShieldAlert className="h-4 w-4 text-rose-500" />
                          )}
                        </div>
                        <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                          {p.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                </AdminCard>
              )}

              <AdminCard>
                <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
                  Recent AI Routing Telemetry
                </h3>
                {data.recentEvents.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500">
                    No AI requests observed since last server restart.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[680px] text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:border-white/[0.07]">
                          <th className="py-2 pr-3">Time</th>
                          <th className="py-2 pr-3">Provider / Model</th>
                          <th className="py-2 pr-3">Outcome</th>
                          <th className="py-2 pr-3">HTTP</th>
                          <th className="py-2 pr-3">Latency</th>
                          <th className="py-2">Fallback</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                        {data.recentEvents.map((ev) => (
                          <tr key={`${ev.requestId}-${ev.requestStartedAt}`}>
                            <td className="py-2.5 pr-3 text-slate-500">{fmtTime(ev.requestStartedAt)}</td>
                            <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-800 dark:text-slate-200">
                              {ev.provider}:{ev.selectedModel}
                            </td>
                            <td className="py-2.5 pr-3">
                              <StatusIndicator
                                compact
                                status={
                                  ev.finalOutcome === 'success'
                                    ? 'online'
                                    : ev.finalOutcome === 'fallback_success'
                                      ? 'warning'
                                      : 'offline'
                                }
                                label={ev.finalOutcome}
                              />
                            </td>
                            <td className="py-2.5 pr-3 tabular-nums">{ev.httpStatus}</td>
                            <td className="py-2.5 pr-3 tabular-nums">{ev.responseTimeMs}ms</td>
                            <td className="py-2.5 font-mono text-[11px] text-slate-500">
                              {ev.fallbackModel || '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </AdminCard>
            </div>
          )}
        </div>
      ) : null}

      {/* Add Custom Model Modal */}
      {addModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]"
          onClick={() => setAddModalOpen(false)}
        >
          <form
            onSubmit={handleAddCustomModel}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#16161C]"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Add Supported AI Model
              </h3>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                  Provider
                </label>
                <select
                  value={newModelProvider}
                  onChange={(e) => setNewModelProvider(e.target.value as ProviderId)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                >
                  <option value="gemini">Google Gemini</option>
                  <option value="groq">Groq</option>
                  <option value="openrouter">OpenRouter</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                  Model Identifier *
                </label>
                <input
                  required
                  value={newModelId}
                  onChange={(e) => setNewModelId(e.target.value)}
                  placeholder="e.g. meta-llama/llama-3.3-70b-instruct:free"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                  Display Name
                </label>
                <input
                  value={newModelName}
                  onChange={(e) => setNewModelName(e.target.value)}
                  placeholder="Llama 3.3 70B Instruct"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                  Description
                </label>
                <input
                  value={newModelDesc}
                  onChange={(e) => setNewModelDesc(e.target.value)}
                  placeholder="Optional capability summary"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                    Context Window
                  </label>
                  <input
                    type="number"
                    min={1024}
                    value={newModelCtx}
                    onChange={(e) => setNewModelCtx(e.target.value)}
                    placeholder="131072"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                  />
                </div>
                <label className="mt-5 inline-flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={newModelVision}
                    onChange={(e) => setNewModelVision(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-[#DC143C]"
                  />
                  Supports Vision
                </label>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 dark:border-white/10 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy === 'add-model'}
                className="rounded-xl bg-[#DC143C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91032] disabled:opacity-50"
              >
                {busy === 'add-model' ? 'Adding...' : 'Register Model'}
              </button>
            </div>
          </form>
        </div>
      )}
    </PermissionGuard>
  );
};
