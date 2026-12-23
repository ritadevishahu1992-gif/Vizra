import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Loader2,
  Lock,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCw,
  Search,
  ShieldCheck,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  clearInMemoryAdminKey,
  getInMemoryAdminKey,
  setInMemoryAdminKey,
} from '../utils/adminSession';
import {
  applySeoToDocument,
  resolveRouteSeoPayload,
} from '../seo/routeMetadata';
import { TOTAL_BLOG_LANGUAGES } from '../data/blogLanguages';
import type {
  ArticleLocalizationSummary,
  TranslationDashboardStats,
  TranslationPublishStatus,
  TranslationReviewStatus,
  TranslationStatus,
} from '../types/blogTranslation';

interface MatrixRow {
  languageCode: string;
  bcp47: string;
  englishName: string;
  nativeName: string;
  region: string;
  dir: 'ltr' | 'rtl';
  path: string;
  translatedTitle: string;
  translationStatus: TranslationStatus;
  reviewStatus: TranslationReviewStatus;
  publishStatus: TranslationPublishStatus;
  provider: string;
  model: string;
  version: number;
  qualityScore: number | null;
  validationIssuesCount: number;
  retryCount: number;
  lastError: string | null;
  lastUpdated: string;
}

interface ArticleMatrixPayload {
  article: {
    articleId: string;
    number: number;
    title: string;
    category: string;
    series: string;
    sourceLanguage: string;
    publishedAt: string;
  };
  translations: MatrixRow[];
}

export const BlogTranslationsAdminPage: React.FC = () => {
  const { user, signInWithGitHub, signOutUser } = useAuth();
  const [adminPasskey, setAdminPasskey] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const [stats, setStats] = useState<TranslationDashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(
    null
  );

  // Article search & matrix inspection
  const [articleSearch, setArticleSearch] = useState('');
  const [batchSize, setBatchSize] = useState<number>(2);
  const [selectedArticleSlug, setSelectedArticleSlug] = useState<string | null>(null);
  const [matrix, setMatrix] = useState<ArticleMatrixPayload | null>(null);
  const [loadingMatrix, setLoadingMatrix] = useState(false);
  const [matrixSearch, setMatrixSearch] = useState('');
  const [matrixStatusFilter, setMatrixStatusFilter] = useState<string>('all');
  const [forceOverwriteApproved, setForceOverwriteApproved] = useState(false);

  // Publish new article modal state
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('AI Architecture');
  const [newDescription, setNewDescription] = useState('');
  const [newBody, setNewBody] = useState('');

  useEffect(() => {
    applySeoToDocument(resolveRouteSeoPayload('/admin/translations'));
  }, []);

  const resolveAuthToken = useCallback(async (): Promise<string | null> => {
    if (user) {
      try {
        const token = await user.getIdToken();
        if (token) return token;
      } catch {
        // Fallback to session admin passkey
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

      const res = await fetch('/api/admin/blog/translations/dashboard', {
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
        throw new Error(`Dashboard request failed (${res.status})`);
      }

      const data = (await res.json()) as TranslationDashboardStats;
      setStats(data);
      setIsAuthenticated(true);
    } catch (err: any) {
      setAuthError(err?.message || 'Unable to load translation dashboard.');
    } finally {
      setLoading(false);
    }
  }, [resolveAuthToken]);

  const loadArticleMatrix = useCallback(
    async (slug: string) => {
      setSelectedArticleSlug(slug);
      setLoadingMatrix(true);
      try {
        const res = await adminFetch(
          `/api/admin/blog/translations/article/${encodeURIComponent(slug)}`
        );
        if (!res.ok) throw new Error('Unable to load article language matrix.');
        const data = (await res.json()) as ArticleMatrixPayload;
        setMatrix(data);
      } catch (err: any) {
        setNotice({ type: 'error', message: err?.message || 'Matrix load error' });
      } finally {
        setLoadingMatrix(false);
      }
    },
    [adminFetch]
  );

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handlePasskeySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminPasskey.trim()) {
      setAuthError('Enter administrator API key.');
      return;
    }
    setInMemoryAdminKey(adminPasskey.trim());
    setAdminPasskey('');
    loadDashboard();
  };

  const handleLockSession = async () => {
    clearInMemoryAdminKey();
    setIsAuthenticated(false);
    setStats(null);
    setMatrix(null);
    if (user) await signOutUser();
  };

  const runAction = async (
    actionId: string,
    fn: () => Promise<string>,
    refreshSlug?: string | null
  ) => {
    setBusyAction(actionId);
    setNotice(null);
    try {
      const msg = await fn();
      setNotice({ type: 'success', message: msg });
      await loadDashboard();
      if (refreshSlug) {
        await loadArticleMatrix(refreshSlug);
      }
    } catch (err: any) {
      setNotice({ type: 'error', message: err?.message || 'Operation failed.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleQueueAll = () =>
    runAction('queue-all', async () => {
      const res = await adminFetch('/api/admin/blog/translations/queue-all', {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'Queue failed');
      return `Catalog verified across ${data.articlesCount} articles × ${data.totalLanguages} languages (${data.newlyQueuedJobs} new jobs queued).`;
    });

  const handleProcessBatch = () =>
    runAction(
      'process-batch',
      async () => {
        const res = await adminFetch('/api/admin/blog/translations/process-batch', {
          method: 'POST',
          body: JSON.stringify({ limit: batchSize }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error?.message || 'Batch processing failed');
        const summary = (data.results || [])
          .map(
            (r: any) =>
              `${r.articleId} [${r.languageCode}]: ${r.status}${
                r.qualityScore ? ` (${r.qualityScore}/100 via ${r.model})` : ''
              }`
          )
          .join(' · ');
        return `Processed ${data.claimed} jobs: ${data.succeeded} completed, ${data.failed} failed. ${summary}`;
      },
      selectedArticleSlug
    );

  const handleRetryFailed = (articleId?: string) =>
    runAction(
      articleId ? `retry-${articleId}` : 'retry-all',
      async () => {
        const res = await adminFetch('/api/admin/blog/translations/retry-failed', {
          method: 'POST',
          body: JSON.stringify(articleId ? { articleId } : {}),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error?.message || 'Retry failed');
        return `Re-queued ${data.retriedCount} failed translation jobs without touching completed versions.`;
      },
      selectedArticleSlug
    );

  const handleToggleWorker = () =>
    runAction('worker', async () => {
      const nextAction = stats?.workerStatus.running ? 'pause' : 'start';
      const res = await adminFetch('/api/admin/blog/translations/worker', {
        method: 'POST',
        body: JSON.stringify({ action: nextAction }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'Worker toggle failed');
      return nextAction === 'start'
        ? 'Background translation worker started (rate-limited non-blocking queue).'
        : 'Background translation worker paused.';
    });

  const handleTranslateArticle = (
    slug: string,
    opts: { languageCodes?: string[]; retranslate?: boolean; processNow?: boolean }
  ) =>
    runAction(
      `translate-${slug}-${opts.languageCodes?.join(',') || 'all'}`,
      async () => {
        const res = await adminFetch(
          `/api/admin/blog/translations/article/${encodeURIComponent(slug)}/translate`,
          {
            method: 'POST',
            body: JSON.stringify({
              languageCodes: opts.languageCodes,
              retranslate: Boolean(opts.retranslate),
              forceOverwriteApproved,
              processNow: Boolean(opts.processNow),
            }),
          }
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error?.message || 'Translation trigger failed');
        const skippedApprovedMsg =
          data.skippedApproved?.length > 0
            ? ` Protected ${data.skippedApproved.length} approved translation(s) from overwrite.`
            : '';
        const batchMsg = data.batchResult
          ? ` Completed ${data.batchResult.succeeded}/${data.batchResult.claimed} immediately.`
          : '';
        return `Queued ${data.queued.length} language(s) for ${slug}.${batchMsg}${skippedApprovedMsg}`;
      },
      selectedArticleSlug
    );

  const handleUpdateGovernance = (
    slug: string,
    lang: string,
    patch: { reviewStatus?: TranslationReviewStatus; publishStatus?: TranslationPublishStatus }
  ) =>
    runAction(
      `gov-${slug}-${lang}`,
      async () => {
        const res = await adminFetch(
          `/api/admin/blog/translations/article/${encodeURIComponent(slug)}/${encodeURIComponent(lang)}`,
          {
            method: 'PATCH',
            body: JSON.stringify(patch),
          }
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error?.message || 'Update failed');
        return `Updated ${slug} [${lang}] → review: ${data.record.reviewStatus}, publish: ${data.record.publishStatus}. Sitemaps refreshed.`;
      },
      slug
    );

  const handlePublishArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    await runAction('publish-article', async () => {
      const res = await adminFetch('/api/admin/blog/articles', {
        method: 'POST',
        body: JSON.stringify({
          title: newTitle,
          category: newCategory,
          description: newDescription,
          excerpt: newDescription,
          body: newBody,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'Publish failed');
      setShowPublishModal(false);
      setNewTitle('');
      setNewDescription('');
      setNewBody('');
      return `Published "${data.article.title}" (/blog/${data.article.slug}) and automatically queued ${data.queuedLanguages} target language translations!`;
    });
  };

  const filteredArticles = useMemo(() => {
    if (!stats) return [];
    const q = articleSearch.trim().toLowerCase();
    if (!q) return stats.articles;
    return stats.articles.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.articleId.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q)
    );
  }, [stats, articleSearch]);

  const filteredMatrixRows = useMemo(() => {
    if (!matrix) return [];
    const q = matrixSearch.trim().toLowerCase();
    return matrix.translations.filter((row) => {
      if (matrixStatusFilter === 'completed' && row.translationStatus !== 'completed') return false;
      if (matrixStatusFilter === 'published' && row.publishStatus !== 'published') return false;
      if (matrixStatusFilter === 'approved' && row.reviewStatus !== 'approved') return false;
      if (matrixStatusFilter === 'pending' && row.translationStatus !== 'pending') return false;
      if (matrixStatusFilter === 'failed' && row.translationStatus !== 'failed') return false;
      if (matrixStatusFilter === 'rejected' && row.reviewStatus !== 'rejected') return false;
      if (!q) return true;
      return (
        row.englishName.toLowerCase().includes(q) ||
        row.nativeName.toLowerCase().includes(q) ||
        row.languageCode.toLowerCase().includes(q) ||
        row.region.toLowerCase().includes(q)
      );
    });
  }, [matrix, matrixSearch, matrixStatusFilter]);

  return (
    <div className="min-h-screen bg-[#090909] text-white font-sans selection:bg-[#eb3b2d] selection:text-white">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0d0d0d]/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/" className="font-serif text-xl tracking-wider text-white hover:text-[#eb3b2d] transition-colors">
              VIZRA
            </Link>
            <span className="text-xs font-mono uppercase tracking-widest text-neutral-400 flex items-center gap-1.5 truncate">
              <span>/ GLOBAL BLOG LOCALIZATION ({TOTAL_BLOG_LANGUAGES})</span>
              <Lock size={12} className="text-[#eb3b2d] shrink-0" />
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              to="/blog"
              className="px-3 py-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-xs text-neutral-200 transition-colors"
            >
              View Blog
            </Link>
            <Link
              to="/seo-diagnostics"
              className="hidden sm:inline-flex px-3 py-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-xs text-neutral-200 transition-colors"
            >
              SEO Diagnostics
            </Link>
            <Link
              to="/admin/knowledge"
              className="hidden sm:inline-flex px-3 py-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-xs text-neutral-200 transition-colors"
            >
              AI Knowledge
            </Link>
            {isAuthenticated && (
              <button
                type="button"
                onClick={handleLockSession}
                className="px-3 py-1.5 rounded-lg border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-xs text-red-300 transition-colors"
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
                <Globe size={20} />
              </div>
              <div>
                <h1 className="text-lg font-semibold">Multilingual Publishing Admin</h1>
                <p className="text-xs text-neutral-400">
                  Manage 105-language blog localization, approvals, and batch queues.
                </p>
              </div>
            </div>

            {authError && (
              <div className="p-3 rounded-lg border border-red-500/30 bg-red-500/10 text-xs text-red-300">
                {authError}
              </div>
            )}

            <form onSubmit={handlePasskeySubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-mono text-neutral-400 mb-1.5">
                  Administrator API Key
                </label>
                <input
                  type="password"
                  value={adminPasskey}
                  onChange={(e) => setAdminPasskey(e.target.value)}
                  placeholder="Enter configured ADMIN_API_KEY..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-white/15 bg-[#0a0a0a] text-sm text-white focus:outline-none focus:border-[#eb3b2d]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-lg bg-[#eb3b2d] hover:bg-[#d63326] text-sm font-medium text-white transition-colors flex items-center justify-center gap-2"
              >
                {loading && <Loader2 size={15} className="animate-spin" />}
                <span>Authenticate Admin Console</span>
              </button>
            </form>

            <div className="pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => signInWithGitHub()}
                className="w-full py-2.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs text-neutral-200 transition-colors"
              >
                Or Sign In with Allowlisted GitHub Admin Account
              </button>
            </div>
          </div>
        ) : loading && !stats ? (
          <div className="py-24 flex items-center justify-center gap-3 text-neutral-400 text-sm">
            <Loader2 size={18} className="animate-spin text-[#eb3b2d]" />
            <span>Loading 105-language publishing telemetry...</span>
          </div>
        ) : (
          stats && (
            <>
              {/* Feedback Notice */}
              {notice && (
                <div
                  className={`p-4 rounded-xl border text-xs flex items-start justify-between gap-3 ${
                    notice.type === 'error'
                      ? 'border-red-500/40 bg-red-500/10 text-red-200'
                      : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                  }`}
                >
                  <span>{notice.message}</span>
                  <button
                    type="button"
                    onClick={() => setNotice(null)}
                    className="opacity-70 hover:opacity-100"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}

              {/* KPI Grid */}
              <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
                <div className="p-4 rounded-xl border border-white/10 bg-[#121212]">
                  <div className="text-[11px] font-mono uppercase text-neutral-400">Published Articles</div>
                  <div className="text-2xl font-semibold mt-1 tabular-nums">{stats.totalArticles}</div>
                  <div className="text-[11px] text-neutral-500 mt-0.5">
                    × {stats.totalLanguages} languages
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-white/10 bg-[#121212]">
                  <div className="text-[11px] font-mono uppercase text-neutral-400">Completion</div>
                  <div className="text-2xl font-semibold mt-1 text-emerald-400 tabular-nums">
                    {stats.completionPercent}%
                  </div>
                  <div className="text-[11px] text-neutral-500 mt-0.5 tabular-nums">
                    {stats.completedCount} / {stats.totalSlots} slots
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-white/10 bg-[#121212]">
                  <div className="text-[11px] font-mono uppercase text-neutral-400">Published Live</div>
                  <div className="text-2xl font-semibold mt-1 text-white tabular-nums">
                    {stats.publishedCount}
                  </div>
                  <div className="text-[11px] text-neutral-500 mt-0.5 tabular-nums">
                    {stats.approvedCount} editorial approved
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-white/10 bg-[#121212]">
                  <div className="text-[11px] font-mono uppercase text-neutral-400">Queue Pending</div>
                  <div className="text-2xl font-semibold mt-1 text-amber-400 tabular-nums">
                    {stats.pendingCount}
                  </div>
                  <div className="text-[11px] text-neutral-500 mt-0.5 tabular-nums">
                    {stats.processingCount} active now
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-white/10 bg-[#121212]">
                  <div className="text-[11px] font-mono uppercase text-neutral-400">Failed Jobs</div>
                  <div
                    className={`text-2xl font-semibold mt-1 tabular-nums ${
                      stats.failedCount > 0 ? 'text-red-400' : 'text-neutral-300'
                    }`}
                  >
                    {stats.failedCount}
                  </div>
                  <div className="text-[11px] text-neutral-500 mt-0.5">Auto-retry w/ backoff</div>
                </div>

                <div className="p-4 rounded-xl border border-white/10 bg-[#121212]">
                  <div className="text-[11px] font-mono uppercase text-neutral-400">Avg Quality</div>
                  <div className="text-2xl font-semibold mt-1 text-sky-400 tabular-nums">
                    {stats.averageQualityScore !== null ? `${stats.averageQualityScore}/100` : '—'}
                  </div>
                  <div className="text-[11px] text-neutral-500 mt-0.5 truncate">
                    {stats.lastTranslationUpdate
                      ? `Updated ${new Date(stats.lastTranslationUpdate).toLocaleTimeString()}`
                      : 'Ready for first batch'}
                  </div>
                </div>
              </div>

              {/* Bulk Controls */}
              <div className="p-4 rounded-xl border border-white/10 bg-[#121212] flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="inline-flex items-center rounded-lg border border-white/15 bg-[#0a0a0a] overflow-hidden">
                    <select
                      aria-label="Batch size"
                      value={batchSize}
                      onChange={(e) => setBatchSize(Number(e.target.value))}
                      className="bg-transparent px-2.5 py-2 text-xs text-neutral-200 focus:outline-none"
                    >
                      {[1, 2, 3, 5].map((n) => (
                        <option key={n} value={n} className="bg-[#121212]">
                          Batch: {n}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={Boolean(busyAction)}
                      onClick={handleProcessBatch}
                      className="px-3.5 py-2 bg-[#eb3b2d] hover:bg-[#d63326] disabled:opacity-50 text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors"
                    >
                      {busyAction === 'process-batch' ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <Sparkles size={13} />
                      )}
                      <span>Process Next Batch</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={handleToggleWorker}
                    className={`px-3.5 py-2 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                      stats.workerStatus.running
                        ? 'border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                        : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                    }`}
                  >
                    {stats.workerStatus.running ? <Pause size={13} /> : <Play size={13} />}
                    <span>
                      {stats.workerStatus.running ? 'Pause Worker' : 'Start Background Worker'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={handleQueueAll}
                    className="px-3.5 py-2 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs text-neutral-200 inline-flex items-center gap-1.5 transition-colors"
                  >
                    <RefreshCw size={13} />
                    <span>Queue All Missing</span>
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(busyAction) || stats.failedCount === 0}
                    onClick={() => handleRetryFailed()}
                    className="px-3.5 py-2 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 disabled:opacity-40 text-xs text-neutral-200 inline-flex items-center gap-1.5 transition-colors"
                  >
                    <RotateCw size={13} />
                    <span>Retry Failed ({stats.failedCount})</span>
                  </button>
                </div>

                <div className="flex items-center gap-2.5">
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-neutral-400 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={forceOverwriteApproved}
                      onChange={(e) => setForceOverwriteApproved(e.target.checked)}
                      className="rounded border-white/20 bg-black accent-[#eb3b2d]"
                    />
                    <span>Allow re-translate overwrite of Approved</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPublishModal(true)}
                    className="px-3.5 py-2 rounded-lg bg-white text-black hover:bg-neutral-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Plus size={14} />
                    <span>Publish Article</span>
                  </button>
                </div>
              </div>

              {/* Per-Article Table + 105-Language Matrix Split */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                {/* Articles List */}
                <section className="xl:col-span-6 rounded-2xl border border-white/10 bg-[#121212] overflow-hidden flex flex-col">
                  <div className="p-4 border-b border-white/10 flex items-center justify-between gap-3">
                    <h2 className="text-sm font-semibold">
                      Published Monographs ({filteredArticles.length})
                    </h2>
                    <div className="relative w-56">
                      <Search
                        size={13}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500"
                      />
                      <input
                        type="text"
                        value={articleSearch}
                        onChange={(e) => setArticleSearch(e.target.value)}
                        placeholder="Filter articles..."
                        className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-white/10 bg-[#0a0a0a] text-xs text-white focus:outline-none focus:border-[#eb3b2d]"
                      />
                    </div>
                  </div>

                  <div className="divide-y divide-white/5 max-h-[680px] overflow-y-auto">
                    {filteredArticles.map((art: ArticleLocalizationSummary) => {
                      const isSelected = selectedArticleSlug === art.articleId;
                      return (
                        <div
                          key={art.articleId}
                          className={`p-4 space-y-2.5 transition-colors ${
                            isSelected ? 'bg-[#eb3b2d]/10' : 'hover:bg-white/[0.02]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="text-[11px] font-mono text-neutral-400">
                                #{String(art.number).padStart(2, '0')} · {art.category}
                              </div>
                              <div className="text-sm font-medium text-white leading-snug mt-0.5">
                                {art.title}
                              </div>
                            </div>
                            <span className="shrink-0 text-xs font-mono text-emerald-400 tabular-nums">
                              {art.completedCount}/{art.totalLanguages}
                            </span>
                          </div>

                          {/* Progress bar */}
                          <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                            <div
                              className="h-full bg-[#eb3b2d] transition-all"
                              style={{ width: `${Math.max(1, art.completionPercent)}%` }}
                            />
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-400">
                            <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums">
                              <span className="text-emerald-400">{art.publishedCount} live</span>
                              <span>{art.approvedCount} approved</span>
                              <span>{art.pendingCount} pending</span>
                              {art.failedCount > 0 && (
                                <span className="text-red-400">{art.failedCount} failed</span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => loadArticleMatrix(art.articleId)}
                                className="px-2.5 py-1 rounded-md border border-white/15 bg-white/5 hover:bg-white/10 text-white transition-colors"
                              >
                                105 Languages
                              </button>
                              <button
                                type="button"
                                disabled={Boolean(busyAction)}
                                onClick={() =>
                                  handleTranslateArticle(art.articleId, {
                                    processNow: true,
                                  })
                                }
                                className="px-2.5 py-1 rounded-md bg-[#eb3b2d]/20 border border-[#eb3b2d]/40 hover:bg-[#eb3b2d]/30 text-red-200 transition-colors"
                              >
                                Translate +2
                              </button>
                              <button
                                type="button"
                                disabled={Boolean(busyAction)}
                                onClick={() =>
                                  handleTranslateArticle(art.articleId, {
                                    retranslate: true,
                                  })
                                }
                                className="px-2.5 py-1 rounded-md border border-white/10 hover:bg-white/10 text-neutral-300 transition-colors"
                                title="Re-queue translations after source edits (respects approved guard)"
                              >
                                Re-queue
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* 105-Language Status Matrix Inspector */}
                <section className="xl:col-span-6 rounded-2xl border border-white/10 bg-[#121212] overflow-hidden flex flex-col">
                  {!selectedArticleSlug ? (
                    <div className="flex-1 flex flex-col items-center justify-center p-12 text-center text-neutral-400 space-y-2">
                      <Globe size={28} className="text-neutral-600" />
                      <div className="text-sm font-medium text-neutral-200">
                        Select an article to manage all 105 languages
                      </div>
                      <p className="text-xs max-w-sm">
                        Inspect per-language quality scores, trigger live AI translations, approve/reject, or publish/unpublish localized URLs.
                      </p>
                    </div>
                  ) : loadingMatrix ? (
                    <div className="flex-1 flex items-center justify-center p-12 gap-2 text-xs text-neutral-400">
                      <Loader2 size={16} className="animate-spin text-[#eb3b2d]" />
                      <span>Loading 105-language matrix...</span>
                    </div>
                  ) : (
                    matrix && (
                      <>
                        <div className="p-4 border-b border-white/10 space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="text-[11px] font-mono text-[#eb3b2d]">
                                ARTICLE #{String(matrix.article.number).padStart(2, '0')} · 105-LANGUAGE MATRIX
                              </div>
                              <h3 className="text-sm font-semibold text-white truncate">
                                {matrix.article.title}
                              </h3>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRetryFailed(matrix.article.articleId)}
                              className="shrink-0 px-2.5 py-1 rounded-md border border-white/15 bg-white/5 hover:bg-white/10 text-[11px] text-neutral-200"
                            >
                              Retry Failed
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <div className="relative flex-1 min-w-[160px]">
                              <Search
                                size={13}
                                className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500"
                              />
                              <input
                                type="text"
                                value={matrixSearch}
                                onChange={(e) => setMatrixSearch(e.target.value)}
                                placeholder="Search language, code, region..."
                                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-white/10 bg-[#0a0a0a] text-xs text-white focus:outline-none focus:border-[#eb3b2d]"
                              />
                            </div>
                            <select
                              value={matrixStatusFilter}
                              onChange={(e) => setMatrixStatusFilter(e.target.value)}
                              className="px-2.5 py-1.5 rounded-lg border border-white/10 bg-[#0a0a0a] text-xs text-neutral-200 focus:outline-none"
                            >
                              <option value="all">All (105)</option>
                              <option value="completed">Completed</option>
                              <option value="published">Published</option>
                              <option value="approved">Approved</option>
                              <option value="pending">Pending</option>
                              <option value="failed">Failed</option>
                              <option value="rejected">Rejected</option>
                            </select>
                          </div>
                        </div>

                        <div className="divide-y divide-white/5 max-h-[600px] overflow-y-auto">
                          {filteredMatrixRows.map((row) => {
                            const isSource = row.languageCode === matrix.article.sourceLanguage;
                            const isBusy =
                              busyAction ===
                                `translate-${matrix.article.articleId}-${row.languageCode}` ||
                              busyAction === `gov-${matrix.article.articleId}-${row.languageCode}`;

                            return (
                              <div
                                key={row.languageCode}
                                className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-white/[0.02]"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span dir={row.dir} className="text-sm font-medium text-white">
                                      {row.nativeName}
                                    </span>
                                    <span className="text-xs text-neutral-400">
                                      {row.englishName} ({row.bcp47})
                                    </span>
                                    {row.dir === 'rtl' && (
                                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-neutral-300">
                                        RTL
                                      </span>
                                    )}
                                  </div>

                                  {row.translatedTitle && !isSource && (
                                    <div
                                      dir={row.dir}
                                      className="text-xs text-neutral-300 truncate mt-0.5"
                                    >
                                      {row.translatedTitle}
                                    </div>
                                  )}

                                  <div className="flex flex-wrap items-center gap-2 mt-1 text-[10px] font-mono">
                                    <span
                                      className={`px-1.5 py-0.5 rounded ${
                                        row.translationStatus === 'completed'
                                          ? 'bg-emerald-500/15 text-emerald-300'
                                          : row.translationStatus === 'failed'
                                          ? 'bg-red-500/15 text-red-300'
                                          : row.translationStatus === 'processing'
                                          ? 'bg-amber-500/15 text-amber-300'
                                          : 'bg-white/5 text-neutral-400'
                                      }`}
                                    >
                                      {row.translationStatus}
                                    </span>
                                    <span
                                      className={`px-1.5 py-0.5 rounded ${
                                        row.publishStatus === 'published'
                                          ? 'bg-sky-500/15 text-sky-300'
                                          : 'bg-white/5 text-neutral-500'
                                      }`}
                                    >
                                      {row.publishStatus}
                                    </span>
                                    <span
                                      className={`px-1.5 py-0.5 rounded ${
                                        row.reviewStatus === 'approved'
                                          ? 'bg-emerald-500/20 text-emerald-300'
                                          : row.reviewStatus === 'rejected'
                                          ? 'bg-red-500/20 text-red-300'
                                          : 'bg-white/5 text-neutral-500'
                                      }`}
                                    >
                                      {row.reviewStatus}
                                    </span>
                                    {row.qualityScore !== null && (
                                      <span className="text-neutral-400">
                                        Q:{row.qualityScore}/100
                                      </span>
                                    )}
                                    {row.model && (
                                      <span className="text-neutral-500">{row.model}</span>
                                    )}
                                  </div>

                                  {row.lastError && (
                                    <div className="text-[11px] text-red-400 mt-1 flex items-center gap-1">
                                      <AlertTriangle size={11} className="shrink-0" />
                                      <span className="truncate">{row.lastError}</span>
                                    </div>
                                  )}
                                </div>

                                {/* Per-Language Controls */}
                                <div className="shrink-0 flex items-center gap-1.5">
                                  {!isSource && (
                                    <button
                                      type="button"
                                      disabled={Boolean(busyAction)}
                                      onClick={() =>
                                        handleTranslateArticle(matrix.article.articleId, {
                                          languageCodes: [row.languageCode],
                                          retranslate: row.translationStatus === 'completed',
                                          processNow: true,
                                        })
                                      }
                                      className="px-2 py-1 rounded-md border border-[#eb3b2d]/40 bg-[#eb3b2d]/15 hover:bg-[#eb3b2d]/25 text-[11px] text-red-200 inline-flex items-center gap-1"
                                      title="Run live AI translation for this language"
                                    >
                                      {isBusy ? (
                                        <Loader2 size={11} className="animate-spin" />
                                      ) : (
                                        <Sparkles size={11} />
                                      )}
                                      <span>
                                        {row.translationStatus === 'completed'
                                          ? 'Re-run'
                                          : 'Translate'}
                                      </span>
                                    </button>
                                  )}

                                  {!isSource && row.translationStatus === 'completed' && (
                                    <>
                                      <button
                                        type="button"
                                        disabled={Boolean(busyAction)}
                                        onClick={() =>
                                          handleUpdateGovernance(
                                            matrix.article.articleId,
                                            row.languageCode,
                                            {
                                              reviewStatus:
                                                row.reviewStatus === 'approved'
                                                  ? 'unreviewed'
                                                  : 'approved',
                                            }
                                          )
                                        }
                                        className="p-1.5 rounded-md border border-white/10 hover:bg-emerald-500/20 text-emerald-400"
                                        title={
                                          row.reviewStatus === 'approved'
                                            ? 'Mark unreviewed'
                                            : 'Approve translation (protects from overwrite)'
                                        }
                                      >
                                        <ShieldCheck size={13} />
                                      </button>

                                      <button
                                        type="button"
                                        disabled={Boolean(busyAction)}
                                        onClick={() =>
                                          handleUpdateGovernance(
                                            matrix.article.articleId,
                                            row.languageCode,
                                            { reviewStatus: 'rejected' }
                                          )
                                        }
                                        className="p-1.5 rounded-md border border-white/10 hover:bg-red-500/20 text-red-400"
                                        title="Reject & unpublish translation"
                                      >
                                        <XCircle size={13} />
                                      </button>

                                      <button
                                        type="button"
                                        disabled={Boolean(busyAction)}
                                        onClick={() =>
                                          handleUpdateGovernance(
                                            matrix.article.articleId,
                                            row.languageCode,
                                            {
                                              publishStatus:
                                                row.publishStatus === 'published'
                                                  ? 'unpublished'
                                                  : 'published',
                                            }
                                          )
                                        }
                                        className="p-1.5 rounded-md border border-white/10 hover:bg-sky-500/20 text-sky-300"
                                        title={
                                          row.publishStatus === 'published'
                                            ? 'Unpublish localized page'
                                            : 'Publish localized page'
                                        }
                                      >
                                        {row.publishStatus === 'published' ? (
                                          <EyeOff size={13} />
                                        ) : (
                                          <Eye size={13} />
                                        )}
                                      </button>
                                    </>
                                  )}

                                  <Link
                                    to={row.path}
                                    className="p-1.5 rounded-md border border-white/10 hover:bg-white/10 text-neutral-300"
                                    title={`Open ${row.path}`}
                                  >
                                    <ExternalLink size={13} />
                                  </Link>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </>
                    )
                  )}
                </section>
              </div>
            </>
          )
        )}
      </main>

      {/* Publish New Article Modal (auto-queues 104 target languages) */}
      {showPublishModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-2xl border border-white/15 bg-[#121212] overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold">Publish New Blog Monograph</h2>
                <p className="text-xs text-neutral-400 mt-0.5">
                  Automatically queues all 104 target languages and updates XML sitemaps upon publishing.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPublishModal(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-neutral-400"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handlePublishArticle} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-mono text-neutral-400 mb-1">Title</label>
                <input
                  type="text"
                  required
                  minLength={6}
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Speculative Decoding in Production LLM Serving"
                  className="w-full px-3 py-2 rounded-lg border border-white/15 bg-[#0a0a0a] text-sm text-white focus:outline-none focus:border-[#eb3b2d]"
                />
              </div>
              <div>
                <label className="block text-xs font-mono text-neutral-400 mb-1">Category</label>
                <input
                  type="text"
                  required
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-white/15 bg-[#0a0a0a] text-sm text-white focus:outline-none focus:border-[#eb3b2d]"
                />
              </div>
              <div>
                <label className="block text-xs font-mono text-neutral-400 mb-1">
                  SEO Description / Excerpt
                </label>
                <textarea
                  required
                  minLength={20}
                  rows={2}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Concise summary for search engines and readers..."
                  className="w-full px-3 py-2 rounded-lg border border-white/15 bg-[#0a0a0a] text-sm text-white focus:outline-none focus:border-[#eb3b2d]"
                />
              </div>
              <div>
                <label className="block text-xs font-mono text-neutral-400 mb-1">
                  Article Body (separate paragraphs with blank lines)
                </label>
                <textarea
                  required
                  minLength={40}
                  rows={5}
                  value={newBody}
                  onChange={(e) => setNewBody(e.target.value)}
                  placeholder="Write technical paragraphs here..."
                  className="w-full px-3 py-2 rounded-lg border border-white/15 bg-[#0a0a0a] text-sm text-white focus:outline-none focus:border-[#eb3b2d]"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPublishModal(false)}
                  className="px-4 py-2 rounded-lg border border-white/15 text-xs text-neutral-300 hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={Boolean(busyAction)}
                  className="px-4 py-2 rounded-lg bg-[#eb3b2d] hover:bg-[#d63326] text-xs font-semibold text-white inline-flex items-center gap-1.5"
                >
                  {busyAction === 'publish-article' ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <CheckCircle2 size={13} />
                  )}
                  <span>Publish &amp; Queue 104 Languages</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
