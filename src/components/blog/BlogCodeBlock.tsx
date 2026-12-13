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
  plain: 'text-[#1F2328]',
  comment: 'text-[#6A737D] italic',
  string: 'text-[#0A5C36]',
  keyword: 'text-[#B91C1C] font-medium',
  number: 'text-[#0550AE]',
  type: 'text-[#6F42C1]',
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
      <div className="rounded-lg border border-[#E5E7EB] bg-[#F8F9FA] overflow-hidden">
        <div className="px-4 py-2 border-b border-[#E5E7EB] bg-[#F1F3F4]/70 flex items-center justify-between gap-2 text-[12px] text-[#5F6368]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="font-mono font-medium text-[#3C4043]">{language}</span>
            {caption && <span className="truncate">{caption}</span>}
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md hover:bg-white border border-transparent hover:border-[#D1D5DB] text-[#3C4043] hover:text-[#1F2328] transition-colors cursor-pointer shrink-0 text-[12px] font-medium"
          >
            {copied ? (
              <>
                <Check size={13} className="text-[#15803D]" aria-hidden="true" />
                <span className="text-[#15803D]">Copied</span>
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
