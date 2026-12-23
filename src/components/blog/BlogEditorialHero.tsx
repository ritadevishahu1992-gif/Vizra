import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Search, X } from 'lucide-react';
import {
  BlogLanguageSelector,
  type LanguageCoverageItem,
} from './BlogLanguageSelector';
import type { BlogPostSummary } from '../../data/blog/types';
import { getLocalizedBlogPath } from '../../data/blogLanguages';

export interface BlogEditorialHeroProps {
  totalArticles: number;
  totalCategories: number;
  totalLanguages: number;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  filteredCount: number;
  isFiltering: boolean;
  activeLanguage: string;
  languageCoverage: Record<string, LanguageCoverageItem>;
  featuredHighlight?: BlogPostSummary;
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
}

export const BlogEditorialHero: React.FC<BlogEditorialHeroProps> = ({
  totalArticles,
  totalCategories,
  totalLanguages,
  searchQuery,
  onSearchChange,
  filteredCount,
  isFiltering,
  activeLanguage,
  languageCoverage,
  featuredHighlight,
  searchInputRef,
}) => {
  return (
    <section
      aria-labelledby="vizra-blog-hero-heading"
      className="border-b border-[#E5E7EB] dark:border-white/[0.08] bg-white dark:bg-[#090909]"
    >
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-10 pt-10 pb-10 sm:pt-14 sm:pb-12">
        <div className="max-w-[780px] space-y-5">
          {/* Quiet unboxed editorial kicker */}
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-[#5F6368] dark:text-neutral-400 tabular-nums">
            <span className="font-semibold text-[#C81E1E] dark:text-[#FF6B5E]">VIZRA Editorial</span>
            <span aria-hidden="true" className="text-[#D1D5DB] dark:text-neutral-600">·</span>
            <span>{totalArticles} published articles</span>
            <span aria-hidden="true" className="text-[#D1D5DB] dark:text-neutral-600">·</span>
            <span>{totalCategories} subject categories</span>
            <span aria-hidden="true" className="text-[#D1D5DB] dark:text-neutral-600">·</span>
            <span>{totalLanguages} languages</span>
          </div>

          {/* Primary Heading */}
          <h1
            id="vizra-blog-hero-heading"
            className="font-display text-[2rem] leading-[1.12] sm:text-[2.65rem] lg:text-[3rem] font-semibold tracking-[-0.025em] text-[#1F2328] dark:text-white [text-wrap:balance]"
          >
            Knowledge for a world powered by AI.
          </h1>

          {/* Description */}
          <p className="text-[16px] sm:text-[17.5px] leading-[1.65] text-[#5F6368] dark:text-neutral-400 max-w-[62ch]">
            Explore practical AI guides, development tutorials, technology insights and solutions that help you understand and build better.
          </p>

          {/* Search Bar & Language Selector */}
          <div className="pt-2 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="relative flex-1 max-w-[540px]">
              <label htmlFor="vizra-blog-search" className="sr-only">
                Search articles by topic, keyword, or concept
              </label>
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5F6368] dark:text-neutral-400 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                id="vizra-blog-search"
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search articles, guides, models, or topics..."
                autoComplete="off"
                className="w-full h-11 pl-10 pr-24 rounded-lg bg-[#F8F9FA] dark:bg-[#111115] hover:bg-[#F3F4F6] dark:hover:bg-[#16161B] focus:bg-white dark:focus:bg-[#16161B] border border-[#D1D5DB] dark:border-white/[0.14] focus:border-[#C81E1E] dark:focus:border-[#EB3B2D] focus:outline-none focus:ring-2 focus:ring-[#C81E1E]/15 dark:focus:ring-[#EB3B2D]/25 text-[14.5px] text-[#1F2328] dark:text-neutral-100 placeholder:text-[#70757A] dark:placeholder:text-neutral-500 transition-colors"
              />
              <div className="absolute right-0 top-1/2 -translate-y-1/2 flex items-center gap-1">
                {isFiltering && (
                  <span className="font-mono text-[11px] text-[#5F6368] dark:text-neutral-400 tabular-nums pr-1.5">
                    {filteredCount}/{totalArticles}
                  </span>
                )}
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => onSearchChange('')}
                    aria-label="Clear search query"
                    className="h-11 w-11 rounded-md inline-flex items-center justify-center text-[#5F6368] dark:text-neutral-400 hover:text-[#1F2328] dark:hover:text-white hover:bg-[#E5E7EB]/70 dark:hover:bg-white/[0.08] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E]"
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            <div className="shrink-0">
              <BlogLanguageSelector
                currentLanguage={activeLanguage}
                languageCoverage={languageCoverage}
                totalArticles={totalArticles}
              />
            </div>
          </div>

          {/* Optional Quiet Featured Reference Strip */}
          {featuredHighlight && (
            <div className="pt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13.5px] text-[#5F6368] dark:text-neutral-400">
              <span className="font-medium text-[#1F2328] dark:text-neutral-200">Featured guide:</span>
              <Link
                to={getLocalizedBlogPath(activeLanguage, featuredHighlight.slug)}
                className="inline-flex items-center gap-1 text-[#C81E1E] dark:text-[#FF6B5E] hover:underline underline-offset-4 font-medium"
              >
                <span>{featuredHighlight.title}</span>
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
