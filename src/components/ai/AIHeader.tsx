import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Settings,
  Sparkles,
  Database,
  Music,
  Radio,
  Atom,
  Search,
  Keyboard,
  BarChart3,
  Clock,
  EyeOff,
  Maximize2,
  Minimize2,
  MoreVertical,
  Check,
  ArrowUpRight,
  X,
  ChevronDown,
  Layers,
} from 'lucide-react';
import { VizraLogo } from '../VizraLogo';
import { ModelSelector } from './ModelSelector';
import { CapabilitiesMenu } from './CapabilitiesMenu';
import { OmniaModel, AIProviderId } from '../../types/ai';
import { UserMenu } from '../auth/UserMenu';
import { modKey } from '../../hooks/useKeyboardShortcuts';
import { Tooltip } from '../ui/Tooltip';
import { CreditUsageIndicator } from '../ui/CreditUsageIndicator';
import { LiquidGlassToggle } from '../ui/LiquidGlassToggle';
import { SystemStatusIndicator } from '../ui/SystemStatusIndicator';
import { StudioPresenceIndicator } from '../studio/StudioPresenceOverlay';
import {
  fetchLiveModelCatalog,
  findModelMetadata,
  getCachedModelCatalog,
  subscribeToModelCatalog,
} from '../../services/modelCatalogService';

interface AIHeaderProps {
  currentModel: OmniaModel;
  currentProvider?: AIProviderId;
  onSelectModel: (model: OmniaModel, provider?: AIProviderId) => void;
  onNewChat: () => void;
  onToggleSidebar: () => void;
  onOpenSettings: () => void;
  isTemporaryChat?: boolean;
  temporaryRemainingLabel?: string;
  onToggleTemporaryChat?: () => void;
  onOpenCreateHub?: () => void;
  onOpenKnowledgeBase?: () => void;
  onOpenMusicStudio?: () => void;
  onOpenLiveVoice?: () => void;
  onOpenScienceHub?: () => void;
  onOpenCommandPalette?: () => void;
  onOpenShortcutsHelp?: () => void;
  onOpenEngageAdmin?: () => void;
  isWideCanvas?: boolean;
  onToggleWideCanvas?: () => void;
  conversationTitle?: string;
}

export const AIHeader: React.FC<AIHeaderProps> = ({
  currentModel,
  currentProvider,
  onSelectModel,
  onNewChat,
  onToggleSidebar,
  onOpenSettings,
  isTemporaryChat = false,
  temporaryRemainingLabel,
  onToggleTemporaryChat,
  onOpenCreateHub,
  onOpenKnowledgeBase,
  onOpenMusicStudio,
  onOpenLiveVoice,
  onOpenScienceHub,
  onOpenCommandPalette,
  onOpenShortcutsHelp,
  onOpenEngageAdmin,
  isWideCanvas = false,
  onToggleWideCanvas,
  conversationTitle,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [studioHubsOpen, setStudioHubsOpen] = useState(false);
  const [catalog, setCatalog] = useState(() => getCachedModelCatalog());
  const mobileMenuRef = useRef<HTMLDivElement | null>(null);
  const mobileTriggerRef = useRef<HTMLButtonElement | null>(null);
  const studioHubsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const unsub = subscribeToModelCatalog(setCatalog);
    fetchLiveModelCatalog().then(setCatalog).catch(() => {});
    return unsub;
  }, []);

  useEffect(() => {
    if (!studioHubsOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (studioHubsRef.current && !studioHubsRef.current.contains(event.target as Node)) {
        setStudioHubsOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setStudioHubsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [studioHubsOpen]);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (
        mobileMenuRef.current &&
        !mobileMenuRef.current.contains(target) &&
        mobileTriggerRef.current &&
        !mobileTriggerRef.current.contains(target)
      ) {
        setMobileMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside, { passive: true });
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileMenuOpen]);

  const activeModelMeta = findModelMetadata(currentModel, catalog);
  const mobileModelOptions = React.useMemo(() => {
    const picked: Array<{
      id: OmniaModel;
      provider: AIProviderId;
      name: string;
      tag: string;
    }> = [];
    const seen = new Set<string>();
    const configuredProviders = catalog.providers.filter((p) => p.configured !== false);
    for (const section of configuredProviders) {
      const limit = section.provider === 'gemini' ? 2 : 2;
      for (const model of section.models.slice(0, limit)) {
        if (seen.has(model.id)) continue;
        seen.add(model.id);
        picked.push({
          id: model.id,
          provider: model.provider,
          name: model.shortName || model.name,
          tag: model.isFree ? 'FREE' : model.badge || model.providerLabel,
        });
      }
    }
    if (activeModelMeta && !seen.has(activeModelMeta.id)) {
      picked.unshift({
        id: activeModelMeta.id,
        provider: activeModelMeta.provider,
        name: activeModelMeta.shortName || activeModelMeta.name,
        tag: activeModelMeta.isFree ? 'FREE' : activeModelMeta.badge || activeModelMeta.providerLabel,
      });
    }
    return picked;
  }, [catalog, activeModelMeta]);

  const hasStudioTools = Boolean(
    onOpenCreateHub ||
      onOpenScienceHub ||
      onOpenKnowledgeBase ||
      onOpenMusicStudio ||
      onOpenLiveVoice ||
      onOpenEngageAdmin
  );

  const runMobileAction = (fn?: () => void) => {
    setMobileMenuOpen(false);
    fn?.();
  };

  return (
    <header
      className={`h-15 border-b backdrop-blur-md px-3 md:px-4 lg:px-5 flex items-center justify-between gap-2 z-30 shrink-0 select-none transition-colors w-full max-w-full ${
        isTemporaryChat
          ? 'border-[#DC143C]/40 bg-rose-50/95 dark:bg-[#14090C]/95'
          : 'border-neutral-200 dark:border-[#23232A] bg-white/95 dark:bg-[#0A0A0C]/90'
      }`}
    >
      {/* ===================================================================== */}
      {/* MOBILE HEADER (< 768px): Spacious, overflow-free, comfortable targets */}
      {/* ===================================================================== */}
      <div className="flex md:hidden items-center justify-between gap-2 w-full min-w-0">
        {/* Mobile Left: Sidebar Toggle + Clean Brand & Active Model/Temp Context */}
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="w-10 h-10 rounded-full bg-neutral-100 hover:bg-neutral-200 border border-neutral-200 text-neutral-700 hover:text-neutral-950 dark:bg-[#141418] dark:hover:bg-[#1B1B21] dark:border-[#23232A] hover:border-[#DC143C]/45 flex items-center justify-center dark:text-zinc-200 dark:hover:text-white transition-all active:scale-95 cursor-pointer shrink-0 touch-manipulation focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DC143C]"
            aria-label="Toggle Conversation Sidebar"
            title="Toggle Sidebar"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <line x1="5" y1="9" x2="19" y2="9" />
              <line x1="5" y1="15" x2="15" y2="15" />
            </svg>
          </button>

          <Link
            to="/"
            className="flex items-center gap-2 group focus:outline-none focus-visible:ring-1 focus-visible:ring-[#DC143C] rounded-lg py-0.5 min-w-0"
            aria-label="Back to VIZRA Home"
          >
            <VizraLogo size={22} className="shrink-0" />
            <div className="flex flex-col min-w-0 leading-tight">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-display text-[15px] font-semibold tracking-tight text-neutral-950 dark:text-white group-hover:opacity-90 transition-opacity truncate">
                  OMNIA
                </span>
                <span className="text-[9px] font-mono uppercase tracking-wider text-neutral-500 dark:text-zinc-500 shrink-0">
                  VIZRA
                </span>
              </div>
              <span className="text-[10px] font-medium tracking-tight truncate flex items-center gap-1 text-neutral-600 dark:text-zinc-400">
                {isTemporaryChat ? (
                  <>
                    <span className="w-1.5 h-1.5 rounded-full bg-[#DC143C] shrink-0" />
                    <span className="text-rose-700 dark:text-rose-300 truncate">
                      Temp{temporaryRemainingLabel ? ` · ${temporaryRemainingLabel}` : ''}
                    </span>
                  </>
                ) : (
                  <span className="truncate">{activeModelMeta.shortName || activeModelMeta.name}</span>
                )}
              </span>
            </div>
          </Link>
        </div>

        {/* Mobile Right: Essential Actions (System Status, New Chat, Controls Menu, Account) */}
        <div className="flex items-center gap-1.5 shrink-0">
          <SystemStatusIndicator variant="compact" shape="pill" />
          <button
            type="button"
            onClick={onNewChat}
            className="w-10 h-10 rounded-full bg-neutral-100 hover:bg-neutral-200 border border-neutral-200 text-neutral-800 hover:text-neutral-950 dark:bg-[#141418] dark:hover:bg-[#1B1B21] dark:border-[#23232A] hover:border-[#DC143C]/50 flex items-center justify-center dark:text-zinc-100 dark:hover:text-white transition-all active:scale-95 cursor-pointer shrink-0 touch-manipulation focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DC143C]"
            aria-label="Start new chat"
            title="New Chat"
          >
            <Plus size={18} className="text-[#DC143C]" />
          </button>

          <div className="relative">
            <button
              ref={mobileTriggerRef}
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className={`relative w-10 h-10 rounded-full border flex items-center justify-center transition-all active:scale-95 cursor-pointer shrink-0 touch-manipulation focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DC143C] ${
                mobileMenuOpen
                  ? 'bg-neutral-200 border-[#DC143C]/60 text-neutral-950 dark:bg-[#1B1B21] dark:border-[#DC143C]/60 dark:text-white'
                  : 'bg-neutral-100 hover:bg-neutral-200 border-neutral-200 text-neutral-700 hover:text-neutral-950 dark:bg-[#141418] dark:hover:bg-[#1B1B21] dark:border-[#23232A] dark:text-zinc-200 dark:hover:text-white'
              }`}
              aria-haspopup="menu"
              aria-expanded={mobileMenuOpen}
              aria-label="Open workspace menu and controls"
              title="Workspace Controls"
            >
              {mobileMenuOpen ? <X size={17} /> : <MoreVertical size={17} />}
              {isTemporaryChat && !mobileMenuOpen && (
                <span
                  className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#DC143C] ring-2 ring-white dark:ring-[#141418]"
                  aria-hidden="true"
                />
              )}
            </button>

            {mobileMenuOpen && (
              <div
                ref={mobileMenuRef}
                role="menu"
                aria-label="Omnia workspace controls"
                className="fixed right-3 top-[64px] w-[min(19.5rem,calc(100vw-1.5rem))] max-h-[calc(100dvh-5.5rem)] overflow-y-auto rounded-2xl bg-white dark:bg-[#111114] border border-neutral-200 dark:border-[#23232A] shadow-2xl p-3 z-50 text-neutral-950 dark:text-white space-y-3"
              >
                {/* Live System Status */}
                <SystemStatusIndicator variant="row" />

                {/* Section 1: Model Switcher */}
                <div className="space-y-1">
                  <div className="px-1.5 text-[10px] font-mono uppercase tracking-wider text-neutral-500 dark:text-zinc-500">
                    Active Model
                  </div>
                  <div className="space-y-1">
                    {mobileModelOptions.map((option) => {
                      const isActive = option.id === currentModel;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          role="menuitemradio"
                          aria-checked={isActive}
                          onClick={() => {
                            onSelectModel(option.id, option.provider);
                            setMobileMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-left text-xs transition-colors cursor-pointer touch-manipulation ${
                            isActive
                              ? 'bg-[#DC143C]/10 dark:bg-[#DC143C]/15 border border-[#DC143C]/40 text-neutral-950 dark:text-white'
                              : 'bg-transparent hover:bg-neutral-100 dark:hover:bg-white/[0.05] border border-transparent text-neutral-700 dark:text-zinc-300'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-medium truncate">{option.name}</span>
                            <span className="text-[10px] font-mono text-neutral-500 dark:text-zinc-400 shrink-0">
                              {option.tag}
                            </span>
                          </div>
                          {isActive && <Check size={14} className="text-[#DC143C] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Section 2: Plans & Credits */}
                <div className="pt-2.5 border-t border-neutral-200 dark:border-white/[0.07] space-y-2">
                  <Link
                    to="/pricing"
                    role="menuitem"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full h-10 px-3 rounded-xl bg-neutral-100 hover:bg-[#DC143C]/10 dark:bg-[#141418] dark:hover:bg-[#DC143C]/15 border border-neutral-200 dark:border-[#23232A] hover:border-[#DC143C]/50 flex items-center justify-between text-xs font-medium text-neutral-900 dark:text-zinc-100 transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <Sparkles size={14} className="text-[#DC143C]" />
                      <span className="font-display font-semibold">Plans & Upgrade</span>
                    </span>
                    <ArrowUpRight size={14} className="text-neutral-500 dark:text-zinc-400" />
                  </Link>
                  <CreditUsageIndicator variant="sidebar" />
                </div>

                {/* Section 3: Chat Controls & Preferences */}
                <div className="pt-2.5 border-t border-neutral-200 dark:border-white/[0.07] space-y-1">
                  <div className="px-1.5 text-[10px] font-mono uppercase tracking-wider text-neutral-500 dark:text-zinc-500">
                    Controls
                  </div>

                  {onToggleTemporaryChat && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => runMobileAction(onToggleTemporaryChat)}
                      className={`w-full h-10 px-2.5 rounded-xl flex items-center justify-between text-xs font-medium transition-colors cursor-pointer touch-manipulation ${
                        isTemporaryChat
                          ? 'bg-[#DC143C] text-white'
                          : 'hover:bg-neutral-100 dark:hover:bg-white/[0.05] text-neutral-800 dark:text-zinc-200'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <EyeOff size={14} className={isTemporaryChat ? 'text-white' : 'text-[#DC143C]'} />
                        <span>{isTemporaryChat ? 'Exit Temporary Chat' : 'Temporary Chat'}</span>
                      </span>
                      {isTemporaryChat && temporaryRemainingLabel && (
                        <span className="text-[10px] font-mono tabular-nums opacity-90">
                          {temporaryRemainingLabel}
                        </span>
                      )}
                    </button>
                  )}

                  {onOpenCommandPalette && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => runMobileAction(onOpenCommandPalette)}
                      className="w-full h-10 px-2.5 rounded-xl hover:bg-neutral-100 dark:hover:bg-white/[0.05] flex items-center justify-between text-xs font-medium text-neutral-800 dark:text-zinc-200 transition-colors cursor-pointer touch-manipulation"
                    >
                      <span className="flex items-center gap-2">
                        <Search size={14} className="text-neutral-500 dark:text-zinc-400" />
                        <span>Command Palette</span>
                      </span>
                      <kbd className="px-1.5 py-0.5 text-[10px] font-mono text-neutral-600 dark:text-zinc-400 bg-neutral-100 dark:bg-[#0A0A0C] border border-neutral-200 dark:border-[#23232A] rounded">
                        {modKey}K
                      </kbd>
                    </button>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => runMobileAction(onOpenSettings)}
                    className="w-full h-10 px-2.5 rounded-xl hover:bg-neutral-100 dark:hover:bg-white/[0.05] flex items-center gap-2 text-xs font-medium text-neutral-800 dark:text-zinc-200 transition-colors cursor-pointer touch-manipulation"
                  >
                    <Settings size={14} className="text-neutral-500 dark:text-zinc-400" />
                    <span>Preferences & Memory</span>
                  </button>

                  <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-neutral-50 dark:bg-white/[0.02] border border-neutral-200 dark:border-white/[0.05]">
                    <span className="text-xs text-neutral-700 dark:text-zinc-300">Appearance</span>
                    <LiquidGlassToggle size="sm" />
                  </div>
                </div>

                {/* Section 4: Studio Tools */}
                {hasStudioTools && (
                  <div className="pt-2.5 border-t border-neutral-200 dark:border-white/[0.07] space-y-1.5">
                    <div className="px-1.5 text-[10px] font-mono uppercase tracking-wider text-neutral-500 dark:text-zinc-500">
                      Studio Tools
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {onOpenCreateHub && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => runMobileAction(onOpenCreateHub)}
                          className="h-9 px-2.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 dark:bg-[#141418] dark:hover:bg-[#1B1B21] border border-neutral-200 dark:border-[#23232A] flex items-center gap-1.5 text-xs font-medium text-neutral-800 dark:text-zinc-200 transition-colors cursor-pointer touch-manipulation"
                        >
                          <Sparkles size={13} className="text-[#DC143C] shrink-0" />
                          <span className="truncate">Create Hub</span>
                        </button>
                      )}
                      {onOpenScienceHub && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => runMobileAction(onOpenScienceHub)}
                          className="h-9 px-2.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 dark:bg-[#141418] dark:hover:bg-[#1B1B21] border border-neutral-200 dark:border-[#23232A] flex items-center gap-1.5 text-xs font-medium text-neutral-800 dark:text-zinc-200 transition-colors cursor-pointer touch-manipulation"
                        >
                          <Atom size={13} className="text-[#DC143C] shrink-0" />
                          <span className="truncate">Science</span>
                        </button>
                      )}
                      {onOpenKnowledgeBase && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => runMobileAction(onOpenKnowledgeBase)}
                          className="h-9 px-2.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 dark:bg-[#141418] dark:hover:bg-[#1B1B21] border border-neutral-200 dark:border-[#23232A] flex items-center gap-1.5 text-xs font-medium text-neutral-800 dark:text-zinc-200 transition-colors cursor-pointer touch-manipulation"
                        >
                          <Database size={13} className="text-[#DC143C] shrink-0" />
                          <span className="truncate">Knowledge</span>
                        </button>
                      )}
                      {onOpenMusicStudio && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => runMobileAction(onOpenMusicStudio)}
                          className="h-9 px-2.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 dark:bg-[#141418] dark:hover:bg-[#1B1B21] border border-neutral-200 dark:border-[#23232A] flex items-center gap-1.5 text-xs font-medium text-neutral-800 dark:text-zinc-200 transition-colors cursor-pointer touch-manipulation"
                        >
                          <Music size={13} className="text-[#DC143C] shrink-0" />
                          <span className="truncate">Music</span>
                        </button>
                      )}
                      {onOpenLiveVoice && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => runMobileAction(onOpenLiveVoice)}
                          className="h-9 px-2.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 dark:bg-[#141418] dark:hover:bg-[#1B1B21] border border-neutral-200 dark:border-[#23232A] flex items-center gap-1.5 text-xs font-medium text-neutral-800 dark:text-zinc-200 transition-colors cursor-pointer touch-manipulation"
                        >
                          <Radio size={13} className="text-[#DC143C] shrink-0" />
                          <span className="truncate">Voice</span>
                        </button>
                      )}
                      {onOpenEngageAdmin && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => runMobileAction(onOpenEngageAdmin)}
                          className="h-9 px-2.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 dark:bg-[#141418] dark:hover:bg-[#1B1B21] border border-neutral-200 dark:border-[#23232A] flex items-center gap-1.5 text-xs font-medium text-neutral-800 dark:text-zinc-200 transition-colors cursor-pointer touch-manipulation"
                        >
                          <BarChart3 size={13} className="text-[#DC143C] shrink-0" />
                          <span className="truncate">Engage</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <UserMenu />
        </div>
      </div>

      {/* ===================================================================== */}
      {/* TABLET & DESKTOP HEADER (>= 768px): Overflow-free from 768px to 1920px */}
      {/* ===================================================================== */}
      <div className="hidden md:flex items-center justify-between gap-2 w-full min-w-0">
        {/* Left: Circular Sidebar Toggle, Vizra Brand & Plans Link */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="w-9 h-9 lg:w-10 lg:h-10 rounded-full bg-neutral-100 hover:bg-neutral-200 dark:bg-[#141418] dark:hover:bg-[#1B1B21] border border-neutral-200 dark:border-[#23232A] hover:border-[#DC143C]/45 flex items-center justify-center text-neutral-700 hover:text-neutral-950 dark:text-zinc-200 dark:hover:text-white transition-all active:scale-95 cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DC143C]"
            aria-label="Toggle Conversation Sidebar"
            title="Toggle Sidebar"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <line x1="5" y1="9" x2="19" y2="9" />
              <line x1="5" y1="15" x2="15" y2="15" />
            </svg>
          </button>

          <Link
            to="/"
            className="flex items-center gap-2 group focus:outline-none focus-visible:ring-1 focus-visible:ring-[#DC143C] rounded-lg py-1 shrink-0"
            aria-label="Back to VIZRA Home"
          >
            <VizraLogo size={22} />
            <span className="font-display text-base font-semibold tracking-tight text-neutral-950 dark:text-white group-hover:opacity-90 transition-opacity whitespace-nowrap">
              OMNIA
            </span>
            <span className="hidden 2xl:inline text-[10px] font-mono uppercase tracking-wider text-neutral-500 dark:text-zinc-500 whitespace-nowrap">
              VIZRA
            </span>
          </Link>

          <div className="hidden 2xl:block h-4 w-px bg-neutral-200 dark:bg-[#23232A] shrink-0" />

          <div className="hidden 2xl:flex items-center gap-2 min-w-0">
            <span className="text-xs font-medium text-neutral-700 dark:text-zinc-300 tracking-tight truncate whitespace-nowrap max-w-[140px]">
              {isTemporaryChat
                ? 'Temporary Chat'
                : conversationTitle || 'Omnia Studio'}
            </span>
            {isTemporaryChat && temporaryRemainingLabel && (
              <span className="inline-flex items-center gap-1 text-[11px] font-mono tabular-nums text-rose-700 dark:text-rose-300 shrink-0 whitespace-nowrap">
                <Clock size={11} className="text-[#DC143C]" />
                <span>{temporaryRemainingLabel}</span>
              </span>
            )}
          </div>

          {/* Real VIZRA Plans / Upgrade Entry Point */}
          <Link
            to="/pricing"
            aria-label="View Vizra Plans"
            className="h-9 px-2.5 rounded-full bg-neutral-100 hover:bg-[#DC143C]/10 dark:bg-[#141418] dark:hover:bg-[#DC143C]/14 border border-neutral-200 dark:border-[#23232A] hover:border-[#DC143C]/50 inline-flex items-center gap-1.5 text-xs font-medium text-neutral-800 hover:text-neutral-950 dark:text-zinc-200 dark:hover:text-white transition-all active:scale-95 whitespace-nowrap shrink-0"
          >
            <Sparkles size={13} className="text-[#DC143C] shrink-0" />
            <span className="font-display font-semibold tracking-wide">Plans</span>
          </Link>
        </div>

        {/* Center: Model Selector, Capabilities, Create Hub & Consolidated Studio Hubs Switcher */}
        <div className="hidden xl:flex items-center gap-1.5 2xl:gap-2 min-w-0 shrink-0">
          <ModelSelector
            currentModel={currentModel}
            currentProvider={currentProvider}
            onSelectModel={onSelectModel}
          />
          <CapabilitiesMenu />

          {onOpenCreateHub && (
            <Tooltip
              label="Create Hub"
              text="Launch guided creative workflows across 8 disciplines including video scripts, storyboards, and 10-stage projects."
              position="bottom"
            >
              <button
                type="button"
                onClick={onOpenCreateHub}
                className="flex items-center gap-1.5 h-8 px-2.5 rounded-full bg-neutral-100 hover:bg-neutral-200 border border-neutral-200 text-neutral-800 hover:text-neutral-950 dark:bg-[#141418] dark:hover:bg-[#1B1B21] dark:border-[#23232A] hover:border-[#DC143C]/40 text-xs font-medium dark:text-zinc-200 dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
                aria-label="Open Create Hub"
              >
                <Sparkles size={13} className="text-[#DC143C] shrink-0" />
                <span className="whitespace-nowrap">Create Hub</span>
              </button>
            </Tooltip>
          )}

          {/* Consolidated Studio Hubs Mode Switcher (Science, Knowledge, Music, Voice, Engage) */}
          {(onOpenScienceHub ||
            onOpenKnowledgeBase ||
            onOpenMusicStudio ||
            onOpenLiveVoice ||
            onOpenEngageAdmin) && (
            <div className="relative shrink-0" ref={studioHubsRef}>
              <button
                type="button"
                onClick={() => setStudioHubsOpen((prev) => !prev)}
                aria-expanded={studioHubsOpen}
                aria-haspopup="menu"
                aria-label="Open Studio Hubs switcher"
                className="flex items-center gap-1.5 h-8 px-2.5 rounded-full bg-neutral-100 hover:bg-neutral-200 border border-neutral-200 text-neutral-800 hover:text-neutral-950 dark:bg-[#141418] dark:hover:bg-[#1B1B21] dark:border-[#23232A] hover:border-[#DC143C]/40 text-xs font-medium dark:text-zinc-200 dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DC143C]"
              >
                <Layers size={13} className="text-[#DC143C] shrink-0" />
                <span className="whitespace-nowrap">Studio Hubs</span>
                <ChevronDown
                  size={12}
                  className={`text-neutral-500 dark:text-zinc-400 shrink-0 transition-transform duration-150 ${
                    studioHubsOpen ? 'rotate-180 text-[#DC143C]' : ''
                  }`}
                />
              </button>

              {studioHubsOpen && (
                <div
                  role="menu"
                  aria-label="Specialized Studio Hubs"
                  className="absolute left-0 top-full mt-2 w-72 rounded-xl bg-white dark:bg-[#111114] border border-neutral-200 dark:border-[#23232A] shadow-2xl p-1.5 z-50 space-y-0.5"
                >
                  <div className="px-2.5 py-1.5 text-[10px] font-mono uppercase tracking-wider text-neutral-500 dark:text-zinc-400 border-b border-neutral-200 dark:border-white/[0.06] mb-1 flex items-center justify-between">
                    <span>Omnia Studio Hubs</span>
                    <span className="text-[#EB3B2D]">5 Engines</span>
                  </div>

                  {onOpenScienceHub && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setStudioHubsOpen(false);
                        onOpenScienceHub();
                      }}
                      className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-white/[0.06] flex items-start gap-2.5 transition-colors cursor-pointer"
                    >
                      <Atom size={14} className="text-[#DC143C] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-neutral-950 dark:text-white block">
                          Science Hub
                        </span>
                        <span className="text-[11px] text-neutral-600 dark:text-zinc-400 block leading-snug">
                          AlphaFold 3D structures, PubChem &amp; PubMed research
                        </span>
                      </div>
                    </button>
                  )}

                  {onOpenKnowledgeBase && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setStudioHubsOpen(false);
                        onOpenKnowledgeBase();
                      }}
                      className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-white/[0.06] flex items-start gap-2.5 transition-colors cursor-pointer"
                    >
                      <Database size={14} className="text-[#DC143C] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-neutral-950 dark:text-white block">
                          Knowledge Base
                        </span>
                        <span className="text-[11px] text-neutral-600 dark:text-zinc-400 block leading-snug">
                          Verified documents, project specs &amp; grounded citations
                        </span>
                      </div>
                    </button>
                  )}

                  {onOpenMusicStudio && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setStudioHubsOpen(false);
                        onOpenMusicStudio();
                      }}
                      className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-white/[0.06] flex items-start gap-2.5 transition-colors cursor-pointer"
                    >
                      <Music size={14} className="text-[#DC143C] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-neutral-950 dark:text-white block">
                          AI Music Studio
                        </span>
                        <span className="text-[11px] text-neutral-600 dark:text-zinc-400 block leading-snug">
                          Instrumental soundtracks &amp; Omnia Audio synthesis
                        </span>
                      </div>
                    </button>
                  )}

                  {onOpenLiveVoice && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setStudioHubsOpen(false);
                        onOpenLiveVoice();
                      }}
                      className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-white/[0.06] flex items-start gap-2.5 transition-colors cursor-pointer"
                    >
                      <Radio size={14} className="text-[#DC143C] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-neutral-950 dark:text-white block">
                          Live Voice Studio
                        </span>
                        <span className="text-[11px] text-neutral-600 dark:text-zinc-400 block leading-snug">
                          Real-time voice conversation &amp; creative direction
                        </span>
                      </div>
                    </button>
                  )}

                  {onOpenEngageAdmin && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setStudioHubsOpen(false);
                        onOpenEngageAdmin();
                      }}
                      className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-white/[0.06] flex items-start gap-2.5 transition-colors cursor-pointer"
                    >
                      <BarChart3 size={14} className="text-[#DC143C] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-neutral-950 dark:text-white block">
                          Vizra Engage Studio
                        </span>
                        <span className="text-[11px] text-neutral-600 dark:text-zinc-400 block leading-snug">
                          Interactive learning cards &amp; creative tips
                        </span>
                      </div>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Actions (Responsive priority prevents clipping at 768px-1920px including 1280px) */}
        <div className="flex items-center gap-1 lg:gap-1.5 2xl:gap-2 shrink-0">
          <div className="hidden 2xl:flex">
            <StudioPresenceIndicator variant="header" />
          </div>
          <SystemStatusIndicator shape="pill" labelClassName="hidden 2xl:inline" />
          <div className="hidden 2xl:block">
            <CreditUsageIndicator variant="header" />
          </div>

          {/* Model Selector on Medium/Compact Desktop Screens (< 1280px) */}
          <div className="block xl:hidden">
            <ModelSelector
              currentModel={currentModel}
              currentProvider={currentProvider}
              onSelectModel={onSelectModel}
            />
          </div>

          {onToggleWideCanvas && (
            <div className="hidden 2xl:flex">
              <Tooltip
                label={isWideCanvas ? 'Standard Width' : 'Wide View'}
                text="Switch between focused reading width and expanded desktop canvas width."
                position="bottom"
                align="end"
              >
                <button
                  type="button"
                  onClick={onToggleWideCanvas}
                  aria-label={isWideCanvas ? 'Switch to standard chat width' : 'Switch to wide chat view'}
                  className="flex w-9 h-9 rounded-full bg-neutral-100 hover:bg-neutral-200 dark:bg-[#141418] dark:hover:bg-[#1B1B21] border border-neutral-200 dark:border-[#23232A] hover:border-[#DC143C]/40 items-center justify-center text-neutral-600 hover:text-neutral-950 dark:text-zinc-400 dark:hover:text-white transition-all active:scale-95 cursor-pointer"
                >
                  {isWideCanvas ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
                </button>
              </Tooltip>
            </div>
          )}

          {onOpenCommandPalette && (
            <div className="hidden xl:flex">
              <Tooltip
                label="Command Palette"
                shortcut={`${modKey}K`}
                text="Quickly search and launch any creative tool, mode, or workspace command from one place."
                position="bottom"
                align="end"
              >
                <button
                  type="button"
                  onClick={onOpenCommandPalette}
                  className="flex items-center gap-1.5 h-9 px-2.5 rounded-full bg-neutral-100 hover:bg-neutral-200 dark:bg-[#141418] dark:hover:bg-[#1B1B21] border border-neutral-200 dark:border-[#23232A] hover:border-[#DC143C]/40 text-xs font-medium text-neutral-700 hover:text-neutral-950 dark:text-zinc-300 dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                  aria-label="Command Palette"
                >
                  <Search size={13} className="text-neutral-500 dark:text-zinc-400" />
                  <span className="hidden 2xl:inline">Commands</span>
                  <kbd className="px-1.5 py-0.5 text-[10px] font-mono text-neutral-600 dark:text-zinc-400 bg-white dark:bg-[#0A0A0C] border border-neutral-200 dark:border-[#23232A] rounded">
                    {modKey}K
                  </kbd>
                </button>
              </Tooltip>
            </div>
          )}

          {/* Temporary Chat Toggle */}
          {onToggleTemporaryChat && (
            <Tooltip
              label={isTemporaryChat ? 'Exit Temporary Chat' : 'Temporary Chat'}
              text={
                isTemporaryChat
                  ? 'End and immediately wipe this ephemeral session from memory.'
                  : 'Start an ephemeral chat not saved to your history or learning logs.'
              }
              position="bottom"
              align="end"
            >
              <button
                type="button"
                onClick={onToggleTemporaryChat}
                className={`h-9 px-2.5 rounded-full border text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  isTemporaryChat
                    ? 'bg-[#DC143C] text-white border-[#DC143C] hover:bg-[#B01030]'
                    : 'bg-neutral-100 hover:bg-neutral-200 border-neutral-200 text-neutral-700 hover:text-neutral-950 dark:bg-[#141418] dark:hover:bg-[#1B1B21] dark:border-[#23232A] dark:text-zinc-300 dark:hover:text-white'
                }`}
                aria-label={isTemporaryChat ? 'Exit Temporary Chat' : 'Start Temporary Chat'}
                aria-pressed={isTemporaryChat}
              >
                <EyeOff size={13} className={isTemporaryChat ? 'text-white' : 'text-[#DC143C]'} />
                <span className="hidden xl:inline">
                  {isTemporaryChat ? 'Exit Temp' : 'Temp'}
                </span>
              </button>
            </Tooltip>
          )}

          {/* Circular New Chat Action Button */}
          <Tooltip
            label="New Chat"
            shortcut={`${modKey}N`}
            text="Start a fresh chat session while keeping previous conversations in your history."
            position="bottom"
            align="end"
          >
            <button
              type="button"
              onClick={onNewChat}
              className="w-9 h-9 rounded-full bg-neutral-100 hover:bg-neutral-200 dark:bg-[#141418] dark:hover:bg-[#1B1B21] border border-neutral-200 dark:border-[#23232A] hover:border-[#DC143C]/50 flex items-center justify-center text-neutral-800 hover:text-neutral-950 dark:text-zinc-100 dark:hover:text-white transition-all active:scale-95 cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DC143C]"
              aria-label="Start new chat"
            >
              <Plus size={17} className="text-[#DC143C]" />
            </button>
          </Tooltip>

          {onOpenShortcutsHelp && (
            <div className="hidden 2xl:flex">
              <Tooltip
                label="Keyboard Shortcuts"
                shortcut={`${modKey}/`}
                text="View all keyboard shortcuts to navigate tools and switch modes faster."
                position="bottom"
                align="end"
              >
                <button
                  type="button"
                  onClick={onOpenShortcutsHelp}
                  className="flex w-9 h-9 rounded-full text-neutral-600 hover:text-neutral-950 hover:bg-neutral-100 dark:text-zinc-400 dark:hover:text-white dark:hover:bg-[#1B1B21] items-center justify-center transition-colors cursor-pointer"
                  aria-label="Keyboard Shortcuts"
                >
                  <Keyboard size={16} />
                </button>
              </Tooltip>
            </div>
          )}

          <Tooltip
            label="Preferences & Memory"
            shortcut={`${modKey},`}
            text="Customize Omnia's language, response style, personal memory, and display settings."
            position="bottom"
            align="end"
          >
            <button
              type="button"
              onClick={onOpenSettings}
              className="w-9 h-9 rounded-full text-neutral-600 hover:text-neutral-950 hover:bg-neutral-100 dark:text-zinc-400 dark:hover:text-white dark:hover:bg-[#1B1B21] flex items-center justify-center transition-colors cursor-pointer shrink-0"
              aria-label="Settings"
            >
              <Settings size={16} />
            </button>
          </Tooltip>

          <LiquidGlassToggle size="sm" className="inline-flex shrink-0" />

          <div className="ml-0.5 shrink-0">
            <UserMenu />
          </div>
        </div>
      </div>
    </header>
  );
};


