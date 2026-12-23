import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen } from 'lucide-react';
import type { BlogPostSummary } from '../../data/blog/types';
import { getLocalizedBlogPath } from '../../data/blogLanguages';
import { getArticleEditorialCategory } from '../../data/blogCategories';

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
  eager?: boolean;
}

const ArticleThumbnail: React.FC<ArticleThumbnailProps> = ({
  src,
  alt,
  title,
  eager = false,
}) => {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div className="w-full h-full bg-[#F3F4F6] dark:bg-[#16161B] flex flex-col items-center justify-center p-5 text-center">
        <BookOpen size={20} className="text-[#C81E1E] dark:text-[#FF6B5E] mb-2" aria-hidden="true" />
        <span className="text-xs font-medium text-[#3C4043] dark:text-neutral-300 line-clamp-2 max-w-[26ch]">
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
      fetchPriority={eager ? 'high' : undefined}
      decoding="async"
      draggable={false}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-full h-full object-cover object-center group-hover:scale-[1.02] transition-transform duration-300 ease-out select-none"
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
  const editorialCat = getArticleEditorialCategory(post);

  return (
    <article>
      <Link
        to={href}
        className="group grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch rounded-xl border border-[#E5E7EB] dark:border-white/[0.08] bg-white dark:bg-[#111115] hover:border-[#BDBDBD] dark:hover:border-white/[0.18] hover:shadow-[0_6px_24px_rgba(15,23,42,0.05)] dark:hover:shadow-[0_12px_32px_rgba(0,0,0,0.45)] transition-all duration-200 overflow-hidden p-4 sm:p-5 lg:p-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E]"
      >
        <div className="lg:col-span-7 aspect-[16/9] w-full overflow-hidden rounded-lg bg-[#F3F4F6] dark:bg-[#16161B] border border-[#E5E7EB] dark:border-white/[0.08]">
          <ArticleThumbnail
            src={post.featuredImage}
            alt={post.featuredImageAlt}
            title={post.title}
            eager={true}
          />
        </div>

        <div className="lg:col-span-5 flex flex-col justify-between gap-5 py-1 min-w-0">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] tabular-nums">
              <span className="font-semibold text-[#C81E1E] dark:text-[#FF6B5E]">{editorialCat.name}</span>
              <span aria-hidden="true" className="text-[#D1D5DB] dark:text-neutral-600">·</span>
              <time dateTime={post.publishedAt} className="text-[#5F6368] dark:text-neutral-400">
                {formatEditorialDate(post.publishedAt)}
              </time>
            </div>

            <h3 className="font-display text-xl sm:text-2xl lg:text-[1.65rem] font-semibold tracking-[-0.02em] leading-[1.2] text-[#1F2328] dark:text-neutral-100 group-hover:text-[#C81E1E] dark:group-hover:text-[#FF6B5E] transition-colors [text-wrap:balance]">
              {post.title}
            </h3>

            <p className="text-[14.5px] sm:text-[15px] leading-[1.65] text-[#5F6368] dark:text-neutral-400 line-clamp-4">
              {post.excerpt}
            </p>
          </div>

          <div className="pt-4 border-t border-[#F1F3F4] dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-3 text-[12.5px] text-[#5F6368] dark:text-neutral-400 tabular-nums">
            <span>
              {post.author} · {post.readTimeMinutes} min read
            </span>
            <span className="inline-flex items-center gap-1 text-[#1F2328] dark:text-neutral-200 group-hover:text-[#C81E1E] dark:group-hover:text-[#FF6B5E] transition-colors font-semibold whitespace-nowrap">
              <span>Read article</span>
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
  const editorialCat = getArticleEditorialCategory(post);

  return (
    <article className="h-full">
      <Link
        to={href}
        className="group h-full rounded-xl border border-[#E5E7EB] dark:border-white/[0.08] bg-white dark:bg-[#111115] hover:border-[#BDBDBD] dark:hover:border-white/[0.18] hover:shadow-[0_6px_24px_rgba(15,23,42,0.05)] dark:hover:shadow-[0_12px_32px_rgba(0,0,0,0.45)] transition-all duration-200 overflow-hidden flex flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E]"
      >
        <div className="aspect-[16/9] w-full overflow-hidden bg-[#F3F4F6] dark:bg-[#16161B] border-b border-[#E5E7EB] dark:border-white/[0.08] shrink-0">
          <ArticleThumbnail
            src={post.featuredImage}
            alt={post.featuredImageAlt}
            title={post.title}
          />
        </div>

        <div className="p-5 flex-1 flex flex-col justify-between gap-4 min-w-0">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] tabular-nums">
              <span className="font-semibold text-[#C81E1E] dark:text-[#FF6B5E]">{editorialCat.shortName}</span>
              <span aria-hidden="true" className="text-[#D1D5DB] dark:text-neutral-600">·</span>
              <time dateTime={post.publishedAt} className="text-[#5F6368] dark:text-neutral-400">
                {formatEditorialDate(post.publishedAt)}
              </time>
            </div>

            <h3 className="font-display text-[17px] sm:text-[18px] font-semibold tracking-[-0.015em] leading-[1.3] text-[#1F2328] dark:text-neutral-100 group-hover:text-[#C81E1E] dark:group-hover:text-[#FF6B5E] transition-colors line-clamp-2 [text-wrap:balance]">
              {post.title}
            </h3>

            <p className="text-[13.5px] sm:text-[14px] leading-[1.6] text-[#5F6368] dark:text-neutral-400 line-clamp-3">
              {post.excerpt}
            </p>
          </div>

          <div className="pt-3.5 border-t border-[#F1F3F4] dark:border-white/[0.06] flex items-center justify-between gap-2 text-[12px] text-[#5F6368] dark:text-neutral-400 tabular-nums">
            <span className="truncate">
              {post.author} · {post.readTimeMinutes} min read
            </span>
            <ArrowRight
              size={14}
              className="text-[#5F6368] dark:text-neutral-400 group-hover:text-[#C81E1E] dark:group-hover:text-[#FF6B5E] transition-all duration-150 group-hover:translate-x-0.5 shrink-0"
              aria-hidden="true"
            />
          </div>
        </div>
      </Link>
    </article>
  );
};
