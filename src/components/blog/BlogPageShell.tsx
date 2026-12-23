import React, { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowUpRight, Sliders } from 'lucide-react';
import { BlogNavbar } from './BlogNavbar';
import { VizraLogo } from '../VizraLogo';
import { openCookiePreferencesModal } from '../ui/CookieConsent';
import { useOnboarding } from '../../context/OnboardingContext';
import type { RouteSeoPayload } from '../../seo/routeMetadata';
import { LEGAL_IDENTITY } from '../../config/legalIdentity';

export interface BlogPageShellProps {
  title: string;
  description: string;
  canonicalPath?: string | null;
  noindex?: boolean;
  seoPayloadOverride?: RouteSeoPayload | null;
  onFocusSearch?: () => void;
  children: React.ReactNode;
}

interface FooterLinkItem {
  label: string;
  to?: string;
  onClick?: () => void;
}

const BLOG_FOOTER_COLUMNS: { title: string; links: FooterLinkItem[] }[] = [
  {
    title: 'Editorial',
    links: [
      { label: 'VIZRA Blog', to: '/blog' },
      { label: 'AI Foundations', to: '/blog/category/ai-foundations' },
      { label: 'Machine Learning & Systems', to: '/blog/category/machine-learning-and-systems' },
      { label: 'Generative AI & LLMs', to: '/blog/category/generative-ai-and-llms' },
      { label: 'Technology & Cybersecurity', to: '/blog/category/technology-and-cybersecurity' },
    ],
  },
  {
    title: 'Platform',
    links: [
      { label: 'Home', to: '/' },
      { label: 'Omnia AI Workspace', to: '/ai' },
      { label: 'Features Overview', to: '/features' },
      { label: 'Creative Studio', to: '/studio' },
      { label: 'Free Prompt Optimizer', to: '/free-ai-prompt-optimizer' },
      { label: 'Pricing & Plans', to: '/pricing' },
    ],
  },
  {
    title: 'Documentation & Trust',
    links: [
      { label: 'Documentation', to: '/docs' },
      { label: 'Public Knowledge Base', to: '/knowledge' },
      { label: 'Editorial Policy', to: '/editorial-policy' },
      { label: 'Authors & Editors', to: '/authors' },
      { label: 'About VIZRA', to: '/about' },
      { label: 'Contact', to: '/contact' },
    ],
  },
  {
    title: 'Legal & Privacy',
    links: [
      { label: 'Privacy Policy', to: '/privacy-policy' },
      { label: 'Terms & Conditions', to: '/terms-and-conditions' },
      { label: 'Cookie Policy', to: '/cookie-policy' },
      { label: 'Advertising Disclosure', to: '/advertising-disclosure' },
      { label: 'AI Disclaimer', to: '/ai-disclaimer' },
      { label: 'Acceptable Use Policy', to: '/acceptable-use-policy' },
      {
        label: 'Cookie Settings',
        onClick: () => openCookiePreferencesModal('Footer Settings'),
      },
    ],
  },
];

function canonicalMatchesInitialPath(pathname: string): boolean {
  if (typeof document === 'undefined') return false;
  const canonicalEl = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!canonicalEl?.href) return false;
  try {
    const canonicalPath = new URL(canonicalEl.href).pathname.replace(/\/+$/, '') || '/';
    const currentPath = pathname.replace(/\/+$/, '') || '/';
    return canonicalPath === currentPath;
  } catch {
    return false;
  }
}

export const BlogPageShell: React.FC<BlogPageShellProps> = ({
  title,
  description,
  canonicalPath,
  noindex,
  seoPayloadOverride,
  onFocusSearch,
  children,
}) => {
  const location = useLocation();
  const { openOnboarding } = useOnboarding();
  const isInitialMountRef = useRef(true);
  const legalEntityDisplay = LEGAL_IDENTITY.operatorDisplayName;

  useEffect(() => {
    const isInitial = isInitialMountRef.current;
    isInitialMountRef.current = false;

    let cancelled = false;
    const shouldSkipInitialMetadataChunk =
      isInitial && !seoPayloadOverride && canonicalMatchesInitialPath(location.pathname);

    if (!shouldSkipInitialMetadataChunk) {
      void import('../../seo/routeMetadata').then(
        ({ resolveRouteSeoPayload, applySeoToDocument }) => {
          if (cancelled) return;
          const seoPayload =
            seoPayloadOverride ||
            resolveRouteSeoPayload(location.pathname, {
              title,
              description,
              canonicalPath,
              noindex,
            });
          applySeoToDocument(seoPayload);
        }
      );
    }

    if (location.hash) {
      const targetId = location.hash.slice(1);
      const targetEl = document.getElementById(targetId);
      if (targetEl) {
        const timer = window.setTimeout(() => {
          targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 80);
        return () => {
          cancelled = true;
          window.clearTimeout(timer);
        };
      }
    }

    if (!isInitial) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    }

    return () => {
      cancelled = true;
    };
  }, [
    title,
    description,
    canonicalPath,
    noindex,
    seoPayloadOverride,
    location.pathname,
    location.hash,
  ]);

  return (
    <div className="min-h-screen bg-white dark:bg-[#090909] text-[#202124] dark:text-neutral-100 font-inter selection:bg-[#C81E1E] selection:text-white flex flex-col justify-between overflow-x-clip">
      <BlogNavbar onFocusSearch={onFocusSearch} />

      <main
        className="flex-1 relative z-0 bg-white dark:bg-[#090909]"
        style={{ paddingBottom: 'var(--vizra-cookie-bar-offset, 0px)' }}
      >
        {children}
      </main>

      <footer className="w-full border-t border-[#E5E7EB] dark:border-white/[0.08] bg-[#F8F9FA] dark:bg-[#0D0D10] text-[#5F6368] dark:text-neutral-400 pt-14 pb-10 px-4 sm:px-6 lg:px-10">
        <div className="max-w-[1240px] mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pb-12 border-b border-[#E5E7EB] dark:border-white/[0.08]">
            <div className="lg:col-span-4 space-y-3.5">
              <Link
                to="/"
                className="inline-flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E] rounded-sm"
              >
                <VizraLogo size={22} />
                <span className="font-display text-[17px] font-semibold tracking-tight text-[#18181B] dark:text-white">
                  Vizra
                </span>
              </Link>
              <p className="text-[13.5px] leading-relaxed text-[#5F6368] dark:text-neutral-400 max-w-sm">
                Independent technical documentation, AI research guides, and practical engineering resources from VIZRA.
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-[13px]">
                <Link
                  to="/ai"
                  className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1 font-medium text-[#1F2328] dark:text-neutral-200 hover:text-[#C81E1E] dark:hover:text-[#FF6B5E] transition-colors"
                >
                  <span>Open Omnia Workspace</span>
                  <ArrowUpRight size={13} aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={() => openOnboarding('blog_footer')}
                  className="min-h-[44px] sm:min-h-[36px] inline-flex items-center text-[#C81E1E] dark:text-[#FF6B5E] hover:underline underline-offset-4 font-medium cursor-pointer"
                >
                  60-second walkthrough
                </button>
              </div>
            </div>

            <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-8">
              {BLOG_FOOTER_COLUMNS.map((col) => (
                <div key={col.title} className="space-y-2">
                  <h2 className="text-[12.5px] font-semibold text-[#1F2328] dark:text-neutral-100 pb-1">
                    {col.title}
                  </h2>
                  <ul className="space-y-0.5">
                    {col.links.map((item) => (
                      <li key={item.label}>
                        {item.onClick ? (
                          <button
                            type="button"
                            onClick={item.onClick}
                            className="min-h-[44px] sm:min-h-[36px] py-1.5 inline-flex items-center text-[13px] text-[#5F6368] dark:text-neutral-400 hover:text-[#1F2328] dark:hover:text-white transition-colors text-left cursor-pointer"
                          >
                            {item.label}
                          </button>
                        ) : (
                          <Link
                            to={item.to || '/'}
                            className="min-h-[44px] sm:min-h-[36px] py-1.5 inline-flex items-center text-[13px] text-[#5F6368] dark:text-neutral-400 hover:text-[#1F2328] dark:hover:text-white transition-colors"
                          >
                            {item.label}
                          </Link>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-[12.5px] text-[#5F6368] dark:text-neutral-400">
            <p>
              &copy; {new Date().getFullYear()} {legalEntityDisplay}. All rights reserved.
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <a
                href="/sitemap.xml"
                className="min-h-[44px] sm:min-h-[36px] inline-flex items-center hover:text-[#1F2328] dark:hover:text-white transition-colors"
              >
                Sitemap
              </a>
              <Link
                to="/editorial-policy"
                className="min-h-[44px] sm:min-h-[36px] inline-flex items-center hover:text-[#1F2328] dark:hover:text-white transition-colors"
              >
                Editorial Policy
              </Link>
              <button
                type="button"
                onClick={() => openCookiePreferencesModal('Footer Settings')}
                className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1.5 text-[#3C4043] dark:text-neutral-300 hover:text-[#C81E1E] dark:hover:text-[#FF6B5E] transition-colors cursor-pointer"
              >
                <Sliders size={12} aria-hidden="true" />
                <span>Cookie Settings</span>
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
