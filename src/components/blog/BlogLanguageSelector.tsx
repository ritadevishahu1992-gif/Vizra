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
        className={`inline-flex items-center justify-between gap-2 rounded-full border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
          compact
            ? 'h-8 px-3 text-xs'
            : 'h-10 px-3.5 text-xs sm:text-[13px]'
        } border-neutral-300 dark:border-white/[0.14] bg-white dark:bg-[#111114] text-neutral-900 dark:text-[#F5F5F5] hover:border-[#C81E1E]/60 dark:hover:border-[#EB3B2D]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb3b2d]`}
      >
        <Globe size={compact ? 14 : 15} className="text-[#C81E1E] dark:text-[#EB3B2D] shrink-0" aria-hidden="true" />
        <span className="font-medium truncate max-w-[135px]" dir={currentMeta.dir}>
          {currentMeta.nativeName}
        </span>
        <span className="font-mono text-[10px] uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
          {currentMeta.bcp47}
        </span>
        <ChevronDown
          size={14}
          className={`text-neutral-500 dark:text-neutral-400 transition-transform shrink-0 ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <>
          {/* Mobile backdrop */}
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs z-40 sm:hidden"
            onClick={() => setOpen(false)}
          />

          <div
            role="dialog"
            aria-label="Select blog language (105 languages supported)"
            dir="ltr"
            className="fixed inset-x-3 bottom-3 top-16 sm:inset-auto sm:absolute sm:right-0 sm:top-full sm:mt-2 z-50 sm:w-[440px] max-h-[82vh] sm:max-h-[540px] flex flex-col rounded-2xl border border-neutral-200 dark:border-white/15 bg-white dark:bg-[#111111] shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="px-4 py-3 border-b border-neutral-200 dark:border-white/10 flex items-center justify-between gap-2 bg-neutral-50 dark:bg-[#161616]">
              <div>
                <div className="text-xs font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
                  <Globe size={14} className="text-[#eb3b2d]" />
                  <span>Global Blog Languages ({BLOG_LANGUAGES.length})</span>
                </div>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                  {articleSlug
                    ? `${publishedAvailableCount} published versions ready for this monograph`
                    : `${publishedAvailableCount} languages with published monographs`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close language selector"
                className="p-1.5 rounded-lg text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/60 dark:hover:bg-white/10 transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            {/* Search Input */}
            <div className="p-3 border-b border-neutral-200 dark:border-white/10 space-y-2.5">
              <div className="relative">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
                />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search 105 languages (e.g. हिन्दी, Español, العربية, ja)..."
                  className="w-full pl-9 pr-8 py-2 text-xs rounded-lg border border-neutral-200 dark:border-white/15 bg-neutral-50 dark:bg-[#0a0a0a] text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:border-[#eb3b2d]"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Clear language search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 dark:hover:text-white"
                  >
                    <X size={13} />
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
                    className={`shrink-0 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                      activeTab === tab.id
                        ? 'bg-[#eb3b2d] text-white'
                        : 'bg-neutral-100 dark:bg-white/5 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-white/10'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Language List */}
            <div className="flex-1 overflow-y-auto divide-y divide-neutral-100 dark:divide-white/5">
              {filteredLanguages.length === 0 ? (
                <div className="py-10 px-4 text-center text-xs text-neutral-500 dark:text-neutral-400">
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
                      className={`w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left transition-colors ${
                        isActive
                          ? 'bg-[#eb3b2d]/10 dark:bg-[#eb3b2d]/15'
                          : 'hover:bg-neutral-50 dark:hover:bg-white/5'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span
                            dir={lang.dir}
                            className={`text-sm font-medium truncate ${
                              isActive
                                ? 'text-[#eb3b2d]'
                                : 'text-neutral-900 dark:text-white'
                            }`}
                          >
                            {lang.nativeName}
                          </span>
                          {lang.dir === 'rtl' && (
                            <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-neutral-200/80 dark:bg-white/10 text-neutral-600 dark:text-neutral-300">
                              RTL
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                          {lang.englishName} · <span className="font-mono">{lang.bcp47}</span> ·{' '}
                          {lang.region}
                        </div>
                      </div>

                      <div className="shrink-0 flex items-center gap-2">
                        {renderStatusBadge(lang)}
                        {isActive && <Check size={14} className="text-[#eb3b2d]" />}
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
