import React, { useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { useCopyToClipboard } from '../../utils/clipboard';

interface BlogCodeBlockProps {
  code: string;
  language?: string;
  caption?: string;
}

type CodeTokenKind =
  | 'plain'
  | 'comment'
  | 'string'
  | 'property'
  | 'keyword'
  | 'number'
  | 'type'
  | 'heading'
  | 'punctuation';

interface CodeToken {
  kind: CodeTokenKind;
  value: string;
}

const JS_KEYWORD_SET = new Set([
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
  'throw',
  'typeof',
  'type',
  'interface',
  'SELECT',
  'FROM',
  'WHERE',
  'ORDER',
  'BY',
  'LIMIT',
]);

const JSON_KEYWORD_SET = new Set(['true', 'false', 'null']);

function normalizeLanguage(language?: string): string {
  const raw = (language || 'text').trim().toLowerCase();
  if (!raw) return 'text';
  if (raw === 'js') return 'javascript';
  if (raw === 'ts') return 'typescript';
  if (raw === 'yml') return 'yaml';
  if (raw === 'sh') return 'bash';
  return raw;
}

function getLanguageDisplayLabel(lang: string): string {
  switch (lang) {
    case 'javascript':
      return 'JavaScript';
    case 'typescript':
      return 'TypeScript';
    case 'json':
      return 'JSON';
    case 'text':
      return 'Text';
    case 'bash':
      return 'Bash';
    case 'python':
      return 'Python';
    case 'sql':
      return 'SQL';
    case 'yaml':
      return 'YAML';
    default:
      return lang.toUpperCase();
  }
}

function tokenizeJson(source: string): CodeToken[] {
  const tokens: CodeToken[] = [];
  const pattern =
    /("(?:\\.|[^"\\])*"(?=\s*:)|"(?:\\.|[^"\\])*"|-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b|\b(?:true|false|null)\b|[{}\[\]:,])/g;

  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source)) !== null) {
    if (match.index > last) {
      tokens.push({ kind: 'plain', value: source.slice(last, match.index) });
    }
    const val = match[0];
    if (val.startsWith('"')) {
      const rest = source.slice(pattern.lastIndex);
      const isKey = /^\s*:/.test(rest);
      tokens.push({ kind: isKey ? 'property' : 'string', value: val });
    } else if (/^-?\d/.test(val)) {
      tokens.push({ kind: 'number', value: val });
    } else if (JSON_KEYWORD_SET.has(val)) {
      tokens.push({ kind: 'keyword', value: val });
    } else {
      tokens.push({ kind: 'punctuation', value: val });
    }
    last = pattern.lastIndex;
  }

  if (last < source.length) {
    tokens.push({ kind: 'plain', value: source.slice(last) });
  }
  return tokens;
}

function tokenizePlainText(source: string): CodeToken[] {
  const tokens: CodeToken[] = [];
  const lines = source.split('\n');
  lines.forEach((line, idx) => {
    const suffix = idx < lines.length - 1 ? '\n' : '';
    const trimmed = line.trim();
    if (trimmed.startsWith('#')) {
      tokens.push({ kind: 'comment', value: line + suffix });
      return;
    }
    if (/^[A-Z][A-Z0-9 &/()-]{2,}$/.test(trimmed)) {
      tokens.push({ kind: 'heading', value: line + suffix });
      return;
    }

    const pattern = /(`[^`\n]+`|"(?:\\.|[^"\\])*")/g;
    let last = 0;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(line)) !== null) {
      if (match.index > last) {
        tokens.push({ kind: 'plain', value: line.slice(last, match.index) });
      }
      const val = match[0];
      tokens.push({ kind: val.startsWith('`') ? 'property' : 'string', value: val });
      last = pattern.lastIndex;
    }
    if (last < line.length) {
      tokens.push({ kind: 'plain', value: line.slice(last) });
    }
    if (suffix) {
      tokens.push({ kind: 'plain', value: suffix });
    }
  });
  return tokens;
}

function tokenizeCode(source: string, lang: string): CodeToken[] {
  if (lang === 'json') return tokenizeJson(source);
  if (lang === 'text' || lang === 'plain' || lang === 'prompt') {
    return tokenizePlainText(source);
  }

  const tokens: CodeToken[] = [];
  const pattern =
    /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b\d+(?:\.\d+)?\b|\$[A-Za-z_][A-Za-z0-9_]*|\b[A-Za-z_][A-Za-z0-9_]*\b|[{}[\]();:,.])/g;

  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source)) !== null) {
    if (match.index > last) {
      tokens.push({ kind: 'plain', value: source.slice(last, match.index) });
    }
    const val = match[0];
    if (val.startsWith('//') || val.startsWith('/*')) {
      tokens.push({ kind: 'comment', value: val });
    } else if (val.startsWith('"') || val.startsWith("'") || val.startsWith('`')) {
      tokens.push({ kind: 'string', value: val });
    } else if (/^\d/.test(val)) {
      tokens.push({ kind: 'number', value: val });
    } else if (val.startsWith('$')) {
      tokens.push({ kind: 'property', value: val });
    } else if (JS_KEYWORD_SET.has(val)) {
      tokens.push({ kind: 'keyword', value: val });
    } else if (/^[A-Z][A-Za-z0-9_]+$/.test(val)) {
      tokens.push({ kind: 'type', value: val });
    } else if (/^[{}[\]();:,.]$/.test(val)) {
      tokens.push({ kind: 'punctuation', value: val });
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
  plain: 'text-[#1F2328] dark:text-[#E5E7EB]',
  comment: 'text-[#6A737D] dark:text-[#9CA3AF] italic',
  string: 'text-[#0A5C36] dark:text-[#6EE7B7]',
  property: 'text-[#991B1B] dark:text-[#FCA5A5] font-medium',
  keyword: 'text-[#C81E1E] dark:text-[#FF6B5E] font-medium',
  number: 'text-[#0550AE] dark:text-[#7DD3FC]',
  type: 'text-[#6F42C1] dark:text-[#C4B5FD]',
  heading: 'text-[#991B1B] dark:text-[#FF6B5E] font-semibold tracking-[0.02em]',
  punctuation: 'text-[#57606A] dark:text-[#94A3B8]',
};

export const BlogCodeBlock: React.FC<BlogCodeBlockProps> = ({
  code,
  language = 'text',
  caption,
}) => {
  const [copied, setCopied] = useState(false);
  const normalizedLang = normalizeLanguage(language);
  const displayLang = getLanguageDisplayLabel(normalizedLang);
  const langClass = `language-${normalizedLang}`;

  const { copy } = useCopyToClipboard({
    defaultLabel: `${displayLang} snippet copied to clipboard.`,
  });

  const tokens = useMemo(() => tokenizeCode(code, normalizedLang), [code, normalizedLang]);

  const handleCopy = async () => {
    const ok = await copy(code, `${displayLang} snippet copied to clipboard.`);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <figure dir="ltr" className="my-7 text-left max-w-full">
      <div className="rounded-lg border border-[#E5E7EB] dark:border-white/[0.1] bg-[#F8F9FA] dark:bg-[#111115] overflow-hidden">
        <div className="px-3.5 sm:px-4 py-2 border-b border-[#E5E7EB] dark:border-white/[0.08] bg-[#F1F3F4]/80 dark:bg-white/[0.04] flex items-center justify-between gap-3 text-[12px] text-[#5F6368] dark:text-neutral-400">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] px-1.5 py-0.5 rounded bg-white dark:bg-white/[0.06] border border-[#E5E7EB] dark:border-white/[0.1] text-[#3C4043] dark:text-neutral-200 shrink-0">
              {displayLang}
            </span>
            {caption && <span className="truncate">{caption}</span>}
          </div>
          <button
            type="button"
            onClick={handleCopy}
            aria-label={copied ? `${displayLang} code copied` : `Copy ${displayLang} code`}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md hover:bg-white dark:hover:bg-white/[0.08] border border-transparent hover:border-[#D1D5DB] dark:hover:border-white/[0.16] text-[#3C4043] dark:text-neutral-300 hover:text-[#1F2328] dark:hover:text-white transition-colors cursor-pointer shrink-0 text-[12px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E]"
          >
            {copied ? (
              <>
                <Check size={13} className="text-[#15803D] dark:text-emerald-400" aria-hidden="true" />
                <span aria-live="polite" className="text-[#15803D] dark:text-emerald-400">
                  Copied
                </span>
              </>
            ) : (
              <>
                <Copy size={13} aria-hidden="true" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
        <pre
          data-lang={normalizedLang}
          className={`${langClass} p-4 sm:p-5 overflow-x-auto text-[13px] sm:text-[13.5px] leading-[1.65] font-mono m-0`}
        >
          <code className={langClass}>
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
