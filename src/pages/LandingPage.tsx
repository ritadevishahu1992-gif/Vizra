import React, { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpRight, ArrowRight } from 'lucide-react';
import { PageLayout } from '../components/PageLayout';
import { HeroSection } from '../components/HeroSection';
import { OmniaPlanModeAnnouncement } from '../components/OmniaPlanModeAnnouncement';
import { useOnboarding } from '../context/OnboardingContext';
import {
  hasCompletedFirstTask,
  markFirstTaskStarted,
  trackConversionEvent,
  trackFirstVisitActivation,
} from '../services/conversionTracking';

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const { openOnboarding } = useOnboarding();

  // Privacy-safe first-visit activation & first-session abandonment measurement (consent-gated)
  useEffect(() => {
    const isFirstVisit = trackFirstVisitActivation('/');
    if (!isFirstVisit) return;

    const handlePageHide = () => {
      if (!hasCompletedFirstTask()) {
        trackConversionEvent('first_session_exit', {
          page: '/',
          isFirstVisit: true,
        });
      }
    };

    window.addEventListener('pagehide', handlePageHide);
    return () => window.removeEventListener('pagehide', handlePageHide);
  }, []);

  const handleGetStarted = (location = 'landing_hero_cta') => {
    trackConversionEvent('signup_cta_click', {
      source: '/',
      location,
      target: '/ai',
    });
    markFirstTaskStarted(location);
    navigate('/ai');
  };

  return (
    <PageLayout
      title="VIZRA — All-in-One AI Workspace powered by Omnia"
      description="Everything you need to work with AI. All in one workspace. Explore AI, get answers, research ideas and create with Omnia inside VIZRA."
      canonicalPath="/"
    >
      {/* Hero Section */}
      <HeroSection
        onExplore={() => openOnboarding('hero_kicker')}
        onLaunchOmnia={() => handleGetStarted('hero_get_started')}
        onHowItWorks={() => navigate('/features')}
        onOpenBeginnerGuide={() => openOnboarding('hero_guide_link')}
      />

      {/* Final Conversion CTA */}
      <section className="cv-auto py-10 md:py-12 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-t border-neutral-200 dark:border-white/[0.06]">
        <div className="rounded-3xl bg-white dark:bg-[#111115] border border-neutral-200 dark:border-white/[0.08] p-7 sm:p-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 shadow-sm dark:shadow-none">
          <div className="max-w-2xl space-y-2.5">
            <div className="flex items-center gap-3 flex-wrap text-xs">
              <span className="typo-eyebrow">Ready When You Are</span>
            </div>

            <h2 className="typo-section-title text-neutral-950 dark:text-white text-balance">
              Everything you need to work with AI, ready in one place.
            </h2>

            <p className="typo-body text-neutral-600 dark:text-neutral-300">
              Start free in the Omnia workspace—no credit card or technical setup required—or explore our engineering monographs and documentation.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleGetStarted('landing_bottom_cta')}
              className="px-7 py-3.5 rounded-xl bg-[#DC2626] text-white font-display font-semibold text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Get Started Free</span>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
            <Link
              to="/pricing"
              className="px-6 py-3.5 rounded-xl bg-neutral-100 dark:bg-white/[0.05] border border-neutral-300 dark:border-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] text-neutral-950 dark:text-white font-display font-medium text-sm inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <span>View Pricing</span>
              <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* Omnia 1.0 Plan Mode Feature Announcement (immediately before Footer) */}
      <OmniaPlanModeAnnouncement />
    </PageLayout>
  );
};
