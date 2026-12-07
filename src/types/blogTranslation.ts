import type { BlogFaqItem, BlogInternalLink, BlogPost, BlogSection } from '../data/blog/types';

export type TranslationStatus = 'pending' | 'processing' | 'completed' | 'failed';
export type TranslationReviewStatus = 'unreviewed' | 'approved' | 'rejected';
export type TranslationPublishStatus = 'published' | 'unpublished';

export interface TranslatedSeoMetadata {
  seoTitle: string;
  description: string;
  excerpt: string;
  category: string;
  series: string;
  featuredImageAlt: string;
  featuredImageCaption: string;
  primaryKeyword: string;
  secondaryKeywords: string[];
}

export interface TranslatedArticleContent {
  keyTakeaways: string[];
  sections: BlogSection[];
  faqs: BlogFaqItem[];
  internalLinks: BlogInternalLink[];
}

export interface TranslationValidationReport {
  valid: boolean;
  qualityScore: number;
  issues: string[];
  preservedCodeBlocks: number;
  preservedMathBlocks: number;
  preservedCitations: number;
  translatedWordCount: number;
}

/**
 * Persistent database record for a single (articleId, languageCode) blog translation.
 */
export interface BlogTranslationRecord {
  /** Canonical article slug / original article ID */
  articleId: string;
  /** Canonical URL language code from BLOG_LANGUAGES (e.g. 'en', 'hi', 'es', 'ar') */
  languageCode: string;
  /** Original source language of the article (default 'en') */
  sourceLanguage: string;
  /** Translated display title */
  translatedTitle: string;
  /** Full translated structured article body */
  translatedContent: TranslatedArticleContent | null;
  /** Translated SEO titles, descriptions, alt text & keywords */
  seoMetadata: TranslatedSeoMetadata | null;
  /** Processing lifecycle status */
  translationStatus: TranslationStatus;
  /** AI provider used ('source' | 'gemini' | 'groq' | 'openrouter') */
  provider: string;
  /** Specific model identifier */
  model: string;
  /** Integer revision number */
  version: number;
  /** Deterministic SHA-256 hash of the source English article used for change detection */
  sourceHash: string;
  /** ISO-8601 timestamp of last modification */
  lastUpdated: string;
  /** Editorial review state */
  reviewStatus: TranslationReviewStatus;
  /** Public visibility & sitemap/hreflang indexing state */
  publishStatus: TranslationPublishStatus;
  /** Automated deterministic validation result */
  validation: TranslationValidationReport | null;
  /** Retry attempts consumed */
  retryCount: number;
  /** Last sanitized error message if failed */
  lastError: string | null;
  /** Optional reviewer actor identifier */
  reviewedBy?: string | null;
  /** Optional review timestamp */
  reviewedAt?: string | null;
}

export interface BlogTranslationJob {
  id: string;
  articleId: string;
  languageCode: string;
  sourceLanguage: string;
  status: TranslationStatus;
  priority: number;
  retryCount: number;
  maxRetries: number;
  nextRetryAt: string | null;
  lockedAt: string | null;
  createdAt: string;
  updatedAt: string;
  lastError: string | null;
  forceOverwriteApproved?: boolean;
}

export interface AvailableLanguageLink {
  code: string;
  bcp47: string;
  ogLocale: string;
  englishName: string;
  nativeName: string;
  dir: 'ltr' | 'rtl';
  path: string;
  status: TranslationStatus;
  published: boolean;
}

export interface LocalizedBlogSummaryItem {
  slug: string;
  number: number;
  title: string;
  seoTitle: string;
  excerpt: string;
  description: string;
  category: string;
  series: string;
  publishedAt: string;
  updatedAt: string;
  readingTimeMinutes: number;
  wordCount: number;
  featuredImage: string;
  featuredImageAlt: string;
  primaryKeyword: string;
  languageCode: string;
  isTranslated: boolean;
  translationStatus: TranslationStatus;
  publishStatus: TranslationPublishStatus;
  reviewStatus: TranslationReviewStatus;
  qualityScore: number | null;
  availableLanguagesCount: number;
}

export interface LocalizedBlogArticleResponse {
  article: BlogPost;
  requestedLanguage: string;
  resolvedLanguage: string;
  sourceLanguage: string;
  isFallbackToSource: boolean;
  translationStatus: TranslationStatus;
  publishStatus: TranslationPublishStatus;
  reviewStatus: TranslationReviewStatus;
  translationMeta: {
    provider: string;
    model: string;
    version: number;
    lastUpdated: string;
    qualityScore: number | null;
    validationIssues: string[];
  };
  availableLanguages: AvailableLanguageLink[];
  publishedLanguageCodes: string[];
}

export interface ArticleLocalizationSummary {
  articleId: string;
  number: number;
  title: string;
  category: string;
  series: string;
  publishedAt: string;
  sourceLanguage: string;
  totalLanguages: number;
  completedCount: number;
  publishedCount: number;
  approvedCount: number;
  pendingCount: number;
  processingCount: number;
  failedCount: number;
  completionPercent: number;
  averageQualityScore: number | null;
  lastUpdated: string | null;
}

export interface TranslationDashboardStats {
  totalArticles: number;
  totalLanguages: number;
  totalSlots: number;
  completedCount: number;
  publishedCount: number;
  approvedCount: number;
  rejectedCount: number;
  pendingCount: number;
  processingCount: number;
  failedCount: number;
  completionPercent: number;
  averageQualityScore: number | null;
  lastTranslationUpdate: string | null;
  workerStatus: {
    running: boolean;
    paused: boolean;
    activeJobs: number;
    processedThisSession: number;
    lastBatchAt: string | null;
    lastBatchError: string | null;
  };
  articles: ArticleLocalizationSummary[];
  languageCoverage: Array<{
    code: string;
    englishName: string;
    nativeName: string;
    region: string;
    dir: 'ltr' | 'rtl';
    completedCount: number;
    publishedCount: number;
    failedCount: number;
  }>;
}
