import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  ChevronDown,
  FolderKanban,
  History,
  LogOut,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { VizraLogo } from '../VizraLogo';
import { LiquidGlassToggle } from '../ui/LiquidGlassToggle';
import { useAuth } from '../../context/AuthContext';
import { BLOG_CATEGORIES } from '../../data/blogCategories';

export interface BlogNavbarProps {
  onFocusSearch?: () => void;
}

export const BlogNavbar: React.FC<BlogNavbarProps> = ({ onFocusSearch }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, signOutUser, openLoginModal } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const navRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMobileMenuOpen(false);
    setCategoriesOpen(false);
    setAccountOpen(false);
  }, [location.pathname, location.search, location.hash]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setCategoriesOpen(false);
        setAccountOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCategoriesOpen(false);
        setAccountOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleSearchTrigger = () => {
    setMobileMenuOpen(false);
    if (onFocusSearch) {
      onFocusSearch();
      return;
    }
    const input = document.getElementById('vizra-blog-search') as HTMLInputElement | null;
    if (input) {
      input.scrollIntoView({ behavior: 'smooth', block: 'center' });
      window.setTimeout(() => input.focus(), 160);
    } else {
      navigate('/blog?focus=search');
    }
  };

  const isBlogIndex = location.pathname === '/blog' || location.pathname === '/blog/';
  const isCategoryRoute = location.pathname.startsWith('/blog/category/');

  return (
    <header
      ref={navRef}
      className="sticky top-0 z-[100] isolate w-full bg-white/[0.97] dark:bg-[#090909]/95 backdrop-blur-md border-b border-[#E5E7EB] dark:border-white/[0.08]"
    >
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Brand Wordmark */}
        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-[#18181B] dark:text-white hover:opacity-85 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E] rounded-sm whitespace-nowrap shrink-0"
            aria-label="VIZRA Home"
          >
            <VizraLogo size={24} />
            <span className="font-display text-[17px] font-semibold tracking-tight text-[#18181B] dark:text-white">
              Vizra
            </span>
          </Link>
          <span aria-hidden="true" className="text-[#D1D5DB] dark:text-neutral-600 text-lg font-light select-none">
            /
          </span>
          <Link
            to="/blog"
            className="text-[15px] font-medium text-[#5F6368] dark:text-neutral-400 hover:text-[#18181B] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E] rounded-sm"
          >
            Blog
          </Link>
        </div>

        {/* Zone 2: Clean Single-Line Editorial Navigation Links */}
        <nav
          aria-label="Blog navigation"
          className="hidden md:flex items-center gap-6 lg:gap-7 text-[14px] font-medium text-[#3C4043] dark:text-neutral-300"
        >
          <Link
            to="/"
            className="py-1 hover:text-[#18181B] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E] rounded-sm"
          >
            Home
          </Link>
          <Link
            to="/blog"
            className={`py-1 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E] rounded-sm ${
              isBlogIndex
                ? 'text-[#C81E1E] dark:text-[#FF6B5E] border-b-2 border-[#C81E1E] dark:border-[#FF6B5E]'
                : 'hover:text-[#18181B] dark:hover:text-white'
            }`}
          >
            Blog
          </Link>

          {/* Categories Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setCategoriesOpen((prev) => !prev);
                setAccountOpen(false);
              }}
              aria-expanded={categoriesOpen}
              aria-haspopup="menu"
              className={`py-1 inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E] rounded-sm ${
                isCategoryRoute || categoriesOpen
                  ? 'text-[#C81E1E] dark:text-[#FF6B5E]'
                  : 'hover:text-[#18181B] dark:hover:text-white'
              }`}
            >
              <span>Categories</span>
              <ChevronDown
                size={14}
                className={`transition-transform duration-150 ${categoriesOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>

            {categoriesOpen && (
              <div
                role="menu"
                aria-label="Blog categories"
                className="absolute left-0 top-full mt-2 w-[320px] rounded-xl bg-white dark:bg-[#111115] border border-[#E5E7EB] dark:border-white/[0.1] shadow-[0_14px_36px_rgba(15,23,42,0.1)] dark:shadow-[0_18px_44px_rgba(0,0,0,0.65)] p-2 z-[120]"
              >
                {BLOG_CATEGORIES.map((cat) => (
                  <Link
                    key={cat.slug}
                    role="menuitem"
                    to={`/blog/category/${cat.slug}`}
                    onClick={() => setCategoriesOpen(false)}
                    className="block px-3 py-2.5 rounded-lg hover:bg-[#F8F9FA] dark:hover:bg-white/[0.06] transition-colors group"
                  >
                    <div className="text-[13.5px] font-semibold text-[#1F2328] dark:text-neutral-100 group-hover:text-[#C81E1E] dark:group-hover:text-[#FF6B5E] transition-colors">
                      {cat.name}
                    </div>
                    <div className="text-[12px] text-[#5F6368] dark:text-neutral-400 line-clamp-1 mt-0.5">
                      {cat.topics.slice(0, 3).join(' · ')}
                    </div>
                  </Link>
                ))}
                <div className="mt-1 pt-1.5 border-t border-[#F1F3F4] dark:border-white/[0.08] px-3 pb-1">
                  <Link
                    to="/blog#explore-categories"
                    onClick={() => setCategoriesOpen(false)}
                    className="text-[12.5px] font-medium text-[#C81E1E] dark:text-[#FF6B5E] hover:underline underline-offset-4"
                  >
                    Explore all categories
                  </Link>
                </div>
              </div>
            )}
          </div>

          <Link
            to="/docs"
            className="py-1 hover:text-[#18181B] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E] rounded-sm"
          >
            Docs
          </Link>
        </nav>

        {/* Zone 3: Theme, Search, Account & Primary CTA */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <div className="hidden sm:flex items-center">
            <LiquidGlassToggle size="sm" />
          </div>

          <button
            type="button"
            onClick={handleSearchTrigger}
            aria-label="Search blog articles"
            className="min-h-[44px] min-w-[44px] px-3 rounded-lg border border-[#E5E7EB] dark:border-white/[0.12] bg-[#F8F9FA] dark:bg-white/[0.04] hover:bg-[#F1F3F4] dark:hover:bg-white/[0.08] hover:border-[#D1D5DB] dark:hover:border-white/[0.2] text-[#3C4043] dark:text-neutral-300 hover:text-[#18181B] dark:hover:text-white text-[13px] font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E]"
          >
            <Search size={15} className="text-[#5F6368] dark:text-neutral-400" aria-hidden="true" />
            <span className="hidden lg:inline">Search</span>
          </button>

          {!user ? (
            <button
              type="button"
              onClick={openLoginModal}
              className="hidden sm:inline-flex min-h-[44px] px-3.5 rounded-lg border border-[#E5E7EB] dark:border-white/[0.12] bg-white dark:bg-white/[0.04] hover:bg-[#F8F9FA] dark:hover:bg-white/[0.08] text-[13px] font-medium text-[#1F2328] dark:text-neutral-100 items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E]"
            >
              <User size={14} className="text-[#5F6368] dark:text-neutral-400" aria-hidden="true" />
              <span>Log in</span>
            </button>
          ) : (
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setAccountOpen((prev) => !prev);
                  setCategoriesOpen(false);
                }}
                aria-expanded={accountOpen}
                aria-label="Open account menu"
                className="h-11 w-11 rounded-full inline-flex items-center justify-center hover:bg-[#F1F3F4] dark:hover:bg-white/[0.08] border border-[#E5E7EB] dark:border-white/[0.12] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E]"
                title={user.displayName || user.email || 'Account'}
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Creator'}
                    width={28}
                    height={28}
                    decoding="async"
                    className="w-7 h-7 rounded-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="w-7 h-7 rounded-full bg-[#18181B] dark:bg-white text-white dark:text-[#090909] text-xs font-semibold inline-flex items-center justify-center">
                    {(user.displayName || user.email || 'V')[0].toUpperCase()}
                  </span>
                )}
              </button>

              {accountOpen && (
                <div className="absolute right-0 top-full mt-2 w-60 rounded-xl bg-white dark:bg-[#111115] border border-[#E5E7EB] dark:border-white/[0.1] shadow-[0_14px_36px_rgba(15,23,42,0.12)] dark:shadow-[0_18px_44px_rgba(0,0,0,0.65)] p-2 z-[120] text-[#1F2328] dark:text-neutral-100">
                  <div className="p-2.5 border-b border-[#F1F3F4] dark:border-white/[0.08]">
                    <p className="text-xs font-semibold truncate">
                      {user.displayName || 'Vizra Creator'}
                    </p>
                    <p className="text-[11px] text-[#5F6368] dark:text-neutral-400 truncate mt-0.5">
                      {user.email}
                    </p>
                    <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-[#5F6368] dark:text-neutral-400">
                      <ShieldCheck size={12} className="text-[#C81E1E] dark:text-[#FF6B5E]" aria-hidden="true" />
                      <span>Verified Account</span>
                    </div>
                  </div>
                  <div className="py-1 space-y-0.5 text-xs">
                    <Link
                      to="/workspace"
                      onClick={() => setAccountOpen(false)}
                      className="px-2.5 py-2 rounded-lg hover:bg-[#F8F9FA] dark:hover:bg-white/[0.06] flex items-center gap-2 text-[#3C4043] dark:text-neutral-300 hover:text-[#18181B] dark:hover:text-white"
                    >
                      <FolderKanban size={13} className="text-[#C81E1E] dark:text-[#FF6B5E]" aria-hidden="true" />
                      <span>Workspace Console</span>
                    </Link>
                    <Link
                      to="/history"
                      onClick={() => setAccountOpen(false)}
                      className="px-2.5 py-2 rounded-lg hover:bg-[#F8F9FA] dark:hover:bg-white/[0.06] flex items-center gap-2 text-[#3C4043] dark:text-neutral-300 hover:text-[#18181B] dark:hover:text-white"
                    >
                      <History size={13} className="text-[#5F6368] dark:text-neutral-400" aria-hidden="true" />
                      <span>Conversation History</span>
                    </Link>
                    <Link
                      to="/settings"
                      onClick={() => setAccountOpen(false)}
                      className="px-2.5 py-2 rounded-lg hover:bg-[#F8F9FA] dark:hover:bg-white/[0.06] flex items-center gap-2 text-[#3C4043] dark:text-neutral-300 hover:text-[#18181B] dark:hover:text-white"
                    >
                      <Settings size={13} className="text-[#5F6368] dark:text-neutral-400" aria-hidden="true" />
                      <span>Settings</span>
                    </Link>
                  </div>
                  <div className="pt-1 border-t border-[#F1F3F4] dark:border-white/[0.08]">
                    <button
                      type="button"
                      onClick={async () => {
                        setAccountOpen(false);
                        await signOutUser();
                      }}
                      className="w-full px-2.5 py-2 rounded-lg hover:bg-[#FEF2F2] dark:hover:bg-red-500/15 text-left text-xs text-[#B91C1C] dark:text-red-400 flex items-center gap-2 cursor-pointer"
                    >
                      <LogOut size={13} aria-hidden="true" />
                      <span>Sign out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <Link
            to="/ai"
            className="min-h-[44px] px-3.5 rounded-lg bg-[#18181B] hover:bg-[#27272A] dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-[#090909] text-[13px] font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E]"
          >
            <span>Launch Omnia</span>
            <ArrowUpRight size={13} aria-hidden="true" />
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden h-11 w-11 rounded-lg border border-[#E5E7EB] dark:border-white/[0.12] bg-white dark:bg-white/[0.04] hover:bg-[#F8F9FA] dark:hover:bg-white/[0.08] text-[#1F2328] dark:text-neutral-100 inline-flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E]"
          >
            {mobileMenuOpen ? <X size={19} aria-hidden="true" /> : <Menu size={19} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[#E5E7EB] dark:border-white/[0.08] bg-white dark:bg-[#0D0D10] px-4 py-4 space-y-4 shadow-lg dark:shadow-[0_20px_50px_rgba(0,0,0,0.7)]">
          <nav aria-label="Mobile blog navigation" className="space-y-1.5">
            <Link
              to="/"
              onClick={() => setMobileMenuOpen(false)}
              className="min-h-[44px] flex items-center px-3 py-2.5 rounded-lg text-[14px] font-medium text-[#1F2328] dark:text-neutral-100 hover:bg-[#F8F9FA] dark:hover:bg-white/[0.06]"
            >
              Home
            </Link>
            <Link
              to="/blog"
              onClick={() => setMobileMenuOpen(false)}
              className="min-h-[44px] flex items-center px-3 py-2.5 rounded-lg text-[14px] font-medium text-[#C81E1E] dark:text-[#FF6B5E] bg-[#FEF2F2]/60 dark:bg-[#EB3B2D]/15"
            >
              Blog Home
            </Link>
            <Link
              to="/docs"
              onClick={() => setMobileMenuOpen(false)}
              className="min-h-[44px] flex items-center px-3 py-2.5 rounded-lg text-[14px] font-medium text-[#1F2328] dark:text-neutral-100 hover:bg-[#F8F9FA] dark:hover:bg-white/[0.06]"
            >
              Documentation
            </Link>
            <Link
              to="/editorial-policy"
              onClick={() => setMobileMenuOpen(false)}
              className="min-h-[44px] flex items-center px-3 py-2.5 rounded-lg text-[14px] font-medium text-[#1F2328] dark:text-neutral-100 hover:bg-[#F8F9FA] dark:hover:bg-white/[0.06]"
            >
              Editorial Policy
            </Link>
          </nav>

          <div className="pt-3 border-t border-[#F1F3F4] dark:border-white/[0.08] flex items-center justify-between px-3">
            <span className="text-[13px] font-medium text-[#5F6368] dark:text-neutral-400">
              Appearance
            </span>
            <LiquidGlassToggle size="sm" />
          </div>

          <div className="pt-3 border-t border-[#F1F3F4] dark:border-white/[0.08] space-y-1.5">
            <p className="px-3 text-[12px] font-medium text-[#5F6368] dark:text-neutral-400">Categories</p>
            <div className="grid grid-cols-1 gap-1.5">
              {BLOG_CATEGORIES.map((cat) => (
                <Link
                  key={cat.slug}
                  to={`/blog/category/${cat.slug}`}
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[44px] flex items-center px-3 py-2 rounded-lg text-[13.5px] text-[#3C4043] dark:text-neutral-300 hover:text-[#C81E1E] dark:hover:text-[#FF6B5E] hover:bg-[#F8F9FA] dark:hover:bg-white/[0.06] transition-colors"
                >
                  {cat.name}
                </Link>
              ))}
            </div>
          </div>

          {!user && (
            <div className="pt-3 border-t border-[#F1F3F4] dark:border-white/[0.08]">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openLoginModal();
                }}
                className="w-full min-h-[44px] rounded-lg border border-[#D1D5DB] dark:border-white/[0.14] bg-white dark:bg-white/[0.04] text-[13.5px] font-medium text-[#1F2328] dark:text-neutral-100 hover:bg-[#F8F9FA] dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
              >
                Log in to VIZRA
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
};
