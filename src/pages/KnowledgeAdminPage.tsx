import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Award,
  CheckCircle2,
  Cpu,
  Database,
  ExternalLink,
  FileCheck2,
  Globe,
  HelpCircle,
  Lock,
  Megaphone,
  Package,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  clearInMemoryAdminKey,
  getInMemoryAdminKey,
  setInMemoryAdminKey,
} from '../utils/adminSession';
import { applySeoToDocument, resolveRouteSeoPayload } from '../seo/routeMetadata';
import type {
  AIModelIntelligenceRecord,
  AIProviderMetadata,
  GroqModelDatasets,
  KnowledgePublicationStatus,
  KnowledgeVerificationStatus,
  ModelSyncLogEntry,
  OpenRouterFreeDatasets,
  VizraAchievementRecord,
  VizraAnnouncementRecord,
  VizraFaqItem,
  VizraKnowledgeDatabaseSnapshot,
  VizraProductRecord,
} from '../types/aiKnowledge';

interface DashboardPayload {
  database: VizraKnowledgeDatabaseSnapshot;
  openrouterDatasets: OpenRouterFreeDatasets;
  groqDatasets: GroqModelDatasets;
  integrity: {
    checkedAt: string;
    passed: boolean;
    warnings: string[];
    stats: {
      approvedProducts: number;
      approvedAchievements: number;
      approvedAnnouncements: number;
      totalTrackedModels: number;
      integratedModels: number;
      openRouterCatalogFreeCount: number;
      openRouterIntegratedFreeCount: number;
    };
  };
  publicSections: Array<{
    key: string;
    path: string;
    jsonPath: string;
    title: string;
    description: string;
  }>;
}

type AdminTab = 'overview' | 'achievements' | 'models' | 'products' | 'faqs_logs';

export const KnowledgeAdminPage: React.FC = () => {
  const { user, signInWithGitHub, signOutUser } = useAuth();
  const [adminPasskey, setAdminPasskey] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(
    null
  );
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');

  // Models tab state
  const [modelDatasetView, setModelDatasetView] = useState<
    'integrated' | 'openrouter_catalog' | 'groq_catalog' | 'deprecated'
  >('integrated');
  const [modelSearch, setModelSearch] = useState('');

  // New Achievement form state
  const [showAddAchievement, setShowAddAchievement] = useState(false);
  const [achTitle, setAchTitle] = useState('');
  const [achCategory, setAchCategory] =
    useState<VizraAchievementRecord['category']>('traffic_milestone');
  const [achDate, setAchDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [achTimingContext, setAchTimingContext] = useState('');
  const [achSummary, setAchSummary] = useState('');
  const [achSource, setAchSource] = useState('VIZRA Internal Traffic Analytics');
  const [achEvidenceUrl, setAchEvidenceUrl] = useState('');
  const [achVerification, setAchVerification] =
    useState<KnowledgeVerificationStatus>('reported_internal');
  const [achPublishNow, setAchPublishNow] = useState(false);

  // New Announcement form state
  const [annHeadline, setAnnHeadline] = useState('');
  const [annSummary, setAnnSummary] = useState('');
  const [annCategory, setAnnCategory] =
    useState<VizraAnnouncementRecord['category']>('product_launch');
  const [annSource, setAnnSource] = useState('VIZRA Official Platform Communications');

  // New Custom Model / Provider form state
  const [newModelProviderId, setNewModelProviderId] = useState('openrouter');
  const [newModelId, setNewModelId] = useState('');
  const [newModelName, setNewModelName] = useState('');
  const [newModelDesc, setNewModelDesc] = useState('');
  const [newModelIntegrated, setNewModelIntegrated] = useState(false);

  // New FAQ form state
  const [faqCategory, setFaqCategory] = useState<VizraFaqItem['category']>('company');
  const [faqQuestion, setFaqQuestion] = useState('');
  const [faqAnswer, setFaqAnswer] = useState('');

  useEffect(() => {
    applySeoToDocument(resolveRouteSeoPayload('/admin/knowledge'));
  }, []);

  const resolveAuthToken = useCallback(async (): Promise<string | null> => {
    if (user) {
      try {
        const token = await user.getIdToken();
        if (token) return token;
      } catch {
        // fallback to session admin passkey
      }
    }
    return getInMemoryAdminKey();
  }, [user]);

  const adminFetch = useCallback(
    async (url: string, init?: RequestInit): Promise<Response> => {
      const token = await resolveAuthToken();
      if (!token) {
        throw new Error('Administrator authentication required.');
      }
      return fetch(url, {
        ...init,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          ...(init?.headers || {}),
        },
      });
    },
    [resolveAuthToken]
  );

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setAuthError(null);
    try {
      const token = await resolveAuthToken();
      if (!token) {
        setIsAuthenticated(false);
        setLoading(false);
        return;
      }

      const res = await fetch('/api/admin/knowledge/dashboard', {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.status === 401 || res.status === 403) {
        setIsAuthenticated(false);
        clearInMemoryAdminKey();
        setAuthError('Unauthorized: Valid administrator credentials required.');
        setLoading(false);
        return;
      }

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const json = (await res.json()) as DashboardPayload;
      setData(json);
      setIsAuthenticated(true);
    } catch (err: any) {
      setNotice({
        type: 'error',
        message: err?.message || 'Unable to load Knowledge Management Console.',
      });
    } finally {
      setLoading(false);
    }
  }, [resolveAuthToken]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handlePasskeySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminPasskey.trim()) return;
    setInMemoryAdminKey(adminPasskey.trim());
    setAdminPasskey('');
    loadDashboard();
  };

  const handleLockSession = async () => {
    clearInMemoryAdminKey();
    if (user) {
      await signOutUser();
    }
    setIsAuthenticated(false);
    setData(null);
  };

  const triggerSync = async (provider: 'all' | 'openrouter' | 'groq' | 'gemini') => {
    setBusyAction(`sync-${provider}`);
    setNotice(null);
    try {
      const res = await adminFetch('/api/admin/knowledge/sync', {
        method: 'POST',
        body: JSON.stringify({ provider }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message || 'Sync failed');
      setNotice({
        type: 'success',
        message: `Synchronized ${provider.toUpperCase()} model catalog and refreshed /llms.txt + sitemaps.`,
      });
      await loadDashboard();
    } catch (err: any) {
      setNotice({ type: 'error', message: err?.message || 'Sync error' });
    } finally {
      setBusyAction(null);
    }
  };

  const triggerIntegrityCheck = async () => {
    setBusyAction('integrity');
    setNotice(null);
    try {
      const res = await adminFetch('/api/admin/knowledge/integrity-check', {
        method: 'POST',
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message || 'Integrity check failed');
      setNotice({
        type: json.report?.passed ? 'success' : 'error',
        message: json.report?.passed
          ? `Integrity verified (${json.report.stats.integratedModels} integrated models, ${json.report.stats.openRouterCatalogFreeCount} OpenRouter free catalog models).`
          : `Integrity warnings: ${(json.report?.warnings || []).join('; ')}`,
      });
      await loadDashboard();
    } catch (err: any) {
      setNotice({ type: 'error', message: err?.message || 'Integrity check failed' });
    } finally {
      setBusyAction(null);
    }
  };

  const updateAchievementStatus = async (
    ach: VizraAchievementRecord,
    publicationStatus: KnowledgePublicationStatus
  ) => {
    setBusyAction(`ach-${ach.id}`);
    try {
      const res = await adminFetch('/api/admin/knowledge/achievements', {
        method: 'POST',
        body: JSON.stringify({
          ...ach,
          publicationStatus,
        }),
      });
      if (!res.ok) throw new Error('Update failed');
      setNotice({
        type: 'success',
        message: `Updated milestone "${ach.title}" -> ${publicationStatus}.`,
      });
      await loadDashboard();
    } catch (err: any) {
      setNotice({ type: 'error', message: err?.message || 'Unable to update achievement' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateAchievement = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction('create-ach');
    try {
      const res = await adminFetch('/api/admin/knowledge/achievements', {
        method: 'POST',
        body: JSON.stringify({
          title: achTitle,
          category: achCategory,
          date: achDate,
          timingContext: achTimingContext || undefined,
          summary: achSummary,
          source: achSource,
          evidenceUrl: achEvidenceUrl || undefined,
          verificationStatus: achVerification,
          publicationStatus: achPublishNow ? 'approved_published' : 'pending_approval',
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message || 'Create failed');
      setAchTitle('');
      setAchSummary('');
      setAchTimingContext('');
      setAchEvidenceUrl('');
      setShowAddAchievement(false);
      setNotice({
        type: 'success',
        message: `Saved milestone "${json.achievement?.title}".`,
      });
      await loadDashboard();
    } catch (err: any) {
      setNotice({ type: 'error', message: err?.message || 'Create achievement failed' });
    } finally {
      setBusyAction(null);
    }
  };

  const toggleModelIntegration = async (model: AIModelIntelligenceRecord, integrate: boolean) => {
    setBusyAction(`model-${model.uid}`);
    try {
      const res = await adminFetch('/api/admin/knowledge/models', {
        method: 'POST',
        body: JSON.stringify({
          providerId: model.providerId,
          exactModelId: model.exactModelId,
          modelName: model.modelName,
          upstreamCreator: model.upstreamCreator,
          description: model.description,
          capabilities: model.capabilities,
          supportedModalities: model.supportedModalities,
          contextWindow: model.contextWindow ?? undefined,
          pricingCategory: model.pricingCategory,
          usageRestrictions: model.usageRestrictions,
          availabilityStatus: model.availabilityStatus,
          integrationStatus: integrate ? 'integrated_live' : 'catalog_only_pending_review',
          isIntegratedInVizra: integrate,
          officialSource: model.officialSource,
          publicationStatus: model.publicationStatus,
        }),
      });
      if (!res.ok) throw new Error('Model update failed');
      setNotice({
        type: 'success',
        message: integrate
          ? `Approved & integrated ${model.exactModelId} into VIZRA Integrated Registry.`
          : `Moved ${model.exactModelId} back to Provider Catalog Only.`,
      });
      await loadDashboard();
    } catch (err: any) {
      setNotice({ type: 'error', message: err?.message || 'Unable to update model status' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleAddModel = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction('add-model');
    try {
      const res = await adminFetch('/api/admin/knowledge/models', {
        method: 'POST',
        body: JSON.stringify({
          providerId: newModelProviderId,
          exactModelId: newModelId,
          modelName: newModelName,
          description: newModelDesc,
          pricingCategory: 'free',
          availabilityStatus: newModelIntegrated ? 'available' : 'limited_rate',
          integrationStatus: newModelIntegrated ? 'integrated_live' : 'catalog_only_pending_review',
          isIntegratedInVizra: newModelIntegrated,
          publicationStatus: 'approved_published',
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message || 'Unable to add model');
      setNewModelId('');
      setNewModelName('');
      setNewModelDesc('');
      setNotice({
        type: 'success',
        message: `Registered model ${json.model?.exactModelId}.`,
      });
      await loadDashboard();
    } catch (err: any) {
      setNotice({ type: 'error', message: err?.message || 'Failed to save model' });
    } finally {
      setBusyAction(null);
    }
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction('add-ann');
    try {
      const res = await adminFetch('/api/admin/knowledge/announcements', {
        method: 'POST',
        body: JSON.stringify({
          headline: annHeadline,
          summary: annSummary,
          category: annCategory,
          source: annSource,
          verificationStatus: 'verified',
          publicationStatus: 'approved_published',
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message || 'Unable to publish announcement');
      setAnnHeadline('');
      setAnnSummary('');
      setNotice({
        type: 'success',
        message: `Published announcement: ${json.announcement?.headline}`,
      });
      await loadDashboard();
    } catch (err: any) {
      setNotice({ type: 'error', message: err?.message || 'Announcement error' });
    } finally {
      setBusyAction(null);
    }
  };

  const updateProductPublication = async (
    prod: VizraProductRecord,
    publicationStatus: KnowledgePublicationStatus
  ) => {
    setBusyAction(`prod-${prod.id}`);
    try {
      const res = await adminFetch('/api/admin/knowledge/products', {
        method: 'POST',
        body: JSON.stringify({
          ...prod,
          publicationStatus,
        }),
      });
      if (!res.ok) throw new Error('Unable to update product');
      setNotice({
        type: 'success',
        message: `Updated product "${prod.name}" -> ${publicationStatus}.`,
      });
      await loadDashboard();
    } catch (err: any) {
      setNotice({ type: 'error', message: err?.message || 'Product update failed' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleAddFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction('add-faq');
    try {
      const res = await adminFetch('/api/admin/knowledge/faqs', {
        method: 'POST',
        body: JSON.stringify({
          category: faqCategory,
          question: faqQuestion,
          answer: faqAnswer,
          verificationStatus: 'verified',
          publicationStatus: 'approved_published',
        }),
      });
      if (!res.ok) throw new Error('Unable to save FAQ');
      setFaqQuestion('');
      setFaqAnswer('');
      setNotice({ type: 'success', message: 'Published verified AEO FAQ entry.' });
      await loadDashboard();
    } catch (err: any) {
      setNotice({ type: 'error', message: err?.message || 'FAQ error' });
    } finally {
      setBusyAction(null);
    }
  };

  const filteredModels = useMemo(() => {
    if (!data) return [];
    let list: AIModelIntelligenceRecord[] = [];
    if (modelDatasetView === 'integrated') {
      list = data.database.models.filter((m) => m.isIntegratedInVizra);
    } else if (modelDatasetView === 'openrouter_catalog') {
      list = data.openrouterDatasets.providerCatalogFreeModels;
    } else if (modelDatasetView === 'groq_catalog') {
      list = data.groqDatasets.providerCatalogModels;
    } else {
      list = data.database.models.filter(
        (m) =>
          m.availabilityStatus === 'deprecated' ||
          m.availabilityStatus === 'removed_from_provider' ||
          m.integrationStatus === 'deprecated'
      );
    }

    const q = modelSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (m) =>
        m.exactModelId.toLowerCase().includes(q) ||
        m.modelName.toLowerCase().includes(q) ||
        m.providerName.toLowerCase().includes(q) ||
        (m.upstreamCreator || '').toLowerCase().includes(q)
    );
  }, [data, modelDatasetView, modelSearch]);

  return (
    <div className="min-h-screen bg-[#080808] text-neutral-100 font-sans">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0c0c0c]/95 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/" className="text-sm font-bold tracking-wider text-white">
              VIZRA
            </Link>
            <span className="text-neutral-600">/</span>
            <span className="text-xs font-mono text-neutral-300 truncate flex items-center gap-1.5">
              <span>AI KNOWLEDGE &amp; MODEL INTELLIGENCE ADMIN</span>
              <Lock size={12} className="text-[#eb3b2d] shrink-0" />
            </span>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="/ai-information"
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-xs text-neutral-200 transition-colors"
            >
              <span>/ai-information</span>
              <ExternalLink size={12} />
            </a>
            <Link
              to="/admin/translations"
              className="hidden md:inline-flex px-3 py-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-xs text-neutral-200 transition-colors"
            >
              105-Lang Blog
            </Link>
            <Link
              to="/seo-diagnostics"
              className="hidden md:inline-flex px-3 py-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-xs text-neutral-200 transition-colors"
            >
              SEO Diagnostics
            </Link>
            {isAuthenticated && (
              <button
                type="button"
                onClick={handleLockSession}
                className="px-3 py-1.5 rounded-lg border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-xs text-red-300 transition-colors cursor-pointer"
              >
                Lock Admin
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {!isAuthenticated ? (
          <div className="max-w-md mx-auto mt-16 p-7 rounded-2xl border border-white/10 bg-[#121212] space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#eb3b2d]/15 border border-[#eb3b2d]/30 flex items-center justify-center text-[#eb3b2d]">
                <Database size={20} />
              </div>
              <div>
                <h1 className="text-lg font-semibold">VIZRA Knowledge Management Console</h1>
                <p className="text-xs text-neutral-400">
                  Admin-only authentication required (hidden from public navigation)
                </p>
              </div>
            </div>

            {authError && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                {authError}
              </div>
            )}

            <button
              type="button"
              onClick={() => signInWithGitHub()}
              className="w-full py-2.5 px-4 rounded-xl bg-white text-black text-sm font-medium hover:bg-neutral-200 transition-colors cursor-pointer"
            >
              Sign in with Admin GitHub Account
            </button>

            <div className="relative flex py-1 items-center">
              <div className="flex-grow border-t border-white/10" />
              <span className="flex-shrink mx-3 text-[11px] uppercase tracking-wider text-neutral-500">
                Or Admin Passkey
              </span>
              <div className="flex-grow border-t border-white/10" />
            </div>

            <form onSubmit={handlePasskeySubmit} className="space-y-3">
              <input
                type="password"
                value={adminPasskey}
                onChange={(e) => setAdminPasskey(e.target.value)}
                placeholder="Enter ADMIN_API_KEY"
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/60 border border-white/15 text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-[#eb3b2d]"
              />
              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded-xl bg-[#eb3b2d] hover:bg-[#d63124] text-white text-sm font-medium transition-colors cursor-pointer"
              >
                Unlock Knowledge Console
              </button>
            </form>
          </div>
        ) : loading || !data ? (
          <div className="py-24 text-center text-sm text-neutral-400">
            Loading centralized AI knowledge base...
          </div>
        ) : (
          <>
            {notice && (
              <div
                className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${
                  notice.type === 'success'
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : notice.type === 'error'
                    ? 'bg-red-500/10 border-red-500/30 text-red-300'
                    : 'bg-blue-500/10 border-blue-500/30 text-blue-300'
                }`}
              >
                <span>{notice.message}</span>
                <button
                  type="button"
                  onClick={() => setNotice(null)}
                  className="underline text-xs cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* Top Action & Sync Controls */}
            <div className="flex flex-wrap items-center justify-between gap-4 p-5 rounded-2xl border border-white/10 bg-[#111111]">
              <div>
                <h1 className="text-xl font-semibold text-white">
                  VIZRA Global AI Knowledge &amp; Model Intelligence
                </h1>
                <p className="text-xs text-neutral-400 mt-1">
                  Last Sync: {data.database.lastSyncAt || 'Never'} · Last Integrity Check:{' '}
                  {data.database.lastIntegrityCheckAt || 'Never'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => triggerSync('openrouter')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw size={13} className={busyAction === 'sync-openrouter' ? 'animate-spin' : ''} />
                  <span>Sync OpenRouter Free</span>
                </button>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => triggerSync('groq')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw size={13} className={busyAction === 'sync-groq' ? 'animate-spin' : ''} />
                  <span>Sync Groq Catalog</span>
                </button>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => triggerSync('all')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#eb3b2d] hover:bg-[#d63124] text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                >
                  <Sparkles size={13} />
                  <span>Sync All Providers</span>
                </button>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={triggerIntegrityCheck}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 text-xs font-medium cursor-pointer disabled:opacity-50"
                >
                  <ShieldCheck size={13} />
                  <span>Run Integrity Audit</span>
                </button>
              </div>
            </div>

            {/* KPI Summary Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="p-4 rounded-xl border border-white/10 bg-[#121212]">
                <div className="text-[11px] uppercase tracking-wider text-neutral-400">
                  Integrated Models (Live in VIZRA)
                </div>
                <div className="text-2xl font-bold text-white mt-1">
                  {data.integrity.stats.integratedModels}
                </div>
              </div>
              <div className="p-4 rounded-xl border border-white/10 bg-[#121212]">
                <div className="text-[11px] uppercase tracking-wider text-neutral-400">
                  OpenRouter Free Catalog
                </div>
                <div className="text-2xl font-bold text-white mt-1">
                  {data.openrouterDatasets.providerCatalogFreeModels.length}
                </div>
                <div className="text-[11px] text-neutral-500 mt-0.5">
                  {data.openrouterDatasets.vizraIntegratedFreeModels.length} integrated in VIZRA
                </div>
              </div>
              <div className="p-4 rounded-xl border border-white/10 bg-[#121212]">
                <div className="text-[11px] uppercase tracking-wider text-neutral-400">
                  Groq Catalog Models
                </div>
                <div className="text-2xl font-bold text-white mt-1">
                  {data.groqDatasets.providerCatalogModels.length}
                </div>
                <div className="text-[11px] text-neutral-500 mt-0.5">
                  {data.groqDatasets.vizraIntegratedModels.length} integrated in VIZRA
                </div>
              </div>
              <div className="p-4 rounded-xl border border-white/10 bg-[#121212]">
                <div className="text-[11px] uppercase tracking-wider text-neutral-400">
                  Approved Milestones
                </div>
                <div className="text-2xl font-bold text-white mt-1">
                  {data.integrity.stats.approvedAchievements}
                </div>
              </div>
              <div className="p-4 rounded-xl border border-white/10 bg-[#121212]">
                <div className="text-[11px] uppercase tracking-wider text-neutral-400">
                  Integrity Status
                </div>
                <div className="flex items-center gap-1.5 mt-1.5 text-sm font-semibold">
                  {data.integrity.passed ? (
                    <span className="text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 size={16} /> Passed
                    </span>
                  ) : (
                    <span className="text-amber-400 flex items-center gap-1">
                      <AlertTriangle size={16} /> {data.integrity.warnings.length} Warnings
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Section Tabs */}
            <nav className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
              {[
                { id: 'overview', label: 'Discovery & Providers', icon: Globe },
                { id: 'achievements', label: 'Achievements & Traffic', icon: Award },
                { id: 'models', label: 'AI Model Registry', icon: Cpu },
                { id: 'products', label: 'Products & Announcements', icon: Package },
                { id: 'faqs_logs', label: 'FAQs & Sync Logs', icon: Activity },
              ].map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id as AdminTab)}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-white text-black'
                        : 'bg-white/5 text-neutral-300 hover:bg-white/10 border border-white/10'
                    }`}
                  >
                    <Icon size={14} />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* TAB 1: OVERVIEW & PROVIDERS */}
            {activeTab === 'overview' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <section className="p-5 rounded-2xl border border-white/10 bg-[#111111] space-y-3">
                  <h2 className="text-sm font-semibold flex items-center gap-2">
                    <Globe size={16} className="text-[#eb3b2d]" />
                    <span>Public AI Knowledge Endpoints (GEO + AEO)</span>
                  </h2>
                  <p className="text-xs text-neutral-400">
                    Crawled by search &amp; AI retrieval engines (hidden from regular website UI).
                  </p>
                  <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                    <div className="flex items-center justify-between p-2.5 rounded-lg bg-black/40 border border-white/5 text-xs">
                      <span>/llms.txt &amp; /llms-full.txt</span>
                      <div className="flex gap-2">
                        <a href="/llms.txt" target="_blank" rel="noreferrer" className="text-[#eb3b2d] underline">
                          llms.txt
                        </a>
                        <a href="/llms-full.txt" target="_blank" rel="noreferrer" className="text-[#eb3b2d] underline">
                          llms-full.txt
                        </a>
                      </div>
                    </div>
                    {data.publicSections.map((sec) => (
                      <div
                        key={sec.key}
                        className="flex items-center justify-between p-2.5 rounded-lg bg-black/40 border border-white/5 text-xs"
                      >
                        <div className="truncate pr-2">
                          <div className="font-medium text-neutral-200">{sec.path}</div>
                          <div className="text-[11px] text-neutral-500 truncate">{sec.title}</div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <a href={sec.path} target="_blank" rel="noreferrer" className="text-[#eb3b2d] underline">
                            HTML
                          </a>
                          <a href={sec.jsonPath} target="_blank" rel="noreferrer" className="text-neutral-300 underline">
                            JSON
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="p-5 rounded-2xl border border-white/10 bg-[#111111] space-y-3">
                  <h2 className="text-sm font-semibold flex items-center gap-2">
                    <FileCheck2 size={16} className="text-[#eb3b2d]" />
                    <span>Connected AI Providers &amp; Sync Health</span>
                  </h2>
                  <div className="space-y-3">
                    {data.database.providers.map((p: AIProviderMetadata) => (
                      <div key={p.providerId} className="p-3.5 rounded-xl bg-black/40 border border-white/10 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-sm text-white">{p.displayName}</span>
                          <span className="text-[11px] px-2 py-0.5 rounded bg-white/10 text-neutral-300">
                            {p.authenticationStatus}
                          </span>
                        </div>
                        <div className="text-xs text-neutral-400">{p.integrationRole}</div>
                        <div className="text-[11px] text-neutral-500 flex flex-wrap gap-3 pt-1">
                          <span>Catalog: {p.totalCatalogModels}</span>
                          <span>Integrated: {p.totalIntegratedModels}</span>
                          <span>Last Sync: {p.lastSyncedAt || 'Never'}</span>
                          <span>Outcome: {p.lastSyncOutcome}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {/* TAB 2: ACHIEVEMENTS & TRAFFIC */}
            {activeTab === 'achievements' && (
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold">
                    Traffic Milestones &amp; Verified Achievements ({data.database.achievements.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowAddAchievement((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#eb3b2d] hover:bg-[#d63124] text-white text-xs font-medium cursor-pointer"
                  >
                    <Plus size={14} />
                    <span>Add Milestone / Traffic Record</span>
                  </button>
                </div>

                {showAddAchievement && (
                  <form
                    onSubmit={handleCreateAchievement}
                    className="p-5 rounded-2xl border border-white/15 bg-[#121212] grid grid-cols-1 md:grid-cols-2 gap-4"
                  >
                    <input
                      required
                      value={achTitle}
                      onChange={(e) => setAchTitle(e.target.value)}
                      placeholder="Milestone Title"
                      className="px-3 py-2 rounded-lg bg-black/60 border border-white/15 text-xs text-white"
                    />
                    <select
                      value={achCategory}
                      onChange={(e) => setAchCategory(e.target.value as any)}
                      className="px-3 py-2 rounded-lg bg-black/60 border border-white/15 text-xs text-white"
                    >
                      <option value="traffic_milestone">Traffic Milestone</option>
                      <option value="platform_growth">Platform Growth</option>
                      <option value="ai_model_integration">Model Integration</option>
                      <option value="product_launch">Product Launch</option>
                      <option value="technology_upgrade">Technology Upgrade</option>
                      <option value="partnership">Partnership</option>
                      <option value="award_recognition">Award / Recognition</option>
                      <option value="company_announcement">Company Announcement</option>
                    </select>
                    <input
                      type="date"
                      value={achDate}
                      onChange={(e) => setAchDate(e.target.value)}
                      className="px-3 py-2 rounded-lg bg-black/60 border border-white/15 text-xs text-white"
                    />
                    <input
                      value={achTimingContext}
                      onChange={(e) => setAchTimingContext(e.target.value)}
                      placeholder="Timing Context (e.g. 30 days after launch)"
                      className="px-3 py-2 rounded-lg bg-black/60 border border-white/15 text-xs text-white"
                    />
                    <textarea
                      required
                      rows={3}
                      value={achSummary}
                      onChange={(e) => setAchSummary(e.target.value)}
                      placeholder="Fact-checked summary with quantitative scope..."
                      className="md:col-span-2 px-3 py-2 rounded-lg bg-black/60 border border-white/15 text-xs text-white"
                    />
                    <input
                      required
                      value={achSource}
                      onChange={(e) => setAchSource(e.target.value)}
                      placeholder="Attribution Source"
                      className="px-3 py-2 rounded-lg bg-black/60 border border-white/15 text-xs text-white"
                    />
                    <select
                      value={achVerification}
                      onChange={(e) => setAchVerification(e.target.value as any)}
                      className="px-3 py-2 rounded-lg bg-black/60 border border-white/15 text-xs text-white"
                    >
                      <option value="reported_internal">Reported Internal Analytics</option>
                      <option value="verified">Verified</option>
                      <option value="attributed_claim">Attributed Company Claim</option>
                      <option value="pending_verification">Pending Verification</option>
                    </select>
                    <input
                      value={achEvidenceUrl}
                      onChange={(e) => setAchEvidenceUrl(e.target.value)}
                      placeholder="Optional HTTPS Evidence URL"
                      className="px-3 py-2 rounded-lg bg-black/60 border border-white/15 text-xs text-white"
                    />
                    <label className="flex items-center gap-2 text-xs text-neutral-300">
                      <input
                        type="checkbox"
                        checked={achPublishNow}
                        onChange={(e) => setAchPublishNow(e.target.checked)}
                      />
                      <span>Approve &amp; Publish to /ai-information immediately</span>
                    </label>
                    <div className="md:col-span-2 flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowAddAchievement(false)}
                        className="px-4 py-2 rounded-lg bg-white/5 text-xs cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={busyAction !== null}
                        className="px-4 py-2 rounded-lg bg-[#eb3b2d] text-white text-xs font-medium cursor-pointer"
                      >
                        Save Milestone
                      </button>
                    </div>
                  </form>
                )}

                <div className="space-y-3">
                  {data.database.achievements.map((ach) => (
                    <div key={ach.id} className="p-4 rounded-xl border border-white/10 bg-[#111111] space-y-2">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="font-semibold text-sm text-white">{ach.title}</div>
                          <div className="text-[11px] text-neutral-400">
                            Date: {ach.date} · Category: {ach.category} · Verification:{' '}
                            <span className="text-neutral-200">{ach.verificationStatus}</span> · Status:{' '}
                            <span
                              className={
                                ach.publicationStatus === 'approved_published'
                                  ? 'text-emerald-400'
                                  : 'text-amber-400'
                              }
                            >
                              {ach.publicationStatus}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {ach.publicationStatus !== 'approved_published' && (
                            <button
                              type="button"
                              disabled={busyAction !== null}
                              onClick={() => updateAchievementStatus(ach, 'approved_published')}
                              className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs cursor-pointer"
                            >
                              Approve &amp; Publish
                            </button>
                          )}
                          {ach.publicationStatus !== 'withdrawn' && (
                            <button
                              type="button"
                              disabled={busyAction !== null}
                              onClick={() => updateAchievementStatus(ach, 'withdrawn')}
                              className="px-2.5 py-1 rounded-lg bg-red-500/15 text-red-300 border border-red-500/30 text-xs cursor-pointer"
                            >
                              Withdraw
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-xs text-neutral-300">{ach.summary}</p>
                      <div className="text-[11px] text-neutral-500">Source: {ach.source}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 3: AI MODEL REGISTRY */}
            {activeTab === 'models' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-2">
                    {[
                      {
                        id: 'integrated',
                        label: `VIZRA Integrated (${data.database.models.filter((m) => m.isIntegratedInVizra).length})`,
                      },
                      {
                        id: 'openrouter_catalog',
                        label: `OpenRouter Free Catalog (${data.openrouterDatasets.providerCatalogFreeModels.length})`,
                      },
                      {
                        id: 'groq_catalog',
                        label: `Groq Catalog (${data.groqDatasets.providerCatalogModels.length})`,
                      },
                      {
                        id: 'deprecated',
                        label: 'Deprecated / Removed',
                      },
                    ].map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setModelDatasetView(d.id as any)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                          modelDatasetView === d.id
                            ? 'bg-[#eb3b2d] text-white'
                            : 'bg-white/5 text-neutral-300 border border-white/10'
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                  <div className="relative">
                    <Search size={13} className="absolute left-3 top-2.5 text-neutral-500" />
                    <input
                      value={modelSearch}
                      onChange={(e) => setModelSearch(e.target.value)}
                      placeholder="Filter model ID or creator..."
                      className="pl-8 pr-3 py-1.5 rounded-lg bg-black/60 border border-white/15 text-xs text-white"
                    />
                  </div>
                </div>

                {/* Add / Register New Model Form */}
                <form
                  onSubmit={handleAddModel}
                  className="p-4 rounded-xl border border-white/10 bg-[#121212] grid grid-cols-1 md:grid-cols-5 gap-3 items-center"
                >
                  <select
                    value={newModelProviderId}
                    onChange={(e) => setNewModelProviderId(e.target.value)}
                    className="px-2.5 py-2 rounded-lg bg-black/60 border border-white/15 text-xs text-white"
                  >
                    {data.database.providers.map((p) => (
                      <option key={p.providerId} value={p.providerId}>
                        {p.displayName}
                      </option>
                    ))}
                  </select>
                  <input
                    required
                    value={newModelId}
                    onChange={(e) => setNewModelId(e.target.value)}
                    placeholder="Exact Model ID"
                    className="px-2.5 py-2 rounded-lg bg-black/60 border border-white/15 text-xs text-white"
                  />
                  <input
                    required
                    value={newModelName}
                    onChange={(e) => setNewModelName(e.target.value)}
                    placeholder="Display Name"
                    className="px-2.5 py-2 rounded-lg bg-black/60 border border-white/15 text-xs text-white"
                  />
                  <input
                    value={newModelDesc}
                    onChange={(e) => setNewModelDesc(e.target.value)}
                    placeholder="Description"
                    className="px-2.5 py-2 rounded-lg bg-black/60 border border-white/15 text-xs text-white"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-1.5 text-[11px] text-neutral-300">
                      <input
                        type="checkbox"
                        checked={newModelIntegrated}
                        onChange={(e) => setNewModelIntegrated(e.target.checked)}
                      />
                      <span>Integrated</span>
                    </label>
                    <button
                      type="submit"
                      disabled={busyAction !== null}
                      className="px-3 py-2 rounded-lg bg-white text-black text-xs font-medium cursor-pointer"
                    >
                      Register
                    </button>
                  </div>
                </form>

                <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#111111]">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-white/10 text-neutral-400">
                        <th className="p-3">Model ID</th>
                        <th className="p-3">Provider / Creator</th>
                        <th className="p-3">Context</th>
                        <th className="p-3">Integration Status</th>
                        <th className="p-3">Pricing</th>
                        <th className="p-3">Governance Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredModels.slice(0, 120).map((m) => (
                        <tr key={m.uid} className="border-b border-white/5 hover:bg-white/[0.02]">
                          <td className="p-3 font-mono text-[11px] text-white">{m.exactModelId}</td>
                          <td className="p-3 text-neutral-300">
                            {m.providerName}
                            {m.upstreamCreator ? ` · ${m.upstreamCreator}` : ''}
                          </td>
                          <td className="p-3 text-neutral-400">
                            {m.contextWindow ? m.contextWindow.toLocaleString() : 'N/A'}
                          </td>
                          <td className="p-3">
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] ${
                                m.isIntegratedInVizra
                                  ? 'bg-emerald-500/15 text-emerald-300'
                                  : 'bg-neutral-800 text-neutral-300'
                              }`}
                            >
                              {m.isIntegratedInVizra ? 'INTEGRATED' : 'CATALOG ONLY'} (
                              {m.integrationStatus})
                            </span>
                          </td>
                          <td className="p-3 text-neutral-300">{m.pricingCategory}</td>
                          <td className="p-3">
                            {m.isIntegratedInVizra ? (
                              <button
                                type="button"
                                disabled={busyAction !== null}
                                onClick={() => toggleModelIntegration(m, false)}
                                className="px-2.5 py-1 rounded border border-white/15 bg-white/5 hover:bg-white/10 text-[11px] cursor-pointer"
                              >
                                Move to Catalog Only
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={busyAction !== null}
                                onClick={() => toggleModelIntegration(m, true)}
                                className="px-2.5 py-1 rounded border border-emerald-500/30 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-[11px] cursor-pointer"
                              >
                                Approve &amp; Integrate
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 4: PRODUCTS & ANNOUNCEMENTS */}
            {activeTab === 'products' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <section className="space-y-3">
                  <h2 className="text-base font-semibold">
                    Products &amp; Roadmap Governance ({data.database.products.length})
                  </h2>
                  {data.database.products.map((prod) => (
                    <div
                      key={prod.id}
                      className="p-4 rounded-xl border border-white/10 bg-[#111111] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="font-semibold text-sm text-white">{prod.name}</div>
                          <div className="text-[11px] text-neutral-400">
                            Availability: <span className="text-white">{prod.availability}</span> ·{' '}
                            {prod.publicationStatus}
                          </div>
                        </div>
                        <div className="flex gap-1.5">
                          {prod.publicationStatus !== 'approved_published' ? (
                            <button
                              type="button"
                              onClick={() => updateProductPublication(prod, 'approved_published')}
                              className="px-2.5 py-1 rounded bg-emerald-500/20 text-emerald-300 text-xs cursor-pointer"
                            >
                              Publish
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => updateProductPublication(prod, 'withdrawn')}
                              className="px-2.5 py-1 rounded bg-red-500/15 text-red-300 text-xs cursor-pointer"
                            >
                              Withdraw
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-xs text-neutral-300">{prod.availabilityDisclosure}</p>
                    </div>
                  ))}
                </section>

                <section className="space-y-4">
                  <h2 className="text-base font-semibold flex items-center gap-2">
                    <Megaphone size={16} className="text-[#eb3b2d]" />
                    <span>Official Announcements ({data.database.announcements.length})</span>
                  </h2>
                  <form
                    onSubmit={handlePublishAnnouncement}
                    className="p-4 rounded-xl border border-white/10 bg-[#121212] space-y-3"
                  >
                    <input
                      required
                      value={annHeadline}
                      onChange={(e) => setAnnHeadline(e.target.value)}
                      placeholder="Announcement Headline"
                      className="w-full px-3 py-2 rounded-lg bg-black/60 border border-white/15 text-xs text-white"
                    />
                    <textarea
                      required
                      rows={3}
                      value={annSummary}
                      onChange={(e) => setAnnSummary(e.target.value)}
                      placeholder="Announcement summary with exact verifiable details..."
                      className="w-full px-3 py-2 rounded-lg bg-black/60 border border-white/15 text-xs text-white"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={annCategory}
                        onChange={(e) => setAnnCategory(e.target.value as any)}
                        className="px-3 py-2 rounded-lg bg-black/60 border border-white/15 text-xs text-white"
                      >
                        <option value="product_launch">Product Launch</option>
                        <option value="traffic_milestone">Traffic Milestone</option>
                        <option value="ai_model_integration">Model Integration</option>
                        <option value="company_announcement">Company Announcement</option>
                      </select>
                      <input
                        value={annSource}
                        onChange={(e) => setAnnSource(e.target.value)}
                        placeholder="Source attribution"
                        className="px-3 py-2 rounded-lg bg-black/60 border border-white/15 text-xs text-white"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={busyAction !== null}
                      className="px-4 py-2 rounded-lg bg-[#eb3b2d] text-white text-xs font-medium cursor-pointer"
                    >
                      Publish Announcement
                    </button>
                  </form>

                  <div className="space-y-2">
                    {data.database.announcements.map((ann) => (
                      <div key={ann.id} className="p-3.5 rounded-xl border border-white/10 bg-[#111111]">
                        <div className="text-xs font-semibold text-white">{ann.headline}</div>
                        <div className="text-[11px] text-neutral-400 mt-0.5">
                          {ann.date} · {ann.category} · {ann.verificationStatus}
                        </div>
                        <p className="text-xs text-neutral-300 mt-1">{ann.summary}</p>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {/* TAB 5: FAQS & SYNC LOGS */}
            {activeTab === 'faqs_logs' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <section className="space-y-4">
                  <h2 className="text-base font-semibold flex items-center gap-2">
                    <HelpCircle size={16} className="text-[#eb3b2d]" />
                    <span>AEO Q&amp;A Entries ({data.database.faqs.length})</span>
                  </h2>
                  <form
                    onSubmit={handleAddFaq}
                    className="p-4 rounded-xl border border-white/10 bg-[#121212] space-y-3"
                  >
                    <select
                      value={faqCategory}
                      onChange={(e) => setFaqCategory(e.target.value as any)}
                      className="w-full px-3 py-2 rounded-lg bg-black/60 border border-white/15 text-xs text-white"
                    >
                      <option value="company">Company</option>
                      <option value="achievements">Achievements &amp; Traffic</option>
                      <option value="models">AI Models</option>
                      <option value="products">Products &amp; Trade AI</option>
                      <option value="technology">Technology</option>
                    </select>
                    <input
                      required
                      value={faqQuestion}
                      onChange={(e) => setFaqQuestion(e.target.value)}
                      placeholder="Question users or AI assistants ask..."
                      className="w-full px-3 py-2 rounded-lg bg-black/60 border border-white/15 text-xs text-white"
                    />
                    <textarea
                      required
                      rows={3}
                      value={faqAnswer}
                      onChange={(e) => setFaqAnswer(e.target.value)}
                      placeholder="Authoritative, attribution-preserved answer..."
                      className="w-full px-3 py-2 rounded-lg bg-black/60 border border-white/15 text-xs text-white"
                    />
                    <button
                      type="submit"
                      disabled={busyAction !== null}
                      className="px-4 py-2 rounded-lg bg-[#eb3b2d] text-white text-xs font-medium cursor-pointer"
                    >
                      Save Verified FAQ
                    </button>
                  </form>

                  <div className="space-y-2 max-h-[32rem] overflow-y-auto pr-1">
                    {data.database.faqs.map((faq) => (
                      <div key={faq.id} className="p-3.5 rounded-xl border border-white/10 bg-[#111111]">
                        <div className="text-xs font-semibold text-white">{faq.question}</div>
                        <p className="text-xs text-neutral-300 mt-1">{faq.answer}</p>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="space-y-3">
                  <h2 className="text-base font-semibold">
                    Provider Synchronization Audit Log ({data.database.syncLogs.length})
                  </h2>
                  <div className="space-y-2 max-h-[42rem] overflow-y-auto pr-1">
                    {data.database.syncLogs.length === 0 ? (
                      <div className="p-4 rounded-xl border border-white/10 bg-[#111111] text-xs text-neutral-400">
                        No catalog synchronization runs logged yet. Click &ldquo;Sync All Providers&rdquo; above to verify live OpenRouter/Groq/Gemini sync.
                      </div>
                    ) : (
                      data.database.syncLogs.map((log: ModelSyncLogEntry) => (
                        <div
                          key={log.id}
                          className="p-3.5 rounded-xl border border-white/10 bg-[#111111] text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-white">
                              {log.providerId.toUpperCase()} ({log.triggerSource})
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] ${
                                log.outcome === 'success'
                                  ? 'bg-emerald-500/15 text-emerald-300'
                                  : log.outcome === 'failed'
                                  ? 'bg-red-500/15 text-red-300'
                                  : 'bg-amber-500/15 text-amber-300'
                              }`}
                            >
                              {log.outcome}
                            </span>
                          </div>
                          <div className="text-[11px] text-neutral-400">
                            {log.timestamp} · Scanned: {log.totalCatalogScanned} · Matched/Free:{' '}
                            {log.totalFreeOrMatched} · Integrated Live: {log.integratedLiveCount} ·{' '}
                            {log.durationMs}ms
                          </div>
                          {log.newlyDiscoveredIds.length > 0 && (
                            <div className="text-[11px] text-emerald-400">
                              +{log.newlyDiscoveredIds.length} newly discovered (catalog only)
                            </div>
                          )}
                          {log.deprecatedOrRemovedIds.length > 0 && (
                            <div className="text-[11px] text-amber-400">
                              -{log.deprecatedOrRemovedIds.length} removed/deprecated
                            </div>
                          )}
                          {log.errorMessage && (
                            <div className="text-[11px] text-red-300">{log.errorMessage}</div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </section>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
};
