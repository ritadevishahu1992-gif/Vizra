import React from 'react';
import { renderLatexToHtml } from '../../lib/katex';
import type { BlogBlock, BlogPost, BlogSource } from '../../data/blog/types';

interface BlogRichTextProps {
  text: string;
  sources?: BlogSource[];
  className?: string;
  citationIdPrefix?: string;
  onCitationClick?: (sourceId: number, anchorId: string) => void;
}

type InlineToken =
  | { kind: 'text'; value: string }
  | { kind: 'math'; value: string }
  | { kind: 'code'; value: string }
  | { kind: 'boldItalic'; value: string }
  | { kind: 'bold'; value: string }
  | { kind: 'italic'; value: string }
  | { kind: 'citation'; ids: number[] };

/**
 * Tokenizes editorial prose containing inline LaTeX ($...$), inline code (`...`),
 * bold-italic (***...***), bold (**...**), citations ([1], [1, 2]), and italic (*...*).
 */
export function tokenizeInline(input: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  const pattern =
    /(?<!\\)\$\$([^$\n]+?)(?<!\\)\$\$|(?<!\\)\$([^$\n]+?)(?<!\\)\$|`([^`\n]+?)`|\*\*\*([^*\n]+?)\*\*\*|\*\*([^*\n]+?)\*\*|\[(\d+(?:\s*,\s*\d+)*)\]|\*([^*\n]+?)\*/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(input)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ kind: 'text', value: input.slice(lastIndex, match.index) });
    }

    if (match[1] !== undefined) {
      tokens.push({ kind: 'math', value: match[1] });
    } else if (match[2] !== undefined) {
      tokens.push({ kind: 'math', value: match[2] });
    } else if (match[3] !== undefined) {
      tokens.push({ kind: 'code', value: match[3] });
    } else if (match[4] !== undefined) {
      tokens.push({ kind: 'boldItalic', value: match[4] });
    } else if (match[5] !== undefined) {
      tokens.push({ kind: 'bold', value: match[5] });
    } else if (match[6] !== undefined) {
      const ids = match[6]
        .split(',')
        .map((part) => Number(part.trim()))
        .filter((n) => Number.isFinite(n) && n > 0);
      tokens.push({ kind: 'citation', ids });
    } else if (match[7] !== undefined) {
      tokens.push({ kind: 'italic', value: match[7] });
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < input.length) {
    tokens.push({ kind: 'text', value: input.slice(lastIndex) });
  }

  return tokens;
}

function collectCitationIdsFromText(
  text: string,
  prefix: string,
  counts: Map<number, number>,
  firstMap: Map<number, string>
) {
  const tokens = tokenizeInline(text);
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token.kind === 'boldItalic' || token.kind === 'bold') {
      collectCitationIdsFromText(token.value, `${prefix}-n${i}`, counts, firstMap);
      continue;
    }
    if (token.kind !== 'citation') continue;
    for (const id of token.ids) {
      const occ = counts.get(id) ?? 0;
      counts.set(id, occ + 1);
      const anchorId = `${prefix}-c${id}-${occ}`;
      if (!firstMap.has(id)) {
        firstMap.set(id, anchorId);
      }
    }
  }
}

function scanBlockForFirstCitations(
  block: BlogBlock,
  prefix: string,
  counts: Map<number, number>,
  firstMap: Map<number, string>
) {
  switch (block.type) {
    case 'paragraph':
      collectCitationIdsFromText(block.text, prefix, counts, firstMap);
      break;
    case 'callout':
      collectCitationIdsFromText(block.text, prefix, counts, firstMap);
      break;
    case 'list':
      block.items.forEach((item, idx) =>
        collectCitationIdsFromText(item, `${prefix}-li${idx}`, counts, firstMap)
      );
      break;
    case 'table':
      block.rows.forEach((row, rIdx) =>
        row.forEach((cell, cIdx) =>
          collectCitationIdsFromText(
            cell,
            `${prefix}-r${rIdx}-c${cIdx}`,
            counts,
            firstMap
          )
        )
      );
      break;
    default:
      break;
  }
}

/**
 * Computes the deterministic first inline DOM anchor ID for each source ID in an article,
 * enabling bidirectional "Return to article" links from #sources across all 30 monographs.
 */
export function buildFirstCitationAnchorMap(post: BlogPost): Map<number, string> {
  const firstMap = new Map<number, string>();
  const counts = new Map<number, number>();

  post.keyTakeaways.forEach((point, idx) => {
    collectCitationIdsFromText(point, `cite-a${post.number}-kt${idx}`, counts, firstMap);
  });

  post.sections.forEach((section, sIdx) => {
    section.blocks.forEach((block, bIdx) => {
      scanBlockForFirstCitations(
        block,
        `cite-a${post.number}-s${sIdx}-b${bIdx}`,
        counts,
        firstMap
      );
    });
  });

  post.faqs.forEach((faq, fIdx) => {
    collectCitationIdsFromText(
      faq.answer,
      `cite-a${post.number}-faq${fIdx}`,
      counts,
      firstMap
    );
  });

  return firstMap;
}

export const BlogRichText: React.FC<BlogRichTextProps> = ({
  text,
  sources,
  className,
  citationIdPrefix = 'cite',
  onCitationClick,
}) => {
  const sourceMap = React.useMemo(() => {
    const map = new Map<number, BlogSource>();
    if (sources) {
      for (const s of sources) {
        map.set(s.id, s);
      }
    }
    return map;
  }, [sources]);

  const tokens = React.useMemo(() => tokenizeInline(text), [text]);

  // Deterministic per-citation-occurrence anchor IDs inside this text block
  const localCiteCounts = new Map<number, number>();

  return (
    <span className={className}>
      {tokens.map((token, idx) => {
        if (token.kind === 'text') {
          return (
            <React.Fragment key={idx}>
              {token.value.replace(/\\\$/g, '$')}
            </React.Fragment>
          );
        }

        if (token.kind === 'math') {
          const html = renderLatexToHtml(token.value, {
            displayMode: false,
            throwOnError: false,
            trust: false,
          });
          return (
            <span
              key={idx}
              className="inline-block align-baseline mx-0.5 text-neutral-900 dark:text-neutral-100"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        }

        if (token.kind === 'code') {
          return (
            <code
              key={idx}
              className="font-mono text-[0.86em] px-1.5 py-0.5 rounded bg-neutral-200/70 dark:bg-white/[0.06] text-neutral-900 dark:text-neutral-200 border border-neutral-300/60 dark:border-white/[0.08]"
            >
              {token.value}
            </code>
          );
        }

        if (token.kind === 'boldItalic') {
          return (
            <strong
              key={idx}
              className="font-semibold text-neutral-950 dark:text-white"
            >
              <em className="italic">
                <BlogRichText
                  text={token.value}
                  sources={sources}
                  citationIdPrefix={`${citationIdPrefix}-n${idx}`}
                  onCitationClick={onCitationClick}
                />
              </em>
            </strong>
          );
        }

        if (token.kind === 'bold') {
          return (
            <strong
              key={idx}
              className="font-semibold text-neutral-950 dark:text-white"
            >
              <BlogRichText
                text={token.value}
                sources={sources}
                citationIdPrefix={`${citationIdPrefix}-n${idx}`}
                onCitationClick={onCitationClick}
              />
            </strong>
          );
        }

        if (token.kind === 'italic') {
          return (
            <em key={idx} className="italic text-neutral-800 dark:text-neutral-200">
              {token.value}
            </em>
          );
        }

        // Direct bidirectional citation links across ALL 30 monographs
        return (
          <sup key={idx} className="ml-0.5 font-mono text-[0.72em] leading-none">
            {token.ids.map((id, i) => {
              const source = sourceMap.get(id);
              const label = source ? `[${id}] ${source.title}` : `Source ${id}`;
              const occ = localCiteCounts.get(id) ?? 0;
              localCiteCounts.set(id, occ + 1);
              const citeAnchorId = `${citationIdPrefix}-c${id}-${occ}`;
              const targetHref = source ? `#source-${id}` : '#sources';

              return (
                <React.Fragment key={`${id}-${occ}`}>
                  {i > 0 && <span className="text-neutral-500">,</span>}
                  <a
                    id={citeAnchorId}
                    href={targetHref}
                    onClick={(e) => {
                      onCitationClick?.(id, citeAnchorId);
                      if (typeof document !== 'undefined') {
                        const targetEl = document.getElementById(
                          source ? `source-${id}` : 'sources'
                        );
                        if (targetEl) {
                          e.preventDefault();
                          const top =
                            targetEl.getBoundingClientRect().top + window.scrollY - 108;
                          window.scrollTo({ top, behavior: 'smooth' });
                          window.history.replaceState(null, '', targetHref);
                        }
                      }
                    }}
                    title={label}
                    aria-label={`Jump to citation ${label}`}
                    className="scroll-mt-28 text-[#EB3B2D] hover:text-neutral-950 dark:hover:text-white transition-colors px-[1px] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#EB3B2D] rounded-sm"
                  >
                    [{id}]
                  </a>
                </React.Fragment>
              );
            })}
          </sup>
        );
      })}
    </span>
  );
};
