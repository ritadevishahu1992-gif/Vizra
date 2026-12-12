import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen } from 'lucide-react';
import type { BlogPostSummary } from '../../data/blog/types';
import { TOTAL_BLOG_LANGUAGES, getLocalizedBlogPath } from '../../data/blogLanguages';

export function formatEditorialDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

interface ArticleThumbnailProps {
  src: string;
  alt: string;
  title: string;
  articleNumber: number;
  eager?: boolean;
}

const ArticleThumbnail: React.FC<ArticleThumbnailProps> = ({
  src,
  alt,
  title,
  articleNumber,
  eager = false,
}) => {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div className="w-full h-full bg-[#0E0E11] flex flex-col items-center justify-center p-5 text-center border-b border-white/[0.06]">
        <BookOpen size={20} className="text-[#EB3B2D] mb-2" aria-hidden="true" />
        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-400">
          Monograph {String(articleNumber).padStart(2, '0')}
        </span>
        <span className="mt-1 text-xs font-display font-medium text-neutral-200 line-clamp-2 max-w-[26ch]">
          {title}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt || title}
      width={1280}
      height={720}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      draggable={false}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-full h-full object-cover object-center group-hover:scale-[1.025] transition-transform duration-300 ease-out select-none"
    />
  );
};

export interface LeadMonographCardProps {
  post: BlogPostSummary;
  activeLanguage: string;
}

export const LeadMonographCard: React.FC<LeadMonographCardProps> = ({
  post,
  activeLanguage,
}) => {
  const href = getLocalizedBlogPath(activeLanguage, post.slug);

  return (
    <article className="space-y-3">
      <div className="flex items-center justify-between gap-4">
        <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-neutral-500 dark:text-neutral-400">
          Lead Monograph · Start the Series
        </span>
        <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-neutral-500 dark:text-neutral-400 tabular-nums">
          No. {String(post.number).padStart(2, '0')}
        </span>
      </div>

      <Link
        to={href}
        className="group grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 lg:gap-8 items-stretch rounded-2xl border border-neutral-200 dark:border-white/[0.09] bg-white dark:bg-[#111114] hover:border-[#C81E1E]/60 dark:hover:border-[#EB3B2D]/60 transition-colors duration-200 overflow-hidden p-4 sm:p-5 lg:p-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D]"
      >
        <div
          onContextMenu={(e) => e.preventDefault()}
          className="lg:col-span-7 aspect-[16/9] lg:aspect-auto lg:min-h-[300px] w-full overflow-hidden rounded-xl bg-[#0A0A0C] border border-neutral-200/70 dark:border-white/[0.06]"
        >
          <ArticleThumbnail
            src={post.featuredImage}
            alt={post.featuredImageAlt}
            title={post.title}
            articleNumber={post.number}
            eager={true}
          />
        </div>

        <div className="lg:col-span-5 flex flex-col justify-between gap-5 py-0.5 min-w-0">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] uppercase tracking-[0.14em] tabular-nums">
              <span className="text-[#C81E1E] dark:text-[#F25447] font-semibold">
                {post.category}
              </span>
              <span aria-hidden="true" className="text-neutral-400 dark:text-neutral-600">
                ·
              </span>
              <span className="text-neutral-600 dark:text-neutral-400">
                {formatEditorialDate(post.publishedAt)}
              </span>
            </div>

            <h2 className="font-display text-xl sm:text-2xl lg:text-[1.75rem] font-semibold tracking-[-0.02em] leading-[1.18] text-neutral-950 dark:text-[#F5F5F5] group-hover:text-[#C81E1E] dark:group-hover:text-[#EB3B2D] transition-colors [text-wrap:balance]">
              {post.title}
            </h2>

            <p className="text-sm sm:text-[15px] leading-[1.65] text-neutral-600 dark:text-neutral-300 line-clamp-4">
              {post.excerpt}
            </p>
          </div>

          <div className="pt-4 border-t border-neutral-200 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-neutral-600 dark:text-neutral-400 tabular-nums">
            <span>
              {post.readTimeMinutes} min read · {post.sourceCount} sources · {TOTAL_BLOG_LANGUAGES} langs
            </span>
            <span className="inline-flex items-center gap-1.5 text-neutral-950 dark:text-[#F5F5F5] group-hover:text-[#C81E1E] dark:group-hover:text-[#EB3B2D] transition-colors font-semibold whitespace-nowrap">
              <span>Read Monograph</span>
              <ArrowRight
                size={14}
                className="transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </span>
          </div>
        </div>
      </Link>
    </article>
  );
};

export interface EditorialArticleCardProps {
  post: BlogPostSummary;
  activeLanguage: string;
}

export const EditorialArticleCard: React.FC<EditorialArticleCardProps> = ({
  post,
  activeLanguage,
}) => {
  const href = getLocalizedBlogPath(activeLanguage, post.slug);

  return (
    <article className="h-full">
      <Link
        to={href}
        className="group h-full rounded-2xl border border-neutral-200 dark:border-white/[0.09] bg-white dark:bg-[#111114] hover:border-[#C81E1E]/60 dark:hover:border-[#EB3B2D]/60 transition-colors duration-200 overflow-hidden flex flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D]"
      >
        <div
          onContextMenu={(e) => e.preventDefault()}
          className="aspect-[16/9] w-full overflow-hidden bg-[#0A0A0C] border-b border-neutral-200/70 dark:border-white/[0.06] shrink-0"
        >
          <ArticleThumbnail
            src={post.featuredImage}
            alt={post.featuredImageAlt}
            title={post.title}
            articleNumber={post.number}
          />
        </div>

        <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4 min-w-0">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.14em] tabular-nums">
              <span className="text-[#C81E1E] dark:text-[#F25447] font-semibold">
                {post.category}
              </span>
              <span aria-hidden="true" className="text-neutral-400 dark:text-neutral-600">
                ·
              </span>
              <span className="text-neutral-500 dark:text-neutral-400">
                No. {String(post.number).padStart(2, '0')}
              </span>
            </div>

            <h3 className="font-display text-[17px] sm:text-[19px] font-semibold tracking-[-0.015em] leading-[1.3] text-neutral-950 dark:text-[#F5F5F5] group-hover:text-[#C81E1E] dark:group-hover:text-[#EB3B2D] transition-colors line-clamp-2 [text-wrap:balance]">
              {post.title}
            </h3>

            <p className="text-[13.5px] sm:text-sm leading-[1.6] text-neutral-600 dark:text-neutral-400 line-clamp-3">
              {post.excerpt}
            </p>
          </div>

          <div className="pt-3.5 border-t border-neutral-200/80 dark:border-white/[0.07] flex items-center justify-between gap-2 text-[11px] sm:text-xs font-mono text-neutral-600 dark:text-neutral-400 tabular-nums">
            <span className="truncate">
              {formatEditorialDate(post.publishedAt)} · {post.readTimeMinutes} min
              {post.sourceCount > 0 ? ` · ${post.sourceCount} src` : ''}
            </span>
            <span className="inline-flex items-center gap-1 text-neutral-900 dark:text-[#F5F5F5] group-hover:text-[#C81E1E] dark:group-hover:text-[#EB3B2D] transition-colors font-semibold shrink-0 whitespace-nowrap">
              <span>Read</span>
              <ArrowRight
                size={13}
                className="transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </span>
          </div>
        </div>
      </Link>
    </article>
  );
};
