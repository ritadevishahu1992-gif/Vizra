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
    if (entries.length === 0) return;

    const handleScroll = () => {
      const scrollY = window.scrollY + 130;
      let current = entries[0].id;
      for (const entry of entries) {
        const el = document.getElementById(entry.id);
        if (el && el.offsetTop <= scrollY) {
          current = entry.id;
        }
      }
      setActiveId(current);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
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
      <div className="lg:hidden rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] px-4 py-3.5">
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          className="w-full flex items-center justify-between gap-3 text-left text-[13.5px] font-semibold text-[#1F2328] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E] rounded-sm"
        >
          <span>On this page</span>
          <span className="inline-flex items-center gap-1 text-[12px] font-normal text-[#5F6368]">
            <span>{entries.length} sections</span>
            {mobileOpen ? (
              <ChevronUp size={15} aria-hidden="true" />
            ) : (
              <ChevronDown size={15} aria-hidden="true" />
            )}
          </span>
        </button>

        <nav aria-label="On this page" className="mt-2.5 pt-2.5 border-t border-[#E5E7EB]">
          <ol className="space-y-1.5 text-[13.5px] leading-snug">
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
                    className={`block py-0.5 transition-colors ${
                      isActive
                        ? 'text-[#C81E1E] font-medium'
                        : 'text-[#3C4043] hover:text-[#18181B]'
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
              className="mt-2 text-[12.5px] font-medium text-[#C81E1E] hover:underline underline-offset-4 cursor-pointer"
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
      className="hidden lg:block sticky top-24 self-start max-h-[calc(100vh-7rem)] overflow-y-auto pl-5 border-l border-[#E5E7EB]"
    >
      <div className="mb-3 text-[12.5px] font-semibold text-[#1F2328]">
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
                      ? 'text-[#C81E1E] font-medium'
                      : 'text-[#5F6368] hover:text-[#1F2328]'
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
