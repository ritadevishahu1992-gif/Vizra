import fs from 'node:fs';
import path from 'node:path';
import katex from 'katex';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BLOG_POSTS } from '../src/data/blogPosts';
import { BlogRichText } from '../src/components/blog/BlogRichText';
import { toSafeExternalHref } from '../src/utils/safeUrl';

const ROOT = process.cwd();
const errors: string[] = [];
const warnings: string[] = [];

function fail(msg: string) {
  errors.push(msg);
}

function warn(msg: string) {
  warnings.push(msg);
}

// 1. Catalog integrity
if (BLOG_POSTS.length !== 30) {
  fail(`Expected 30 blog posts, found ${BLOG_POSTS.length}`);
}

const allSlugs = new Set<string>();
const allSeoTitles = new Set<string>();
const allDescriptions = new Set<string>();

for (const post of BLOG_POSTS) {
  if (allSlugs.has(post.slug)) fail(`Duplicate slug: ${post.slug}`);
  allSlugs.add(post.slug);
  if (allSeoTitles.has(post.seoTitle)) fail(`Duplicate seoTitle: ${post.seoTitle}`);
  allSeoTitles.add(post.seoTitle);
  if (allDescriptions.has(post.description)) fail(`Duplicate description: ${post.description}`);
  allDescriptions.add(post.description);
}

// 2. Deep audit of Batch 3 (Articles 21–30)
const batch3 = BLOG_POSTS.filter((p) => p.number >= 21 && p.number <= 30);
if (batch3.length !== 10) {
  fail(`Expected 10 Batch 3 articles (21–30), found ${batch3.length}`);
}

function checkText(articleNum: number, context: string, text: string, validSourceIds: Set<number>) {
  if (text.includes('\uFFFD')) {
    fail(`Article ${articleNum} (${context}): contains U+FFFD replacement character`);
  }
  if (text.includes('@@PH')) {
    fail(`Article ${articleNum} (${context}): contains leaked placeholder @@PH`);
  }

  // Validate inline citations [N]
  const citationMatches = text.matchAll(/\[(\d+)\]/g);
  for (const m of citationMatches) {
    const id = Number(m[1]);
    if (!validSourceIds.has(id)) {
      fail(`Article ${articleNum} (${context}): orphan citation [${id}]`);
    }
  }

  // Validate inline KaTeX math ($...$) after stripping escaped currency \$
  const sanitized = text.replace(/\\\$/g, '');
  const mathRegex = /\$([^$]+)\$/g;
  let match: RegExpExecArray | null;
  while ((match = mathRegex.exec(sanitized)) !== null) {
    const latex = match[1].trim();
    if (!latex) {
      fail(`Article ${articleNum} (${context}): empty inline math segment`);
      continue;
    }
    try {
      katex.renderToString(latex, { throwOnError: true, displayMode: false });
    } catch (err) {
      fail(
        `Article ${articleNum} (${context}): invalid inline KaTeX "${latex}" -> ${(err as Error).message}`
      );
    }
  }

  // Check for odd unescaped dollar signs
  const remainingDollars = (sanitized.match(/\$/g) || []).length;
  if (remainingDollars % 2 !== 0) {
    fail(`Article ${articleNum} (${context}): unbalanced unescaped $ sign in "${text.slice(0, 90)}..."`);
  }
}

for (const post of batch3) {
  const n = post.number;

  // Date sanity
  if (post.publishedAt > '2026-12-02') {
    fail(`Article ${n}: publishedAt (${post.publishedAt}) is in the future`);
  }

  // Hero image check
  const heroPath = path.join(ROOT, 'public', post.featuredImage.replace(/^\//, ''));
  if (!fs.existsSync(heroPath) || fs.statSync(heroPath).size < 10_000) {
    fail(`Article ${n}: missing or tiny featuredImage at ${heroPath}`);
  }
  if (!post.featuredImageAlt || post.featuredImageAlt.length < 20) {
    fail(`Article ${n}: featuredImageAlt too short or missing`);
  }

  // Sources validation
  const validIds = new Set<number>();
  if (post.sources.length < 15) {
    warn(`Article ${n}: has only ${post.sources.length} sources`);
  }
  post.sources.forEach((src, idx) => {
    if (src.id !== idx + 1) {
      fail(`Article ${n}: source at index ${idx} has id ${src.id}, expected ${idx + 1}`);
    }
    validIds.add(src.id);
    if (!toSafeExternalHref(src.url)) {
      fail(`Article ${n}: source [${src.id}] has invalid non-HTTP(S) URL: ${src.url}`);
    }
  });

  // FAQs
  if (post.faqs.length !== 8) {
    fail(`Article ${n}: expected 8 FAQs, found ${post.faqs.length}`);
  }
  post.faqs.forEach((faq, idx) => {
    checkText(n, `faq[${idx}].question`, faq.question, validIds);
    checkText(n, `faq[${idx}].answer`, faq.answer, validIds);
  });

  // Takeaways, related slugs, internal links, body
  post.keyTakeaways.forEach((t, idx) => checkText(n, `takeaway[${idx}]`, t, validIds));
  for (const rel of post.relatedSlugs) {
    if (!allSlugs.has(rel)) {
      fail(`Article ${n}: relatedSlug "${rel}" does not exist in BLOG_POSTS`);
    }
  }
  if (!post.internalLinks || post.internalLinks.length < 2) {
    fail(`Article ${n}: expected at least 2 internalLinks`);
  }
  if (!post.body || post.body.length < 3) {
    fail(`Article ${n}: expected at least 3 body summary paragraphs`);
  }

  // Sections & blocks
  let svgCount = 0;
  let tableCount = 0;
  for (const sec of post.sections) {
    for (const block of sec.blocks) {
      if (block.type === 'paragraph') {
        checkText(n, `section:${sec.id}:paragraph`, block.text, validIds);
      } else if (block.type === 'list') {
        block.items.forEach((item, idx) =>
          checkText(n, `section:${sec.id}:list[${idx}]`, item, validIds)
        );
      } else if (block.type === 'callout') {
        checkText(n, `section:${sec.id}:callout`, block.text, validIds);
      } else if (block.type === 'math') {
        try {
          katex.renderToString(block.latex, { throwOnError: true, displayMode: true });
        } catch (err) {
          fail(
            `Article ${n} (section:${sec.id}:math): invalid KaTeX "${block.latex}" -> ${(err as Error).message}`
          );
        }
        if (block.caption) {
          checkText(n, `section:${sec.id}:math.caption`, block.caption, validIds);
        }
      } else if (block.type === 'table') {
        tableCount++;
        if (block.caption) checkText(n, `section:${sec.id}:table.caption`, block.caption, validIds);
        block.rows.forEach((row, rIdx) => {
          if (row.length !== block.headers.length) {
            fail(`Article ${n} (section:${sec.id}:table row ${rIdx}): column mismatch`);
          }
          row.forEach((cell, cIdx) => {
            if (!cell.trim()) {
              fail(`Article ${n} (section:${sec.id}:table[${rIdx}][${cIdx}]): empty cell`);
            }
            checkText(n, `section:${sec.id}:table[${rIdx}][${cIdx}]`, cell, validIds);
          });
        });
      } else if (block.type === 'image') {
        const imgPath = path.join(ROOT, 'public', block.src.replace(/^\//, ''));
        if (!fs.existsSync(imgPath)) {
          fail(`Article ${n}: missing inline diagram/image ${imgPath}`);
        } else if (block.src.endsWith('.svg')) {
          svgCount++;
          const xml = fs.readFileSync(imgPath, 'utf8');
          if (!xml.includes('<svg') || !xml.includes('</svg>')) {
            fail(`Article ${n}: malformed SVG at ${imgPath}`);
          }
        }
        if (block.caption) {
          checkText(n, `section:${sec.id}:image.caption`, block.caption, validIds);
        }
      }
    }
  }

  if (svgCount < 3) {
    fail(`Article ${n}: expected >= 3 inline SVG diagrams, found ${svgCount}`);
  }
  if (tableCount < 1) {
    warn(`Article ${n}: has no comparison table`);
  }
}

// 3. Sitemap verification
const articlesSitemapPath = path.join(ROOT, 'public/sitemaps/articles.xml');
if (!fs.existsSync(articlesSitemapPath)) {
  fail('Missing public/sitemaps/articles.xml');
} else {
  const xml = fs.readFileSync(articlesSitemapPath, 'utf8');
  for (const post of BLOG_POSTS) {
    const expectedLoc = `<loc>https://vizra.vercel.app/blog/${post.slug}</loc>`;
    if (!xml.includes(expectedLoc)) {
      fail(`Sitemap missing article ${post.number}: ${expectedLoc}`);
    }
  }
}

// 4. Prerendered dist HTML verification for Batch 3
for (const post of batch3) {
  const htmlPath = path.join(ROOT, 'dist/blog', post.slug, 'index.html');
  if (!fs.existsSync(htmlPath)) {
    fail(`Missing prerendered HTML: ${htmlPath}`);
    continue;
  }
  const html = fs.readFileSync(htmlPath, 'utf8');
  if (!html.includes(`https://vizra.vercel.app/blog/${post.slug}`)) {
    fail(`Prerendered HTML for article ${post.number} missing canonical URL`);
  }
  if (!html.includes('"@type":"BlogPosting"') && !html.includes('"@type": "BlogPosting"')) {
    fail(`Prerendered HTML for article ${post.number} missing BlogPosting JSON-LD`);
  }
  if (!html.includes('"@type":"FAQPage"') && !html.includes('"@type": "FAQPage"')) {
    fail(`Prerendered HTML for article ${post.number} missing FAQPage JSON-LD`);
  }
  if (!html.includes(post.featuredImage)) {
    fail(`Prerendered HTML for article ${post.number} missing featuredImage og:image`);
  }
}

// 5. Source Preview Modal security & Batch 1–2 vs Batch 3 isolation checks
const safeHttps = toSafeExternalHref('https://arxiv.org/abs/2005.11401');
const safeHttp = toSafeExternalHref('http://example.com/paper');
const blockedJs = toSafeExternalHref('javascript:alert(1)');
const blockedData = toSafeExternalHref('data:text/html,<script>alert(1)</script>');
const blockedFile = toSafeExternalHref('file:///etc/passwd');
const blockedEmpty = toSafeExternalHref('not-a-url');

if (safeHttps !== 'https://arxiv.org/abs/2005.11401') fail('toSafeExternalHref rejected valid HTTPS URL');
if (safeHttp !== 'http://example.com/paper') fail('toSafeExternalHref rejected valid HTTP URL');
if (blockedJs) fail('toSafeExternalHref failed to block javascript: URL');
if (blockedData) fail('toSafeExternalHref failed to block data: URL');
if (blockedFile) fail('toSafeExternalHref failed to block file: URL');
if (blockedEmpty) fail('toSafeExternalHref failed to block invalid URL');

const batch3Html = renderToStaticMarkup(
  React.createElement(BlogRichText, {
    text: 'Verified claim with **bold citation [1]** and inline [2].',
    sources: batch3[0].sources,
    citationIdPrefix: 'cite-a21-s0-b0',
  })
);
if (
  !batch3Html.includes('href="#source-1"') ||
  !batch3Html.includes('href="#source-2"') ||
  !batch3Html.includes('id="cite-a21-s0-b0')
) {
  fail('Batch 3 BlogRichText failed to render direct #source-n anchor links with inline cite IDs');
}
if (batch3Html.includes('aria-haspopup="dialog"')) {
  fail('Batch 3 BlogRichText unexpectedly rendered modal dialog trigger on inline citation');
}

const batch12Html = renderToStaticMarkup(
  React.createElement(BlogRichText, {
    text: 'Legacy Batch 1-2 citation [1] preserved.',
    sources: BLOG_POSTS[0].sources,
    citationIdPrefix: 'cite-a1-s0-b0',
  })
);
if (!batch12Html.includes('href="#source-1"') || batch12Html.includes('aria-haspopup="dialog"')) {
  fail('Batch 1-2 BlogRichText failed to preserve #source-1 anchor link behavior');
}

// Report
console.log('=== VIZRA BLOG BATCH 3 VERIFICATION ===');
console.log(`Total posts in catalog: ${BLOG_POSTS.length}`);
console.log(`Batch 3 posts audited:  ${batch3.length} (Articles 21–30)`);
console.log(`Warnings:               ${warnings.length}`);
if (warnings.length > 0) {
  warnings.forEach((w) => console.warn(`  [WARN] ${w}`));
}
console.log(`Errors:                 ${errors.length}`);
if (errors.length > 0) {
  errors.forEach((e) => console.error(`  [ERR]  ${e}`));
  process.exit(1);
}
console.log('ALL CHECKS PASSED: 10/10 Batch 3 articles, KaTeX, SVGs, sitemaps, prerendered HTML, and Source Preview Modal verified.');
