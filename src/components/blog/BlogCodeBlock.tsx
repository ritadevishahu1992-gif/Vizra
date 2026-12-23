import React, { useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { useCopyToClipboard } from '../../utils/clipboard';

interface BlogCodeBlockProps {
  code: string;
  language?: string;
  caption?: string;
}

type CodeTokenKind = 'plain' | 'comment' | 'string' | 'keyword' | 'number' | 'type';

interface CodeToken {
  kind: CodeTokenKind;
  value: string;
}

const KEYWORD_SET = new Set([
  'import',
  'from',
  'export',
  'default',
  'const',
  'let',
  'var',
  'function',
  'return',
  'async',
  'await',
  'if',
  'else',
  'for',
  'while',
  'in',
  'of',
  'class',
  'def',
  'True',
  'False',
  'None',
  'true',
  'false',
  'null',
  'undefined',
  'try',
  'except',
  'catch',
  'finally',
  'with',
  'as',
  'yield',
  'lambda',
  'new',
  'type',
  'interface',
  'SELECT',
  'FROM',
  'WHERE',
  'ORDER',
  'BY',
  'LIMIT',
]);

function tokenizeCode(source: string): CodeToken[] {
  const tokens: CodeToken[] = [];
  const pattern =
    /(\/\/[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g;

  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source)) !== null) {
    if (match.index > last) {
      tokens.push({ kind: 'plain', value: source.slice(last, match.index) });
    }
    const val = match[0];
    if (val.startsWith('//') || val.startsWith('#') || val.startsWith('/*')) {
      tokens.push({ kind: 'comment', value: val });
    } else if (val.startsWith('"') || val.startsWith("'") || val.startsWith('`')) {
      tokens.push({ kind: 'string', value: val });
    } else if (/^\d/.test(val)) {
      tokens.push({ kind: 'number', value: val });
    } else if (KEYWORD_SET.has(val)) {
      tokens.push({ kind: 'keyword', value: val });
    } else if (/^[A-Z][A-Za-z0-9_]+$/.test(val)) {
      tokens.push({ kind: 'type', value: val });
    } else {
      tokens.push({ kind: 'plain', value: val });
    }
    last = pattern.lastIndex;
  }

  if (last < source.length) {
    tokens.push({ kind: 'plain', value: source.slice(last) });
  }
  return tokens;
}

const TOKEN_CLASSES: Record<CodeTokenKind, string> = {
  plain: 'text-[#1F2328] dark:text-neutral-100',
  comment: 'text-[#6A737D] dark:text-neutral-400 italic',
  string: 'text-[#0A5C36] dark:text-emerald-400',
  keyword: 'text-[#B91C1C] dark:text-[#FF6B5E] font-medium',
  number: 'text-[#0550AE] dark:text-sky-400',
  type: 'text-[#6F42C1] dark:text-violet-400',
};

export const BlogCodeBlock: React.FC<BlogCodeBlockProps> = ({
  code,
  language = 'text',
  caption,
}) => {
  const [copied, setCopied] = useState(false);
  const { copy } = useCopyToClipboard({
    defaultLabel: 'Code snippet copied to clipboard.',
  });

  const tokens = useMemo(() => tokenizeCode(code), [code]);

  const handleCopy = async () => {
    const ok = await copy(code, `${language || 'Code'} snippet copied to clipboard.`);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <figure dir="ltr" className="my-7 text-left">
      <div className="rounded-lg border border-[#E5E7EB] dark:border-white/[0.08] bg-[#F8F9FA] dark:bg-[#111115] overflow-hidden">
        <div className="px-4 py-2 border-b border-[#E5E7EB] dark:border-white/[0.08] bg-[#F1F3F4]/70 dark:bg-white/[0.04] flex items-center justify-between gap-2 text-[12px] text-[#5F6368] dark:text-neutral-400">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="font-mono font-medium text-[#3C4043] dark:text-neutral-200">{language}</span>
            {caption && <span className="truncate">{caption}</span>}
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md hover:bg-white dark:hover:bg-white/[0.08] border border-transparent hover:border-[#D1D5DB] dark:hover:border-white/[0.16] text-[#3C4043] dark:text-neutral-300 hover:text-[#1F2328] dark:hover:text-white transition-colors cursor-pointer shrink-0 text-[12px] font-medium"
          >
            {copied ? (
              <>
                <Check size={13} className="text-[#15803D] dark:text-emerald-400" aria-hidden="true" />
                <span className="text-[#15803D] dark:text-emerald-400">Copied</span>
              </>
            ) : (
              <>
                <Copy size={13} aria-hidden="true" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
        <pre className="p-4 sm:p-5 overflow-x-auto text-[13px] sm:text-[13.5px] leading-[1.65] font-mono">
          <code>
            {tokens.map((tok, i) => (
              <span key={i} className={TOKEN_CLASSES[tok.kind]}>
                {tok.value}
              </span>
            ))}
          </code>
        </pre>
      </div>
    </figure>
  );
};
