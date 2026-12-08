import React, { useState, useRef, useEffect, useCallback } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Plus,
  Mic,
  MicOff,
  Sparkles,
  Music,
  Radio,
  Paperclip,
  Globe,
  FilePenLine,
  X,
  Check,
  ChevronDown,
} from 'lucide-react';
import {
  Attachment,
  AIMode,
  Integration,
  OmniaModel,
  AIProviderId,
  ReasoningEffortLevel,
} from '../../types/ai';
import { IntegrationMenu } from './IntegrationMenu';
import { ModeSelector } from './ModeSelector';
import { ModelSelector } from './ModelSelector';
import { Tooltip } from '../ui/Tooltip';
import {
  AIComposerShell,
  ComposerFileChip,
  ComposerModelIcon,
  DEFAULT_COMPOSER_MODELS,
  useComposerSound,
  type ComposerFile,
} from '@/components/ui/ai-composer';
import {
  isSystemAudioMuted,
  subscribeSystemAudioMute,
} from '../../utils/uiSoundCues';

const ACTIVE_MODE_LABELS: Partial<Record<AIMode, string>> = {
  research: 'Web Search Grounding',
  create: 'Structured Drafting Mode',
  think: 'Deep Reasoning Mode',
  code: 'Code Engineering Mode',
  science: 'Omnia Science Mode',
  analyze: 'File & Data Analysis',
};

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10MB matching backend & IntegrationMenu
const QUICK_UPLOAD_ACCEPT =
  '.pdf,.txt,.md,.csv,.tsv,.json,.ts,.tsx,.js,.jsx,.py,.html,.css,image/png,image/jpeg,image/webp,audio/*';

function mapAttachmentToComposerFile(att: Attachment): ComposerFile {
  const kind: ComposerFile['kind'] =
    att.type === 'image' ? 'image' : att.type === 'pdf' ? 'pdf' : 'doc';
  return {
    id: att.id,
    name: att.name,
    size: 0,
    kind,
  };
}

interface PromptComposerProps {
  onSendMessage: (text: string, attachments: Attachment[]) => void;
  isStreaming: boolean;
  onStopStreaming: () => void;
  currentMode: AIMode;
  onSelectMode: (mode: AIMode) => void;
  currentModel?: OmniaModel;
  currentProvider?: AIProviderId;
  onSelectModel?: (model: OmniaModel, provider?: AIProviderId) => void;
  reasoningEffort?: ReasoningEffortLevel;
  onSelectReasoningEffort?: (effort: ReasoningEffortLevel) => void;
  initialPrompt?: string;
  onClearInitialPrompt?: () => void;
  onOpenCreationTools?: () => void;
  onCreateImage?: (prompt: string, aspectRatio?: '16:9' | '1:1' | '9:16') => void;
  onRequestConnectIntegration?: (integration: Integration) => void;
  onOpenMusicStudio?: () => void;
  onOpenLiveVoice?: () => void;
  onOpenScienceHub?: () => void;
  onOpenKnowledgeBase?: () => void;
  isTemporaryChat?: boolean;
  maxWidthClass?: string;
}

export const PromptComposer: React.FC<PromptComposerProps> = ({
  onSendMessage,
  isStreaming,
  onStopStreaming,
  currentMode,
  onSelectMode,
  currentModel = 'omnia-1.0',
  currentProvider = 'gemini',
  onSelectModel,
  reasoningEffort = 'medium',
  onSelectReasoningEffort,
  initialPrompt,
  onClearInitialPrompt,
  onOpenCreationTools,
  onCreateImage,
  onRequestConnectIntegration,
  onOpenMusicStudio,
  onOpenLiveVoice,
  onOpenScienceHub,
  onOpenKnowledgeBase,
  isTemporaryChat = false,
  maxWidthClass = 'max-w-3xl',
}) => {
  const [text, setText] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isEffortMenuOpen, setIsEffortMenuOpen] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [composerNotice, setComposerNotice] = useState<string | null>(null);
  const [audioMuted, setAudioMuted] = useState<boolean>(() => isSystemAudioMuted());

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const quickFileInputRef = useRef<HTMLInputElement | null>(null);
  const effortMenuRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<any>(null);
  const sendLockRef = useRef<boolean>(false);

  const sfx = useComposerSound(!audioMuted, 0.5);

  useEffect(() => subscribeSystemAudioMute(setAudioMuted), []);

  // Release duplicate-send lock whenever streaming settles
  useEffect(() => {
    if (!isStreaming) {
      sendLockRef.current = false;
    }
  }, [isStreaming]);

  // Close effort menu on outside click or Escape
  useEffect(() => {
    if (!isEffortMenuOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (effortMenuRef.current && !effortMenuRef.current.contains(event.target as Node)) {
        setIsEffortMenuOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsEffortMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [isEffortMenuOpen]);

  // Populate composer when an external prompt suggestion is selected
  useEffect(() => {
    if (initialPrompt) {
      setText(initialPrompt);
      if (onClearInitialPrompt) onClearInitialPrompt();
      textareaRef.current?.focus();
    }
  }, [initialPrompt, onClearInitialPrompt]);

  // Cleanup speech recognition on unmount
  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore cleanup error
      }
    };
  }, []);

  const handleSend = useCallback(() => {
    if (isStreaming) {
      onStopStreaming();
      return;
    }

    if (sendLockRef.current) return;

    const trimmed = text.trim();
    if (!trimmed && attachments.length === 0) return;

    sendLockRef.current = true;
    const outboundPrompt =
      trimmed ||
      `Analyze attached ${attachments.length === 1 ? `file: ${attachments[0].name}` : `${attachments.length} files`}`;

    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
    }

    onSendMessage(outboundPrompt, attachments);
    setText('');
    setAttachments([]);
    setComposerNotice(null);
    window.setTimeout(() => {
      sendLockRef.current = false;
    }, 350);
  }, [attachments, isListening, isStreaming, onSendMessage, onStopStreaming, text]);

  const handleAddAttachment = useCallback(
    (att: Attachment) => {
      setAttachments((prev) => {
        if (prev.length >= 6) return prev;
        return [...prev, att];
      });
      setComposerNotice(null);
      sfx.note(880, { dur: 0.16, gain: 0.05, bell: 0.35 });
    },
    [sfx],
  );

  const handleRemoveAttachment = useCallback(
    (id: string) => {
      setAttachments((prev) => prev.filter((a) => a.id !== id));
      sfx.tick({ freq: 2100, gain: 0.05 });
    },
    [sfx],
  );

  // Shared validated multimodal ingestion for both file picker and drag-and-drop
  const ingestFiles = useCallback(
    (fileList: File[]) => {
      for (const file of fileList.slice(0, 6)) {
        if (file.size > MAX_ATTACHMENT_BYTES) {
          setComposerNotice(`"${file.name}" exceeds the 10 MB attachment limit.`);
          continue;
        }

        const lowerName = file.name.toLowerCase();
        const isImage = file.type.startsWith('image/');
        const isVideo = file.type.startsWith('video/');
        const isAudio = file.type.startsWith('audio/');
        const isPdf = file.type.includes('pdf') || lowerName.endsWith('.pdf');
        const isCsv =
          lowerName.endsWith('.csv') || lowerName.endsWith('.tsv') || file.type.includes('csv');
        const isText =
          file.type.startsWith('text/') ||
          file.type === 'application/json' ||
          /\.(txt|md|json|ts|tsx|js|jsx|py|html|css)$/i.test(lowerName);

        if (isVideo) {
          setComposerNotice(
            'Video files cannot be attached directly yet. Upload image frames (PNG/JPG), audio, or transcripts.',
          );
          continue;
        }

        const sizeLabel =
          file.size >= 1024 * 1024
            ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
            : `${Math.max(1, Math.round(file.size / 1024))} KB`;
        const attId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

        if (isImage || isPdf || isAudio) {
          const reader = new FileReader();
          reader.onload = () => {
            handleAddAttachment({
              id: attId,
              name: file.name,
              type: isImage ? 'image' : isPdf ? 'pdf' : 'audio',
              size: sizeLabel,
              previewUrl: typeof reader.result === 'string' ? reader.result : undefined,
            });
          };
          reader.readAsDataURL(file);
          continue;
        }

        if (isCsv || isText) {
          const reader = new FileReader();
          reader.onload = () => {
            handleAddAttachment({
              id: attId,
              name: file.name,
              type: isCsv ? 'csv' : 'document',
              size: sizeLabel,
              content: typeof reader.result === 'string' ? reader.result.slice(0, 60000) : '',
            });
          };
          reader.readAsText(file);
          continue;
        }

        setComposerNotice(
          `Unsupported file format for "${file.name}". Supported: images, PDF, CSV, markdown, code, text, and audio.`,
        );
      }
    },
    [handleAddAttachment],
  );

  const handleQuickFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length > 0) {
      ingestFiles(files);
    }
  };

  const handleSelectCreativeMode = (modeTitle: string) => {
    if (modeTitle.includes('Project')) {
      onSelectMode('create');
      setText(
        'Create a 30-second cinematic video project about black holes with 60fps kinetic motion.',
      );
    } else {
      setText((prev) => (prev ? `${prev} [${modeTitle}]` : `[${modeTitle}]: `));
    }
    textareaRef.current?.focus();
  };

  const toggleSearchMode = () => {
    const next = currentMode === 'research' ? 'quick' : 'research';
    onSelectMode(next);
    sfx.tick({ freq: next === 'research' ? 3200 : 2100, gain: 0.06 });
    textareaRef.current?.focus();
  };

  const toggleDraftingMode = () => {
    const next = currentMode === 'create' ? 'quick' : 'create';
    onSelectMode(next);
    sfx.tick({ freq: next === 'create' ? 3000 : 2100, gain: 0.06 });
    textareaRef.current?.focus();
  };

  const toggleMic = () => {
    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
      setIsListening(false);
      return;
    }

    setComposerNotice(null);

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (SpeechRecognition) {
      try {
        const recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.lang = 'en-US';

        recognition.onstart = () => setIsListening(true);
        recognition.onresult = (event: any) => {
          const transcript = Array.from(event.results)
            .map((res: any) => res[0].transcript)
            .join('');
          if (transcript) {
            setText(transcript);
          }
        };
        recognition.onerror = () => {
          setIsListening(false);
          recognitionRef.current = null;
          setComposerNotice(
            'Microphone permission denied or speech recognition unavailable in this browser.',
          );
        };
        recognition.onend = () => {
          setIsListening(false);
          recognitionRef.current = null;
        };

        recognitionRef.current = recognition;
        recognition.start();
        return;
      } catch {
        // Fall through to browser notice
      }
    }

    setComposerNotice(
      'Browser voice dictation is unavailable here. Type your prompt or open Live Voice Mode.',
    );
    window.setTimeout(() => setComposerNotice(null), 5000);
  };

  const canSend = (text.trim().length > 0 || attachments.length > 0) && !isStreaming;
  const activeModeLabel = ACTIVE_MODE_LABELS[currentMode];
  const activeEffortModel =
    DEFAULT_COMPOSER_MODELS.find((m) => m.id === reasoningEffort) ||
    DEFAULT_COMPOSER_MODELS[1];

  const placeholderText = isTemporaryChat
    ? 'Ask in Temporary Chat… (not saved to history)'
    : currentMode === 'research'
    ? 'Ask with live web search grounding…'
    : currentMode === 'create'
    ? 'Describe the structured document, script, or project to draft…'
    : 'Ask anything...';

  return (
    <div
      className={`w-full ${maxWidthClass} mx-auto px-3 sm:px-4 pb-3 sm:pb-5 relative transition-all duration-200`}
    >
      {/* Hidden Direct Multi-File Input */}
      <input
        ref={quickFileInputRef}
        type="file"
        multiple
        accept={QUICK_UPLOAD_ACCEPT}
        className="hidden"
        onChange={handleQuickFileChange}
        aria-label="Attach file"
      />

      <AIComposerShell
        text={text}
        onTextChange={setText}
        onSend={handleSend}
        onStop={onStopStreaming}
        isStreaming={isStreaming}
        canSend={canSend}
        placeholder={placeholderText}
        textareaRef={textareaRef}
        isTemporaryChat={isTemporaryChat}
        isListening={isListening}
        listeningLabel={`Listening for voice prompt (${currentMode} mode)…`}
        onToggleMic={toggleMic}
        notice={composerNotice}
        onDismissNotice={() => setComposerNotice(null)}
        onDropFiles={ingestFiles}
        soundEnabled={!audioMuted}
        popoverSlot={
          <IntegrationMenu
            isOpen={isMenuOpen}
            onClose={() => setIsMenuOpen(false)}
            onAddAttachment={handleAddAttachment}
            onSelectCreativeMode={handleSelectCreativeMode}
            onCreateImage={onCreateImage}
            onOpenCreationTools={onOpenCreationTools}
            onRequestConnectIntegration={onRequestConnectIntegration}
            onOpenMusicStudio={onOpenMusicStudio}
            onOpenScienceHub={onOpenScienceHub}
            onOpenKnowledgeBase={onOpenKnowledgeBase}
          />
        }
        activeBannerSlot={
          activeModeLabel ? (
            <div className="mb-2 pl-1 flex items-center">
              <motion.div
                initial={{ opacity: 0, y: 4, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#DC143C]/10 dark:bg-[#DC143C]/14 border border-[#DC143C]/35 text-xs font-medium text-rose-900 dark:text-rose-100"
              >
                <span className="text-[#DC143C] font-display font-semibold">Active</span>
                <span aria-hidden="true" className="text-rose-400 dark:text-rose-300/60">·</span>
                <span>{activeModeLabel}</span>
                <button
                  type="button"
                  onClick={() => onSelectMode('quick')}
                  aria-label={`Disable ${activeModeLabel}`}
                  className="ml-0.5 p-0.5 rounded-full text-rose-700 hover:text-rose-950 dark:text-rose-200/80 dark:hover:text-white hover:bg-[#DC143C]/20 transition-colors cursor-pointer"
                >
                  <X size={12} />
                </button>
              </motion.div>
            </div>
          ) : null
        }
        chipsSlot={
          attachments.length > 0 ? (
            <div className="flex flex-wrap gap-2 px-4 pt-3 pb-0.5">
              <AnimatePresence>
                {attachments.map((att) => (
                  <ComposerFileChip
                    key={att.id}
                    file={mapAttachmentToComposerFile(att)}
                    previewUrl={att.previewUrl}
                    sizeLabel={att.size}
                    onRemove={() => handleRemoveAttachment(att.id)}
                  />
                ))}
              </AnimatePresence>
            </div>
          ) : null
        }
        leftControlsSlot={
          <>
            {/* 1. Dynamic Multi-Provider Model Selector */}
            {onSelectModel && (
              <ModelSelector
                currentModel={currentModel}
                currentProvider={currentProvider}
                onSelectModel={onSelectModel}
                variant="composer"
                direction="up"
              />
            )}

            {/* 2. AIComposer Spring-Popping Reasoning Depth Pill (Quick / Balanced / Deep think) */}
            <div className="relative shrink-0" ref={effortMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setIsEffortMenuOpen((prev) => !prev);
                  sfx.tick({ freq: 2700, gain: 0.05 });
                }}
                aria-haspopup="menu"
                aria-expanded={isEffortMenuOpen}
                aria-label={`Reasoning effort: ${activeEffortModel.name}`}
                data-testid="reasoning-effort-selector-trigger"
                className={`h-8 px-2.5 rounded-full border text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer select-none whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#DC143C] ${
                  isEffortMenuOpen
                    ? 'bg-hover-2 border-line-strong text-ink'
                    : 'bg-transparent hover:bg-hover border-transparent hover:border-line text-ink-2 hover:text-ink'
                }`}
              >
                <ComposerModelIcon
                  kind={activeEffortModel.icon}
                  size={13}
                  className={
                    activeEffortModel.id === 'high' ? 'text-[#EB3B2D]' : 'text-ink-2'
                  }
                />
                <span>{activeEffortModel.name}</span>
                <ChevronDown
                  size={11}
                  className={`text-ink-3 transition-transform duration-150 ${
                    isEffortMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <AnimatePresence>
                {isEffortMenuOpen && (
                  <motion.div
                    role="menu"
                    aria-label="Reasoning Depth"
                    initial={{ opacity: 0, y: 6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.96 }}
                    transition={{ type: 'spring', stiffness: 520, damping: 34 }}
                    className="absolute bottom-full mb-2 left-0 w-60 rounded-2xl bg-surface/98 backdrop-blur-xl border border-line-strong shadow-[0_20px_48px_rgba(0,0,0,0.45)] p-1.5 z-50 space-y-0.5"
                  >
                    <div className="px-2.5 py-1.5 text-[10px] font-mono uppercase tracking-wider text-ink-3 border-b border-line mb-1">
                      Reasoning Depth
                    </div>
                    {DEFAULT_COMPOSER_MODELS.map((opt) => {
                      const isSelected = opt.id === reasoningEffort;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="menuitemradio"
                          aria-checked={isSelected}
                          onClick={() => {
                            onSelectReasoningEffort?.(opt.id as ReasoningEffortLevel);
                            setIsEffortMenuOpen(false);
                            sfx.tick({ freq: 3100, gain: 0.06 });
                          }}
                          className={`w-full text-left px-2.5 py-2 rounded-xl flex items-start justify-between gap-2 transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-hover-2 text-ink'
                              : 'hover:bg-hover text-ink-2 hover:text-ink'
                          }`}
                        >
                          <div className="flex items-start gap-2 min-w-0">
                            <ComposerModelIcon
                              kind={opt.icon}
                              size={13}
                              className={`mt-0.5 shrink-0 ${
                                opt.id === 'high' ? 'text-[#EB3B2D]' : 'text-ink-2'
                              }`}
                            />
                            <div className="space-y-0.5 min-w-0">
                              <div className="text-xs font-semibold text-ink">{opt.name}</div>
                              <p className="text-[11px] text-ink-3 leading-snug">{opt.note}</p>
                            </div>
                          </div>
                          {isSelected && (
                            <Check size={13} className="text-[#EB3B2D] shrink-0 mt-0.5" />
                          )}
                        </button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Divider */}
            <span className="hidden sm:inline-block h-3.5 w-px bg-line mx-0.5 shrink-0" />

            {/* 3. Web Search Mode Toggle */}
            <Tooltip
              label="Web Search"
              text="Toggle live web search grounding with verified source citations."
              position="top"
            >
              <button
                type="button"
                onClick={toggleSearchMode}
                aria-pressed={currentMode === 'research'}
                aria-label="Toggle Web Search mode"
                className={`h-8 px-2.5 rounded-full border text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#DC143C] ${
                  currentMode === 'research'
                    ? 'bg-[#DC143C]/16 border-[#DC143C]/55 text-[#DC143C] dark:text-rose-100 shadow-[0_0_10px_rgba(220,20,60,0.18)]'
                    : 'bg-transparent hover:bg-hover border-transparent hover:border-line text-ink-2 hover:text-ink'
                }`}
              >
                <Globe size={13} className="text-[#DC143C]" />
                <span className="hidden md:inline">Search</span>
              </button>
            </Tooltip>

            {/* 4. Structured Drafting Mode Toggle */}
            <Tooltip
              label="Structured Drafting"
              text="Toggle long-form structured drafting, scripts, and 10-stage creative project mode."
              position="top"
            >
              <button
                type="button"
                onClick={toggleDraftingMode}
                aria-pressed={currentMode === 'create'}
                aria-label="Toggle Structured Drafting mode"
                className={`h-8 px-2.5 rounded-full border text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#DC143C] ${
                  currentMode === 'create'
                    ? 'bg-[#DC143C]/16 border-[#DC143C]/55 text-[#DC143C] dark:text-rose-100 shadow-[0_0_10px_rgba(220,20,60,0.18)]'
                    : 'bg-transparent hover:bg-hover border-transparent hover:border-line text-ink-2 hover:text-ink'
                }`}
              >
                <FilePenLine size={13} className="text-[#DC143C]" />
                <span className="hidden md:inline">Draft</span>
              </button>
            </Tooltip>

            {/* 5. Full Omnia Mode Switcher */}
            <ModeSelector
              currentMode={currentMode}
              onSelectMode={onSelectMode}
              compact
              direction="up"
            />

            {/* 6. Desktop Studio Shortcuts */}
            {onOpenCreationTools && (
              <Tooltip
                label="Creation Tools"
                text="Open visual generators for logos, camera prompts, color palettes, and keyframes."
                position="top"
              >
                <button
                  type="button"
                  onClick={onOpenCreationTools}
                  className="hidden xl:flex items-center gap-1.5 h-8 px-2.5 rounded-full bg-transparent hover:bg-hover border border-transparent hover:border-line text-xs text-ink-2 hover:text-ink transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  aria-label="Open Creation Tools"
                >
                  <Sparkles size={12} className="text-[#DC143C]" />
                  <span>Tools</span>
                </button>
              </Tooltip>
            )}

            {onOpenMusicStudio && (
              <Tooltip
                label="AI Music Studio"
                text="Compose custom background music and soundtracks from text descriptions."
                position="top"
              >
                <button
                  type="button"
                  onClick={onOpenMusicStudio}
                  className="hidden xl:flex items-center gap-1.5 h-8 px-2.5 rounded-full bg-transparent hover:bg-hover border border-transparent hover:border-line text-xs text-ink-2 hover:text-ink transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  aria-label="Open AI Music Studio"
                >
                  <Music size={12} className="text-[#DC143C]" />
                  <span>Music</span>
                </button>
              </Tooltip>
            )}

            {onOpenLiveVoice && (
              <Tooltip
                label="Live Voice Mode"
                text="Speak naturally with Omnia in real time."
                position="top"
              >
                <button
                  type="button"
                  onClick={onOpenLiveVoice}
                  className="hidden 2xl:flex items-center gap-1.5 h-8 px-2.5 rounded-full bg-transparent hover:bg-hover border border-transparent hover:border-line text-xs text-ink-2 hover:text-ink transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  aria-label="Open Live Voice Mode"
                >
                  <Radio size={12} className="text-[#DC143C]" />
                  <span>Live</span>
                </button>
              </Tooltip>
            )}
          </>
        }
        rightControlsSlot={
          <>
            {/* Quick File Attachment Button */}
            <Tooltip
              label="Attach File"
              text="Upload or drop images, PDFs, CSV spreadsheets, code, or audio (max 10 MB)."
              position="top"
              align="end"
            >
              <button
                type="button"
                onClick={() => quickFileInputRef.current?.click()}
                aria-label="Attach file"
                className="w-8 h-8 rounded-full bg-transparent hover:bg-hover border border-transparent hover:border-line text-ink-2 hover:text-ink flex items-center justify-center transition-colors cursor-pointer shrink-0 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#DC143C]"
              >
                <Paperclip size={15} />
              </button>
            </Tooltip>

            {/* '+' Tools & Integrations Menu Trigger */}
            <Tooltip
              label="Tools & Attachments"
              text="Upload files or images (up to 10 MB), generate visuals, or connect workspace plugins."
              position="top"
              align="end"
            >
              <button
                type="button"
                onClick={() => {
                  setIsMenuOpen((prev) => !prev);
                  sfx.tick({ freq: 2800, gain: 0.05 });
                }}
                aria-label="Open tools and attachments menu"
                aria-expanded={isMenuOpen}
                className={`w-8 h-8 shrink-0 rounded-full border flex items-center justify-center transition-all duration-150 active:scale-95 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DC143C] ${
                  isMenuOpen
                    ? 'bg-[#DC143C]/16 border-[#DC143C]/60 text-[#DC143C]'
                    : 'bg-transparent hover:bg-hover border-transparent hover:border-line text-ink-2 hover:text-ink'
                }`}
              >
                <Plus
                  size={18}
                  className={`transition-transform duration-200 ${isMenuOpen ? 'rotate-45' : ''}`}
                />
              </button>
            </Tooltip>

            {/* Secondary Mic Button when text/attachments are present */}
            {canSend && (
              <Tooltip
                label={isListening ? 'Stop Dictation' : 'Voice Dictation'}
                text={
                  isListening
                    ? 'Stop recording your spoken prompt.'
                    : 'Dictate your prompt using your microphone.'
                }
                position="top"
                align="end"
              >
                <button
                  type="button"
                  onClick={toggleMic}
                  aria-label={isListening ? 'Stop dictation' : 'Start voice dictation'}
                  aria-pressed={isListening}
                  className={`w-8 h-8 rounded-full border flex items-center justify-center transition-all cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-[#DC143C] ${
                    isListening
                      ? 'bg-[#DC143C] text-white border-[#DC143C]'
                      : 'bg-transparent hover:bg-hover text-ink-2 hover:text-ink border-transparent'
                  }`}
                >
                  {isListening ? <MicOff size={15} /> : <Mic size={15} />}
                </button>
              </Tooltip>
            )}
          </>
        }
        footerSlot={
          <div className="text-center mt-2 text-[11px] text-ink-3">
            {isTemporaryChat
              ? 'Temporary Chat is not saved to your VIZRA history. Verify important info.'
              : 'Omnia can make mistakes. Verify important information.'}
          </div>
        }
      />
    </div>
  );
};
