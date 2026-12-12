import type express from 'express';
import fs from 'fs';
import path from 'path';
import type { AiInformationSectionKey } from '../../types/aiKnowledge';
import { SITE_URL } from '../../config/siteConfig';
import {
  adminAuthMiddleware,
  adminRateLimiter,
  cronAuthMiddleware,
  generalApiRateLimiter,
  publicApiRateLimiter,
} from '../security';
import {
  getGroqModelDatasets,
  getOpenRouterFreeDatasets,
  hydrateKnowledgeStoreFromRedis,
  loadKnowledgeDatabase,
  registerKnowledgeMutationListener,
  runKnowledgeIntegrityCheck,
  upsertAchievementAdmin,
  upsertAnnouncementAdmin,
  upsertFaqAdmin,
  upsertModelAdmin,
  upsertProductAdmin,
  upsertProviderAdmin,
} from './knowledgeStore';
import {
  startKnowledgeSyncScheduler,
  syncAllProviderCatalogs,
  syncGeminiVerification,
  syncGroqCatalog,
  syncOpenRouterFreeCatalog,
} from './modelIntelligenceService';
import {
  AI_INFORMATION_SECTIONS,
  buildAiInformationJsonPayload,
  renderAiInformationHtml,
  writePublicLlmsFiles,
} from './discoveryRenderer';

export interface KnowledgeRouteDeps {
  onSitemapsRefresh?: () => void;
  disableBackgroundScheduler?: boolean;
}

const VALID_SECTION_SET = new Set<string>(AI_INFORMATION_SECTIONS.map((s) => s.key));

function resolveSectionKey(rawParam?: string): AiInformationSectionKey | null {
  if (!rawParam) return 'hub';
  const cleaned = rawParam.trim().toLowerCase().replace(/\.json$/i, '');
  if (!cleaned) return 'hub';
  return VALID_SECTION_SET.has(cleaned) ? (cleaned as AiInformationSectionKey) : null;
}

function wantsJsonResponse(req: express.Request): boolean {
  const pathLower = (req.path || '').toLowerCase();
  if (pathLower.endsWith('.json')) return true;
  if (typeof req.query.format === 'string' && req.query.format.toLowerCase() === 'json') {
    return true;
  }
  const accept = (req.headers.accept || '').toLowerCase();
  if (accept.includes('application/json') && !accept.includes('text/html')) {
    return true;
  }
  return false;
}

function refreshDiscoveryArtifacts(onSitemapsRefresh?: () => void): void {
  try {
    const rootDir = process.cwd();
    const distDir = path.resolve(rootDir, 'dist');
    writePublicLlmsFiles(rootDir, fs.existsSync(distDir) ? distDir : undefined);
  } catch (err) {
    // Non-fatal in read-only serverless environments
    console.warn('[KnowledgeRoutes] Static llms.txt write skipped:', err);
  }
  if (onSitemapsRefresh) {
    try {
      onSitemapsRefresh();
    } catch (err) {
      console.warn('[KnowledgeRoutes] Sitemap refresh callback skipped:', err);
    }
  }
}

export function registerKnowledgeInfrastructureRoutes(
  app: express.Express,
  deps: KnowledgeRouteDeps = {}
): void {
  // Hydrate persistent Upstash Redis snapshot if configured
  hydrateKnowledgeStoreFromRedis()
    .catch(() => {})
    .finally(() => {
      refreshDiscoveryArtifacts(deps.onSitemapsRefresh);
    });

  // Automatically regenerate /llms.txt, /llms-full.txt, and sitemaps on approved knowledge changes
  registerKnowledgeMutationListener(() => {
    refreshDiscoveryArtifacts(deps.onSitemapsRefresh);
  });

  if (!deps.disableBackgroundScheduler) {
    startKnowledgeSyncScheduler();
  }

  // ==========================================================================
  // 1. PUBLIC READ-ONLY AI DISCOVERY & KNOWLEDGE ENDPOINTS (GEO + AEO)
  // ==========================================================================

  app.get(['/ai-information', '/ai-information/:section'], publicApiRateLimiter, (req, res) => {
    const sectionKey = resolveSectionKey(
      typeof req.params.section === 'string' ? req.params.section : undefined
    );
    if (!sectionKey) {
      res.status(404).type('text/plain; charset=utf-8').send('AI Information section not found.');
      return;
    }

    res.setHeader(
      'Cache-Control',
      'public, max-age=300, s-maxage=900, stale-while-revalidate=3600'
    );
    res.setHeader('X-Robots-Tag', 'noindex, follow');

    if (wantsJsonResponse(req)) {
      const payload = buildAiInformationJsonPayload(sectionKey);
      res.status(200).json(payload);
      return;
    }

    const html = renderAiInformationHtml(sectionKey);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.status(200).send(html);
  });

  app.get(['/api/ai-information', '/api/ai-information/:section'], publicApiRateLimiter, (req, res) => {
    const sectionKey = resolveSectionKey(
      typeof req.params.section === 'string' ? req.params.section : undefined
    );
    if (!sectionKey) {
      res.status(404).json({
        error: {
          code: 'AI_INFORMATION_SECTION_NOT_FOUND',
          message: 'Unknown AI information section requested.',
        },
      });
      return;
    }

    const payload = buildAiInformationJsonPayload(sectionKey);
    res.setHeader(
      'Cache-Control',
      'public, max-age=300, s-maxage=900, stale-while-revalidate=3600'
    );
    res.setHeader('X-Robots-Tag', 'index, follow');
    res.status(200).json(payload);
  });

  app.get('/api/knowledge/models', publicApiRateLimiter, (_req, res) => {
    const payload = buildAiInformationJsonPayload('models');
    const rawModels = Array.isArray((payload.data as { integratedModels?: unknown[] })?.integratedModels)
      ? ((payload.data as { integratedModels: Array<Record<string, unknown>> }).integratedModels)
      : [];
    // Only expose models strictly integrated and enabled in VIZRA routing
    const integratedOnly = rawModels.filter((m) => Boolean(m.isIntegratedInVizra));
    res.setHeader(
      'Cache-Control',
      'public, max-age=300, s-maxage=900, stale-while-revalidate=3600'
    );
    res.setHeader('X-Robots-Tag', 'index, follow');
    res.status(200).json({
      integratedOnly: true,
      generatedAt: payload.generatedAt,
      lastSyncAt: payload.lastSyncAt,
      count: integratedOnly.length,
      models: integratedOnly,
    });
  });

  // ==========================================================================
  // 2. AUTOMATED SCHEDULED CRON SYNCHRONIZATION (Vercel Cron / Secret Protected)
  // ==========================================================================

  app.all(
    '/api/cron/ai-intelligence-sync',
    generalApiRateLimiter.getMiddleware(),
    cronAuthMiddleware,
    async (_req, res) => {
    try {
      await hydrateKnowledgeStoreFromRedis().catch(() => {});
      const syncResult = await syncAllProviderCatalogs('scheduled_cron');
      refreshDiscoveryArtifacts(deps.onSitemapsRefresh);
      res.status(200).json({
        ok: true,
        alreadyRunning: Boolean(syncResult.alreadyRunning),
        syncedAt: new Date().toISOString(),
        openrouter: syncResult.openrouter,
        groq: syncResult.groq,
        gemini: syncResult.gemini,
        integrityCheck: syncResult.integrityCheck,
      });
    } catch (err: any) {
      res.status(500).json({
        error: {
          code: 'AI_KNOWLEDGE_CRON_SYNC_FAILED',
          message: err?.message || 'Scheduled AI intelligence sync failed.',
        },
      });
    }
    }
  );

  // ==========================================================================
  // 3. ADMIN-ONLY KNOWLEDGE MANAGEMENT SYSTEM (/api/admin/knowledge/*)
  // ==========================================================================

  app.get('/api/admin/knowledge/dashboard', adminRateLimiter.getMiddleware(), adminAuthMiddleware, async (_req, res) => {
    await hydrateKnowledgeStoreFromRedis().catch(() => {});
    const db = loadKnowledgeDatabase();
    const openrouterDatasets = getOpenRouterFreeDatasets(true);
    const groqDatasets = getGroqModelDatasets(true);
    const integrity = runKnowledgeIntegrityCheck();

    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({
      database: db,
      openrouterDatasets,
      groqDatasets,
      integrity,
      publicSections: AI_INFORMATION_SECTIONS,
    });
  });

  app.post('/api/admin/knowledge/achievements', adminRateLimiter.getMiddleware(), adminAuthMiddleware, (req, res) => {
    const body = req.body || {};
    if (typeof body.title !== 'string' || !body.title.trim() || typeof body.summary !== 'string' || !body.summary.trim()) {
      res.status(400).json({
        error: { code: 'INVALID_ACHIEVEMENT_INPUT', message: 'Achievement title and summary are required.' },
      });
      return;
    }

    const record = upsertAchievementAdmin({
      id: typeof body.id === 'string' ? body.id : undefined,
      title: body.title,
      category: body.category || 'platform_growth',
      date: typeof body.date === 'string' ? body.date : new Date().toISOString().slice(0, 10),
      timingContext: typeof body.timingContext === 'string' ? body.timingContext : undefined,
      summary: body.summary,
      metrics: body.metrics && typeof body.metrics === 'object' ? body.metrics : undefined,
      source: typeof body.source === 'string' && body.source.trim() ? body.source : 'VIZRA Internal Analytics',
      evidenceUrl: typeof body.evidenceUrl === 'string' ? body.evidenceUrl : undefined,
      verificationStatus: body.verificationStatus || 'reported_internal',
      publicationStatus: body.publicationStatus || 'pending_approval',
      approvedBy: typeof body.approvedBy === 'string' ? body.approvedBy : (req as any).adminActor,
      withdrawalReason: typeof body.withdrawalReason === 'string' ? body.withdrawalReason : undefined,
    });

    res.status(200).json({ ok: true, achievement: record });
  });

  app.post('/api/admin/knowledge/products', adminRateLimiter.getMiddleware(), adminAuthMiddleware, (req, res) => {
    const body = req.body || {};
    if (typeof body.name !== 'string' || !body.name.trim() || typeof body.description !== 'string' || !body.description.trim()) {
      res.status(400).json({
        error: { code: 'INVALID_PRODUCT_INPUT', message: 'Product name and description are required.' },
      });
      return;
    }

    const record = upsertProductAdmin({
      id: typeof body.id === 'string' ? body.id : undefined,
      name: body.name,
      tagline: typeof body.tagline === 'string' ? body.tagline : undefined,
      description: body.description,
      purpose: typeof body.purpose === 'string' ? body.purpose : body.description,
      features: Array.isArray(body.features) ? body.features : undefined,
      technology: Array.isArray(body.technology) ? body.technology : undefined,
      availability: body.availability || 'in_development',
      availabilityDisclosure:
        typeof body.availabilityDisclosure === 'string' ? body.availabilityDisclosure : undefined,
      releaseDate: body.releaseDate !== undefined ? body.releaseDate : undefined,
      latestUpdates: Array.isArray(body.latestUpdates) ? body.latestUpdates : undefined,
      canonicalUrl: typeof body.canonicalUrl === 'string' ? body.canonicalUrl : undefined,
      source: typeof body.source === 'string' && body.source.trim() ? body.source : 'VIZRA Product Architecture',
      verificationStatus: body.verificationStatus || 'verified',
      publicationStatus: body.publicationStatus || 'pending_approval',
      approvedBy: typeof body.approvedBy === 'string' ? body.approvedBy : (req as any).adminActor,
    });

    res.status(200).json({ ok: true, product: record });
  });

  app.post('/api/admin/knowledge/announcements', adminRateLimiter.getMiddleware(), adminAuthMiddleware, (req, res) => {
    const body = req.body || {};
    if (typeof body.headline !== 'string' || !body.headline.trim() || typeof body.summary !== 'string' || !body.summary.trim()) {
      res.status(400).json({
        error: { code: 'INVALID_ANNOUNCEMENT_INPUT', message: 'Announcement headline and summary are required.' },
      });
      return;
    }

    const record = upsertAnnouncementAdmin({
      id: typeof body.id === 'string' ? body.id : undefined,
      date: typeof body.date === 'string' ? body.date : undefined,
      headline: body.headline,
      summary: body.summary,
      category: body.category || 'company_announcement',
      source: typeof body.source === 'string' && body.source.trim() ? body.source : 'VIZRA Official Communications',
      evidenceUrl: typeof body.evidenceUrl === 'string' ? body.evidenceUrl : undefined,
      verificationStatus: body.verificationStatus || 'verified',
      publicationStatus: body.publicationStatus || 'pending_approval',
      approvedBy: typeof body.approvedBy === 'string' ? body.approvedBy : (req as any).adminActor,
    });

    res.status(200).json({ ok: true, announcement: record });
  });

  app.post('/api/admin/knowledge/providers', adminRateLimiter.getMiddleware(), adminAuthMiddleware, (req, res) => {
    const body = req.body || {};
    if (typeof body.providerId !== 'string' || !body.providerId.trim() || typeof body.displayName !== 'string' || !body.displayName.trim()) {
      res.status(400).json({
        error: { code: 'INVALID_PROVIDER_INPUT', message: 'providerId and displayName are required.' },
      });
      return;
    }

    const provider = upsertProviderAdmin({
      providerId: body.providerId,
      displayName: body.displayName,
      vendorName: typeof body.vendorName === 'string' && body.vendorName.trim() ? body.vendorName : body.displayName,
      officialWebsite: typeof body.officialWebsite === 'string' ? body.officialWebsite : `${SITE_URL}/`,
      officialCatalogEndpoint:
        typeof body.officialCatalogEndpoint === 'string' ? body.officialCatalogEndpoint : undefined,
      integrationRole: typeof body.integrationRole === 'string' ? body.integrationRole : 'AI inference provider',
      notes: typeof body.notes === 'string' ? body.notes : undefined,
    });

    res.status(200).json({ ok: true, provider });
  });

  app.post('/api/admin/knowledge/models', adminRateLimiter.getMiddleware(), adminAuthMiddleware, (req, res) => {
    const body = req.body || {};
    if (
      typeof body.providerId !== 'string' ||
      !body.providerId.trim() ||
      typeof body.exactModelId !== 'string' ||
      !body.exactModelId.trim() ||
      typeof body.modelName !== 'string' ||
      !body.modelName.trim()
    ) {
      res.status(400).json({
        error: {
          code: 'INVALID_MODEL_INPUT',
          message: 'providerId, exactModelId, and modelName are required.',
        },
      });
      return;
    }

    const record = upsertModelAdmin({
      providerId: body.providerId,
      exactModelId: body.exactModelId,
      modelName: body.modelName,
      upstreamCreator: typeof body.upstreamCreator === 'string' ? body.upstreamCreator : undefined,
      description:
        typeof body.description === 'string' && body.description.trim()
          ? body.description
          : `${body.modelName} tracked in VIZRA AI model registry.`,
      capabilities: Array.isArray(body.capabilities) ? body.capabilities : undefined,
      supportedModalities: Array.isArray(body.supportedModalities) ? body.supportedModalities : undefined,
      contextWindow: typeof body.contextWindow === 'number' ? body.contextWindow : undefined,
      pricingCategory: body.pricingCategory || 'free',
      usageRestrictions: typeof body.usageRestrictions === 'string' ? body.usageRestrictions : undefined,
      availabilityStatus: body.availabilityStatus || 'limited_rate',
      integrationStatus: body.integrationStatus || 'catalog_only_pending_review',
      isIntegratedInVizra: Boolean(body.isIntegratedInVizra),
      officialSource:
        typeof body.officialSource === 'string' && body.officialSource.trim()
          ? body.officialSource
          : `${SITE_URL}/ai-information/models`,
      publicationStatus: body.publicationStatus || 'approved_published',
      deprecationReason: typeof body.deprecationReason === 'string' ? body.deprecationReason : undefined,
      replacementModelId: typeof body.replacementModelId === 'string' ? body.replacementModelId : undefined,
    });

    res.status(200).json({ ok: true, model: record });
  });

  app.post('/api/admin/knowledge/faqs', adminRateLimiter.getMiddleware(), adminAuthMiddleware, (req, res) => {
    const body = req.body || {};
    if (typeof body.question !== 'string' || !body.question.trim() || typeof body.answer !== 'string' || !body.answer.trim()) {
      res.status(400).json({
        error: { code: 'INVALID_FAQ_INPUT', message: 'FAQ question and answer are required.' },
      });
      return;
    }

    const faq = upsertFaqAdmin({
      id: typeof body.id === 'string' ? body.id : undefined,
      category: body.category || 'company',
      question: body.question,
      answer: body.answer,
      sources: Array.isArray(body.sources) ? body.sources : undefined,
      verificationStatus: body.verificationStatus || 'verified',
      publicationStatus: body.publicationStatus || 'approved_published',
    });

    res.status(200).json({ ok: true, faq });
  });

  app.post('/api/admin/knowledge/sync', adminRateLimiter.getMiddleware(), adminAuthMiddleware, async (req, res) => {
    try {
      const target = typeof req.body?.provider === 'string' ? req.body.provider.toLowerCase() : 'all';
      let result: unknown;

      if (target === 'openrouter') {
        result = await syncOpenRouterFreeCatalog('admin_manual');
      } else if (target === 'groq') {
        result = await syncGroqCatalog('admin_manual');
      } else if (target === 'gemini') {
        result = await syncGeminiVerification('admin_manual');
      } else {
        result = await syncAllProviderCatalogs('admin_manual');
      }

      refreshDiscoveryArtifacts(deps.onSitemapsRefresh);
      res.status(200).json({ ok: true, target, result });
    } catch (err: any) {
      res.status(500).json({
        error: {
          code: 'KNOWLEDGE_SYNC_ERROR',
          message: err?.message || 'Unable to complete AI model catalog synchronization.',
        },
      });
    }
  });

  app.post('/api/admin/knowledge/integrity-check', adminRateLimiter.getMiddleware(), adminAuthMiddleware, (_req, res) => {
    const report = runKnowledgeIntegrityCheck();
    refreshDiscoveryArtifacts(deps.onSitemapsRefresh);
    res.status(200).json({ ok: true, report });
  });
}
