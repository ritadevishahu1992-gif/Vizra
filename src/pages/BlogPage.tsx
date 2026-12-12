import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  FileText,
  BookOpen,
  Layers,
  Cpu,
  ArrowLeft,
  Search,
  X,
  Globe,
  Clock,
} from 'lucide-react';
import { PageLayout } from '../components/PageLayout';
import { BlogArticleView } from '../components/blog/BlogArticleView';
import { BlogEditorialHero } from '../components/blog/BlogEditorialHero';
import {
  EditorialArticleCard,
  LeadMonographCard,
} from '../components/blog/BlogEditorialCards';
import {
  BlogLanguageSelector,
  type LanguageCoverageItem,
} from '../components/blog/BlogLanguageSelector';
import { getPublishedBlogSummaries } from '../data/blogSummaries';
import { loadPublishedBlogPost } from '../data/blogPostLoader';
import type { BlogPost, BlogPostSummary } from '../data/blog/types';
import {
  DEFAULT_BLOG_LANGUAGE,
  TOTAL_BLOG_LANGUAGES,
  getBlogLanguageOrDefault,
  getLocalizedBlogPath,
  normalizeBlogLanguageCode,
} from '../data/blogLanguages';
import type {
  LocalizedBlogArticleResponse,
  LocalizedBlogSummaryItem,
} from '../types/blogTranslation';
import {
  buildLocalizedBlogArticleSeoPayload,
  resolveRouteSeoPayload,
} from '../seo/routeMetadata';

const SUGGESTED_SEARCH_TOPICS = [
  'transformers',
  'neural networks',
  'diffusion models',
  'gradient descent',
  'RAG',
  'fine-tuning',
];

const SERIES_SECTION_DESCRIPTIONS: Record<string, string> = {
  'Batch 1 · AI Foundations':
    'Symbolic reasoning, neural architectures, training paradigms, hardware accelerators, data pipelines, natural language processing, and computer vision.',
  'Batch 2 · Machine Learning & Advanced AI':
    'Optimization theory, regularization, backpropagation, foundation models, attention mechanisms, evaluation benchmarks, edge inference, and future compute.',
  'Batch 3 · Generative AI & LLMs':
    'Large language models, image and video synthesis, multimodal architectures, speech systems, prompt engineering, context windows, RAG, and reliability.',
};

export const BlogPage: React.FC = () => {
  const params = useParams<{ lang?: string; slug?: string }>();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSeries, setSelectedSeries] = useState<string>('ALL');

  // Disambiguate /blog, /blog/:lang, /blog/:slug, and /blog/:lang/:slug
  const { activeLanguage, activeSlug, isInvalidLanguageRoute } = useMemo(() => {
    if (params.lang && params.slug) {
      const norm = normalizeBlogLanguageCode(params.lang);
      return {
        activeLanguage: norm || DEFAULT_BLOG_LANGUAGE,
        activeSlug: params.slug,
        isInvalidLanguageRoute: !norm,
      };
    }
    if (params.slug) {
      const maybeLang = normalizeBlogLanguageCode(params.slug);
      if (maybeLang) {
        return {
          activeLanguage: maybeLang,
          activeSlug: undefined,
          isInvalidLanguageRoute: false,
        };
      }
      return {
        activeLanguage: DEFAULT_BLOG_LANGUAGE,
        activeSlug: params.slug,
        isInvalidLanguageRoute: false,
      };
    }
    return {
      activeLanguage: DEFAULT_BLOG_LANGUAGE,
      activeSlug: undefined,
      isInvalidLanguageRoute: false,
    };
  }, [params.lang, params.slug]);

  const langMeta = useMemo(
    () => getBlogLanguageOrDefault(activeLanguage),
    [activeLanguage]
  );

  const staticPublishedPosts = useMemo(() => getPublishedBlogSummaries(), []);
  const [staticActivePost, setStaticActivePost] = useState<BlogPost | undefined>(undefined);
  const [loadingStaticPost, setLoadingStaticPost] = useState<boolean>(Boolean(activeSlug));

  // Dynamically load individual static article chunk on demand
  useEffect(() => {
    if (!activeSlug || isInvalidLanguageRoute) {
      setStaticActivePost(undefined);
      setLoadingStaticPost(false);
      return;
    }
    let active = true;
    setLoadingStaticPost(true);
    loadPublishedBlogPost(activeSlug)
      .then((post) => {
        if (active) setStaticActivePost(post);
      })
      .catch(() => {
        if (active) setStaticActivePost(undefined);
      })
      .finally(() => {
        if (active) setLoadingStaticPost(false);
      });
    return () => {
      active = false;
    };
  }, [activeSlug, isInvalidLanguageRoute]);

  // Live localized data states
  const [languageCoverage, setLanguageCoverage] = useState<
    Record<string, LanguageCoverageItem>
  >({});
  const [localizedListing, setLocalizedListing] = useState<{
    items: LocalizedBlogSummaryItem[];
    translatedPublishedCount: number;
    totalArticles: number;
  } | null>(null);
  const [localizedArticleResp, setLocalizedArticleResp] =
    useState<LocalizedBlogArticleResponse | null>(null);
  const [loadingArticle, setLoadingArticle] = useState(false);
  const [articleNotFoundRemote, setArticleNotFoundRemote] = useState(false);

  // Fetch global language coverage for the selector
  useEffect(() => {
    let active = true;
    fetch('/api/blog/languages')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !Array.isArray(data?.languages)) return;
        const map: Record<string, LanguageCoverageItem> = {};
        for (const item of data.languages) {
          map[item.code] = {
            code: item.code,
            publishedCount: item.publishedCount ?? 0,
            completedCount: item.completedCount ?? 0,
          };
        }
        setLanguageCoverage(map);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Fetch localized blog listing when on index (/blog or /blog/:lang)
  useEffect(() => {
    if (activeSlug || isInvalidLanguageRoute) return;
    let active = true;
    fetch(`/api/blog/localized/${encodeURIComponent(activeLanguage)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !Array.isArray(data?.items)) return;
        setLocalizedListing({
          items: data.items,
          translatedPublishedCount: data.translatedPublishedCount ?? 0,
          totalArticles: data.totalArticles ?? data.items.length,
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activeLanguage, activeSlug, isInvalidLanguageRoute]);

  // Fetch localized article when on /blog/:slug or /blog/:lang/:slug
  useEffect(() => {
    if (!activeSlug || isInvalidLanguageRoute) {
      setLocalizedArticleResp(null);
      setArticleNotFoundRemote(false);
      return;
    }
    let active = true;
    setLoadingArticle(true);
    setArticleNotFoundRemote(false);
    fetch(
      `/api/blog/localized/${encodeURIComponent(activeLanguage)}/${encodeURIComponent(activeSlug)}`
    )
      .then(async (res) => {
        if (!res.ok) {
          if (res.status === 404) {
            if (active) setArticleNotFoundRemote(true);
          }
          return null;
        }
        return (await res.json()) as LocalizedBlogArticleResponse;
      })
      .then((data) => {
        if (!active) return;
        setLocalizedArticleResp(data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingArticle(false);
      });
    return () => {
      active = false;
    };
  }, [activeLanguage, activeSlug, isInvalidLanguageRoute]);

  // Merge localized titles/excerpts/dynamic articles onto the blog catalog for display
  const publishedPosts = useMemo<BlogPostSummary[]>(() => {
    if (!localizedListing || localizedListing.items.length === 0) {
      return staticPublishedPosts;
    }
    const staticBySlug = new Map(staticPublishedPosts.map((p) => [p.slug, p]));
    return localizedListing.items.map((item) => {
      const base = staticBySlug.get(item.slug);
      if (base) {
        return {
          ...base,
          title: item.title || base.title,
          seoTitle: item.seoTitle || base.seoTitle,
          excerpt: item.excerpt || base.excerpt,
          description: item.description || base.description,
          category: item.category || base.category,
          series: item.series || base.series,
          featuredImageAlt: item.featuredImageAlt || base.featuredImageAlt,
        };
      }
      // Dynamically published article from backend store
      return {
        number: item.number,
        slug: item.slug,
        title: item.title,
        seoTitle: item.seoTitle,
        description: item.description,
        excerpt: item.excerpt,
        publishedAt: item.publishedAt,
        updatedAt: item.updatedAt,
        status: 'published',
        category: item.category,
        series: item.series,
        author: 'VIZRA Editorial Research Desk',
        authorRole: 'Editorial Research & Technical Review',
        readTimeMinutes: item.readingTimeMinutes,
        primaryKeyword: item.primaryKeyword,
        secondaryKeywords: [],
        featuredImage: item.featuredImage,
        featuredImageAlt: item.featuredImageAlt,
        featuredImageCaption: item.featuredImageAlt,
        sourceCount: 0,
        claimsExaminedCount: 0,
        relatedSlugs: [],
      };
    });
  }, [staticPublishedPosts, localizedListing]);

  const activePost: BlogPost | undefined =
    localizedArticleResp?.article || staticActivePost;

  const seriesOptions = useMemo(() => {
    const unique = Array.from(new Set(publishedPosts.map((p) => p.series)));
    return ['ALL', ...unique];
  }, [publishedPosts]);

  const seriesCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: publishedPosts.length };
    for (const post of publishedPosts) {
      counts[post.series] = (counts[post.series] || 0) + 1;
    }
    return counts;
  }, [publishedPosts]);

  // Search across titles, descriptions, excerpts, topics, keywords, series, and numbers
  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return publishedPosts.filter((post) => {
      if (selectedSeries !== 'ALL' && post.series !== selectedSeries) {
        return false;
      }
      if (!q) return true;
      const paddedNumber = String(post.number).padStart(2, '0');
      return (
        post.title.toLowerCase().includes(q) ||
        post.seoTitle.toLowerCase().includes(q) ||
        post.description.toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q) ||
        post.primaryKeyword.toLowerCase().includes(q) ||
        post.secondaryKeywords.some((kw) => kw.toLowerCase().includes(q)) ||
        post.category.toLowerCase().includes(q) ||
        post.series.toLowerCase().includes(q) ||
        post.author.toLowerCase().includes(q) ||
        paddedNumber === q ||
        `article ${paddedNumber}`.includes(q)
      );
    });
  }, [publishedPosts, searchQuery, selectedSeries]);

  // Group unfiltered posts dynamically by editorial batch/series
  const groupedUnfilteredSeries = useMemo(() => {
    const map = new Map<string, BlogPostSummary[]>();
    for (const post of filteredPosts) {
      const list = map.get(post.series) || [];
      list.push(post);
      map.set(post.series, list);
    }
    return Array.from(map.entries());
  }, [filteredPosts]);

  // Build multilingual SEO payload for individual article view
  const articleSeoOverride = useMemo(() => {
    if (!activeSlug || !activePost) return null;
    const isTranslatedAndPublished =
      activeLanguage === DEFAULT_BLOG_LANGUAGE ||
      Boolean(localizedArticleResp && !localizedArticleResp.isFallbackToSource);
    const publishedLangCodes = localizedArticleResp?.publishedLanguageCodes || [
      DEFAULT_BLOG_LANGUAGE,
    ];
    return buildLocalizedBlogArticleSeoPayload({
      post: activePost,
      requestedLanguageCode: activeLanguage,
      isTranslatedAndPublished,
      publishedLanguageCodes: publishedLangCodes,
    });
  }, [activeSlug, activePost, activeLanguage, localizedArticleResp]);

  // Build multilingual SEO payload for localized blog index view
  const indexSeoOverride = useMemo(() => {
    if (activeSlug || isInvalidLanguageRoute) return null;
    if (activeLanguage === DEFAULT_BLOG_LANGUAGE) return null;
    const hasPublished = (localizedListing?.translatedPublishedCount ?? 0) > 0;
    return resolveRouteSeoPayload(`/blog/${langMeta.code}`, {
      noindex: !hasPublished,
      robotsOverride: hasPublished ? 'index, follow' : 'noindex, follow',
      htmlLang: langMeta.bcp47,
      htmlDir: langMeta.dir,
      ogLocale: langMeta.ogLocale,
    });
  }, [activeSlug, isInvalidLanguageRoute, activeLanguage, localizedListing, langMeta]);

  // Individual Article View (/blog/:slug or /blog/:lang/:slug)
  if (activeSlug && !isInvalidLanguageRoute && activePost) {
    return (
      <PageLayout
        title={activePost.seoTitle}
        description={activePost.description}
        canonicalPath={getLocalizedBlogPath(activeLanguage, activePost.slug)}
        seoPayloadOverride={articleSeoOverride}
        className="dark:bg-[#080808]"
      >
        <BlogArticleView
          post={activePost}
          allPosts={publishedPosts}
          languageCode={activeLanguage}
          isFallbackToSource={
            activeLanguage !== DEFAULT_BLOG_LANGUAGE
              ? localizedArticleResp
                ? localizedArticleResp.isFallbackToSource
                : true
              : false
          }
          translationStatus={localizedArticleResp?.translationStatus || 'completed'}
          translationMeta={localizedArticleResp?.translationMeta}
          availableLanguages={localizedArticleResp?.availableLanguages}
          loadingTranslation={loadingArticle}
        />
      </PageLayout>
    );
  }

  // Loading state while fetching individual article chunk
  if (
    activeSlug &&
    !isInvalidLanguageRoute &&
    !activePost &&
    (loadingStaticPost || loadingArticle) &&
    !articleNotFoundRemote
  ) {
    return (
      <PageLayout
        title="Loading Article — Vizra Blog"
        description="Loading VIZRA technical monograph..."
        canonicalPath={getLocalizedBlogPath(activeLanguage, activeSlug)}
        className="dark:bg-[#080808]"
      >
        <section className="pt-32 pb-24 px-6 flex items-center justify-center">
          <div className="flex items-center gap-3 text-xs font-mono text-neutral-600 dark:text-neutral-400">
            <span className="w-2 h-2 rounded-full bg-[#EB3B2D] animate-ping" />
            <span>Loading monograph...</span>
          </div>
        </section>
      </PageLayout>
    );
  }

  // Not found article or unsupported language route
  if (
    isInvalidLanguageRoute ||
    (activeSlug && !activePost && !loadingStaticPost && (!loadingArticle || articleNotFoundRemote))
  ) {
    return (
      <PageLayout
        title="Article Not Found — Vizra Blog"
        description="The requested article URL does not match a published VIZRA Blog entry. Browse all verified AI Foundations articles on the Vizra Blog."
        canonicalPath={null}
        noindex={true}
        className="dark:bg-[#080808]"
      >
        <section className="pt-28 md:pt-36 pb-24 px-5 sm:px-8 lg:px-12 max-w-4xl mx-auto">
          <div className="p-8 sm:p-12 rounded-2xl bg-white dark:bg-[#111114] border border-neutral-200 dark:border-white/[0.09] space-y-5 text-center">
            <div className="w-12 h-12 rounded-2xl bg-neutral-100 dark:bg-[#17171B] border border-neutral-200 dark:border-white/[0.1] flex items-center justify-center text-[#EB3B2D] mx-auto">
              <FileText size={20} aria-hidden="true" />
            </div>
            <div className="space-y-2">
              <div className="typo-eyebrow">VIZRA Editorial · Article Not Found</div>
              <h1 className="typo-section-title text-neutral-950 dark:text-[#F5F5F5]">
                Article not found.
              </h1>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-lg mx-auto">
                The requested path (
                <code className="text-neutral-800 dark:text-neutral-300 font-mono text-xs break-all">
                  {params.lang ? `/blog/${params.lang}/${params.slug}` : `/blog/${params.slug}`}
                </code>
                ) does not match a published article or supported language. Explore our verified AI monographs below.
              </p>
            </div>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/blog"
                className="px-5 py-2.5 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white font-display font-semibold text-xs sm:text-sm transition-colors inline-flex items-center gap-2"
              >
                <ArrowLeft size={14} aria-hidden="true" />
                <span>Browse All Articles</span>
              </Link>
              <Link
                to="/docs"
                className="px-5 py-2.5 rounded-full bg-neutral-100 dark:bg-[#17171B] border border-neutral-200 dark:border-white/[0.12] hover:border-neutral-400 dark:hover:border-white/[0.24] text-xs sm:text-sm font-medium text-neutral-800 dark:text-neutral-200 transition-colors inline-flex items-center gap-2"
              >
                <BookOpen size={14} className="text-[#EB3B2D]" aria-hidden="true" />
                <span>Read Documentation</span>
              </Link>
            </div>
          </div>
        </section>
      </PageLayout>
    );
  }

  const isFiltering = searchQuery.trim().length > 0 || selectedSeries !== 'ALL';
  const leadPost = !isFiltering ? filteredPosts[0] : undefined;
  const isNonDefaultLang = activeLanguage !== DEFAULT_BLOG_LANGUAGE;
  const translatedCount = localizedListing?.translatedPublishedCount ?? 0;

  // Primary Blog Landing View (/blog or /blog/:lang)
  return (
    <PageLayout
      title={
        isNonDefaultLang
          ? `VIZRA Blog (${langMeta.nativeName} · ${langMeta.englishName}) — AI & ML Monographs`
          : 'AI Foundations, Machine Learning & Generative AI — Vizra Blog'
      }
      description="Thirty independently audited, fact-checked technical monographs on artificial intelligence, machine learning, transformers, LLMs, diffusion models, multimodal AI, RAG, fine-tuning, and AI reliability from VIZRA."
      canonicalPath={getLocalizedBlogPath(activeLanguage)}
      seoPayloadOverride={indexSeoOverride}
      className="dark:bg-[#080808]"
    >
      {/* Editorial Hero Section */}
      <BlogEditorialHero
        totalArticles={publishedPosts.length}
        totalLanguages={TOTAL_BLOG_LANGUAGES}
      />

      {/* Filter, Language & Search Controls */}
      <section
        aria-label="Filter and search monographs"
        className="px-4 sm:px-6 lg:px-10 max-w-[1240px] mx-auto pb-8 sm:pb-10 border-b border-neutral-200 dark:border-white/[0.08]"
      >
        <div className="space-y-4">
          {/* Row 1: Category Filters + 105-Language Selector */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5">
            <div
              role="tablist"
              aria-label="Filter blog articles by editorial series"
              className="flex flex-wrap items-center gap-2 min-w-0"
            >
              {seriesOptions.map((series) => {
                const active = selectedSeries === series;
                const count = seriesCounts[series] ?? 0;
                const isAll = series === 'ALL';
                return (
                  <button
                    key={series}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedSeries(series)}
                    className={`min-h-[38px] px-3.5 py-2 rounded-full text-xs sm:text-[13px] transition-colors duration-150 cursor-pointer border inline-flex items-center gap-1.5 max-w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] ${
                      active
                        ? 'bg-[#DC2626] dark:bg-[#DC2626] border-[#EF4444]/60 text-white font-semibold'
                        : 'bg-white dark:bg-[#111114] border-neutral-300 dark:border-white/[0.14] text-neutral-700 dark:text-neutral-300 hover:border-neutral-400 dark:hover:border-white/[0.3] hover:text-neutral-950 dark:hover:text-white'
                    }`}
                  >
                    {isAll && (
                      <FileText
                        size={13}
                        className={active ? 'text-white shrink-0' : 'text-neutral-500 dark:text-neutral-400 shrink-0'}
                        aria-hidden="true"
                      />
                    )}
                    <span className="truncate">
                      {isAll ? `All Articles (${count})` : `${series} (${count})`}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between sm:justify-start lg:justify-end gap-3 shrink-0">
              <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-neutral-500 dark:text-neutral-400 lg:hidden">
                Reading Language
              </span>
              <BlogLanguageSelector
                currentLanguage={activeLanguage}
                languageCoverage={languageCoverage}
                totalArticles={publishedPosts.length}
              />
            </div>
          </div>

          {/* Row 2: Full-Width Editorial Search Bar */}
          <div className="relative">
            <label htmlFor="vizra-blog-search" className="sr-only">
              Search VIZRA Blog articles by topic, math, or model
            </label>
            <Search
              size={16}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-500 dark:text-neutral-400 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="vizra-blog-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search topics, math, models..."
              autoComplete="off"
              className="w-full h-12 pl-11 pr-24 sm:pr-36 rounded-full bg-white dark:bg-[#111114] border border-neutral-300 dark:border-white/[0.12] hover:border-neutral-400 dark:hover:border-white/[0.22] focus:border-[#C81E1E] dark:focus:border-[#EB3B2D] focus:outline-none focus:ring-2 focus:ring-[#EB3B2D]/20 text-sm text-neutral-950 dark:text-[#F5F5F5] placeholder:text-neutral-500 dark:placeholder:text-neutral-500 transition-colors"
            />
            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
              {isFiltering && (
                <span className="hidden sm:inline font-mono text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                  {filteredPosts.length}/{publishedPosts.length}
                </span>
              )}
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search query"
                  className="h-8 w-8 rounded-full inline-flex items-center justify-center text-neutral-500 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* Non-English Localized Catalog Banner */}
          {isNonDefaultLang && (
            <div className="rounded-xl border border-neutral-200 dark:border-white/[0.1] bg-neutral-100/80 dark:bg-[#111114] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5 text-neutral-700 dark:text-neutral-300 min-w-0">
                {translatedCount > 0 ? (
                  <Globe size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                ) : (
                  <Clock size={15} className="text-amber-500 shrink-0" aria-hidden="true" />
                )}
                <span>
                  Viewing{' '}
                  <strong className="text-neutral-950 dark:text-[#F5F5F5]">
                    {langMeta.englishName}
                  </strong>{' '}
                  (<span dir={langMeta.dir}>{langMeta.nativeName}</span>):{' '}
                  <strong className="font-mono tabular-nums">
                    {translatedCount}/{publishedPosts.length}
                  </strong>{' '}
                  monographs published in {langMeta.englishName}.
                  {translatedCount < publishedPosts.length &&
                    ' Remaining monographs display English titles until background translation completes.'}
                </span>
              </div>
              <Link
                to="/blog"
                className="font-mono text-[11px] text-[#C81E1E] dark:text-[#F25447] hover:underline whitespace-nowrap"
              >
                Switch to English
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Main Editorial Catalog */}
      <section
        aria-label="Published monographs catalog"
        className="py-10 sm:py-14 lg:py-16 px-4 sm:px-6 lg:px-10 max-w-[1240px] mx-auto space-y-14 sm:space-y-16"
      >
        {filteredPosts.length === 0 ? (
          <div className="p-8 sm:p-12 rounded-2xl bg-white dark:bg-[#111114] border border-neutral-200 dark:border-white/[0.09] text-center space-y-5">
            <div className="space-y-2">
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-neutral-950 dark:text-[#F5F5F5]">
                No monographs matched &ldquo;{searchQuery}&rdquo;
              </h2>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-lg mx-auto">
                Search across technical concepts, mathematical formulations, model architectures, or select a suggested topic below.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              {SUGGESTED_SEARCH_TOPICS.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => {
                    setSelectedSeries('ALL');
                    setSearchQuery(topic);
                  }}
                  className="px-3 py-1.5 rounded-full text-xs font-mono bg-neutral-100 dark:bg-[#18181D] border border-neutral-200 dark:border-white/[0.12] text-neutral-700 dark:text-neutral-300 hover:border-[#EB3B2D]/60 hover:text-neutral-950 dark:hover:text-white transition-colors cursor-pointer"
                >
                  {topic}
                </button>
              ))}
            </div>

            <div className="pt-1">
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedSeries('ALL');
                }}
                className="px-5 py-2.5 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs sm:text-sm font-display font-semibold transition-colors cursor-pointer"
              >
                Show All {publishedPosts.length} Monographs
              </button>
            </div>
          </div>
        ) : isFiltering ? (
          /* Filtered or Search Results View */
          <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-neutral-200 dark:border-white/[0.08] pb-4">
              <div className="space-y-1 min-w-0">
                <p className="font-mono text-[11px] uppercase tracking-[0.15em] text-[#C81E1E] dark:text-[#F25447]">
                  {selectedSeries !== 'ALL' ? selectedSeries : 'Search Results'}
                </p>
                <h2 className="font-display text-xl sm:text-2xl font-semibold text-neutral-950 dark:text-[#F5F5F5]">
                  {searchQuery.trim()
                    ? `Matching "${searchQuery.trim()}"`
                    : selectedSeries}{' '}
                  <span className="text-neutral-500 dark:text-neutral-400 font-normal tabular-nums">
                    ({filteredPosts.length})
                  </span>
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedSeries('ALL');
                }}
                className="px-3.5 py-1.5 rounded-full text-xs font-mono border border-neutral-300 dark:border-white/[0.14] text-neutral-700 dark:text-neutral-300 hover:border-[#EB3B2D]/60 hover:text-neutral-950 dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                Reset filters
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
              {filteredPosts.map((post) => (
                <EditorialArticleCard
                  key={post.slug}
                  post={post}
                  activeLanguage={activeLanguage}
                />
              ))}
            </div>
          </div>
        ) : (
          /* Full Unfiltered Editorial Catalog */
          <>
            {/* Tier 1: Lead Monograph Spotlight */}
            {leadPost && (
              <LeadMonographCard post={leadPost} activeLanguage={activeLanguage} />
            )}

            {/* Structured Editorial Batches (Batch 1, Batch 2, Batch 3, and future batches) */}
            {groupedUnfilteredSeries.map(([seriesName, seriesPosts], seriesIndex) => {
              // Exclude leadPost from Batch 1 grid so Article 01 is not duplicated
              const gridPosts =
                seriesIndex === 0 && leadPost
                  ? seriesPosts.filter((p) => p.slug !== leadPost.slug)
                  : seriesPosts;

              if (gridPosts.length === 0) return null;

              const minNum = Math.min(...gridPosts.map((p) => p.number));
              const maxNum = Math.max(...gridPosts.map((p) => p.number));
              const batchDescription = SERIES_SECTION_DESCRIPTIONS[seriesName];

              return (
                <div key={seriesName} className="space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-neutral-200 dark:border-white/[0.08] pb-4">
                    <div className="space-y-1.5 max-w-2xl">
                      <p className="font-mono text-[11px] uppercase tracking-[0.15em] text-[#C81E1E] dark:text-[#F25447]">
                        Series {String(seriesIndex + 1).padStart(2, '0')} · {seriesPosts.length} Monographs
                      </p>
                      <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-neutral-950 dark:text-[#F5F5F5]">
                        {seriesName}
                      </h2>
                      {batchDescription && (
                        <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                          {batchDescription}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-neutral-500 dark:text-neutral-400 tabular-nums whitespace-nowrap">
                        Articles {String(minNum).padStart(2, '0')} – {String(maxNum).padStart(2, '0')}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedSeries(seriesName)}
                        className="font-mono text-[11px] text-[#C81E1E] dark:text-[#F25447] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
                      >
                        Filter series
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
                    {gridPosts.map((post) => (
                      <EditorialArticleCard
                        key={post.slug}
                        post={post}
                        activeLanguage={activeLanguage}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </>
        )}

        {/* Cross-Site VIZRA Platform Resources Strip */}
        <div className="pt-8 flex flex-col md:flex-row md:items-center justify-between gap-5 border-t border-neutral-200 dark:border-white/[0.08]">
          <div className="space-y-1">
            <div className="font-mono text-[11px] uppercase tracking-[0.15em] text-neutral-500 dark:text-neutral-400">
              VIZRA Platform Resources
            </div>
            <p className="text-sm text-neutral-600 dark:text-neutral-400">
              Apply these AI foundations directly inside the Omnia 1.0 studio and technical documentation.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/editorial-policy"
              className="px-3.5 py-2 rounded-full bg-white dark:bg-[#111114] border border-neutral-300 dark:border-white/[0.12] hover:border-[#EB3B2D]/60 text-xs font-medium text-neutral-800 dark:text-neutral-200 transition-colors inline-flex items-center gap-2 whitespace-nowrap"
            >
              <span>Editorial Policy</span>
            </Link>
            <Link
              to="/authors"
              className="px-3.5 py-2 rounded-full bg-white dark:bg-[#111114] border border-neutral-300 dark:border-white/[0.12] hover:border-[#EB3B2D]/60 text-xs font-medium text-neutral-800 dark:text-neutral-200 transition-colors inline-flex items-center gap-2 whitespace-nowrap"
            >
              <span>Authors &amp; Reviewers</span>
            </Link>
            <Link
              to="/docs"
              className="px-3.5 py-2 rounded-full bg-white dark:bg-[#111114] border border-neutral-300 dark:border-white/[0.12] hover:border-[#EB3B2D]/60 text-xs font-medium text-neutral-800 dark:text-neutral-200 transition-colors inline-flex items-center gap-2 whitespace-nowrap"
            >
              <BookOpen size={13} className="text-[#EB3B2D]" aria-hidden="true" />
              <span>Documentation</span>
            </Link>
            <Link
              to="/features"
              className="px-3.5 py-2 rounded-full bg-white dark:bg-[#111114] border border-neutral-300 dark:border-white/[0.12] hover:border-[#EB3B2D]/60 text-xs font-medium text-neutral-800 dark:text-neutral-200 transition-colors inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Layers size={13} className="text-[#EB3B2D]" aria-hidden="true" />
              <span>Platform Features</span>
            </Link>
            <Link
              to="/studio"
              className="px-3.5 py-2 rounded-full bg-white dark:bg-[#111114] border border-neutral-300 dark:border-white/[0.12] hover:border-[#EB3B2D]/60 text-xs font-medium text-neutral-800 dark:text-neutral-200 transition-colors inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Cpu size={13} className="text-[#EB3B2D]" aria-hidden="true" />
              <span>Creative Studio</span>
            </Link>
          </div>
        </div>
      </section>
    </PageLayout>
  );
};
