import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

export interface TocEntry {
  id: string;
  heading: string;
  level: 2 | 3;
}

interface BlogTableOfContentsProps {
  entries: TocEntry[];
  variant: 'desktop' | 'mobile';
}

export const BlogTableOfContents: React.FC<BlogTableOfContentsProps> = ({
  entries,
  variant,
}) => {
  const [activeId, setActiveId] = useState<string>(entries[0]?.id ?? '');
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (entries.length === 0 || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (observed) => {
        const visible = observed
          .filter((item) => item.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0 && visible[0].target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: '-110px 0px -70% 0px', threshold: 0 }
    );

    for (const entry of entries) {
      const el = document.getElementById(entry.id);
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [entries]);

  const handleJump = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    const target = document.getElementById(id);
    if (target) {
      const top = target.getBoundingClientRect().top + window.scrollY - 92;
      window.scrollTo({ top, behavior: 'smooth' });
      window.history.replaceState(null, '', `#${id}`);
      setActiveId(id);
    }
    setMobileOpen(false);
  };

  if (entries.length === 0) return null;

  if (variant === 'mobile') {
    const previewEntries = mobileOpen ? entries : entries.slice(0, 4);
    const hasHidden = entries.length > 4;

    return (
      <div className="lg:hidden rounded-lg border border-[#E5E7EB] dark:border-white/[0.08] bg-[#FAFAFB] dark:bg-[#111115] px-4 py-2">
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          className="w-full min-h-[44px] flex items-center justify-between gap-3 text-left text-[13.5px] font-semibold text-[#1F2328] dark:text-neutral-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E] rounded-sm"
        >
          <span>On this page</span>
          <span className="inline-flex items-center gap-1 text-[12px] font-normal text-[#5F6368] dark:text-neutral-400">
            <span>{entries.length} sections</span>
            {mobileOpen ? (
              <ChevronUp size={15} aria-hidden="true" />
            ) : (
              <ChevronDown size={15} aria-hidden="true" />
            )}
          </span>
        </button>

        <nav aria-label="On this page" className="mt-1 pt-2 border-t border-[#E5E7EB] dark:border-white/[0.08]">
          <ol className="space-y-1 text-[13.5px] leading-snug">
            {previewEntries.map((entry) => {
              const isActive = activeId === entry.id;
              return (
                <li
                  key={entry.id}
                  className={entry.level === 3 ? 'pl-4 text-[13px]' : ''}
                >
                  <a
                    href={`#${entry.id}`}
                    onClick={(e) => handleJump(e, entry.id)}
                    className={`min-h-[44px] py-2 flex items-center transition-colors ${
                      isActive
                        ? 'text-[#C81E1E] dark:text-[#FF6B5E] font-medium'
                        : 'text-[#3C4043] dark:text-neutral-300 hover:text-[#18181B] dark:hover:text-white'
                    }`}
                  >
                    {entry.heading}
                  </a>
                </li>
              );
            })}
          </ol>

          {hasHidden && (
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="mt-1 min-h-[44px] inline-flex items-center text-[13px] font-medium text-[#C81E1E] dark:text-[#FF6B5E] hover:underline underline-offset-4 cursor-pointer"
            >
              {mobileOpen
                ? 'Show fewer sections'
                : `Show all ${entries.length} sections`}
            </button>
          )}
        </nav>
      </div>
    );
  }

  // Sticky Right-Hand Sidebar ("On this page") for Desktop Documentation Layout
  return (
    <aside
      aria-label="On this page"
      className="hidden lg:block sticky top-24 self-start max-h-[calc(100vh-7rem)] overflow-y-auto pl-5 border-l border-[#E5E7EB] dark:border-white/[0.08]"
    >
      <div className="mb-3 text-[12.5px] font-semibold text-[#1F2328] dark:text-neutral-100">
        On this page
      </div>
      <nav aria-label="Article sections">
        <ol className="space-y-2 text-[13px] leading-[1.45]">
          {entries.map((entry) => {
            const isActive = activeId === entry.id;
            return (
              <li
                key={entry.id}
                className={entry.level === 3 ? 'pl-3 text-[12.5px]' : ''}
              >
                <a
                  href={`#${entry.id}`}
                  onClick={(e) => handleJump(e, entry.id)}
                  className={`block py-0.5 transition-colors ${
                    isActive
                      ? 'text-[#C81E1E] dark:text-[#FF6B5E] font-medium'
                      : 'text-[#5F6368] dark:text-neutral-400 hover:text-[#1F2328] dark:hover:text-white'
                  }`}
                >
                  {entry.heading}
                </a>
              </li>
            );
          })}
        </ol>
      </nav>
    </aside>
  );
};
