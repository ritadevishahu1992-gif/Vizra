import type express from 'express';
import type { GoogleGenAI } from '@google/genai';
import {
  BLOG_LANGUAGES,
  BLOG_LANGUAGE_REGIONS,
  DEFAULT_BLOG_LANGUAGE,
  TOTAL_BLOG_LANGUAGES,
  getBlogLanguage,
  normalizeBlogLanguageCode,
} from '../../data/blogLanguages';
import type { BlogSection } from '../../data/blog/types';
import {
  adminAuthMiddleware,
  adminRateLimiter,
  cronAuthMiddleware,
  generalApiRateLimiter,
  publicApiRateLimiter,
} from '../security';
import {
  ensureTranslationCatalogSeeded,
  getArticleTranslationMatrix,
  getLocalizedBlogArticle,
  getLocalizedBlogListing,
  getTranslationDashboardStats,
  hydrateTranslationStoreFromRedis,
  isValidArticleSlug,
  publishNewBlogArticle,
  queueArticleTranslations,
  readTranslationRecord,
  retryFailedTranslationJobs,
  updateTranslationGovernance,
} from './translationStore';
import {
  configureTranslationWorker,
  getTranslationWorkerStatus,
  pauseBackgroundTranslationWorker,
  processTranslationBatch,
  startBackgroundTranslationWorker,
} from './translationEngine';

export interface BlogLocalizationRouteDeps {
  getAiClient: () => GoogleGenAI | null;
  onSitemapsRefresh?: () => void;
}

export function registerBlogLocalizationRoutes(
  app: express.Express,
  deps: BlogLocalizationRouteDeps
): void {
  configureTranslationWorker(deps.getAiClient);

  // Hydrate Redis snapshot (if configured) and ensure all 30+ published articles are seeded across 105 languages
  hydrateTranslationStoreFromRedis()
    .catch(() => {})
    .finally(() => {
      try {
        ensureTranslationCatalogSeeded();
      } catch (err) {
        console.warn('[BlogLocalization] Initial catalog seed warning:', err);
      }
    });

  // ============================================================================
  // PUBLIC READ-ONLY LOCALIZATION ENDPOINTS
  // ============================================================================

  /**
   * GET /api/blog/languages
   * Returns all 105 supported languages with live published coverage counts.
   */
  app.get('/api/blog/languages', publicApiRateLimiter, (_req, res) => {
    try {
      const stats = getTranslationDashboardStats(getTranslationWorkerStatus());
      const coverageByCode = new Map(stats.languageCoverage.map((c) => [c.code, c]));
      const languages = BLOG_LANGUAGES.map((lang) => {
        const cov = coverageByCode.get(lang.code);
        return {
          ...lang,
          completedCount: cov?.completedCount ?? 0,
          publishedCount: cov?.publishedCount ?? 0,
        };
      });

      res.setHeader(
        'Cache-Control',
        'public, max-age=120, s-maxage=300, stale-while-revalidate=600'
      );
      res.status(200).json({
        totalLanguages: TOTAL_BLOG_LANGUAGES,
        defaultLanguage: DEFAULT_BLOG_LANGUAGE,
        regions: BLOG_LANGUAGE_REGIONS,
        totalArticles: stats.totalArticles,
        languages,
      });
    } catch (err: any) {
      res.status(500).json({
        error: { code: 'LANGUAGES_LOAD_ERROR', message: 'Unable to load supported blog languages.' },
      });
    }
  });

  /**
   * GET /api/blog/localized/:lang
   * Returns localized blog article cards for the requested language.
   */
  app.get('/api/blog/localized/:lang', publicApiRateLimiter, (req, res) => {
    try {
      const rawLang = String(req.params.lang || '');
      const normLang = normalizeBlogLanguageCode(rawLang);
      if (!normLang) {
        res.status(404).json({
          error: { code: 'UNSUPPORTED_LANGUAGE', message: `Unsupported language code: ${rawLang}` },
        });
        return;
      }

      const langMeta = getBlogLanguage(normLang)!;
      const listing = getLocalizedBlogListing(normLang);

      // Optional category/search filtering & pagination
      const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
      const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
      let filtered = listing.items;

      if (category && category !== 'All') {
        filtered = filtered.filter(
          (item) => item.category.toLowerCase() === category.toLowerCase()
        );
      }
      if (search) {
        filtered = filtered.filter(
          (item) =>
            item.title.toLowerCase().includes(search) ||
            item.excerpt.toLowerCase().includes(search) ||
            item.category.toLowerCase().includes(search) ||
            item.primaryKeyword.toLowerCase().includes(search)
        );
      }

      res.setHeader(
        'Cache-Control',
        'public, max-age=60, s-maxage=180, stale-while-revalidate=600'
      );
      res.status(200).json({
        language: langMeta,
        totalArticles: listing.totalArticles,
        translatedPublishedCount: listing.translatedPublishedCount,
        items: filtered,
      });
    } catch (err: any) {
      res.status(500).json({
        error: { code: 'LOCALIZED_LISTING_ERROR', message: 'Unable to load localized blog listing.' },
      });
    }
  });

  /**
   * GET /api/blog/localized/:lang/:slug
   * Returns a single localized article with hreflang alternate links and honest fallback state.
   * NEVER triggers mass 105-language generation on page visit.
   */
  app.get(
    '/api/blog/localized/:lang/:slug',
    publicApiRateLimiter,
    (req, res) => {
      try {
        const rawLang = String(req.params.lang || '');
        const slug = String(req.params.slug || '').trim().toLowerCase();

        const normLang = normalizeBlogLanguageCode(rawLang);
        if (!normLang) {
          res.status(404).json({
            error: { code: 'UNSUPPORTED_LANGUAGE', message: `Unsupported language code: ${rawLang}` },
          });
          return;
        }
        if (!isValidArticleSlug(slug)) {
          res.status(400).json({
            error: { code: 'INVALID_SLUG', message: 'Invalid article slug format.' },
          });
          return;
        }

        const payload = getLocalizedBlogArticle(normLang, slug);
        if (!payload) {
          res.status(404).json({
            error: { code: 'ARTICLE_NOT_FOUND', message: 'Published blog article not found.' },
          });
          return;
        }

        const langMeta = getBlogLanguage(normLang)!;
        res.setHeader(
          'Cache-Control',
          payload.isFallbackToSource
            ? 'public, max-age=15, s-maxage=30'
            : 'public, max-age=300, s-maxage=900, stale-while-revalidate=3600'
        );
        res.status(200).json({
          language: langMeta,
          ...payload,
        });
      } catch (err: any) {
        res.status(500).json({
          error: { code: 'LOCALIZED_ARTICLE_ERROR', message: 'Unable to load localized article.' },
        });
      }
    }
  );

  // ============================================================================
  // SCHEDULED CRON ENDPOINT (Vercel Cron / Background Batch Runner)
  // ============================================================================

  const handleCronBatch = async (_req: express.Request, res: express.Response) => {
    try {
      ensureTranslationCatalogSeeded();
      const result = await processTranslationBatch({
        limit: 2,
        timeBudgetMs: 42_000,
        getAiClient: deps.getAiClient,
      });
      if (result.succeeded > 0) {
        deps.onSitemapsRefresh?.();
      }
      res.status(200).json({ ok: true, ...result });
    } catch (err: any) {
      res.status(500).json({
        error: { code: 'CRON_BATCH_ERROR', message: 'Scheduled translation batch failed.' },
      });
    }
  };

  app.get('/api/cron/blog-translations', generalApiRateLimiter.getMiddleware(), cronAuthMiddleware, handleCronBatch);
  app.post('/api/cron/blog-translations', generalApiRateLimiter.getMiddleware(), cronAuthMiddleware, handleCronBatch);

  // ============================================================================
  // ADMIN MULTILINGUAL PUBLISHING DASHBOARD & PIPELINE CONTROL APIs
  // ============================================================================

  /**
   * GET /api/admin/blog/translations/dashboard
   */
  app.get(
    '/api/admin/blog/translations/dashboard',
    adminRateLimiter.getMiddleware(),
    adminAuthMiddleware,
    (_req, res) => {
      try {
        const stats = getTranslationDashboardStats(getTranslationWorkerStatus());
        res.status(200).json(stats);
      } catch (err: any) {
        res.status(500).json({
          error: { code: 'DASHBOARD_ERROR', message: 'Unable to load translation dashboard metrics.' },
        });
      }
    }
  );

  /**
   * GET /api/admin/blog/translations/article/:slug
   * Returns all 105 language statuses for a specific article.
   */
  app.get(
    '/api/admin/blog/translations/article/:slug',
    adminRateLimiter.getMiddleware(),
    adminAuthMiddleware,
    (req, res) => {
      try {
        const slug = String(req.params.slug || '').trim().toLowerCase();
        if (!isValidArticleSlug(slug)) {
          res.status(400).json({ error: { code: 'INVALID_SLUG', message: 'Invalid article slug.' } });
          return;
        }
        const matrix = getArticleTranslationMatrix(slug);
        if (!matrix) {
          res.status(404).json({ error: { code: 'ARTICLE_NOT_FOUND', message: 'Article not found.' } });
          return;
        }
        res.status(200).json(matrix);
      } catch (err: any) {
        res.status(500).json({
          error: { code: 'MATRIX_ERROR', message: 'Unable to load article translation matrix.' },
        });
      }
    }
  );

  /**
   * GET /api/admin/blog/translations/article/:slug/:lang
   * Inspect full stored translation record including validation report.
   */
  app.get(
    '/api/admin/blog/translations/article/:slug/:lang',
    adminRateLimiter.getMiddleware(),
    adminAuthMiddleware,
    (req, res) => {
      try {
        const slug = String(req.params.slug || '').trim().toLowerCase();
        const normLang = normalizeBlogLanguageCode(String(req.params.lang || ''));
        if (!isValidArticleSlug(slug) || !normLang) {
          res.status(400).json({
            error: { code: 'INVALID_PARAMS', message: 'Invalid article slug or language code.' },
          });
          return;
        }
        const record = readTranslationRecord(slug, normLang);
        if (!record) {
          res.status(404).json({
            error: { code: 'TRANSLATION_NOT_FOUND', message: 'Translation record not found.' },
          });
          return;
        }
        res.status(200).json(record);
      } catch (err: any) {
        res.status(500).json({
          error: { code: 'RECORD_READ_ERROR', message: 'Unable to read translation record.' },
        });
      }
    }
  );

  /**
   * POST /api/admin/blog/translations/queue-all
   * Idempotently ensures all published articles have jobs queued for all missing target languages.
   */
  app.post(
    '/api/admin/blog/translations/queue-all',
    adminRateLimiter.getMiddleware(),
    adminAuthMiddleware,
    (_req, res) => {
      try {
        const result = ensureTranslationCatalogSeeded();
        res.status(200).json({
          ok: true,
          ...result,
          totalLanguages: TOTAL_BLOG_LANGUAGES,
        });
      } catch (err: any) {
        res.status(500).json({
          error: { code: 'QUEUE_ALL_ERROR', message: 'Failed to queue missing translations.' },
        });
      }
    }
  );

  /**
   * POST /api/admin/blog/translations/article/:slug/translate
   * Queue specific language(s) or all 104 target languages for an article.
   * Optionally processes up to 2 jobs immediately if `processNow: true`.
   */
  app.post(
    '/api/admin/blog/translations/article/:slug/translate',
    adminRateLimiter.getMiddleware(),
    adminAuthMiddleware,
    async (req, res) => {
      try {
        const slug = String(req.params.slug || '').trim().toLowerCase();
        if (!isValidArticleSlug(slug)) {
          res.status(400).json({ error: { code: 'INVALID_SLUG', message: 'Invalid article slug.' } });
          return;
        }

        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const languageCodes = Array.isArray(body.languageCodes)
          ? body.languageCodes.map((c: unknown) => String(c || '').trim()).filter(Boolean)
          : undefined;
        const retranslate = Boolean(body.retranslate);
        const forceOverwriteApproved = Boolean(body.forceOverwriteApproved);
        const processNow = Boolean(body.processNow);

        const queueResult = queueArticleTranslations({
          articleId: slug,
          languageCodes,
          retranslate,
          forceOverwriteApproved,
          priorityBoost: true,
        });

        let batchResult = null;
        if (processNow && queueResult.queued.length > 0) {
          batchResult = await processTranslationBatch({
            limit: Math.min(2, queueResult.queued.length),
            articleId: slug,
            languageCodes: queueResult.queued.slice(0, 2),
            timeBudgetMs: 45_000,
            getAiClient: deps.getAiClient,
          });
          if (batchResult.succeeded > 0) {
            deps.onSitemapsRefresh?.();
          }
        }

        res.status(200).json({
          ok: true,
          articleId: slug,
          ...queueResult,
          batchResult,
        });
      } catch (err: any) {
        res.status(400).json({
          error: {
            code: 'QUEUE_ARTICLE_ERROR',
            message: err?.message || 'Unable to queue article translation.',
          },
        });
      }
    }
  );

  /**
   * POST /api/admin/blog/translations/retry-failed
   * Retries failed translation jobs (global or per-article) without touching completed translations.
   */
  app.post(
    '/api/admin/blog/translations/retry-failed',
    adminRateLimiter.getMiddleware(),
    adminAuthMiddleware,
    (req, res) => {
      try {
        const rawSlug =
          req.body && typeof req.body.articleId === 'string'
            ? req.body.articleId.trim().toLowerCase()
            : undefined;
        if (rawSlug && !isValidArticleSlug(rawSlug)) {
          res.status(400).json({ error: { code: 'INVALID_SLUG', message: 'Invalid article slug.' } });
          return;
        }
        const result = retryFailedTranslationJobs(rawSlug);
        res.status(200).json({ ok: true, ...result });
      } catch (err: any) {
        res.status(500).json({
          error: { code: 'RETRY_FAILED_ERROR', message: 'Unable to retry failed jobs.' },
        });
      }
    }
  );

  /**
   * POST /api/admin/blog/translations/process-batch
   * Runs a bounded batch (1..5 jobs) synchronously within serverless-safe timeout limits.
   */
  app.post(
    '/api/admin/blog/translations/process-batch',
    adminRateLimiter.getMiddleware(),
    adminAuthMiddleware,
    async (req, res) => {
      try {
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const limit =
          typeof body.limit === 'number' && Number.isFinite(body.limit)
            ? Math.max(1, Math.min(Math.floor(body.limit), 5))
            : 2;
        const articleId =
          typeof body.articleId === 'string' && body.articleId.trim()
            ? body.articleId.trim().toLowerCase()
            : undefined;
        if (articleId && !isValidArticleSlug(articleId)) {
          res.status(400).json({ error: { code: 'INVALID_SLUG', message: 'Invalid article slug.' } });
          return;
        }
        const languageCodes = Array.isArray(body.languageCodes)
          ? body.languageCodes.map((c: unknown) => String(c || '').trim()).filter(Boolean)
          : undefined;

        const result = await processTranslationBatch({
          limit,
          articleId,
          languageCodes,
          timeBudgetMs: 48_000,
          getAiClient: deps.getAiClient,
        });

        if (result.succeeded > 0) {
          deps.onSitemapsRefresh?.();
        }

        res.status(200).json({
          ok: true,
          ...result,
          workerStatus: getTranslationWorkerStatus(),
        });
      } catch (err: any) {
        res.status(500).json({
          error: {
            code: 'PROCESS_BATCH_ERROR',
            message: err?.message || 'Batch translation execution failed.',
          },
        });
      }
    }
  );

  /**
   * PATCH /api/admin/blog/translations/article/:slug/:lang
   * Approve, reject, publish, or unpublish a translation.
   */
  app.patch(
    '/api/admin/blog/translations/article/:slug/:lang',
    adminRateLimiter.getMiddleware(),
    adminAuthMiddleware,
    (req, res) => {
      try {
        const slug = String(req.params.slug || '').trim().toLowerCase();
        const normLang = normalizeBlogLanguageCode(String(req.params.lang || ''));
        if (!isValidArticleSlug(slug) || !normLang) {
          res.status(400).json({
            error: { code: 'INVALID_PARAMS', message: 'Invalid article slug or language code.' },
          });
          return;
        }

        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const allowedReviews = new Set(['unreviewed', 'approved', 'rejected']);
        const allowedPublish = new Set(['published', 'unpublished']);

        const reviewStatus =
          typeof body.reviewStatus === 'string' && allowedReviews.has(body.reviewStatus)
            ? (body.reviewStatus as 'unreviewed' | 'approved' | 'rejected')
            : undefined;
        const publishStatus =
          typeof body.publishStatus === 'string' && allowedPublish.has(body.publishStatus)
            ? (body.publishStatus as 'published' | 'unpublished')
            : undefined;

        if (!reviewStatus && !publishStatus) {
          res.status(400).json({
            error: {
              code: 'INVALID_PATCH',
              message: 'Provide reviewStatus (approved|rejected|unreviewed) or publishStatus (published|unpublished).',
            },
          });
          return;
        }

        const actor = String((req as any).adminActor || 'admin');
        const updated = updateTranslationGovernance(slug, normLang, {
          reviewStatus,
          publishStatus,
          actor,
        });

        if (!updated) {
          res.status(404).json({
            error: { code: 'TRANSLATION_NOT_FOUND', message: 'Translation record not found.' },
          });
          return;
        }

        deps.onSitemapsRefresh?.();
        res.status(200).json({ ok: true, record: updated });
      } catch (err: any) {
        res.status(400).json({
          error: {
            code: 'GOVERNANCE_UPDATE_ERROR',
            message: err?.message || 'Unable to update translation governance state.',
          },
        });
      }
    }
  );

  /**
   * POST /api/admin/blog/translations/worker
   * Start or pause the non-blocking background translation worker.
   */
  app.post(
    '/api/admin/blog/translations/worker',
    adminRateLimiter.getMiddleware(),
    adminAuthMiddleware,
    (req, res) => {
      const action = String(req.body?.action || '').trim().toLowerCase();
      if (action === 'start' || action === 'resume') {
        startBackgroundTranslationWorker();
      } else if (action === 'pause' || action === 'stop') {
        pauseBackgroundTranslationWorker();
      } else {
        res.status(400).json({
          error: { code: 'INVALID_ACTION', message: 'Action must be "start" or "pause".' },
        });
        return;
      }
      res.status(200).json({ ok: true, workerStatus: getTranslationWorkerStatus() });
    }
  );

  /**
   * POST /api/admin/blog/articles
   * Publishes a new blog article and automatically queues all 104 target languages.
   */
  app.post(
    '/api/admin/blog/articles',
    adminRateLimiter.getMiddleware(),
    adminAuthMiddleware,
    (req, res) => {
      try {
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const title = typeof body.title === 'string' ? body.title.trim() : '';
        const description = typeof body.description === 'string' ? body.description.trim() : '';
        const excerpt = typeof body.excerpt === 'string' ? body.excerpt.trim() : description;
        const category = typeof body.category === 'string' ? body.category.trim() : 'AI Architecture';

        if (title.length < 6 || title.length > 220) {
          res.status(400).json({
            error: { code: 'INVALID_TITLE', message: 'Article title must be 6 to 220 characters.' },
          });
          return;
        }
        if (description.length < 20 || description.length > 600) {
          res.status(400).json({
            error: {
              code: 'INVALID_DESCRIPTION',
              message: 'Article description must be 20 to 600 characters.',
            },
          });
          return;
        }

        let sections: BlogSection[] = [];
        if (Array.isArray(body.sections) && body.sections.length > 0) {
          sections = body.sections
            .slice(0, 30)
            .map((s: any, idx: number) => ({
              id:
                typeof s?.id === 'string' && /^[a-z0-9-]+$/.test(s.id)
                  ? s.id
                  : `section-${idx + 1}`,
              heading: String(s?.heading || `Section ${idx + 1}`).slice(0, 200),
              level: s?.level === 3 ? 3 : 2,
              blocks: Array.isArray(s?.blocks)
                ? s.blocks
                    .slice(0, 30)
                    .filter((b: any) => b && typeof b.type === 'string')
                : [{ type: 'paragraph', text: String(s?.body || '') }],
            }))
            .filter((s: BlogSection) => s.blocks.length > 0);
        } else if (typeof body.body === 'string' && body.body.trim().length >= 40) {
          const paragraphs = body.body
            .trim()
            .split(/\n{2,}/)
            .map((p: string) => p.trim())
            .filter(Boolean);
          sections = [
            {
              id: 'overview',
              heading: 'Technical Overview',
              level: 2,
              blocks: paragraphs.map((text: string) => ({ type: 'paragraph' as const, text })),
            },
          ];
        }

        if (sections.length === 0) {
          res.status(400).json({
            error: {
              code: 'INVALID_CONTENT',
              message: 'Provide at least one article section or body paragraph (min 40 chars).',
            },
          });
          return;
        }

        const published = publishNewBlogArticle({
          title,
          slug: typeof body.slug === 'string' && body.slug.trim() ? body.slug.trim().toLowerCase() : undefined,
          seoTitle: typeof body.seoTitle === 'string' ? body.seoTitle.trim() : undefined,
          description,
          excerpt,
          category,
          series: typeof body.series === 'string' ? body.series.trim() : undefined,
          sourceLanguage: typeof body.sourceLanguage === 'string' ? body.sourceLanguage : DEFAULT_BLOG_LANGUAGE,
          keyTakeaways: Array.isArray(body.keyTakeaways)
            ? body.keyTakeaways.map((k: unknown) => String(k || '').trim()).filter(Boolean)
            : undefined,
          sections,
          faqs: Array.isArray(body.faqs)
            ? body.faqs
                .filter((f: any) => f?.question && f?.answer)
                .map((f: any) => ({
                  question: String(f.question).trim(),
                  answer: String(f.answer).trim(),
                }))
            : undefined,
        });

        deps.onSitemapsRefresh?.();

        res.status(201).json({
          ok: true,
          article: published.article,
          queuedLanguages: published.queuedLanguages,
          totalLanguages: TOTAL_BLOG_LANGUAGES,
        });
      } catch (err: any) {
        res.status(400).json({
          error: {
            code: 'ARTICLE_PUBLISH_ERROR',
            message: err?.message || 'Unable to publish new article.',
          },
        });
      }
    }
  );
}
