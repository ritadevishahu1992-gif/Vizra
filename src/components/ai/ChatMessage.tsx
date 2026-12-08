import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { VizraLogo } from '../VizraLogo';
import { MarkdownRenderer } from './MarkdownRenderer';
import { MessageActions } from './MessageActions';
import { Message, SmartSuggestion } from '../../types/ai';
import { EngageLifecycleState } from '../../types/engage';
import { CitationItem } from '../../types/rag';
import { SourcesBar } from './SourcesBar';
import { ThinkingIndicator } from '@/components/ui/thinking-indicator';
import { StreamingText, type StreamingSource } from '@/components/ui/streaming-text';
import { ImageGenerationCard } from './ImageGenerationCard';
import { useCopyToClipboard } from '../../utils/clipboard';
import { playThinkingCompleteCue } from '../../utils/uiSoundCues';

export function deriveEngageLifecycleFromMessage(
  message: Pick<Message, 'status' | 'content'>
): EngageLifecycleState {
  const hasTokens = Boolean(message.content && message.content.length > 0);
  if (message.status === 'streaming' && !hasTokens) {
    return 'generating';
  }
  if (message.status === 'streaming' && hasTokens) {
    return 'streaming';
  }
  if (message.status === 'done') {
    return 'completed';
  }
  if (message.status === 'cancelled') {
    return 'cancelled';
  }
  if (message.status === 'error') {
    return 'failed';
  }
  return 'idle';
}
import {
  FileText,
  Image as ImageIcon,
  Video,
  File,
  Brain,
  Globe,
  ExternalLink,
  ChevronDown,
  Layers,
  Sparkles,
  Edit2,
  Check,
  X,
  Volume2,
  Table,
  ShieldCheck,
  Cpu,
  AlertTriangle,
  Copy,
  CornerDownRight,
  RotateCw,
} from 'lucide-react';

interface ChatMessageProps {
  message: Message;
  isTemporary?: boolean;
  onRegenerate?: () => void;
  onSelectSuggestion?: (suggestion: SmartSuggestion) => void;
  onCreateProject?: (draft?: any) => void;
  onEditUserMessage?: (messageId: string, newText: string) => void;
  onOpenCitation?: (citation: CitationItem) => void;
  onOpenTrace?: (traceId: string) => void;
}

export const ChatMessage: React.FC<ChatMessageProps> = ({
  message,
  isTemporary = false,
  onRegenerate,
  onSelectSuggestion,
  onCreateProject,
  onEditUserMessage,
  onOpenCitation,
  onOpenTrace,
}) => {
  const isUser = message.role === 'user';
  const [showThoughts, setShowThoughts] = useState(false);
  const [showModelDetails, setShowModelDetails] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState(message.content);
  const { copied: quickCopied, copy: quickCopy } = useCopyToClipboard({
    defaultLabel: 'AI output copied to clipboard.',
  });

  const resolvedAttributionLabel =
    message.attributionLabel ||
    (message.providerLabel && message.modelName
      ? `Response generated using ${message.providerLabel} · ${message.modelName}`
      : undefined);

  const hasVisibleTokens = Boolean(message.content && message.content.trim().length > 0);
  const isActivelyThinking = !isUser && message.status === 'streaming' && !hasVisibleTokens;
  const wasThinkingRef = useRef(isActivelyThinking);
  const wasStreamingRef = useRef<boolean>(message.status === 'streaming');
  if (message.status === 'streaming') {
    wasStreamingRef.current = true;
  }
  const [writingSettled, setWritingSettled] = useState<boolean>(message.status !== 'streaming');

  useEffect(() => {
    if (message.status === 'streaming') {
      wasStreamingRef.current = true;
      setWritingSettled(false);
    } else if (message.status === 'error' || message.status === 'cancelled') {
      setWritingSettled(true);
    }
  }, [message.status]);

  const streamingSources: StreamingSource[] = React.useMemo(() => {
    const items: StreamingSource[] = [];
    if (Array.isArray(message.sources)) {
      for (const src of message.sources) {
        if (!src) continue;
        const href = src.url || '#';
        let domain = src.domain || '';
        if (!domain && href.startsWith('http')) {
          try {
            domain = new URL(href).hostname.replace(/^www\./, '');
          } catch {
            domain = 'source';
          }
        }
        items.push({
          name: src.title || domain || 'Source',
          domain: domain || 'vizra.ai',
          href,
        });
      }
    }
    return items;
  }, [message.sources]);

  useEffect(() => {
    const wasThinking = wasThinkingRef.current;
    wasThinkingRef.current = isActivelyThinking;
    if (
      wasThinking &&
      !isActivelyThinking &&
      message.status !== 'error' &&
      message.status !== 'cancelled' &&
      (hasVisibleTokens || message.status === 'done')
    ) {
      playThinkingCompleteCue();
    }
  }, [isActivelyThinking, message.status, hasVisibleTokens]);

  const handleSaveEdit = () => {
    if (editText.trim() && onEditUserMessage) {
      onEditUserMessage(message.id, editText.trim());
      setIsEditing(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      className={`py-4 w-full flex ${isUser ? 'justify-end' : 'justify-start'}`}
    >
      <div className={`max-w-[92%] md:max-w-[85%] ${isUser ? 'ml-auto' : 'w-full mr-auto'}`}>
        {/* User Message Bubble */}
        {isUser ? (
          <div className="space-y-2 group">
            {/* Attachment preview if user uploaded files */}
            {message.attachments && message.attachments.length > 0 && (
              <div className="flex flex-wrap gap-2 justify-end">
                {message.attachments.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs text-neutral-700 dark:text-neutral-300 shadow-xs"
                  >
                    {att.type === 'image' ? (
                      <ImageIcon size={14} className="text-[#eb3b2d]" />
                    ) : att.type === 'video' ? (
                      <Video size={14} className="text-[#eb3b2d]" />
                    ) : att.type === 'audio' ? (
                      <Volume2 size={14} className="text-[#eb3b2d]" />
                    ) : att.type === 'csv' ? (
                      <Table size={14} className="text-[#eb3b2d]" />
                    ) : (
                      <FileText size={14} className="text-[#eb3b2d]" />
                    )}
                    <span className="font-mono text-[11px] truncate max-w-[140px]">
                      {att.name}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {isEditing ? (
              <div className="p-3 bg-white dark:bg-neutral-900 rounded-2xl border border-[#eb3b2d] space-y-2 shadow-sm">
                <textarea
                  autoFocus
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  className="w-full bg-transparent text-neutral-950 dark:text-white text-sm focus:outline-none resize-none"
                  rows={2}
                />
                <div className="flex justify-end gap-1.5">
                  <button
                    onClick={() => setIsEditing(false)}
                    className="px-2.5 py-1 rounded-lg text-xs text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveEdit}
                    className="px-3 py-1 rounded-lg bg-neutral-950 text-white hover:bg-neutral-800 dark:bg-white dark:text-black font-semibold text-xs dark:hover:bg-neutral-200 cursor-pointer"
                  >
                    Save & Submit
                  </button>
                </div>
              </div>
            ) : (
              <div className="relative">
                <div className="bg-white dark:bg-neutral-900/90 text-neutral-950 dark:text-neutral-100 px-4 py-3 rounded-2xl border border-neutral-200 dark:border-neutral-800/80 text-sm md:text-base leading-relaxed break-words shadow-sm">
                  {message.content}
                </div>
                {onEditUserMessage && (
                  <button
                    onClick={() => setIsEditing(true)}
                    className="absolute -left-7 top-3 p-1 text-neutral-500 hover:text-neutral-950 dark:text-neutral-600 dark:hover:text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                    title="Edit message"
                  >
                    <Edit2 size={13} />
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          /* Omnia Assistant Editorial Layout */
          <div className="space-y-3">
            {/* Model & Status Lockup */}
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <VizraLogo size={18} />
              <span className="text-xs font-semibold text-neutral-950 dark:text-white tracking-tight">
                Omnia
              </span>
              {message.modelName && message.modelName !== 'Omnia' && (
                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-neutral-100 border border-neutral-200 text-neutral-700 dark:bg-neutral-900 dark:border-neutral-800 dark:text-neutral-300">
                  {message.modelName}
                </span>
              )}
              {message.providerLabel && message.provider && message.provider !== 'gemini' && (
                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-neutral-100 border border-neutral-200 text-neutral-600 dark:bg-neutral-900/70 dark:border-neutral-800/80 dark:text-neutral-400">
                  {message.providerLabel}
                </span>
              )}
              {message.failoverUsed && (
                <span
                  className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-amber-50 border border-amber-300 text-amber-800 dark:bg-amber-950/50 dark:border-amber-800/50 dark:text-amber-300"
                  title="Automatic model failover was used to complete this request"
                >
                  Auto-Failover
                </span>
              )}
              {message.mode && message.mode !== 'quick' && (
                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-neutral-100 border border-neutral-200 text-neutral-600 dark:bg-neutral-900 dark:border-neutral-800 dark:text-neutral-400 uppercase">
                  {message.mode}
                </span>
              )}
              {message.isDemo && (
                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-neutral-100 border border-neutral-200 text-neutral-600 dark:bg-neutral-900 dark:border-neutral-800 dark:text-neutral-500">
                  Interactive Demo
                </span>
              )}

              {/* Reasoning Trace ID Badge */}
              {message.reasoning_trace_id && (
                <button
                  type="button"
                  onClick={() => onOpenTrace && onOpenTrace(message.reasoning_trace_id!)}
                  className="flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded bg-neutral-100 hover:bg-neutral-200 border border-neutral-200 text-neutral-700 hover:text-neutral-950 dark:bg-neutral-900 dark:hover:bg-neutral-800 dark:border-neutral-800 dark:hover:border-neutral-700 dark:text-neutral-400 dark:hover:text-white transition-colors cursor-pointer"
                  title="Inspect OMNIA Reasoning Trace & Governance Log"
                >
                  <Cpu size={10} className="text-[#eb3b2d]" />
                  <span>Trace: {message.reasoning_trace_id.slice(0, 8)}…</span>
                </button>
              )}

              {/* Knowledge State Badge */}
              {message.knowledge_state && (
                <span
                  className={`text-[9px] font-mono px-1.5 py-0.2 rounded border font-semibold ${
                    message.knowledge_state === 'HIGH_CONFIDENCE'
                      ? 'text-emerald-700 bg-emerald-50 border-emerald-200 dark:text-emerald-400 dark:bg-emerald-950/40 dark:border-emerald-800/40'
                      : message.knowledge_state === 'CONFLICTED'
                      ? 'text-amber-700 bg-amber-50 border-amber-200 dark:text-amber-400 dark:bg-amber-950/40 dark:border-amber-800/40'
                      : message.knowledge_state === 'UNCERTAIN'
                      ? 'text-yellow-700 bg-yellow-50 border-yellow-200 dark:text-yellow-400 dark:bg-yellow-950/40 dark:border-yellow-800/40'
                      : 'text-neutral-600 bg-neutral-100 border-neutral-200 dark:text-neutral-400 dark:bg-neutral-900 dark:border-neutral-800'
                  }`}
                >
                  {message.knowledge_state}
                </span>
              )}

              {/* Quick Copy Output Button */}
              {message.status !== 'streaming' && message.content && message.content.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => quickCopy(message.content, 'AI output copied to clipboard.')}
                  className="ml-auto inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white hover:bg-neutral-100 border border-neutral-200 text-neutral-600 hover:text-neutral-950 dark:bg-neutral-900/70 dark:hover:bg-neutral-800 dark:border-neutral-800 text-[11px] dark:text-neutral-400 dark:hover:text-white transition-colors cursor-pointer"
                  title="Copy AI output"
                  aria-label="Copy AI output to clipboard"
                >
                  {quickCopied ? (
                    <Check size={11} className="text-emerald-500 dark:text-emerald-400" />
                  ) : (
                    <Copy size={11} />
                  )}
                  <span>{quickCopied ? 'Copied' : 'Copy'}</span>
                </button>
              )}
            </div>

            {/* Governed Discrepancy / Conflict Notice */}
            {message.conflicts && message.conflicts.length > 0 && (
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-amber-50 border border-amber-200 dark:bg-amber-950/30 dark:border-amber-800/50 text-xs">
                <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300">
                  <AlertTriangle size={14} className="text-amber-600 dark:text-amber-400 shrink-0" />
                  <span className="font-semibold text-[11px]">
                    Disputed Knowledge Detected ({message.conflicts.length} Conflict)
                  </span>
                </div>
                {onOpenTrace && message.reasoning_trace_id && (
                  <button
                    onClick={() => onOpenTrace(message.reasoning_trace_id!)}
                    className="text-[10px] font-mono text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
                  >
                    View Discrepancy Breakdown →
                  </button>
                )}
              </div>
            )}

            {/* OMNIA RAG Grounding Banner */}
            {message.grounding && message.grounding.isGrounded && message.citations && message.citations.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-neutral-200 text-neutral-700 dark:bg-neutral-900/70 dark:border-neutral-800 text-[11px] font-mono dark:text-neutral-300">
                <div className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse" />
                  <span className="text-neutral-950 dark:text-white font-semibold">Grounded via OMNIA RAG</span>
                </div>
                <span className="text-neutral-400 dark:text-neutral-600">•</span>
                <span className="text-neutral-600 dark:text-neutral-400">{message.grounding.sourcesUsed} Sources</span>
                <span className="text-neutral-400 dark:text-neutral-600">•</span>
                <span className="text-emerald-700 dark:text-emerald-400 font-semibold">{message.grounding.groundingScore}% Confidence</span>
                {message.grounding.retrievalLatencyMs && (
                  <>
                    <span className="text-neutral-400 dark:text-neutral-600">•</span>
                    <span className="text-neutral-500">{message.grounding.retrievalLatencyMs}ms</span>
                  </>
                )}
              </div>
            )}

            {/* Collapsible Thought Steps (Think Mode) */}
            {message.thoughtProcess && message.thoughtProcess.length > 0 && (
              <div className="border border-neutral-200 bg-white dark:border-neutral-800/80 rounded-xl dark:bg-neutral-950/60 overflow-hidden text-xs">
                <button
                  type="button"
                  onClick={() => setShowThoughts(!showThoughts)}
                  className="w-full px-3.5 py-2 flex items-center justify-between text-neutral-600 hover:text-neutral-950 bg-neutral-50 dark:text-neutral-400 dark:hover:text-white transition-colors cursor-pointer dark:bg-neutral-900/30"
                >
                  <div className="flex items-center gap-2">
                    <Brain size={14} className="text-[#eb3b2d]" />
                    <span className="font-semibold text-neutral-800 dark:text-neutral-300">
                      Reasoning Process ({message.thoughtProcess.length} steps evaluated)
                    </span>
                  </div>
                  <ChevronDown
                    size={14}
                    className={`transition-transform duration-200 ${showThoughts ? 'rotate-180' : ''}`}
                  />
                </button>

                {showThoughts && (
                  <div className="p-3.5 space-y-2.5 border-t border-neutral-200 dark:border-neutral-900 text-[11px] font-mono">
                    {message.thoughtProcess.map((step) => (
                      <div key={step.step} className="space-y-0.5">
                        <div className="text-neutral-800 dark:text-neutral-300 font-semibold flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#eb3b2d]" />
                          <span>Step {step.step}: {step.title}</span>
                        </div>
                        <p className="text-neutral-600 dark:text-neutral-500 pl-3 leading-relaxed">
                          {step.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Assistant Body & Animated Thinking Indicator */}
            {(() => {
              const hasTokens = Boolean(message.content && message.content.trim().length > 0);
              const isProcessing = message.status === 'streaming' && !hasTokens;
              const displayContent = hasTokens
                ? message.content
                : message.status === 'error'
                ? "Omnia couldn't complete your request. Please click Retry or choose another model."
                : message.status === 'cancelled'
                ? 'Response generation stopped.'
                : message.status === 'done'
                ? "Omnia couldn't generate a response for this prompt. Please try again or rephrase your question."
                : '';

              return (
                <>
                  <AnimatePresence mode="wait">
                    {isProcessing ? (
                      <motion.div
                        key="omnia-thinking-indicator"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
                        className="flex flex-wrap items-center gap-x-3 gap-y-1"
                      >
                        <ThinkingIndicator
                          words={['Omnia is thinking...', 'Omnia is reasoning...', 'Omnia is planning...']}
                          interval={3200}
                          playCompleteOnUnmount={false}
                        />
                        {message.statusHint && (
                          <span className="text-[11px] font-mono text-amber-600 dark:text-amber-400/90">
                            {message.statusHint}
                          </span>
                        )}
                      </motion.div>
                    ) : message.status === 'error' ? (
                      <motion.div
                        key="omnia-error-block"
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-900 dark:bg-red-950/25 dark:border-red-900/50 text-sm dark:text-red-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        role="alert"
                      >
                        <div className="flex items-start gap-2.5">
                          <AlertTriangle size={16} className="text-[#eb3b2d] shrink-0 mt-0.5" />
                          <div className="space-y-0.5">
                            <div className="font-medium text-red-950 dark:text-white">{displayContent}</div>
                            {(message.errorCategory || message.retryAfterSec) && (
                              <div className="text-[11px] font-mono text-red-700 dark:text-neutral-400">
                                {message.errorCategory ? message.errorCategory.replace(/_/g, ' ') : 'TEMPORARY UNAVAILABILITY'}
                                {message.retryAfterSec ? ` · Suggested wait ~${message.retryAfterSec}s` : ''}
                              </div>
                            )}
                          </div>
                        </div>
                        {onRegenerate && (
                          <button
                            type="button"
                            onClick={onRegenerate}
                            className="px-3 py-1.5 rounded-lg bg-neutral-950 text-white hover:bg-neutral-800 dark:bg-white dark:text-black font-semibold text-xs dark:hover:bg-neutral-200 transition-colors inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                          >
                            <RotateCw size={12} />
                            <span>Retry</span>
                          </button>
                        )}
                      </motion.div>
                    ) : displayContent ? (
                      <motion.div
                        key="omnia-response-content"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                        className="text-neutral-900 dark:text-neutral-200"
                      >
                        <StreamingText
                          content={displayContent}
                          isStreaming={message.status === 'streaming'}
                          animate={wasStreamingRef.current}
                          sources={streamingSources}
                          renderSettled={(settledText) => (
                            <MarkdownRenderer content={settledText} />
                          )}
                          onWritingComplete={() => setWritingSettled(true)}
                        />
                      </motion.div>
                    ) : null}
                  </AnimatePresence>

                  {/* Inline AI Image Generation Card */}
                  {message.generatedImage && (
                    <div className="pt-2">
                      <ImageGenerationCard
                        prompt={message.generatedImage.prompt}
                        aspectRatio={message.generatedImage.aspectRatio || '16:9'}
                        imageUrl={message.generatedImage.imageUrl}
                        modelName={
                          message.generatedImage.modelName ||
                          'Omnia Visual Studio · Procedural Render'
                        }
                        initialStatus="generating"
                      />
                    </div>
                  )}
                </>
              );
            })()}

            {/* Unified OMNIA Sources Bar (Web + Documents) */}
            {((message.sources && message.sources.length > 0) || (message.citations && message.citations.length > 0)) && (
              <SourcesBar
                sources={message.sources}
                citations={message.citations}
                onOpenCitation={onOpenCitation}
              />
            )}

            {/* Create Project Callout Banner */}
            {message.canCreateProject && onCreateProject && (
              <div className="p-3.5 rounded-xl bg-white dark:bg-neutral-950 border border-[#eb3b2d]/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-lg">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#eb3b2d]/10 border border-[#eb3b2d]/30 flex items-center justify-center text-[#eb3b2d] shrink-0">
                    <Layers size={16} />
                  </div>
                  <div>
                    <div className="font-semibold text-xs text-neutral-950 dark:text-white">
                      Turn this into an interactive Project?
                    </div>
                    <div className="text-[11px] text-neutral-600 dark:text-neutral-400">
                      Unlocks 10-stage production plan, project memory, tasks, and asset export.
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onCreateProject(message.projectDraft)}
                  className="px-3.5 py-2 rounded-xl bg-neutral-950 text-white hover:bg-neutral-800 dark:bg-white dark:text-black font-semibold text-xs dark:hover:bg-neutral-200 transition-colors shrink-0 cursor-pointer shadow-sm flex items-center gap-1.5"
                >
                  <Sparkles size={13} className="text-[#eb3b2d]" />
                  <span>Create Project</span>
                </button>
              </div>
            )}

            {/* Staggered Follow-up Prompts (revealed smoothly once writing settles) */}
            {message.status !== 'streaming' && writingSettled && message.suggestions && message.suggestions.length > 0 && (
              <div className="pt-2 transition-opacity duration-300">
                <p className="text-[12px] font-medium text-ink-2 mb-0.5">Follow-ups</p>
                <div className="flex flex-col">
                  {message.suggestions.map((sug, i) => (
                    <button
                      key={sug.id}
                      type="button"
                      onClick={() => {
                        if (sug.action === 'create_project' && onCreateProject) {
                          onCreateProject(message.projectDraft);
                        } else if (onSelectSuggestion) {
                          onSelectSuggestion(sug);
                        }
                      }}
                      className="-mx-1.5 flex items-center gap-2 border-b border-line px-1.5 py-1.5 text-left text-[12.5px] text-ink transition-colors duration-100 hover:bg-hover-2 cursor-pointer select-none"
                      style={{
                        animation: `fade-up 350ms cubic-bezier(0.23,1,0.32,1) ${i * 90}ms both`,
                      }}
                    >
                      {sug.action === 'create_project' ? (
                        <Layers size={12} className="text-[#eb3b2d] shrink-0" />
                      ) : sug.action === 'research' ? (
                        <Globe size={12} className="text-[#eb3b2d] shrink-0" />
                      ) : (
                        <CornerDownRight size={12} className="text-ink-3 shrink-0" />
                      )}
                      <span>{sug.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Provider & Model Attribution Notice ("Response generated using [Provider] · [Model Name]") */}
            {message.status === 'done' && resolvedAttributionLabel && (
              <div className="pt-1">
                <div className="inline-flex flex-wrap items-center gap-2 px-2.5 py-1 rounded-lg bg-white border border-neutral-200 text-neutral-600 dark:bg-neutral-950/90 dark:border-neutral-800/80 text-[11px] font-mono dark:text-neutral-400">
                  <ShieldCheck size={12} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span data-testid="message-model-attribution">{resolvedAttributionLabel}</span>
                  {message.reasoningEffort && (
                    <>
                      <span className="text-neutral-400 dark:text-neutral-700">·</span>
                      <span className="text-neutral-500 uppercase">
                        Effort: {message.reasoningEffort}
                      </span>
                    </>
                  )}
                  {(message.modelId || (message.failoverHistory && message.failoverHistory.length > 1)) && (
                    <button
                      type="button"
                      onClick={() => setShowModelDetails((prev) => !prev)}
                      className="ml-1 text-[10px] text-neutral-700 hover:text-neutral-950 dark:text-neutral-300 dark:hover:text-white underline decoration-neutral-400 dark:decoration-neutral-700 cursor-pointer"
                    >
                      {showModelDetails ? 'Hide details' : 'Model info'}
                    </button>
                  )}
                </div>

                {showModelDetails && (
                  <div className="mt-1.5 p-2.5 rounded-xl bg-white border border-neutral-200 text-neutral-600 dark:bg-neutral-950 dark:border-neutral-800/90 text-[11px] font-mono dark:text-neutral-400 space-y-1">
                    <div>
                      <span className="text-neutral-500">Provider:</span>{' '}
                      <span className="text-neutral-900 dark:text-neutral-200">{message.providerLabel || 'Omnia Gateway'}</span>
                    </div>
                    <div>
                      <span className="text-neutral-500">Model ID:</span>{' '}
                      <span className="text-neutral-900 dark:text-neutral-200">{message.modelId || 'omnia-1.0'}</span>
                    </div>
                    {message.failoverUsed && message.failoverHistory && message.failoverHistory.length > 0 && (
                      <div className="pt-1 border-t border-neutral-200 dark:border-neutral-900 space-y-1">
                        <div className="text-amber-700 dark:text-amber-300 font-semibold">
                          Automatic Failover Log ({message.failoverHistory.length} attempts):
                        </div>
                        {message.failoverHistory.map((att, idx) => (
                          <div key={`${att.modelId}:${idx}`} className="text-[10px] text-neutral-600 dark:text-neutral-400">
                            #{idx + 1} [{att.provider}] {att.modelName} ({att.modelId}) —{' '}
                            {att.reason ? (
                              <span className="text-amber-600 dark:text-amber-400">Failed ({att.reason})</span>
                            ) : (
                              <span className="text-emerald-600 dark:text-emerald-400">Succeeded ({att.durationMs}ms)</span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Action Bar (Copy, Regenerate, Feedback) */}
            {message.status !== 'streaming' && message.status !== 'error' && writingSettled && onRegenerate && (
              <div style={{ animation: 'fade-in 250ms ease-out both' }}>
                <MessageActions
                  content={message.content}
                  retrievedSources={message.sources || (message.grounding?.citations as any)}
                  onRegenerate={onRegenerate}
                  isTemporary={isTemporary}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
};
