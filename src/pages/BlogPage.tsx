import React, {
  Suspense,
  lazy,
  startTransition,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronRight,
  Clock,
  FileText,
  Globe,
  Search,
  X,
} from 'lucide-react';
import { BlogPageShell } from '../components/blog/BlogPageShell';
import { BlogEditorialHero } from '../components/blog/BlogEditorialHero';

const BlogArticleView = lazy(() =>
  import('../components/blog/BlogArticleView').then((m) => ({
    default: m.BlogArticleView,
  }))
);
import { BlogCategorySection } from '../components/blog/BlogCategorySection';
import {
  EditorialArticleCard,
  LeadMonographCard,
} from '../components/blog/BlogEditorialCards';
import { BlogNewsletterSection } from '../components/blog/BlogNewsletterSection';
import type { LanguageCoverageItem } from '../components/blog/BlogLanguageSelector';
import { getPublishedBlogSummaries } from '../data/blogSummaries';
import { getPreloadedBlogPost, loadPublishedBlogPost } from '../data/blogPostLoader';
import { getPreloadedBlogArticleView } from '../routes/preloadInitialRoute';
import type { BlogPost, BlogPostSummary } from '../data/blog/types';
import {
  BLOG_CATEGORIES,
  getArticlesForCategory,
  getBlogCategoryBySlug,
  getCategoryArticleCounts,
  resolveArticleCategorySlug,
  selectFeaturedArticles,
  type BlogCategorySlug,
} from '../data/blogCategories';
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
import type { RouteSeoPayload } from '../seo/routeMetadata';

const SUGGESTED_SEARCH_TOPICS = [
  'transformers',
  'neural networks',
  'fine-tuning',
  'RAG',
  'prompt engineering',
  'hallucinations',
];

const ARTICLES_PER_PAGE = 9;

export const BlogPage: React.FC = () => {
  const params = useParams<{ lang?: string; slug?: string; categorySlug?: string }>();
  const location = useLocation();
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | BlogCategorySlug>('ALL');
  const [visibleCount, setVisibleCount] = useState(ARTICLES_PER_PAGE);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [articleSeoOverride, setArticleSeoOverride] = useState<RouteSeoPayload | null>(null);
  const [indexSeoOverride, setIndexSeoOverride] = useState<RouteSeoPayload | null>(null);

  const activeCategoryDef = useMemo(
    () => (params.categorySlug ? getBlogCategoryBySlug(params.categorySlug) : undefined),
    [params.categorySlug]
  );
  const isUnknownCategoryRoute = Boolean(params.categorySlug && !activeCategoryDef);

  // Disambiguate /blog, /blog/category/:categorySlug, /blog/:lang, /blog/:slug, and /blog/:lang/:slug
  const { activeLanguage, activeSlug, isInvalidLanguageRoute } = useMemo(() => {
    if (params.categorySlug) {
      return {
        activeLanguage: DEFAULT_BLOG_LANGUAGE,
        activeSlug: undefined,
        isInvalidLanguageRoute: false,
      };
    }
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
  }, [params.categorySlug, params.lang, params.slug]);

  const langMeta = useMemo(
    () => getBlogLanguageOrDefault(activeLanguage),
    [activeLanguage]
  );

  // Reset pagination & local category filter when navigating across blog routes
  useEffect(() => {
    setVisibleCount(ARTICLES_PER_PAGE);
    setSearchQuery('');
    setSelectedCategory('ALL');
  }, [params.categorySlug, params.slug, params.lang]);

  // Support /blog?focus=search from article page navbar
  useEffect(() => {
    const query = new URLSearchParams(location.search);
    if (query.get('focus') === 'search' && searchInputRef.current) {
      window.setTimeout(() => searchInputRef.current?.focus(), 120);
    }
  }, [location.search]);

  const staticPublishedPosts = useMemo(() => getPublishedBlogSummaries(), []);
  const preloadedPost = useMemo(
    () => (activeSlug && !isInvalidLanguageRoute ? getPreloadedBlogPost(activeSlug) : undefined),
    [activeSlug, isInvalidLanguageRoute]
  );
  const [staticActivePost, setStaticActivePost] = useState<BlogPost | undefined>(preloadedPost);
  const [loadingStaticPost, setLoadingStaticPost] = useState<boolean>(
    Boolean(activeSlug && !isInvalidLanguageRoute && !preloadedPost)
  );

  // Dynamically load individual static article chunk on demand
  useEffect(() => {
    if (!activeSlug || isInvalidLanguageRoute) {
      setStaticActivePost(undefined);
      setLoadingStaticPost(false);
      return;
    }
    const cached = getPreloadedBlogPost(activeSlug);
    if (cached) {
      setStaticActivePost(cached);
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

  // Fetch localized blog listing when on index or category page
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
          if (res.status === 404 && active) setArticleNotFoundRemote(true);
          return null;
        }
        return (await res.json()) as LocalizedBlogArticleResponse;
      })
      .then((data) => {
        if (active) setLocalizedArticleResp(data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingArticle(false);
      });
    return () => {
      active = false;
    };
  }, [activeLanguage, activeSlug, isInvalidLanguageRoute]);

  // Merge localized titles/excerpts and any dynamically published backend articles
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
        author: 'VIZRA Editorial Research',
        authorRole: 'AI Engineering & Technical Editorial Desk',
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

  // Sort latest-first for the Latest Articles feed while preserving deterministic tie-breaking
  const latestSortedPosts = useMemo(() => {
    return [...publishedPosts].sort((a, b) => {
      const dateDiff = (b.publishedAt || '').localeCompare(a.publishedAt || '');
      if (dateDiff !== 0) return dateDiff;
      return b.number - a.number;
    });
  }, [publishedPosts]);

  // Real dynamic counts per editorial category (zero fabricated numbers)
  const categoryCounts = useMemo(
    () => getCategoryArticleCounts(publishedPosts),
    [publishedPosts]
  );

  // Curated Featured Articles (1 lead + 3 supporting from real published records)
  const featuredSelection = useMemo(
    () => selectFeaturedArticles(publishedPosts),
    [publishedPosts]
  );

  const activePost: BlogPost | undefined =
    localizedArticleResp?.article || staticActivePost;

  // Filtered list for Latest Articles & Search (uses deferred query to keep typing INP snappy)
  const filteredLatestPosts = useMemo(() => {
    const q = deferredSearchQuery.trim().toLowerCase();
    return latestSortedPosts.filter((post) => {
      const catSlug = resolveArticleCategorySlug(post);
      if (selectedCategory !== 'ALL' && catSlug !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      const catDef = getBlogCategoryBySlug(catSlug);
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
        (catDef?.name.toLowerCase().includes(q) ?? false) ||
        (catDef?.topics.some((t) => t.toLowerCase().includes(q)) ?? false)
      );
    });
  }, [latestSortedPosts, deferredSearchQuery, selectedCategory]);

  // Filtered list for Dedicated Category Page (/blog/category/:categorySlug)
  const categoryPagePosts = useMemo(() => {
    if (!activeCategoryDef) return [];
    const base = getArticlesForCategory(latestSortedPosts, activeCategoryDef.slug);
    const q = deferredSearchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (post) =>
        post.title.toLowerCase().includes(q) ||
        post.description.toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q) ||
        post.primaryKeyword.toLowerCase().includes(q) ||
        post.secondaryKeywords.some((kw) => kw.toLowerCase().includes(q))
    );
  }, [activeCategoryDef, latestSortedPosts, deferredSearchQuery]);

  // Dynamically load routeMetadata only when computing article or localized index overrides
  useEffect(() => {
    if (!activeSlug || !activePost) {
      setArticleSeoOverride(null);
      return;
    }
    let cancelled = false;
    const isTranslatedAndPublished =
      activeLanguage === DEFAULT_BLOG_LANGUAGE ||
      Boolean(localizedArticleResp && !localizedArticleResp.isFallbackToSource);
    const publishedLangCodes = localizedArticleResp?.publishedLanguageCodes || [
      DEFAULT_BLOG_LANGUAGE,
    ];
    void import('../seo/routeMetadata').then(({ buildLocalizedBlogArticleSeoPayload }) => {
      if (cancelled) return;
      setArticleSeoOverride(
        buildLocalizedBlogArticleSeoPayload({
          post: activePost,
          requestedLanguageCode: activeLanguage,
          isTranslatedAndPublished,
          publishedLanguageCodes: publishedLangCodes,
        })
      );
    });
    return () => {
      cancelled = true;
    };
  }, [activeSlug, activePost, activeLanguage, localizedArticleResp]);

  useEffect(() => {
    if (
      activeSlug ||
      activeCategoryDef ||
      isInvalidLanguageRoute ||
      activeLanguage === DEFAULT_BLOG_LANGUAGE
    ) {
      setIndexSeoOverride(null);
      return;
    }
    let cancelled = false;
    const hasPublished = (localizedListing?.translatedPublishedCount ?? 0) > 0;
    void import('../seo/routeMetadata').then(({ resolveRouteSeoPayload }) => {
      if (cancelled) return;
      setIndexSeoOverride(
        resolveRouteSeoPayload(`/blog/${langMeta.code}`, {
          noindex: !hasPublished,
          robotsOverride: hasPublished ? 'index, follow' : 'noindex, follow',
          htmlLang: langMeta.bcp47,
          htmlDir: langMeta.dir,
          ogLocale: langMeta.ogLocale,
        })
      );
    });
    return () => {
      cancelled = true;
    };
  }, [activeSlug, activeCategoryDef, isInvalidLanguageRoute, activeLanguage, localizedListing, langMeta]);

  const handleFocusSearch = () => {
    if (searchInputRef.current) {
      searchInputRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      window.setTimeout(() => searchInputRef.current?.focus(), 140);
    }
  };

  // 1. Individual Article View (/blog/:slug or /blog/:lang/:slug)
  if (activeSlug && !isInvalidLanguageRoute && activePost) {
    const PreloadedArticleView = getPreloadedBlogArticleView();
    const articleViewProps = {
      post: activePost,
      allPosts: publishedPosts,
      languageCode: activeLanguage,
      isFallbackToSource:
        activeLanguage !== DEFAULT_BLOG_LANGUAGE
          ? localizedArticleResp
            ? localizedArticleResp.isFallbackToSource
            : true
          : false,
      translationStatus: localizedArticleResp?.translationStatus || 'completed',
      translationMeta: localizedArticleResp?.translationMeta,
      availableLanguages: localizedArticleResp?.availableLanguages,
      loadingTranslation: loadingArticle,
    };

    return (
      <BlogPageShell
        title={activePost.seoTitle}
        description={activePost.description}
        canonicalPath={getLocalizedBlogPath(activeLanguage, activePost.slug)}
        seoPayloadOverride={articleSeoOverride}
      >
        {PreloadedArticleView ? (
          <PreloadedArticleView {...articleViewProps} />
        ) : (
          <Suspense
            fallback={
              <section className="py-24 px-4 sm:px-6 lg:px-10 max-w-[740px] mx-auto space-y-5">
                <div className="h-4 w-40 rounded bg-[#F1F3F4] dark:bg-[#16161B] animate-pulse" />
                <div className="h-10 w-5/6 rounded bg-[#F1F3F4] dark:bg-[#16161B] animate-pulse" />
                <div className="h-5 w-3/4 rounded bg-[#F1F3F4] dark:bg-[#16161B] animate-pulse" />
                <div className="aspect-[16/9] w-full rounded-xl bg-[#F3F4F6] dark:bg-[#16161B] animate-pulse" />
              </section>
            }
          >
            <BlogArticleView {...articleViewProps} />
          </Suspense>
        )}
      </BlogPageShell>
    );
  }

  // 2. Loading State for Individual Article Chunk
  if (
    activeSlug &&
    !isInvalidLanguageRoute &&
    !activePost &&
    (loadingStaticPost || loadingArticle) &&
    !articleNotFoundRemote
  ) {
    const activeSummary = publishedPosts.find((p) => p.slug === activeSlug);
    return (
      <BlogPageShell
        title={activeSummary?.seoTitle || 'VIZRA Blog — Technical Guides & Research'}
        description={
          activeSummary?.description ||
          'Explore primary-source AI, machine learning, hardware, and cybersecurity guides on the VIZRA Blog.'
        }
        canonicalPath={getLocalizedBlogPath(activeLanguage, activeSlug)}
      >
        <section className="py-24 px-4 sm:px-6 lg:px-10 max-w-[740px] mx-auto space-y-5">
          <div className="h-4 w-40 rounded bg-[#F1F3F4] dark:bg-[#16161B] animate-pulse" />
          <div className="h-10 w-5/6 rounded bg-[#F1F3F4] dark:bg-[#16161B] animate-pulse" />
          <div className="h-5 w-3/4 rounded bg-[#F1F3F4] dark:bg-[#16161B] animate-pulse" />
          <div className="aspect-[16/9] w-full rounded-xl bg-[#F3F4F6] dark:bg-[#16161B] animate-pulse" />
        </section>
      </BlogPageShell>
    );
  }

  // 3. Dedicated Crawlable Category Page (/blog/category/:categorySlug)
  if (activeCategoryDef) {
    const totalInCategory = categoryCounts[activeCategoryDef.slug] ?? 0;
    const otherCategories = BLOG_CATEGORIES.filter((c) => c.slug !== activeCategoryDef.slug);

    return (
      <BlogPageShell
        title={activeCategoryDef.seoTitle}
        description={activeCategoryDef.seoDescription}
        canonicalPath={`/blog/category/${activeCategoryDef.slug}`}
        onFocusSearch={handleFocusSearch}
      >
        {/* Category Header */}
        <section className="border-b border-[#E5E7EB] dark:border-white/[0.08] bg-white dark:bg-[#090909]">
          <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-10 pt-8 pb-10 sm:pt-10 sm:pb-12">
            {/* Breadcrumb Navigation */}
            <nav
              aria-label="Breadcrumb"
              className="mb-6 flex flex-wrap items-center gap-1.5 text-[13px] text-[#5F6368] dark:text-neutral-400"
            >
              <Link to="/" className="hover:text-[#1F2328] dark:hover:text-white transition-colors">
                Home
              </Link>
              <ChevronRight size={13} className="text-[#9CA3AF] dark:text-neutral-600" aria-hidden="true" />
              <Link to="/blog" className="hover:text-[#1F2328] dark:hover:text-white transition-colors">
                Blog
              </Link>
              <ChevronRight size={13} className="text-[#9CA3AF] dark:text-neutral-600" aria-hidden="true" />
              <span className="text-[#1F2328] dark:text-neutral-100 font-medium">{activeCategoryDef.name}</span>
            </nav>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              <div className="lg:col-span-7 space-y-4">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] tabular-nums">
                  <span className="font-semibold text-[#C81E1E] dark:text-[#FF6B5E]">Category</span>
                  <span aria-hidden="true" className="text-[#D1D5DB] dark:text-neutral-600">·</span>
                  <span className="text-[#5F6368] dark:text-neutral-400">
                    {totalInCategory === 1
                      ? '1 published article'
                      : totalInCategory > 1
                      ? `${totalInCategory} published articles`
                      : 'Upcoming collection'}
                  </span>
                </div>

                <h1 className="font-display text-[2rem] sm:text-[2.5rem] font-semibold tracking-[-0.025em] leading-[1.15] text-[#1F2328] dark:text-white [text-wrap:balance]">
                  {activeCategoryDef.name}
                </h1>

                <p className="text-[16px] leading-[1.65] text-[#5F6368] dark:text-neutral-400 max-w-[60ch]">
                  {activeCategoryDef.description}
                </p>

                <div className="pt-1 space-y-1">
                  <div className="text-[12px] font-semibold text-[#3C4043] dark:text-neutral-300">
                    Topics covered
                  </div>
                  <p className="text-[13.5px] text-[#5F6368] dark:text-neutral-400 leading-relaxed">
                    {activeCategoryDef.topics.join(' · ')}
                  </p>
                </div>

                {totalInCategory > 0 && (
                  <div className="pt-2 max-w-[440px] relative">
                    <label htmlFor="vizra-blog-search" className="sr-only">
                      Search within {activeCategoryDef.name}
                    </label>
                    <Search
                      size={15}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5F6368] dark:text-neutral-400 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      ref={searchInputRef}
                      id="vizra-blog-search"
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={`Search in ${activeCategoryDef.name}...`}
                      className="w-full h-11 pl-10 pr-12 rounded-lg bg-[#F8F9FA] dark:bg-[#111115] focus:bg-white dark:focus:bg-[#16161B] border border-[#D1D5DB] dark:border-white/[0.14] focus:border-[#C81E1E] dark:focus:border-[#EB3B2D] focus:outline-none focus:ring-2 focus:ring-[#C81E1E]/15 dark:focus:ring-[#EB3B2D]/25 text-[14px] text-[#1F2328] dark:text-neutral-100 placeholder:text-[#70757A] dark:placeholder:text-neutral-500"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear search"
                        className="absolute right-0 top-1/2 -translate-y-1/2 h-11 w-11 rounded-md inline-flex items-center justify-center text-[#5F6368] dark:text-neutral-400 hover:text-[#1F2328] dark:hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E]"
                      >
                        <X size={16} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="lg:col-span-5">
                <div className="aspect-[16/9] w-full overflow-hidden rounded-xl border border-[#E5E7EB] dark:border-white/[0.08] bg-[#F3F4F6] dark:bg-[#16161B]">
                  <img
                    src={activeCategoryDef.image}
                    alt={activeCategoryDef.imageAlt}
                    width={1280}
                    height={720}
                    loading="eager"
                    fetchPriority="high"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Category Editorial Introduction & Curated Reading Order */}
        <section className="py-10 sm:py-12 border-b border-[#E5E7EB] dark:border-white/[0.08] bg-[#FAFAFB] dark:bg-[#0D0D10]">
          <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            <div className="lg:col-span-7 space-y-4">
              <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-[#1F2328] dark:text-neutral-100">
                Editorial Guide to {activeCategoryDef.name}
              </h2>
              {activeCategoryDef.editorialIntro.map((para, idx) => (
                <p
                  key={idx}
                  className="text-[15px] leading-[1.72] text-[#3C4043] dark:text-neutral-300"
                >
                  {para}
                </p>
              ))}
            </div>

            {activeCategoryDef.curatedReadingOrder.length > 0 && (
              <aside className="lg:col-span-5 rounded-xl border border-[#E5E7EB] dark:border-white/[0.08] bg-white dark:bg-[#111115] p-5 sm:p-6 space-y-4">
                <div className="space-y-1">
                  <div className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-[#C81E1E] dark:text-[#FF6B5E]">
                    Recommended Sequence
                  </div>
                  <h3 className="font-display text-lg font-semibold text-[#1F2328] dark:text-neutral-100">
                    Curated Reading Order
                  </h3>
                </div>
                <ol className="space-y-3">
                  {activeCategoryDef.curatedReadingOrder.map((step, idx) => (
                    <li
                      key={step.slug}
                      className="flex items-start gap-3 pb-3 border-b border-[#F1F3F4] dark:border-white/[0.06] last:border-b-0 last:pb-0"
                    >
                      <span className="shrink-0 w-6 h-6 rounded-md bg-[#FEF2F2] dark:bg-[#EB3B2D]/15 text-[#C81E1E] dark:text-[#FF6B5E] text-[12px] font-semibold inline-flex items-center justify-center tabular-nums mt-0.5">
                        {idx + 1}
                      </span>
                      <div className="min-w-0 space-y-0.5">
                        <Link
                          to={`/blog/${step.slug}`}
                          className="text-[14px] font-semibold text-[#1F2328] dark:text-neutral-100 hover:text-[#C81E1E] dark:hover:text-[#FF6B5E] transition-colors leading-snug block"
                        >
                          {step.label}
                        </Link>
                        <p className="text-[12.5px] text-[#5F6368] dark:text-neutral-400 leading-relaxed">
                          {step.rationale}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </aside>
            )}
          </div>
        </section>

        {/* Category Articles Grid or Honest Empty State */}
        <section className="py-12 sm:py-16 max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-10 space-y-14">
          {totalInCategory === 0 ? (
            <div className="space-y-10">
              <div className="rounded-xl border border-[#E5E7EB] dark:border-white/[0.08] bg-[#F8F9FA] dark:bg-[#111115] p-8 sm:p-10 max-w-3xl space-y-4">
                <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#1F2328] dark:text-neutral-100">
                  New {activeCategoryDef.name} guides are in editorial preparation
                </h2>
                <p className="text-[15px] leading-relaxed text-[#5F6368] dark:text-neutral-400">
                  Every article published on VIZRA undergoes primary-source verification and dual human technical review before going live. No articles are published in {activeCategoryDef.name} yet—subscribe below or browse our currently published technical guides in the meantime.
                </p>
                <div className="pt-1">
                  <Link
                    to="/blog"
                    className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#C81E1E] dark:text-[#FF6B5E] hover:underline underline-offset-4"
                  >
                    <ArrowLeft size={14} aria-hidden="true" />
                    <span>Browse all {publishedPosts.length} published articles</span>
                  </Link>
                </div>
              </div>

              <div className="space-y-5">
                <h2 className="font-display text-xl font-semibold text-[#1F2328] dark:text-neutral-100">
                  Recommended reading from other categories
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {featuredSelection.supporting.map((post) => (
                    <EditorialArticleCard
                      key={post.slug}
                      post={post}
                      activeLanguage={activeLanguage}
                    />
                  ))}
                </div>
              </div>
            </div>
          ) : categoryPagePosts.length === 0 ? (
            <div className="rounded-xl border border-[#E5E7EB] dark:border-white/[0.08] bg-[#F8F9FA] dark:bg-[#111115] p-8 sm:p-10 text-center space-y-4">
              <h2 className="font-display text-xl font-semibold text-[#1F2328] dark:text-neutral-100">
                No articles matched &ldquo;{searchQuery}&rdquo; in {activeCategoryDef.name}
              </h2>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#C81E1E] hover:bg-[#B91C1C] text-white text-[13.5px] font-medium cursor-pointer"
              >
                Clear search
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-[#1F2328] dark:text-neutral-100">
                All Articles in {activeCategoryDef.name} ({categoryPagePosts.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {categoryPagePosts.map((post) => (
                  <EditorialArticleCard
                    key={post.slug}
                    post={post}
                    activeLanguage={activeLanguage}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Other Categories Navigation */}
          <div className="pt-10 border-t border-[#E5E7EB] dark:border-white/[0.08] space-y-5">
            <h2 className="font-display text-lg font-semibold text-[#1F2328] dark:text-neutral-100">
              Explore other categories
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {otherCategories.map((cat) => {
                const cnt = categoryCounts[cat.slug] ?? 0;
                return (
                  <Link
                    key={cat.slug}
                    to={`/blog/category/${cat.slug}`}
                    className="group p-4 rounded-xl border border-[#E5E7EB] dark:border-white/[0.08] bg-white dark:bg-[#111115] hover:border-[#BDBDBD] dark:hover:border-white/[0.18] transition-colors flex flex-col justify-between gap-2"
                  >
                    <div className="text-[14px] font-semibold text-[#1F2328] dark:text-neutral-100 group-hover:text-[#C81E1E] dark:group-hover:text-[#FF6B5E] transition-colors">
                      {cat.name}
                    </div>
                    <div className="flex items-center justify-between text-[12px] text-[#5F6368] dark:text-neutral-400 tabular-nums">
                      <span>{cnt > 0 ? `${cnt} articles` : 'Upcoming'}</span>
                      <ArrowRight
                        size={13}
                        className="group-hover:text-[#C81E1E] dark:group-hover:text-[#FF6B5E] transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        <BlogNewsletterSection />
      </BlogPageShell>
    );
  }

  // 4. Not Found (Article, Language, or Category)
  if (
    isUnknownCategoryRoute ||
    isInvalidLanguageRoute ||
    (activeSlug && !activePost && !loadingStaticPost && (!loadingArticle || articleNotFoundRemote))
  ) {
    return (
      <BlogPageShell
        title="Page Not Found — VIZRA Blog"
        description="The requested blog page does not match a published article or category. Browse all verified articles on the VIZRA Blog."
        canonicalPath={null}
        noindex={true}
      >
        <section className="py-20 px-4 sm:px-6 lg:px-10 max-w-2xl mx-auto">
          <div className="p-8 sm:p-10 rounded-xl bg-[#F8F9FA] dark:bg-[#111115] border border-[#E5E7EB] dark:border-white/[0.08] space-y-5 text-center">
            <div className="w-11 h-11 rounded-lg bg-white dark:bg-[#16161B] border border-[#E5E7EB] dark:border-white/[0.1] flex items-center justify-center text-[#C81E1E] dark:text-[#FF6B5E] mx-auto">
              <FileText size={20} aria-hidden="true" />
            </div>
            <div className="space-y-2">
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1F2328] dark:text-white">
                Content not found
              </h1>
              <p className="text-[15px] text-[#5F6368] dark:text-neutral-400 leading-relaxed">
                The requested address does not match a published article, category, or supported language edition.
              </p>
            </div>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/blog"
                className="px-4 py-2.5 rounded-lg bg-[#C81E1E] hover:bg-[#B91C1C] text-white text-[13.5px] font-medium inline-flex items-center gap-2 transition-colors"
              >
                <ArrowLeft size={14} aria-hidden="true" />
                <span>Back to Blog</span>
              </Link>
              <Link
                to="/docs"
                className="px-4 py-2.5 rounded-lg bg-white dark:bg-[#16161B] border border-[#D1D5DB] dark:border-white/[0.14] hover:border-[#9CA3AF] dark:hover:border-white/[0.26] text-[13.5px] font-medium text-[#1F2328] dark:text-neutral-100 inline-flex items-center gap-2 transition-colors"
              >
                <BookOpen size={14} className="text-[#C81E1E] dark:text-[#FF6B5E]" aria-hidden="true" />
                <span>Documentation</span>
              </Link>
            </div>
          </div>
        </section>
      </BlogPageShell>
    );
  }

  const isSearching = searchQuery.trim().length > 0;
  const isFiltering = isSearching || selectedCategory !== 'ALL';
  const isNonDefaultLang = activeLanguage !== DEFAULT_BLOG_LANGUAGE;
  const translatedCount = localizedListing?.translatedPublishedCount ?? 0;
  const paginatedLatestPosts = filteredLatestPosts.slice(0, visibleCount);
  const hasMoreLatest = visibleCount < filteredLatestPosts.length;

  // 5. Primary Blog Homepage (/blog or /blog/:lang)
  return (
    <BlogPageShell
      title={
        isNonDefaultLang
          ? `VIZRA Blog (${langMeta.nativeName} · ${langMeta.englishName}) — AI & Engineering Knowledge`
          : 'VIZRA Blog — Practical AI Guides, Tutorials & Technical Documentation'
      }
      description="Explore practical AI guides, machine learning deep dives, hardware explainers, cybersecurity research, and technical tutorials on the VIZRA Blog."
      canonicalPath={getLocalizedBlogPath(activeLanguage)}
      seoPayloadOverride={indexSeoOverride}
      onFocusSearch={handleFocusSearch}
    >
      {/* Section B: Editorial Introduction + Live Search */}
      <BlogEditorialHero
        totalArticles={publishedPosts.length}
        totalCategories={BLOG_CATEGORIES.length}
        totalLanguages={TOTAL_BLOG_LANGUAGES}
        searchQuery={searchQuery}
        onSearchChange={(val) => {
          setSearchQuery(val);
          setVisibleCount(ARTICLES_PER_PAGE);
        }}
        filteredCount={filteredLatestPosts.length}
        isFiltering={isFiltering}
        activeLanguage={activeLanguage}
        languageCoverage={languageCoverage}
        featuredHighlight={featuredSelection.lead}
        searchInputRef={searchInputRef}
      />

      {/* Non-English Localized Catalog Banner */}
      {isNonDefaultLang && (
        <div className="border-b border-[#E5E7EB] dark:border-white/[0.08] bg-[#F8F9FA] dark:bg-[#0D0D10]">
          <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-10 py-3 flex flex-wrap items-center justify-between gap-3 text-[13px] text-[#3C4043] dark:text-neutral-300">
            <div className="flex items-center gap-2 min-w-0">
              {translatedCount > 0 ? (
                <Globe size={15} className="text-[#15803D] dark:text-emerald-400 shrink-0" aria-hidden="true" />
              ) : (
                <Clock size={15} className="text-[#B45309] dark:text-amber-400 shrink-0" aria-hidden="true" />
              )}
              <span>
                Viewing <strong className="text-[#1F2328] dark:text-white">{langMeta.englishName}</strong> (
                <span dir={langMeta.dir}>{langMeta.nativeName}</span>):{' '}
                <strong className="tabular-nums text-[#1F2328] dark:text-white">
                  {translatedCount}/{publishedPosts.length}
                </strong>{' '}
                articles published in {langMeta.englishName}.
              </span>
            </div>
            <Link
              to="/blog"
              className="text-[13px] font-medium text-[#C81E1E] dark:text-[#FF6B5E] hover:underline underline-offset-4 whitespace-nowrap"
            >
              Switch to English
            </Link>
          </div>
        </div>
      )}

      {/* Section C: Explore Categories (Hidden only when actively typing a search query so results appear immediately) */}
      {!isSearching && <BlogCategorySection counts={categoryCounts} />}

      {/* Section D: Featured Articles (1 Lead + 3 Supporting) */}
      {!isSearching && featuredSelection.lead && (
        <section
          aria-labelledby="featured-articles-heading"
          className="py-12 sm:py-16 border-b border-[#E5E7EB] dark:border-white/[0.08] bg-[#FAFAFB] dark:bg-[#0D0D10]"
        >
          <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-10 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="space-y-1.5">
                <h2
                  id="featured-articles-heading"
                  className="font-display text-2xl sm:text-[1.75rem] font-semibold tracking-[-0.02em] text-[#1F2328] dark:text-neutral-100"
                >
                  Featured articles
                </h2>
                <p className="text-[14.5px] text-[#5F6368] dark:text-neutral-400">
                  Essential starting guides across artificial intelligence, model adaptation, reliability, and future computing.
                </p>
              </div>
              <Link
                to="/editorial-policy"
                className="text-[13.5px] font-medium text-[#C81E1E] dark:text-[#FF6B5E] hover:underline underline-offset-4 whitespace-nowrap"
              >
                Editorial standards
              </Link>
            </div>

            <div className="space-y-6">
              <LeadMonographCard
                post={featuredSelection.lead}
                activeLanguage={activeLanguage}
              />

              {featuredSelection.supporting.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {featuredSelection.supporting.map((post) => (
                    <EditorialArticleCard
                      key={post.slug}
                      post={post}
                      activeLanguage={activeLanguage}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Section E: Latest Articles with Category Filters, Live Search & Load More */}
      <section
        id="latest-articles"
        aria-labelledby="latest-articles-heading"
        className="py-12 sm:py-16 bg-white dark:bg-[#090909] scroll-mt-20"
      >
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-10 space-y-8">
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="space-y-1">
                <h2
                  id="latest-articles-heading"
                  className="font-display text-2xl sm:text-[1.75rem] font-semibold tracking-[-0.02em] text-[#1F2328] dark:text-neutral-100"
                >
                  {isSearching ? `Search results for “${searchQuery.trim()}”` : 'Latest articles'}
                </h2>
                <p className="text-[14.5px] text-[#5F6368] dark:text-neutral-400 tabular-nums">
                  Showing {paginatedLatestPosts.length} of {filteredLatestPosts.length}{' '}
                  {filteredLatestPosts.length === 1 ? 'article' : 'articles'}
                  {selectedCategory !== 'ALL'
                    ? ` in ${getBlogCategoryBySlug(selectedCategory)?.name}`
                    : ''}
                </p>
              </div>

              {isFiltering && (
                <button
                  type="button"
                  onClick={() => {
                    startTransition(() => {
                      setSearchQuery('');
                      setSelectedCategory('ALL');
                      setVisibleCount(ARTICLES_PER_PAGE);
                    });
                  }}
                  className="self-start sm:self-auto min-h-[44px] px-4 py-2 rounded-lg border border-[#D1D5DB] dark:border-white/[0.14] hover:border-[#9CA3AF] dark:hover:border-white/[0.26] text-[13px] font-medium text-[#3C4043] dark:text-neutral-300 hover:text-[#1F2328] dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  Reset filters
                </button>
              )}
            </div>

            {/* Clean Segmented Interactive Category Filter Bar */}
            <div
              role="tablist"
              aria-label="Filter latest articles by category"
              className="flex flex-wrap items-center gap-2 pb-1 border-b border-[#E5E7EB] dark:border-white/[0.08]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={selectedCategory === 'ALL'}
                onClick={() => {
                  startTransition(() => {
                    setSelectedCategory('ALL');
                    setVisibleCount(ARTICLES_PER_PAGE);
                  });
                }}
                className={`min-h-[44px] px-3.5 py-2.5 text-[13.5px] font-medium border-b-2 -mb-[5px] transition-colors cursor-pointer whitespace-nowrap ${
                  selectedCategory === 'ALL'
                    ? 'border-[#C81E1E] dark:border-[#FF6B5E] text-[#C81E1E] dark:text-[#FF6B5E]'
                    : 'border-transparent text-[#5F6368] dark:text-neutral-400 hover:text-[#1F2328] dark:hover:text-white'
                }`}
              >
                All ({publishedPosts.length})
              </button>
              {BLOG_CATEGORIES.map((cat) => {
                const count = categoryCounts[cat.slug] ?? 0;
                const active = selectedCategory === cat.slug;
                return (
                  <button
                    key={cat.slug}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      startTransition(() => {
                        setSelectedCategory(cat.slug);
                        setVisibleCount(ARTICLES_PER_PAGE);
                      });
                    }}
                    className={`min-h-[44px] px-3.5 py-2.5 text-[13.5px] font-medium border-b-2 -mb-[5px] transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                      active
                        ? 'border-[#C81E1E] dark:border-[#FF6B5E] text-[#C81E1E] dark:text-[#FF6B5E]'
                        : 'border-transparent text-[#5F6368] dark:text-neutral-400 hover:text-[#1F2328] dark:hover:text-white'
                    }`}
                  >
                    {cat.shortName} ({count})
                  </button>
                );
              })}
            </div>
          </div>

          {filteredLatestPosts.length === 0 ? (
            <div className="rounded-xl border border-[#E5E7EB] dark:border-white/[0.08] bg-[#F8F9FA] dark:bg-[#111115] p-8 sm:p-12 text-center space-y-5">
              <div className="space-y-2">
                <h3 className="font-display text-xl font-semibold text-[#1F2328] dark:text-neutral-100">
                  {isSearching
                    ? `No articles matched “${searchQuery.trim()}”`
                    : `No published articles in ${getBlogCategoryBySlug(selectedCategory)?.name} yet`}
                </h3>
                <p className="text-[14.5px] text-[#5F6368] dark:text-neutral-400 max-w-lg mx-auto leading-relaxed">
                  {isSearching
                    ? 'Try a different keyword or select one of the suggested technical topics below.'
                    : 'New guides for this category are currently under technical review. Browse all published articles or try another category.'}
                </p>
              </div>

              {isSearching && (
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  {SUGGESTED_SEARCH_TOPICS.map((topic) => (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => {
                        startTransition(() => {
                          setSelectedCategory('ALL');
                          setSearchQuery(topic);
                          setVisibleCount(ARTICLES_PER_PAGE);
                        });
                      }}
                      className="min-h-[44px] px-4 py-2 rounded-lg bg-white dark:bg-[#16161B] border border-[#D1D5DB] dark:border-white/[0.14] hover:border-[#C81E1E] dark:hover:border-[#FF6B5E] text-[13px] text-[#3C4043] dark:text-neutral-300 hover:text-[#C81E1E] dark:hover:text-[#FF6B5E] transition-colors cursor-pointer"
                    >
                      {topic}
                    </button>
                  ))}
                </div>
              )}

              <div>
                <button
                  type="button"
                  onClick={() => {
                    startTransition(() => {
                      setSearchQuery('');
                      setSelectedCategory('ALL');
                      setVisibleCount(ARTICLES_PER_PAGE);
                    });
                  }}
                  className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#C81E1E] hover:bg-[#B91C1C] text-white text-[13.5px] font-medium transition-colors cursor-pointer"
                >
                  View all {publishedPosts.length} articles
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {paginatedLatestPosts.map((post) => (
                  <EditorialArticleCard
                    key={post.slug}
                    post={post}
                    activeLanguage={activeLanguage}
                  />
                ))}
              </div>

              {hasMoreLatest && (
                <div className="pt-4 flex flex-col items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + ARTICLES_PER_PAGE)}
                    className="h-11 px-6 rounded-lg border border-[#D1D5DB] dark:border-white/[0.14] bg-white dark:bg-[#111115] hover:bg-[#F8F9FA] dark:hover:bg-[#16161B] hover:border-[#9CA3AF] dark:hover:border-white/[0.26] text-[14px] font-medium text-[#1F2328] dark:text-neutral-100 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E]"
                  >
                    Load more articles ({filteredLatestPosts.length - paginatedLatestPosts.length} remaining)
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* Section F: Minimal Newsletter */}
      <BlogNewsletterSection />
    </BlogPageShell>
  );
};
