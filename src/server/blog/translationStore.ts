import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { getPublishedBlogPosts } from '../../data/blogPosts';
import type { BlogPost, BlogSection } from '../../data/blog/types';
import {
  BLOG_LANGUAGES,
  DEFAULT_BLOG_LANGUAGE,
  TOTAL_BLOG_LANGUAGES,
  getBlogLanguage,
  getLocalizedBlogPath,
  getTargetTranslationLanguages,
  normalizeBlogLanguageCode,
} from '../../data/blogLanguages';
import type {
  ArticleLocalizationSummary,
  AvailableLanguageLink,
  BlogTranslationJob,
  BlogTranslationRecord,
  LocalizedBlogArticleResponse,
  LocalizedBlogSummaryItem,
  TranslationDashboardStats,
  TranslationPublishStatus,
  TranslationReviewStatus,
  TranslationStatus,
} from '../../types/blogTranslation';
import {
  isUpstashRedisConfigured,
  upstashGetJson,
  upstashSetJson,
} from '../redisStore';

const SLUG_REGEX = /^[a-z0-9][a-z0-9-]{1,140}$/;

interface CatalogIndexEntry {
  articleId: string;
  languageCode: string;
  sourceLanguage: string;
  translatedTitle: string;
  translatedExcerpt: string;
  translatedCategory: string;
  translatedSeries: string;
  translatedSeoTitle: string;
  translatedDescription: string;
  translatedFeaturedImageAlt: string;
  translationStatus: TranslationStatus;
  reviewStatus: TranslationReviewStatus;
  publishStatus: TranslationPublishStatus;
  provider: string;
  model: string;
  version: number;
  sourceHash: string;
  qualityScore: number | null;
  validationIssuesCount: number;
  retryCount: number;
  lastError: string | null;
  lastUpdated: string;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
}

interface CatalogIndexFile {
  schemaVersion: number;
  updatedAt: string;
  entries: Record<string, Record<string, CatalogIndexEntry>>;
}

interface JobsFile {
  schemaVersion: number;
  updatedAt: string;
  jobs: BlogTranslationJob[];
}

interface DynamicArticlesFile {
  schemaVersion: number;
  updatedAt: string;
  articles: Array<BlogPost & { sourceLanguage?: string }>;
}

const REDIS_INDEX_KEY = 'vizra:blog:translations:index:v1';
const REDIS_JOBS_KEY = 'vizra:blog:translations:jobs:v1';
const REDIS_DYNAMIC_ARTICLES_KEY = 'vizra:blog:translations:dynamic_articles:v1';

// In-memory LRU cache for full translation records (O(1) hot path)
const RECORD_CACHE_MAX = 250;
const recordLruCache = new Map<string, BlogTranslationRecord>();

let resolvedBaseDir: string | null = null;
let catalogIndexCache: CatalogIndexFile | null = null;
let jobsCache: JobsFile | null = null;
let dynamicArticlesCache: DynamicArticlesFile | null = null;
let seededOnce = false;

let onCatalogMutatedCallback: (() => void) | null = null;

export function registerCatalogMutationListener(cb: () => void): void {
  onCatalogMutatedCallback = cb;
}

function notifyCatalogMutated(): void {
  try {
    onCatalogMutatedCallback?.();
  } catch (err) {
    console.warn('[BlogTranslationStore] Mutation listener error:', err);
  }
}

export function isValidArticleSlug(slug: string): boolean {
  return typeof slug === 'string' && SLUG_REGEX.test(slug);
}

function getStorageBaseDir(): string {
  if (resolvedBaseDir) return resolvedBaseDir;
  const primary = path.resolve(process.cwd(), 'data', 'blog_translations');
  try {
    fs.mkdirSync(path.join(primary, 'articles'), { recursive: true });
    const probe = path.join(primary, '.write_probe');
    fs.writeFileSync(probe, 'ok', 'utf-8');
    fs.unlinkSync(probe);
    resolvedBaseDir = primary;
    return primary;
  } catch {
    const fallback = path.resolve(os.tmpdir(), 'vizra_blog_translations');
    fs.mkdirSync(path.join(fallback, 'articles'), { recursive: true });
    resolvedBaseDir = fallback;
    return fallback;
  }
}

function assertConfinedPath(baseDir: string, targetPath: string): string {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(targetPath);
  if (
    resolvedTarget !== resolvedBase &&
    !resolvedTarget.startsWith(`${resolvedBase}${path.sep}`)
  ) {
    throw new Error('Path traversal attempt blocked');
  }
  return resolvedTarget;
}

function getArticleRecordFilePath(articleId: string, languageCode: string): string {
  if (!isValidArticleSlug(articleId)) {
    throw new Error('Invalid article slug');
  }
  const normLang = normalizeBlogLanguageCode(languageCode);
  if (!normLang) {
    throw new Error('Unsupported language code');
  }
  const baseDir = getStorageBaseDir();
  const articlesRoot = path.join(baseDir, 'articles');
  const articleDir = assertConfinedPath(articlesRoot, path.join(articlesRoot, articleId));
  return assertConfinedPath(articleDir, path.join(articleDir, `${normLang}.json`));
}

function atomicWriteJson(filePath: string, data: unknown): void {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

function readJsonFileSafe<T>(filePath: string): T | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function cacheKey(articleId: string, languageCode: string): string {
  return `${articleId}::${languageCode}`;
}

function setLruRecord(record: BlogTranslationRecord): void {
  const key = cacheKey(record.articleId, record.languageCode);
  if (recordLruCache.has(key)) {
    recordLruCache.delete(key);
  } else if (recordLruCache.size >= RECORD_CACHE_MAX) {
    const oldestKey = recordLruCache.keys().next().value;
    if (oldestKey) recordLruCache.delete(oldestKey);
  }
  recordLruCache.set(key, record);
}

function getLruRecord(articleId: string, languageCode: string): BlogTranslationRecord | null {
  const key = cacheKey(articleId, languageCode);
  const hit = recordLruCache.get(key);
  if (!hit) return null;
  // Refresh LRU recency
  recordLruCache.delete(key);
  recordLruCache.set(key, hit);
  return hit;
}

export function computeArticleSourceHash(post: BlogPost): string {
  const canonical = JSON.stringify({
    title: post.title,
    seoTitle: post.seoTitle,
    description: post.description,
    excerpt: post.excerpt,
    category: post.category,
    series: post.series,
    featuredImageAlt: post.featuredImageAlt,
    featuredImageCaption: post.featuredImageCaption,
    keyTakeaways: post.keyTakeaways,
    sections: post.sections,
    faqs: post.faqs,
    internalLinks: post.internalLinks,
  });
  return crypto.createHash('sha256').update(canonical).digest('hex').slice(0, 16);
}

function loadDynamicArticlesFile(): DynamicArticlesFile {
  if (dynamicArticlesCache) return dynamicArticlesCache;
  const filePath = path.join(getStorageBaseDir(), 'dynamic_articles.json');
  const loaded = readJsonFileSafe<DynamicArticlesFile>(filePath);
  if (loaded && Array.isArray(loaded.articles)) {
    dynamicArticlesCache = loaded;
    return loaded;
  }
  dynamicArticlesCache = {
    schemaVersion: 1,
    updatedAt: new Date().toISOString(),
    articles: [],
  };
  return dynamicArticlesCache;
}

function persistDynamicArticlesFile(): void {
  if (!dynamicArticlesCache) return;
  dynamicArticlesCache.updatedAt = new Date().toISOString();
  const filePath = path.join(getStorageBaseDir(), 'dynamic_articles.json');
  atomicWriteJson(filePath, dynamicArticlesCache);
  if (isUpstashRedisConfigured()) {
    upstashSetJson(REDIS_DYNAMIC_ARTICLES_KEY, dynamicArticlesCache, 86400 * 30).catch(() => {});
  }
}

function loadCatalogIndex(): CatalogIndexFile {
  if (catalogIndexCache) return catalogIndexCache;
  const filePath = path.join(getStorageBaseDir(), 'index.json');
  const loaded = readJsonFileSafe<CatalogIndexFile>(filePath);
  if (loaded && loaded.entries && typeof loaded.entries === 'object') {
    catalogIndexCache = loaded;
    return loaded;
  }
  catalogIndexCache = {
    schemaVersion: 1,
    updatedAt: new Date().toISOString(),
    entries: {},
  };
  return catalogIndexCache;
}

function persistCatalogIndex(): void {
  if (!catalogIndexCache) return;
  catalogIndexCache.updatedAt = new Date().toISOString();
  const filePath = path.join(getStorageBaseDir(), 'index.json');
  atomicWriteJson(filePath, catalogIndexCache);
  if (isUpstashRedisConfigured()) {
    upstashSetJson(REDIS_INDEX_KEY, catalogIndexCache, 86400 * 30).catch(() => {});
  }
}

function loadJobsFile(): JobsFile {
  if (jobsCache) return jobsCache;
  const filePath = path.join(getStorageBaseDir(), 'jobs.json');
  const loaded = readJsonFileSafe<JobsFile>(filePath);
  if (loaded && Array.isArray(loaded.jobs)) {
    jobsCache = loaded;
    return loaded;
  }
  jobsCache = {
    schemaVersion: 1,
    updatedAt: new Date().toISOString(),
    jobs: [],
  };
  return jobsCache;
}

function persistJobsFile(): void {
  if (!jobsCache) return;
  jobsCache.updatedAt = new Date().toISOString();
  const filePath = path.join(getStorageBaseDir(), 'jobs.json');
  atomicWriteJson(filePath, jobsCache);
  if (isUpstashRedisConfigured()) {
    upstashSetJson(REDIS_JOBS_KEY, jobsCache, 86400 * 30).catch(() => {});
  }
}

/**
 * Hydrates from Upstash Redis on cold serverless boot when local disk is empty.
 */
export async function hydrateTranslationStoreFromRedis(): Promise<void> {
  if (!isUpstashRedisConfigured()) return;
  try {
    const [remoteIndex, remoteJobs, remoteDynamic] = await Promise.all([
      upstashGetJson<CatalogIndexFile>(REDIS_INDEX_KEY),
      upstashGetJson<JobsFile>(REDIS_JOBS_KEY),
      upstashGetJson<DynamicArticlesFile>(REDIS_DYNAMIC_ARTICLES_KEY),
    ]);
    if (remoteDynamic?.articles?.length && loadDynamicArticlesFile().articles.length === 0) {
      dynamicArticlesCache = remoteDynamic;
    }
    if (remoteIndex?.entries && Object.keys(loadCatalogIndex().entries).length === 0) {
      catalogIndexCache = remoteIndex;
    }
    if (remoteJobs?.jobs?.length && loadJobsFile().jobs.length === 0) {
      jobsCache = remoteJobs;
    }
  } catch (err) {
    console.warn('[BlogTranslationStore] Redis hydration skipped:', err);
  }
}

/**
 * Returns all published blog posts (the 30 static monographs + any dynamically published articles).
 */
export function getAllPublishedBlogPosts(): Array<BlogPost & { sourceLanguage?: string }> {
  const staticPosts = getPublishedBlogPosts();
  const dynamic = loadDynamicArticlesFile().articles.filter((a) => a.status === 'published');
  const bySlug = new Map<string, BlogPost & { sourceLanguage?: string }>();
  for (const post of staticPosts) {
    bySlug.set(post.slug, { ...post, sourceLanguage: DEFAULT_BLOG_LANGUAGE });
  }
  for (const post of dynamic) {
    bySlug.set(post.slug, {
      ...post,
      sourceLanguage: normalizeBlogLanguageCode(post.sourceLanguage) || DEFAULT_BLOG_LANGUAGE,
    });
  }
  return Array.from(bySlug.values()).sort((a, b) => a.number - b.number);
}

export function getPublishedBlogPostBySlug(
  slug: string
): (BlogPost & { sourceLanguage?: string }) | undefined {
  if (!isValidArticleSlug(slug)) return undefined;
  return getAllPublishedBlogPosts().find((p) => p.slug === slug);
}

function buildSourceIndexEntry(
  post: BlogPost,
  sourceLanguage: string,
  sourceHash: string,
  nowIso: string
): CatalogIndexEntry {
  return {
    articleId: post.slug,
    languageCode: sourceLanguage,
    sourceLanguage,
    translatedTitle: post.title,
    translatedExcerpt: post.excerpt,
    translatedCategory: post.category,
    translatedSeries: post.series,
    translatedSeoTitle: post.seoTitle,
    translatedDescription: post.description,
    translatedFeaturedImageAlt: post.featuredImageAlt,
    translationStatus: 'completed',
    reviewStatus: 'approved',
    publishStatus: 'published',
    provider: 'source',
    model: 'editorial-source',
    version: 1,
    sourceHash,
    qualityScore: 100,
    validationIssuesCount: 0,
    retryCount: 0,
    lastError: null,
    lastUpdated: post.updatedAt || post.publishedAt || nowIso,
    reviewedBy: 'VIZRA Editorial Board',
    reviewedAt: post.updatedAt || post.publishedAt || nowIso,
  };
}

function buildPendingIndexEntry(
  post: BlogPost,
  languageCode: string,
  sourceLanguage: string,
  sourceHash: string,
  nowIso: string
): CatalogIndexEntry {
  return {
    articleId: post.slug,
    languageCode,
    sourceLanguage,
    translatedTitle: '',
    translatedExcerpt: '',
    translatedCategory: '',
    translatedSeries: '',
    translatedSeoTitle: '',
    translatedDescription: '',
    translatedFeaturedImageAlt: '',
    translationStatus: 'pending',
    reviewStatus: 'unreviewed',
    publishStatus: 'unpublished',
    provider: '',
    model: '',
    version: 0,
    sourceHash,
    qualityScore: null,
    validationIssuesCount: 0,
    retryCount: 0,
    lastError: null,
    lastUpdated: nowIso,
  };
}

/**
 * Ensures every published article has its source entry + 104 target language slots
 * and queued background translation jobs (idempotent — never duplicates completed entries).
 */
export function ensureTranslationCatalogSeeded(): {
  articlesCount: number;
  newlyQueuedJobs: number;
} {
  const posts = getAllPublishedBlogPosts();
  const index = loadCatalogIndex();
  const jobsData = loadJobsFile();
  const nowIso = new Date().toISOString();

  // Build O(1) lookup for active/queued jobs
  const existingJobMap = new Map<string, BlogTranslationJob>();
  for (const job of jobsData.jobs) {
    existingJobMap.set(cacheKey(job.articleId, job.languageCode), job);
  }

  let indexDirty = false;
  let jobsDirty = false;
  let newlyQueuedJobs = 0;

  for (const post of posts) {
    const sourceLang = normalizeBlogLanguageCode(post.sourceLanguage) || DEFAULT_BLOG_LANGUAGE;
    const sourceHash = computeArticleSourceHash(post);

    if (!index.entries[post.slug]) {
      index.entries[post.slug] = {};
      indexDirty = true;
    }
    const articleMap = index.entries[post.slug];

    // Ensure source language entry exists and stays synced with current sourceHash
    const existingSource = articleMap[sourceLang];
    if (!existingSource || existingSource.sourceHash !== sourceHash) {
      articleMap[sourceLang] = buildSourceIndexEntry(post, sourceLang, sourceHash, nowIso);
      indexDirty = true;
    }

    // Ensure all 104 target languages exist in index + have jobs if not completed
    const targets = getTargetTranslationLanguages(sourceLang);
    for (const lang of targets) {
      const existingEntry = articleMap[lang.code];
      if (!existingEntry) {
        articleMap[lang.code] = buildPendingIndexEntry(
          post,
          lang.code,
          sourceLang,
          sourceHash,
          nowIso
        );
        indexDirty = true;
      }

      const entry = articleMap[lang.code];
      const key = cacheKey(post.slug, lang.code);
      const existingJob = existingJobMap.get(key);

      // Recover stale 'processing' locks older than 5 minutes
      if (
        existingJob &&
        existingJob.status === 'processing' &&
        existingJob.lockedAt &&
        Date.now() - new Date(existingJob.lockedAt).getTime() > 5 * 60_000
      ) {
        existingJob.status = 'pending';
        existingJob.lockedAt = null;
        existingJob.updatedAt = nowIso;
        if (entry.translationStatus === 'processing') {
          entry.translationStatus = 'pending';
          indexDirty = true;
        }
        jobsDirty = true;
      }

      if (entry.translationStatus !== 'completed' && !existingJob) {
        // Priority: lower number = processed earlier. Featured global languages first, earlier articles first.
        const priority = (lang.featured ? 10 : 100) + post.number;
        const job: BlogTranslationJob = {
          id: `${post.slug}__${lang.code}`,
          articleId: post.slug,
          languageCode: lang.code,
          sourceLanguage: sourceLang,
          status: entry.translationStatus === 'failed' ? 'failed' : 'pending',
          priority,
          retryCount: entry.retryCount || 0,
          maxRetries: 3,
          nextRetryAt: null,
          lockedAt: null,
          createdAt: nowIso,
          updatedAt: nowIso,
          lastError: entry.lastError || null,
        };
        jobsData.jobs.push(job);
        existingJobMap.set(key, job);
        newlyQueuedJobs += 1;
        jobsDirty = true;
      }
    }
  }

  if (indexDirty) persistCatalogIndex();
  if (jobsDirty) persistJobsFile();
  seededOnce = true;

  return {
    articlesCount: posts.length,
    newlyQueuedJobs,
  };
}

function ensureSeeded(): void {
  if (!seededOnce) {
    ensureTranslationCatalogSeeded();
  }
}

export function readTranslationRecord(
  articleId: string,
  languageCode: string
): BlogTranslationRecord | null {
  ensureSeeded();
  const normLang = normalizeBlogLanguageCode(languageCode);
  if (!normLang || !isValidArticleSlug(articleId)) return null;

  const post = getPublishedBlogPostBySlug(articleId);
  if (!post) return null;

  const sourceLang = normalizeBlogLanguageCode(post.sourceLanguage) || DEFAULT_BLOG_LANGUAGE;
  if (normLang === sourceLang) {
    return {
      articleId: post.slug,
      languageCode: sourceLang,
      sourceLanguage: sourceLang,
      translatedTitle: post.title,
      translatedContent: {
        keyTakeaways: post.keyTakeaways,
        sections: post.sections,
        faqs: post.faqs,
        internalLinks: post.internalLinks,
      },
      seoMetadata: {
        seoTitle: post.seoTitle,
        description: post.description,
        excerpt: post.excerpt,
        category: post.category,
        series: post.series,
        featuredImageAlt: post.featuredImageAlt,
        featuredImageCaption: post.featuredImageCaption,
        primaryKeyword: post.primaryKeyword,
        secondaryKeywords: post.secondaryKeywords,
      },
      translationStatus: 'completed',
      provider: 'source',
      model: 'editorial-source',
      version: 1,
      sourceHash: computeArticleSourceHash(post),
      lastUpdated: post.updatedAt || post.publishedAt,
      reviewStatus: 'approved',
      publishStatus: 'published',
      validation: {
        valid: true,
        qualityScore: 100,
        issues: [],
        preservedCodeBlocks: countBlocks(post.sections, 'code'),
        preservedMathBlocks: countBlocks(post.sections, 'math'),
        preservedCitations: countCitations(post.sections),
        translatedWordCount: estimatePostWordCount(post),
      },
      retryCount: 0,
      lastError: null,
      reviewedBy: 'VIZRA Editorial Board',
      reviewedAt: post.updatedAt || post.publishedAt,
    };
  }

  const cached = getLruRecord(articleId, normLang);
  if (cached) return cached;

  const filePath = getArticleRecordFilePath(articleId, normLang);
  const diskRecord = readJsonFileSafe<BlogTranslationRecord>(filePath);
  if (diskRecord) {
    setLruRecord(diskRecord);
    return diskRecord;
  }

  // Fallback to lightweight index entry if no full file yet (pending/failed)
  const index = loadCatalogIndex();
  const entry = index.entries[articleId]?.[normLang];
  if (!entry) return null;

  return {
    articleId,
    languageCode: normLang,
    sourceLanguage: entry.sourceLanguage,
    translatedTitle: entry.translatedTitle,
    translatedContent: null,
    seoMetadata: null,
    translationStatus: entry.translationStatus,
    provider: entry.provider,
    model: entry.model,
    version: entry.version,
    sourceHash: entry.sourceHash,
    lastUpdated: entry.lastUpdated,
    reviewStatus: entry.reviewStatus,
    publishStatus: entry.publishStatus,
    validation: null,
    retryCount: entry.retryCount,
    lastError: entry.lastError,
    reviewedBy: entry.reviewedBy,
    reviewedAt: entry.reviewedAt,
  };
}

function countBlocks(sections: BlogSection[], type: 'code' | 'math'): number {
  let count = 0;
  for (const s of sections) {
    for (const b of s.blocks) {
      if (b.type === type) count += 1;
    }
  }
  return count;
}

function countCitations(sections: BlogSection[]): number {
  let count = 0;
  const regex = /\[\d+\]/g;
  for (const s of sections) {
    for (const b of s.blocks) {
      if (b.type === 'paragraph' || b.type === 'callout') {
        count += (b.text.match(regex) || []).length;
      } else if (b.type === 'list') {
        for (const item of b.items) {
          count += (item.match(regex) || []).length;
        }
      }
    }
  }
  return count;
}

function estimatePostWordCount(post: BlogPost): number {
  let words = post.title.split(/\s+/).length + post.excerpt.split(/\s+/).length;
  for (const s of post.sections) {
    words += s.heading.split(/\s+/).length;
    for (const b of s.blocks) {
      if (b.type === 'paragraph' || b.type === 'callout') {
        words += b.text.split(/\s+/).length;
      } else if (b.type === 'list') {
        words += b.items.join(' ').split(/\s+/).length;
      }
    }
  }
  return words;
}

/**
 * Persists a translation record atomically, honoring the approved-translation overwrite guard.
 */
export function saveTranslationRecord(
  record: BlogTranslationRecord,
  options?: { forceOverwriteApproved?: boolean }
): { saved: boolean; skippedApproved?: boolean; record: BlogTranslationRecord } {
  ensureSeeded();
  const normLang = normalizeBlogLanguageCode(record.languageCode);
  if (!normLang || !isValidArticleSlug(record.articleId)) {
    throw new Error('Invalid articleId or languageCode');
  }

  const index = loadCatalogIndex();
  if (!index.entries[record.articleId]) {
    index.entries[record.articleId] = {};
  }
  const existingEntry = index.entries[record.articleId][normLang];

  // Safeguard: NEVER overwrite approved translations without explicit admin authorization
  if (
    existingEntry &&
    existingEntry.reviewStatus === 'approved' &&
    !options?.forceOverwriteApproved
  ) {
    const existingRecord = readTranslationRecord(record.articleId, normLang) || record;
    return { saved: false, skippedApproved: true, record: existingRecord };
  }

  const nextVersion = existingEntry ? Math.max(1, existingEntry.version + 1) : 1;
  const finalized: BlogTranslationRecord = {
    ...record,
    languageCode: normLang,
    version: record.version > 0 ? record.version : nextVersion,
    lastUpdated: new Date().toISOString(),
  };

  // Write full record file
  const filePath = getArticleRecordFilePath(finalized.articleId, normLang);
  atomicWriteJson(filePath, finalized);
  setLruRecord(finalized);

  // Mirror full record to Upstash Redis when configured (so serverless reads hit cache)
  if (isUpstashRedisConfigured()) {
    upstashSetJson(
      `vizra:blog:translations:doc:${finalized.articleId}:${normLang}`,
      finalized,
      86400 * 30
    ).catch(() => {});
  }

  // Update lightweight catalog index
  index.entries[finalized.articleId][normLang] = {
    articleId: finalized.articleId,
    languageCode: normLang,
    sourceLanguage: finalized.sourceLanguage,
    translatedTitle: finalized.translatedTitle,
    translatedExcerpt: finalized.seoMetadata?.excerpt || '',
    translatedCategory: finalized.seoMetadata?.category || '',
    translatedSeries: finalized.seoMetadata?.series || '',
    translatedSeoTitle: finalized.seoMetadata?.seoTitle || finalized.translatedTitle,
    translatedDescription: finalized.seoMetadata?.description || '',
    translatedFeaturedImageAlt: finalized.seoMetadata?.featuredImageAlt || '',
    translationStatus: finalized.translationStatus,
    reviewStatus: finalized.reviewStatus,
    publishStatus: finalized.publishStatus,
    provider: finalized.provider,
    model: finalized.model,
    version: finalized.version,
    sourceHash: finalized.sourceHash,
    qualityScore: finalized.validation?.qualityScore ?? null,
    validationIssuesCount: finalized.validation?.issues?.length ?? 0,
    retryCount: finalized.retryCount,
    lastError: finalized.lastError,
    lastUpdated: finalized.lastUpdated,
    reviewedBy: finalized.reviewedBy ?? null,
    reviewedAt: finalized.reviewedAt ?? null,
  };
  persistCatalogIndex();

  // Sync corresponding job state
  const jobsData = loadJobsFile();
  const job = jobsData.jobs.find(
    (j) => j.articleId === finalized.articleId && j.languageCode === normLang
  );
  if (job) {
    job.status = finalized.translationStatus;
    job.retryCount = finalized.retryCount;
    job.lastError = finalized.lastError;
    job.lockedAt = null;
    job.updatedAt = finalized.lastUpdated;
    if (finalized.translationStatus === 'completed') {
      job.nextRetryAt = null;
      job.forceOverwriteApproved = false;
    }
    persistJobsFile();
  }

  notifyCatalogMutated();
  return { saved: true, record: finalized };
}

/**
 * Updates editorial review or publish status of an existing completed translation.
 */
export function updateTranslationGovernance(
  articleId: string,
  languageCode: string,
  patch: {
    reviewStatus?: TranslationReviewStatus;
    publishStatus?: TranslationPublishStatus;
    actor?: string;
  }
): BlogTranslationRecord | null {
  ensureSeeded();
  const normLang = normalizeBlogLanguageCode(languageCode);
  if (!normLang || !isValidArticleSlug(articleId)) return null;

  const existing = readTranslationRecord(articleId, normLang);
  if (!existing) return null;

  if (existing.translationStatus !== 'completed' && patch.publishStatus === 'published') {
    throw new Error('Cannot publish a translation that has not completed validation.');
  }

  const nowIso = new Date().toISOString();
  const updated: BlogTranslationRecord = {
    ...existing,
    reviewStatus: patch.reviewStatus ?? existing.reviewStatus,
    publishStatus:
      patch.reviewStatus === 'rejected'
        ? 'unpublished'
        : patch.publishStatus ?? existing.publishStatus,
    reviewedBy: patch.actor || existing.reviewedBy || 'admin',
    reviewedAt: nowIso,
    lastUpdated: nowIso,
  };

  // Explicit admin governance update always saves
  const result = saveTranslationRecord(updated, { forceOverwriteApproved: true });
  return result.record;
}

/**
 * Enqueues translation jobs for a specific article (specific languages or all 104 targets).
 * Never duplicates completed translations unless `retranslate` is true.
 * Never overwrites approved translations unless `forceOverwriteApproved` is explicitly true.
 */
export function queueArticleTranslations(options: {
  articleId: string;
  languageCodes?: string[];
  retranslate?: boolean;
  forceOverwriteApproved?: boolean;
  priorityBoost?: boolean;
}): {
  queued: string[];
  skippedCompleted: string[];
  skippedApproved: string[];
  invalidLanguages: string[];
} {
  ensureSeeded();
  const post = getPublishedBlogPostBySlug(options.articleId);
  if (!post) {
    throw new Error(`Published article not found: ${options.articleId}`);
  }

  const sourceLang = normalizeBlogLanguageCode(post.sourceLanguage) || DEFAULT_BLOG_LANGUAGE;
  const sourceHash = computeArticleSourceHash(post);
  const index = loadCatalogIndex();
  const jobsData = loadJobsFile();
  const nowIso = new Date().toISOString();

  if (!index.entries[post.slug]) {
    index.entries[post.slug] = {};
  }
  const articleMap = index.entries[post.slug];

  const requestedCodes =
    options.languageCodes && options.languageCodes.length > 0
      ? options.languageCodes
      : getTargetTranslationLanguages(sourceLang).map((l) => l.code);

  const queued: string[] = [];
  const skippedCompleted: string[] = [];
  const skippedApproved: string[] = [];
  const invalidLanguages: string[] = [];

  for (const rawCode of requestedCodes) {
    const norm = normalizeBlogLanguageCode(rawCode);
    if (!norm || norm === sourceLang) {
      if (!norm) invalidLanguages.push(rawCode);
      continue;
    }
    const langMeta = getBlogLanguage(norm);
    if (!langMeta) {
      invalidLanguages.push(rawCode);
      continue;
    }

    const existing = articleMap[norm];
    if (existing?.reviewStatus === 'approved' && !options.forceOverwriteApproved) {
      skippedApproved.push(norm);
      continue;
    }
    if (
      existing?.translationStatus === 'completed' &&
      !options.retranslate &&
      existing.sourceHash === sourceHash
    ) {
      skippedCompleted.push(norm);
      continue;
    }

    if (!existing) {
      articleMap[norm] = buildPendingIndexEntry(post, norm, sourceLang, sourceHash, nowIso);
    } else {
      existing.translationStatus = 'pending';
      existing.lastError = null;
      existing.retryCount = 0;
      existing.sourceHash = sourceHash;
      existing.lastUpdated = nowIso;
    }

    const priority = options.priorityBoost
      ? 1
      : (langMeta.featured ? 10 : 100) + post.number;

    const existingJob = jobsData.jobs.find(
      (j) => j.articleId === post.slug && j.languageCode === norm
    );
    if (existingJob) {
      existingJob.status = 'pending';
      existingJob.priority = Math.min(existingJob.priority, priority);
      existingJob.retryCount = 0;
      existingJob.nextRetryAt = null;
      existingJob.lockedAt = null;
      existingJob.lastError = null;
      existingJob.updatedAt = nowIso;
      existingJob.forceOverwriteApproved = Boolean(options.forceOverwriteApproved);
    } else {
      jobsData.jobs.push({
        id: `${post.slug}__${norm}`,
        articleId: post.slug,
        languageCode: norm,
        sourceLanguage: sourceLang,
        status: 'pending',
        priority,
        retryCount: 0,
        maxRetries: 3,
        nextRetryAt: null,
        lockedAt: null,
        createdAt: nowIso,
        updatedAt: nowIso,
        lastError: null,
        forceOverwriteApproved: Boolean(options.forceOverwriteApproved),
      });
    }
    queued.push(norm);
  }

  if (queued.length > 0) {
    persistCatalogIndex();
    persistJobsFile();
  }

  return { queued, skippedCompleted, skippedApproved, invalidLanguages };
}

/**
 * Retries failed translations (global or for a single article) without touching completed ones.
 */
export function retryFailedTranslationJobs(articleId?: string): { retriedCount: number } {
  ensureSeeded();
  const index = loadCatalogIndex();
  const jobsData = loadJobsFile();
  const nowIso = new Date().toISOString();
  let retriedCount = 0;

  for (const job of jobsData.jobs) {
    if (articleId && job.articleId !== articleId) continue;
    if (job.status !== 'failed') continue;

    const entry = index.entries[job.articleId]?.[job.languageCode];
    if (entry && entry.translationStatus === 'completed') continue;

    job.status = 'pending';
    job.retryCount = 0;
    job.nextRetryAt = null;
    job.lockedAt = null;
    job.lastError = null;
    job.priority = Math.max(1, job.priority - 20);
    job.updatedAt = nowIso;

    if (entry) {
      entry.translationStatus = 'pending';
      entry.retryCount = 0;
      entry.lastError = null;
      entry.lastUpdated = nowIso;
    }
    retriedCount += 1;
  }

  if (retriedCount > 0) {
    persistCatalogIndex();
    persistJobsFile();
  }

  return { retriedCount };
}

/**
 * Claims up to `limit` ready pending jobs for execution by the AI translation worker.
 */
export function claimNextTranslationJobs(options?: {
  limit?: number;
  articleId?: string;
  languageCodes?: string[];
}): BlogTranslationJob[] {
  ensureSeeded();
  const limit = Math.max(1, Math.min(options?.limit ?? 2, 10));
  const jobsData = loadJobsFile();
  const index = loadCatalogIndex();
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  const langSet =
    options?.languageCodes && options.languageCodes.length > 0
      ? new Set(
          options.languageCodes
            .map((c) => normalizeBlogLanguageCode(c))
            .filter((c): c is string => Boolean(c))
        )
      : null;

  const eligible = jobsData.jobs
    .filter((job) => {
      if (job.status !== 'pending') return false;
      if (options?.articleId && job.articleId !== options.articleId) return false;
      if (langSet && !langSet.has(job.languageCode)) return false;
      if (job.nextRetryAt && new Date(job.nextRetryAt).getTime() > nowMs) return false;
      return true;
    })
    .sort((a, b) => a.priority - b.priority || a.createdAt.localeCompare(b.createdAt));

  const claimed = eligible.slice(0, limit);
  if (claimed.length === 0) return [];

  for (const job of claimed) {
    job.status = 'processing';
    job.lockedAt = nowIso;
    job.updatedAt = nowIso;
    const entry = index.entries[job.articleId]?.[job.languageCode];
    if (entry && entry.translationStatus !== 'completed') {
      entry.translationStatus = 'processing';
      entry.lastUpdated = nowIso;
    }
  }

  persistCatalogIndex();
  persistJobsFile();
  return claimed.map((j) => ({ ...j }));
}

export function markTranslationJobFailed(
  articleId: string,
  languageCode: string,
  errorMessage: string
): void {
  ensureSeeded();
  const normLang = normalizeBlogLanguageCode(languageCode);
  if (!normLang) return;

  const index = loadCatalogIndex();
  const jobsData = loadJobsFile();
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const safeErr = String(errorMessage || 'Translation error').slice(0, 400);

  const job = jobsData.jobs.find(
    (j) => j.articleId === articleId && j.languageCode === normLang
  );
  const entry = index.entries[articleId]?.[normLang];

  if (job) {
    job.retryCount += 1;
    job.lockedAt = null;
    job.lastError = safeErr;
    job.updatedAt = nowIso;

    if (job.retryCount < job.maxRetries) {
      // Exponential backoff: 30s, 60s, 120s
      const backoffMs = 30_000 * Math.pow(2, job.retryCount - 1);
      job.status = 'pending';
      job.nextRetryAt = new Date(nowMs + backoffMs).toISOString();
    } else {
      job.status = 'failed';
      job.nextRetryAt = null;
    }
  }

  if (entry && entry.translationStatus !== 'completed') {
    entry.retryCount = job ? job.retryCount : entry.retryCount + 1;
    entry.lastError = safeErr;
    entry.translationStatus = job && job.status === 'pending' ? 'pending' : 'failed';
    entry.lastUpdated = nowIso;
  }

  persistCatalogIndex();
  persistJobsFile();
}

/**
 * Publishes a new blog article dynamically into the unified blog catalog
 * and immediately queues all 104 target languages for automatic translation.
 */
export function publishNewBlogArticle(input: {
  title: string;
  slug?: string;
  seoTitle?: string;
  description: string;
  excerpt: string;
  category: string;
  series?: string;
  sourceLanguage?: string;
  author?: string;
  authorRole?: string;
  featuredImage?: string;
  featuredImageAlt?: string;
  featuredImageCaption?: string;
  primaryKeyword?: string;
  secondaryKeywords?: string[];
  keyTakeaways?: string[];
  sections: BlogSection[];
  faqs?: Array<{ question: string; answer: string }>;
}): { article: BlogPost; queuedLanguages: number } {
  ensureSeeded();
  const existingAll = getAllPublishedBlogPosts();
  const rawSlug =
    input.slug ||
    input.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 100);

  if (!isValidArticleSlug(rawSlug)) {
    throw new Error('Article slug must contain lowercase letters, numbers, and hyphens only.');
  }
  if (existingAll.some((a) => a.slug === rawSlug)) {
    throw new Error(`An article with slug "${rawSlug}" already exists.`);
  }

  const sourceLang = normalizeBlogLanguageCode(input.sourceLanguage) || DEFAULT_BLOG_LANGUAGE;
  const nowDate = new Date().toISOString().split('T')[0];

  // Estimate word count & reading time
  let totalWords = input.title.split(/\s+/).length + input.excerpt.split(/\s+/).length;
  for (const sec of input.sections) {
    totalWords += sec.heading.split(/\s+/).length;
    for (const blk of sec.blocks) {
      if (blk.type === 'paragraph' || blk.type === 'callout') {
        totalWords += blk.text.split(/\s+/).length;
      } else if (blk.type === 'list') {
        totalWords += blk.items.join(' ').split(/\s+/).length;
      }
    }
  }
  const readingTimeMinutes = Math.max(3, Math.ceil(totalWords / 220));
  const nextNumber = existingAll.reduce((max, p) => Math.max(max, p.number), 0) + 1;

  const newArticle: BlogPost & { sourceLanguage?: string } = {
    slug: rawSlug,
    number: nextNumber,
    title: input.title.trim(),
    seoTitle: (input.seoTitle || `${input.title.trim()} — VIZRA Blog`).trim(),
    description: input.description.trim(),
    excerpt: input.excerpt.trim(),
    category: input.category.trim() || 'AI Architecture',
    series: input.series?.trim() || 'VIZRA Global Technical Monographs',
    publishedAt: nowDate,
    updatedAt: nowDate,
    readTimeMinutes: readingTimeMinutes,
    author: input.author?.trim() || 'VIZRA Editorial Research Desk',
    authorRole: input.authorRole?.trim() || 'Editorial Research & Technical Review',
    featuredImage: input.featuredImage?.trim() || '/og-image.png',
    featuredImageAlt:
      input.featuredImageAlt?.trim() || `${input.title.trim()} — VIZRA technical illustration`,
    featuredImageCaption:
      input.featuredImageCaption?.trim() || `${input.title.trim()} architecture diagram.`,
    primaryKeyword: input.primaryKeyword?.trim() || input.title.trim().toLowerCase(),
    secondaryKeywords: Array.isArray(input.secondaryKeywords) ? input.secondaryKeywords : [],
    status: 'published',
    keyTakeaways:
      input.keyTakeaways && input.keyTakeaways.length > 0
        ? input.keyTakeaways
        : [input.excerpt.trim()],
    sections: input.sections,
    faqs: input.faqs || [],
    sources: [],
    relatedSlugs: existingAll.slice(0, 4).map((p) => p.slug),
    internalLinks: [
      {
        label: 'Explore all VIZRA technical monographs',
        href: '/blog',
        description: 'Browse the complete VIZRA AI & Machine Learning library.',
      },
    ],
    body: [input.excerpt.trim()],
    sourceLanguage: sourceLang,
  };

  const dynamicFile = loadDynamicArticlesFile();
  dynamicFile.articles.push(newArticle);
  persistDynamicArticlesFile();

  // Seed source + queue all 104 target languages automatically
  const seeded = ensureTranslationCatalogSeeded();
  notifyCatalogMutated();

  return {
    article: newArticle,
    queuedLanguages: seeded.newlyQueuedJobs || TOTAL_BLOG_LANGUAGES - 1,
  };
}

/**
 * Returns localized blog summaries for /blog or /blog/:lang listing pages.
 */
export function getLocalizedBlogListing(languageCode: string): {
  languageCode: string;
  totalArticles: number;
  translatedPublishedCount: number;
  items: LocalizedBlogSummaryItem[];
} {
  ensureSeeded();
  const normLang = normalizeBlogLanguageCode(languageCode) || DEFAULT_BLOG_LANGUAGE;
  const posts = getAllPublishedBlogPosts();
  const index = loadCatalogIndex();

  let translatedPublishedCount = 0;

  const items: LocalizedBlogSummaryItem[] = posts.map((post) => {
    const sourceLang = normalizeBlogLanguageCode(post.sourceLanguage) || DEFAULT_BLOG_LANGUAGE;
    const articleEntries = index.entries[post.slug] || {};
    const entry = articleEntries[normLang];

    let availableLanguagesCount = 0;
    for (const langEntry of Object.values(articleEntries)) {
      if (langEntry.translationStatus === 'completed' && langEntry.publishStatus === 'published') {
        availableLanguagesCount += 1;
      }
    }
    if (availableLanguagesCount === 0) availableLanguagesCount = 1;

    const isSource = normLang === sourceLang;
    const isPublishedTranslation =
      isSource ||
      (entry?.translationStatus === 'completed' &&
        entry?.publishStatus === 'published' &&
        Boolean(entry?.translatedTitle));

    if (isPublishedTranslation) translatedPublishedCount += 1;

    return {
      slug: post.slug,
      number: post.number,
      title: isPublishedTranslation && !isSource && entry ? entry.translatedTitle : post.title,
      seoTitle:
        isPublishedTranslation && !isSource && entry?.translatedSeoTitle
          ? entry.translatedSeoTitle
          : post.seoTitle,
      excerpt:
        isPublishedTranslation && !isSource && entry?.translatedExcerpt
          ? entry.translatedExcerpt
          : post.excerpt,
      description:
        isPublishedTranslation && !isSource && entry?.translatedDescription
          ? entry.translatedDescription
          : post.description,
      category:
        isPublishedTranslation && !isSource && entry?.translatedCategory
          ? entry.translatedCategory
          : post.category,
      series:
        isPublishedTranslation && !isSource && entry?.translatedSeries
          ? entry.translatedSeries
          : post.series,
      publishedAt: post.publishedAt,
      updatedAt: entry?.lastUpdated || post.updatedAt || post.publishedAt,
      readingTimeMinutes: post.readTimeMinutes,
      wordCount: estimatePostWordCount(post),
      featuredImage: post.featuredImage,
      featuredImageAlt:
        isPublishedTranslation && !isSource && entry?.translatedFeaturedImageAlt
          ? entry.translatedFeaturedImageAlt
          : post.featuredImageAlt,
      primaryKeyword: post.primaryKeyword,
      languageCode: normLang,
      isTranslated: isPublishedTranslation,
      translationStatus: isSource ? 'completed' : entry?.translationStatus || 'pending',
      publishStatus: isSource ? 'published' : entry?.publishStatus || 'unpublished',
      reviewStatus: isSource ? 'approved' : entry?.reviewStatus || 'unreviewed',
      qualityScore: isSource ? 100 : entry?.qualityScore ?? null,
      availableLanguagesCount,
    };
  });

  return {
    languageCode: normLang,
    totalArticles: posts.length,
    translatedPublishedCount,
    items,
  };
}

/**
 * Returns full localized article payload + hreflang availability links for /blog/:lang/:slug.
 */
export function getLocalizedBlogArticle(
  languageCode: string,
  slug: string
): LocalizedBlogArticleResponse | null {
  ensureSeeded();
  const post = getPublishedBlogPostBySlug(slug);
  if (!post) return null;

  const normLang = normalizeBlogLanguageCode(languageCode) || DEFAULT_BLOG_LANGUAGE;
  const sourceLang = normalizeBlogLanguageCode(post.sourceLanguage) || DEFAULT_BLOG_LANGUAGE;
  const index = loadCatalogIndex();
  const articleEntries = index.entries[post.slug] || {};

  const availableLanguages: AvailableLanguageLink[] = BLOG_LANGUAGES.map((lang) => {
    const entry = articleEntries[lang.code];
    const isSrc = lang.code === sourceLang;
    const status: TranslationStatus = isSrc
      ? 'completed'
      : entry?.translationStatus || 'pending';
    const published = isSrc
      ? true
      : status === 'completed' && entry?.publishStatus === 'published';

    return {
      code: lang.code,
      bcp47: lang.bcp47,
      ogLocale: lang.ogLocale,
      englishName: lang.englishName,
      nativeName: lang.nativeName,
      dir: lang.dir,
      path: getLocalizedBlogPath(lang.code, post.slug),
      status,
      published,
    };
  });

  const publishedLanguageCodes = availableLanguages
    .filter((l) => l.published)
    .map((l) => l.code);

  if (normLang === sourceLang) {
    return {
      article: post,
      requestedLanguage: normLang,
      resolvedLanguage: sourceLang,
      sourceLanguage: sourceLang,
      isFallbackToSource: false,
      translationStatus: 'completed',
      publishStatus: 'published',
      reviewStatus: 'approved',
      translationMeta: {
        provider: 'source',
        model: 'editorial-source',
        version: 1,
        lastUpdated: post.updatedAt || post.publishedAt,
        qualityScore: 100,
        validationIssues: [],
      },
      availableLanguages,
      publishedLanguageCodes,
    };
  }

  const record = readTranslationRecord(post.slug, normLang);
  const isReadyAndPublished =
    record &&
    record.translationStatus === 'completed' &&
    record.publishStatus === 'published' &&
    record.translatedContent &&
    record.seoMetadata;

  if (isReadyAndPublished && record.translatedContent && record.seoMetadata) {
    const localizedPost: BlogPost = {
      ...post,
      title: record.translatedTitle || post.title,
      seoTitle: record.seoMetadata.seoTitle || record.translatedTitle || post.seoTitle,
      description: record.seoMetadata.description || post.description,
      excerpt: record.seoMetadata.excerpt || post.excerpt,
      category: record.seoMetadata.category || post.category,
      series: record.seoMetadata.series || post.series,
      featuredImageAlt: record.seoMetadata.featuredImageAlt || post.featuredImageAlt,
      featuredImageCaption: record.seoMetadata.featuredImageCaption || post.featuredImageCaption,
      primaryKeyword: record.seoMetadata.primaryKeyword || post.primaryKeyword,
      secondaryKeywords:
        record.seoMetadata.secondaryKeywords?.length > 0
          ? record.seoMetadata.secondaryKeywords
          : post.secondaryKeywords,
      keyTakeaways:
        record.translatedContent.keyTakeaways?.length > 0
          ? record.translatedContent.keyTakeaways
          : post.keyTakeaways,
      sections:
        record.translatedContent.sections?.length > 0
          ? record.translatedContent.sections
          : post.sections,
      faqs:
        record.translatedContent.faqs?.length > 0
          ? record.translatedContent.faqs
          : post.faqs,
      internalLinks:
        record.translatedContent.internalLinks?.length > 0
          ? record.translatedContent.internalLinks
          : post.internalLinks,
    };

    return {
      article: localizedPost,
      requestedLanguage: normLang,
      resolvedLanguage: normLang,
      sourceLanguage: sourceLang,
      isFallbackToSource: false,
      translationStatus: record.translationStatus,
      publishStatus: record.publishStatus,
      reviewStatus: record.reviewStatus,
      translationMeta: {
        provider: record.provider,
        model: record.model,
        version: record.version,
        lastUpdated: record.lastUpdated,
        qualityScore: record.validation?.qualityScore ?? null,
        validationIssues: record.validation?.issues ?? [],
      },
      availableLanguages,
      publishedLanguageCodes,
    };
  }

  // Graceful fallback to English source — explicitly flagged so UI renders clear notice and noindex!
  return {
    article: post,
    requestedLanguage: normLang,
    resolvedLanguage: sourceLang,
    sourceLanguage: sourceLang,
    isFallbackToSource: true,
    translationStatus: record?.translationStatus || 'pending',
    publishStatus: record?.publishStatus || 'unpublished',
    reviewStatus: record?.reviewStatus || 'unreviewed',
    translationMeta: {
      provider: record?.provider || '',
      model: record?.model || '',
      version: record?.version || 0,
      lastUpdated: record?.lastUpdated || post.updatedAt || post.publishedAt,
      qualityScore: record?.validation?.qualityScore ?? null,
      validationIssues: record?.validation?.issues ?? [],
    },
    availableLanguages,
    publishedLanguageCodes,
  };
}

/**
 * Returns per-article 105-language status rows for the admin dashboard.
 */
export function getArticleTranslationMatrix(articleId: string): {
  article: {
    articleId: string;
    number: number;
    title: string;
    category: string;
    series: string;
    sourceLanguage: string;
    publishedAt: string;
  };
  translations: Array<{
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
  }>;
} | null {
  ensureSeeded();
  const post = getPublishedBlogPostBySlug(articleId);
  if (!post) return null;

  const sourceLang = normalizeBlogLanguageCode(post.sourceLanguage) || DEFAULT_BLOG_LANGUAGE;
  const index = loadCatalogIndex();
  const articleEntries = index.entries[post.slug] || {};

  const translations = BLOG_LANGUAGES.map((lang) => {
    const entry = articleEntries[lang.code];
    const isSrc = lang.code === sourceLang;
    return {
      languageCode: lang.code,
      bcp47: lang.bcp47,
      englishName: lang.englishName,
      nativeName: lang.nativeName,
      region: lang.region,
      dir: lang.dir,
      path: getLocalizedBlogPath(lang.code, post.slug),
      translatedTitle: isSrc ? post.title : entry?.translatedTitle || '',
      translationStatus: isSrc ? 'completed' : entry?.translationStatus || 'pending',
      reviewStatus: isSrc ? 'approved' : entry?.reviewStatus || 'unreviewed',
      publishStatus: isSrc ? 'published' : entry?.publishStatus || 'unpublished',
      provider: isSrc ? 'source' : entry?.provider || '',
      model: isSrc ? 'editorial-source' : entry?.model || '',
      version: isSrc ? 1 : entry?.version || 0,
      qualityScore: isSrc ? 100 : entry?.qualityScore ?? null,
      validationIssuesCount: isSrc ? 0 : entry?.validationIssuesCount || 0,
      retryCount: isSrc ? 0 : entry?.retryCount || 0,
      lastError: isSrc ? null : entry?.lastError || null,
      lastUpdated: entry?.lastUpdated || post.updatedAt || post.publishedAt,
    };
  });

  return {
    article: {
      articleId: post.slug,
      number: post.number,
      title: post.title,
      category: post.category,
      series: post.series,
      sourceLanguage: sourceLang,
      publishedAt: post.publishedAt,
    },
    translations,
  };
}

/**
 * Returns global multilingual dashboard stats and per-article progress.
 */
export function getTranslationDashboardStats(workerStatus: TranslationDashboardStats['workerStatus']): TranslationDashboardStats {
  ensureSeeded();
  const posts = getAllPublishedBlogPosts();
  const index = loadCatalogIndex();

  let completedCount = 0;
  let publishedCount = 0;
  let approvedCount = 0;
  let rejectedCount = 0;
  let pendingCount = 0;
  let processingCount = 0;
  let failedCount = 0;
  let qualitySum = 0;
  let qualityCount = 0;
  let lastTranslationUpdate: string | null = null;

  const langAgg = new Map<
    string,
    { completedCount: number; publishedCount: number; failedCount: number }
  >();
  for (const lang of BLOG_LANGUAGES) {
    langAgg.set(lang.code, { completedCount: 0, publishedCount: 0, failedCount: 0 });
  }

  const articles: ArticleLocalizationSummary[] = posts.map((post) => {
    const sourceLang = normalizeBlogLanguageCode(post.sourceLanguage) || DEFAULT_BLOG_LANGUAGE;
    const entries = index.entries[post.slug] || {};

    let aCompleted = 0;
    let aPublished = 0;
    let aApproved = 0;
    let aPending = 0;
    let aProcessing = 0;
    let aFailed = 0;
    let aQualitySum = 0;
    let aQualityCount = 0;
    let aLastUpdated: string | null = null;

    for (const lang of BLOG_LANGUAGES) {
      const entry = entries[lang.code];
      const isSrc = lang.code === sourceLang;
      const status: TranslationStatus = isSrc
        ? 'completed'
        : entry?.translationStatus || 'pending';
      const pub: TranslationPublishStatus = isSrc
        ? 'published'
        : entry?.publishStatus || 'unpublished';
      const rev: TranslationReviewStatus = isSrc
        ? 'approved'
        : entry?.reviewStatus || 'unreviewed';

      const agg = langAgg.get(lang.code)!;

      if (status === 'completed') {
        completedCount += 1;
        aCompleted += 1;
        agg.completedCount += 1;
      } else if (status === 'processing') {
        processingCount += 1;
        aProcessing += 1;
      } else if (status === 'failed') {
        failedCount += 1;
        aFailed += 1;
        agg.failedCount += 1;
      } else {
        pendingCount += 1;
        aPending += 1;
      }

      if (status === 'completed' && pub === 'published') {
        publishedCount += 1;
        aPublished += 1;
        agg.publishedCount += 1;
      }
      if (rev === 'approved') {
        approvedCount += 1;
        aApproved += 1;
      } else if (rev === 'rejected') {
        rejectedCount += 1;
      }

      if (typeof entry?.qualityScore === 'number' && !isSrc) {
        qualitySum += entry.qualityScore;
        qualityCount += 1;
        aQualitySum += entry.qualityScore;
        aQualityCount += 1;
      }

      if (entry?.lastUpdated && !isSrc && status === 'completed') {
        if (!aLastUpdated || entry.lastUpdated > aLastUpdated) {
          aLastUpdated = entry.lastUpdated;
        }
        if (!lastTranslationUpdate || entry.lastUpdated > lastTranslationUpdate) {
          lastTranslationUpdate = entry.lastUpdated;
        }
      }
    }

    return {
      articleId: post.slug,
      number: post.number,
      title: post.title,
      category: post.category,
      series: post.series,
      publishedAt: post.publishedAt,
      sourceLanguage: sourceLang,
      totalLanguages: TOTAL_BLOG_LANGUAGES,
      completedCount: aCompleted,
      publishedCount: aPublished,
      approvedCount: aApproved,
      pendingCount: aPending,
      processingCount: aProcessing,
      failedCount: aFailed,
      completionPercent: Number(((aCompleted / TOTAL_BLOG_LANGUAGES) * 100).toFixed(1)),
      averageQualityScore:
        aQualityCount > 0 ? Math.round(aQualitySum / aQualityCount) : null,
      lastUpdated: aLastUpdated,
    };
  });

  const totalSlots = posts.length * TOTAL_BLOG_LANGUAGES;
  const languageCoverage = BLOG_LANGUAGES.map((lang) => {
    const agg = langAgg.get(lang.code)!;
    return {
      code: lang.code,
      englishName: lang.englishName,
      nativeName: lang.nativeName,
      region: lang.region,
      dir: lang.dir,
      completedCount: agg.completedCount,
      publishedCount: agg.publishedCount,
      failedCount: agg.failedCount,
    };
  });

  return {
    totalArticles: posts.length,
    totalLanguages: TOTAL_BLOG_LANGUAGES,
    totalSlots,
    completedCount,
    publishedCount,
    approvedCount,
    rejectedCount,
    pendingCount,
    processingCount,
    failedCount,
    completionPercent:
      totalSlots > 0 ? Number(((completedCount / totalSlots) * 100).toFixed(2)) : 0,
    averageQualityScore:
      qualityCount > 0 ? Math.round(qualitySum / qualityCount) : null,
    lastTranslationUpdate,
    workerStatus,
    articles,
    languageCoverage,
  };
}

/**
 * Compact snapshot for dynamic multilingual XML sitemap generation.
 * ONLY includes verified completed & published translations — never incomplete ones!
 */
export function getPublishedSitemapLocalizationSnapshot(): {
  articles: Array<{
    slug: string;
    sourceLanguage: string;
    updatedAt: string;
    publishedLanguages: Array<{
      code: string;
      bcp47: string;
      path: string;
      lastUpdated: string;
    }>;
  }>;
  languagesWithPublishedTranslations: string[];
} {
  ensureSeeded();
  const posts = getAllPublishedBlogPosts();
  const index = loadCatalogIndex();
  const activeNonDefaultLangs = new Set<string>();

  const articles = posts.map((post) => {
    const sourceLang = normalizeBlogLanguageCode(post.sourceLanguage) || DEFAULT_BLOG_LANGUAGE;
    const entries = index.entries[post.slug] || {};
    const publishedLanguages: Array<{
      code: string;
      bcp47: string;
      path: string;
      lastUpdated: string;
    }> = [];

    for (const lang of BLOG_LANGUAGES) {
      const isSrc = lang.code === sourceLang;
      const entry = entries[lang.code];
      const isPublished =
        isSrc ||
        (entry?.translationStatus === 'completed' &&
          entry?.publishStatus === 'published' &&
          Boolean(entry?.translatedTitle));

      if (isPublished) {
        if (lang.code !== DEFAULT_BLOG_LANGUAGE) {
          activeNonDefaultLangs.add(lang.code);
        }
        publishedLanguages.push({
          code: lang.code,
          bcp47: lang.bcp47,
          path: getLocalizedBlogPath(lang.code, post.slug),
          lastUpdated: (entry?.lastUpdated || post.updatedAt || post.publishedAt).slice(0, 10),
        });
      }
    }

    return {
      slug: post.slug,
      sourceLanguage: sourceLang,
      updatedAt: (post.updatedAt || post.publishedAt).slice(0, 10),
      publishedLanguages,
    };
  });

  return {
    articles,
    languagesWithPublishedTranslations: Array.from(activeNonDefaultLangs).sort(),
  };
}
