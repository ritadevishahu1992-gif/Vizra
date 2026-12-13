import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen } from 'lucide-react';
import {
  BLOG_CATEGORIES,
  type BlogCategoryDefinition,
  type BlogCategorySlug,
} from '../../data/blogCategories';

export interface BlogCategorySectionProps {
  counts: Record<BlogCategorySlug, number>;
}

interface CategoryCardImageProps {
  src: string;
  alt: string;
  name: string;
}

const CategoryCardImage: React.FC<CategoryCardImageProps> = ({ src, alt, name }) => {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div className="w-full h-full bg-[#F3F4F6] flex flex-col items-center justify-center p-6 text-center">
        <BookOpen size={22} className="text-[#C81E1E] mb-2" aria-hidden="true" />
        <span className="text-[13px] font-medium text-[#3C4043]">{name}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      width={1280}
      height={720}
      loading="lazy"
      decoding="async"
      draggable={false}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-full h-full object-cover object-center group-hover:scale-[1.02] transition-transform duration-300 ease-out select-none"
    />
  );
};

interface CategoryCardProps {
  category: BlogCategoryDefinition;
  articleCount: number;
}

const CategoryCard: React.FC<CategoryCardProps> = ({ category, articleCount }) => {
  const countLabel =
    articleCount === 1
      ? '1 published article'
      : articleCount > 1
      ? `${articleCount} published articles`
      : 'Upcoming collection';

  return (
    <Link
      to={`/blog/category/${category.slug}`}
      className="group h-full flex flex-col rounded-xl border border-[#E5E7EB] bg-white hover:border-[#BDBDBD] hover:shadow-[0_6px_24px_rgba(15,23,42,0.06)] transition-all duration-200 overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E]"
    >
      {/* 16:9 Category Editorial Cover */}
      <div className="aspect-[16/9] w-full overflow-hidden bg-[#F3F4F6] border-b border-[#E5E7EB] shrink-0">
        <CategoryCardImage
          src={category.image}
          alt={category.imageAlt}
          name={category.name}
        />
      </div>

      {/* Structured Text Body */}
      <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-5 min-w-0">
        <div className="space-y-3">
          <h3 className="font-display text-[19px] sm:text-[20px] font-semibold tracking-[-0.015em] leading-[1.25] text-[#1F2328] group-hover:text-[#C81E1E] transition-colors">
            {category.name}
          </h3>

          <p className="text-[14px] leading-[1.6] text-[#5F6368]">
            {category.description}
          </p>

          {/* Included Topics — Clean Unboxed Typographic List */}
          <div className="pt-1.5 space-y-1">
            <div className="text-[11.5px] font-semibold text-[#3C4043]">
              Topics included
            </div>
            <p className="text-[13px] leading-[1.55] text-[#5F6368]">
              {category.topics.join(' · ')}
            </p>
          </div>
        </div>

        {/* Footer Row: Real Article Count + Navigation Arrow */}
        <div className="pt-4 border-t border-[#F1F3F4] flex items-center justify-between gap-3 text-[13px]">
          <span
            className={`tabular-nums font-medium ${
              articleCount > 0 ? 'text-[#3C4043]' : 'text-[#70757A]'
            }`}
          >
            {countLabel}
          </span>
          <span className="inline-flex items-center gap-1 font-medium text-[#C81E1E] whitespace-nowrap">
            <span>Explore</span>
            <ArrowRight
              size={14}
              className="transition-transform duration-150 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </span>
        </div>
      </div>
    </Link>
  );
};

export const BlogCategorySection: React.FC<BlogCategorySectionProps> = ({ counts }) => {
  return (
    <section
      id="explore-categories"
      aria-labelledby="explore-categories-heading"
      className="py-12 sm:py-16 border-b border-[#E5E7EB] bg-white scroll-mt-20"
    >
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-10 space-y-8">
        <div className="max-w-[680px] space-y-2">
          <h2
            id="explore-categories-heading"
            className="font-display text-2xl sm:text-[1.85rem] font-semibold tracking-[-0.02em] text-[#1F2328]"
          >
            Explore categories
          </h2>
          <p className="text-[15px] leading-relaxed text-[#5F6368]">
            Browse VIZRA&apos;s knowledge library by discipline. Each category organizes guides, documentation, and technical analysis around a clear subject area.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {BLOG_CATEGORIES.map((category) => (
            <CategoryCard
              key={category.slug}
              category={category}
              articleCount={counts[category.slug] ?? 0}
            />
          ))}
        </div>
      </div>
    </section>
  );
};
