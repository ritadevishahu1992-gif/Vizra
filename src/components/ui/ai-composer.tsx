import React, {
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent as RKeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useInView,
  useReducedMotion,
} from "motion/react";
import {
  ArrowUp,
  Brain,
  Check,
  ChevronDown,
  Copy,
  FileText,
  Globe,
  Image as ImageIcon,
  Link2,
  Mic,
  Paperclip,
  Plus,
  RotateCw,
  Scale,
  Square,
  ThumbsUp,
  X,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { StreamingText } from "@/components/ui/streaming-text";

export type ComposerModel = {
  id: string;
  name: string;
  note: string;
  icon: "quick" | "balanced" | "deep";
};

export type ComposerFile = {
  id: string;
  name: string;
  size: number;
  kind: "pdf" | "image" | "doc" | "link";
};

export type AIComposerProps = {
  placeholder?: string;
  models?: ComposerModel[];
  suggestions?: string[];
  /** Your model call: resolve with the reply's text. Leave out for a built-in preview reply. */
  onSend?: (message: {
    text: string;
    files: ComposerFile[];
    model: string;
    web: boolean;
  }) => Promise<string> | string;
  sound?: boolean;
  /** 0 to 1 */
  volume?: number;
  autoplay?: boolean;
  className?: string;
};

// ───────────── Sound engine: tiny synthesized notes, zero audio files ─────────────

type Engine = { ctx: AudioContext; noise: AudioBuffer };
const ENGINE_KEY = "__uiSoundEngine";

const getEngine = () =>
  (globalThis as unknown as Record<string, Engine | undefined>)[ENGINE_KEY] ??
  null;

function unlockAudio() {
  const g = globalThis as unknown as Record<string, Engine | undefined>;
  const e = g[ENGINE_KEY];
  if (e) {
    if (e.ctx.state === "suspended") void e.ctx.resume();
    return;
  }
  const AC =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AC) return;
  const ctx = new AC();
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  g[ENGINE_KEY] = { ctx, noise };
}

type NoteOpts = {
  at?: number;
  dur?: number;
  gain?: number;
  type?: OscillatorType;
  glide?: number;
  bell?: number;
};

export type ComposerSound = {
  note: (freq: number, o?: NoteOpts) => void;
  whoosh: (
    from: number,
    to: number,
    o?: { at?: number; dur?: number; gain?: number },
  ) => void;
  tick: (o?: { at?: number; freq?: number; gain?: number }) => void;
};

export function useComposerSound(enabled: boolean, volume: number): ComposerSound {
  useEffect(() => {
    if (!enabled) return;
    window.addEventListener("pointerdown", unlockAudio, true);
    window.addEventListener("keydown", unlockAudio, true);
    return () => {
      window.removeEventListener("pointerdown", unlockAudio, true);
      window.removeEventListener("keydown", unlockAudio, true);
    };
  }, [enabled]);

  const on = useRef(enabled);
  on.current = enabled;
  const vol = useRef(volume);
  vol.current = Math.max(0, Math.min(1, volume));

  return useMemo(() => {
    const live = () => {
      const e = getEngine();
      return e && on.current && vol.current > 0 && e.ctx.state === "running"
        ? e
        : null;
    };
    const env = (
      ctx: AudioContext,
      t: number,
      peak: number,
      attack: number,
      dur: number,
    ) => {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      return g;
    };
    return {
      note(freq, o = {}) {
        const e = live();
        if (!e) return;
        const { ctx } = e;
        const t = ctx.currentTime + 0.01 + (o.at ?? 0);
        const dur = o.dur ?? 0.3;
        const peak = (o.gain ?? 0.14) * vol.current;
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = 7000;
        lp.connect(ctx.destination);
        const g = env(ctx, t, peak, 0.006, dur);
        g.connect(lp);
        const a = ctx.createOscillator();
        a.type = o.type ?? "sine";
        a.frequency.setValueAtTime(freq, t);
        if (o.glide) {
          a.frequency.exponentialRampToValueAtTime(o.glide, t + dur * 0.6);
        }
        a.connect(g);
        a.start(t);
        a.stop(t + dur + 0.05);
        const bell = o.bell ?? 0.25;
        if (bell > 0) {
          const g2 = env(ctx, t, peak * bell, 0.003, dur * 0.4);
          g2.connect(lp);
          const b = ctx.createOscillator();
          b.frequency.setValueAtTime(freq * 2.76, t);
          if (o.glide) {
            b.frequency.exponentialRampToValueAtTime(
              o.glide * 2.76,
              t + dur * 0.6,
            );
          }
          b.connect(g2);
          b.start(t);
          b.stop(t + dur * 0.4 + 0.05);
        }
      },
      whoosh(from, to, o = {}) {
        const e = live();
        if (!e) return;
        const { ctx, noise } = e;
        const t = ctx.currentTime + 0.01 + (o.at ?? 0);
        const dur = Math.min(0.95, o.dur ?? 0.4);
        const src = ctx.createBufferSource();
        src.buffer = noise;
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.Q.value = 1.1;
        bp.frequency.setValueAtTime(from, t);
        bp.frequency.exponentialRampToValueAtTime(to, t + dur);
        const g = ctx.createGain();
        const peak = (o.gain ?? 0.08) * vol.current;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(
          Math.max(0.0002, peak),
          t + dur * 0.35,
        );
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        src.connect(bp).connect(g).connect(ctx.destination);
        src.start(t, Math.random() * 0.3);
        src.stop(t + dur + 0.05);
      },
      tick(o = {}) {
        const e = live();
        if (!e) return;
        const { ctx, noise } = e;
        const t = ctx.currentTime + 0.005 + (o.at ?? 0);
        const src = ctx.createBufferSource();
        src.buffer = noise;
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.value = o.freq ?? 3200;
        bp.Q.value = 4;
        const g = env(ctx, t, (o.gain ?? 0.09) * vol.current, 0.001, 0.03);
        src.connect(bp).connect(g).connect(ctx.destination);
        src.start(t, Math.random() * 0.5);
        src.stop(t + 0.05);
      },
    } satisfies ComposerSound;
  }, []);
}

export const DEFAULT_COMPOSER_MODELS: ComposerModel[] = [
  {
    id: "low",
    name: "Quick",
    note: "Fast answers for everyday things",
    icon: "quick",
  },
  {
    id: "medium",
    name: "Balanced",
    note: "Careful and still quick",
    icon: "balanced",
  },
  {
    id: "high",
    name: "Deep think",
    note: "Takes its time on hard problems",
    icon: "deep",
  },
];

const SUGGESTIONS = [
  "Summarise the attached brief in five bullets",
  "Draft a launch email for the new pricing",
  "Find three risks in this rollout plan",
];

const DEMO_REPLY =
  "Here's the short version. The brief asks for one clear pricing story across the site by mid-December. Three things matter most: a single headline price on the hero, the annual discount shown as months free rather than a percentage, and a comparison table that fits on a phone. The riskiest part is the migration for existing teams, so I'd ship that behind a banner a week early and watch support volume before the full switch.";

export const KIND_COLOR: Record<ComposerFile["kind"], string> = {
  pdf: "#ff3b30",
  image: "#0071e3",
  doc: "#5e5ce6",
  link: "#30d158",
};

export function inferComposerFileKind(f: File): ComposerFile["kind"] {
  if (f.type.startsWith("image/")) return "image";
  if (f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf")) {
    return "pdf";
  }
  return "doc";
}

export function formatComposerFileSize(bytes: number): string {
  if (bytes >= 1e6) return `${(bytes / 1e6).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1e3))} KB`;
}

export function ComposerModelIcon({
  kind,
  size = 14,
  className,
}: {
  kind: ComposerModel["icon"];
  size?: number;
  className?: string;
}) {
  if (kind === "quick") return <Zap size={size} className={className} />;
  if (kind === "deep") return <Brain size={size} className={className} />;
  return <Scale size={size} className={className} />;
}

export function ComposerFileChip({
  file,
  onRemove,
  previewUrl,
  sizeLabel,
}: {
  file: ComposerFile;
  onRemove?: () => void;
  previewUrl?: string;
  sizeLabel?: string;
}) {
  const color = KIND_COLOR[file.kind] ?? "#5e5ce6";
  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.9, y: 4 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.88, y: -4 }}
      transition={{ type: "spring", stiffness: 460, damping: 32 }}
      className="group inline-flex max-w-[210px] items-center gap-2 rounded-xl border border-line bg-inset py-1 pl-1.5 pr-2 text-xs text-ink shadow-xs"
    >
      {previewUrl && file.kind === "image" ? (
        <img
          src={previewUrl}
          alt={file.name}
          width={24}
          height={24}
          loading="lazy"
          decoding="async"
          className="size-6 shrink-0 rounded-lg object-cover border border-line"
        />
      ) : (
        <span
          className="flex size-6 shrink-0 items-center justify-center rounded-lg text-white"
          style={{ backgroundColor: color }}
        >
          {file.kind === "image" ? (
            <ImageIcon size={12} />
          ) : file.kind === "link" ? (
            <Link2 size={12} />
          ) : (
            <FileText size={12} />
          )}
        </span>
      )}
      <div className="min-w-0 leading-tight">
        <div className="truncate text-[11.5px] font-medium text-ink">
          {file.name}
        </div>
        <div className="font-mono text-[10px] text-ink-3">
          {sizeLabel || formatComposerFileSize(file.size)}
        </div>
      </div>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${file.name}`}
          className="ml-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-ink-3 transition-colors hover:bg-hover-2 hover:text-ink cursor-pointer"
        >
          <X size={11} />
        </button>
      )}
    </motion.div>
  );
}

export function LiveWaveformStrip({
  label = "Listening… speak naturally",
  onStop,
}: {
  label?: string;
  onStop: () => void;
}) {
  const reduce = !!useReducedMotion();
  const bars = [0.35, 0.75, 0.5, 0.95, 0.6, 0.85, 0.4, 0.9, 0.55, 0.7, 0.45, 0.8, 0.5, 0.65];

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
      className="overflow-hidden"
    >
      <div className="flex items-center justify-between gap-3 border-b border-[#DC143C]/25 bg-[#DC143C]/10 px-4 py-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="size-2 shrink-0 rounded-full bg-[#DC143C] animate-pulse" />
          <div className="flex h-5 items-center gap-[3px]" aria-hidden="true">
            {bars.map((peak, idx) => (
              <motion.span
                key={idx}
                className="w-[2.5px] rounded-full bg-[#DC143C]"
                animate={
                  reduce
                    ? { height: `${Math.round(peak * 16)}px` }
                    : {
                        height: [
                          `${Math.max(4, Math.round(peak * 7))}px`,
                          `${Math.round(peak * 18)}px`,
                          `${Math.max(4, Math.round(peak * 6))}px`,
                        ],
                      }
                }
                transition={
                  reduce
                    ? undefined
                    : {
                        duration: 0.65 + (idx % 4) * 0.14,
                        repeat: Infinity,
                        ease: "easeInOut",
                        delay: idx * 0.04,
                      }
                }
              />
            ))}
          </div>
          <span className="truncate text-xs font-medium text-ink">{label}</span>
        </div>
        <button
          type="button"
          onClick={onStop}
          className="rounded-full bg-[#DC143C]/20 px-2.5 py-0.5 text-[11px] font-semibold text-[#DC143C] transition-colors hover:bg-[#DC143C]/30 cursor-pointer shrink-0"
        >
          Stop
        </button>
      </div>
    </motion.div>
  );
}

/**
 * Animated Send / Stop / Mic Action Button with circular running progress ring while streaming.
 */
export function ComposerSubmitButton({
  busy,
  canSend,
  isListening,
  onSend,
  onStop,
  onToggleMic,
}: {
  busy: boolean;
  canSend: boolean;
  isListening: boolean;
  onSend: () => void;
  onStop: () => void;
  onToggleMic: () => void;
}) {
  const reduce = !!useReducedMotion();

  return (
    <motion.button
      type="button"
      whileTap={reduce ? undefined : { scale: 0.93 }}
      onClick={() => {
        if (busy) {
          onStop();
        } else if (canSend) {
          onSend();
        } else {
          onToggleMic();
        }
      }}
      aria-label={
        busy
          ? "Stop generation"
          : canSend
            ? "Send message"
            : isListening
              ? "Stop voice dictation"
              : "Start voice dictation"
      }
      className={cn(
        "relative flex size-9 shrink-0 items-center justify-center rounded-full transition-all duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DC143C]",
        busy
          ? "bg-[#DC143C]/15 text-[#DC143C] hover:bg-[#DC143C]/25"
          : canSend
            ? "bg-ink text-surface shadow-sm hover:opacity-90"
            : isListening
              ? "bg-[#DC143C] text-white shadow-[0_0_16px_rgba(220,20,60,0.45)]"
              : "bg-inset text-ink hover:bg-hover-2 border border-line",
      )}
    >
      {/* Spinning progress ring around Stop button while generating */}
      {busy && (
        <svg
          className={cn(
            "pointer-events-none absolute -inset-[2px] size-10 text-[#DC143C]",
            !reduce && "animate-spin",
          )}
          style={{ animationDuration: "1.4s" }}
          viewBox="0 0 40 40"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="20"
            cy="20"
            r="18"
            stroke="currentColor"
            strokeOpacity="0.2"
            strokeWidth="2"
          />
          <path
            d="M20 2a18 18 0 0 1 18 18"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      )}
      <AnimatePresence mode="wait" initial={false}>
        {busy ? (
          <motion.span
            key="stop"
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.7, opacity: 0 }}
            transition={{ duration: 0.14 }}
          >
            <Square size={12} fill="currentColor" />
          </motion.span>
        ) : canSend ? (
          <motion.span
            key="send"
            initial={{ scale: 0.7, opacity: 0, y: 2 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.7, opacity: 0, y: -2 }}
            transition={{ duration: 0.14 }}
          >
            <ArrowUp size={17} strokeWidth={2.4} />
          </motion.span>
        ) : (
          <motion.span
            key="mic"
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.7, opacity: 0 }}
            transition={{ duration: 0.14 }}
          >
            <Mic size={16} strokeWidth={2.1} />
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

// ───────────── Controlled Shell for VIZRA Chat Integration ─────────────

export interface AIComposerShellProps {
  text: string;
  onTextChange: (value: string) => void;
  onSend: () => void;
  onStop: () => void;
  isStreaming: boolean;
  canSend: boolean;
  placeholder: string;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  isTemporaryChat?: boolean;
  isListening: boolean;
  listeningLabel?: string;
  onToggleMic: () => void;
  notice?: string | null;
  onDismissNotice?: () => void;
  onDropFiles: (files: File[]) => void;
  chipsSlot?: ReactNode;
  activeBannerSlot?: ReactNode;
  leftControlsSlot?: ReactNode;
  rightControlsSlot?: ReactNode;
  popoverSlot?: ReactNode;
  footerSlot?: ReactNode;
  soundEnabled?: boolean;
  className?: string;
}

export function AIComposerShell({
  text,
  onTextChange,
  onSend,
  onStop,
  isStreaming,
  canSend,
  placeholder,
  textareaRef,
  isTemporaryChat = false,
  isListening,
  listeningLabel,
  onToggleMic,
  notice,
  onDismissNotice,
  onDropFiles,
  chipsSlot,
  activeBannerSlot,
  leftControlsSlot,
  rightControlsSlot,
  popoverSlot,
  footerSlot,
  soundEnabled = true,
  className,
}: AIComposerShellProps) {
  const sfx = useComposerSound(soundEnabled, 0.55);
  const [drag, setDrag] = useState(false);
  const [taH, setTaH] = useState(26);
  const dragDepthRef = useRef(0);

  // Smooth auto-resize up to 6 lines (~168px)
  useLayoutEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "0px";
    const h = Math.min(168, Math.max(26, ta.scrollHeight));
    ta.style.height = `${h}px`;
    setTaH(h);
  }, [text, textareaRef]);

  const handleDragEnter = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragDepthRef.current += 1;
    if (!drag) {
      setDrag(true);
      sfx.tick({ freq: 2600, gain: 0.06 });
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setDrag(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragDepthRef.current = 0;
    setDrag(false);
    const list = Array.from(e.dataTransfer.files ?? []);
    if (list.length > 0) {
      sfx.note(880, { dur: 0.16, gain: 0.05, bell: 0.35 });
      onDropFiles(list);
    }
  };

  const handleKeyDown = (e: RKeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (isStreaming) {
        sfx.tick({ freq: 1800, gain: 0.07 });
        onStop();
      } else if (canSend) {
        sfx.whoosh(600, 1600, { dur: 0.2, gain: 0.05 });
        onSend();
      }
    }
  };

  return (
    <LayoutGroup>
      <div className={cn("relative w-full select-none", className)}>
        {popoverSlot}
        {activeBannerSlot}

        <motion.div
          layout="position"
          onDragEnter={handleDragEnter}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={cn(
            "relative w-full min-w-0 rounded-[26px] border bg-surface transition-all duration-200 overflow-visible",
            "shadow-[0_18px_48px_rgba(0,0,0,0.45)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.75)]",
            drag
              ? "border-[#DC143C] ring-2 ring-[#DC143C]/30 shadow-[0_0_28px_rgba(220,20,60,0.28)]"
              : isTemporaryChat
                ? "border-[#DC143C]/55 focus-within:border-[#DC143C] focus-within:shadow-[0_0_22px_rgba(220,20,60,0.22)]"
                : "border-line focus-within:border-line-strong",
          )}
        >
          {/* Drag-and-drop overlay */}
          <AnimatePresence>
            {drag && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.14 }}
                className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center rounded-[25px] bg-surface/92 backdrop-blur-sm border-2 border-dashed border-[#DC143C]"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                  <Paperclip size={15} className="text-[#DC143C]" />
                  <span>Drop files here to attach to Omnia</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Live Microphone Waveform Strip */}
          <AnimatePresence>
            {isListening && (
              <LiveWaveformStrip
                label={listeningLabel || "Listening for voice prompt…"}
                onStop={() => {
                  sfx.tick({ freq: 2000, gain: 0.06 });
                  onToggleMic();
                }}
              />
            )}
          </AnimatePresence>

          {/* Inline Notice */}
          <AnimatePresence>
            {notice && (
              <motion.div
                role="status"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="flex items-center justify-between gap-2 rounded-t-[25px] border-b border-[#DC143C]/30 bg-inset px-4 py-1.5 text-xs text-ink-2">
                  <span className="truncate">{notice}</span>
                  {onDismissNotice && (
                    <button
                      type="button"
                      onClick={onDismissNotice}
                      aria-label="Dismiss notice"
                      className="shrink-0 text-ink-3 hover:text-ink cursor-pointer"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Attachment Chips */}
          {chipsSlot}

          {/* Auto-Growing Textarea */}
          <div className="px-4 sm:px-5 pt-3.5 pb-2">
            <textarea
              ref={textareaRef}
              id="omnia-prompt-textarea"
              rows={1}
              value={text}
              onChange={(e) => onTextChange(e.target.value)}
              onKeyDown={handleKeyDown}
              aria-label="Message Omnia"
              placeholder={placeholder}
              style={{ height: `${taH}px` }}
              className="w-full resize-none bg-transparent font-sans text-sm sm:text-[15px] leading-relaxed text-ink placeholder:text-ink-3 focus:outline-none overflow-y-auto max-h-[168px]"
            />
          </div>

          {/* Bottom Toolbar */}
          <div className="flex items-center justify-between gap-2 px-3 sm:px-3.5 pb-2.5 pt-1">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              {leftControlsSlot}
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {rightControlsSlot}
              <ComposerSubmitButton
                busy={isStreaming}
                canSend={canSend}
                isListening={isListening}
                onSend={() => {
                  sfx.whoosh(600, 1600, { dur: 0.2, gain: 0.05 });
                  onSend();
                }}
                onStop={() => {
                  sfx.tick({ freq: 1800, gain: 0.07 });
                  onStop();
                }}
                onToggleMic={() => {
                  sfx.note(isListening ? 440 : 660, { dur: 0.14, gain: 0.05 });
                  onToggleMic();
                }}
              />
            </div>
          </div>
        </motion.div>

        {footerSlot}
      </div>
    </LayoutGroup>
  );
}

// ───────────── Standalone AIComposer Component (Default Export) ─────────────

type StandaloneMsg = {
  id: string;
  role: "user" | "ai";
  text: string;
  files?: ComposerFile[];
  state?: "thinking" | "writing" | "done" | "stopped";
};

type SpeechRec = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult:
    | ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void)
    | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

export default function AIComposer({
  placeholder = "Ask anything",
  models = DEFAULT_COMPOSER_MODELS,
  suggestions = SUGGESTIONS,
  onSend,
  sound = true,
  volume = 0.8,
  autoplay = false,
  className = "",
}: AIComposerProps) {
  const reduce = !!useReducedMotion();
  const sfx = useComposerSound(sound, volume);
  const uid = useId().replace(/:/g, "");
  const rootRef = useRef<HTMLDivElement>(null);
  const inView = useInView(rootRef, { margin: "100px" });
  const taRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const recRef = useRef<SpeechRec | null>(null);

  const [text, setText] = useState("");
  const [files, setFiles] = useState<ComposerFile[]>([]);
  const [model, setModel] = useState(models[1]?.id ?? models[0].id);
  const [web, setWeb] = useState(false);
  const [menu, setMenu] = useState<null | "model" | "add">(null);
  const [msgs, setMsgs] = useState<StandaloneMsg[]>([]);
  const [busy, setBusy] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const stopRef = useRef(false);

  const activeModel = models.find((m) => m.id === model) ?? models[0];

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTo({
        top: el.scrollHeight,
        behavior: reduce ? "auto" : "smooth",
      });
    }
  }, [msgs, reduce]);

  useEffect(() => {
    if (!menu) return;
    const off = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest?.(`[data-menu="${uid}"]`)) {
        setMenu(null);
      }
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setMenu(null);
    window.addEventListener("pointerdown", off);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("pointerdown", off);
      window.removeEventListener("keydown", esc);
    };
  }, [menu, uid]);

  useEffect(() => {
    if (!autoplay || !inView || msgs.length > 0) return;
    const timer = window.setTimeout(() => {
      void handleSend(suggestions[0]);
    }, 900);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoplay, inView]);

  const addFiles = (incoming: ComposerFile[]) => {
    if (!incoming.length) return;
    setFiles((cur) =>
      [...cur, ...incoming.filter((f) => !cur.some((c) => c.name === f.name))].slice(0, 6),
    );
    incoming.forEach((_, i) =>
      sfx.note(880 + i * 120, {
        dur: 0.16,
        gain: 0.05,
        at: i * 0.07,
        bell: 0.4,
      }),
    );
  };

  const onPick = (e: ChangeEvent<HTMLInputElement>) => {
    const list = Array.from(e.target.files ?? []);
    addFiles(
      list.map((f, i) => ({
        id: `${f.name}-${Date.now()}-${i}`,
        name: f.name,
        size: f.size,
        kind: inferComposerFileKind(f),
      })),
    );
    e.target.value = "";
  };

  const handleToggleMic = () => {
    if (isListening) {
      recRef.current?.stop();
      recRef.current = null;
      setIsListening(false);
      return;
    }
    const SR =
      (window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRec })
        .webkitSpeechRecognition;
    if (!SR) return;
    const rec = new SR();
    rec.continuous = false;
    rec.interimResults = true;
    rec.lang = "en-US";
    rec.onresult = (e) => {
      const transcript = Array.from(e.results)
        .map((r) => r[0]?.transcript ?? "")
        .join("");
      if (transcript) setText(transcript);
    };
    rec.onend = () => {
      setIsListening(false);
      recRef.current = null;
    };
    recRef.current = rec;
    setIsListening(true);
    rec.start();
  };

  const handleSend = async (override?: string) => {
    const body = (override ?? text).trim();
    if (busy) {
      stopRef.current = true;
      return;
    }
    if (!body && files.length === 0) return;

    const sent = files;
    const id = `${Date.now()}`;
    stopRef.current = false;
    setBusy(true);
    setText("");
    setFiles([]);
    setMsgs((prev) => [
      ...prev.slice(-4),
      { id: `u${id}`, role: "user", text: body || `Analyze ${sent.length} attached file(s)`, files: sent },
      { id: `a${id}`, role: "ai", text: "", state: "thinking" },
    ]);

    try {
      const reply = onSend
        ? await onSend({ text: body, files: sent, model, web })
        : await new Promise<string>((resolve) =>
            window.setTimeout(() => resolve(DEMO_REPLY), 650),
          );

      if (stopRef.current) {
        setMsgs((prev) =>
          prev.map((m) =>
            m.id === `a${id}`
              ? { ...m, text: m.text || "Stopped.", state: "stopped" }
              : m,
          ),
        );
      } else {
        setMsgs((prev) =>
          prev.map((m) =>
            m.id === `a${id}` ? { ...m, text: reply, state: "done" } : m,
          ),
        );
        sfx.note(587.33, { dur: 0.22, gain: 0.05 });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div ref={rootRef} className={cn("mx-auto w-full max-w-2xl space-y-4", className)}>
      <input
        ref={fileRef}
        type="file"
        multiple
        onChange={onPick}
        className="hidden"
        aria-label="Upload files"
      />

      {/* Conversation thread (uses StreamingText writing animation) */}
      {msgs.length > 0 && (
        <div
          ref={scrollRef}
          className="max-h-72 space-y-3 overflow-y-auto px-1"
        >
          {msgs.map((msg) => (
            <div
              key={msg.id}
              className={cn(
                "flex flex-col gap-1.5",
                msg.role === "user" ? "items-end" : "items-start",
              )}
            >
              {msg.files && msg.files.length > 0 && (
                <div className="flex flex-wrap justify-end gap-1.5">
                  {msg.files.map((f) => (
                    <ComposerFileChip key={f.id} file={f} />
                  ))}
                </div>
              )}
              {msg.role === "user" ? (
                <div className="max-w-[85%] rounded-2xl border border-line bg-inset px-3.5 py-2 text-sm text-ink">
                  {msg.text}
                </div>
              ) : (
                <div className="w-full space-y-1.5">
                  {msg.state === "thinking" ? (
                    <span className="text-xs font-medium text-ink-2 animate-pulse">
                      Omnia is thinking…
                    </span>
                  ) : (
                    <>
                      <StreamingText
                        content={msg.text}
                        isStreaming={msg.state === "writing"}
                        animate={true}
                      />
                      {msg.state === "done" && (
                        <div className="flex items-center gap-1 pt-1 text-ink-3">
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(msg.text).catch(() => {});
                              setCopiedId(msg.id);
                              window.setTimeout(() => setCopiedId(null), 1500);
                            }}
                            aria-label="Copy reply"
                            className="flex size-6 items-center justify-center rounded-md hover:bg-hover-2 hover:text-ink cursor-pointer"
                          >
                            {copiedId === msg.id ? <Check size={13} /> : <Copy size={13} />}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleSend(msgs[msgs.length - 2]?.text)}
                            aria-label="Retry"
                            className="flex size-6 items-center justify-center rounded-md hover:bg-hover-2 hover:text-ink cursor-pointer"
                          >
                            <RotateCw size={13} />
                          </button>
                          <button
                            type="button"
                            aria-label="Helpful"
                            className="flex size-6 items-center justify-center rounded-md hover:bg-hover-2 hover:text-ink cursor-pointer"
                          >
                            <ThumbsUp size={13} />
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Suggestion chips when thread is empty */}
      {msgs.length === 0 && suggestions.length > 0 && (
        <div className="flex flex-wrap gap-1.5 px-1">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => void handleSend(s)}
              className="rounded-full border border-line bg-inset px-3 py-1.5 text-xs text-ink-2 transition-colors hover:bg-hover-2 hover:text-ink cursor-pointer"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      <AIComposerShell
        text={text}
        onTextChange={setText}
        onSend={() => void handleSend()}
        onStop={() => {
          stopRef.current = true;
          setBusy(false);
        }}
        isStreaming={busy}
        canSend={text.trim().length > 0 || files.length > 0}
        placeholder={placeholder}
        textareaRef={taRef}
        isListening={isListening}
        onToggleMic={handleToggleMic}
        onDropFiles={(dropped) =>
          addFiles(
            dropped.map((f, i) => ({
              id: `${f.name}-${Date.now()}-${i}`,
              name: f.name,
              size: f.size,
              kind: inferComposerFileKind(f),
            })),
          )
        }
        soundEnabled={sound}
        chipsSlot={
          files.length > 0 ? (
            <div className="flex flex-wrap gap-1.5 px-4 pt-3">
              <AnimatePresence>
                {files.map((f) => (
                  <ComposerFileChip
                    key={f.id}
                    file={f}
                    onRemove={() => setFiles((cur) => cur.filter((c) => c.id !== f.id))}
                  />
                ))}
              </AnimatePresence>
            </div>
          ) : null
        }
        leftControlsSlot={
          <>
            {/* + Attach popover */}
            <div className="relative" data-menu={uid}>
              <button
                type="button"
                onClick={() => setMenu((m) => (m === "add" ? null : "add"))}
                aria-label="Attach files"
                aria-expanded={menu === "add"}
                className={cn(
                  "flex size-8 items-center justify-center rounded-full border text-ink-2 transition-colors cursor-pointer",
                  menu === "add"
                    ? "border-line-strong bg-hover-2 text-ink"
                    : "border-transparent hover:border-line hover:bg-hover hover:text-ink",
                )}
              >
                <Plus
                  size={16}
                  className={cn("transition-transform duration-150", menu === "add" && "rotate-45")}
                />
              </button>
              <AnimatePresence>
                {menu === "add" && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.96 }}
                    transition={{ duration: 0.14 }}
                    className="absolute bottom-full left-0 z-50 mb-2 w-48 rounded-2xl border border-line bg-surface p-1.5 shadow-xl"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setMenu(null);
                        fileRef.current?.click();
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs text-ink-2 hover:bg-hover hover:text-ink cursor-pointer"
                    >
                      <Paperclip size={13} />
                      <span>Upload files</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenu(null);
                        addFiles([
                          {
                            id: `link-${Date.now()}`,
                            name: "vizra.vercel.app",
                            size: 12000,
                            kind: "link",
                          },
                        ]);
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs text-ink-2 hover:bg-hover hover:text-ink cursor-pointer"
                    >
                      <Link2 size={13} />
                      <span>Attach link</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Model Pill Menu */}
            <div className="relative" data-menu={uid}>
              <button
                type="button"
                onClick={() => setMenu((m) => (m === "model" ? null : "model"))}
                aria-expanded={menu === "model"}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-transparent px-2.5 text-xs font-medium text-ink-2 transition-colors hover:border-line hover:bg-hover hover:text-ink cursor-pointer"
              >
                <ComposerModelIcon kind={activeModel.icon} size={13} className="text-[#DC143C]" />
                <span>{activeModel.name}</span>
                <ChevronDown
                  size={12}
                  className={cn("transition-transform duration-150", menu === "model" && "rotate-180")}
                />
              </button>
              <AnimatePresence>
                {menu === "model" && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.96 }}
                    transition={{ duration: 0.14 }}
                    className="absolute bottom-full left-0 z-50 mb-2 w-60 rounded-2xl border border-line bg-surface p-1.5 shadow-xl"
                  >
                    {models.map((item) => {
                      const active = item.id === activeModel.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setModel(item.id);
                            setMenu(null);
                            sfx.tick({ freq: 2900, gain: 0.06 });
                          }}
                          className={cn(
                            "flex w-full items-start justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer",
                            active ? "bg-hover-2 text-ink" : "text-ink-2 hover:bg-hover hover:text-ink",
                          )}
                        >
                          <div className="flex items-start gap-2">
                            <ComposerModelIcon
                              kind={item.icon}
                              size={13}
                              className="mt-0.5 shrink-0 text-[#DC143C]"
                            />
                            <div>
                              <div className="text-xs font-semibold text-ink">{item.name}</div>
                              <div className="text-[11px] text-ink-3">{item.note}</div>
                            </div>
                          </div>
                          {active && <Check size={13} className="mt-0.5 shrink-0 text-[#DC143C]" />}
                        </button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Web Search Toggle */}
            <button
              type="button"
              onClick={() => {
                setWeb((w) => !w);
                sfx.tick({ freq: web ? 2100 : 3200, gain: 0.06 });
              }}
              aria-pressed={web}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors cursor-pointer",
                web
                  ? "border-[#DC143C]/50 bg-[#DC143C]/15 text-[#DC143C]"
                  : "border-transparent text-ink-2 hover:border-line hover:bg-hover hover:text-ink",
              )}
            >
              <Globe size={13} />
              <span>Web</span>
            </button>
          </>
        }
      />
    </div>
  );
}
