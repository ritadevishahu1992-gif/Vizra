import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  CornerDownRight,
  Globe,
  RotateCw,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { cn } from "@/lib/utils";

/* ──────────────────────────────────
 * STREAMING TEXT
 * Words resolve out of blur, inline citations appear in
 * context, then actions and follow-up prompts become usable.
 * Supports both live chat streaming (passing `content`) and
 * standalone preview mode (no props).
 * ────────────────────────────────── */

const DEMO_WORD_MS = 80;
const DEMO_HOLD_MS = 3400;

export interface StreamingSource {
  name: string;
  domain: string;
  href: string;
  image?: string;
}

export interface StreamingFollowUp {
  id?: string;
  label: string;
  onSelect?: () => void;
}

export interface StreamingTextProps {
  /** Live assistant message text. Omit to run the built-in preview loop. */
  content?: string;
  /** True while tokens are actively streaming from the AI backend. */
  isStreaming?: boolean;
  /** Animate word-by-word reveal when content arrives. Set false for historic messages. */
  animate?: boolean;
  /** Optional sources for inline citation chips & collapsible source drawer. */
  sources?: StreamingSource[];
  /** Optional follow-up prompts revealed with staggered fade-up once writing completes. */
  followUps?: StreamingFollowUp[];
  /** Rich renderer (e.g. MarkdownRenderer) shown once word-by-word reveal finishes. */
  renderSettled?: (content: string) => React.ReactNode;
  /** Called once the visual writing animation reaches the end of a completed response. */
  onWritingComplete?: () => void;
  /** Optional built-in compact action bar handlers (used when rendered standalone). */
  showBuiltInActions?: boolean;
  onCopy?: () => void;
  onRetry?: () => void;
  className?: string;
}

type Token = { text: string; cite?: boolean; sourceIndex?: number };

const DEMO_TOKENS: Token[] = [
  ..."Pistachio is your fastest-growing flavor — sales are up 23% this month and margins beat vanilla by 8 points."
    .split(" ")
    .map((text) => ({ text })),
  { text: "", cite: true, sourceIndex: 0 },
  ..."Stone-fruit flavors are trending in the same range."
    .split(" ")
    .map((text) => ({ text })),
];

const DEMO_FOLLOW_UPS: StreamingFollowUp[] = [
  { id: "winter", label: "Which flavors sell best in winter" },
  { id: "margins", label: "Compare gelato and soft serve margins" },
];

const SOURCE_IMAGES = {
  scoop:
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='16' fill='%231f7a5f'/%3E%3Cpath d='M20 36c0 7 5.4 12 12 12s12-5 12-12H20Z' fill='%23fff'/%3E%3Ccircle cx='32' cy='25' r='11' fill='%23bff3dd'/%3E%3Cpath d='M24 24c4-7 13-7 17 0' fill='none' stroke='%231f7a5f' stroke-width='4' stroke-linecap='round'/%3E%3C/svg%3E",
  trends:
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='16' fill='%232f6fec'/%3E%3Cpath d='M15 43 27 31l8 7 14-18' fill='none' stroke='%23fff' stroke-width='7' stroke-linecap='round' stroke-linejoin='round'/%3E%3Ccircle cx='49' cy='20' r='5' fill='%23bfe0ff'/%3E%3C/svg%3E",
  market:
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='16' fill='%23e56d24'/%3E%3Cpath d='M17 45V25h8v20h-8Zm11 0V16h8v29h-8Zm11 0V30h8v15h-8Z' fill='%23fff'/%3E%3Cpath d='M16 49h32' stroke='%23ffd6b8' stroke-width='4' stroke-linecap='round'/%3E%3C/svg%3E",
};

const DEMO_SOURCES: StreamingSource[] = [
  {
    name: "Scoop Data",
    domain: "scoopdata.io",
    href: "https://scoopdata.io/",
    image: SOURCE_IMAGES.scoop,
  },
  {
    name: "Trends Index",
    domain: "trends.google.com",
    href: "https://trends.google.com/trends/",
    image: SOURCE_IMAGES.trends,
  },
  {
    name: "Market Basket",
    domain: "marketbasket.io",
    href: "https://marketbasket.io/",
    image: SOURCE_IMAGES.market,
  },
];

function sanitizeHref(href: string): string {
  const trimmed = href.trim();
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith("/")) {
    return trimmed;
  }
  return "#";
}

function SourceChip({ source }: { source: StreamingSource }) {
  const safeHref = sanitizeHref(source.href);
  const isExternal = /^https?:\/\//i.test(safeHref);
  return (
    <a
      href={safeHref}
      target={isExternal ? "_blank" : undefined}
      rel={isExternal ? "noopener noreferrer" : undefined}
      className="ml-0.5 mr-1 inline-flex h-[18px] translate-y-[-1px] items-center gap-1 rounded-[5px] bg-inset pr-1.5 pl-[3px] align-middle font-mono text-[10.5px] text-ink-2 shadow-hairline transition-colors duration-150 hover:bg-hover hover:text-ink"
      style={{ animation: "pop-in 250ms cubic-bezier(0.23,1,0.32,1) both" }}
    >
      {source.image ? (
        <img
          src={source.image}
          alt=""
          width={12}
          height={12}
          loading="lazy"
          decoding="async"
          className="source-avatar size-3 rounded-[3px] object-cover"
        />
      ) : (
        <Globe size={10} className="shrink-0 text-ink-3" />
      )}
      <span className="max-w-[140px] truncate">{source.domain}</span>
    </a>
  );
}

/**
 * Tokenizes live assistant text into words + preserved line breaks + inline [n] citations
 * so words smoothly resolve out of blur while streaming before rich Markdown settles.
 */
function tokenizeLiveContent(
  text: string,
  sources: StreamingSource[],
): Array<{ type: "word" | "newline" | "cite"; text: string; sourceIndex?: number }> {
  const result: Array<{
    type: "word" | "newline" | "cite";
    text: string;
    sourceIndex?: number;
  }> = [];
  const lines = text.split("\n");
  lines.forEach((line, lineIdx) => {
    const parts = line.split(/(\s+|\[\d+\])/);
    for (const part of parts) {
      if (!part) continue;
      if (/^\s+$/.test(part)) continue;
      const citeMatch = part.match(/^\[(\d+)\]$/);
      if (citeMatch && sources.length > 0) {
        const idx = Number(citeMatch[1]) - 1;
        if (idx >= 0 && idx < sources.length) {
          result.push({ type: "cite", text: part, sourceIndex: idx });
          continue;
        }
      }
      result.push({ type: "word", text: part });
    }
    if (lineIdx < lines.length - 1) {
      result.push({ type: "newline", text: "\n" });
    }
  });
  return result;
}

/**
 * Standalone Demo Component (matches original self-looping preview when rendered without props).
 */
function StreamingTextPreview({ className }: { className?: string }) {
  const [count, setCount] = useState(0);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [vote, setVote] = useState<"up" | "down" | null>(null);
  const done = count >= DEMO_TOKENS.length;

  useEffect(() => {
    const t = setTimeout(
      () => setCount((c) => (c >= DEMO_TOKENS.length ? 0 : c + 1)),
      done ? DEMO_HOLD_MS : DEMO_WORD_MS,
    );
    return () => clearTimeout(t);
  }, [count, done]);

  const handleCopy = () => {
    const plain = DEMO_TOKENS.filter((t) => !t.cite)
      .map((t) => t.text)
      .join(" ");
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(plain).catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className={cn("min-h-[13rem] w-full max-w-95", className)}>
      <p className="text-[13px] leading-relaxed text-ink">
        {DEMO_TOKENS.slice(0, count).map((token, i) =>
          token.cite ? (
            <SourceChip key={i} source={DEMO_SOURCES[token.sourceIndex ?? 0]} />
          ) : (
            <span
              key={i}
              className="stream-word-token inline"
              style={{
                animation:
                  "stream-word-resolve 260ms cubic-bezier(0.23,1,0.32,1) both",
              }}
            >
              {token.text}{" "}
            </span>
          ),
        )}
        {!done && (
          <span
            className="ml-0.5 inline-block h-3 w-0.5 translate-y-0.5 rounded-full bg-ink"
            style={{ animation: "fade-in 150ms ease-out both" }}
          />
        )}
      </p>

      {/* Action icons row */}
      <div
        className="mt-2 flex items-center gap-0.5 transition-opacity duration-300"
        style={{ opacity: done ? 1 : 0, pointerEvents: done ? "auto" : "none" }}
      >
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copy response"
          className="flex size-6 items-center justify-center rounded-[6px] text-ink-3 transition-colors duration-100 hover:bg-hover-2 hover:text-ink-2 cursor-pointer"
        >
          {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
        </button>
        <button
          type="button"
          onClick={() => setCount(0)}
          aria-label="Replay response"
          className="flex size-6 items-center justify-center rounded-[6px] text-ink-3 transition-colors duration-100 hover:bg-hover-2 hover:text-ink-2 cursor-pointer"
        >
          <RotateCw size={14} />
        </button>
        <button
          type="button"
          onClick={() => setVote((v) => (v === "up" ? null : "up"))}
          aria-label="Mark helpful"
          className={cn(
            "flex size-6 items-center justify-center rounded-[6px] transition-colors duration-100 hover:bg-hover-2 cursor-pointer",
            vote === "up" ? "text-emerald-400" : "text-ink-3 hover:text-ink-2",
          )}
        >
          <ThumbsUp size={14} />
        </button>
        <button
          type="button"
          onClick={() => setVote((v) => (v === "down" ? null : "down"))}
          aria-label="Mark unhelpful"
          className={cn(
            "flex size-6 items-center justify-center rounded-[6px] transition-colors duration-100 hover:bg-hover-2 cursor-pointer",
            vote === "down" ? "text-[#eb3b2d]" : "text-ink-3 hover:text-ink-2",
          )}
        >
          <ThumbsDown size={14} />
        </button>

        <button
          type="button"
          aria-expanded={sourcesOpen}
          onClick={() => setSourcesOpen((current) => !current)}
          className="ml-1.5 flex items-center gap-1.5 rounded-[6px] px-1 py-0.5 text-left transition-colors duration-150 hover:bg-hover cursor-pointer"
        >
          <span className="flex -space-x-1">
            {DEMO_SOURCES.map((source) => (
              <img
                key={source.domain}
                src={source.image}
                alt=""
                width={14}
                height={14}
                loading="lazy"
                decoding="async"
                className="source-avatar size-3.5 rounded-full bg-surface shadow-[0_0_0_1.5px_var(--canvas)]"
              />
            ))}
          </span>
          <span className="text-[12px] text-ink-2">
            {DEMO_SOURCES.length} sources
          </span>
        </button>
      </div>

      <div
        className="grid transition-[grid-template-rows,opacity] duration-300"
        style={{
          gridTemplateRows: done && sourcesOpen ? "1fr" : "0fr",
          opacity: done && sourcesOpen ? 1 : 0,
          transitionTimingFunction: "cubic-bezier(0.23, 1, 0.32, 1)",
        }}
      >
        <div className="overflow-hidden">
          <div className="mt-1.5 flex flex-col rounded-control bg-inset p-1 shadow-hairline">
            {DEMO_SOURCES.map((source) => (
              <a
                key={source.domain}
                href={source.href}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 rounded-[6px] px-1.5 py-1 text-[12px] text-ink-2 transition-colors duration-150 hover:bg-hover hover:text-ink"
              >
                <img
                  src={source.image}
                  alt=""
                  width={16}
                  height={16}
                  loading="lazy"
                  decoding="async"
                  className="source-avatar size-4 rounded-[4px]"
                />
                <span className="animated-underline">{source.name}</span>
                <span className="ml-auto font-mono text-[10.5px] text-ink-3">
                  {source.domain}
                </span>
              </a>
            ))}
          </div>
        </div>
      </div>

      {/* Follow-ups */}
      <div
        className="mt-2.5 transition-opacity duration-300"
        style={{ opacity: done ? 1 : 0, pointerEvents: done ? "auto" : "none" }}
      >
        <p className="text-[12px] font-medium text-ink-2">Follow-ups</p>
        <div className="mt-0.5 flex flex-col">
          {DEMO_FOLLOW_UPS.map((item, i) => (
            <button
              key={item.label}
              type="button"
              className="-mx-1.5 flex items-center gap-2 border-b border-line px-1.5 py-1.5 text-left text-[12.5px] text-ink transition-colors duration-100 hover:bg-hover-2 cursor-pointer"
              style={
                done
                  ? {
                      animation: `fade-up 350ms cubic-bezier(0.23,1,0.32,1) ${i * 90}ms both`,
                    }
                  : { opacity: 0 }
              }
            >
              <CornerDownRight size={12} className="shrink-0 text-ink-3" />
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * StreamingText — Live AI Chat Writing Animation & Standalone Preview
 *
 * When `content` is provided, renders a smooth blur-to-sharp word-by-word writing
 * animation with inline citation chips and cursor bar while streaming, then
 * seamlessly transitions into `renderSettled` (MarkdownRenderer) once complete.
 */
export function StreamingText({
  content,
  isStreaming = false,
  animate = true,
  sources = [],
  followUps,
  renderSettled,
  onWritingComplete,
  showBuiltInActions = false,
  onCopy,
  onRetry,
  className,
}: StreamingTextProps) {
  // Standalone demo mode when called with no `content` prop
  if (content === undefined) {
    return <StreamingTextPreview className={className} />;
  }

  return (
    <LiveStreamingText
      content={content}
      isStreaming={isStreaming}
      animate={animate}
      sources={sources}
      followUps={followUps}
      renderSettled={renderSettled}
      onWritingComplete={onWritingComplete}
      showBuiltInActions={showBuiltInActions}
      onCopy={onCopy}
      onRetry={onRetry}
      className={className}
    />
  );
}

function LiveStreamingText({
  content,
  isStreaming,
  animate,
  sources,
  followUps,
  renderSettled,
  onWritingComplete,
  showBuiltInActions,
  onCopy,
  onRetry,
  className,
}: Required<Pick<StreamingTextProps, "content" | "isStreaming" | "animate" | "sources">> &
  Pick<
    StreamingTextProps,
    "followUps" | "renderSettled" | "onWritingComplete" | "showBuiltInActions" | "onCopy" | "onRetry" | "className"
  >) {
  const tokens = useMemo(
    () => tokenizeLiveContent(content, sources),
    [content, sources],
  );

  // Animate whenever `animate` is enabled (true for newly generated messages, false for historic ones)
  const shouldAnimateRef = useRef<boolean>(animate);
  if (animate && isStreaming) {
    shouldAnimateRef.current = true;
  }

  const [revealedCount, setRevealedCount] = useState<number>(() =>
    shouldAnimateRef.current ? 0 : tokens.length,
  );
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const completedNotifiedRef = useRef<boolean>(false);

  // Reset if a message is regenerated from empty
  useEffect(() => {
    if (content.length === 0) {
      setRevealedCount(0);
      completedNotifiedRef.current = false;
    }
  }, [content.length]);

  // Smooth word-by-word reveal paced adaptively so short replies resolve crisply
  // and long multi-paragraph replies stay snappy without lagging behind SSE tokens.
  useEffect(() => {
    if (!shouldAnimateRef.current) {
      setRevealedCount(tokens.length);
      return;
    }
    if (revealedCount >= tokens.length) {
      return;
    }

    const backlog = tokens.length - revealedCount;
    const step = backlog > 60 ? 6 : backlog > 24 ? 3 : backlog > 10 ? 2 : 1;
    const intervalMs = backlog > 30 ? 22 : backlog > 12 ? 36 : 55;

    const timer = window.setTimeout(() => {
      setRevealedCount((prev) => Math.min(tokens.length, prev + step));
    }, intervalMs);

    return () => window.clearTimeout(timer);
  }, [revealedCount, tokens.length]);

  const isWritingDone = !isStreaming && revealedCount >= tokens.length;

  useEffect(() => {
    if (isWritingDone && !completedNotifiedRef.current) {
      completedNotifiedRef.current = true;
      onWritingComplete?.();
    }
  }, [isWritingDone, onWritingComplete]);

  // Once streaming + word animation has finished, render rich Markdown seamlessly
  const showSettled = isWritingDone && Boolean(renderSettled);

  return (
    <div className={cn("w-full", className)}>
      {showSettled && renderSettled ? (
        <div
          style={{
            animation: shouldAnimateRef.current
              ? "fade-in 180ms ease-out both"
              : undefined,
          }}
        >
          {renderSettled(content)}
        </div>
      ) : (
        <div className="text-sm md:text-base leading-relaxed text-ink break-words whitespace-pre-wrap">
          {tokens.slice(0, revealedCount).map((token, i) => {
            if (token.type === "newline") {
              return <br key={`br-${i}`} />;
            }
            if (token.type === "cite" && token.sourceIndex !== undefined && sources[token.sourceIndex]) {
              return <SourceChip key={`cite-${i}`} source={sources[token.sourceIndex]} />;
            }
            return (
              <span
                key={`tok-${i}`}
                className="stream-word-token inline"
                style={{
                  animation:
                    "stream-word-resolve 240ms cubic-bezier(0.23,1,0.32,1) both",
                }}
              >
                {token.text}{" "}
              </span>
            );
          })}
          {!isWritingDone && (
            <span
              aria-hidden="true"
              className="ml-0.5 inline-block h-3.5 w-0.5 translate-y-0.5 rounded-full bg-ink motion-reduce:animate-none"
              style={{ animation: "fade-in 150ms ease-out both" }}
            />
          )}
        </div>
      )}

      {/* Optional compact action bar + inline source drawer when used standalone */}
      {showBuiltInActions && (
        <>
          <div
            className="mt-2 flex items-center gap-0.5 transition-opacity duration-300"
            style={{
              opacity: isWritingDone ? 1 : 0,
              pointerEvents: isWritingDone ? "auto" : "none",
            }}
          >
            {onCopy && (
              <button
                type="button"
                onClick={onCopy}
                aria-label="Copy response"
                className="flex size-6 items-center justify-center rounded-[6px] text-ink-3 transition-colors duration-100 hover:bg-hover-2 hover:text-ink-2 cursor-pointer"
              >
                <Copy size={14} />
              </button>
            )}
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                aria-label="Regenerate response"
                className="flex size-6 items-center justify-center rounded-[6px] text-ink-3 transition-colors duration-100 hover:bg-hover-2 hover:text-ink-2 cursor-pointer"
              >
                <RotateCw size={14} />
              </button>
            )}
            {sources.length > 0 && (
              <button
                type="button"
                aria-expanded={sourcesOpen}
                onClick={() => setSourcesOpen((current) => !current)}
                className="ml-1.5 flex items-center gap-1.5 rounded-[6px] px-1 py-0.5 text-left transition-colors duration-150 hover:bg-hover cursor-pointer"
              >
                <span className="flex -space-x-1">
                  {sources.slice(0, 3).map((source) =>
                    source.image ? (
                      <img
                        key={source.domain + source.href}
                        src={source.image}
                        alt=""
                        width={14}
                        height={14}
                        loading="lazy"
                        decoding="async"
                        className="source-avatar size-3.5 rounded-full bg-surface shadow-[0_0_0_1.5px_var(--canvas)] object-cover"
                      />
                    ) : (
                      <span
                        key={source.domain + source.href}
                        className="flex size-3.5 items-center justify-center rounded-full bg-inset text-ink-3 shadow-[0_0_0_1.5px_var(--canvas)]"
                      >
                        <Globe size={9} />
                      </span>
                    ),
                  )}
                </span>
                <span className="text-[12px] text-ink-2">
                  {sources.length} {sources.length === 1 ? "source" : "sources"}
                </span>
              </button>
            )}
          </div>

          {sources.length > 0 && (
            <div
              className="grid transition-[grid-template-rows,opacity] duration-300"
              style={{
                gridTemplateRows: isWritingDone && sourcesOpen ? "1fr" : "0fr",
                opacity: isWritingDone && sourcesOpen ? 1 : 0,
                transitionTimingFunction: "cubic-bezier(0.23, 1, 0.32, 1)",
              }}
            >
              <div className="overflow-hidden">
                <div className="mt-1.5 flex flex-col rounded-control bg-inset p-1 shadow-hairline">
                  {sources.map((source) => (
                    <a
                      key={source.domain + source.href}
                      href={sanitizeHref(source.href)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 rounded-[6px] px-1.5 py-1 text-[12px] text-ink-2 transition-colors duration-150 hover:bg-hover hover:text-ink"
                    >
                      {source.image ? (
                        <img
                          src={source.image}
                          alt=""
                          width={16}
                          height={16}
                          loading="lazy"
                          decoding="async"
                          className="source-avatar size-4 rounded-[4px] object-cover"
                        />
                      ) : (
                        <Globe size={13} className="shrink-0 text-ink-3" />
                      )}
                      <span className="animated-underline truncate">{source.name}</span>
                      <span className="ml-auto font-mono text-[10.5px] text-ink-3 shrink-0">
                        {source.domain}
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Staggered Follow-ups */}
      {followUps && followUps.length > 0 && (
        <div
          className="mt-3 transition-opacity duration-300"
          style={{
            opacity: isWritingDone ? 1 : 0,
            pointerEvents: isWritingDone ? "auto" : "none",
          }}
        >
          <p className="text-[12px] font-medium text-ink-2">Follow-ups</p>
          <div className="mt-0.5 flex flex-col">
            {followUps.map((item, i) => (
              <button
                key={item.id || item.label}
                type="button"
                onClick={item.onSelect}
                className="-mx-1.5 flex items-center gap-2 border-b border-line px-1.5 py-1.5 text-left text-[12.5px] text-ink transition-colors duration-100 hover:bg-hover-2 cursor-pointer"
                style={
                  isWritingDone
                    ? {
                        animation: `fade-up 350ms cubic-bezier(0.23,1,0.32,1) ${i * 90}ms both`,
                      }
                    : { opacity: 0 }
                }
              >
                <CornerDownRight size={12} className="shrink-0 text-ink-3" />
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default StreamingText;
