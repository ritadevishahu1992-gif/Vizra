import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  FileText,
  ArrowRight,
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

function formatShortDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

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

  // Dynamically load individual static article chunk (~100 KB) on demand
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

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return publishedPosts.filter((post) => {
      if (selectedSeries !== 'ALL' && post.series !== selectedSeries) {
        return false;
      }
      if (!q) return true;
      return (
        post.title.toLowerCase().includes(q) ||
        post.description.toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q) ||
        post.primaryKeyword.toLowerCase().includes(q) ||
        post.secondaryKeywords.some((kw) => kw.toLowerCase().includes(q)) ||
        post.category.toLowerCase().includes(q) ||
        post.series.toLowerCase().includes(q)
      );
    });
  }, [publishedPosts, searchQuery, selectedSeries]);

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

  // Non-existent article slug or unsupported language code (wait until lazy chunk + API finish checking)
  if (activeSlug && !isInvalidLanguageRoute && !activePost && (loadingStaticPost || loadingArticle) && !articleNotFoundRemote) {
    return (
      <PageLayout
        title="Loading Article — Vizra Blog"
        description="Loading VIZRA technical monograph..."
        canonicalPath={getLocalizedBlogPath(activeLanguage, activeSlug)}
      >
        <section className="pt-36 pb-24 px-6 flex items-center justify-center">
          <div className="flex items-center gap-3 text-xs font-mono text-neutral-600 dark:text-neutral-400">
            <span className="w-2 h-2 rounded-full bg-[#EB3B2D] animate-ping" />
            <span>Loading monograph...</span>
          </div>
        </section>
      </PageLayout>
    );
  }

  if (isInvalidLanguageRoute || (activeSlug && !activePost && !loadingStaticPost && (!loadingArticle || articleNotFoundRemote))) {
    return (
      <PageLayout
        title="Article Not Found — Vizra Blog"
        description="The requested article URL does not match a published VIZRA Blog entry. Browse all verified AI Foundations articles on the Vizra Blog."
        canonicalPath={null}
        noindex={true}
      >
        <section className="pt-28 md:pt-36 pb-24 px-6 sm:px-10 lg:px-16 max-w-4xl mx-auto">
          <div className="p-8 sm:p-12 rounded-2xl bg-white dark:bg-[#111111] border border-neutral-200 dark:border-white/[0.08] space-y-5 text-center">
            <div className="w-12 h-12 rounded-2xl bg-neutral-100 dark:bg-[#171717] border border-neutral-200 dark:border-white/[0.1] flex items-center justify-center text-[#EB3B2D] mx-auto">
              <FileText size={20} />
            </div>
            <div className="space-y-2">
              <div className="typo-eyebrow">VIZRA Editorial · Article Not Found</div>
              <h1 className="typo-section-title text-neutral-950 dark:text-white">
                Article not found.
              </h1>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-lg mx-auto">
                The requested path (
                <code className="text-neutral-800 dark:text-neutral-300 font-mono text-xs">
                  {params.lang ? `/blog/${params.lang}/${params.slug}` : `/blog/${params.slug}`}
                </code>
                ) does not match a published article or supported language. Explore our verified AI monographs below.
              </p>
            </div>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/blog"
                className="px-5 py-2.5 rounded-xl bg-neutral-950 dark:bg-white text-white dark:text-black font-display font-semibold text-xs sm:text-sm hover:opacity-90 transition-opacity inline-flex items-center gap-2"
              >
                <ArrowLeft size={14} />
                <span>Browse All Articles</span>
              </Link>
              <Link
                to="/docs"
                className="px-5 py-2.5 rounded-xl bg-neutral-100 dark:bg-[#171717] border border-neutral-200 dark:border-white/[0.1] hover:border-neutral-400 dark:hover:border-white/[0.2] text-xs sm:text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white transition-colors inline-flex items-center gap-2"
              >
                <BookOpen size={14} className="text-[#EB3B2D]" />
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
  const featuredGridPosts = !isFiltering ? filteredPosts.slice(1, 5) : [];
  const archivePosts = !isFiltering ? filteredPosts.slice(5, 10) : filteredPosts;
  const batch2FeaturedPosts = !isFiltering ? filteredPosts.slice(10, 14) : [];
  const batch2ArchivePosts = !isFiltering ? filteredPosts.slice(14, 20) : [];
  const batch3FeaturedPosts = !isFiltering ? filteredPosts.slice(20, 24) : [];
  const batch3ArchivePosts = !isFiltering ? filteredPosts.slice(24) : [];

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
    >
      {/* Editorial Masthead */}
      <section className="pt-28 md:pt-36 pb-12 px-5 sm:px-8 lg:px-12 max-w-[1220px] mx-auto border-b border-neutral-200 dark:border-white/[0.08]">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="max-w-3xl space-y-4">
            <div className="typo-eyebrow flex flex-wrap items-center gap-2">
              <span>
                VIZRA Global Editorial · {TOTAL_BLOG_LANGUAGES} Languages · AI Foundations, ML &amp; Generative AI
              </span>
            </div>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.4rem] font-semibold tracking-[-0.03em] leading-[1.06] text-neutral-950 dark:text-white [text-wrap:balance]">
              Technical Monographs on Modern Artificial Intelligence
            </h1>
            <p className="text-base sm:text-lg leading-relaxed text-neutral-600 dark:text-neutral-300 max-w-[64ch]">
              Independently audited, source-verified essays examining how modern AI works—from symbolic logic, neural networks, and training pipelines to transformers, foundation models, LLMs, diffusion models, multimodal systems, RAG, fine-tuning, and AI reliability.
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-mono uppercase tracking-[0.14em] text-neutral-500 dark:text-neutral-400 tabular-nums">
              <span>
                {publishedPosts.length} Published Monographs · {TOTAL_BLOG_LANGUAGES} World Languages · KaTeX Mathematics
              </span>
              <span aria-hidden="true">·</span>
              <Link
                to="/editorial-policy"
                className="text-[#EB3B2D] hover:underline"
              >
                Editorial Policy
              </Link>
              <span aria-hidden="true">·</span>
              <Link
                to="/authors"
                className="text-neutral-700 dark:text-neutral-200 hover:text-[#EB3B2D] transition-colors"
              >
                Editors &amp; Reviewers
              </Link>
            </div>
          </div>

          {/* Language Selector + Clean Editorial Search Input */}
          <div className="w-full lg:w-80 shrink-0 space-y-3">
            <div className="flex items-center justify-between lg:justify-end gap-2">
              <BlogLanguageSelector
                currentLanguage={activeLanguage}
                languageCoverage={languageCoverage}
                totalArticles={publishedPosts.length}
              />
            </div>
            <label htmlFor="vizra-blog-search" className="sr-only">
              Search VIZRA Blog articles
            </label>
            <div className="relative">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-500 pointer-events-none"
              />
              <input
                id="vizra-blog-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search topics, math, models..."
                className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-white dark:bg-[#111111] border border-neutral-200 dark:border-white/[0.1] focus:border-[#EB3B2D] focus:outline-none text-sm text-neutral-900 dark:text-white placeholder:text-neutral-500 transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Dynamic Series Filter Bar (Scales automatically across batches 1–50) */}
        <div
          role="tablist"
          aria-label="Filter blog articles by editorial series"
          className="mt-7 flex flex-wrap items-center gap-2"
        >
          {seriesOptions.map((series) => {
            const active = selectedSeries === series;
            const count =
              series === 'ALL'
                ? publishedPosts.length
                : publishedPosts.filter((p) => p.series === series).length;
            return (
              <button
                key={series}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedSeries(series)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-mono transition-colors cursor-pointer border ${
                  active
                    ? 'bg-[#EB3B2D] border-[#EB3B2D] text-white font-semibold'
                    : 'bg-white dark:bg-[#111111] border-neutral-200 dark:border-white/10 text-neutral-600 dark:text-neutral-400 hover:border-[#EB3B2D]/60 hover:text-neutral-950 dark:hover:text-white'
                }`}
              >
                {series === 'ALL' ? `All Articles (${count})` : `${series} (${count})`}
              </button>
            );
          })}
        </div>
        {/* Non-English Localized Catalog Banner */}
        {isNonDefaultLang && (
          <div className="mt-6 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-100/70 dark:bg-[#131313] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5 text-neutral-700 dark:text-neutral-300">
              {translatedCount > 0 ? (
                <Globe size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <Clock size={15} className="text-amber-500 shrink-0" />
              )}
              <span>
                Viewing <strong className="text-neutral-950 dark:text-white">{langMeta.englishName}</strong>{' '}
                (<span dir={langMeta.dir}>{langMeta.nativeName}</span>):{' '}
                <strong className="font-mono">{translatedCount}/{publishedPosts.length}</strong>{' '}
                monographs published in {langMeta.englishName}.
                {translatedCount < publishedPosts.length &&
                  ' Remaining monographs display English titles until background translation completes.'}
              </span>
            </div>
            <Link
              to="/blog"
              className="font-mono text-[11px] text-[#EB3B2D] hover:underline"
            >
              Switch to English
            </Link>
          </div>
        )}
      </section>

      {/* Main Editorial Catalog */}
      <section className="py-14 md:py-20 px-5 sm:px-8 lg:px-12 max-w-[1220px] mx-auto space-y-16">
        {filteredPosts.length === 0 ? (
          <div className="p-10 rounded-2xl bg-white dark:bg-[#111111] border border-neutral-200 dark:border-white/[0.08] text-center space-y-4">
            <h2 className="font-display text-xl font-semibold text-neutral-950 dark:text-white">
              No articles matched &ldquo;{searchQuery}&rdquo;.
            </h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-400">
              Try searching for terms such as neural networks, transformers, gradient descent, computer vision, or data pipelines.
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="px-4 py-2 rounded-xl bg-neutral-950 dark:bg-white text-white dark:text-black text-xs font-display font-semibold hover:opacity-90 transition-opacity"
            >
              Show All {publishedPosts.length} Articles
            </button>
          </div>
        ) : (
          <>
            {/* Tier 1: Lead Monograph */}
            {leadPost && (
              <div className="space-y-4">
                <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-neutral-500 dark:text-neutral-400">
                  Lead Monograph · Start the Series
                </div>
                <Link
                  to={getLocalizedBlogPath(activeLanguage, leadPost.slug)}
                  className="group grid grid-cols-1 lg:grid-cols-12 gap-8 items-center rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111111] hover:border-[#EB3B2D]/60 transition-colors overflow-hidden p-5 sm:p-7"
                >
                  <div
                    onContextMenu={(e) => e.preventDefault()}
                    className="lg:col-span-7 aspect-video w-full overflow-hidden rounded-xl bg-[#0c0c0c] select-none"
                  >
                    <img
                      src={leadPost.featuredImage}
                      alt={leadPost.featuredImageAlt}
                      width={1280}
                      height={720}
                      loading="eager"
                      draggable={false}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500 pointer-events-none select-none"
                    />
                  </div>
                  <div className="lg:col-span-5 space-y-4">
                    <div className="text-[11px] font-mono uppercase tracking-[0.15em] text-[#EB3B2D] tabular-nums">
                      Article {String(leadPost.number).padStart(2, '0')} ·{' '}
                      {leadPost.category} · {formatShortDate(leadPost.publishedAt)}
                    </div>
                    <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-[-0.02em] leading-[1.16] text-neutral-950 dark:text-white group-hover:text-[#EB3B2D] transition-colors [text-wrap:balance]">
                      {leadPost.title}
                    </h2>
                    <p className="text-sm sm:text-[15px] leading-relaxed text-neutral-600 dark:text-neutral-300">
                      {leadPost.excerpt}
                    </p>
                    <div className="pt-2 flex items-center justify-between border-t border-neutral-200 dark:border-white/[0.08] text-xs font-mono text-neutral-500 dark:text-neutral-400 tabular-nums">
                      <span>
                        {leadPost.readTimeMinutes} min read · {leadPost.sourceCount} sources
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-neutral-950 dark:text-white group-hover:text-[#EB3B2D] transition-colors font-medium">
                        <span>Read Monograph</span>
                        <ArrowRight size={13} />
                      </span>
                    </div>
                  </div>
                </Link>
              </div>
            )}

            {/* Tier 2: Core Technical Guides (Articles 02–05) */}
            {featuredGridPosts.length > 0 && (
              <div className="space-y-6">
                <div className="flex items-baseline justify-between border-b border-neutral-200 dark:border-white/[0.08] pb-3">
                  <h2 className="font-display text-lg sm:text-xl font-semibold text-neutral-950 dark:text-white">
                    Core Architectural Guides
                  </h2>
                  <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-neutral-500 tabular-nums">
                    Articles 02 – 05
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {featuredGridPosts.map((post) => (
                    <Link
                      key={post.slug}
                      to={getLocalizedBlogPath(activeLanguage, post.slug)}
                      className="group rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111111] hover:border-[#EB3B2D]/60 transition-colors overflow-hidden flex flex-col"
                    >
                      <div className="aspect-video w-full overflow-hidden bg-[#0c0c0c]">
                        <img
                          src={post.featuredImage}
                          alt={post.featuredImageAlt}
                          width={1280}
                          height={720}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                        />
                      </div>
                      <div className="p-6 space-y-3 flex-1 flex flex-col justify-between">
                        <div className="space-y-2.5">
                          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#EB3B2D] tabular-nums">
                            Article {String(post.number).padStart(2, '0')} ·{' '}
                            {post.readTimeMinutes} min read · {post.sourceCount} sources
                          </div>
                          <h3 className="font-display text-xl font-semibold leading-snug text-neutral-950 dark:text-white group-hover:text-[#EB3B2D] transition-colors [text-wrap:balance]">
                            {post.title}
                          </h3>
                          <p className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
                            {post.excerpt}
                          </p>
                        </div>
                        <div className="pt-4 mt-2 border-t border-neutral-200/80 dark:border-white/[0.06] flex items-center justify-between text-xs font-mono text-neutral-500">
                          <span>{formatShortDate(post.publishedAt)}</span>
                          <span className="inline-flex items-center gap-1 text-neutral-900 dark:text-neutral-200 group-hover:text-[#EB3B2D] transition-colors">
                            <span>Read</span>
                            <ArrowRight size={13} />
                          </span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Tier 3: Hardware, Paradigms, Data, NLP & Vision Archive (Articles 06–10 or Search Results) */}
            {archivePosts.length > 0 && (
              <div className="space-y-6">
                <div className="flex items-baseline justify-between border-b border-neutral-200 dark:border-white/[0.08] pb-3">
                  <h2 className="font-display text-lg sm:text-xl font-semibold text-neutral-950 dark:text-white">
                    {isFiltering
                      ? selectedSeries !== 'ALL' && !searchQuery.trim()
                        ? `${selectedSeries} (${archivePosts.length})`
                        : `Filtered Articles (${archivePosts.length})`
                      : 'Systems, Data, Language & Vision'}
                  </h2>
                  {!isFiltering && (
                    <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-neutral-500 tabular-nums">
                      Articles 06 – 10
                    </span>
                  )}
                </div>

                <div className="divide-y divide-neutral-200 dark:divide-white/[0.08] border-b border-neutral-200 dark:border-white/[0.08]">
                  {archivePosts.map((post) => (
                    <Link
                      key={post.slug}
                      to={getLocalizedBlogPath(activeLanguage, post.slug)}
                      className="group py-6 grid grid-cols-1 md:grid-cols-12 gap-5 items-center hover:bg-neutral-100/50 dark:hover:bg-white/[0.015] -mx-3 px-3 rounded-xl transition-colors"
                    >
                      <div className="md:col-span-3 aspect-video w-full overflow-hidden rounded-xl border border-neutral-200 dark:border-white/[0.08] bg-[#0c0c0c]">
                        <img
                          src={post.featuredImage}
                          alt={post.featuredImageAlt}
                          width={1280}
                          height={720}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                        />
                      </div>
                      <div className="md:col-span-7 space-y-2">
                        <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#EB3B2D] tabular-nums">
                          Article {String(post.number).padStart(2, '0')} ·{' '}
                          {post.category} · {formatShortDate(post.publishedAt)}
                        </div>
                        <h3 className="font-display text-lg sm:text-xl font-semibold leading-snug text-neutral-950 dark:text-white group-hover:text-[#EB3B2D] transition-colors">
                          {post.title}
                        </h3>
                        <p className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
                          {post.excerpt}
                        </p>
                      </div>
                      <div className="md:col-span-2 flex md:flex-col md:items-end justify-between gap-2 text-xs font-mono text-neutral-500 tabular-nums">
                        <span>{post.readTimeMinutes} min read</span>
                        <span>{post.sourceCount} sources</span>
                        <span className="inline-flex items-center gap-1 text-neutral-900 dark:text-white group-hover:text-[#EB3B2D] transition-colors">
                          <span>Read</span>
                          <ArrowRight size={13} />
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Batch 2 · Tier 2: Training, Optimization & Foundation Architectures (Articles 11–14) */}
            {batch2FeaturedPosts.length > 0 && (
              <div className="space-y-6 pt-4">
                <div className="flex items-baseline justify-between border-b border-neutral-200 dark:border-white/[0.08] pb-3">
                  <div className="space-y-1">
                    <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#EB3B2D]">
                      Batch 2 · Machine Learning &amp; Advanced AI
                    </div>
                    <h2 className="font-display text-lg sm:text-xl font-semibold text-neutral-950 dark:text-white">
                      Training, Optimization &amp; Generalization
                    </h2>
                  </div>
                  <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-neutral-500 tabular-nums">
                    Articles 11 – 14
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {batch2FeaturedPosts.map((post) => (
                    <Link
                      key={post.slug}
                      to={getLocalizedBlogPath(activeLanguage, post.slug)}
                      className="group rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111111] hover:border-[#EB3B2D]/60 transition-colors overflow-hidden flex flex-col"
                    >
                      <div className="aspect-video w-full overflow-hidden bg-[#0c0c0c]">
                        <img
                          src={post.featuredImage}
                          alt={post.featuredImageAlt}
                          width={1280}
                          height={720}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                        />
                      </div>
                      <div className="p-6 space-y-3 flex-1 flex flex-col justify-between">
                        <div className="space-y-2.5">
                          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#EB3B2D] tabular-nums">
                            Article {String(post.number).padStart(2, '0')} ·{' '}
                            {post.readTimeMinutes} min read · {post.sourceCount} sources
                          </div>
                          <h3 className="font-display text-xl font-semibold leading-snug text-neutral-950 dark:text-white group-hover:text-[#EB3B2D] transition-colors [text-wrap:balance]">
                            {post.title}
                          </h3>
                          <p className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
                            {post.excerpt}
                          </p>
                        </div>
                        <div className="pt-4 mt-2 border-t border-neutral-200/80 dark:border-white/[0.06] flex items-center justify-between text-xs font-mono text-neutral-500">
                          <span>{formatShortDate(post.publishedAt)}</span>
                          <span className="inline-flex items-center gap-1 text-neutral-900 dark:text-neutral-200 group-hover:text-[#EB3B2D] transition-colors">
                            <span>Read</span>
                            <ArrowRight size={13} />
                          </span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Batch 2 · Tier 3: Foundation Models, Transformers, Evaluation, AGI, Edge AI & Future Computing (Articles 15–20) */}
            {batch2ArchivePosts.length > 0 && (
              <div className="space-y-6">
                <div className="flex items-baseline justify-between border-b border-neutral-200 dark:border-white/[0.08] pb-3">
                  <h2 className="font-display text-lg sm:text-xl font-semibold text-neutral-950 dark:text-white">
                    Foundation Models, Transformers, Edge AI &amp; Future Computing
                  </h2>
                  <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-neutral-500 tabular-nums">
                    Articles 15 – 20
                  </span>
                </div>

                <div className="divide-y divide-neutral-200 dark:divide-white/[0.08] border-b border-neutral-200 dark:border-white/[0.08]">
                  {batch2ArchivePosts.map((post) => (
                    <Link
                      key={post.slug}
                      to={getLocalizedBlogPath(activeLanguage, post.slug)}
                      className="group py-6 grid grid-cols-1 md:grid-cols-12 gap-5 items-center hover:bg-neutral-100/50 dark:hover:bg-white/[0.015] -mx-3 px-3 rounded-xl transition-colors"
                    >
                      <div className="md:col-span-3 aspect-video w-full overflow-hidden rounded-xl border border-neutral-200 dark:border-white/[0.08] bg-[#0c0c0c]">
                        <img
                          src={post.featuredImage}
                          alt={post.featuredImageAlt}
                          width={1280}
                          height={720}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                        />
                      </div>
                      <div className="md:col-span-7 space-y-2">
                        <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#EB3B2D] tabular-nums">
                          Article {String(post.number).padStart(2, '0')} ·{' '}
                          {post.category} · {formatShortDate(post.publishedAt)}
                        </div>
                        <h3 className="font-display text-lg sm:text-xl font-semibold leading-snug text-neutral-950 dark:text-white group-hover:text-[#EB3B2D] transition-colors">
                          {post.title}
                        </h3>
                        <p className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
                          {post.excerpt}
                        </p>
                      </div>
                      <div className="md:col-span-2 flex md:flex-col md:items-end justify-between gap-2 text-xs font-mono text-neutral-500 tabular-nums">
                        <span>{post.readTimeMinutes} min read</span>
                        <span>{post.sourceCount} sources</span>
                        <span className="inline-flex items-center gap-1 text-neutral-900 dark:text-white group-hover:text-[#EB3B2D] transition-colors">
                          <span>Read</span>
                          <ArrowRight size={13} />
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Batch 3 · Tier 2: Generative AI, LLMs, Image & Video Synthesis (Articles 21–24) */}
            {batch3FeaturedPosts.length > 0 && (
              <div className="space-y-6 pt-4">
                <div className="flex items-baseline justify-between border-b border-neutral-200 dark:border-white/[0.08] pb-3">
                  <div className="space-y-1">
                    <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#EB3B2D]">
                      Batch 3 · Generative AI &amp; LLMs
                    </div>
                    <h2 className="font-display text-lg sm:text-xl font-semibold text-neutral-950 dark:text-white">
                      Generative AI, LLMs, Image &amp; Video Synthesis
                    </h2>
                  </div>
                  <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-neutral-500 tabular-nums">
                    Articles 21 – 24
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {batch3FeaturedPosts.map((post) => (
                    <Link
                      key={post.slug}
                      to={getLocalizedBlogPath(activeLanguage, post.slug)}
                      className="group rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111111] hover:border-[#EB3B2D]/60 transition-colors overflow-hidden flex flex-col"
                    >
                      <div className="aspect-video w-full overflow-hidden bg-[#0c0c0c]">
                        <img
                          src={post.featuredImage}
                          alt={post.featuredImageAlt}
                          width={1280}
                          height={720}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                        />
                      </div>
                      <div className="p-6 space-y-3 flex-1 flex flex-col justify-between">
                        <div className="space-y-2.5">
                          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#EB3B2D] tabular-nums">
                            Article {String(post.number).padStart(2, '0')} ·{' '}
                            {post.readTimeMinutes} min read · {post.sourceCount} sources
                          </div>
                          <h3 className="font-display text-xl font-semibold leading-snug text-neutral-950 dark:text-white group-hover:text-[#EB3B2D] transition-colors [text-wrap:balance]">
                            {post.title}
                          </h3>
                          <p className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
                            {post.excerpt}
                          </p>
                        </div>
                        <div className="pt-4 mt-2 border-t border-neutral-200/80 dark:border-white/[0.06] flex items-center justify-between text-xs font-mono text-neutral-500">
                          <span>{formatShortDate(post.publishedAt)}</span>
                          <span className="inline-flex items-center gap-1 text-neutral-900 dark:text-neutral-200 group-hover:text-[#EB3B2D] transition-colors">
                            <span>Read</span>
                            <ArrowRight size={13} />
                          </span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Batch 3 · Tier 3: Multimodal AI, Speech, Prompting, Context, RAG & Reliability (Articles 25–30) */}
            {batch3ArchivePosts.length > 0 && (
              <div className="space-y-6">
                <div className="flex items-baseline justify-between border-b border-neutral-200 dark:border-white/[0.08] pb-3">
                  <h2 className="font-display text-lg sm:text-xl font-semibold text-neutral-950 dark:text-white">
                    Multimodal AI, Speech, Prompting, Context, RAG &amp; Reliability
                  </h2>
                  <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-neutral-500 tabular-nums">
                    Articles 25 – 30
                  </span>
                </div>

                <div className="divide-y divide-neutral-200 dark:divide-white/[0.08] border-b border-neutral-200 dark:border-white/[0.08]">
                  {batch3ArchivePosts.map((post) => (
                    <Link
                      key={post.slug}
                      to={getLocalizedBlogPath(activeLanguage, post.slug)}
                      className="group py-6 grid grid-cols-1 md:grid-cols-12 gap-5 items-center hover:bg-neutral-100/50 dark:hover:bg-white/[0.015] -mx-3 px-3 rounded-xl transition-colors"
                    >
                      <div className="md:col-span-3 aspect-video w-full overflow-hidden rounded-xl border border-neutral-200 dark:border-white/[0.08] bg-[#0c0c0c]">
                        <img
                          src={post.featuredImage}
                          alt={post.featuredImageAlt}
                          width={1280}
                          height={720}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                        />
                      </div>
                      <div className="md:col-span-7 space-y-2">
                        <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#EB3B2D] tabular-nums">
                          Article {String(post.number).padStart(2, '0')} ·{' '}
                          {post.category} · {formatShortDate(post.publishedAt)}
                        </div>
                        <h3 className="font-display text-lg sm:text-xl font-semibold leading-snug text-neutral-950 dark:text-white group-hover:text-[#EB3B2D] transition-colors">
                          {post.title}
                        </h3>
                        <p className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
                          {post.excerpt}
                        </p>
                      </div>
                      <div className="md:col-span-2 flex md:flex-col md:items-end justify-between gap-2 text-xs font-mono text-neutral-500 tabular-nums">
                        <span>{post.readTimeMinutes} min read</span>
                        <span>{post.sourceCount} sources</span>
                        <span className="inline-flex items-center gap-1 text-neutral-900 dark:text-white group-hover:text-[#EB3B2D] transition-colors">
                          <span>Read</span>
                          <ArrowRight size={13} />
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* Cross-Site VIZRA Navigation Footer Strip */}
        <div className="pt-6 flex flex-wrap items-center justify-between gap-4 border-t border-neutral-200 dark:border-white/[0.08]">
          <div className="space-y-1">
            <div className="text-[11px] font-mono uppercase tracking-[0.15em] text-neutral-500">
              VIZRA Platform Resources
            </div>
            <p className="text-sm text-neutral-600 dark:text-neutral-400">
              Apply these AI foundations directly inside the Omnia 1.0 studio and technical documentation.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/editorial-policy"
              className="px-4 py-2 rounded-xl bg-neutral-100 dark:bg-[#171717] border border-neutral-200 dark:border-white/[0.1] hover:border-[#EB3B2D]/60 text-xs font-medium text-neutral-800 dark:text-neutral-200 transition-colors inline-flex items-center gap-2"
            >
              <span>Editorial Policy</span>
            </Link>
            <Link
              to="/authors"
              className="px-4 py-2 rounded-xl bg-neutral-100 dark:bg-[#171717] border border-neutral-200 dark:border-white/[0.1] hover:border-[#EB3B2D]/60 text-xs font-medium text-neutral-800 dark:text-neutral-200 transition-colors inline-flex items-center gap-2"
            >
              <span>Authors &amp; Reviewers</span>
            </Link>
            <Link
              to="/docs"
              className="px-4 py-2 rounded-xl bg-neutral-100 dark:bg-[#171717] border border-neutral-200 dark:border-white/[0.1] hover:border-[#EB3B2D]/60 text-xs font-medium text-neutral-800 dark:text-neutral-200 transition-colors inline-flex items-center gap-2"
            >
              <BookOpen size={14} className="text-[#EB3B2D]" />
              <span>Documentation</span>
            </Link>
            <Link
              to="/features"
              className="px-4 py-2 rounded-xl bg-neutral-100 dark:bg-[#171717] border border-neutral-200 dark:border-white/[0.1] hover:border-[#EB3B2D]/60 text-xs font-medium text-neutral-800 dark:text-neutral-200 transition-colors inline-flex items-center gap-2"
            >
              <Layers size={14} className="text-[#EB3B2D]" />
              <span>Platform Features</span>
            </Link>
            <Link
              to="/studio"
              className="px-4 py-2 rounded-xl bg-neutral-100 dark:bg-[#171717] border border-neutral-200 dark:border-white/[0.1] hover:border-[#EB3B2D]/60 text-xs font-medium text-neutral-800 dark:text-neutral-200 transition-colors inline-flex items-center gap-2"
            >
              <Cpu size={14} className="text-[#EB3B2D]" />
              <span>Creative Studio</span>
            </Link>
          </div>
        </div>
      </section>
    </PageLayout>
  );
};
