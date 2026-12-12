import React, { useEffect, useRef, lazy, Suspense } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Navbar } from './Navbar';
import { Footer } from './Footer';
import type { RouteSeoPayload } from '../seo/routeMetadata';

const LiquidGlassNavbar = lazy(() =>
  import('./ui/LiquidGlassNavbar').then((m) => ({ default: m.LiquidGlassNavbar }))
);

export interface PageLayoutProps {
  title: string;
  description: string;
  canonicalPath?: string | null;
  noindex?: boolean;
  seoPayloadOverride?: RouteSeoPayload | null;
  children: React.ReactNode;
  className?: string;
  hideBottomNav?: boolean;
  showBottomNav?: boolean;
}

const APP_WORKSPACE_ROUTES = ['/history', '/settings', '/workspace'];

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

export const PageLayout: React.FC<PageLayoutProps> = ({
  title,
  description,
  canonicalPath,
  noindex,
  seoPayloadOverride,
  children,
  className = '',
  hideBottomNav = false,
  showBottomNav,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const isInitialMountRef = useRef(true);

  const isAppWorkspaceRoute = APP_WORKSPACE_ROUTES.some(
    (route) => location.pathname === route || location.pathname.startsWith(`${route}/`)
  );
  const shouldRenderBottomNav = !hideBottomNav && (showBottomNav ?? isAppWorkspaceRoute);

  // Sync route-level SEO metadata, canonical URL, hreflang, html lang/dir, robots directives, JSON-LD, and scroll position
  useEffect(() => {
    const isInitial = isInitialMountRef.current;
    isInitialMountRef.current = false;

    let cancelled = false;
    const shouldSkipInitialMetadataChunk =
      isInitial && !seoPayloadOverride && canonicalMatchesInitialPath(location.pathname);

    if (!shouldSkipInitialMetadataChunk) {
      void import('../seo/routeMetadata').then(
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

    const params = new URLSearchParams(location.search);
    const targetSection = params.get('section') || params.get('tab');
    if (targetSection) {
      const targetEl = document.getElementById(targetSection);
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
  }, [title, description, canonicalPath, noindex, seoPayloadOverride, location.pathname, location.search]);

  return (
    <div
      className={`min-h-screen bg-neutral-50 dark:bg-[#090909] text-neutral-900 dark:text-white font-inter selection:bg-[#eb3b2d] selection:text-white relative overflow-x-clip flex flex-col justify-between ${className}`}
    >
      <Navbar onLaunchOmnia={() => navigate('/ai')} />
      <main
        className={`flex-1 relative z-0 ${shouldRenderBottomNav ? 'pb-20' : ''}`}
        style={{ paddingBottom: shouldRenderBottomNav ? undefined : 'var(--vizra-cookie-bar-offset, 0px)' }}
      >
        {children}
      </main>
      <Footer />
      {shouldRenderBottomNav && (
        <Suspense fallback={null}>
          <LiquidGlassNavbar />
        </Suspense>
      )}
    </div>
  );
};
