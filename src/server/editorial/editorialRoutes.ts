import fs from 'fs';
import path from 'path';
import type { Express, Request, Response } from 'express';
import type { GoogleGenAI } from '@google/genai';
import { getPublishedBlogPost, getPublishedBlogPosts } from '../../data/blogPosts';
import {
  ARTICLE_VERIFICATION_RECORDS,
  computeArticleVersion,
  type ArticleVerificationRecord,
  type EditorialWorkflowState,
  type HumanApproverId,
  VIZRA_AI_RESEARCH_ASSISTANTS,
  VIZRA_HUMAN_EDITORS,
} from '../../data/editorialGovernance';
import {
  adminAuthMiddleware,
  adminRateLimiter,
  generalApiRateLimiter,
  safeFetchExternalUrl,
} from '../security';

const EDITORIAL_STORE_PATH = path.resolve(
  process.cwd(),
  'data',
  'editorial_governance.json'
);

interface EditorialArticleOverride {
  slug: string;
  articleVersion: string;
  workflowState: EditorialWorkflowState;
  humanContributorsRecorded: HumanApproverId[];
  technicalReviewer: string | null;
  aiVerificationUsed: string[];
  aiVerificationNotes?: string[];
  sourcesChecked: number;
  confirmedErrors: string[];
  correctionsMade: string[];
  unresolvedIssues: string[];
  approvedByAditya: {
    approver: 'aditya';
    approvedAt: string;
    articleVersion: string;
    notes?: string;
    recordedByActor?: string;
  } | null;
  approvedByAnish: {
    approver: 'anish';
    approvedAt: string;
    articleVersion: string;
    notes?: string;
    recordedByActor?: string;
  } | null;
  verificationDate: string;
  updatedAt: string;
}

interface EditorialStorePayload {
  version: 1;
  articles: Record<string, EditorialArticleOverride>;
}

const memoryStoreFallback: EditorialStorePayload = {
  version: 1,
  articles: {},
};

function loadEditorialStore(): { data: EditorialStorePayload; persistent: boolean } {
  try {
    if (fs.existsSync(EDITORIAL_STORE_PATH)) {
      const raw = fs.readFileSync(EDITORIAL_STORE_PATH, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && parsed.articles) {
        return {
          data: {
            version: 1,
            articles: parsed.articles as Record<string, EditorialArticleOverride>,
          },
          persistent: true,
        };
      }
    }
    return { data: { version: 1, articles: {} }, persistent: true };
  } catch {
    return { data: memoryStoreFallback, persistent: false };
  }
}

function saveEditorialStore(payload: EditorialStorePayload): boolean {
  memoryStoreFallback.articles = payload.articles;
  try {
    const dir = path.dirname(EDITORIAL_STORE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(
      EDITORIAL_STORE_PATH,
      JSON.stringify(payload, null, 2),
      'utf-8'
    );
    return true;
  } catch {
    return false;
  }
}

function sanitizeApprovalForPublic(
  approval:
    | EditorialArticleOverride['approvedByAditya']
    | EditorialArticleOverride['approvedByAnish']
    | null
) {
  if (!approval) return null;
  return {
    approver: approval.approver,
    approvedAt: approval.approvedAt,
    articleVersion: approval.articleVersion,
    notes: approval.notes,
  };
}

function mergeArticleRecord(
  baseline: ArticleVerificationRecord,
  override?: EditorialArticleOverride
): ArticleVerificationRecord {
  if (!override) return baseline;

  const approvedByAditya = sanitizeApprovalForPublic(override.approvedByAditya);
  const approvedByAnish = sanitizeApprovalForPublic(override.approvedByAnish);

  let humanApprovalStatus = baseline.humanApprovalStatus;
  if (override.workflowState === 'published') {
    humanApprovalStatus = 'Published after verified dual human approval by Aditya and Anish';
  } else if (override.workflowState === 'fully_approved') {
    humanApprovalStatus = 'Fully approved by both Aditya and Anish';
  } else if (override.workflowState === 'approved_by_aditya') {
    humanApprovalStatus = 'Approved by Aditya — pending Anish review & sign-off';
  } else if (override.workflowState === 'approved_by_anish') {
    humanApprovalStatus = 'Approved by Anish — pending Aditya review & sign-off';
  }

  return {
    ...baseline,
    articleVersion: override.articleVersion || baseline.articleVersion,
    workflowState: override.workflowState,
    humanContributorsRecorded: override.humanContributorsRecorded,
    technicalReviewer: override.technicalReviewer,
    aiVerificationUsed: override.aiVerificationUsed,
    sourcesChecked: override.sourcesChecked,
    confirmedErrors: override.confirmedErrors,
    correctionsMade: override.correctionsMade,
    unresolvedIssues: override.unresolvedIssues,
    approvedByAditya: approvedByAditya
      ? {
          approver: 'aditya',
          approvedAt: approvedByAditya.approvedAt,
          articleVersion: approvedByAditya.articleVersion,
          notes: approvedByAditya.notes,
        }
      : null,
    approvedByAnish: approvedByAnish
      ? {
          approver: 'anish',
          approvedAt: approvedByAnish.approvedAt,
          articleVersion: approvedByAnish.articleVersion,
          notes: approvedByAnish.notes,
        }
      : null,
    humanApprovalStatus,
    verificationDate: override.verificationDate || baseline.verificationDate,
  };
}

function getConfiguredVerificationProviders() {
  return {
    gemini: Boolean((process.env.GEMINI_API_KEY || '').trim()),
    chatgpt: Boolean((process.env.OPENAI_API_KEY || '').trim()),
    claude: Boolean((process.env.ANTHROPIC_API_KEY || '').trim()),
    perplexity: Boolean((process.env.PERPLEXITY_API_KEY || '').trim()),
  };
}

export function registerEditorialRoutes(
  app: Express,
  deps: { getAiClient: () => GoogleGenAI | null }
): void {
  // Public read-only governance summary (strips internal admin actor identifiers)
  app.get(
    '/api/editorial/summary',
    generalApiRateLimiter.getMiddleware(),
    (_req: Request, res: Response) => {
      const { data } = loadEditorialStore();
      const merged = ARTICLE_VERIFICATION_RECORDS.map((baseline) =>
        mergeArticleRecord(baseline, data.articles[baseline.slug])
      );

      const stateCounts: Record<string, number> = {};
      for (const rec of merged) {
        stateCounts[rec.workflowState] = (stateCounts[rec.workflowState] || 0) + 1;
      }

      res.status(200).json({
        success: true,
        policyPath: '/editorial-policy',
        humanEditors: Object.values(VIZRA_HUMAN_EDITORS),
        aiResearchAssistants: VIZRA_AI_RESEARCH_ASSISTANTS,
        configuredProviders: getConfiguredVerificationProviders(),
        stateCounts,
        totalArticles: merged.length,
        articles: merged,
      });
    }
  );

  // Public read-only single-article verification & governance record
  app.get(
    '/api/editorial/articles/:slug',
    generalApiRateLimiter.getMiddleware(),
    (req: Request, res: Response) => {
      const slug = String(req.params.slug || '').trim().toLowerCase();
      const post = getPublishedBlogPost(slug);
      const baseline = ARTICLE_VERIFICATION_RECORDS.find((r) => r.slug === slug);
      if (!post || !baseline) {
        res.status(404).json({
          error: {
            code: 'ARTICLE_NOT_FOUND',
            message: 'No published article matched the requested slug.',
          },
        });
        return;
      }

      const { data } = loadEditorialStore();
      const merged = mergeArticleRecord(baseline, data.articles[slug]);
      res.status(200).json({
        success: true,
        configuredProviders: getConfiguredVerificationProviders(),
        record: merged,
      });
    }
  );

  // Admin-only: run automated SSRF-safe source link checks & configured Gemini technical verification
  app.post(
    '/api/editorial/verify/:slug',
    adminRateLimiter.getMiddleware(),
    adminAuthMiddleware,
    async (req: Request, res: Response) => {
      const slug = String(req.params.slug || '').trim().toLowerCase();
      const post = getPublishedBlogPost(slug);
      const baseline = ARTICLE_VERIFICATION_RECORDS.find((r) => r.slug === slug);
      if (!post || !baseline) {
        res.status(404).json({
          error: {
            code: 'ARTICLE_NOT_FOUND',
            message: 'Article not found.',
          },
        });
        return;
      }

      const providers = getConfiguredVerificationProviders();
      const modelsUsed: string[] = [];
      const linkErrors: string[] = [];
      const verificationNotes: string[] = [];

      // 1. SSRF-safe external source URL check
      let reachableCount = 0;
      for (const source of post.sources) {
        try {
          const response = await safeFetchExternalUrl(source.url, {
            method: 'HEAD',
            timeoutMs: 6000,
          });
          if (response.status >= 200 && response.status < 400) {
            reachableCount += 1;
          } else if (response.status === 405 || response.status === 403 || response.status === 429) {
            verificationNotes.push(
              `Source [${source.id}] (${source.url}) returned HTTP ${response.status} to automated check (WAF/method restriction).`
            );
          } else {
            linkErrors.push(
              `Source [${source.id}] (${source.url}) returned HTTP ${response.status}.`
            );
          }
        } catch (err: any) {
          verificationNotes.push(
            `Source [${source.id}] automated check error: ${err?.message || 'Timeout or network restriction'}`
          );
        }
      }

      // 2. Optional Gemini technical accuracy pass (only if GEMINI_API_KEY / GoogleGenAI client is initialized)
      const aiClient = deps.getAiClient();
      if (aiClient && providers.gemini) {
        try {
          const prompt = `Review the factual & mathematical consistency of this technical article metadata and key takeaways cleanly. List only concrete factual/math errors if any, otherwise reply "NO_CRITICAL_ERRORS_FOUND". Title: ${post.title}. Takeaways: ${post.keyTakeaways.join(' | ')}`;
          const aiRes = await aiClient.models.generateContent({
            model: 'gemini-4-argon',
            contents: prompt,
          });
          const text = String(aiRes?.text || '').trim();
          modelsUsed.push('Google Gemini (gemini-4-argon)');
          if (text && !text.includes('NO_CRITICAL_ERRORS_FOUND')) {
            verificationNotes.push(`Gemini audit note: ${text.slice(0, 600)}`);
          }
        } catch (err: any) {
          verificationNotes.push(
            `Google Gemini verification call failed: ${err?.message || 'Runtime error'}`
          );
        }
      }

      const missingProviders: string[] = [];
      if (!providers.gemini) missingProviders.push('Google Gemini (GEMINI_API_KEY unconfigured)');
      if (!providers.chatgpt) missingProviders.push('ChatGPT (OPENAI_API_KEY unconfigured)');
      if (!providers.claude) missingProviders.push('Claude (ANTHROPIC_API_KEY unconfigured)');
      if (!providers.perplexity) missingProviders.push('Perplexity (PERPLEXITY_API_KEY unconfigured)');

      const { data } = loadEditorialStore();
      const existing = data.articles[slug];
      const articleVersion = computeArticleVersion(post);
      const nextState: EditorialWorkflowState =
        linkErrors.length > 0 ? 'verification_completed' : 'human_review_pending';

      const override: EditorialArticleOverride = {
        slug,
        articleVersion,
        workflowState: nextState,
        humanContributorsRecorded: existing?.humanContributorsRecorded || [],
        technicalReviewer: existing?.technicalReviewer || null,
        aiVerificationUsed: modelsUsed,
        aiVerificationNotes: verificationNotes,
        sourcesChecked: post.sources.length,
        confirmedErrors: linkErrors,
        correctionsMade: baseline.correctionsMade,
        unresolvedIssues: [
          ...linkErrors,
          ...(missingProviders.length > 0
            ? [`Pending external verification integrations: ${missingProviders.join('; ')}.`]
            : []),
          'Awaiting independent dual human sign-off from Aditya and Anish for current version.',
        ],
        approvedByAditya: null,
        approvedByAnish: null,
        verificationDate: new Date().toISOString().slice(0, 10),
        updatedAt: new Date().toISOString(),
      };

      data.articles[slug] = override;
      const persisted = saveEditorialStore(data);

      res.status(200).json({
        success: true,
        persisted,
        reachableSources: reachableCount,
        totalSources: post.sources.length,
        configuredProviders: providers,
        missingProviders,
        record: mergeArticleRecord(baseline, override),
      });
    }
  );

  // Admin-only: dual human editorial approval endpoint (Aditya & Anish)
  app.post(
    '/api/editorial/approve/:slug',
    adminRateLimiter.getMiddleware(),
    adminAuthMiddleware,
    (req: Request, res: Response) => {
      const slug = String(req.params.slug || '').trim().toLowerCase();
      const post = getPublishedBlogPost(slug);
      const baseline = ARTICLE_VERIFICATION_RECORDS.find((r) => r.slug === slug);
      if (!post || !baseline) {
        res.status(404).json({
          error: {
            code: 'ARTICLE_NOT_FOUND',
            message: 'Article not found.',
          },
        });
        return;
      }

      const { approver, action = 'approve', notes, contributors } = req.body || {};
      if (approver !== 'aditya' && approver !== 'anish') {
        res.status(400).json({
          error: {
            code: 'INVALID_APPROVER',
            message:
              'Final editorial approval belongs exclusively to Aditya or Anish (approver must be "aditya" or "anish").',
          },
        });
        return;
      }

      if (action !== 'approve' && action !== 'publish' && action !== 'request_changes') {
        res.status(400).json({
          error: {
            code: 'INVALID_WORKFLOW_ACTION',
            message: 'Action must be "approve", "publish", or "request_changes".',
          },
        });
        return;
      }

      const { data } = loadEditorialStore();
      const currentVersion = computeArticleVersion(post);
      const existing = data.articles[slug];
      const resolvedErrors = existing ? existing.confirmedErrors : baseline.confirmedErrors;
      const actor = String((req as any).adminActor || 'authenticated_admin');

      if (action === 'request_changes') {
        const override: EditorialArticleOverride = {
          slug,
          articleVersion: currentVersion,
          workflowState: 'human_review_pending',
          humanContributorsRecorded: existing?.humanContributorsRecorded || [],
          technicalReviewer: approver === 'anish' ? 'Anish' : existing?.technicalReviewer || null,
          aiVerificationUsed: existing?.aiVerificationUsed || [],
          sourcesChecked: post.sources.length,
          confirmedErrors: resolvedErrors,
          correctionsMade: existing?.correctionsMade || baseline.correctionsMade,
          unresolvedIssues: [
            typeof notes === 'string' && notes.trim()
              ? `Editorial revision requested by ${approver}: ${notes.trim().slice(0, 400)}`
              : `Editorial revision requested by ${approver}.`,
          ],
          approvedByAditya: null,
          approvedByAnish: null,
          verificationDate: new Date().toISOString().slice(0, 10),
          updatedAt: new Date().toISOString(),
        };
        data.articles[slug] = override;
        const persisted = saveEditorialStore(data);
        res.status(200).json({
          success: true,
          persisted,
          record: mergeArticleRecord(baseline, override),
        });
        return;
      }

      if (resolvedErrors.length > 0 && action !== 'publish') {
        res.status(409).json({
          error: {
            code: 'UNRESOLVED_CRITICAL_ERRORS',
            message:
              'Article cannot be approved while confirmed critical source/factual errors remain open.',
            confirmedErrors: resolvedErrors,
          },
        });
        return;
      }

      const validContributors: HumanApproverId[] = Array.isArray(contributors)
        ? contributors.filter(
            (c): c is HumanApproverId => c === 'aditya' || c === 'anish'
          )
        : existing?.humanContributorsRecorded || [];

      let nextAditya =
        existing?.approvedByAditya?.articleVersion === currentVersion
          ? existing.approvedByAditya
          : null;
      let nextAnish =
        existing?.approvedByAnish?.articleVersion === currentVersion
          ? existing.approvedByAnish
          : null;

      if (action === 'approve') {
        const cleanNotes =
          typeof notes === 'string' && notes.trim()
            ? notes.trim().slice(0, 500)
            : undefined;
        const event = {
          approvedAt: new Date().toISOString(),
          articleVersion: currentVersion,
          notes: cleanNotes,
          recordedByActor: actor,
        };
        if (approver === 'aditya') {
          nextAditya = { approver: 'aditya', ...event };
        } else {
          nextAnish = { approver: 'anish', ...event };
        }
      }

      if (action === 'publish') {
        if (!nextAditya || !nextAnish) {
          res.status(409).json({
            error: {
              code: 'DUAL_HUMAN_APPROVAL_REQUIRED',
              message:
                'An article can enter Published state only after both Aditya and Anish have approved the current version.',
            },
          });
          return;
        }
      }

      let nextState: EditorialWorkflowState = 'human_review_pending';
      if (action === 'publish' && nextAditya && nextAnish) {
        nextState = 'published';
      } else if (nextAditya && nextAnish) {
        nextState = 'fully_approved';
      } else if (nextAditya) {
        nextState = 'approved_by_aditya';
      } else if (nextAnish) {
        nextState = 'approved_by_anish';
      }

      const override: EditorialArticleOverride = {
        slug,
        articleVersion: currentVersion,
        workflowState: nextState,
        humanContributorsRecorded: validContributors,
        technicalReviewer:
          nextAnish || approver === 'anish'
            ? 'Anish (Technical Accuracy Reviewer)'
            : existing?.technicalReviewer || null,
        aiVerificationUsed: existing?.aiVerificationUsed || [],
        sourcesChecked: post.sources.length,
        confirmedErrors: resolvedErrors,
        correctionsMade: existing?.correctionsMade || baseline.correctionsMade,
        unresolvedIssues:
          nextAditya && nextAnish
            ? existing?.aiVerificationUsed?.length
              ? []
              : ['External automated multi-model LLM checks optional/pending; dual human sign-off completed.']
            : baseline.unresolvedIssues,
        approvedByAditya: nextAditya,
        approvedByAnish: nextAnish,
        verificationDate: new Date().toISOString().slice(0, 10),
        updatedAt: new Date().toISOString(),
      };

      data.articles[slug] = override;
      const persisted = saveEditorialStore(data);
      res.status(200).json({
        success: true,
        persisted,
        record: mergeArticleRecord(baseline, override),
      });
    }
  );

  // Admin-only: verify total published post count remains consistent
  app.get(
    '/api/editorial/catalog-check',
    adminRateLimiter.getMiddleware(),
    adminAuthMiddleware,
    (_req: Request, res: Response) => {
      res.status(200).json({
        success: true,
        publishedCount: getPublishedBlogPosts().length,
      });
    }
  );
}
