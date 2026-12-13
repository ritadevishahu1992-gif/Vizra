import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { VizraLogo } from './VizraLogo';
import {
  Menu,
  X,
  ChevronDown,
  Cpu,
  Compass,
  Layers,
  BookOpen,
  ArrowUpRight,
  Wrench,
  CreditCard,
  Info,
  Mail,
  Newspaper,
  Search,
  Wand2,
  Scale,
  Users,
  ShieldCheck,
  Award,
  Handshake,
} from 'lucide-react';
import { UserMenu } from './auth/UserMenu';
import { NotificationCenterTrigger } from './ui/Toast';
import { LiquidGlassToggle } from './ui/LiquidGlassToggle';
import { useCommandPalette } from '../context/CommandPaletteContext';
import { useOnboarding } from '../context/OnboardingContext';
import { openCookiePreferencesModal } from './ui/CookieConsent';

export interface NavbarProps {
  onLaunchOmnia?: () => void;
}

type OpenDropdown = 'platform' | 'company' | null;

const isMacPlatform =
  typeof window !== 'undefined' &&
  typeof navigator !== 'undefined' &&
  /Mac|iPod|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const modKey = isMacPlatform ? '⌘' : 'Ctrl';

export const Navbar: React.FC<NavbarProps> = ({ onLaunchOmnia }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { openPalette } = useCommandPalette();
  const { openOnboarding } = useOnboarding();
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<OpenDropdown>(null);
  const [pinnedDropdown, setPinnedDropdown] = useState<OpenDropdown>(null);
  const navRef = useRef<HTMLDivElement | null>(null);
  const platformTriggerRef = useRef<HTMLButtonElement | null>(null);
  const companyTriggerRef = useRef<HTMLButtonElement | null>(null);
  const hoverCloseTimerRef = useRef<number | null>(null);
  const lastHoverOpenTimeRef = useRef<number>(0);

  const clearHoverTimer = () => {
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  };

  const closeDropdownsImmediately = () => {
    clearHoverTimer();
    setOpenDropdown(null);
    setPinnedDropdown(null);
  };

  const handleDropdownHoverEnter = (menu: Exclude<OpenDropdown, null>) => {
    clearHoverTimer();
    if (openDropdown !== menu) {
      lastHoverOpenTimeRef.current = Date.now();
    }
    setOpenDropdown(menu);
  };

  const handleDropdownHoverLeave = (menu: Exclude<OpenDropdown, null>) => {
    clearHoverTimer();
    hoverCloseTimerRef.current = window.setTimeout(() => {
      setOpenDropdown((prev) => {
        if (prev !== menu) return prev;
        if (pinnedDropdown === menu) return prev;
        return null;
      });
    }, 100);
  };

  const handleDropdownClick = (menu: Exclude<OpenDropdown, null>) => {
    clearHoverTimer();
    const openedJustNowViaHover =
      openDropdown === menu &&
      pinnedDropdown !== menu &&
      Date.now() - lastHoverOpenTimeRef.current < 350;

    if (openedJustNowViaHover) {
      setPinnedDropdown(menu);
      setOpenDropdown(menu);
      return;
    }

    if (openDropdown === menu) {
      setOpenDropdown(null);
      setPinnedDropdown(null);
    } else {
      setOpenDropdown(menu);
      setPinnedDropdown(menu);
    }
  };

  const handleLaunch = () => {
    if (onLaunchOmnia) {
      onLaunchOmnia();
    } else {
      navigate('/ai');
    }
  };

  useEffect(() => {
    let rafId = 0;
    let lastScrolled = window.scrollY > 16;
    setIsScrolled(lastScrolled);

    const flushScroll = () => {
      rafId = 0;
      const next = window.scrollY > 16;
      if (next !== lastScrolled) {
        lastScrolled = next;
        setIsScrolled(next);
      }
    };

    const handleScroll = () => {
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(flushScroll);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
    setOpenDropdown(null);
    setPinnedDropdown(null);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
        setPinnedDropdown(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        clearHoverTimer();
        setOpenDropdown((prev) => {
          if (prev === 'company') {
            window.requestAnimationFrame(() => companyTriggerRef.current?.focus());
          } else if (prev === 'platform') {
            window.requestAnimationFrame(() => platformTriggerRef.current?.focus());
          }
          return null;
        });
        setPinnedDropdown(null);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      clearHoverTimer();
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, []);

  const platformDropdownItems = [
    {
      label: 'Features',
      desc: 'Core architecture, 5-step Idea-to-Finish pipeline, and persistent memory.',
      href: '/features',
      icon: Layers,
      tag: 'Architecture',
    },
    {
      label: 'AI Tools',
      desc: 'Write, Design, Image, Code, Presentation, Research, and Analyze workflows.',
      href: '/tools',
      icon: Wrench,
      tag: '8 Disciplines',
    },
    {
      label: 'Creative Studio',
      desc: '60fps kinetic motion engines, GLSL shader synthesis, and R&D roadmap.',
      href: '/studio',
      icon: Cpu,
      tag: 'Engines',
    },
    {
      label: 'Explore Showcase',
      desc: 'Interactive 3D perspective gallery with curated AI visuals and prompts.',
      href: '/explore',
      icon: Compass,
      tag: '3D Gallery',
    },
    {
      label: 'Free Prompt Optimizer',
      desc: 'Structure motion, shader, art direction, and music prompts with zero sign-up.',
      href: '/free-ai-prompt-optimizer',
      icon: Wand2,
      tag: 'Free Tool',
    },
    {
      label: 'VIZRA vs Traditional AI',
      desc: 'Factual side-by-side workspace comparison across research, writing, code & models.',
      href: '/compare',
      icon: Scale,
      tag: 'Compare',
    },
    {
      label: 'Compare Platforms',
      desc: 'Honest 2026 comparisons against Canva, Runway, Krea AI, and Adobe Express.',
      href: '/alternatives',
      icon: Scale,
      tag: 'Alternatives',
    },
  ];

  const companyDropdownItems = [
    {
      label: 'About Vizra',
      desc: 'Studio philosophy, creative creed, and the team behind Omnia 1.0.',
      href: '/about',
      icon: Info,
    },
    {
      label: 'Collaborations',
      desc: 'Running collabs like VIZRA × ChatGPT with clear user & platform benefits.',
      href: '/collaborations',
      icon: Handshake,
    },
    {
      label: 'Public Knowledge Base',
      desc: 'Canonical technical guides, integrated AI models, limits, security & FAQs.',
      href: '/knowledge',
      icon: BookOpen,
    },
    {
      label: 'Achievements & Milestones',
      desc: 'Launch history, verified engineering releases, and attributed traffic reporting.',
      href: '/achievements',
      icon: Award,
    },
    {
      label: 'Authors & Editors',
      desc: 'Human editorial leads Aditya and Anish, contributions, and review roles.',
      href: '/authors',
      icon: Users,
    },
    {
      label: 'Editorial Policy',
      desc: 'Authorship rules, fact-checking standards, AI disclosure, and corrections.',
      href: '/editorial-policy',
      icon: ShieldCheck,
    },
    {
      label: 'Contact & Access',
      desc: 'Studio inquiries, editorial corrections, support, and onboarding.',
      href: '/contact',
      icon: Mail,
    },
  ];

  const directNavLinks = [
    { label: 'Pricing', href: '/pricing', icon: CreditCard },
    { label: 'Docs', href: '/docs', icon: BookOpen },
    { label: 'Blog', href: '/blog', icon: Newspaper },
  ];

  const isRouteActive = (href: string) => {
    if (href === '/') return location.pathname === '/';
    return location.pathname === href || location.pathname.startsWith(`${href}/`);
  };

  const isPlatformRouteActive = platformDropdownItems.some((item) => isRouteActive(item.href));
  const isCompanyRouteActive = companyDropdownItems.some((item) => isRouteActive(item.href));

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-[100] isolate transition-colors duration-200 select-none ${
        isScrolled
          ? 'bg-white/[0.98] dark:bg-[#080808]/[0.98] backdrop-blur-xl border-b border-neutral-200 dark:border-white/[0.08] shadow-sm dark:shadow-black/40'
          : 'bg-white/[0.96] dark:bg-[#080808]/[0.96] backdrop-blur-xl border-b border-neutral-200/80 dark:border-white/[0.07]'
      }`}
    >
      <nav
        className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-10 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4"
        aria-label="Main Navigation"
      >
        {/* Left Zone: Brand Lockup & Consolidated Desktop Navigation */}
        <div className="flex items-center gap-6 lg:gap-9 min-w-0">
          <Link
            to="/"
            className="flex items-center gap-2 sm:gap-2.5 group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#eb3b2d] rounded-md shrink-0 transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98]"
          >
            <VizraLogo size={22} />
            <span className="font-display text-[16px] sm:text-[17px] font-bold tracking-tight text-neutral-900 dark:text-[#F5F5F5] transition-opacity group-hover:opacity-90 whitespace-nowrap">
              Vizra
            </span>
          </Link>

          {/* Desktop Navigation: 5 Clean Top-Level Destinations */}
          <div ref={navRef} className="hidden lg:flex items-center gap-1">
            {/* Platform Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => handleDropdownHoverEnter('platform')}
              onMouseLeave={() => handleDropdownHoverLeave('platform')}
            >
              <button
                ref={platformTriggerRef}
                type="button"
                onClick={() => handleDropdownClick('platform')}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && openDropdown === 'platform') {
                    e.preventDefault();
                    e.stopPropagation();
                    clearHoverTimer();
                    setOpenDropdown(null);
                    setPinnedDropdown(null);
                    platformTriggerRef.current?.focus();
                  }
                }}
                aria-expanded={openDropdown === 'platform'}
                aria-haspopup="menu"
                className={`relative h-9 px-3 text-[13px] font-medium transition-all duration-150 hover:scale-[1.02] active:scale-[0.98] rounded-lg inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb3b2d] ${
                  openDropdown === 'platform' || isPlatformRouteActive
                    ? 'text-neutral-900 dark:text-white bg-neutral-900/[0.06] dark:bg-white/[0.06]'
                    : 'text-neutral-700 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-900/[0.04] dark:hover:bg-white/[0.04]'
                }`}
              >
                <span>Platform</span>
                <ChevronDown
                  size={13}
                  aria-hidden="true"
                  className={`transition-transform duration-150 ${
                    openDropdown === 'platform'
                      ? 'rotate-180 text-[#C81E1E] dark:text-[#FF6B5E]'
                      : 'text-neutral-500 dark:text-neutral-400'
                  }`}
                />
                {isPlatformRouteActive && (
                  <span className="absolute bottom-1 left-3 right-3 h-[1.5px] rounded-full bg-[#EB3B2D]" />
                )}
              </button>

              {openDropdown === 'platform' && (
                <div
                  role="menu"
                  className="absolute left-0 top-full pt-2 w-[390px] z-[120] isolate"
                >
                  <div className="rounded-xl bg-white dark:bg-[#0E0E12] border border-neutral-200 dark:border-white/[0.14] shadow-[0_24px_64px_rgba(0,0,0,0.22)] dark:shadow-[0_24px_64px_rgba(0,0,0,0.85)] ring-1 ring-black/5 dark:ring-white/[0.06] p-2">
                    <div className="px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider text-neutral-600 dark:text-neutral-400 flex items-center justify-between border-b border-neutral-200 dark:border-white/[0.06] mb-1">
                      <span>Vizra Platform</span>
                      <span className="text-[#C81E1E] dark:text-[#FF6B5E]">Omnia</span>
                    </div>
                    <div className="space-y-0.5">
                      {platformDropdownItems.map((item) => {
                        const Icon = item.icon;
                        const active = isRouteActive(item.href);
                        return (
                          <Link
                            key={item.href}
                            to={item.href}
                            role="menuitem"
                            onClick={closeDropdownsImmediately}
                            className={`flex items-start gap-3 p-2.5 rounded-lg transition-all duration-150 hover:scale-[1.01] active:scale-[0.99] group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb3b2d] ${
                              active
                                ? 'bg-neutral-100 dark:bg-white/[0.06]'
                                : 'hover:bg-neutral-100/80 dark:hover:bg-white/[0.04]'
                            }`}
                          >
                            <div
                              className={`p-2 rounded-lg border transition-colors shrink-0 mt-0.5 ${
                                active
                                  ? 'bg-[#C81E1E]/10 dark:bg-[#F25447]/15 border-[#C81E1E]/40 text-[#C81E1E] dark:text-[#FF6B5E]'
                                  : 'bg-neutral-100 dark:bg-[#17171C] border-neutral-200 dark:border-white/[0.08] text-neutral-600 dark:text-neutral-400 group-hover:text-[#C81E1E] dark:group-hover:text-[#FF6B5E] group-hover:border-[#C81E1E]/35'
                              }`}
                            >
                              <Icon size={14} aria-hidden="true" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-display text-xs font-semibold text-neutral-950 dark:text-white transition-colors">
                                  {item.label}
                                </span>
                                <span className="text-[10px] font-mono text-neutral-600 dark:text-neutral-400">
                                  {item.tag}
                                </span>
                              </div>
                              <p className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5 leading-relaxed">
                                {item.desc}
                              </p>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                    <div className="mt-1.5 pt-1.5 border-t border-neutral-200 dark:border-white/[0.06]">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          closeDropdownsImmediately();
                          openOnboarding('navbar_platform_menu');
                        }}
                        className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-medium text-neutral-700 hover:text-neutral-950 hover:bg-neutral-100/80 dark:text-neutral-300 dark:hover:text-white dark:hover:bg-white/[0.04] transition-colors cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-2">
                          <Compass size={13} className="text-[#C81E1E] dark:text-[#FF6B5E]" aria-hidden="true" />
                          <span>Beginner Quick Guide (60s)</span>
                        </span>
                        <span className="text-[10px] font-mono text-neutral-500 dark:text-neutral-400">
                          Optional
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Direct Top-Level Links: Pricing, Docs, Blog */}
            {directNavLinks.map((link) => {
              const active = isRouteActive(link.href);
              return (
                <Link
                  key={link.href}
                  to={link.href}
                  onMouseEnter={closeDropdownsImmediately}
                  onClick={closeDropdownsImmediately}
                  aria-current={active ? 'page' : undefined}
                  className={`relative h-9 px-3 text-[13px] font-medium transition-all duration-150 hover:scale-[1.02] active:scale-[0.98] rounded-lg inline-flex items-center whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb3b2d] ${
                    active
                      ? 'text-neutral-900 dark:text-white bg-neutral-900/[0.06] dark:bg-white/[0.06]'
                      : 'text-neutral-700 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-900/[0.04] dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <span>{link.label}</span>
                  {active && (
                    <span className="absolute bottom-1 left-3 right-3 h-[1.5px] rounded-full bg-[#EB3B2D]" />
                  )}
                </Link>
              );
            })}

            {/* Company Dropdown: About, Authors, Editorial Policy & Contact */}
            <div
              className="relative"
              onMouseEnter={() => handleDropdownHoverEnter('company')}
              onMouseLeave={() => handleDropdownHoverLeave('company')}
            >
              <button
                ref={companyTriggerRef}
                type="button"
                onClick={() => handleDropdownClick('company')}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && openDropdown === 'company') {
                    e.preventDefault();
                    e.stopPropagation();
                    closeDropdownsImmediately();
                    companyTriggerRef.current?.focus();
                  }
                }}
                aria-expanded={openDropdown === 'company'}
                aria-haspopup="menu"
                className={`relative h-9 px-3 text-[13px] font-medium transition-all duration-150 hover:scale-[1.02] active:scale-[0.98] rounded-lg inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb3b2d] ${
                  openDropdown === 'company' || isCompanyRouteActive
                    ? 'text-neutral-900 dark:text-white bg-neutral-900/[0.06] dark:bg-white/[0.06]'
                    : 'text-neutral-700 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-900/[0.04] dark:hover:bg-white/[0.04]'
                }`}
              >
                <span>Company</span>
                <ChevronDown
                  size={13}
                  aria-hidden="true"
                  className={`transition-transform duration-150 ${
                    openDropdown === 'company'
                      ? 'rotate-180 text-[#C81E1E] dark:text-[#FF6B5E]'
                      : 'text-neutral-500 dark:text-neutral-400'
                  }`}
                />
                {isCompanyRouteActive && (
                  <span className="absolute bottom-1 left-3 right-3 h-[1.5px] rounded-full bg-[#EB3B2D]" />
                )}
              </button>

              {openDropdown === 'company' && (
                <div
                  role="menu"
                  className="absolute left-0 top-full pt-2 w-[290px] z-[120] isolate"
                >
                  <div className="rounded-xl bg-white dark:bg-[#0E0E12] border border-neutral-200 dark:border-white/[0.14] shadow-[0_24px_64px_rgba(0,0,0,0.22)] dark:shadow-[0_24px_64px_rgba(0,0,0,0.85)] ring-1 ring-black/5 dark:ring-white/[0.06] p-2 space-y-0.5">
                    {companyDropdownItems.map((item) => {
                      const Icon = item.icon;
                      const active = isRouteActive(item.href);
                      return (
                        <Link
                          key={item.href}
                          to={item.href}
                          role="menuitem"
                          onClick={closeDropdownsImmediately}
                          className={`flex items-start gap-3 p-2.5 rounded-lg transition-all duration-150 hover:scale-[1.01] active:scale-[0.99] group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb3b2d] ${
                            active
                              ? 'bg-neutral-100 dark:bg-white/[0.06]'
                              : 'hover:bg-neutral-100/80 dark:hover:bg-white/[0.04]'
                          }`}
                        >
                          <div
                            className={`p-2 rounded-lg border transition-colors shrink-0 mt-0.5 ${
                              active
                                ? 'bg-[#C81E1E]/10 dark:bg-[#F25447]/15 border-[#C81E1E]/40 text-[#C81E1E] dark:text-[#FF6B5E]'
                                : 'bg-neutral-100 dark:bg-[#17171C] border-neutral-200 dark:border-white/[0.08] text-neutral-600 dark:text-neutral-400 group-hover:text-[#C81E1E] dark:group-hover:text-[#FF6B5E] group-hover:border-[#C81E1E]/35'
                            }`}
                          >
                            <Icon size={14} aria-hidden="true" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <span className="font-display text-xs font-semibold text-neutral-950 dark:text-white block">
                              {item.label}
                            </span>
                            <p className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5 leading-relaxed">
                              {item.desc}
                            </p>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Zone: Harmonized Utility Controls, Auth & Restrained Workspace Action */}
        <div
          className="flex items-center gap-1.5 sm:gap-2 shrink-0"
          onMouseEnter={closeDropdownsImmediately}
        >
          <button
            type="button"
            onClick={() => {
              closeDropdownsImmediately();
              openPalette();
            }}
            aria-label={`Search... (${modKey}K) — open global command palette`}
            title={`Quick Search (${modKey}K)`}
            className="hidden sm:inline-flex items-center gap-2 min-h-[44px] px-3 rounded-lg bg-neutral-100 hover:bg-neutral-200/80 dark:bg-[#141418] dark:hover:bg-[#1B1B21] border border-neutral-200 dark:border-[#23232A] hover:border-neutral-300 dark:hover:border-white/[0.18] text-xs text-neutral-700 hover:text-neutral-950 dark:text-neutral-300 dark:hover:text-white transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb3b2d]"
          >
            <Search size={13} className="text-neutral-600 dark:text-neutral-400 shrink-0" aria-hidden="true" />
            <span className="hidden xl:inline text-neutral-700 dark:text-neutral-300">Search...</span>
            <kbd className="px-1.5 py-0.5 text-[10px] font-mono text-neutral-700 dark:text-neutral-300 bg-white dark:bg-[#0A0A0C] border border-neutral-200 dark:border-[#23232A] rounded">
              {modKey}K
            </kbd>
          </button>
          <div className="hidden sm:flex items-center gap-2">
            <LiquidGlassToggle size="sm" />
            <NotificationCenterTrigger />
          </div>

          <div className="hidden sm:block h-4 w-px bg-neutral-200 dark:bg-white/[0.1] mx-1" aria-hidden="true" />

          <UserMenu />

          <button
            type="button"
            onClick={() => {
              closeDropdownsImmediately();
              handleLaunch();
            }}
            className="min-h-[44px] px-3.5 sm:px-4 text-[12px] sm:text-[13px] font-display font-semibold rounded-full bg-[#DC2626] hover:bg-[#B91C1C] dark:bg-[#DC2626] dark:hover:bg-[#EF4444] text-white border border-[#EF4444]/40 transition-colors duration-150 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb3b2d] focus-visible:ring-offset-2 focus-visible:ring-offset-[#080808]"
          >
            <span>Launch Omnia</span>
            <ArrowUpRight size={13} className="text-white/95 shrink-0" aria-hidden="true" />
          </button>

          {/* Mobile Hamburger Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden h-11 w-11 inline-flex items-center justify-center rounded-lg text-neutral-700 hover:text-neutral-950 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:text-white dark:hover:bg-white/[0.06] border border-transparent hover:border-neutral-200 dark:hover:border-white/[0.1] transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb3b2d]"
            aria-label="Toggle Navigation Menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </nav>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden bg-white/98 dark:bg-[#09090B]/98 backdrop-blur-xl border-b border-neutral-200 dark:border-white/[0.08] px-5 py-5 space-y-5 overflow-y-auto max-h-[calc(100vh-4rem)] animate-fade-in"
        >
          {/* Mobile Quick Search Button */}
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              openPalette();
            }}
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-neutral-100 hover:bg-neutral-200/70 dark:bg-[#141418] dark:hover:bg-[#1B1B21] border border-neutral-200 dark:border-[#23232A] flex items-center justify-between text-xs text-neutral-700 hover:text-neutral-950 dark:text-neutral-300 dark:hover:text-white transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Search size={14} className="text-[#C81E1E] dark:text-[#FF6B5E]" aria-hidden="true" />
              <span>Search routes, tools &amp; docs...</span>
            </span>
            <kbd className="px-1.5 py-0.5 text-[10px] font-mono bg-white dark:bg-[#0A0A0C] border border-neutral-200 dark:border-[#23232A] rounded text-neutral-700 dark:text-neutral-300">
              {modKey}K
            </kbd>
          </button>

          {/* Mobile Utilities Row (Theme + Notifications on xs screens) */}
          <div className="sm:hidden space-y-2.5">
            <div className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-neutral-100 dark:bg-[#111114] border border-neutral-200 dark:border-white/[0.08]">
              <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Appearance &amp; Alerts</span>
              <div className="flex items-center gap-2">
                <LiquidGlassToggle size="sm" />
                <NotificationCenterTrigger />
              </div>
            </div>
          </div>

          {/* Platform Group */}
          <div className="space-y-1.5">
            <div className="text-[10px] font-mono uppercase tracking-wider text-neutral-600 dark:text-neutral-400 px-3 pb-1">
              Platform
            </div>
            <Link
              to="/"
              onClick={() => setMobileMenuOpen(false)}
              className={`min-h-[44px] flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                location.pathname === '/'
                  ? 'bg-neutral-100 text-neutral-950 border border-neutral-200 dark:bg-white/[0.06] dark:text-white dark:border-white/[0.08]'
                  : 'text-neutral-700 hover:text-neutral-950 hover:bg-neutral-100/70 dark:text-neutral-300 dark:hover:text-white dark:hover:bg-white/[0.04]'
              }`}
            >
              <span>Home</span>
              {location.pathname === '/' && (
                <span className="text-[10px] font-mono text-[#C81E1E] dark:text-[#FF6B5E]">Active</span>
              )}
            </Link>
            {platformDropdownItems.map((item) => {
              const active = isRouteActive(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  to={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`min-h-[44px] flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    active
                      ? 'bg-neutral-100 text-neutral-950 border border-neutral-200 dark:bg-white/[0.06] dark:text-white dark:border-white/[0.08]'
                      : 'text-neutral-700 hover:text-neutral-950 hover:bg-neutral-100/70 dark:text-neutral-300 dark:hover:text-white dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon size={15} className={active ? 'text-[#C81E1E] dark:text-[#FF6B5E]' : 'text-neutral-500 dark:text-neutral-400'} aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                  {active && (
                    <span className="text-[10px] font-mono text-[#C81E1E] dark:text-[#FF6B5E]">Active</span>
                  )}
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                openOnboarding('mobile_drawer');
              }}
              className="w-full min-h-[44px] flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium text-neutral-700 hover:text-neutral-950 hover:bg-neutral-100/70 dark:text-neutral-300 dark:hover:text-white dark:hover:bg-white/[0.04] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <Compass size={15} className="text-[#C81E1E] dark:text-[#FF6B5E]" aria-hidden="true" />
                <span>Beginner Quick Guide</span>
              </span>
              <span className="text-[10px] font-mono text-neutral-500 dark:text-neutral-400">60s</span>
            </button>
          </div>

          {/* Resources Group */}
          <div className="space-y-1.5 pt-3 border-t border-neutral-200 dark:border-white/[0.06]">
            <div className="text-[10px] font-mono uppercase tracking-wider text-neutral-600 dark:text-neutral-400 px-3 pb-1">
              Resources
            </div>
            {directNavLinks.map((link) => {
              const active = isRouteActive(link.href);
              const Icon = link.icon;
              return (
                <Link
                  key={link.href}
                  to={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`min-h-[44px] flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    active
                      ? 'bg-neutral-100 text-neutral-950 border border-neutral-200 dark:bg-white/[0.06] dark:text-white dark:border-white/[0.08]'
                      : 'text-neutral-700 hover:text-neutral-950 hover:bg-neutral-100/70 dark:text-neutral-300 dark:hover:text-white dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon size={15} className={active ? 'text-[#C81E1E] dark:text-[#FF6B5E]' : 'text-neutral-500 dark:text-neutral-400'} aria-hidden="true" />
                    <span>{link.label}</span>
                  </span>
                  {active && (
                    <span className="text-[10px] font-mono text-[#C81E1E] dark:text-[#FF6B5E]">Active</span>
                  )}
                </Link>
              );
            })}
          </div>

          {/* Company Group */}
          <div className="space-y-1.5 pt-3 border-t border-neutral-200 dark:border-white/[0.06]">
            <div className="text-[10px] font-mono uppercase tracking-wider text-neutral-600 dark:text-neutral-400 px-3 pb-1">
              Company
            </div>
            {companyDropdownItems.map((item) => {
              const active = isRouteActive(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  to={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`min-h-[44px] flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    active
                      ? 'bg-neutral-100 text-neutral-950 border border-neutral-200 dark:bg-white/[0.06] dark:text-white dark:border-white/[0.08]'
                      : 'text-neutral-700 hover:text-neutral-950 hover:bg-neutral-100/70 dark:text-neutral-300 dark:hover:text-white dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon size={15} className={active ? 'text-[#C81E1E] dark:text-[#FF6B5E]' : 'text-neutral-500 dark:text-neutral-400'} aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                  {active && (
                    <span className="text-[10px] font-mono text-[#C81E1E] dark:text-[#FF6B5E]">Active</span>
                  )}
                </Link>
              );
            })}
          </div>

          {/* Legal & Launch Action */}
          <div className="space-y-3 pt-3 border-t border-neutral-200 dark:border-white/[0.06]">
            <div className="flex flex-wrap items-center gap-2 px-1.5 text-xs text-neutral-600 dark:text-neutral-400">
              <Link
                to="/privacy-policy"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[44px] px-2 inline-flex items-center hover:text-neutral-950 dark:hover:text-neutral-200 transition-colors"
              >
                Privacy
              </Link>
              <Link
                to="/terms-and-conditions"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[44px] px-2 inline-flex items-center hover:text-neutral-950 dark:hover:text-neutral-200 transition-colors"
              >
                Terms
              </Link>
              <Link
                to="/cookie-policy"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[44px] px-2 inline-flex items-center hover:text-neutral-950 dark:hover:text-neutral-200 transition-colors"
              >
                Cookies
              </Link>
              <Link
                to="/advertising-disclosure"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[44px] px-2 inline-flex items-center hover:text-neutral-950 dark:hover:text-neutral-200 transition-colors"
              >
                Ads
              </Link>
              <Link
                to="/ai-disclaimer"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[44px] px-2 inline-flex items-center hover:text-neutral-950 dark:hover:text-neutral-200 transition-colors"
              >
                AI Disclaimer
              </Link>
              <Link
                to="/data-deletion"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[44px] px-2 inline-flex items-center hover:text-neutral-950 dark:hover:text-neutral-200 transition-colors"
              >
                Data Deletion
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openCookiePreferencesModal('Footer Settings');
                }}
                className="min-h-[44px] px-2 inline-flex items-center text-neutral-700 hover:text-neutral-950 dark:text-neutral-300 dark:hover:text-white underline underline-offset-4 transition-colors cursor-pointer"
              >
                Privacy &amp; Cookie Settings
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                handleLaunch();
              }}
              className="w-full h-11 rounded-xl bg-neutral-950 text-white hover:bg-neutral-800 dark:bg-white dark:text-[#09090B] dark:hover:bg-neutral-200 font-display font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <span>Launch Omnia 1.0</span>
              <ArrowUpRight size={15} className="text-[#FF6B5E] dark:text-[#C81E1E]" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
