import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { User, LogOut, FolderKanban, ShieldCheck, History, Settings } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const UserMenu: React.FC = () => {
  const { user, signOutUser, openLoginModal } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  if (!user) {
    return (
      <button
        type="button"
        onClick={openLoginModal}
        className="min-h-[44px] px-3.5 rounded-full text-[12px] sm:text-[13px] font-medium text-neutral-800 hover:text-neutral-950 bg-neutral-100/70 hover:bg-neutral-200/80 dark:text-neutral-200 dark:hover:text-white dark:bg-white/[0.03] dark:hover:bg-white/[0.08] border border-neutral-300 dark:border-white/[0.16] hover:border-neutral-400 dark:hover:border-white/[0.28] transition-colors duration-150 cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb3b2d]"
      >
        <User size={13} className="hidden md:block text-neutral-500 dark:text-neutral-400" aria-hidden="true" />
        <span>Log in</span>
      </button>
    );
  }

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-label="Open account menu"
        className="h-11 w-11 inline-flex items-center justify-center rounded-lg hover:bg-neutral-100 dark:hover:bg-white/[0.06] border border-transparent hover:border-neutral-200 dark:hover:border-white/[0.1] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb3b2d]"
        title={user.displayName || user.email || 'Creator Account'}
      >
        {user.photoURL ? (
          <img
            src={user.photoURL}
            alt={user.displayName || 'Creator'}
            width={28}
            height={28}
            decoding="async"
            className="w-7 h-7 rounded-full object-cover border border-neutral-300 dark:border-white/[0.14]"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className="w-7 h-7 rounded-full bg-neutral-900 dark:bg-[#1B1B21] border border-neutral-700 dark:border-white/[0.14] flex items-center justify-center text-xs font-semibold text-white">
            {(user.displayName || user.email || 'V')[0].toUpperCase()}
          </div>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-64 rounded-xl bg-white dark:bg-[#111114] border border-neutral-200 dark:border-white/[0.1] shadow-2xl p-2 z-50 text-neutral-950 dark:text-white animate-in fade-in zoom-in-95 duration-150">
          <div className="p-3 border-b border-neutral-200 dark:border-white/[0.06]">
            <p className="text-xs font-semibold truncate text-neutral-950 dark:text-white">
              {user.displayName || 'Vizra Creator'}
            </p>
            <p className="text-[11px] text-neutral-600 dark:text-neutral-400 truncate mt-0.5">
              {user.email}
            </p>
            <div className="mt-2 flex items-center gap-1 px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-[10px] font-mono text-neutral-600 dark:text-neutral-400 w-fit">
              <ShieldCheck size={11} className="text-[#DC2626] dark:text-[#eb3b2d]" />
              <span>Verified Creator</span>
            </div>
          </div>

          <div className="py-1 space-y-0.5">
            <Link
              to="/workspace"
              onClick={() => setIsOpen(false)}
              className="px-3 py-2 text-xs text-neutral-700 hover:text-neutral-950 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:text-white dark:hover:bg-neutral-900 rounded-lg flex items-center gap-2 transition-colors"
            >
              <FolderKanban size={13} className="text-[#DC2626] dark:text-[#eb3b2d]" />
              <span>Workspace Console</span>
            </Link>
            <Link
              to="/history"
              onClick={() => setIsOpen(false)}
              className="px-3 py-2 text-xs text-neutral-700 hover:text-neutral-950 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:text-white dark:hover:bg-neutral-900 rounded-lg flex items-center gap-2 transition-colors"
            >
              <History size={13} className="text-neutral-500 dark:text-neutral-400" />
              <span>Conversation History</span>
            </Link>
            <Link
              to="/settings"
              onClick={() => setIsOpen(false)}
              className="px-3 py-2 text-xs text-neutral-700 hover:text-neutral-950 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:text-white dark:hover:bg-neutral-900 rounded-lg flex items-center gap-2 transition-colors"
            >
              <Settings size={13} className="text-neutral-500 dark:text-neutral-400" />
              <span>Application Settings</span>
            </Link>
          </div>

          <div className="pt-1 border-t border-neutral-200 dark:border-neutral-900">
            <button
              type="button"
              onClick={async () => {
                setIsOpen(false);
                await signOutUser();
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-red-600 hover:text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:text-red-300 dark:hover:bg-red-950/30 rounded-lg transition-colors cursor-pointer"
            >
              <LogOut size={13} />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
