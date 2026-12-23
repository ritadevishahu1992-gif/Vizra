import fs from 'fs';
import path from 'path';

/**
 * Splits a CSS string into top-level statements (at-rules and style rules)
 * using a balanced-brace scanner that respects strings and comments.
 */
function splitTopLevelCssBlocks(css: string): string[] {
  const blocks: string[] = [];
  let start = 0;
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let inComment = false;

  for (let i = 0; i < css.length; i++) {
    const ch = css[i];
    const next = css[i + 1];

    if (inComment) {
      if (ch === '*' && next === '/') {
        inComment = false;
        i++;
      }
      continue;
    }

    if (inSingle) {
      if (ch === '\\') {
        i++;
      } else if (ch === "'") {
        inSingle = false;
      }
      continue;
    }

    if (inDouble) {
      if (ch === '\\') {
        i++;
      } else if (ch === '"') {
        inDouble = false;
      }
      continue;
    }

    if (ch === '/' && next === '*') {
      inComment = true;
      i++;
      continue;
    }
    if (ch === "'") {
      inSingle = true;
      continue;
    }
    if (ch === '"') {
      inDouble = true;
      continue;
    }

    if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth = Math.max(0, depth - 1);
      if (depth === 0) {
        const block = css.slice(start, i + 1).trim();
        if (block) blocks.push(block);
        start = i + 1;
      }
    } else if (ch === ';' && depth === 0) {
      const stmt = css.slice(start, i + 1).trim();
      if (stmt) blocks.push(stmt);
      start = i + 1;
    }
  }

  const tail = css.slice(start).trim();
  if (tail) blocks.push(tail);
  return blocks;
}

/**
 * Unescapes CSS identifier escape sequences (e.g. `\.dark\:bg-\[\#050505\]` -> `dark:bg-[#050505]`).
 */
function unescapeCssClass(escaped: string): string {
  return escaped.replace(/\\([0-9a-fA-F]{1,6}\s?|.)/g, (_, match: string) => {
    if (/^[0-9a-fA-F]/.test(match)) {
      const code = parseInt(match.trim(), 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return match;
  });
}

/**
 * Extracts all class names referenced inside a CSS selector string, ignoring
 * classes inside `:where(...)` / `:not(...)` pseudo-wrappers like `:where(.dark,.dark *)`.
 */
function extractPrimaryClassesFromSelector(selector: string): string[] {
  // Strip Tailwind's dark/group/peer pseudo wrappers so we match the utility class itself
  const cleaned = selector
    .replace(/:where\([^)]*\)/g, '')
    .replace(/:is\([^)]*\)/g, '')
    .replace(/:not\([^)]*\)/g, '');

  const classes: string[] = [];
  const regex = /\.((?:\\.|[a-zA-Z0-9_-])+)/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(cleaned)) !== null) {
    const raw = unescapeCssClass(m[1]);
    if (raw && raw !== 'dark' && raw !== 'light' && raw !== 'group' && raw !== 'peer') {
      classes.push(raw);
    }
  }
  return classes;
}

/**
 * Collects candidate CSS class tokens from above-the-fold & landing shell source files.
 */
function collectLandingClassTokens(rootDir: string): Set<string> {
  // Strictly above-the-fold & immediate landing shell components (lazy/below-fold components
  // are styled by the parallel non-blocking full stylesheet).
  const sourceFiles = [
    'index.html',
    'src/components/PageLayout.tsx',
    'src/components/Navbar.tsx',
    'src/components/HeroSection.tsx',
    'src/components/HeroBackground.tsx',
    'src/components/HeroCTA.tsx',
    'src/components/LiquidGlassPill.tsx',
    'src/components/ui/SystemStatusIndicator.tsx',
    'src/components/ui/LiquidGlassToggle.tsx',
    'src/pages/LandingPage.tsx',
  ];

  const tokens = new Set<string>([
    'dark',
    'light',
    'group',
    'peer',
    'cv-auto',
    'antialiased',
    'animate-fade-in',
    'animate-fade-up',
    'animate-pop-in',
    'liquid-glass',
    'font-display',
    'font-instrument-serif',
    'font-inter',
    'typo-eyebrow',
    'typo-hero',
    'typo-page-title',
    'typo-section-title',
    'typo-card-title',
    'typo-body-lg',
    'typo-body',
  ]);

  for (const rel of sourceFiles) {
    const abs = path.resolve(rootDir, rel);
    if (!fs.existsSync(abs)) continue;
    const content = fs.readFileSync(abs, 'utf-8');
    // Match class tokens inside string literals & template literals
    const literalRegex = /(["'`])((?:\\.|(?!\1)[^\\])*)\1/g;
    let m: RegExpExecArray | null;
    while ((m = literalRegex.exec(content)) !== null) {
      const lit = m[2];
      if (lit.length > 1200) continue;
      const parts = lit.split(/\s+/);
      for (const raw of parts) {
        const token = raw.replace(/^['"`({]+|['"`}),;]+$/g, '');
        if (
          token.length >= 2 &&
          token.length <= 72 &&
          /^[!\-a-z0-9@][a-zA-Z0-9_:\-\[\]\/\.#%(),!]*$/.test(token)
        ) {
          tokens.add(token);
        }
      }
    }
  }

  return tokens;
}

/**
 * Recursively filters a CSS block list (such as `@layer utilities` or `@media`)
 * keeping only rules whose utility classes are referenced in `allowedTokens`.
 */
function filterUtilityBlocks(blocks: string[], allowedTokens: Set<string>): string {
  const kept: string[] = [];

  for (const block of blocks) {
    const braceIdx = block.indexOf('{');
    if (braceIdx === -1) {
      kept.push(block);
      continue;
    }

    const header = block.slice(0, braceIdx).trim();
    const inner = block.slice(braceIdx + 1, -1);

    if (header.startsWith('@media (hover:')) {
      // Hover-only rules are non-critical for first paint and arrive via the parallel full stylesheet
      continue;
    }

    if (
      header.startsWith('@media') ||
      header.startsWith('@supports') ||
      header.startsWith('@container') ||
      header.startsWith('@layer')
    ) {
      const innerFiltered = filterUtilityBlocks(splitTopLevelCssBlocks(inner), allowedTokens);
      if (innerFiltered) {
        kept.push(`${header}{${innerFiltered}}`);
      }
      continue;
    }

    if (header.startsWith('@keyframes') || header.startsWith('@property') || header.startsWith('@font-face')) {
      kept.push(block);
      continue;
    }

    // Strip :where(...) / :is(...) / :not(...) BEFORE splitting on commas so `:where(.dark,.dark *)`
    // does not break into a trailing `.dark *)` fragment with zero extracted classes.
    const normalizedHeader = header
      .replace(/:where\([^)]*\)/g, '')
      .replace(/:is\([^)]*\)/g, '')
      .replace(/:not\([^)]*\)/g, '');
    const selectors = normalizedHeader.split(',');
    const matches = selectors.some((sel) => {
      const classes = extractPrimaryClassesFromSelector(sel);
      if (classes.length === 0) return false;
      return classes.every((cls) => allowedTokens.has(cls));
    });

    if (matches) {
      kept.push(block);
    }
  }

  return kept.join('');
}

/**
 * Extracts a zero-FOUC Critical CSS bundle for the landing shell from the built
 * Vite stylesheet (`dist/assets/index-*.css`).
 */
export function buildCriticalCss(rootDir: string, distDir: string): {
  criticalCss: string;
  mainCssHref: string | null;
  fullCssBytes: number;
  criticalCssBytes: number;
} {
  const assetsDir = path.join(distDir, 'assets');
  if (!fs.existsSync(assetsDir)) {
    return { criticalCss: '', mainCssHref: null, fullCssBytes: 0, criticalCssBytes: 0 };
  }

  const mainCssFile = fs
    .readdirSync(assetsDir)
    .find((f) => f.startsWith('index-') && f.endsWith('.css'));
  if (!mainCssFile) {
    return { criticalCss: '', mainCssHref: null, fullCssBytes: 0, criticalCssBytes: 0 };
  }

  const fullCss = fs.readFileSync(path.join(assetsDir, mainCssFile), 'utf-8');
  const allowedTokens = collectLandingClassTokens(rootDir);
  const topBlocks = splitTopLevelCssBlocks(fullCss);

  const criticalParts: string[] = [];

  for (const block of topBlocks) {
    if (block.startsWith('@layer utilities{')) {
      const inner = block.slice('@layer utilities{'.length, -1);
      const filteredUtilities = filterUtilityBlocks(
        splitTopLevelCssBlocks(inner),
        allowedTokens
      );
      if (filteredUtilities) {
        criticalParts.push(`@layer utilities{${filteredUtilities}}`);
      }
      continue;
    }

    // Always keep @layer properties/theme/base/components, @font-face (except KaTeX), @property,
    // custom typography/glass/animation rules, and base resets
    if (block.includes('.katex') || block.includes('KaTeX_')) {
      continue;
    }
    if (
      block.startsWith('@layer ') ||
      block.startsWith('@font-face') ||
      block.startsWith('@property') ||
      block.startsWith('@keyframes vizra-') ||
      block.startsWith('@media (prefers-reduced-motion') ||
      block.startsWith('@charset') ||
      !block.includes('.katex')
    ) {
      criticalParts.push(block);
    }
  }

  const criticalCss = criticalParts.join('');
  return {
    criticalCss,
    mainCssHref: `/assets/${mainCssFile}`,
    fullCssBytes: Buffer.byteLength(fullCss, 'utf-8'),
    criticalCssBytes: Buffer.byteLength(criticalCss, 'utf-8'),
  };
}

/**
 * Finds the 2 LCP-critical local WOFF2 fonts (Space Grotesk 600 for H1 display
 * and Inter 400 for body/nav copy) so they preload in parallel with HTML parsing.
 */
export function buildSelectiveFontPreloads(distDir: string): string {
  const assetsDir = path.join(distDir, 'assets');
  if (!fs.existsSync(assetsDir)) return '';

  const files = fs.readdirSync(assetsDir);
  const criticalFontPatterns = [
    /^space-grotesk-latin-600-normal-.*\.woff2$/,
    /^inter-latin-400-normal-.*\.woff2$/,
  ];

  const tags: string[] = [];
  for (const pattern of criticalFontPatterns) {
    const match = files.find((f) => pattern.test(f));
    if (match) {
      tags.push(
        `<link rel="preload" as="font" type="font/woff2" crossorigin href="/assets/${match}" />`
      );
    }
  }

  return tags.join('\n    ');
}

/**
 * Applies selective font preloads + zero-FOUC Critical CSS inlining +
 * non-render-blocking async loading of the full Vite stylesheet.
 */
export function applyCriticalDeliveryOptimizations(
  html: string,
  options: {
    criticalCss: string;
    mainCssHref: string | null;
    fontPreloadsHtml: string;
  }
): string {
  let out = html;

  // 1. Inject selective LCP font preloads at the marker
  if (out.includes('<!-- VIZRA_FONT_PRELOADS -->')) {
    out = out.replace(
      '<!-- VIZRA_FONT_PRELOADS -->',
      options.fontPreloadsHtml || ''
    );
  }

  // 2. Inline Critical CSS and convert the full stylesheet link to non-render-blocking
  if (options.criticalCss && options.mainCssHref) {
    const escapedHref = options.mainCssHref.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const stylesheetLinkRegex = new RegExp(
      `<link\\s+rel="stylesheet"[^>]*href="${escapedHref}"[^>]*\\/?>`,
      'i'
    );

    if (stylesheetLinkRegex.test(out)) {
      const replacement = [
        `<style id="vizra-critical-css">${options.criticalCss}</style>`,
        `<link rel="preload" as="style" crossorigin href="${options.mainCssHref}" />`,
        `<link id="vizra-main-css" rel="stylesheet" crossorigin href="${options.mainCssHref}" media="print" />`,
        `<script>(function(){var l=document.getElementById('vizra-main-css');if(!l)return;if(l.sheet){l.media='all';return;}l.addEventListener('load',function(){l.media='all';},{once:true});})();</script>`,
        `<noscript><link rel="stylesheet" crossorigin href="${options.mainCssHref}" /></noscript>`,
      ].join('\n    ');

      out = out.replace(stylesheetLinkRegex, replacement);
    }
  }

  return out;
}
