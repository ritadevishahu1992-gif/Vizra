import React, { useState, useRef, useEffect } from 'react';
import {
  Bell,
  ChevronDown,
  LogOut,
  Menu,
  Moon,
  Search,
  Sun,
  User,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import type { AdminSessionUser } from '../../utils/adminApi';
import { formatAdminRoleLabel, formatRelativeTime } from '../../utils/adminApi';
import type { AdminSectionId } from './AdminSidebar';

export interface HeaderNotification {
  id: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'critical';
  read: boolean;
  createdAt: string;
  targetSection?: AdminSectionId;
}

export const AdminHeader: React.FC<{
  session: AdminSessionUser;
  systemStatus: 'online' | 'degraded' | 'offline' | 'unknown';
  notifications: HeaderNotification[];
  onMarkAllRead: () => void;
  onOpenSearch: () => void;
  onOpenMobileMenu: () => void;
  onNavigate: (section: AdminSectionId) => void;
  onLogout: () => void;
}> = ({
  session,
  systemStatus,
  notifications,
  onMarkAllRead,
  onOpenSearch,
  onOpenMobileMenu,
  onNavigate,
  onLogout,
}) => {
  const { theme: resolvedTheme, toggleTheme } = useTheme();
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const statusMeta =
    systemStatus === 'online'
      ? { dot: 'bg-emerald-500', label: 'System Online' }
      : systemStatus === 'degraded'
        ? { dot: 'bg-amber-500', label: 'System Degraded' }
        : systemStatus === 'offline'
          ? { dot: 'bg-rose-500', label: 'System Offline' }
          : { dot: 'bg-slate-400', label: 'Checking Status' };

  const initial = (session.displayName || session.email || 'A').trim().charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-30 flex h-[72px] shrink-0 items-center justify-between gap-3 border-b border-slate-200/70 bg-white/80 px-4 backdrop-blur-md sm:px-6 lg:px-8 dark:border-white/[0.07] dark:bg-[#0D0D11]/85">
      {/* Left: mobile menu + global search */}
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 lg:hidden dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={onOpenSearch}
          className="flex w-full max-w-[380px] items-center gap-2.5 rounded-xl border border-slate-200/90 bg-white px-3.5 py-2.5 text-left text-xs text-slate-400 shadow-[0_1px_2px_rgba(15,23,42,0.02)] transition hover:border-slate-300 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-400 dark:hover:border-white/20"
        >
          <Search className="h-4 w-4 shrink-0 text-slate-400" />
          <span className="truncate">Search anything...</span>
          <span className="ml-auto hidden shrink-0 font-mono text-[11px] text-slate-400 sm:inline">
            (⌘ + K)
          </span>
        </button>
      </div>

      {/* Right: status + theme + notifications + profile */}
      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={() => onNavigate('system-health')}
          className="hidden items-center gap-2 rounded-full px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 md:inline-flex dark:text-slate-300 dark:hover:bg-white/[0.06]"
        >
          <span className={`h-2.5 w-2.5 rounded-full ${statusMeta.dot}`} aria-hidden="true" />
          <span className="whitespace-nowrap">{statusMeta.label}</span>
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-600 transition hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/[0.08]"
          aria-label={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          title={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {resolvedTheme === 'dark' ? (
            <Sun className="h-[18px] w-[18px]" />
          ) : (
            <Moon className="h-[18px] w-[18px]" />
          )}
        </button>

        {/* Notifications dropdown */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-600 transition hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/[0.08]"
            aria-label="Notifications"
          >
            <Bell className="h-[18px] w-[18px]" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#DC143C] px-1 text-[10px] font-bold text-white tabular-nums shadow-sm">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-white/10 dark:bg-[#16161C]">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-white/[0.07]">
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  Notifications
                </span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    className="text-[11px] font-semibold text-[#DC143C] hover:underline"
                  >
                    Mark all read
                  </button>
                )}
              </div>
              <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto dark:divide-white/[0.06]">
                {notifications.length === 0 ? (
                  <div className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    No administrative notifications yet.
                  </div>
                ) : (
                  notifications.slice(0, 6).map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        if (n.targetSection) onNavigate(n.targetSection);
                        else onNavigate('notifications');
                      }}
                      className={`block w-full px-4 py-3 text-left transition hover:bg-slate-50 dark:hover:bg-white/[0.04] ${
                        !n.read ? 'bg-rose-50/40 dark:bg-rose-500/[0.06]' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900 dark:text-white">
                          {n.title}
                        </span>
                        <span className="shrink-0 text-[10px] text-slate-400">
                          {formatRelativeTime(n.createdAt)}
                        </span>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-500 dark:text-slate-400">
                        {n.message}
                      </p>
                    </button>
                  ))
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setNotifOpen(false);
                  onNavigate('notifications');
                }}
                className="block w-full border-t border-slate-100 px-4 py-2.5 text-center text-[11px] font-semibold text-[#DC143C] hover:bg-slate-50 dark:border-white/[0.07] dark:hover:bg-white/[0.03]"
              >
                View all notifications →
              </button>
            </div>
          )}
        </div>

        {/* Profile dropdown */}
        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => setProfileOpen((prev) => !prev)}
            className="flex items-center gap-2.5 rounded-xl py-1 pl-1 pr-2 transition hover:bg-slate-100/80 dark:hover:bg-white/[0.05]"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#B90E32] text-sm font-bold text-white shadow-sm">
              {initial}
            </div>
            <div className="hidden text-left leading-tight sm:block">
              <div className="max-w-[120px] truncate text-xs font-bold text-slate-900 dark:text-white">
                {session.displayName || 'Admin'}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {formatAdminRoleLabel(session.role)}
              </div>
            </div>
            <ChevronDown className="hidden h-3.5 w-3.5 text-slate-400 sm:block" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-56 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-white/10 dark:bg-[#16161C]">
              <div className="border-b border-slate-100 px-4 py-3 dark:border-white/[0.07]">
                <div className="truncate text-xs font-bold text-slate-900 dark:text-white">
                  {session.displayName}
                </div>
                <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {session.email}
                </div>
              </div>
              <div className="p-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onNavigate('profile');
                  }}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/[0.06]"
                >
                  <User className="h-3.5 w-3.5" />
                  Administrator Profile
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onLogout();
                  }}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
