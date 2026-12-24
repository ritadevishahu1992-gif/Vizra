import React from 'react';
import { Link } from 'react-router-dom';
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
  | { kind: 'link'; label: string; href: string }
  | { kind: 'italic'; value: string }
  | { kind: 'citation'; ids: number[] };

/**
 * Tokenizes editorial prose containing inline LaTeX ($...$), inline code (`...`),
 * bold-italic (***...***), bold (**...**), internal links ([label](/path)),
 * citations ([1], [1, 2]), and italic (*...*).
 */
export function tokenizeInline(input: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  const pattern =
    /(?<!\\)\$\$([^$\n]+?)(?<!\\)\$\$|(?<!\\)\$(?!\s)([^$\n]+?)(?<![\\\s(])\$(?![0-9])|`([^`\n]+?)`|\*\*\*([^*\n]+?)\*\*\*|\*\*([^*\n]+?)\*\*|\[([^\]\n]+)\]\((\/[^)\s]+)\)|\[(\d+(?:\s*,\s*\d+)*)\]|\*([^*\n]+?)\*/g;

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
    } else if (match[6] !== undefined && match[7] !== undefined) {
      tokens.push({ kind: 'link', label: match[6], href: match[7] });
    } else if (match[8] !== undefined) {
      const ids = match[8]
        .split(',')
        .map((part) => Number(part.trim()))
        .filter((n) => Number.isFinite(n) && n > 0);
      tokens.push({ kind: 'citation', ids });
    } else if (match[9] !== undefined) {
      tokens.push({ kind: 'italic', value: match[9] });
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
    if (token.kind === 'boldItalic' || token.kind === 'bold' || token.kind === 'italic') {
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
              className="font-mono text-[0.86em] px-1.5 py-0.5 rounded bg-[#F3F4F6] dark:bg-white/[0.08] text-[#1F2328] dark:text-neutral-100 border border-[#E5E7EB] dark:border-white/[0.12]"
            >
              {token.value}
            </code>
          );
        }

        if (token.kind === 'boldItalic') {
          return (
            <strong
              key={idx}
              className="font-semibold text-[#18181B] dark:text-white"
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
              className="font-semibold text-[#18181B] dark:text-white"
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

        if (token.kind === 'link') {
          const linkClass =
            'text-[#C81E1E] dark:text-[#FF6B5E] font-medium underline underline-offset-4 decoration-[#C81E1E]/40 dark:decoration-[#FF6B5E]/40 hover:decoration-[#C81E1E] dark:hover:decoration-[#FF6B5E] transition-colors';
          if (token.href.startsWith('/downloads/')) {
            const fileName = token.href.split('/').pop() || token.label;
            return (
              <a
                key={idx}
                href={token.href}
                download={fileName}
                aria-label={`Download ${fileName}`}
                className={linkClass}
              >
                {token.label}
              </a>
            );
          }
          return (
            <Link key={idx} to={token.href} className={linkClass}>
              {token.label}
            </Link>
          );
        }

        if (token.kind === 'italic') {
          return (
            <em key={idx} className="italic text-[#202124] dark:text-neutral-200">
              <BlogRichText
                text={token.value}
                sources={sources}
                citationIdPrefix={`${citationIdPrefix}-n${idx}`}
                onCitationClick={onCitationClick}
              />
            </em>
          );
        }

        // Direct bidirectional citation links across ALL published monographs
        return (
          <sup key={idx} className="ml-0.5 font-mono text-[0.74em] leading-none">
            {token.ids.map((id, i) => {
              const source = sourceMap.get(id);
              const label = source ? `[${id}] ${source.title}` : `Source ${id}`;
              const occ = localCiteCounts.get(id) ?? 0;
              localCiteCounts.set(id, occ + 1);
              const citeAnchorId = `${citationIdPrefix}-c${id}-${occ}`;
              const targetHref = source ? `#source-${id}` : '#sources';

              return (
                <React.Fragment key={`${id}-${occ}`}>
                  {i > 0 && <span className="text-[#5F6368] dark:text-neutral-500">,</span>}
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
                    className="scroll-mt-28 inline-block px-0.5 py-0.5 text-[#C81E1E] dark:text-[#FF6B5E] font-semibold hover:text-[#18181B] dark:hover:text-white hover:bg-[#FEF2F2] dark:hover:bg-[#EB3B2D]/20 transition-colors underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E] rounded-sm"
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
