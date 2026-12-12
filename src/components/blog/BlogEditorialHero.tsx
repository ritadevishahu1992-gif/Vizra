import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Globe, Sigma } from 'lucide-react';

export interface BlogEditorialHeroProps {
  totalArticles: number;
  totalLanguages: number;
}

export const BlogEditorialHero: React.FC<BlogEditorialHeroProps> = ({
  totalArticles,
  totalLanguages,
}) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  return (
    <section
      aria-labelledby="vizra-blog-hero-heading"
      className="pt-20 sm:pt-24 lg:pt-28 pb-8 sm:pb-10 lg:pb-12 px-4 sm:px-6 lg:px-10 max-w-[1240px] mx-auto"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 sm:gap-8 lg:gap-10 xl:gap-12 items-center">
        {/* Editorial Introduction */}
        <div className="lg:col-span-7 space-y-4 sm:space-y-5 min-w-0">
          <div className="space-y-2.5">
            <p className="font-mono text-[10px] sm:text-[11px] font-medium uppercase tracking-[0.14em] text-[#C81E1E] dark:text-[#F25447] leading-relaxed">
              VIZRA Global Editorial · {totalLanguages} Languages · AI Foundations, ML &amp; Generative AI
            </p>
            <h1
              id="vizra-blog-hero-heading"
              className="font-display text-[1.95rem] leading-[1.08] sm:text-[2.75rem] lg:text-[3.35rem] font-semibold tracking-[-0.03em] text-neutral-950 dark:text-[#F5F5F5] [text-wrap:balance]"
            >
              Technical Monographs on Modern{' '}
              <span className="text-[#C81E1E] dark:text-[#EB3B2D]">
                Artificial Intelligence
              </span>
            </h1>
          </div>

          <p className="text-[15px] sm:text-base lg:text-[17px] leading-[1.65] text-neutral-700 dark:text-neutral-300 max-w-[62ch]">
            Independently audited, source-verified essays examining how modern AI works—from symbolic logic, neural networks, and training pipelines to transformers, foundation models, LLMs, diffusion models, multimodal systems, RAG, fine-tuning, and AI reliability.
          </p>

          {/* Publication Statistics Strip (Dynamic & Unboxed) */}
          <div
            aria-label="Publication statistics"
            className="pt-1 flex flex-wrap items-center gap-y-2 gap-x-3 sm:gap-x-4 text-xs sm:text-[13px] font-medium text-neutral-700 dark:text-neutral-300 tabular-nums"
          >
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <BookOpen
                size={14}
                className="text-neutral-500 dark:text-neutral-400 shrink-0"
                aria-hidden="true"
              />
              <span>{totalArticles} Published Monographs</span>
            </span>
            <span
              className="text-neutral-300 dark:text-white/20 select-none"
              aria-hidden="true"
            >
              |
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <Globe
                size={14}
                className="text-neutral-500 dark:text-neutral-400 shrink-0"
                aria-hidden="true"
              />
              <span>{totalLanguages} World Languages</span>
            </span>
            <span
              className="text-neutral-300 dark:text-white/20 select-none"
              aria-hidden="true"
            >
              |
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <Sigma
                size={14}
                className="text-neutral-500 dark:text-neutral-400 shrink-0"
                aria-hidden="true"
              />
              <span>KaTeX Mathematics</span>
            </span>
          </div>

          {/* Editorial Governance Links */}
          <div className="pt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono text-neutral-600 dark:text-neutral-400">
            <Link
              to="/editorial-policy"
              className="text-[#C81E1E] dark:text-[#F25447] hover:underline underline-offset-4 transition-colors"
            >
              Editorial Policy
            </Link>
            <span aria-hidden="true" className="text-neutral-400 dark:text-neutral-600">
              ·
            </span>
            <Link
              to="/authors"
              className="text-neutral-700 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white underline-offset-4 hover:underline transition-colors"
            >
              Editors &amp; Reviewers
            </Link>
          </div>
        </div>

        {/* Scientific AI Research Visual */}
        <div className="lg:col-span-5 min-w-0">
          <figure className="relative rounded-2xl overflow-hidden border border-neutral-200 dark:border-white/[0.1] bg-[#080808] aspect-[16/9] max-h-[240px] sm:max-h-[300px] lg:max-h-none w-full">
            {!heroImgFailed ? (
              <img
                src="/images/blog/vizra-blog-neural-hero.jpg"
                alt="Scientific wireframe visualization of a neural network and artificial intelligence brain architecture illuminated in white and crimson over a deep black studio surface with flanking neural graph schematics"
                width={1280}
                height={720}
                loading="eager"
                fetchPriority="high"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover object-center select-none"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#080808]">
                <svg
                  viewBox="0 0 240 120"
                  className="w-40 h-20 text-white/80 mb-3"
                  fill="none"
                  aria-hidden="true"
                >
                  <circle cx="48" cy="36" r="4" fill="#F5F5F5" />
                  <circle cx="48" cy="84" r="4" fill="#F5F5F5" />
                  <circle cx="120" cy="24" r="4" fill="#F5F5F5" />
                  <circle cx="120" cy="60" r="5" fill="#EB3B2D" />
                  <circle cx="120" cy="96" r="4" fill="#F5F5F5" />
                  <circle cx="192" cy="42" r="4" fill="#EB3B2D" />
                  <circle cx="192" cy="78" r="4" fill="#EB3B2D" />
                  <path
                    d="M52 36L116 24M52 36L115 60M52 84L115 60M52 84L116 96M124 24L188 42M125 60L188 42M125 60L188 78M124 96L188 78"
                    stroke="currentColor"
                    strokeOpacity="0.35"
                    strokeWidth="1.2"
                  />
                </svg>
                <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-neutral-400">
                  VIZRA AI Research Monographs
                </span>
              </div>
            )}
            <figcaption className="sr-only">
              VIZRA Editorial Research: Neural network topology and technical monograph visualization.
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
};
