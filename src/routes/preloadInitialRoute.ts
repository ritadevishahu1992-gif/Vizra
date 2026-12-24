import React, { lazy } from 'react';
import { parseBlogRoutePath } from '../data/blogLanguages';
import { loadPublishedBlogPost } from '../data/blogPostLoader';

export type RouteChunkKey =
  | 'landing'
  | 'about'
  | 'contact'
  | 'legal'
  | 'promptOptimizer'
  | 'blog'
  | 'features'
  | 'docs'
  | 'knowledge'
  | 'authors'
  | 'editorialPolicy'
  | 'tools'
  | 'studio'
  | 'pricing'
  | 'roadmap'
  | 'explore'
  | 'collaborations'
  | 'seoLanding'
  | 'comparison'
  | 'compare'
  | 'achievements';

type RouteComponent = React.ComponentType<Record<string, never>>;

const ROUTE_LOADERS: Record<RouteChunkKey, () => Promise<{ default: RouteComponent }>> = {
  landing: () => import('../pages/LandingPage').then((m) => ({ default: m.LandingPage })),
  about: () => import('../pages/AboutPage').then((m) => ({ default: m.AboutPage })),
  contact: () => import('../pages/ContactPage').then((m) => ({ default: m.ContactPage })),
  legal: () => import('../pages/LegalPage').then((m) => ({ default: m.LegalPage })),
  promptOptimizer: () =>
    import('../pages/PromptOptimizerPage').then((m) => ({ default: m.PromptOptimizerPage })),
  blog: () => import('../pages/BlogPage').then((m) => ({ default: m.BlogPage })),
  features: () => import('../pages/FeaturesPage').then((m) => ({ default: m.FeaturesPage })),
  docs: () => import('../pages/DocsPage').then((m) => ({ default: m.DocsPage })),
  knowledge: () => import('../pages/KnowledgePage').then((m) => ({ default: m.KnowledgePage })),
  authors: () => import('../pages/AuthorsPage').then((m) => ({ default: m.AuthorsPage })),
  editorialPolicy: () =>
    import('../pages/EditorialPolicyPage').then((m) => ({ default: m.EditorialPolicyPage })),
  tools: () => import('../pages/ToolsPage').then((m) => ({ default: m.ToolsPage })),
  studio: () => import('../pages/StudioPage').then((m) => ({ default: m.StudioPage })),
  pricing: () => import('../pages/PricingPage').then((m) => ({ default: m.PricingPage })),
  roadmap: () => import('../pages/RoadmapPage').then((m) => ({ default: m.RoadmapPage })),
  explore: () => import('../pages/ExplorePage').then((m) => ({ default: m.ExplorePage })),
  collaborations: () =>
    import('../pages/CollaborationsPage').then((m) => ({ default: m.CollaborationsPage })),
  seoLanding: () =>
    import('../pages/SeoLandingPage').then((m) => ({ default: m.SeoLandingPage })),
  comparison: () =>
    import('../pages/ComparisonPage').then((m) => ({ default: m.ComparisonPage })),
  compare: () => import('../pages/ComparePage').then((m) => ({ default: m.ComparePage })),
  achievements: () =>
    import('../pages/AchievementsPage').then((m) => ({ default: m.AchievementsPage })),
};

const resolvedRouteComponents = new Map<RouteChunkKey, RouteComponent>();
let resolvedBlogArticleView: React.ComponentType<any> | null = null;

export function getPreloadedBlogArticleView(): React.ComponentType<any> | null {
  return resolvedBlogArticleView;
}

export function matchInitialRouteChunkKey(rawPathname: string): RouteChunkKey | null {
  const pathname = (rawPathname || '/').replace(/\/+$/, '').toLowerCase() || '/';

  if (pathname === '/') return 'landing';
  if (pathname === '/about') return 'about';
  if (pathname === '/contact') return 'contact';
  if (
    pathname === '/privacy-policy' ||
    pathname === '/privacy' ||
    pathname === '/terms-and-conditions' ||
    pathname === '/terms' ||
    pathname === '/cookie-policy' ||
    pathname === '/cookies' ||
    pathname === '/advertising-disclosure' ||
    pathname === '/ai-disclaimer' ||
    pathname === '/acceptable-use-policy' ||
    pathname === '/childrens-privacy' ||
    pathname === '/data-deletion'
  ) {
    return 'legal';
  }
  if (pathname === '/free-ai-prompt-optimizer') return 'promptOptimizer';
  if (pathname === '/blog' || pathname.startsWith('/blog/')) return 'blog';
  if (pathname === '/features') return 'features';
  if (pathname === '/docs') return 'docs';
  if (pathname === '/knowledge' || pathname.startsWith('/knowledge/')) return 'knowledge';
  if (pathname === '/authors' || pathname.startsWith('/authors/')) return 'authors';
  if (pathname === '/editorial-policy') return 'editorialPolicy';
  if (pathname === '/tools') return 'tools';
  if (pathname === '/studio') return 'studio';
  if (pathname === '/pricing') return 'pricing';
  if (pathname === '/roadmap') return 'roadmap';
  if (pathname === '/explore') return 'explore';
  if (pathname === '/collaborations' || pathname === '/collabs') return 'collaborations';
  if (
    pathname === '/ai-creative-studio' ||
    pathname === '/ai-workspace-for-creators' ||
    pathname === '/ai-tools-for-motion-designers' ||
    pathname === '/ai-assistant-for-creative-work'
  ) {
    return 'seoLanding';
  }
  if (
    pathname === '/alternatives' ||
    pathname === '/vizra-vs-canva' ||
    pathname === '/vizra-vs-runway' ||
    pathname === '/vizra-vs-krea-ai' ||
    pathname === '/canva-alternative' ||
    pathname === '/runway-alternative'
  ) {
    return 'comparison';
  }
  if (pathname === '/compare') return 'compare';
  if (pathname === '/achievements') return 'achievements';

  return null;
}

/**
 * Preloads the matching public route chunk BEFORE React mounts into `#root`.
 * While this promise resolves, the prerendered static HTML in `#root` stays visible
 * on screen; once resolved, React mounts synchronously with zero "Loading Vizra Studio..." flash.
 */
export async function preloadInitialRoute(rawPathname: string): Promise<void> {
  const key = matchInitialRouteChunkKey(rawPathname);
  if (!key) return;
  try {
    const tasks: Promise<unknown>[] = [];
    if (!resolvedRouteComponents.has(key)) {
      tasks.push(
        ROUTE_LOADERS[key]().then((mod) => {
          if (mod?.default) {
            resolvedRouteComponents.set(key, mod.default);
          }
        })
      );
    }

    if (key === 'blog') {
      const parsedBlog = parseBlogRoutePath(rawPathname);
      if (parsedBlog.isBlogRoute && parsedBlog.slug) {
        if (!resolvedBlogArticleView) {
          tasks.push(
            import('../components/blog/BlogArticleView').then((mod) => {
              if (mod?.BlogArticleView) {
                resolvedBlogArticleView = mod.BlogArticleView;
              }
            })
          );
        }
        tasks.push(loadPublishedBlogPost(parsedBlog.slug));
      }
    }

    if (tasks.length > 0) {
      await Promise.all(tasks);
    }
  } catch {
    // Fallback to standard React.lazy loading inside AppErrorBoundary
  }
}

/**
 * Creates a route component that renders synchronously if preloaded before React boot,
 * and falls back to code-split React.lazy loading for client-side SPA navigations.
 */
export function createPreloadableRoute(key: RouteChunkKey): React.FC {
  const LazyComponent = lazy(() =>
    ROUTE_LOADERS[key]().then((mod) => {
      if (mod?.default) {
        resolvedRouteComponents.set(key, mod.default);
      }
      return mod;
    })
  );

  const PreloadableRoute: React.FC = () => {
    const Preloaded = resolvedRouteComponents.get(key);
    if (Preloaded) {
      return React.createElement(Preloaded);
    }
    return React.createElement(LazyComponent);
  };

  PreloadableRoute.displayName = `PreloadableRoute(${key})`;
  return PreloadableRoute;
}
