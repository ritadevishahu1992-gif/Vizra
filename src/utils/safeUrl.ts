const CONTROL_AND_BIDI_CHARS_RE = /[\u0000-\u001f\u007f-\u009f]/;

/**
 * Validates that a dynamically supplied external href uses only http(s) schemes.
 * Returns undefined for javascript:, data:, vbscript:, file:, control characters, or malformed URLs
 * so React omits the href attribute instead of rendering an executable URI.
 */
export function toSafeExternalHref(rawUrl: string | null | undefined): string | undefined {
  if (!rawUrl || typeof rawUrl !== 'string') return undefined;
  if (CONTROL_AND_BIDI_CHARS_RE.test(rawUrl)) return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export type SafeMarkdownHrefResult =
  | { safe: true; kind: 'internal'; href: string }
  | { safe: true; kind: 'external'; href: string }
  | { safe: false };

/**
 * Validates untrusted Markdown link URLs strictly before rendering.
 * Rejects control characters, backslash tricks (/\, \/), scheme obfuscation, and dangerous schemes.
 */
export function toSafeMarkdownHref(rawUrl: string | null | undefined): SafeMarkdownHrefResult {
  if (!rawUrl || typeof rawUrl !== 'string') return { safe: false };
  if (CONTROL_AND_BIDI_CHARS_RE.test(rawUrl)) return { safe: false };

  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) return { safe: false };

  // Safe internal app route path: must start with single '/', no '//', no backslashes
  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//') || trimmed.includes('\\')) {
      return { safe: false };
    }
    try {
      const resolved = new URL(trimmed, 'https://vizra.invalid');
      if (resolved.origin !== 'https://vizra.invalid') {
        return { safe: false };
      }
      return {
        safe: true,
        kind: 'internal',
        href: `${resolved.pathname}${resolved.search}${resolved.hash}`,
      };
    } catch {
      return { safe: false };
    }
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:') {
      return { safe: true, kind: 'external', href: parsed.toString() };
    }
    return { safe: false };
  } catch {
    return { safe: false };
  }
}
