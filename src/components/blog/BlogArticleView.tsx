import React, {
  Suspense,
  lazy,
  startTransition,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Link } from 'react-router-dom';
import { hasInMemoryAdminKey } from '../../utils/adminSession';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  CornerUpLeft,
  ExternalLink,
  Globe,
  Info,
  Loader2,
  Share2,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import type { BlogBlock, BlogPost, BlogPostSummary, BlogSource } from '../../data/blog/types';
import {
  DEFAULT_BLOG_LANGUAGE,
  getBlogLanguageOrDefault,
  getLocalizedBlogPath,
} from '../../data/blogLanguages';
import { getArticleEditorialCategory } from '../../data/blogCategories';
import type {
  AvailableLanguageLink,
  LocalizedBlogArticleResponse,
  TranslationStatus,
} from '../../types/blogTranslation';
import { BlogLanguageSelector } from './BlogLanguageSelector';
import { BlogRichText, buildFirstCitationAnchorMap } from './BlogRichText';
import { BlogCodeBlock } from './BlogCodeBlock';
import { BlogTableOfContents, type TocEntry } from './BlogTableOfContents';
import { toSafeExternalHref } from '../../utils/safeUrl';
import { trackConversionEvent } from '../../services/conversionTracking';

const BlogMathBlock = lazy(() =>
  import('./BlogMathBlock').then((m) => ({ default: m.BlogMathBlock }))
);
const BlogArticleAgent = lazy(() =>
  import('./BlogArticleAgent').then((m) => ({ default: m.BlogArticleAgent }))
);
const SourcePreviewModal = lazy(() =>
  import('./SourcePreviewModal').then((m) => ({ default: m.SourcePreviewModal }))
);
import {
  VIZRA_HUMAN_EDITORS,
  buildBaselineArticleVerificationRecord,
  getWorkflowStateLabel,
  type ArticleVerificationRecord,
} from '../../data/editorialGovernance';

interface BlogArticleViewProps {
  post: BlogPost;
  allPosts: Array<BlogPost | BlogPostSummary>;
  languageCode?: string;
  isFallbackToSource?: boolean;
  translationStatus?: TranslationStatus;
  translationMeta?: LocalizedBlogArticleResponse['translationMeta'];
  availableLanguages?: AvailableLanguageLink[];
  loadingTranslation?: boolean;
}

function formatEditorialDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

interface ArticleFigureImageProps {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  caption?: string;
  sources: BlogSource[];
  citationIdPrefix: string;
  onCitationClick: (sourceId: number, anchorId: string) => void;
}

const ArticleFigureImage: React.FC<ArticleFigureImageProps> = ({
  src,
  alt,
  width = 1200,
  height = 675,
  caption,
  sources,
  citationIdPrefix,
  onCitationClick,
}) => {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const isSvg = src.toLowerCase().endsWith('.svg');

  return (
    <figure className="my-8 max-w-full">
      <div
        onContextMenu={(e) => e.preventDefault()}
        style={{ aspectRatio: `${width} / ${height}` }}
        className={`relative w-full max-w-full overflow-hidden rounded-xl border border-[#E5E7EB] dark:border-white/[0.1] select-none transition-colors ${
          failed
            ? 'bg-[#F8F9FA] dark:bg-[#14171F]'
            : loaded
            ? 'bg-[#0B0F17]'
            : 'bg-[#F3F4F6] dark:bg-[#161B26]'
        }`}
      >
        {!failed ? (
          <img
            src={src}
            alt={alt}
            width={width}
            height={height}
            loading={isSvg ? 'eager' : 'lazy'}
            decoding="async"
            draggable={false}
            referrerPolicy="no-referrer"
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
            className="w-full h-full max-w-full object-contain block select-none"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center gap-2">
            <AlertCircle
              size={20}
              className="text-[#C81E1E] dark:text-[#FF6B5E]"
              aria-hidden="true"
            />
            <p className="text-[13.5px] font-medium text-[#1F2328] dark:text-neutral-200 max-w-md">
              Diagram could not be displayed right now.
            </p>
            <p className="text-[12.5px] text-[#5F6368] dark:text-neutral-400 max-w-lg leading-relaxed">
              {alt}
            </p>
            <button
              type="button"
              onClick={() => {
                setFailed(false);
                setLoaded(false);
              }}
              className="mt-1 px-3 py-1.5 rounded-md text-[12px] font-medium border border-[#D1D5DB] dark:border-white/[0.16] text-[#1F2328] dark:text-neutral-200 hover:bg-white dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
            >
              Retry image
            </button>
          </div>
        )}
      </div>
      {caption && (
        <figcaption className="mt-2.5 text-[13px] text-[#5F6368] dark:text-neutral-400">
          <BlogRichText
            text={caption}
            sources={sources}
            citationIdPrefix={citationIdPrefix}
            onCitationClick={onCitationClick}
          />
        </figcaption>
      )}
    </figure>
  );
};

export const BlogArticleView: React.FC<BlogArticleViewProps> = ({
  post,
  allPosts,
  languageCode = DEFAULT_BLOG_LANGUAGE,
  isFallbackToSource = false,
  translationStatus = 'completed',
  translationMeta,
  availableLanguages,
  loadingTranslation = false,
}) => {
  const requestedLangMeta = getBlogLanguageOrDefault(languageCode);
  const isTranslatedActive =
    requestedLangMeta.code !== DEFAULT_BLOG_LANGUAGE && !isFallbackToSource;
  const articleDir: 'ltr' | 'rtl' = isTranslatedActive ? requestedLangMeta.dir : 'ltr';
  const articleLangAttr = isTranslatedActive ? requestedLangMeta.bcp47 : 'en';
  const editorialCategory = useMemo(() => getArticleEditorialCategory(post), [post]);

  const publishedAlternateLanguages = useMemo(
    () => (availableLanguages || []).filter((l) => l.published),
    [availableLanguages]
  );

  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const [activeSection, setActiveSection] = useState<{
    id: string;
    heading: string;
  } | null>(
    post.sections[0]
      ? { id: post.sections[0].id, heading: post.sections[0].heading }
      : null
  );
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [previewSource, setPreviewSource] = useState<BlogSource | null>(null);
  const [previewTriggerEl, setPreviewTriggerEl] = useState<HTMLElement | null>(null);
  const [lastCitedBySource, setLastCitedBySource] = useState<Record<number, string>>({});
  const [highlightedSourceId, setHighlightedSourceId] = useState<number | null>(null);
  const [showVerificationDetails, setShowVerificationDetails] = useState(false);
  const [helpfulVote, setHelpfulVote] = useState<'yes' | 'no' | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const [failedThumbSlugs, setFailedThumbSlugs] = useState<Record<string, boolean>>({});

  const subcategoryLabel = useMemo(() => {
    const parts = (post.category || '').split('·').map((s) => s.trim()).filter(Boolean);
    if (parts.length < 2) return null;
    const sub = parts[1];
    return sub.toLowerCase() !== editorialCategory.name.toLowerCase() ? sub : null;
  }, [post.category, editorialCategory.name]);

  const handleShareArticle = React.useCallback(async () => {
    if (typeof window === 'undefined') return;
    const shareUrl = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: post.title, url: shareUrl });
        return;
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setLinkCopied(true);
        window.setTimeout(() => setLinkCopied(false), 2200);
      }
    } catch {
      // Ignore cancelled native share dialog
    }
  }, [post.title]);

  const baselineRecord = useMemo(
    () => buildBaselineArticleVerificationRecord(post),
    [post]
  );
  const [editorialRecord, setEditorialRecord] =
    useState<ArticleVerificationRecord>(baselineRecord);

  const [firstCitationMap, setFirstCitationMap] = useState<Map<number, string>>(
    () => new Map()
  );

  // Defer full-article citation indexing until browser idle so first paint is never blocked
  useEffect(() => {
    let cancelled = false;
    const computeCitations = () => {
      if (cancelled) return;
      const map = buildFirstCitationAnchorMap(post);
      startTransition(() => {
        if (!cancelled) {
          setFirstCitationMap(map);
        }
      });
    };

    const ric = (
      window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        cancelIdleCallback?: (id: number) => void;
      }
    ).requestIdleCallback;

    if (typeof ric === 'function') {
      const idleId = ric(computeCitations, { timeout: 1200 });
      return () => {
        cancelled = true;
        (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback?.(
          idleId
        );
      };
    }

    const timerId = window.setTimeout(computeCitations, 150);
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, [post]);

  useEffect(() => {
    setEditorialRecord(baselineRecord);
    let active = true;
    fetch(`/api/editorial/articles/${encodeURIComponent(post.slug)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.record) {
          setEditorialRecord(data.record);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [post.slug, baselineRecord]);

  const handleCitationClick = React.useCallback(
    (sourceId: number, anchorId: string) => {
      setLastCitedBySource((prev) => ({
        ...prev,
        [sourceId]: anchorId,
      }));
      setHighlightedSourceId(sourceId);
      window.setTimeout(() => {
        setHighlightedSourceId((curr) => (curr === sourceId ? null : curr));
      }, 2200);
    },
    []
  );

  const handleReturnToCitation = React.useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, targetId: string) => {
      const targetEl = document.getElementById(targetId);
      if (targetEl) {
        e.preventDefault();
        const top = targetEl.getBoundingClientRect().top + window.scrollY - 110;
        window.scrollTo({ top, behavior: 'smooth' });
        window.history.replaceState(null, '', `#${targetId}`);
        targetEl.classList.add('ring-2', 'ring-[#C81E1E]', 'bg-[#FEF2F2]', 'dark:bg-[#EB3B2D]/20');
        window.setTimeout(() => {
          targetEl.classList.remove('ring-2', 'ring-[#C81E1E]', 'bg-[#FEF2F2]', 'dark:bg-[#EB3B2D]/20');
        }, 1800);
      }
    },
    []
  );

  const handleOpenSourcePreview = React.useCallback(
    (source: BlogSource, triggerElement: HTMLElement | null) => {
      setPreviewTriggerEl(triggerElement);
      setPreviewSource(source);
    },
    []
  );

  const handleCloseSourcePreview = React.useCallback(() => {
    setPreviewSource(null);
  }, []);

  useEffect(() => {
    setHeroImgFailed(false);
    setOpenFaqIndex(0);
    setPreviewSource(null);
    setPreviewTriggerEl(null);
    setLastCitedBySource({});
    setHighlightedSourceId(null);
    setHelpfulVote(null);
    setLinkCopied(false);
    setActiveSection(
      post.sections[0]
        ? { id: post.sections[0].id, heading: post.sections[0].heading }
        : null
    );
  }, [post.slug, post.sections]);

  // GPU-composited reading progress bar updated in rAF (zero React re-renders on scroll)
  useEffect(() => {
    let rafId = 0;

    const flushProgress = () => {
      rafId = 0;
      const bar = progressBarRef.current;
      if (!bar) return;
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      const ratio =
        docHeight <= 0 ? 0 : Math.min(1, Math.max(0, window.scrollY / docHeight));
      bar.style.transform = `scaleX(${ratio})`;
    };

    const handleScroll = () => {
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(flushProgress);
      }
    };

    flushProgress();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [post.slug]);

  // IntersectionObserver section tracking (eliminates per-scroll getBoundingClientRect() layout thrashing)
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined' || post.sections.length === 0) {
      return;
    }

    const sectionLookup = new Map(
      post.sections.map((s) => [s.id, { id: s.id, heading: s.heading }])
    );

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) {
          const next = sectionLookup.get(visible[0].target.id);
          if (next) {
            setActiveSection((prev) => (prev?.id === next.id ? prev : next));
          }
        }
      },
      { rootMargin: '-120px 0px -70% 0px', threshold: 0 }
    );

    for (const sec of post.sections) {
      const el = document.getElementById(sec.id);
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [post.slug, post.sections]);

  const tocEntries: TocEntry[] = useMemo(() => {
    const items: TocEntry[] = [];
    post.sections.forEach((section, idx) => {
      items.push({
        id: section.id,
        heading: section.heading,
        level: section.level,
      });
      if (idx === 0 && section.id === 'introduction' && post.keyTakeaways.length > 0) {
        items.push({
          id: 'key-takeaways',
          heading: 'Key Takeaways',
          level: 2,
        });
      }
    });
    if (post.faqs.length > 0) {
      items.push({
        id: 'frequently-asked-questions',
        heading: 'Frequently asked questions',
        level: 2,
      });
    }
    if (post.sources.length > 0) {
      items.push({
        id: 'sources',
        heading: `Sources & Further Reading (${post.sources.length})`,
        level: 2,
      });
    }
    return items;
  }, [post]);

  const currentIdx = allPosts.findIndex((item) => item.slug === post.slug);
  const prevPost = currentIdx > 0 ? allPosts[currentIdx - 1] : undefined;
  const nextPost =
    currentIdx >= 0 && currentIdx < allPosts.length - 1
      ? allPosts[currentIdx + 1]
      : undefined;

  const relatedPosts = useMemo(() => {
    const bySlug = new Map(allPosts.map((p) => [p.slug, p]));
    return post.relatedSlugs
      .map((s) => bySlug.get(s))
      .filter((p): p is BlogPost | BlogPostSummary => Boolean(p && p.slug !== post.slug));
  }, [allPosts, post.relatedSlugs, post.slug]);

  const renderBlock = (block: BlogBlock, secIdx: number, blockIdx: number) => {
    const basePrefix = `cite-a${post.number}-s${secIdx}-b${blockIdx}`;

    switch (block.type) {
      case 'paragraph':
        return (
          <p
            key={blockIdx}
            className="text-[16.5px] sm:text-[17px] leading-[1.78] text-[#202124] dark:text-neutral-200"
          >
            <BlogRichText
              text={block.text}
              sources={post.sources}
              citationIdPrefix={basePrefix}
              onCitationClick={handleCitationClick}
            />
          </p>
        );

      case 'math':
        return (
          <div key={blockIdx} dir="ltr">
            <Suspense
              fallback={
                <div className="my-6 h-16 rounded-lg border border-[#E5E7EB] dark:border-white/[0.08] bg-[#F8F9FA] dark:bg-[#111115] animate-pulse" />
              }
            >
              <BlogMathBlock latex={block.latex} caption={block.caption} />
            </Suspense>
          </div>
        );

      case 'list': {
        const ListTag = block.ordered ? 'ol' : 'ul';
        return (
          <ListTag
            key={blockIdx}
            className={`my-5 space-y-2.5 pl-6 text-[16px] sm:text-[16.5px] leading-[1.74] text-[#202124] dark:text-neutral-200 ${
              block.ordered ? 'list-decimal' : 'list-disc'
            } marker:text-[#C81E1E] dark:marker:text-[#FF6B5E]`}
          >
            {block.items.map((item, i) => (
              <li key={i} className="pl-1">
                <BlogRichText
                  text={item}
                  sources={post.sources}
                  citationIdPrefix={`${basePrefix}-li${i}`}
                  onCitationClick={handleCitationClick}
                />
              </li>
            ))}
          </ListTag>
        );
      }

      case 'table':
        return (
          <figure key={blockIdx} className="my-8">
            <div className="w-full overflow-x-auto rounded-lg border border-[#E5E7EB] dark:border-white/[0.08] bg-white dark:bg-[#111115]">
              <table className="w-full min-w-[520px] border-collapse text-left text-[14px] leading-relaxed tabular-nums">
                <thead>
                  <tr className="border-b border-[#E5E7EB] dark:border-white/[0.08] bg-[#F8F9FA] dark:bg-[#16161B]">
                    {block.headers.map((header, hIdx) => (
                      <th
                        key={hIdx}
                        scope="col"
                        className="px-4 py-3 text-[12.5px] font-semibold text-[#1F2328] dark:text-neutral-100 whitespace-nowrap"
                      >
                        <BlogRichText text={header} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3F4] dark:divide-white/[0.06]">
                  {block.rows.map((row, rIdx) => (
                    <tr
                      key={rIdx}
                      className="hover:bg-[#FAFAFB] dark:hover:bg-white/[0.03] transition-colors"
                    >
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className={`px-4 py-3 align-top ${
                            cIdx === 0
                              ? 'font-medium text-[#1F2328] dark:text-neutral-100'
                              : 'text-[#3C4043] dark:text-neutral-300'
                          }`}
                        >
                          <BlogRichText
                            text={cell}
                            sources={post.sources}
                            citationIdPrefix={`${basePrefix}-r${rIdx}-c${cIdx}`}
                            onCitationClick={handleCitationClick}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {block.caption && (
              <figcaption className="mt-2 text-[12.5px] text-[#5F6368] dark:text-neutral-400">
                <BlogRichText
                  text={block.caption}
                  sources={post.sources}
                  citationIdPrefix={`${basePrefix}-tcap`}
                  onCitationClick={handleCitationClick}
                />
              </figcaption>
            )}
          </figure>
        );

      case 'callout': {
        const isVerification = block.variant === 'verification';
        return (
          <aside
            key={blockIdx}
            className="my-7 rounded-lg border border-[#E5E7EB] dark:border-white/[0.08] bg-[#F8F9FA] dark:bg-[#111115] p-5 space-y-2"
          >
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[#1F2328] dark:text-neutral-100">
              {isVerification ? (
                <AlertCircle size={15} className="text-[#C81E1E] dark:text-[#FF6B5E] shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 size={15} className="text-[#C81E1E] dark:text-[#FF6B5E] shrink-0" aria-hidden="true" />
              )}
              <span>{block.title}</span>
            </div>
            <p className="text-[15px] leading-[1.7] text-[#3C4043] dark:text-neutral-300">
              <BlogRichText
                text={block.text}
                sources={post.sources}
                citationIdPrefix={basePrefix}
                onCitationClick={handleCitationClick}
              />
            </p>
          </aside>
        );
      }

      case 'code':
        return (
          <BlogCodeBlock
            key={blockIdx}
            code={block.code}
            language={block.language}
            caption={block.caption}
          />
        );

      case 'image':
        return (
          <ArticleFigureImage
            key={blockIdx}
            src={block.src}
            alt={block.alt}
            width={block.width || 1200}
            height={block.height || 675}
            caption={block.caption}
            sources={post.sources}
            citationIdPrefix={`${basePrefix}-icap`}
            onCitationClick={handleCitationClick}
          />
        );
    }
  };

  return (
    <div className="relative bg-white dark:bg-[#090909] text-[#202124] dark:text-neutral-100">
      {/* Subtle reading progress hairline (GPU-composited scaleX) */}
      <div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 z-[105] h-[2px] bg-transparent pointer-events-none"
      >
        <div
          ref={progressBarRef}
          className="h-full w-full origin-left bg-[#C81E1E] dark:bg-[#EB3B2D] will-change-transform [transform:scaleX(0)]"
        />
      </div>

      <article
        lang={articleLangAttr}
        dir={articleDir}
        className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-10 pt-8 sm:pt-10 pb-20"
      >
        {/* 1. Breadcrumb Navigation & Language Selector */}
        <div
          dir="ltr"
          className="mb-6 flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E5E7EB] dark:border-white/[0.08]"
        >
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-1.5 text-[13px] text-[#5F6368] dark:text-neutral-400"
          >
            <Link to="/" className="hover:text-[#1F2328] dark:hover:text-white transition-colors">
              Home
            </Link>
            <ChevronRight size={13} className="text-[#9CA3AF] dark:text-neutral-600" aria-hidden="true" />
            <Link
              to={getLocalizedBlogPath(requestedLangMeta.code)}
              className="hover:text-[#1F2328] dark:hover:text-white transition-colors"
            >
              Blog
            </Link>
            <ChevronRight size={13} className="text-[#9CA3AF] dark:text-neutral-600" aria-hidden="true" />
            <Link
              to={`/blog/category/${editorialCategory.slug}`}
              className="hover:text-[#C81E1E] dark:hover:text-[#FF6B5E] transition-colors"
            >
              {editorialCategory.name}
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            <BlogLanguageSelector
              currentLanguage={requestedLangMeta.code}
              articleSlug={post.slug}
              availableLanguages={availableLanguages}
              compact
            />
          </div>
        </div>

        {/* Translation Notices */}
        {loadingTranslation && requestedLangMeta.code !== DEFAULT_BLOG_LANGUAGE && (
          <div
            dir="ltr"
            className="mb-6 rounded-lg border border-[#E5E7EB] dark:border-white/[0.08] bg-[#F8F9FA] dark:bg-[#111115] px-4 py-3 flex items-center gap-2.5 text-[13px] text-[#3C4043] dark:text-neutral-300"
          >
            <Loader2 size={15} className="animate-spin text-[#C81E1E] dark:text-[#FF6B5E] shrink-0" aria-hidden="true" />
            <span>
              Loading <strong className="text-[#1F2328] dark:text-white">{requestedLangMeta.englishName}</strong> ({requestedLangMeta.nativeName}) edition...
            </span>
          </div>
        )}

        {!loadingTranslation &&
          requestedLangMeta.code !== DEFAULT_BLOG_LANGUAGE &&
          isFallbackToSource && (
            <div
              dir="ltr"
              className="mb-6 rounded-lg border border-[#F5D0A9] dark:border-amber-500/30 bg-[#FFFBEB] dark:bg-amber-950/30 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[13px]"
            >
              <div className="flex items-start gap-2.5 text-[#78350F] dark:text-amber-200">
                <Clock size={15} className="shrink-0 mt-0.5 text-[#B45309] dark:text-amber-400" aria-hidden="true" />
                <div>
                  <div className="font-semibold">
                    {requestedLangMeta.englishName} ({requestedLangMeta.nativeName}) translation is{' '}
                    {translationStatus === 'processing'
                      ? 'currently being generated'
                      : translationStatus === 'failed'
                      ? 'queued for retry'
                      : 'queued in the localization pipeline'}
                    .
                  </div>
                  <p className="text-[#92400E] dark:text-amber-300/90 mt-0.5">
                    Showing the verified English source guide below so you can read immediately.
                  </p>
                </div>
              </div>
              <Link
                to={`/blog/${post.slug}`}
                className="shrink-0 inline-flex items-center gap-1.5 font-medium text-[#92400E] dark:text-amber-300 hover:text-[#78350F] dark:hover:text-amber-100 underline underline-offset-4"
              >
                <span>Open English version</span>
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>
          )}

        {!loadingTranslation && isTranslatedActive && (
          <div
            dir="ltr"
            className="mb-6 rounded-lg border border-[#BBF7D0] dark:border-emerald-500/30 bg-[#F0FDF4] dark:bg-emerald-950/30 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-[13px] text-[#14532D] dark:text-emerald-200"
          >
            <div className="flex items-center gap-2">
              <Globe size={14} className="text-[#15803D] dark:text-emerald-400 shrink-0" aria-hidden="true" />
              <span>
                Localized edition:{' '}
                <strong>
                  {requestedLangMeta.nativeName} ({requestedLangMeta.englishName})
                </strong>
                {typeof translationMeta?.qualityScore === 'number' && (
                  <span className="ml-2 text-[#166534] dark:text-emerald-300/90 tabular-nums">
                    · Quality score {translationMeta.qualityScore}/100
                  </span>
                )}
              </span>
            </div>
            <Link
              to={`/blog/${post.slug}`}
              className="font-medium text-[#C81E1E] dark:text-[#FF6B5E] hover:underline underline-offset-4"
            >
              View English original
            </Link>
          </div>
        )}

        {/* Documentation Two-Column Grid: 740px Reading Column (Left) + Sticky TOC (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,740px)_250px] xl:grid-cols-[minmax(0,750px)_270px] justify-between gap-10 xl:gap-14 items-start">
          {/* Main Reading Column */}
          <div className="min-w-0">
            {/* 2–6. Category Label, H1, Introduction, Author/Date Metadata & Helpfulness Bar */}
            <header className="space-y-4 pb-8 border-b border-[#E5E7EB] dark:border-white/[0.08]">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] tabular-nums">
                <Link
                  to={`/blog/category/${editorialCategory.slug}`}
                  className="font-semibold text-[#C81E1E] dark:text-[#FF6B5E] hover:underline underline-offset-4"
                >
                  {editorialCategory.name}
                </Link>
                {subcategoryLabel && (
                  <>
                    <span aria-hidden="true" className="text-[#D1D5DB] dark:text-neutral-600">·</span>
                    <span className="font-medium text-[#3C4043] dark:text-neutral-300">{subcategoryLabel}</span>
                  </>
                )}
                <span aria-hidden="true" className="text-[#D1D5DB] dark:text-neutral-600">·</span>
                <time dateTime={post.publishedAt} className="text-[#5F6368] dark:text-neutral-400">
                  Published {formatEditorialDate(post.publishedAt)}
                </time>
                {post.updatedAt && post.updatedAt !== post.publishedAt && (
                  <>
                    <span aria-hidden="true" className="text-[#D1D5DB] dark:text-neutral-600">·</span>
                    <time dateTime={post.updatedAt} className="text-[#5F6368] dark:text-neutral-400">
                      Updated {formatEditorialDate(post.updatedAt)}
                    </time>
                  </>
                )}
                <span aria-hidden="true" className="text-[#D1D5DB] dark:text-neutral-600">·</span>
                <span className="text-[#5F6368] dark:text-neutral-400">{post.readTimeMinutes} min read</span>
              </div>

              <h1 className="font-display text-[1.9rem] sm:text-[2.35rem] lg:text-[2.6rem] font-semibold tracking-[-0.025em] leading-[1.15] text-[#1F2328] dark:text-white [text-wrap:balance]">
                {post.title}
              </h1>

              <p className="text-[16.5px] sm:text-[17.5px] leading-[1.68] text-[#5F6368] dark:text-neutral-400">
                {post.excerpt}
              </p>

              {/* Author, Review & Helpfulness Bar */}
              <div className="pt-2 flex flex-wrap items-center justify-between gap-4 text-[13px] text-[#5F6368] dark:text-neutral-400">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>By</span>
                  <Link
                    to={
                      post.author.toLowerCase().includes('anish')
                        ? '/authors/anish'
                        : post.author.toLowerCase().includes('aditya')
                        ? '/authors/aditya'
                        : '/authors'
                    }
                    className="font-medium text-[#1F2328] dark:text-neutral-100 hover:text-[#C81E1E] dark:hover:text-[#FF6B5E] transition-colors"
                  >
                    {post.author}
                  </Link>
                  <span className="text-[#5F6368] dark:text-neutral-400">({post.authorRole})</span>
                  <span aria-hidden="true" className="text-[#D1D5DB] dark:text-neutral-600">·</span>
                  <span>Technical review by</span>
                  <Link
                    to={
                      post.author.toLowerCase().includes('anish')
                        ? '/authors/aditya'
                        : '/authors/anish'
                    }
                    className="font-medium text-[#1F2328] dark:text-neutral-100 hover:text-[#C81E1E] dark:hover:text-[#FF6B5E] transition-colors"
                  >
                    {post.author.toLowerCase().includes('anish') ? 'Aditya' : 'Anish'}
                  </Link>
                </div>

                {/* Documentation-style Helpfulness & Share Controls */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <span>Was this helpful?</span>
                  <button
                    type="button"
                    onClick={() => {
                      setHelpfulVote('yes');
                      trackConversionEvent('article_feedback', {
                        articleSlug: post.slug,
                        helpful: true,
                      });
                    }}
                    aria-label="Yes, this article was helpful"
                    aria-pressed={helpfulVote === 'yes'}
                    className={`h-11 w-11 rounded-lg border inline-flex items-center justify-center transition-colors cursor-pointer ${
                      helpfulVote === 'yes'
                        ? 'border-[#C81E1E] dark:border-[#FF6B5E] bg-[#FEF2F2] dark:bg-[#EB3B2D]/15 text-[#C81E1E] dark:text-[#FF6B5E]'
                        : 'border-[#E5E7EB] dark:border-white/[0.12] bg-white dark:bg-[#111115] text-[#5F6368] dark:text-neutral-400 hover:text-[#1F2328] dark:hover:text-white hover:bg-[#F8F9FA] dark:hover:bg-white/[0.06]'
                    }`}
                  >
                    <ThumbsUp size={16} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHelpfulVote('no');
                      trackConversionEvent('article_feedback', {
                        articleSlug: post.slug,
                        helpful: false,
                      });
                    }}
                    aria-label="No, this article needs improvement"
                    aria-pressed={helpfulVote === 'no'}
                    className={`h-11 w-11 rounded-lg border inline-flex items-center justify-center transition-colors cursor-pointer ${
                      helpfulVote === 'no'
                        ? 'border-[#C81E1E] dark:border-[#FF6B5E] bg-[#FEF2F2] dark:bg-[#EB3B2D]/15 text-[#C81E1E] dark:text-[#FF6B5E]'
                        : 'border-[#E5E7EB] dark:border-white/[0.12] bg-white dark:bg-[#111115] text-[#5F6368] dark:text-neutral-400 hover:text-[#1F2328] dark:hover:text-white hover:bg-[#F8F9FA] dark:hover:bg-white/[0.06]'
                    }`}
                  >
                    <ThumbsDown size={16} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={handleShareArticle}
                    aria-label="Share this article"
                    className={`min-h-[44px] px-3.5 rounded-lg border inline-flex items-center gap-2 text-[13px] transition-colors cursor-pointer ${
                      linkCopied
                        ? 'border-[#C81E1E] dark:border-[#FF6B5E] bg-[#FEF2F2] dark:bg-[#EB3B2D]/15 text-[#C81E1E] dark:text-[#FF6B5E]'
                        : 'border-[#E5E7EB] dark:border-white/[0.12] bg-white dark:bg-[#111115] text-[#5F6368] dark:text-neutral-400 hover:text-[#1F2328] dark:hover:text-white hover:bg-[#F8F9FA] dark:hover:bg-white/[0.06]'
                    }`}
                  >
                    {linkCopied ? (
                      <>
                        <Check size={14} aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Share2 size={14} aria-hidden="true" />
                        <span>Share</span>
                      </>
                    )}
                  </button>
                  {helpfulVote && (
                    <span className="text-[12px] text-[#3C4043] dark:text-neutral-300">
                      {helpfulVote === 'yes' ? 'Thank you.' : 'Noted — '}
                      {helpfulVote === 'no' && (
                        <Link
                          to={`/contact?topic=editorial-correction&article=${encodeURIComponent(post.slug)}`}
                          className="text-[#C81E1E] dark:text-[#FF6B5E] hover:underline"
                        >
                          send feedback
                        </Link>
                      )}
                    </span>
                  )}
                </div>
              </div>

              {post.editorialDisclosure && (
                <p className="mt-2 border-l-2 border-[#C81E1E]/60 dark:border-[#FF6B5E]/60 pl-3 text-[13px] leading-relaxed text-[#5F6368] dark:text-neutral-400">
                  {post.editorialDisclosure}
                </p>
              )}
            </header>

            {/* 8 (Mobile). Collapsible On This Page Outline */}
            <div className="mt-6">
              <BlogTableOfContents entries={tocEntries} variant="mobile" />
            </div>

            {/* 7. Featured Article Image */}
            <figure className="my-8">
              <div
                onContextMenu={(e) => e.preventDefault()}
                className="aspect-[16/9] w-full overflow-hidden rounded-xl border border-[#E5E7EB] dark:border-white/[0.08] bg-[#F3F4F6] dark:bg-[#16161B] select-none"
              >
                {!heroImgFailed ? (
                  <img
                    src={post.featuredImage}
                    alt={post.featuredImageAlt}
                    width={1280}
                    height={720}
                    loading="eager"
                    decoding="async"
                    fetchPriority="high"
                    draggable={false}
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover select-none"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-[#F8F9FA] dark:bg-[#111115]">
                    <BookOpen size={24} className="text-[#C81E1E] dark:text-[#FF6B5E] mb-2" aria-hidden="true" />
                    <span className="font-display text-lg font-medium text-[#1F2328] dark:text-neutral-100 max-w-md">
                      {post.title}
                    </span>
                  </div>
                )}
              </div>
              {post.featuredImageCaption && (
                <figcaption className="mt-2.5 text-[13px] text-[#5F6368] dark:text-neutral-400">
                  {post.featuredImageCaption}
                </figcaption>
              )}
            </figure>

            {/* Key Takeaways Summary */}
            {post.keyTakeaways.length > 0 && post.sections[0]?.id !== 'introduction' && (
              <section
                aria-label="Key Takeaways"
                className="mb-10 rounded-lg border border-[#E5E7EB] dark:border-white/[0.08] bg-[#F8F9FA] dark:bg-[#111115] p-5 sm:p-6 space-y-3"
              >
                <h2 className="font-display text-[15px] font-semibold text-[#1F2328] dark:text-neutral-100">
                  Key Takeaways
                </h2>
                <ul className="space-y-2 text-[15px] leading-[1.68] text-[#3C4043] dark:text-neutral-300 list-disc pl-5 marker:text-[#C81E1E] dark:marker:text-[#FF6B5E]">
                  {post.keyTakeaways.map((point, idx) => (
                    <li key={idx}>
                      <BlogRichText
                        text={point}
                        sources={post.sources}
                        citationIdPrefix={`cite-a${post.number}-kt${idx}`}
                        onCitationClick={handleCitationClick}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* 9–10. Main Article Content Sections */}
            <div className="space-y-10">
              {post.sections.map((section, sIdx) => (
                <React.Fragment key={section.id}>
                  <section
                    id={section.id}
                    className="scroll-mt-24 space-y-4"
                  >
                    {section.level === 2 ? (
                      <h2 className="font-display text-[1.45rem] sm:text-[1.65rem] font-semibold tracking-[-0.02em] leading-[1.25] text-[#1F2328] dark:text-white pt-6 border-t border-[#F1F3F4] dark:border-white/[0.06] [text-wrap:balance]">
                        {section.heading}
                      </h2>
                    ) : (
                      <h3 className="font-display text-[1.2rem] sm:text-[1.3rem] font-semibold tracking-[-0.015em] leading-[1.3] text-[#1F2328] dark:text-neutral-100 pt-2">
                        {section.heading}
                      </h3>
                    )}

                    <div className="space-y-4">
                      {section.blocks.map((block, bIdx) =>
                        renderBlock(block, sIdx, bIdx)
                      )}
                    </div>
                  </section>

                  {sIdx === 0 &&
                    section.id === 'introduction' &&
                    post.keyTakeaways.length > 0 && (
                      <section
                        id="key-takeaways"
                        aria-label="Key Takeaways"
                        className="scroll-mt-24 rounded-lg border border-[#E5E7EB] dark:border-white/[0.08] border-l-[3px] border-l-[#C81E1E] dark:border-l-[#EB3B2D] bg-[#F8F9FA] dark:bg-[#111115] p-5 sm:p-6 space-y-3"
                      >
                        <h2 className="font-display text-[16px] font-semibold text-[#1F2328] dark:text-neutral-100">
                          Key Takeaways
                        </h2>
                        <ul className="space-y-2 text-[15px] leading-[1.68] text-[#3C4043] dark:text-neutral-300 list-disc pl-5 marker:text-[#C81E1E] dark:marker:text-[#FF6B5E]">
                          {post.keyTakeaways.map((point, idx) => (
                            <li key={idx}>
                              <BlogRichText
                                text={point}
                                sources={post.sources}
                                citationIdPrefix={`cite-a${post.number}-kt${idx}`}
                                onCitationClick={handleCitationClick}
                              />
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}
                </React.Fragment>
              ))}
            </div>

            {/* 12. Frequently Asked Questions */}
            {post.faqs.length > 0 && (
              <section
                id="frequently-asked-questions"
                className="mt-14 pt-8 border-t border-[#E5E7EB] dark:border-white/[0.08] scroll-mt-24 space-y-5"
              >
                <h2 className="font-display text-[1.5rem] sm:text-[1.65rem] font-semibold tracking-[-0.02em] text-[#1F2328] dark:text-white">
                  Frequently asked questions
                </h2>

                <div className="divide-y divide-[#E5E7EB] dark:divide-white/[0.08] border-y border-[#E5E7EB] dark:border-white/[0.08]">
                  {post.faqs.map((faq, idx) => {
                    const isOpen = openFaqIndex === idx;
                    return (
                      <div key={idx} className="py-2">
                        <button
                          type="button"
                          onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                          aria-expanded={isOpen}
                          className="w-full min-h-[44px] py-2 flex items-center justify-between gap-4 text-left cursor-pointer"
                        >
                          <span className="font-display text-[16px] sm:text-[17px] font-medium text-[#1F2328] dark:text-neutral-100 leading-snug">
                            {faq.question}
                          </span>
                          <span className="shrink-0 text-[#5F6368] dark:text-neutral-400">
                            {isOpen ? (
                              <ChevronUp size={18} aria-hidden="true" />
                            ) : (
                              <ChevronDown size={18} aria-hidden="true" />
                            )}
                          </span>
                        </button>
                        {isOpen && (
                          <p className="mt-3 text-[15.5px] leading-[1.72] text-[#3C4043] dark:text-neutral-300 pr-6">
                            <BlogRichText
                              text={faq.answer}
                              sources={post.sources}
                              citationIdPrefix={`cite-a${post.number}-faq${idx}`}
                              onCitationClick={handleCitationClick}
                            />
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* 11. Sources & Further Reading */}
            {post.sources.length > 0 && (
              <section
                id="sources"
                className="mt-14 pt-8 border-t border-[#E5E7EB] dark:border-white/[0.08] scroll-mt-24 space-y-5"
              >
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <h2 className="font-display text-[1.5rem] sm:text-[1.65rem] font-semibold tracking-[-0.02em] text-[#1F2328] dark:text-white">
                    Sources &amp; Further Reading
                  </h2>
                  <Link
                    to="/editorial-policy"
                    className="text-[13px] font-medium text-[#C81E1E] dark:text-[#FF6B5E] hover:underline underline-offset-4"
                  >
                    Verification standards
                  </Link>
                </div>

                <ol className="space-y-3">
                  {post.sources.map((source) => {
                    const returnAnchorId =
                      lastCitedBySource[source.id] || firstCitationMap.get(source.id);
                    const isHighlighted = highlightedSourceId === source.id;
                    return (
                      <li
                        key={source.id}
                        id={`source-${source.id}`}
                        className={`scroll-mt-24 grid grid-cols-[2.25rem_minmax(0,1fr)] gap-2 text-[13.5px] leading-relaxed text-[#5F6368] dark:text-neutral-400 rounded-lg border p-3 transition-colors ${
                          isHighlighted
                            ? 'bg-[#FEF2F2] dark:bg-[#EB3B2D]/15 border-[#C81E1E]/50 dark:border-[#FF6B5E]/50 ring-1 ring-[#C81E1E]/30 dark:ring-[#FF6B5E]/30'
                            : 'bg-[#FAFAFB] dark:bg-[#111115] border-[#ECEEF1] dark:border-white/[0.08] hover:border-[#D8DCE2] dark:hover:border-white/[0.16]'
                        }`}
                      >
                        <span className="font-mono text-[12px] font-semibold text-[#C81E1E] dark:text-[#FF6B5E] pt-0.5 tabular-nums">
                          [{source.id}]
                        </span>
                        <div className="space-y-1.5 min-w-0">
                          <div className="text-[#1F2328] dark:text-neutral-100">
                            {source.authors ? `${source.authors}. ` : ''}
                            <span className="font-medium">{source.title}</span>
                            {source.venue ? ` — ${source.venue}` : ''}
                            {source.date ? ` (${source.date})` : ''}.
                          </div>
                          {source.verificationNote && (
                            <p className="text-[12.5px] leading-relaxed text-[#4B5563] dark:text-neutral-400">
                              {source.verificationNote}
                            </p>
                          )}
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5">
                            {toSafeExternalHref(source.url) ? (
                              <a
                                href={toSafeExternalHref(source.url)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 font-mono text-[12px] text-[#3C4043] dark:text-neutral-300 hover:text-[#C81E1E] dark:hover:text-[#FF6B5E] transition-colors break-all underline-offset-2 hover:underline"
                              >
                                <span>{source.url}</span>
                                <ExternalLink size={11} className="shrink-0" aria-hidden="true" />
                              </a>
                            ) : (
                              <span className="font-mono text-[12px] text-[#5F6368] dark:text-neutral-400 break-all">
                                {source.url}
                              </span>
                            )}

                            {returnAnchorId && (
                              <a
                                href={`#${returnAnchorId}`}
                                onClick={(e) => handleReturnToCitation(e, returnAnchorId)}
                                aria-label={`Return to citation [${source.id}] in article`}
                                className="inline-flex items-center gap-1.5 min-h-[44px] px-2 -mx-2 text-[12px] font-medium text-[#C81E1E] dark:text-[#FF6B5E] hover:underline shrink-0"
                              >
                                <CornerUpLeft size={12} aria-hidden="true" />
                                <span>Return to text</span>
                              </a>
                            )}

                            <button
                              type="button"
                              onClick={(e) =>
                                handleOpenSourcePreview(source, e.currentTarget)
                              }
                              className="inline-flex items-center gap-1.5 min-h-[44px] px-2 -mx-2 text-[12px] text-[#5F6368] dark:text-neutral-400 hover:text-[#1F2328] dark:hover:text-white transition-colors cursor-pointer shrink-0"
                            >
                              <Info size={12} aria-hidden="true" />
                              <span>Details</span>
                            </button>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </section>
            )}

            {/* 14. Author & Editorial Governance Card */}
            <section
              aria-label="Author and editorial oversight"
              className="mt-14 pt-8 border-t border-[#E5E7EB] dark:border-white/[0.08]"
            >
              <div className="rounded-xl border border-[#E5E7EB] dark:border-white/[0.08] bg-[#F8F9FA] dark:bg-[#111115] p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-[16px] font-semibold text-[#1F2328] dark:text-neutral-100">
                      Author &amp; editorial oversight
                    </h2>
                    <p className="text-[13.5px] text-[#5F6368] dark:text-neutral-400 mt-0.5">
                      Prepared by {editorialRecord.writtenBy} with dual human review and {post.sources.length} cited primary sources.
                    </p>
                    {post.editorialDisclosure && (
                      <p className="text-[12.5px] font-medium text-[#3C4043] dark:text-neutral-300 mt-1">
                        {post.editorialDisclosure}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowVerificationDetails((prev) => !prev)}
                    className="min-h-[44px] px-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-[#C81E1E] dark:text-[#FF6B5E] hover:underline underline-offset-4 cursor-pointer"
                  >
                    <ShieldCheck size={14} aria-hidden="true" />
                    <span>
                      {showVerificationDetails ? 'Hide audit log' : 'View verification log'}
                    </span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#E5E7EB] dark:border-white/[0.08]">
                  {Object.values(VIZRA_HUMAN_EDITORS).map((editor) => (
                    <div key={editor.slug} className="space-y-1 text-[13.5px]">
                      <Link
                        to={`/authors/${editor.slug}`}
                        className="font-semibold text-[#1F2328] dark:text-neutral-100 hover:text-[#C81E1E] dark:hover:text-[#FF6B5E] transition-colors"
                      >
                        {editor.name} — {editor.identity}
                      </Link>
                      <p className="text-[13px] text-[#5F6368] dark:text-neutral-400 leading-relaxed">
                        {editor.shortCredential}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 border-t border-[#E5E7EB] dark:border-white/[0.08] text-[12.5px] text-[#5F6368] dark:text-neutral-400">
                  <a
                    href="mailto:studio@vizra.ai"
                    className="text-[#1F2328] dark:text-neutral-200 hover:text-[#C81E1E] dark:hover:text-[#FF6B5E] underline underline-offset-2"
                  >
                    studio@vizra.ai
                  </a>
                  <Link
                    to="/editorial-policy"
                    className="hover:text-[#1F2328] dark:hover:text-white underline underline-offset-2"
                  >
                    Editorial Policy
                  </Link>
                  <Link
                    to={`/contact?topic=editorial-correction&article=${encodeURIComponent(post.slug)}`}
                    className="hover:text-[#1F2328] dark:hover:text-white underline underline-offset-2"
                  >
                    Report a correction
                  </Link>
                  {typeof window !== 'undefined' &&
                    hasInMemoryAdminKey() && (
                      <span className="font-mono text-[11px] text-[#B45309] dark:text-amber-400">
                        ({getWorkflowStateLabel(editorialRecord.workflowState)})
                      </span>
                    )}
                </div>

                {showVerificationDetails && (
                  <div className="pt-3 border-t border-[#E5E7EB] dark:border-white/[0.08] space-y-1.5 text-[12.5px] text-[#3C4043] dark:text-neutral-300">
                    <div className="font-mono text-[11.5px] text-[#5F6368] dark:text-neutral-400">
                      ID: {editorialRecord.articleId.toUpperCase()} · Version:{' '}
                      {editorialRecord.articleVersion} · Audited:{' '}
                      {editorialRecord.verificationDate} · Claims examined:{' '}
                      {editorialRecord.claimsExamined}
                    </div>
                    {editorialRecord.correctionsMade.length > 0 && (
                      <p>
                        <strong>Recorded corrections:</strong>{' '}
                        {editorialRecord.correctionsMade.join(' ')}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </section>

            {/* Available Published Language Versions */}
            {publishedAlternateLanguages.length > 1 && (
              <section
                dir="ltr"
                aria-label="Available language editions"
                className="mt-12 pt-8 border-t border-[#E5E7EB] dark:border-white/[0.08] space-y-3"
              >
                <div className="text-[13px] font-semibold text-[#1F2328] dark:text-neutral-100 flex items-center gap-2">
                  <Globe size={14} className="text-[#C81E1E] dark:text-[#FF6B5E]" aria-hidden="true" />
                  <span>Available languages ({publishedAlternateLanguages.length})</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {publishedAlternateLanguages.map((lang) => {
                    const isCurrent = lang.code === requestedLangMeta.code;
                    return (
                      <Link
                        key={lang.code}
                        to={lang.path}
                        hrefLang={lang.bcp47}
                        className={`px-3 py-1.5 rounded-lg text-[12.5px] border transition-colors ${
                          isCurrent
                            ? 'bg-[#C81E1E] border-[#C81E1E] text-white font-medium'
                            : 'bg-white dark:bg-[#111115] border-[#E5E7EB] dark:border-white/[0.12] text-[#3C4043] dark:text-neutral-300 hover:border-[#9CA3AF] dark:hover:border-white/[0.24] hover:text-[#1F2328] dark:hover:text-white'
                        }`}
                      >
                        <span dir={lang.dir}>{lang.nativeName}</span>
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}

            {/* 13. Related Articles */}
            {relatedPosts.length > 0 && (
              <aside aria-label="Related articles" className="mt-14 pt-8 border-t border-[#E5E7EB] dark:border-white/[0.08] space-y-5">
                <h2 className="font-display text-[1.35rem] font-semibold tracking-[-0.02em] text-[#1F2328] dark:text-white">
                  Related articles
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  {relatedPosts.slice(0, 4).map((rel) => {
                    const relCat = getArticleEditorialCategory(rel);
                    return (
                      <Link
                        key={rel.slug}
                        to={getLocalizedBlogPath(requestedLangMeta.code, rel.slug)}
                        className="group rounded-xl border border-[#E5E7EB] dark:border-white/[0.08] bg-white dark:bg-[#111115] hover:border-[#BDBDBD] dark:hover:border-white/[0.18] transition-colors overflow-hidden flex flex-col"
                      >
                        <div className="aspect-[16/9] w-full overflow-hidden bg-[#F3F4F6] dark:bg-[#16161B] border-b border-[#E5E7EB] dark:border-white/[0.08]">
                          {!failedThumbSlugs[rel.slug] ? (
                            <img
                              src={rel.featuredImage}
                              alt={rel.featuredImageAlt}
                              width={1280}
                              height={720}
                              loading="lazy"
                              decoding="async"
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setFailedThumbSlugs((prev) => ({ ...prev, [rel.slug]: true }))
                              }
                              className="w-full h-full max-w-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center p-4 text-center bg-[#F8F9FA] dark:bg-[#14171F]">
                              <BookOpen size={18} className="text-[#C81E1E] dark:text-[#FF6B5E]" aria-hidden="true" />
                            </div>
                          )}
                        </div>
                        <div className="p-4 space-y-1.5 flex-1 flex flex-col justify-between">
                          <div className="space-y-1.5">
                            <div className="text-[12px] text-[#5F6368] dark:text-neutral-400 tabular-nums">
                              <span className="font-medium text-[#C81E1E] dark:text-[#FF6B5E]">{relCat.shortName}</span>
                              {' · '}
                              {rel.readTimeMinutes} min read
                            </div>
                            <h3 className="font-display text-[15.5px] font-semibold leading-snug text-[#1F2328] dark:text-neutral-100 group-hover:text-[#C81E1E] dark:group-hover:text-[#FF6B5E] transition-colors">
                              {rel.title}
                            </h3>
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </aside>
            )}

            {/* Previous / Next Navigation */}
            <nav
              aria-label="Article sequence navigation"
              className="mt-12 pt-8 border-t border-[#E5E7EB] dark:border-white/[0.08] grid grid-cols-1 sm:grid-cols-2 gap-4"
            >
              {prevPost ? (
                <Link
                  to={getLocalizedBlogPath(requestedLangMeta.code, prevPost.slug)}
                  className="p-4 rounded-xl border border-[#E5E7EB] dark:border-white/[0.08] bg-white dark:bg-[#111115] hover:border-[#BDBDBD] dark:hover:border-white/[0.18] transition-colors group space-y-1"
                >
                  <div className="inline-flex items-center gap-1.5 text-[12px] text-[#5F6368] dark:text-neutral-400">
                    <ArrowLeft size={13} aria-hidden="true" />
                    <span>Previous article</span>
                  </div>
                  <div className="font-display text-[14.5px] font-semibold text-[#1F2328] dark:text-neutral-100 group-hover:text-[#C81E1E] dark:group-hover:text-[#FF6B5E] transition-colors leading-snug">
                    {prevPost.title}
                  </div>
                </Link>
              ) : (
                <Link
                  to={getLocalizedBlogPath(requestedLangMeta.code)}
                  className="p-4 rounded-xl border border-[#E5E7EB] dark:border-white/[0.08] bg-white dark:bg-[#111115] hover:border-[#BDBDBD] dark:hover:border-white/[0.18] transition-colors group space-y-1"
                >
                  <div className="inline-flex items-center gap-1.5 text-[12px] text-[#5F6368] dark:text-neutral-400">
                    <BookOpen size={13} aria-hidden="true" />
                    <span>All articles</span>
                  </div>
                  <div className="font-display text-[14.5px] font-semibold text-[#1F2328] dark:text-neutral-100 group-hover:text-[#C81E1E] dark:group-hover:text-[#FF6B5E] transition-colors leading-snug">
                    Browse the VIZRA Blog library
                  </div>
                </Link>
              )}

              {nextPost ? (
                <Link
                  to={getLocalizedBlogPath(requestedLangMeta.code, nextPost.slug)}
                  className="p-4 rounded-xl border border-[#E5E7EB] dark:border-white/[0.08] bg-white dark:bg-[#111115] hover:border-[#BDBDBD] dark:hover:border-white/[0.18] transition-colors group space-y-1 sm:text-right"
                >
                  <div className="inline-flex items-center gap-1.5 text-[12px] text-[#5F6368] dark:text-neutral-400 sm:justify-end w-full">
                    <span>Next article</span>
                    <ArrowRight size={13} aria-hidden="true" />
                  </div>
                  <div className="font-display text-[14.5px] font-semibold text-[#1F2328] dark:text-neutral-100 group-hover:text-[#C81E1E] dark:group-hover:text-[#FF6B5E] transition-colors leading-snug">
                    {nextPost.title}
                  </div>
                </Link>
              ) : (
                <Link
                  to="/docs"
                  className="p-4 rounded-xl border border-[#E5E7EB] dark:border-white/[0.08] bg-white dark:bg-[#111115] hover:border-[#BDBDBD] dark:hover:border-white/[0.18] transition-colors group space-y-1 sm:text-right"
                >
                  <div className="inline-flex items-center gap-1.5 text-[12px] text-[#5F6368] dark:text-neutral-400 sm:justify-end w-full">
                    <span>Documentation</span>
                    <ArrowRight size={13} aria-hidden="true" />
                  </div>
                  <div className="font-display text-[14.5px] font-semibold text-[#1F2328] dark:text-neutral-100 group-hover:text-[#C81E1E] dark:group-hover:text-[#FF6B5E] transition-colors leading-snug">
                    Explore VIZRA Documentation
                  </div>
                </Link>
              )}
            </nav>
          </div>

          {/* 8 (Desktop). Sticky Right-Hand "On this page" TOC Sidebar */}
          <BlogTableOfContents entries={tocEntries} variant="desktop" />
        </div>
      </article>

      {/* VIZRA Article Agent (lazy-loaded interactive assistant) */}
      <Suspense fallback={null}>
        <BlogArticleAgent
          post={post}
          currentSection={activeSection}
          allPosts={allPosts}
        />
      </Suspense>

      {/* Reusable Source Preview Modal (mounted on demand) */}
      {previewSource && (
        <Suspense fallback={null}>
          <SourcePreviewModal
            source={previewSource}
            isOpen={true}
            onClose={handleCloseSourcePreview}
            returnFocusTo={previewTriggerEl}
          />
        </Suspense>
      )}
    </div>
  );
};
