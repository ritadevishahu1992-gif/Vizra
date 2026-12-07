import { GoogleGenAI } from '@google/genai';
import type {
  BlogBlock,
  BlogFaqItem,
  BlogInternalLink,
  BlogPost,
  BlogSection,
} from '../../data/blog/types';
import {
  getBlogLanguage,
  type BlogLanguageMeta,
} from '../../data/blogLanguages';
import type {
  BlogTranslationRecord,
  TranslatedArticleContent,
  TranslatedSeoMetadata,
  TranslationValidationReport,
} from '../../types/blogTranslation';
import { executeMultiProviderChatWithFailover } from '../ai/multiProviderRouter';
import { getGeminiApiKey } from '../config/envConfig';
import {
  claimNextTranslationJobs,
  computeArticleSourceHash,
  getPublishedBlogPostBySlug,
  markTranslationJobFailed,
  saveTranslationRecord,
} from './translationStore';

const PRIMARY_GEMINI_MODEL = 'gemini-4-hydrogen';
const SECONDARY_GEMINI_MODEL = 'gemini-3.1-flash-lite';
const SECTIONS_PER_BATCH = 3;

interface TranslatableBlockPayload {
  index: number;
  type: BlogBlock['type'];
  text?: string;
  title?: string;
  caption?: string;
  alt?: string;
  items?: string[];
  headers?: string[];
  rows?: string[][];
}

interface TranslatableSectionPayload {
  id: string;
  heading: string;
  blocks: TranslatableBlockPayload[];
}

interface TranslatedMetaPassResult {
  title: string;
  seoTitle: string;
  description: string;
  excerpt: string;
  category: string;
  series: string;
  featuredImageAlt: string;
  featuredImageCaption: string;
  primaryKeyword: string;
  secondaryKeywords: string[];
  keyTakeaways: string[];
  faqs: Array<{ question: string; answer: string }>;
  internalLinks: Array<{ label: string; description: string }>;
}

interface TranslatedSectionsPassResult {
  sections: TranslatableSectionPayload[];
}

/**
 * Expected Unicode script regexes for major non-Latin target languages so we detect
 * if an AI provider erroneously echoed back English instead of translating.
 */
const SCRIPT_REGEX_BY_LANG: Record<string, RegExp> = {
  hi: /[\u0900-\u097F]/,
  mr: /[\u0900-\u097F]/,
  ne: /[\u0900-\u097F]/,
  bn: /[\u0980-\u09FF]/,
  as: /[\u0980-\u09FF]/,
  pa: /[\u0A00-\u0A7F]/,
  gu: /[\u0A80-\u0AFF]/,
  or: /[\u0B00-\u0B7F]/,
  ta: /[\u0B80-\u0BFF]/,
  te: /[\u0C00-\u0C7F]/,
  kn: /[\u0C80-\u0CFF]/,
  ml: /[\u0D00-\u0D7F]/,
  si: /[\u0D80-\u0DFF]/,
  th: /[\u0E00-\u0E7F]/,
  lo: /[\u0E80-\u0EFF]/,
  my: /[\u1000-\u109F]/,
  km: /[\u1780-\u17FF]/,
  ka: /[\u10A0-\u10FF]/,
  hy: /[\u0530-\u058F]/,
  he: /[\u0590-\u05FF]/,
  yi: /[\u0590-\u05FF]/,
  ar: /[\u0600-\u06FF]/,
  ur: /[\u0600-\u06FF]/,
  fa: /[\u0600-\u06FF]/,
  ps: /[\u0600-\u06FF]/,
  sd: /[\u0600-\u06FF]/,
  ug: /[\u0600-\u06FF]/,
  ckb: /[\u0600-\u06FF]/,
  am: /[\u1200-\u137F]/,
  el: /[\u0370-\u03FF]/,
  ru: /[\u0400-\u04FF]/,
  uk: /[\u0400-\u04FF]/,
  bg: /[\u0400-\u04FF]/,
  sr: /[\u0400-\u04FF]/,
  mk: /[\u0400-\u04FF]/,
  be: /[\u0400-\u04FF]/,
  kk: /[\u0400-\u04FF]/,
  ky: /[\u0400-\u04FF]/,
  tg: /[\u0400-\u04FF]/,
  mn: /[\u0400-\u04FF]/,
  'zh-hans': /[\u4E00-\u9FFF]/,
  'zh-hant': /[\u4E00-\u9FFF]/,
  ja: /[\u3040-\u30FF\u4E00-\u9FFF]/,
  ko: /[\uAC00-\uD7AF\u1100-\u11FF]/,
};

function createDedicatedGeminiClient(): GoogleGenAI | null {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function stripMarkdownFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenced) return fenced[1].trim();
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

function parseStrictJson<T>(rawText: string): T {
  const cleaned = stripMarkdownFences(rawText);
  return JSON.parse(cleaned) as T;
}

function buildTranslatorSystemInstruction(targetLang: BlogLanguageMeta): string {
  return [
    `You are an elite technical localization editor translating authoritative AI, Machine Learning, and Computer Science monographs for VIZRA AI Creative Studio into ${targetLang.englishName} (${targetLang.nativeName}, BCP-47: ${targetLang.bcp47}).`,
    `STRICT RULES:`,
    `1. Produce natural, fluent, publication-grade ${targetLang.englishName} written in native script (${targetLang.nativeName}).`,
    `2. Preserve ALL technical accuracy, facts, dates, benchmarks, percentages, equations, and numerical values exactly — NEVER invent, omit, or alter factual claims.`,
    `3. Preserve ALL inline citation markers such as [1], [2], [14] in their exact positions.`,
    `4. Preserve inline LaTeX math delimited by $...$ and inline code delimited by \`...\` verbatim without translating symbols or identifiers inside them.`,
    `5. Preserve brand names, product names, model names, standards, and URLs verbatim (e.g., VIZRA, Omnia, Omnia 1.0, KaTeX, PyTorch, Transformer, BERT, GPT, AlphaFold, IEEE, ISO, HTTP, JSON, WebGL, GLSL).`,
    `6. Maintain exact JSON structure, array lengths, block indices, table row/column dimensions, and section IDs.`,
    `7. Output ONLY valid raw JSON matching the exact input schema — no markdown fences, no commentary, no extra keys.`,
  ].join('\n');
}

async function callJsonTranslationModel<T>(params: {
  systemInstruction: string;
  userPrompt: string;
  getAiClient?: () => GoogleGenAI | null;
}): Promise<{ data: T; provider: string; model: string }> {
  const aiClient = createDedicatedGeminiClient() || params.getAiClient?.() || null;
  const errors: string[] = [];

  if (aiClient) {
    // 1. Try primary recommended Gemini model (no temperature/topP/topK on gemini-4-*)
    try {
      const resp = await aiClient.models.generateContent({
        model: PRIMARY_GEMINI_MODEL,
        contents: params.userPrompt,
        config: {
          systemInstruction: params.systemInstruction,
          responseMimeType: 'application/json',
        },
      });
      const text = resp.text || '';
      if (text.trim()) {
        return {
          data: parseStrictJson<T>(text),
          provider: 'gemini',
          model: PRIMARY_GEMINI_MODEL,
        };
      }
      errors.push(`${PRIMARY_GEMINI_MODEL}: empty response`);
    } catch (err: any) {
      errors.push(`${PRIMARY_GEMINI_MODEL}: ${err?.message || String(err)}`);
    }

    // 2. Fallback to Gemini 3.1 Flash Lite
    try {
      const resp = await aiClient.models.generateContent({
        model: SECONDARY_GEMINI_MODEL,
        contents: params.userPrompt,
        config: {
          systemInstruction: params.systemInstruction,
          responseMimeType: 'application/json',
        },
      });
      const text = resp.text || '';
      if (text.trim()) {
        return {
          data: parseStrictJson<T>(text),
          provider: 'gemini',
          model: SECONDARY_GEMINI_MODEL,
        };
      }
      errors.push(`${SECONDARY_GEMINI_MODEL}: empty response`);
    } catch (err: any) {
      errors.push(`${SECONDARY_GEMINI_MODEL}: ${err?.message || String(err)}`);
    }
  }

  // 3. Multi-provider failover (Groq / OpenRouter via existing VIZRA router)
  try {
    const result = await executeMultiProviderChatWithFailover({
      prompt: params.userPrompt,
      systemInstruction: params.systemInstruction,
      conversationHistory: [],
      stream: false,
      allowCrossProviderAuthFailover: true,
      timeoutBudgetMs: 35_000,
      geminiClient: null,
    });
    if (result.ok && result.text.trim()) {
      return {
        data: parseStrictJson<T>(result.text),
        provider: result.provider,
        model: result.model,
      };
    }
    errors.push(`multi-provider: ${result.error?.message || 'no response'}`);
  } catch (err: any) {
    errors.push(`multi-provider: ${err?.message || String(err)}`);
  }

  throw new Error(`All translation providers failed (${errors.join(' | ').slice(0, 320)})`);
}

function extractTranslatableSection(section: BlogSection): TranslatableSectionPayload {
  const blocks: TranslatableBlockPayload[] = section.blocks.map((block, index) => {
    switch (block.type) {
      case 'paragraph':
        return { index, type: 'paragraph', text: block.text };
      case 'math':
        // Never send block.latex to the translator — only translate the human caption!
        return { index, type: 'math', caption: block.caption || '' };
      case 'list':
        return { index, type: 'list', items: block.items };
      case 'table':
        return {
          index,
          type: 'table',
          caption: block.caption || '',
          headers: block.headers,
          rows: block.rows,
        };
      case 'callout':
        return { index, type: 'callout', title: block.title, text: block.text };
      case 'code':
        // Never send block.code to the translator — only translate the human caption!
        return { index, type: 'code', caption: block.caption || '' };
      case 'image':
        // Never send block.src to the translator — only translate alt & caption!
        return {
          index,
          type: 'image',
          alt: block.alt,
          caption: block.caption || '',
        };
    }
  });
  return {
    id: section.id,
    heading: section.heading,
    blocks,
  };
}

function mergeTranslatedSection(
  original: BlogSection,
  translated: TranslatableSectionPayload | undefined
): BlogSection {
  if (!translated || !Array.isArray(translated.blocks)) {
    return original;
  }

  const blockByIndex = new Map<number, TranslatableBlockPayload>();
  translated.blocks.forEach((b, pos) => {
    const key = typeof b.index === 'number' ? b.index : pos;
    blockByIndex.set(key, b);
  });

  const mergedBlocks: BlogBlock[] = original.blocks.map((origBlock, idx) => {
    const tr = blockByIndex.get(idx);
    if (!tr) return origBlock;

    switch (origBlock.type) {
      case 'paragraph':
        return {
          type: 'paragraph',
          text: typeof tr.text === 'string' && tr.text.trim() ? tr.text.trim() : origBlock.text,
        };
      case 'math':
        return {
          type: 'math',
          latex: origBlock.latex, // Guaranteed verbatim!
          caption:
            origBlock.caption && typeof tr.caption === 'string' && tr.caption.trim()
              ? tr.caption.trim()
              : origBlock.caption,
        };
      case 'list':
        return {
          type: 'list',
          ordered: origBlock.ordered,
          items:
            Array.isArray(tr.items) && tr.items.length === origBlock.items.length
              ? tr.items.map((item, i) =>
                  typeof item === 'string' && item.trim() ? item.trim() : origBlock.items[i]
                )
              : origBlock.items,
        };
      case 'table':
        return {
          type: 'table',
          caption:
            origBlock.caption && typeof tr.caption === 'string' && tr.caption.trim()
              ? tr.caption.trim()
              : origBlock.caption,
          headers:
            Array.isArray(tr.headers) && tr.headers.length === origBlock.headers.length
              ? tr.headers.map((h, i) =>
                  typeof h === 'string' && h.trim() ? h.trim() : origBlock.headers[i]
                )
              : origBlock.headers,
          rows:
            Array.isArray(tr.rows) && tr.rows.length === origBlock.rows.length
              ? tr.rows.map((row, rIdx) => {
                  const origRow = origBlock.rows[rIdx];
                  if (!Array.isArray(row) || row.length !== origRow.length) return origRow;
                  return row.map((cell, cIdx) =>
                    typeof cell === 'string' && cell.trim() ? cell.trim() : origRow[cIdx]
                  );
                })
              : origBlock.rows,
        };
      case 'callout':
        return {
          type: 'callout',
          variant: origBlock.variant,
          title: typeof tr.title === 'string' && tr.title.trim() ? tr.title.trim() : origBlock.title,
          text: typeof tr.text === 'string' && tr.text.trim() ? tr.text.trim() : origBlock.text,
        };
      case 'code':
        return {
          type: 'code',
          language: origBlock.language,
          code: origBlock.code, // Guaranteed verbatim!
          caption:
            origBlock.caption && typeof tr.caption === 'string' && tr.caption.trim()
              ? tr.caption.trim()
              : origBlock.caption,
        };
      case 'image':
        return {
          type: 'image',
          src: origBlock.src, // Guaranteed verbatim!
          alt: typeof tr.alt === 'string' && tr.alt.trim() ? tr.alt.trim() : origBlock.alt,
          caption:
            origBlock.caption && typeof tr.caption === 'string' && tr.caption.trim()
              ? tr.caption.trim()
              : origBlock.caption,
        };
    }
  });

  return {
    id: original.id,
    heading:
      typeof translated.heading === 'string' && translated.heading.trim()
        ? translated.heading.trim()
        : original.heading,
    level: original.level,
    blocks: mergedBlocks,
  };
}

function collectCitations(sections: BlogSection[]): Set<string> {
  const found = new Set<string>();
  const regex = /\[\d+\]/g;
  for (const s of sections) {
    for (const b of s.blocks) {
      if (b.type === 'paragraph' || b.type === 'callout') {
        for (const m of b.text.match(regex) || []) found.add(m);
      } else if (b.type === 'list') {
        for (const item of b.items) {
          for (const m of item.match(regex) || []) found.add(m);
        }
      }
    }
  }
  return found;
}

function extractBodyText(sections: BlogSection[]): string {
  const parts: string[] = [];
  for (const s of sections) {
    parts.push(s.heading);
    for (const b of s.blocks) {
      if (b.type === 'paragraph') parts.push(b.text);
      else if (b.type === 'callout') parts.push(b.title, b.text);
      else if (b.type === 'list') parts.push(...b.items);
      else if (b.type === 'table') {
        parts.push(...b.headers);
        for (const row of b.rows) parts.push(...row);
      }
    }
  }
  return parts.join(' ');
}

/**
 * Deterministic validation of translated article quality, structure, code/math/citation preservation,
 * and native script verification before saving to the database.
 */
export function validateTranslatedArticle(
  original: BlogPost,
  targetLang: BlogLanguageMeta,
  translatedTitle: string,
  seoMetadata: TranslatedSeoMetadata,
  content: TranslatedArticleContent
): TranslationValidationReport {
  const issues: string[] = [];
  let score = 100;

  if (!translatedTitle || translatedTitle.trim().length < 4) {
    issues.push('Translated title is missing or too short.');
    score -= 40;
  }
  if (!seoMetadata.description || seoMetadata.description.trim().length < 20) {
    issues.push('Translated SEO description is missing or too short.');
    score -= 15;
  }
  if (!seoMetadata.excerpt || seoMetadata.excerpt.trim().length < 20) {
    issues.push('Translated excerpt is missing or too short.');
    score -= 10;
  }

  // Verify section & block integrity
  let preservedCodeBlocks = 0;
  let preservedMathBlocks = 0;

  if (content.sections.length !== original.sections.length) {
    issues.push(
      `Section count mismatch: expected ${original.sections.length}, got ${content.sections.length}.`
    );
    score -= 35;
  } else {
    for (let i = 0; i < original.sections.length; i++) {
      const origSec = original.sections[i];
      const trSec = content.sections[i];
      if (trSec.blocks.length !== origSec.blocks.length) {
        issues.push(`Block count mismatch in section "${origSec.id}".`);
        score -= 10;
        continue;
      }
      for (let j = 0; j < origSec.blocks.length; j++) {
        const ob = origSec.blocks[j];
        const tb = trSec.blocks[j];
        if (ob.type !== tb.type) {
          issues.push(`Block type mismatch in section "${origSec.id}" index ${j}.`);
          score -= 10;
        } else if (ob.type === 'code' && tb.type === 'code') {
          if (ob.code === tb.code) preservedCodeBlocks += 1;
          else {
            issues.push(`Code block altered in section "${origSec.id}".`);
            score -= 20;
          }
        } else if (ob.type === 'math' && tb.type === 'math') {
          if (ob.latex === tb.latex) preservedMathBlocks += 1;
          else {
            issues.push(`Math formula altered in section "${origSec.id}".`);
            score -= 20;
          }
        } else if (ob.type === 'image' && tb.type === 'image') {
          if (ob.src !== tb.src) {
            issues.push(`Image src altered in section "${origSec.id}".`);
            score -= 15;
          }
        }
      }
    }
  }

  // Verify citation preservation
  const origCitations = collectCitations(original.sections);
  const trCitations = collectCitations(content.sections);
  let preservedCitations = 0;
  for (const cite of origCitations) {
    if (trCitations.has(cite)) preservedCitations += 1;
  }
  if (origCitations.size > 0) {
    const ratio = preservedCitations / origCitations.size;
    if (ratio < 0.7) {
      issues.push(
        `Citation preservation below threshold (${preservedCitations}/${origCitations.size}).`
      );
      score -= 15;
    }
  }

  // Verify target script for non-Latin languages
  const translatedBody = `${translatedTitle} ${seoMetadata.excerpt} ${extractBodyText(content.sections)}`;
  const scriptRegex = SCRIPT_REGEX_BY_LANG[targetLang.code];
  if (scriptRegex && !scriptRegex.test(translatedBody)) {
    issues.push(
      `Expected native ${targetLang.englishName} script characters were not detected in translated output.`
    );
    score -= 45;
  }

  // Check that non-English title actually changed from English (allow minor overlap for proper nouns)
  const origBodyText = extractBodyText(original.sections);
  if (targetLang.code !== 'en' && translatedBody.trim() === `${original.title} ${original.excerpt} ${origBodyText}`.trim()) {
    issues.push('Translated output is identical to English source.');
    score -= 50;
  }

  const charRatio = translatedBody.length / Math.max(1, origBodyText.length);
  if (charRatio < 0.25) {
    issues.push('Translated content appears severely truncated.');
    score -= 35;
  }

  const translatedWordCount = translatedBody.trim().split(/\s+/).filter(Boolean).length;
  const clampedScore = Math.max(0, Math.min(100, score));
  const valid = clampedScore >= 60 && content.sections.length === original.sections.length;

  return {
    valid,
    qualityScore: clampedScore,
    issues,
    preservedCodeBlocks,
    preservedMathBlocks,
    preservedCitations,
    translatedWordCount,
  };
}

/**
 * Translates an entire structured BlogPost into the requested target language
 * using chunked structured JSON passes to preserve code, math, tables, citations,
 * SEO metadata, FAQs, and internal links.
 */
export async function translateFullBlogArticle(params: {
  article: BlogPost;
  targetLanguageCode: string;
  sourceLanguageCode?: string;
  getAiClient?: () => GoogleGenAI | null;
}): Promise<{
  record: BlogTranslationRecord;
  validation: TranslationValidationReport;
}> {
  const { article, targetLanguageCode } = params;
  const targetLang = getBlogLanguage(targetLanguageCode);
  if (!targetLang) {
    throw new Error(`Unsupported target language: ${targetLanguageCode}`);
  }

  const sourceLang = params.sourceLanguageCode || 'en';
  const systemInstruction = buildTranslatorSystemInstruction(targetLang);

  // PASS 1: Metadata, Takeaways, FAQs & Internal Link Labels
  const metaPayload = {
    title: article.title,
    seoTitle: article.seoTitle,
    description: article.description,
    excerpt: article.excerpt,
    category: article.category,
    series: article.series,
    featuredImageAlt: article.featuredImageAlt,
    featuredImageCaption: article.featuredImageCaption,
    primaryKeyword: article.primaryKeyword,
    secondaryKeywords: article.secondaryKeywords,
    keyTakeaways: article.keyTakeaways,
    faqs: article.faqs.map((f) => ({ question: f.question, answer: f.answer })),
    internalLinks: article.internalLinks.map((l) => ({
      label: l.label,
      description: l.description,
    })),
  };

  const metaResp = await callJsonTranslationModel<TranslatedMetaPassResult>({
    systemInstruction,
    userPrompt: `Translate all string values in this blog article metadata JSON into ${targetLang.englishName} (${targetLang.nativeName}). Keep the exact JSON keys and array lengths.\n\n${JSON.stringify(metaPayload)}`,
    getAiClient: params.getAiClient,
  });

  const usedProvider = metaResp.provider;
  const usedModel = metaResp.model;
  const trMeta = metaResp.data;

  // PASS 2..K: Translate all sections in bounded batches of 3 to avoid output truncation
  const translatedSections: BlogSection[] = [];
  for (let start = 0; start < article.sections.length; start += SECTIONS_PER_BATCH) {
    const batch = article.sections.slice(start, start + SECTIONS_PER_BATCH);
    const strippedBatch = batch.map(extractTranslatableSection);

    const secResp = await callJsonTranslationModel<TranslatedSectionsPassResult>({
      systemInstruction,
      userPrompt: `Translate every "heading", "text", "title", "caption", "alt", "items", "headers", and "rows" string inside this JSON into ${targetLang.englishName} (${targetLang.nativeName}). Preserve "id", "index", "type", inline citations like [1], inline LaTeX $...$, inline code \`...\`, and exact array lengths.\n\n${JSON.stringify({ sections: strippedBatch })}`,
      getAiClient: params.getAiClient,
    });

    const returnedList = Array.isArray(secResp.data?.sections) ? secResp.data.sections : [];
    const byId = new Map<string, TranslatableSectionPayload>();
    returnedList.forEach((s) => {
      if (s && typeof s.id === 'string') byId.set(s.id, s);
    });

    batch.forEach((origSec, idx) => {
      const matched = byId.get(origSec.id) || returnedList[idx];
      translatedSections.push(mergeTranslatedSection(origSec, matched));
    });
  }

  const translatedTitle =
    typeof trMeta.title === 'string' && trMeta.title.trim()
      ? trMeta.title.trim()
      : article.title;

  const seoMetadata: TranslatedSeoMetadata = {
    seoTitle:
      typeof trMeta.seoTitle === 'string' && trMeta.seoTitle.trim()
        ? trMeta.seoTitle.trim()
        : translatedTitle,
    description:
      typeof trMeta.description === 'string' && trMeta.description.trim()
        ? trMeta.description.trim()
        : article.description,
    excerpt:
      typeof trMeta.excerpt === 'string' && trMeta.excerpt.trim()
        ? trMeta.excerpt.trim()
        : article.excerpt,
    category:
      typeof trMeta.category === 'string' && trMeta.category.trim()
        ? trMeta.category.trim()
        : article.category,
    series:
      typeof trMeta.series === 'string' && trMeta.series.trim()
        ? trMeta.series.trim()
        : article.series,
    featuredImageAlt:
      typeof trMeta.featuredImageAlt === 'string' && trMeta.featuredImageAlt.trim()
        ? trMeta.featuredImageAlt.trim()
        : article.featuredImageAlt,
    featuredImageCaption:
      typeof trMeta.featuredImageCaption === 'string' && trMeta.featuredImageCaption.trim()
        ? trMeta.featuredImageCaption.trim()
        : article.featuredImageCaption,
    primaryKeyword:
      typeof trMeta.primaryKeyword === 'string' && trMeta.primaryKeyword.trim()
        ? trMeta.primaryKeyword.trim()
        : article.primaryKeyword,
    secondaryKeywords:
      Array.isArray(trMeta.secondaryKeywords) && trMeta.secondaryKeywords.length > 0
        ? trMeta.secondaryKeywords.map((k) => String(k || '').trim()).filter(Boolean)
        : article.secondaryKeywords,
  };

  const translatedFaqs: BlogFaqItem[] = article.faqs.map((origFaq, idx) => {
    const trFaq = Array.isArray(trMeta.faqs) ? trMeta.faqs[idx] : undefined;
    return {
      question:
        trFaq && typeof trFaq.question === 'string' && trFaq.question.trim()
          ? trFaq.question.trim()
          : origFaq.question,
      answer:
        trFaq && typeof trFaq.answer === 'string' && trFaq.answer.trim()
          ? trFaq.answer.trim()
          : origFaq.answer,
    };
  });

  const translatedLinks: BlogInternalLink[] = article.internalLinks.map((origLink, idx) => {
    const trLink = Array.isArray(trMeta.internalLinks) ? trMeta.internalLinks[idx] : undefined;
    return {
      href: origLink.href, // Preserve internal href verbatim!
      label:
        trLink && typeof trLink.label === 'string' && trLink.label.trim()
          ? trLink.label.trim()
          : origLink.label,
      description:
        trLink && typeof trLink.description === 'string' && trLink.description.trim()
          ? trLink.description.trim()
          : origLink.description,
    };
  });

  const translatedContent: TranslatedArticleContent = {
    keyTakeaways:
      Array.isArray(trMeta.keyTakeaways) &&
      trMeta.keyTakeaways.length === article.keyTakeaways.length
        ? trMeta.keyTakeaways.map((t, i) =>
            typeof t === 'string' && t.trim() ? t.trim() : article.keyTakeaways[i]
          )
        : article.keyTakeaways,
    sections: translatedSections,
    faqs: translatedFaqs,
    internalLinks: translatedLinks,
  };

  const validation = validateTranslatedArticle(
    article,
    targetLang,
    translatedTitle,
    seoMetadata,
    translatedContent
  );

  const record: BlogTranslationRecord = {
    articleId: article.slug,
    languageCode: targetLang.code,
    sourceLanguage: sourceLang,
    translatedTitle,
    translatedContent,
    seoMetadata,
    translationStatus: validation.valid ? 'completed' : 'failed',
    provider: usedProvider,
    model: usedModel,
    version: 0, // Store increments monotonically
    sourceHash: computeArticleSourceHash(article),
    lastUpdated: new Date().toISOString(),
    reviewStatus: 'unreviewed',
    // Auto-publish high-confidence validated translations; hold lower-scoring ones for human review
    publishStatus:
      validation.valid && validation.qualityScore >= 75 ? 'published' : 'unpublished',
    validation,
    retryCount: 0,
    lastError: validation.valid
      ? null
      : `Validation failed (${validation.qualityScore}/100): ${validation.issues.join('; ')}`,
  };

  return { record, validation };
}

// ============================================================================
// BACKGROUND WORKER & SERVERLESS-SAFE BATCH PROCESSOR
// ============================================================================

interface WorkerRuntimeState {
  running: boolean;
  paused: boolean;
  activeJobs: number;
  processedThisSession: number;
  lastBatchAt: string | null;
  lastBatchError: string | null;
  timer: NodeJS.Timeout | null;
  getAiClient?: () => GoogleGenAI | null;
}

const workerState: WorkerRuntimeState = {
  running: false,
  paused: true,
  activeJobs: 0,
  processedThisSession: 0,
  lastBatchAt: null,
  lastBatchError: null,
  timer: null,
};

export function getTranslationWorkerStatus() {
  return {
    running: workerState.running,
    paused: workerState.paused,
    activeJobs: workerState.activeJobs,
    processedThisSession: workerState.processedThisSession,
    lastBatchAt: workerState.lastBatchAt,
    lastBatchError: workerState.lastBatchError,
  };
}

export interface BatchProcessResult {
  claimed: number;
  succeeded: number;
  failed: number;
  skippedApproved: number;
  timedOutEarly: boolean;
  results: Array<{
    articleId: string;
    languageCode: string;
    status: 'completed' | 'failed' | 'skipped_approved';
    qualityScore?: number;
    provider?: string;
    model?: string;
    error?: string;
  }>;
}

/**
 * Processes a bounded batch of pending translation jobs safely within a time budget.
 * Safe for both persistent Node background workers and Vercel serverless functions/crons.
 */
export async function processTranslationBatch(options: {
  limit?: number;
  articleId?: string;
  languageCodes?: string[];
  timeBudgetMs?: number;
  getAiClient?: () => GoogleGenAI | null;
}): Promise<BatchProcessResult> {
  const limit = Math.max(1, Math.min(options.limit ?? 2, 5));
  const timeBudgetMs = Math.max(10_000, Math.min(options.timeBudgetMs ?? 45_000, 55_000));
  const startedAt = Date.now();

  const jobs = claimNextTranslationJobs({
    limit,
    articleId: options.articleId,
    languageCodes: options.languageCodes,
  });

  const output: BatchProcessResult = {
    claimed: jobs.length,
    succeeded: 0,
    failed: 0,
    skippedApproved: 0,
    timedOutEarly: false,
    results: [],
  };

  if (jobs.length === 0) {
    return output;
  }

  workerState.activeJobs += jobs.length;
  workerState.lastBatchAt = new Date().toISOString();

  try {
    for (let i = 0; i < jobs.length; i++) {
      const job = jobs[i];

      // Guard serverless timeout: if we ran out of budget before starting the next job, release remaining back to pending
      if (i > 0 && Date.now() - startedAt > timeBudgetMs - 10_000) {
        output.timedOutEarly = true;
        markTranslationJobFailed(
          job.articleId,
          job.languageCode,
          'Deferred to next batch window (time budget guard).'
        );
        continue;
      }

      const article = getPublishedBlogPostBySlug(job.articleId);
      if (!article) {
        markTranslationJobFailed(job.articleId, job.languageCode, 'Source article no longer exists.');
        output.failed += 1;
        output.results.push({
          articleId: job.articleId,
          languageCode: job.languageCode,
          status: 'failed',
          error: 'Source article not found',
        });
        continue;
      }

      try {
        const { record, validation } = await translateFullBlogArticle({
          article,
          targetLanguageCode: job.languageCode,
          sourceLanguageCode: job.sourceLanguage,
          getAiClient: options.getAiClient || workerState.getAiClient,
        });

        if (!validation.valid) {
          markTranslationJobFailed(
            job.articleId,
            job.languageCode,
            record.lastError || 'Validation check failed'
          );
          output.failed += 1;
          output.results.push({
            articleId: job.articleId,
            languageCode: job.languageCode,
            status: 'failed',
            qualityScore: validation.qualityScore,
            error: record.lastError || 'Validation failed',
          });
        } else {
          const saved = saveTranslationRecord(record, {
            forceOverwriteApproved: Boolean(job.forceOverwriteApproved),
          });
          if (saved.skippedApproved) {
            output.skippedApproved += 1;
            output.results.push({
              articleId: job.articleId,
              languageCode: job.languageCode,
              status: 'skipped_approved',
            });
          } else {
            output.succeeded += 1;
            workerState.processedThisSession += 1;
            output.results.push({
              articleId: job.articleId,
              languageCode: job.languageCode,
              status: 'completed',
              qualityScore: validation.qualityScore,
              provider: record.provider,
              model: record.model,
            });
          }
        }
      } catch (err: any) {
        const msg = err?.message || 'Unexpected translation failure';
        workerState.lastBatchError = msg.slice(0, 240);
        markTranslationJobFailed(job.articleId, job.languageCode, msg);
        output.failed += 1;
        output.results.push({
          articleId: job.articleId,
          languageCode: job.languageCode,
          status: 'failed',
          error: msg.slice(0, 240),
        });
      }

      // Gentle rate-limit spacing between sequential jobs
      if (i < jobs.length - 1) {
        await new Promise((r) => setTimeout(r, 800));
      }
    }
  } finally {
    workerState.activeJobs = Math.max(0, workerState.activeJobs - jobs.length);
  }

  return output;
}

export function configureTranslationWorker(getAiClient: () => GoogleGenAI | null): void {
  workerState.getAiClient = getAiClient;
}

export function startBackgroundTranslationWorker(): void {
  if (process.env.VERCEL) {
    // On Vercel serverless, use /api/cron/blog-translations or bounded process-batch requests
    workerState.paused = true;
    workerState.running = false;
    return;
  }
  workerState.paused = false;
  if (workerState.running) return;
  workerState.running = true;

  const tick = async () => {
    if (workerState.paused || !workerState.running) return;
    if (workerState.activeJobs === 0) {
      try {
        await processTranslationBatch({
          limit: 1,
          timeBudgetMs: 45_000,
          getAiClient: workerState.getAiClient,
        });
      } catch (err: any) {
        workerState.lastBatchError = String(err?.message || err).slice(0, 200);
      }
    }
    if (!workerState.paused && workerState.running) {
      workerState.timer = setTimeout(tick, 12_000);
    }
  };

  workerState.timer = setTimeout(tick, 2_000);
}

export function pauseBackgroundTranslationWorker(): void {
  workerState.paused = true;
  workerState.running = false;
  if (workerState.timer) {
    clearTimeout(workerState.timer);
    workerState.timer = null;
  }
}
