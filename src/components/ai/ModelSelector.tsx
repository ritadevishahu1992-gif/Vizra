import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  ChevronDown,
  Check,
  Search,
  RefreshCw,
  X,
  Cpu,
  ShieldCheck,
} from 'lucide-react';
import {
  OmniaModel,
  AIProviderId,
  DiscoveredAIModel,
  MultiProviderCatalogResponse,
} from '../../types/ai';
import {
  fetchLiveModelCatalog,
  getCachedModelCatalog,
  subscribeToModelCatalog,
  findModelInCatalog,
  inferProviderFromModelId,
} from '../../services/modelCatalogService';
import { VizraLogo } from '../VizraLogo';

export interface ModelSelectorProps {
  currentModel: OmniaModel;
  currentProvider?: AIProviderId;
  onSelectModel: (model: OmniaModel, provider?: AIProviderId) => void;
  variant?: 'header' | 'composer';
  direction?: 'down' | 'up';
}

export const ProviderGlyph: React.FC<{ provider: AIProviderId; size?: number; className?: string }> = ({
  provider,
  size = 14,
  className = '',
}) => {
  if (provider === 'groq') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className={`shrink-0 ${className}`}
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="9" stroke="#F55036" strokeWidth="2.1" />
        <path
          d="M14.8 9.2A4 4 0 1 0 16 12h-3.5"
          stroke="#F55036"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (provider === 'openrouter') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className={`shrink-0 ${className}`}
        aria-hidden="true"
      >
        <path
          d="M4 12h5l3-5 4 10 3-5h1"
          stroke="#38BDF8"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="12" cy="12" r="9.2" stroke="#38BDF8" strokeOpacity="0.35" strokeWidth="1.5" />
      </svg>
    );
  }

  // Official Omnia / VIZRA emblem for default Omnia engine
  return <VizraLogo size={size} className={`shrink-0 ${className}`} />;
};

function formatCompactModelPillLabel(model: DiscoveredAIModel): string {
  if (model.id === 'openrouter/free') return 'Auto Router (Free)';
  // Strip verbose suffixes like (Free) for the compact composer pill while keeping full name in dropdown
  return model.name.replace(/\s*\(Free\)\s*$/i, '').trim();
}

export const ModelSelector: React.FC<ModelSelectorProps> = ({
  currentModel,
  currentProvider,
  onSelectModel,
  variant = 'header',
  direction = 'down',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [catalog, setCatalog] = useState<MultiProviderCatalogResponse>(() => getCachedModelCatalog());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [providerFilter, setProviderFilter] = useState<'all' | AIProviderId>('all');

  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeToModelCatalog((next) => {
      setCatalog(next);
    });
    fetchLiveModelCatalog(false).catch(() => {});
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      const timer = window.setTimeout(() => {
        searchInputRef.current?.focus();
      }, 40);
      return () => window.clearTimeout(timer);
    } else {
      setSearchQuery('');
    }
  }, [isOpen]);

  const resolvedActiveModel: DiscoveredAIModel = useMemo(() => {
    const found = findModelInCatalog(currentModel, catalog);
    if (found) return found;
    const inferredProvider = currentProvider || inferProviderFromModelId(currentModel);
    const shortLabel =
      currentModel === 'openrouter/free'
        ? 'Auto Router (Free)'
        : currentModel.split('/').pop()?.replace(/:free$/i, '') || currentModel;
    return {
      id: currentModel,
      apiModelId: currentModel,
      name:
        currentModel === 'openrouter/free'
          ? 'OpenRouter Auto Free Router'
          : shortLabel,
      shortName: shortLabel,
      provider: inferredProvider,
      providerLabel:
        inferredProvider === 'groq'
          ? 'Groq'
          : inferredProvider === 'openrouter'
          ? 'OpenRouter'
          : 'Google Gemini',
      description: 'AI model',
      isFree: inferredProvider === 'openrouter' || currentModel.endsWith(':free'),
      badge: inferredProvider === 'openrouter' ? 'FREE' : undefined,
      supportsStreaming: true,
      supportsVision: false,
      supportsWebSearch: inferredProvider === 'gemini',
      providerConfigured: true,
    };
  }, [catalog, currentModel, currentProvider]);

  const handleRefreshCatalog = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      await fetchLiveModelCatalog(true);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleProviderTabClick = (target: 'all' | AIProviderId) => {
    setProviderFilter(target);
    // Requirement: Set "openrouter/free" as the default OpenRouter model when OpenRouter is first selected
    if (target === 'openrouter' && resolvedActiveModel.provider !== 'openrouter') {
      const defaultOrModel = catalog.defaultOpenRouterModelId || 'openrouter/free';
      onSelectModel(defaultOrModel, 'openrouter');
    }
  };

  const filteredProviders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalog.providers
      .filter((section) => section.configured !== false)
      .filter((section) => providerFilter === 'all' || section.provider === providerFilter)
      .map((section) => {
        const matchingModels = section.models.filter((model) => {
          if (!q) return true;
          return (
            model.name.toLowerCase().includes(q) ||
            model.id.toLowerCase().includes(q) ||
            model.providerLabel.toLowerCase().includes(q) ||
            (model.description && model.description.toLowerCase().includes(q))
          );
        });
        return {
          ...section,
          models: matchingModels,
        };
      })
      .filter((section) => section.models.length > 0);
  }, [catalog.providers, providerFilter, searchQuery]);

  const totalVisibleModels = useMemo(
    () => filteredProviders.reduce((sum, sec) => sum + sec.models.length, 0),
    [filteredProviders]
  );

  const isComposerVariant = variant === 'composer';
  const popoverPositionClasses =
    direction === 'up'
      ? 'bottom-full mb-2.5 left-0 origin-bottom-left'
      : 'top-full mt-2 left-0 origin-top-left';

  return (
    <div className="relative shrink-0" ref={dropdownRef}>
      {isComposerVariant ? (
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-label={`Selected AI model: ${resolvedActiveModel.name}. Click to switch model`}
          data-testid="composer-model-selector-trigger"
          className={`h-8 px-3 rounded-full border text-xs font-medium flex items-center gap-2 transition-all cursor-pointer select-none whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#DC143C] ${
            isOpen
              ? 'bg-neutral-200 border-neutral-400 text-neutral-950 dark:bg-[#22222A] dark:border-white/20 dark:text-white shadow-sm dark:shadow-[0_4px_16px_rgba(0,0,0,0.45)]'
              : 'bg-neutral-100 hover:bg-neutral-200/80 border-neutral-300 hover:border-neutral-400 text-neutral-900 dark:bg-[#1A1A21] dark:hover:bg-[#22222A] dark:border-white/[0.1] dark:hover:border-white/[0.18] dark:text-zinc-100'
          }`}
        >
          <ProviderGlyph provider={resolvedActiveModel.provider} size={13} />
          <span className="font-medium tracking-tight max-w-[148px] sm:max-w-[190px] truncate">
            {formatCompactModelPillLabel(resolvedActiveModel)}
          </span>
          {resolvedActiveModel.isFree && (
            <span className="px-1.5 py-0.2 rounded bg-emerald-500/15 border border-emerald-500/35 text-[9px] font-mono font-semibold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider">
              FREE
            </span>
          )}
          <ChevronDown
            size={12}
            className={`text-neutral-500 dark:text-zinc-400 shrink-0 transition-transform duration-150 ${
              isOpen ? 'rotate-180 text-neutral-950 dark:text-white' : ''
            }`}
          />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-label={`Selected AI model: ${resolvedActiveModel.name}. Click to switch model`}
          data-testid="header-model-selector-trigger"
          className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-neutral-100 hover:bg-neutral-200/80 border border-neutral-300 hover:border-[#DC143C]/45 text-neutral-900 dark:bg-[#141418] dark:hover:bg-[#1B1B21] dark:border-[#23232A] dark:hover:border-[#DC143C]/45 dark:text-white text-xs font-medium transition-colors cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DC143C] whitespace-nowrap shrink-0"
        >
          <ProviderGlyph provider={resolvedActiveModel.provider} size={13} />
          <span className="whitespace-nowrap max-w-[135px] lg:max-w-[165px] truncate">{resolvedActiveModel.name}</span>
          {resolvedActiveModel.isFree && (
            <span className="px-1.5 py-0.2 rounded bg-emerald-500/15 border border-emerald-500/35 text-[9px] font-mono font-semibold text-emerald-700 dark:text-emerald-300 uppercase">
              FREE
            </span>
          )}
          <ChevronDown
            size={13}
            className={`text-neutral-500 dark:text-zinc-400 shrink-0 transition-transform duration-150 ${
              isOpen ? 'rotate-180 text-[#DC143C]' : ''
            }`}
          />
        </button>
      )}

      {isOpen && (
        <div
          role="listbox"
          aria-label="Multi-Provider AI Model Selector"
          className={`absolute ${popoverPositionClasses} w-[min(24rem,calc(100vw-1.75rem))] sm:w-[25.5rem] rounded-2xl bg-white/98 dark:bg-[#111115]/98 backdrop-blur-xl border border-neutral-200 dark:border-white/[0.1] shadow-[0_24px_64px_rgba(17,17,20,0.18)] dark:shadow-[0_24px_64px_rgba(0,0,0,0.85)] z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150`}
        >
          {/* Top Search & Live Refresh Bar */}
          <div className="p-2.5 border-b border-neutral-200 dark:border-white/[0.07] bg-neutral-50 dark:bg-[#15151B]">
            <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#0B0B0E] border border-neutral-300 dark:border-white/[0.08] focus-within:border-[#DC143C]/60 transition-colors">
              <Search size={13} className="text-neutral-500 dark:text-zinc-400 shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search models by name or ID (e.g. llama, qwen, :free)…"
                aria-label="Search models by name or ID"
                data-testid="model-selector-search-input"
                className="w-full bg-transparent text-xs text-neutral-950 dark:text-zinc-100 placeholder-neutral-500 dark:placeholder-zinc-500 focus:outline-none font-sans"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear model search"
                  className="text-neutral-500 hover:text-neutral-950 dark:text-zinc-500 dark:hover:text-white p-0.5 cursor-pointer"
                >
                  <X size={12} />
                </button>
              )}
              <button
                type="button"
                onClick={handleRefreshCatalog}
                title="Refresh live models from Groq & OpenRouter"
                aria-label="Refresh live model list"
                className="text-neutral-500 hover:text-neutral-950 dark:text-zinc-400 dark:hover:text-white p-1 rounded-lg hover:bg-neutral-200/70 dark:hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
              >
                <RefreshCw size={12} className={isRefreshing ? 'animate-spin text-[#DC143C]' : ''} />
              </button>
            </div>

            {/* Provider Quick Filter Tabs */}
            <div className="mt-2 flex items-center gap-1 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => handleProviderTabClick('all')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  providerFilter === 'all'
                    ? 'bg-neutral-950 text-white dark:bg-white dark:text-black font-semibold'
                    : 'bg-neutral-200/70 hover:bg-neutral-300/70 text-neutral-700 hover:text-neutral-950 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] dark:text-zinc-400 dark:hover:text-white'
                }`}
              >
                All Providers
              </button>
              <button
                type="button"
                onClick={() => handleProviderTabClick('gemini')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  providerFilter === 'gemini'
                    ? 'bg-[#DC143C]/15 border border-[#DC143C]/45 text-neutral-950 dark:bg-[#DC143C]/20 dark:border-[#DC143C]/50 dark:text-white'
                    : 'bg-neutral-200/70 hover:bg-neutral-300/70 text-neutral-700 hover:text-neutral-950 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] dark:text-zinc-400 dark:hover:text-white'
                }`}
              >
                <ProviderGlyph provider="gemini" size={11} />
                <span>Omnia Core</span>
              </button>
              <button
                type="button"
                onClick={() => handleProviderTabClick('groq')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  providerFilter === 'groq'
                    ? 'bg-orange-500/15 border border-orange-500/45 text-neutral-950 dark:bg-orange-500/20 dark:border-orange-500/50 dark:text-white'
                    : 'bg-neutral-200/70 hover:bg-neutral-300/70 text-neutral-700 hover:text-neutral-950 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] dark:text-zinc-400 dark:hover:text-white'
                }`}
              >
                <ProviderGlyph provider="groq" size={11} />
                <span>Groq</span>
              </button>
              <button
                type="button"
                onClick={() => handleProviderTabClick('openrouter')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  providerFilter === 'openrouter'
                    ? 'bg-sky-500/15 border border-sky-500/45 text-neutral-950 dark:bg-sky-500/20 dark:border-sky-500/50 dark:text-white'
                    : 'bg-neutral-200/70 hover:bg-neutral-300/70 text-neutral-700 hover:text-neutral-950 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] dark:text-zinc-400 dark:hover:text-white'
                }`}
              >
                <ProviderGlyph provider="openrouter" size={11} />
                <span>OpenRouter Free</span>
              </button>
            </div>
          </div>

          {/* Grouped Provider Sections */}
          <div className="max-h-[21rem] overflow-y-auto p-2 space-y-3 divide-y divide-neutral-200 dark:divide-white/[0.05]">
            {filteredProviders.length === 0 ? (
              <div
                className="py-8 px-4 text-center space-y-2"
                data-testid="model-selector-empty-state"
              >
                <Cpu size={20} className="mx-auto text-neutral-400 dark:text-zinc-500" />
                <div className="text-xs font-medium text-neutral-800 dark:text-zinc-300">
                  No models match &ldquo;{searchQuery}&rdquo;
                </div>
                <p className="text-[11px] text-neutral-500 dark:text-zinc-500">
                  Try searching by model family (Llama, Qwen, DeepSeek, Gemma, Omnia) or clear the filter.
                </p>
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setProviderFilter('all');
                    }}
                    className="mt-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-neutral-200 hover:bg-neutral-300 text-neutral-800 dark:bg-white/[0.06] dark:hover:bg-white/[0.1] text-[11px] dark:text-zinc-200 cursor-pointer"
                  >
                    Reset search
                  </button>
                )}
              </div>
            ) : (
              filteredProviders.map((section, idx) => (
                <div key={section.provider} className={idx > 0 ? 'pt-2.5' : ''}>
                  <div className="px-2.5 pb-1.5 flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-neutral-500 dark:text-zinc-400">
                    <span className="flex items-center gap-1.5 font-semibold text-neutral-800 dark:text-zinc-300">
                      <ProviderGlyph provider={section.provider} size={12} />
                      <span>{section.provider === 'gemini' ? 'Omnia Core' : section.label}</span>
                    </span>
                    <span className="text-neutral-500 dark:text-zinc-500">
                      {section.models.length} {section.models.length === 1 ? 'model' : 'models'}
                    </span>
                  </div>

                  <div className="space-y-0.5">
                    {section.models.map((model) => {
                      const isSelected = model.id === currentModel;
                      return (
                        <button
                          key={`${section.provider}:${model.id}`}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => {
                            onSelectModel(model.id, model.provider);
                            setIsOpen(false);
                          }}
                          className={`w-full text-left px-2.5 py-2 rounded-xl transition-all flex items-start justify-between gap-2.5 group cursor-pointer ${
                            isSelected
                              ? 'bg-neutral-100 border border-neutral-300 text-neutral-950 dark:bg-white/[0.09] dark:border-white/[0.14] dark:text-white shadow-sm'
                              : 'hover:bg-neutral-100/70 dark:hover:bg-white/[0.05] border border-transparent text-neutral-700 dark:text-zinc-300'
                          }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0 flex-1">
                            <div className="mt-0.5 p-1.5 rounded-lg bg-neutral-100 dark:bg-[#18181F] border border-neutral-200 dark:border-white/[0.06] shrink-0">
                              <ProviderGlyph provider={model.provider} size={13} />
                            </div>
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-semibold text-neutral-950 dark:text-white truncate max-w-[195px]">
                                  {model.name}
                                </span>
                                {model.isFree && (
                                  <span className="px-1.5 py-0.2 rounded bg-emerald-500/15 border border-emerald-500/35 text-[9px] font-mono font-semibold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider shrink-0">
                                    FREE
                                  </span>
                                )}
                                {model.badge && !model.isFree && (
                                  <span className="px-1.5 py-0.2 rounded bg-neutral-100 border border-neutral-200 text-neutral-700 dark:bg-white/[0.06] dark:border-white/[0.08] text-[9px] font-mono dark:text-zinc-300 shrink-0">
                                    {model.badge}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 text-[10px] font-mono text-neutral-500 dark:text-zinc-400 truncate">
                                <span className="text-neutral-600 dark:text-zinc-400">{model.providerLabel}</span>
                                <span className="text-neutral-400 dark:text-zinc-600">·</span>
                                <span className="text-neutral-500 dark:text-zinc-400 truncate">{model.id}</span>
                              </div>
                            </div>
                          </div>

                          {isSelected && (
                            <Check size={14} className="text-[#EB3B2D] shrink-0 mt-1.5" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Automatic Failover Status Footer */}
          <div className="px-3 py-2 border-t border-neutral-200 dark:border-white/[0.07] bg-neutral-50 dark:bg-[#0D0D11] flex items-center justify-between gap-2 text-[10px] text-neutral-600 dark:text-zinc-400">
            <span className="flex items-center gap-1.5 truncate">
              <ShieldCheck size={12} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="truncate">Omnia Gateway · Automatic multi-model failover active</span>
            </span>
            <span className="font-mono text-neutral-500 shrink-0">{totalVisibleModels} listed</span>
          </div>
        </div>
      )}
    </div>
  );
};
