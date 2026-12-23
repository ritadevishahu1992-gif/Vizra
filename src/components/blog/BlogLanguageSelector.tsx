import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Check,
  ChevronDown,
  Clock,
  Globe,
  Loader2,
  Search,
  X,
} from 'lucide-react';
import {
  BLOG_LANGUAGES,
  DEFAULT_BLOG_LANGUAGE,
  getBlogLanguageOrDefault,
  getLocalizedBlogPath,
  type BlogLanguageMeta,
} from '../../data/blogLanguages';
import type { AvailableLanguageLink, TranslationStatus } from '../../types/blogTranslation';

export interface LanguageCoverageItem {
  code: string;
  publishedCount: number;
  completedCount: number;
}

export interface BlogLanguageSelectorProps {
  /** Currently active language code (e.g. 'en', 'hi', 'ar') */
  currentLanguage: string;
  /** Current article slug if on an individual article page; null/undefined on blog index */
  articleSlug?: string | null;
  /** Per-article availability map from /api/blog/localized/:lang/:slug */
  availableLanguages?: AvailableLanguageLink[];
  /** Per-language published counts from /api/blog/languages (used on blog index) */
  languageCoverage?: Record<string, LanguageCoverageItem>;
  /** Total published articles (for index coverage indicator) */
  totalArticles?: number;
  /** Compact variant for article sticky/header bars */
  compact?: boolean;
}

type FilterTab =
  | 'all'
  | 'featured'
  | 'available'
  | 'Asia'
  | 'Europe'
  | 'Middle East'
  | 'Africa'
  | 'Americas'
  | 'Oceania';

export const BlogLanguageSelector: React.FC<BlogLanguageSelectorProps> = ({
  currentLanguage,
  articleSlug,
  availableLanguages,
  languageCoverage,
  totalArticles = 30,
  compact = false,
}) => {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const currentMeta = useMemo(
    () => getBlogLanguageOrDefault(currentLanguage),
    [currentLanguage]
  );

  const availabilityByCode = useMemo(() => {
    const map = new Map<string, AvailableLanguageLink>();
    if (availableLanguages) {
      for (const item of availableLanguages) {
        map.set(item.code, item);
      }
    }
    return map;
  }, [availableLanguages]);

  const publishedAvailableCount = useMemo(() => {
    if (availableLanguages && availableLanguages.length > 0) {
      return availableLanguages.filter((l) => l.published).length;
    }
    if (languageCoverage) {
      return Object.values(languageCoverage).filter((c) => c.publishedCount > 0).length;
    }
    return 1;
  }, [availableLanguages, languageCoverage]);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => searchInputRef.current?.focus(), 40);

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const filteredLanguages = useMemo(() => {
    const q = query.trim().toLowerCase();

    const list = BLOG_LANGUAGES.filter((lang) => {
      if (activeTab === 'featured' && !lang.featured) return false;
      if (activeTab === 'available') {
        const av = availabilityByCode.get(lang.code);
        const cov = languageCoverage?.[lang.code];
        const isAvailable =
          lang.code === DEFAULT_BLOG_LANGUAGE ||
          Boolean(av?.published) ||
          Boolean(cov && cov.publishedCount > 0);
        if (!isAvailable) return false;
      } else if (activeTab === 'Americas') {
        if (lang.region !== 'North America' && lang.region !== 'South America') return false;
      } else if (
        activeTab !== 'all' &&
        activeTab !== 'featured' &&
        lang.region !== activeTab
      ) {
        return false;
      }

      if (!q) return true;
      return (
        lang.englishName.toLowerCase().includes(q) ||
        lang.nativeName.toLowerCase().includes(q) ||
        lang.code.toLowerCase().includes(q) ||
        lang.bcp47.toLowerCase().includes(q) ||
        lang.region.toLowerCase().includes(q)
      );
    });

    // Sort: current language first, then published/available, then featured, then alphabetical
    return [...list].sort((a, b) => {
      if (a.code === currentMeta.code) return -1;
      if (b.code === currentMeta.code) return 1;
      const aAvail =
        a.code === DEFAULT_BLOG_LANGUAGE ||
        Boolean(availabilityByCode.get(a.code)?.published) ||
        Boolean(languageCoverage?.[a.code]?.publishedCount);
      const bAvail =
        b.code === DEFAULT_BLOG_LANGUAGE ||
        Boolean(availabilityByCode.get(b.code)?.published) ||
        Boolean(languageCoverage?.[b.code]?.publishedCount);
      if (aAvail !== bAvail) return aAvail ? -1 : 1;
      if (Boolean(a.featured) !== Boolean(b.featured)) return a.featured ? -1 : 1;
      return a.englishName.localeCompare(b.englishName);
    });
  }, [query, activeTab, currentMeta.code, availabilityByCode, languageCoverage]);

  const handleSelectLanguage = (lang: BlogLanguageMeta) => {
    setOpen(false);
    setQuery('');
    const targetPath = getLocalizedBlogPath(lang.code, articleSlug || null);
    navigate(targetPath);
  };

  const renderStatusBadge = (lang: BlogLanguageMeta) => {
    if (articleSlug) {
      const av = availabilityByCode.get(lang.code);
      const status: TranslationStatus =
        lang.code === DEFAULT_BLOG_LANGUAGE
          ? 'completed'
          : av?.status || 'pending';
      const published = lang.code === DEFAULT_BLOG_LANGUAGE || Boolean(av?.published);

      if (published) {
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            <Check size={11} />
            Ready
          </span>
        );
      }
      if (status === 'processing') {
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-amber-600 dark:text-amber-400">
            <Loader2 size={10} className="animate-spin" />
            Translating
          </span>
        );
      }
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
          <Clock size={10} />
          Queued
        </span>
      );
    }

    // Blog listing view: show translated article coverage count
    const cov = languageCoverage?.[lang.code];
    const count =
      lang.code === DEFAULT_BLOG_LANGUAGE
        ? totalArticles
        : cov?.publishedCount ?? 0;

    if (count > 0) {
      return (
        <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400">
          {count}/{totalArticles}
        </span>
      );
    }
    return (
      <span className="text-[10px] font-mono text-neutral-400 dark:text-neutral-500">
        Queued
      </span>
    );
  };

  const tabs: Array<{ id: FilterTab; label: string }> = [
    { id: 'all', label: `All (${BLOG_LANGUAGES.length})` },
    { id: 'available', label: `Ready (${publishedAvailableCount})` },
    { id: 'featured', label: 'Major' },
    { id: 'Asia', label: 'Asia' },
    { id: 'Europe', label: 'Europe' },
    { id: 'Middle East', label: 'Middle East' },
    { id: 'Africa', label: 'Africa' },
    { id: 'Americas', label: 'Americas' },
    { id: 'Oceania', label: 'Oceania' },
  ];

  return (
    <div ref={containerRef} className="relative inline-block text-left">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Blog language selector. Current language: ${currentMeta.englishName} (${currentMeta.nativeName})`}
        className={`inline-flex items-center justify-between gap-2 rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
          compact
            ? 'h-8 px-2.5 text-xs'
            : 'h-11 px-3.5 text-[13.5px]'
        } border-[#D1D5DB] dark:border-white/[0.14] bg-white dark:bg-[#111115] text-[#1F2328] dark:text-neutral-100 hover:border-[#9CA3AF] dark:hover:border-white/[0.26] hover:bg-[#F8F9FA] dark:hover:bg-[#16161B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E]`}
      >
        <Globe size={compact ? 14 : 15} className="text-[#C81E1E] dark:text-[#FF6B5E] shrink-0" aria-hidden="true" />
        <span className="font-medium truncate max-w-[135px]" dir={currentMeta.dir}>
          {currentMeta.nativeName}
        </span>
        <span className="font-mono text-[10px] uppercase tracking-wider text-[#5F6368] dark:text-neutral-400">
          {currentMeta.bcp47}
        </span>
        <ChevronDown
          size={14}
          className={`text-[#5F6368] dark:text-neutral-400 transition-transform shrink-0 ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <>
          {/* Mobile backdrop */}
          <div
            className="fixed inset-0 bg-black/35 dark:bg-black/65 backdrop-blur-xs z-40 sm:hidden"
            onClick={() => setOpen(false)}
          />

          <div
            role="dialog"
            aria-label="Select blog language (105 languages supported)"
            dir="ltr"
            className="fixed inset-x-3 bottom-3 top-16 sm:inset-auto sm:absolute sm:right-0 sm:top-full sm:mt-2 z-[110] sm:w-[440px] max-h-[82vh] sm:max-h-[540px] flex flex-col rounded-xl border border-[#E5E7EB] dark:border-white/[0.1] bg-white dark:bg-[#111115] shadow-[0_16px_40px_rgba(15,23,42,0.14)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.7)] overflow-hidden text-[#1F2328] dark:text-neutral-100"
          >
            {/* Header */}
            <div className="px-4 py-3 border-b border-[#E5E7EB] dark:border-white/[0.08] flex items-center justify-between gap-2 bg-[#F8F9FA] dark:bg-[#16161B]">
              <div>
                <div className="text-xs font-semibold text-[#1F2328] dark:text-neutral-100 flex items-center gap-2">
                  <Globe size={14} className="text-[#C81E1E] dark:text-[#FF6B5E]" aria-hidden="true" />
                  <span>Reading Languages ({BLOG_LANGUAGES.length})</span>
                </div>
                <p className="text-[11px] text-[#5F6368] dark:text-neutral-400 mt-0.5">
                  {articleSlug
                    ? `${publishedAvailableCount} published versions ready for this article`
                    : `${publishedAvailableCount} languages with published articles`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close language selector"
                className="p-1.5 rounded-lg text-[#5F6368] dark:text-neutral-400 hover:text-[#1F2328] dark:hover:text-white hover:bg-[#E5E7EB]/60 dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            {/* Search Input */}
            <div className="p-3 border-b border-[#E5E7EB] dark:border-white/[0.08] space-y-2.5 bg-white dark:bg-[#111115]">
              <div className="relative">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#5F6368] dark:text-neutral-400 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search 105 languages (e.g. हिन्दी, Español, العربية, ja)..."
                  className="w-full pl-9 pr-8 py-2 text-xs rounded-lg border border-[#D1D5DB] dark:border-white/[0.14] bg-[#F8F9FA] dark:bg-[#16161B] text-[#1F2328] dark:text-neutral-100 placeholder:text-[#70757A] dark:placeholder:text-neutral-500 focus:outline-none focus:bg-white dark:focus:bg-[#18181F] focus:border-[#C81E1E] dark:focus:border-[#EB3B2D]"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Clear language search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5F6368] dark:text-neutral-400 hover:text-[#1F2328] dark:hover:text-white cursor-pointer"
                  >
                    <X size={13} aria-hidden="true" />
                  </button>
                )}
              </div>

              {/* Region Filter Tabs */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`shrink-0 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                      activeTab === tab.id
                        ? 'bg-[#C81E1E] text-white'
                        : 'bg-[#F3F4F6] dark:bg-white/[0.06] text-[#3C4043] dark:text-neutral-300 hover:bg-[#E5E7EB] dark:hover:bg-white/[0.12]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Language List */}
            <div className="flex-1 overflow-y-auto divide-y divide-[#F1F3F4] dark:divide-white/[0.06] bg-white dark:bg-[#111115]">
              {filteredLanguages.length === 0 ? (
                <div className="py-10 px-4 text-center text-xs text-[#5F6368] dark:text-neutral-400">
                  No supported language matched &ldquo;{query}&rdquo;.
                </div>
              ) : (
                filteredLanguages.map((lang) => {
                  const isActive = lang.code === currentMeta.code;
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => handleSelectLanguage(lang)}
                      className={`w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#FEF2F2] dark:bg-[#EB3B2D]/15'
                          : 'hover:bg-[#F8F9FA] dark:hover:bg-white/[0.05]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span
                            dir={lang.dir}
                            className={`text-sm font-medium truncate ${
                              isActive
                                ? 'text-[#C81E1E] dark:text-[#FF6B5E]'
                                : 'text-[#1F2328] dark:text-neutral-100'
                            }`}
                          >
                            {lang.nativeName}
                          </span>
                          {lang.dir === 'rtl' && (
                            <span className="text-[10px] font-mono uppercase text-[#5F6368] dark:text-neutral-400">
                              RTL
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#5F6368] dark:text-neutral-400 truncate">
                          {lang.englishName} · <span className="font-mono">{lang.bcp47}</span> ·{' '}
                          {lang.region}
                        </div>
                      </div>

                      <div className="shrink-0 flex items-center gap-2">
                        {renderStatusBadge(lang)}
                        {isActive && <Check size={14} className="text-[#C81E1E] dark:text-[#FF6B5E]" aria-hidden="true" />}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
