import katex, { type KatexOptions } from 'katex';
import 'katex/dist/katex.min.css';
import DOMPurify from 'dompurify';

export interface RenderLatexOptions {
  /** Render in display (block) mode rather than inline mode. Default: false */
  displayMode?: boolean;
  /** Throw on invalid LaTeX instead of rendering an inline error fallback. Default: false */
  throwOnError?: boolean;
  /** Color used for syntax errors when throwOnError is false. Default: '#eb3b2d' */
  errorColor?: string;
  /** Custom KaTeX macro definitions. */
  macros?: Record<string, string>;
  /** Output format ('html', 'mathml', or 'htmlAndMathml'). Default: 'htmlAndMathml' */
  output?: KatexOptions['output'];
  /** Strictness mode for KaTeX warnings/errors. Default: false */
  strict?: KatexOptions['strict'];
  /** Locked to false for untrusted input safety. Kept on type for backward compatibility only. */
  trust?: false;
  /** Optional CSS class names applied to a wrapper element when provided. */
  className?: string;
}

const KATEX_MAX_EXPAND = 200;
const KATEX_MAX_SIZE = 10;

const KATEX_SANITIZE_CONFIG = {
  USE_PROFILES: { html: true, mathMl: true, svg: true },
  FORBID_TAGS: [
    'script',
    'style',
    'iframe',
    'object',
    'embed',
    'form',
    'input',
    'textarea',
    'button',
    'select',
    'meta',
    'link',
    'base',
    'foreignobject',
  ],
  FORBID_ATTR: [
    'onerror',
    'onload',
    'onclick',
    'onmouseover',
    'onmouseout',
    'onfocus',
    'onblur',
    'srcdoc',
    'formaction',
    'xlink:href',
  ],
  ALLOW_DATA_ATTR: false,
  ALLOWED_URI_REGEXP: /^(?:https?|mailto):/i,
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeSafeClassName(rawClassName: string | undefined): string {
  if (!rawClassName || typeof rawClassName !== 'string') return '';
  return rawClassName
    .split(/\s+/)
    .filter((token) => /^[a-zA-Z0-9_:\-\[\]\/.]+$/.test(token))
    .join(' ');
}

function sanitizeRenderedKatexHtml(rawHtml: string): string {
  if (!rawHtml) return '';
  if (typeof window !== 'undefined' && typeof DOMPurify?.sanitize === 'function') {
    return String(DOMPurify.sanitize(rawHtml, KATEX_SANITIZE_CONFIG));
  }
  // Headless/SSR defense-in-depth fallback when window is absent
  return rawHtml
    .replace(/<(script|style|iframe|object|embed|form|foreignobject)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(meta|link|base|input)\b[^>]*\/?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(?:href|xlink:href|src)\s*=\s*(?:"\s*(?:javascript|vbscript|data):[^"]*"|'\s*(?:javascript|vbscript|data):[^']*')/gi, '');
}

function unwrapMathDelimiters(
  input: string,
  explicitDisplayMode?: boolean,
): { expression: string; displayMode: boolean } {
  const trimmed = input.trim();

  if (trimmed.startsWith('$$') && trimmed.endsWith('$$') && trimmed.length > 4) {
    const inner = trimmed.slice(2, -2);
    if (!/(?<!\\)\$\$/.test(inner)) {
      return {
        expression: inner.trim(),
        displayMode: explicitDisplayMode ?? true,
      };
    }
  }

  if (trimmed.startsWith('\\[') && trimmed.endsWith('\\]') && trimmed.length > 4) {
    const inner = trimmed.slice(2, -2);
    return {
      expression: inner.trim(),
      displayMode: explicitDisplayMode ?? true,
    };
  }

  if (trimmed.startsWith('\\(') && trimmed.endsWith('\\)') && trimmed.length > 4) {
    const inner = trimmed.slice(2, -2);
    return {
      expression: inner.trim(),
      displayMode: explicitDisplayMode ?? false,
    };
  }

  if (
    trimmed.startsWith('$') &&
    trimmed.endsWith('$') &&
    trimmed.length > 2 &&
    !trimmed.startsWith('$$')
  ) {
    const inner = trimmed.slice(1, -1);
    if (!/(?<!\\)\$/.test(inner)) {
      return {
        expression: inner.trim(),
        displayMode: explicitDisplayMode ?? false,
      };
    }
  }

  return {
    expression: trimmed,
    displayMode: explicitDisplayMode ?? false,
  };
}

/**
 * Renders a LaTeX math expression into a sanitized HTML string using KaTeX,
 * strictly enforcing `trust: false`, bounded macro expansion (`maxExpand`),
 * bounded sizing (`maxSize`), and DOMPurify HTML/MathML sanitization.
 */
export function renderLatexToHtml(
  expression: string,
  options: RenderLatexOptions = {},
): string {
  if (!expression || !expression.trim()) {
    return '';
  }

  const {
    displayMode,
    throwOnError = false,
    errorColor = '#eb3b2d',
    macros,
    output = 'htmlAndMathml',
    strict = false,
    className,
  } = options;

  const unwrapped = unwrapMathDelimiters(expression, displayMode);
  if (!unwrapped.expression) {
    return '';
  }

  try {
    const rawHtml = katex.renderToString(unwrapped.expression, {
      displayMode: unwrapped.displayMode,
      throwOnError,
      errorColor,
      macros,
      output,
      strict,
      trust: false,
      maxExpand: KATEX_MAX_EXPAND,
      maxSize: KATEX_MAX_SIZE,
    });

    const sanitizedHtml = sanitizeRenderedKatexHtml(rawHtml);
    const safeClass = sanitizeSafeClassName(className);
    if (safeClass) {
      const tag = unwrapped.displayMode ? 'div' : 'span';
      return `<${tag} class="${escapeHtml(safeClass)}">${sanitizedHtml}</${tag}>`;
    }

    return sanitizedHtml;
  } catch (error) {
    if (throwOnError) {
      throw error;
    }
    const message =
      error instanceof Error ? error.message : 'Invalid LaTeX expression';
    return sanitizeRenderedKatexHtml(
      `<span class="katex-error" title="${escapeHtml(message)}">${escapeHtml(
        unwrapped.expression,
      )}</span>`
    );
  }
}
