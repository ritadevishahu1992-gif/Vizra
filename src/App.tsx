import React, { useState, useEffect, Suspense, lazy, useRef } from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
} from 'react-router-dom';
const LazyAnalytics = lazy(() =>
  import('@vercel/analytics/react').then((m) => ({ default: m.Analytics }))
);
const Analytics: React.FC = () => (
  <Suspense fallback={null}>
    <LazyAnalytics />
  </Suspense>
);
const SpeedInsights = () => null;
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { SystemStatusProvider } from './context/SystemStatusContext';
import {
  CommandPaletteProvider,
  useCommandPalette,
} from './context/CommandPaletteContext';
import { StudioPresenceProvider } from './context/StudioPresenceContext';
import { OnboardingProvider, useOnboarding } from './context/OnboardingContext';
import { ToastProvider } from './components/ui/Toast';
import {
  CookieConsent,
  CookiePreferences,
  getSavedCookieConsent,
} from './components/ui/CookieConsent';
import { syncAdvertisingAndConsentRuntime } from './utils/adConsentController';
import { AppErrorBoundary } from './components/ui/AppErrorBoundary';
import { createPreloadableRoute } from './routes/preloadInitialRoute';

const LandingPage = createPreloadableRoute('landing');

const GlobalCommandPalette = lazy(() =>
  import('./components/ui/GlobalCommandPalette').then((m) => ({
    default: m.GlobalCommandPalette,
  }))
);
const StudioPresenceOverlay = lazy(() =>
  import('./components/studio/StudioPresenceOverlay').then((m) => ({
    default: m.StudioPresenceOverlay,
  }))
);
const LoginModal = lazy(() =>
  import('./components/auth/LoginModal').then((m) => ({
    default: m.LoginModal,
  }))
);
const BeginnerOnboardingModal = lazy(() =>
  import('./components/onboarding/BeginnerOnboardingModal').then((m) => ({
    default: m.BeginnerOnboardingModal,
  }))
);

// Route-level code splitting for heavy application, studio, marketing, and diagnostic views
const AIPage = lazy(() =>
  import('./pages/AIPage').then((m) => ({ default: m.AIPage }))
);
const FeaturesPage = createPreloadableRoute('features');
const ToolsPage = createPreloadableRoute('tools');
const StudioPage = createPreloadableRoute('studio');
const RoadmapPage = createPreloadableRoute('roadmap');
const PricingPage = createPreloadableRoute('pricing');
const AboutPage = createPreloadableRoute('about');
const ContactPage = createPreloadableRoute('contact');
const LegalPage = createPreloadableRoute('legal');
const NotFoundPage = lazy(() =>
  import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage }))
);

// Route-level code splitting for heavy secondary and diagnostic views
const ExplorePage = createPreloadableRoute('explore');
const DocsPage = createPreloadableRoute('docs');
const BlogPage = createPreloadableRoute('blog');
const HistoryPage = lazy(() =>
  import('./pages/HistoryPage').then((m) => ({ default: m.HistoryPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const SeoDiagnosticPage = lazy(() =>
  import('./pages/SeoDiagnosticPage').then((m) => ({
    default: m.SeoDiagnosticPage,
  }))
);
const WorkspaceDashboardPage = lazy(() =>
  import('./pages/WorkspaceDashboardPage').then((m) => ({
    default: m.WorkspaceDashboardPage,
  }))
);
const SeoLandingPage = createPreloadableRoute('seoLanding');
const ComparisonPage = createPreloadableRoute('comparison');
const PromptOptimizerPage = createPreloadableRoute('promptOptimizer');
const ParentalConsentPage = lazy(() =>
  import('./pages/ParentalConsentPage').then((m) => ({
    default: m.ParentalConsentPage,
  }))
);
const AuthActionPage = lazy(() =>
  import('./pages/AuthActionPage').then((m) => ({
    default: m.AuthActionPage,
  }))
);
const EditorialPolicyPage = createPreloadableRoute('editorialPolicy');
const AuthorsPage = createPreloadableRoute('authors');
const BlogTranslationsAdminPage = lazy(() =>
  import('./pages/BlogTranslationsAdminPage').then((m) => ({
    default: m.BlogTranslationsAdminPage,
  }))
);
const KnowledgeAdminPage = lazy(() =>
  import('./pages/KnowledgeAdminPage').then((m) => ({
    default: m.KnowledgeAdminPage,
  }))
);
const AdminControlCenterPage = lazy(() =>
  import('./pages/AdminControlCenterPage').then((m) => ({
    default: m.AdminControlCenterPage,
  }))
);
const ComparePage = createPreloadableRoute('compare');
const AchievementsPage = createPreloadableRoute('achievements');
const KnowledgePage = createPreloadableRoute('knowledge');
const CollaborationsPage = createPreloadableRoute('collaborations');

function doesPrerenderedCanonicalMatch(pathname: string): boolean {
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

const RouteMetadataSync: React.FC = () => {
  const location = useLocation();
  const isFirstMountRef = useRef(true);

  useEffect(() => {
    const isInitial = isFirstMountRef.current;
    isFirstMountRef.current = false;
    // Prerendered HTML already ships exact <head> SEO tags for the initial route;
    // avoid pulling the 163 KB routeMetadata bundle during initial LCP paint.
    if (isInitial && doesPrerenderedCanonicalMatch(location.pathname)) {
      return;
    }
    let cancelled = false;
    void import('./seo/routeMetadata').then(
      ({ resolveRouteSeoPayload, applySeoToDocument }) => {
        if (!cancelled) {
          applySeoToDocument(resolveRouteSeoPayload(location.pathname));
        }
      }
    );
    return () => {
      cancelled = true;
    };
  }, [location.pathname]);

  useEffect(() => {
    const handlePopState = () => {
      void import('./seo/routeMetadata').then(
        ({ resolveRouteSeoPayload, applySeoToDocument }) => {
          applySeoToDocument(resolveRouteSeoPayload(window.location.pathname));
        }
      );
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  return null;
};

const DeferredOverlays: React.FC = () => {
  const { isOpen } = useCommandPalette();
  const { isLoginModalOpen } = useAuth();
  const { isOpen: isOnboardingOpen } = useOnboarding();
  const location = useLocation();
  const isStudioRoute = /^\/(ai|studio|workspace)(\/|$)/.test(location.pathname);

  return (
    <Suspense fallback={null}>
      {isStudioRoute && <StudioPresenceOverlay />}
      {isOpen && <GlobalCommandPalette />}
      {isLoginModalOpen && <LoginModal />}
      {isOnboardingOpen && <BeginnerOnboardingModal />}
    </Suspense>
  );
};

const AdvertisingConsentBridge: React.FC<{
  cookieConsent: CookiePreferences | null;
}> = ({ cookieConsent }) => {
  const location = useLocation();
  const { user } = useAuth();
  const [isMinorOrYouth, setIsMinorOrYouth] = useState(false);

  useEffect(() => {
    let active = true;
    if (!user) {
      setIsMinorOrYouth(false);
      return () => {
        active = false;
      };
    }

    (async () => {
      try {
        const { getActiveSupabaseAccessToken } = await import('./lib/supabase');
        const idToken =
          (await getActiveSupabaseAccessToken()) ||
          (typeof user.getIdToken === 'function' ? await user.getIdToken() : null);
        if (!idToken || !active) return;
        const res = await fetch('/api/compliance/age-assurance/status', {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (!res.ok || !active) return;
        const data = await res.json();
        const tier = String(data?.record?.tier || data?.tier || '').toUpperCase();
        const minorFlag =
          Boolean(data?.record?.isMinor) ||
          tier === 'OMNIA_YOUTH' ||
          tier === 'UNDER_13_BLOCKED' ||
          tier === 'MINOR';
        if (active) {
          setIsMinorOrYouth(minorFlag);
        }
      } catch {
        // Keep conservative state on network error
      }
    })();

    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    syncAdvertisingAndConsentRuntime({
      pathname: location.pathname,
      consent: cookieConsent,
      isMinorOrYouth,
      isAuthenticated: Boolean(user),
    });
  }, [location.pathname, cookieConsent, isMinorOrYouth, user]);

  return null;
};

const RedirectAlias: React.FC<{ to: string }> = ({ to }) => {
  const location = useLocation();
  return <Navigate to={{ pathname: to, search: location.search }} replace />;
};

const RouteLoadingFallback: React.FC = () => (
  <div
    className="min-h-screen bg-[#080808] text-neutral-300 flex items-center justify-center"
    role="status"
    aria-live="polite"
    aria-label="Opening page"
  >
    <div className="flex items-center gap-3 text-xs font-mono text-neutral-400">
      <span className="w-2 h-2 rounded-full bg-[#EB3B2D] animate-pulse" />
      <span>Opening VIZRA…</span>
    </div>
  </div>
);

export default function App() {
  const [cookieConsent, setCookieConsent] = useState<CookiePreferences | null>(
    () => getSavedCookieConsent()
  );

  // Optional performance telemetry (SpeedInsights) is strictly gated behind explicit Analytics consent
  const allowOptionalAnalytics = Boolean(cookieConsent?.analytics);

  return (
    <ThemeProvider>
      <SystemStatusProvider>
        <AuthProvider>
          <ToastProvider>
            <BrowserRouter>
              <OnboardingProvider>
              <StudioPresenceProvider>
              <CommandPaletteProvider>
                <RouteMetadataSync />
                <AdvertisingConsentBridge cookieConsent={cookieConsent} />
            <AppErrorBoundary>
              <Suspense fallback={<RouteLoadingFallback />}>
                <Routes>
                {/* Public Multi-Page Website Routes */}
                <Route path="/" element={<LandingPage />} />
                <Route path="/features" element={<FeaturesPage />} />
                <Route path="/tools" element={<ToolsPage />} />
                <Route path="/studio" element={<StudioPage />} />
                <Route path="/roadmap" element={<RoadmapPage />} />
                <Route path="/explore" element={<ExplorePage />} />
                <Route path="/pricing" element={<PricingPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/collaborations" element={<CollaborationsPage />} />
                <Route
                  path="/collabs"
                  element={<RedirectAlias to="/collaborations" />}
                />
                <Route path="/editorial-policy" element={<EditorialPolicyPage />} />
                <Route path="/authors" element={<AuthorsPage />} />
                <Route path="/authors/:authorId" element={<AuthorsPage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/docs" element={<DocsPage />} />
                <Route path="/blog" element={<BlogPage />} />
                <Route
                  path="/blog/category/artificial-intelligence"
                  element={<RedirectAlias to="/blog/category/ai-foundations" />}
                />
                <Route
                  path="/blog/category/technology-and-innovation"
                  element={<RedirectAlias to="/blog/category/technology-and-cybersecurity" />}
                />
                <Route
                  path="/blog/category/tutorials-and-guides"
                  element={<RedirectAlias to="/blog/category/generative-ai-and-llms" />}
                />
                <Route
                  path="/blog/category/technical-troubleshooting"
                  element={<RedirectAlias to="/blog/category/technology-and-cybersecurity" />}
                />
                <Route
                  path="/blog/category/development-and-no-code"
                  element={<RedirectAlias to="/blog" />}
                />
                <Route
                  path="/blog/category/search-and-digital-visibility"
                  element={<RedirectAlias to="/blog" />}
                />
                <Route path="/blog/category/:categorySlug" element={<BlogPage />} />
                <Route
                  path="/blog/why-consumer-vpn-doesnt-make-you-anonymous-fingerprinting-dns-leaks"
                  element={<RedirectAlias to="/blog/why-vpn-doesnt-make-you-anonymous" />}
                />
                <Route
                  path="/blog/why-identical-usb-c-cables-differ-160x-speed-emarker-usb4-tunneling"
                  element={<RedirectAlias to="/blog/why-usb-c-cables-differ-in-speed" />}
                />
                <Route
                  path="/blog/how-large-language-models-work"
                  element={<RedirectAlias to="/blog/large-language-models-technology-behind-ai-chatbots" />}
                />
                <Route
                  path="/blog/categories"
                  element={<RedirectAlias to="/blog" />}
                />
                <Route path="/blog/:slug" element={<BlogPage />} />
                <Route path="/blog/:lang/:slug" element={<BlogPage />} />

                {/* High-Intent Commercial Landing Pages, Comparisons & Free Utility */}
                <Route path="/ai-creative-studio" element={<SeoLandingPage />} />
                <Route path="/ai-workspace-for-creators" element={<SeoLandingPage />} />
                <Route path="/ai-tools-for-motion-designers" element={<SeoLandingPage />} />
                <Route path="/ai-assistant-for-creative-work" element={<SeoLandingPage />} />
                <Route path="/alternatives" element={<ComparisonPage />} />
                <Route path="/compare" element={<ComparePage />} />
                <Route path="/achievements" element={<AchievementsPage />} />
                <Route path="/knowledge" element={<KnowledgePage />} />
                <Route path="/knowledge/features" element={<RedirectAlias to="/features" />} />
                <Route path="/knowledge/about-vizra" element={<RedirectAlias to="/about" />} />
                <Route path="/knowledge/achievements" element={<RedirectAlias to="/achievements" />} />
                <Route path="/knowledge/pricing" element={<RedirectAlias to="/pricing" />} />
                <Route path="/knowledge/governance" element={<RedirectAlias to="/editorial-policy" />} />
                <Route path="/knowledge/groq-models" element={<RedirectAlias to="/knowledge/ai-models" />} />
                <Route path="/knowledge/openrouter-models" element={<RedirectAlias to="/knowledge/ai-models" />} />
                <Route path="/knowledge/technical-specifications" element={<RedirectAlias to="/docs" />} />
                <Route path="/knowledge/:topic" element={<KnowledgePage />} />
                <Route path="/vizra-vs-canva" element={<ComparisonPage />} />
                <Route path="/vizra-vs-runway" element={<ComparisonPage />} />
                <Route path="/vizra-vs-krea-ai" element={<ComparisonPage />} />
                <Route
                  path="/canva-alternative"
                  element={<RedirectAlias to="/vizra-vs-canva" />}
                />
                <Route
                  path="/runway-alternative"
                  element={<RedirectAlias to="/vizra-vs-runway" />}
                />
                <Route
                  path="/free-ai-prompt-optimizer"
                  element={<PromptOptimizerPage />}
                />

                {/* Legal, Privacy, Advertising & Compliance Routes (including legacy aliases) */}
                <Route path="/terms-and-conditions" element={<LegalPage />} />
                <Route
                  path="/terms"
                  element={<RedirectAlias to="/terms-and-conditions" />}
                />
                <Route path="/privacy-policy" element={<LegalPage />} />
                <Route
                  path="/privacy"
                  element={<RedirectAlias to="/privacy-policy" />}
                />
                <Route path="/cookie-policy" element={<LegalPage />} />
                <Route
                  path="/cookies"
                  element={<RedirectAlias to="/cookie-policy" />}
                />
                <Route path="/advertising-disclosure" element={<LegalPage />} />
                <Route path="/ai-disclaimer" element={<LegalPage />} />
                <Route
                  path="/disclaimer"
                  element={<RedirectAlias to="/ai-disclaimer" />}
                />
                <Route path="/acceptable-use-policy" element={<LegalPage />} />
                <Route path="/childrens-privacy" element={<LegalPage />} />
                <Route path="/data-deletion" element={<LegalPage />} />

                {/* Core Studio Application & Diagnostic Consoles */}
                <Route path="/ai" element={<AIPage />} />
                <Route path="/history" element={<HistoryPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/parental-consent" element={<ParentalConsentPage />} />
                <Route path="/auth/action" element={<AuthActionPage />} />
                <Route path="/workspace" element={<WorkspaceDashboardPage />} />
                <Route
                  path="/dashboard"
                  element={<RedirectAlias to="/workspace" />}
                />
                <Route path="/seo-diagnostics" element={<SeoDiagnosticPage />} />
                <Route path="/admin" element={<AdminControlCenterPage />} />
                <Route path="/admin/translations" element={<BlogTranslationsAdminPage />} />
                <Route path="/admin/knowledge" element={<KnowledgeAdminPage />} />
                <Route
                  path="/crawler-audit"
                  element={<RedirectAlias to="/seo-diagnostics" />}
                />

                {/* Dedicated 404 Handler for Invalid Routes */}
                <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </Suspense>
            </AppErrorBoundary>
            <DeferredOverlays />
            <CookieConsent onConsentChange={setCookieConsent} />

            {/* Optional web analytics & telemetry strictly gated behind explicit Analytics consent */}
            {allowOptionalAnalytics && <Analytics />}
            {allowOptionalAnalytics && <SpeedInsights />}
              </CommandPaletteProvider>
              </StudioPresenceProvider>
              </OnboardingProvider>
            </BrowserRouter>
          </ToastProvider>
      </AuthProvider>
      </SystemStatusProvider>
    </ThemeProvider>
  );
}
