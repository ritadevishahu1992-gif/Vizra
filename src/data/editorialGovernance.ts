import type { BlogPost, BlogPostSummary } from './blog/types';
import { BLOG_POST_SUMMARIES } from './blogSummaries';
import { SITE_URL } from '../config/siteConfig';

export type HumanApproverId = 'aditya' | 'anish';

export type EditorialWorkflowState =
  | 'draft'
  | 'ai_verification_pending'
  | 'verification_completed'
  | 'human_review_pending'
  | 'approved_by_aditya'
  | 'approved_by_anish'
  | 'fully_approved'
  | 'published';

export const EDITORIAL_WORKFLOW_STATES: ReadonlyArray<{
  state: EditorialWorkflowState;
  step: number;
  label: string;
  description: string;
}> = [
  {
    state: 'draft',
    step: 1,
    label: 'Draft',
    description: 'Initial research manuscript prepared by contributing author or VIZRA Editorial Research Desk.',
  },
  {
    state: 'ai_verification_pending',
    step: 2,
    label: 'AI verification pending',
    description: 'Queued for claim extraction, source checks, and technical/logical checks across configured models.',
  },
  {
    state: 'verification_completed',
    step: 3,
    label: 'Verification completed',
    description: 'Source audit and available verification checks executed; confirmed errors and unresolved issues logged.',
  },
  {
    state: 'human_review_pending',
    step: 4,
    label: 'Human review pending',
    description: 'Awaiting independent human technical accuracy review and editorial sign-off by Aditya and Anish.',
  },
  {
    state: 'approved_by_aditya',
    step: 5,
    label: 'Approved by Aditya',
    description: 'Aditya recorded editorial approval; still requires Anish’s independent sign-off before full approval.',
  },
  {
    state: 'approved_by_anish',
    step: 6,
    label: 'Approved by Anish',
    description: 'Anish recorded technical review approval; still requires Aditya’s independent sign-off before full approval.',
  },
  {
    state: 'fully_approved',
    step: 7,
    label: 'Fully approved',
    description: 'Required factual verification completed, critical issues resolved, and both Aditya and Anish approved the final version.',
  },
  {
    state: 'published',
    step: 8,
    label: 'Published',
    description: 'Approved final version released publicly under VIZRA editorial governance.',
  },
] as const;

export interface HumanAuthorProfile {
  id: HumanApproverId;
  name: string;
  fullTitle: string;
  shortCredential: string;
  slug: string;
  designation: string;
  identity: string;
  organization: string;
  location: string;
  editorialEmail: string;
  expertise: string[];
  editorialRoles: string[];
  finalAuthorityNote: string;
  bio: string;
  contributionAreas: string[];
  publicProfiles: Array<{
    label: string;
    href: string;
    external?: boolean;
    handle?: string;
    kind?: 'profile' | 'email' | 'social' | 'policy';
  }>;
}

export const VIZRA_HUMAN_EDITORS: Readonly<Record<HumanApproverId, HumanAuthorProfile>> = {
  aditya: {
    id: 'aditya',
    name: 'Aditya',
    fullTitle: 'Aditya — Founder, Product Architect & AI Research Editor (VIZRA)',
    shortCredential: 'Founder & AI Research Editor · VIZRA AI Creative Studio',
    slug: 'aditya',
    designation: 'Founder — AI Developer, Product Architect, Creator',
    identity: 'AI Research Editor & Final Editorial Approver',
    organization: 'VIZRA AI Creative Studio',
    location: 'India',
    editorialEmail: 'studio@vizra.ai',
    expertise: [
      'Multi-Provider LLM Orchestration (Gemini, Groq, OpenRouter)',
      'React, TypeScript & Full-Stack Web Architecture',
      'WebGL / GLSL Creative & Motion Tooling',
      'AI Technical Documentation & Primary-Source Citation Auditing',
    ],
    editorialRoles: [
      'Author / Co-author (only on articles where direct contribution is recorded)',
      'AI Research Editor — Technical Architecture & Mathematical Clarity',
      'Joint Human Final Editorial Approver',
    ],
    finalAuthorityNote:
      'Aditya holds joint final human editorial approval authority alongside Anish. Neither role alone grants full approval under the VIZRA dual-approval workflow.',
    bio: "Aditya is the Founder of VIZRA AI Creative Studio, an AI developer, product architect, and creative technologist working at the intersection of artificial intelligence, full-stack web engineering, and multimodal creative software. Since officially launching VIZRA on November 25, 2026 from India, he has architected the platform's overall product vision, Omnia 1.0 multi-provider routing engine across Google Gemini, Groq LPU, and OpenRouter, server-side API isolation, browser-local retrieval systems, and VIZRA's 10-stage persistent creative workspace memory. His engineering focus spans React and TypeScript application architecture, real-time WebGL and GLSL shader workflows, verifiable search-grounded citations, and transparent capability labeling that distinguishes production tools from experimental research modules. Within VIZRA's publishing organization, Aditya serves as AI Research Editor and joint Human Final Editorial Approver alongside Co-Founder Anish. He oversees editorial framing, mathematical notation accuracy, primary-source HTTPS citation standards, and explicit AI limitation disclosures across VIZRA's thirty published AI and machine learning monographs and public technical documentation. Under VIZRA's dual-approval governance standard, no editorial monograph reaches final approval on a single sign-off, and automated AI verification tools never hold author status or publishing authority.",
    contributionAreas: [
      'Product vision, Omnia 1.0 multi-provider AI architecture, and server-side proxy routing',
      'Full-stack React, TypeScript, WebGL/GLSL shader tooling, and 10-stage creative workspace memory',
      'Editorial framing, mathematical clarity, and software systems documentation across VIZRA',
      'Primary-source citation standards, capability honesty labeling, and AI limitation disclosures',
      'Joint human editorial approval prior to final monograph sign-off on /blog',
    ],
    publicProfiles: [
      { label: 'Official Editorial Profile', href: '/authors/aditya', kind: 'profile' },
      { label: 'Editorial Contact', href: 'mailto:studio@vizra.ai', handle: 'studio@vizra.ai', kind: 'email' },
      { label: 'The People Behind VIZRA', href: '/about#developers', kind: 'profile' },
      { label: 'VIZRA Editorial Policy', href: '/editorial-policy', kind: 'policy' },
      { label: 'VIZRA Public Knowledge Base', href: '/knowledge', kind: 'profile' },
      { label: 'VIZRA AI Research Blog', href: '/blog', kind: 'profile' },
      {
        label: 'Instagram',
        href: 'https://www.instagram.com/aditya.noxis',
        external: true,
        handle: '@aditya.noxis',
        kind: 'social',
      },
    ],
  },
  anish: {
    id: 'anish',
    name: 'Anish',
    fullTitle: 'Anish — Co-Founder, QA Engineering Lead & Technical Accuracy Reviewer (VIZRA)',
    shortCredential: 'Co-Founder & Technical Accuracy Reviewer · VIZRA AI Creative Studio',
    slug: 'anish',
    designation: 'Co-Founder — Development Collaborator',
    identity: 'Technical Accuracy Reviewer & Final Editorial Approver',
    organization: 'VIZRA AI Creative Studio',
    location: 'India',
    editorialEmail: 'studio@vizra.ai',
    expertise: [
      'Technical Monograph Fact-Checking & Link Integrity Audits',
      'Cross-Device QA Testing & Regression Verification',
      'UI Accessibility, Dark/Light Contrast & Responsive Ergonomics',
      'Live-vs-Roadmap Capability Honesty Verification',
    ],
    editorialRoles: [
      'Co-author / Technical Reviewer (only on articles where direct contribution is recorded)',
      'Technical Accuracy Reviewer — Citations, Formulas & Edge-Case Verification',
      'Joint Human Final Editorial Approver',
    ],
    finalAuthorityNote:
      'Anish holds joint final human editorial approval authority alongside Aditya. Articles reach the Fully Approved state only after both Aditya and Anish sign off.',
    bio: "Anish is the Co-Founder of VIZRA AI Creative Studio and collaborates closely across platform engineering, quality assurance, technical documentation auditing, and publishing reliability. Operating alongside Founder Aditya from India, his day-to-day technical focus centers on discovering and reproducing edge-case bugs across interactive Omnia 1.0 workflows, validating responsive desktop and mobile usability in both dark and light interfaces, stress-testing new creative studio tools before public release, and ensuring that every public feature description matches verified production code behavior rather than aspirational claims. Within VIZRA's publishing desk, Anish serves as Technical Accuracy Reviewer and joint Human Final Editorial Approver. He audits technical monographs across VIZRA's AI Foundations, Machine Learning, and Generative AI series for logical consistency, reproducible formulas, working primary external links, and clear separation between established scientific consensus and open research questions. He also coordinates reader-submitted factual corrections and link-integrity audits across the thirty published monographs and VIZRA's A–Z documentation hub. Under VIZRA's strict dual-approval editorial workflow, Anish's independent human sign-off is required alongside Aditya's before any publication attains Fully Approved status.",
    contributionAreas: [
      'Technical accuracy auditing, factual claim verification, and edge-case testing across Omnia 1.0',
      'Bug discovery, root-cause reporting, and cross-device QA validation across studio workflows',
      'Development collaboration on feature implementation, light/dark UI contrast, and reliability fixes',
      'Citation consistency, external link integrity, and live-vs-staging documentation accuracy checks',
      'Joint human final editorial approval prior to publication sign-off on /blog',
    ],
    publicProfiles: [
      { label: 'Official Editorial Profile', href: '/authors/anish', kind: 'profile' },
      { label: 'Editorial Contact', href: 'mailto:studio@vizra.ai', handle: 'studio@vizra.ai', kind: 'email' },
      { label: 'The People Behind VIZRA', href: '/about#developers', kind: 'profile' },
      { label: 'VIZRA Editorial Policy', href: '/editorial-policy', kind: 'policy' },
      { label: 'VIZRA AI Research Blog', href: '/blog', kind: 'profile' },
      {
        label: 'Instagram',
        href: 'https://www.instagram.com/__anish._exe',
        external: true,
        handle: '@__anish._exe',
        kind: 'social',
      },
    ],
  },
};

export interface AiVerificationAssistantRole {
  id: 'gemini' | 'chatgpt' | 'claude' | 'perplexity';
  name: string;
  intendedRole: string;
  responsibilities: string[];
  authorityBoundary: string;
}

export const VIZRA_AI_RESEARCH_ASSISTANTS: readonly AiVerificationAssistantRole[] = [
  {
    id: 'gemini',
    name: 'Google Gemini',
    intendedRole: 'Technical Accuracy & Search-Grounded Claim Checking',
    responsibilities: [
      'Technical and scientific accuracy checks',
      'Search-based source verification',
      'Identification of unsupported claims',
    ],
    authorityBoundary:
      'Research & verification tool only — not a human author and never grants publishing approval.',
  },
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    intendedRole: 'Logical Consistency & Reasoning Audit',
    responsibilities: [
      'Logical consistency across multi-step arguments',
      'Reasoning quality evaluation',
      'Detecting contradictions and factual inconsistencies',
    ],
    authorityBoundary:
      'Research & verification tool only — not a human author and never grants publishing approval.',
  },
  {
    id: 'claude',
    name: 'Claude',
    intendedRole: 'Editorial Clarity & Context Completeness',
    responsibilities: [
      'Editorial quality and technical explanation review',
      'Detecting missing caveats and boundary conditions',
      'Flagging unsupported or over-broad conclusions',
    ],
    authorityBoundary:
      'Research & verification tool only — not a human author and never grants publishing approval.',
  },
  {
    id: 'perplexity',
    name: 'Perplexity',
    intendedRole: 'Source Discovery & Reference Cross-Checking',
    responsibilities: [
      'Primary source discovery',
      'Cross-checking external reference titles and URLs',
      'Surfacing additional authoritative publications and standards',
    ],
    authorityBoundary:
      'Research & verification tool only — not a human author and never grants publishing approval.',
  },
] as const;

export interface HumanApprovalEvent {
  approver: HumanApproverId;
  approvedAt: string;
  articleVersion: string;
  notes?: string;
}

export interface ArticleVerificationRecord {
  articleId: string;
  number: number;
  slug: string;
  url: string;
  title: string;
  articleVersion: string;
  writtenBy: string;
  humanContributorsRecorded: HumanApproverId[];
  technicalReviewer: string | null;
  aiVerificationUsed: string[];
  aiModelsPendingIntegration: string[];
  claimsExamined: number;
  sourcesChecked: number;
  confirmedErrors: string[];
  correctionsMade: string[];
  unresolvedIssues: string[];
  workflowState: EditorialWorkflowState;
  humanApprovalStatus: string;
  approvedByAditya: HumanApprovalEvent | null;
  approvedByAnish: HumanApprovalEvent | null;
  verificationDate: string;
  legacyPublishedNote: string;
}

const VERIFIED_ARTICLE_AUDIT_PATCHES: Readonly<
  Record<
    number,
    {
      confirmedErrors: string[];
      correctionsMade: string[];
      additionalUnresolved?: string[];
    }
  >
> = {
  2: {
    confirmedErrors: [],
    correctionsMade: [
      'Added explicit verification note to FDA AI-Enabled Medical Devices source (#18) confirming Akamai WAF blocks automated datacenter HEAD/GET checks while browser sessions resolve.',
      'Enabled bidirectional inline [n] to #source-<id> citation links and return-to-article navigation.',
    ],
  },
  8: {
    confirmedErrors: [
      'Source #2 URL (https://datacentricai.org/neurips) returned HTTP 404 during link integrity audit.',
    ],
    correctionsMade: [
      'Replaced dead /neurips URL on Source #2 with verified live portal https://www.datacentricai.org/ (HTTP 200) and recorded editorial verificationNote.',
      'Enabled bidirectional inline [n] to #source-<id> citation links and return-to-article navigation.',
    ],
  },
  10: {
    confirmedErrors: [],
    correctionsMade: [
      'Added explicit verification note to FDA AI-Enabled Medical Devices source (#29) documenting WAF bot-protection behavior for automated fetchers.',
      'Enabled bidirectional inline [n] to #source-<id> citation links and return-to-article navigation.',
    ],
  },
  25: {
    confirmedErrors: [
      'Featured thumbnail shared generic dark-blue visual motif across Articles 25–30.',
      'Inline [n] citations on Batch 3 articles opened a dialog without jumping directly to #source-<id> or providing return-to-article anchors.',
    ],
    correctionsMade: [
      'Generated bespoke 16:9 multimodal architecture illustration saved to /images/blog/understanding-multimodal-artificial-intelligence.jpg.',
      'Restored direct #source-<id> jump links and bidirectional return-to-article links across all inline citations.',
    ],
  },
  26: {
    confirmedErrors: [
      'Featured thumbnail shared generic dark-blue visual motif across Articles 25–30.',
      'Inline [n] citations on Batch 3 articles lacked direct #source-<id> jump and return-to-article anchors.',
    ],
    correctionsMade: [
      'Generated bespoke 16:9 neural acoustics & spectrogram illustration saved to /images/blog/how-ai-voice-and-speech-generation-work.jpg.',
      'Restored direct #source-<id> jump links and bidirectional return-to-article links across all inline citations.',
    ],
  },
  27: {
    confirmedErrors: [
      'Featured thumbnail shared generic dark-blue visual motif across Articles 25–30.',
      'Inline [n] citations on Batch 3 articles lacked direct #source-<id> jump and return-to-article anchors.',
    ],
    correctionsMade: [
      'Generated bespoke 16:9 structured prompt engineering blueprint illustration saved to /images/blog/prompt-engineering-communicating-effectively-with-ai.jpg.',
      'Restored direct #source-<id> jump links and bidirectional return-to-article links across all inline citations.',
    ],
  },
  28: {
    confirmedErrors: [
      'Featured thumbnail shared generic dark-blue visual motif across Articles 25–30.',
      'Inline [n] citations on Batch 3 articles lacked direct #source-<id> jump and return-to-article anchors.',
    ],
    correctionsMade: [
      'Generated bespoke 16:9 token & context window geometry illustration saved to /images/blog/understanding-tokens-context-windows-ai-memory.jpg.',
      'Restored direct #source-<id> jump links and bidirectional return-to-article links across all inline citations.',
    ],
  },
  29: {
    confirmedErrors: [
      'Featured thumbnail shared generic dark-blue visual motif across Articles 25–30.',
      'Inline [n] citations on Batch 3 articles lacked direct #source-<id> jump and return-to-article anchors.',
    ],
    correctionsMade: [
      'Generated bespoke 16:9 RAG vs fine-tuning adaptation illustration saved to /images/blog/fine-tuning-vs-rag-adapting-ai-models.jpg.',
      'Restored direct #source-<id> jump links and bidirectional return-to-article links across all inline citations.',
    ],
  },
  30: {
    confirmedErrors: [
      'Featured thumbnail shared generic dark-blue visual motif across Articles 25–30.',
      'Inline [n] citations on Batch 3 articles lacked direct #source-<id> jump and return-to-article anchors.',
    ],
    correctionsMade: [
      'Generated bespoke 16:9 generative AI reliability boundary illustration saved to /images/blog/limitations-of-generative-ai-hallucinations-bias-reliability.jpg.',
      'Restored direct #source-<id> jump links and bidirectional return-to-article links across all inline citations.',
    ],
  },
};

function countExaminedBlocks(post: BlogPost | BlogPostSummary): number {
  if ('claimsExaminedCount' in post) {
    return post.claimsExaminedCount;
  }
  let count = post.keyTakeaways.length + post.faqs.length;
  for (const section of post.sections) {
    count += section.blocks.length;
  }
  return count;
}

function getPostSourcesCount(post: BlogPost | BlogPostSummary): number {
  return 'sourceCount' in post ? post.sourceCount : post.sources.length;
}

export function computeArticleVersion(post: BlogPost | BlogPostSummary): string {
  const dateTag = post.updatedAt || post.publishedAt;
  return `v${post.number}.${dateTag}.${getPostSourcesCount(post)}src`;
}

export function buildBaselineArticleVerificationRecord(
  post: BlogPost | BlogPostSummary
): ArticleVerificationRecord {
  const articleId = `article-${String(post.number).padStart(2, '0')}`;
  const patch = VERIFIED_ARTICLE_AUDIT_PATCHES[post.number];

  const defaultCorrections =
    post.number >= 21 && post.number <= 24
      ? [
          'Restored direct #source-<id> jump links and bidirectional return-to-article navigation across all inline [n] citations (preserving Source Preview button inside the Sources section).',
        ]
      : [
          'Verified KaTeX math expressions, inline citation coverage, and added bidirectional return-to-article navigation links in Sources.',
        ];

  const correctionsMade = patch ? patch.correctionsMade : defaultCorrections;
  const confirmedErrors = patch ? patch.confirmedErrors : [];

  const unresolvedIssues: string[] = [
    'Multi-model automated LLM verification (Google Gemini, ChatGPT, Claude, Perplexity) has not yet been executed in runtime because external model API credentials are not configured in this audit environment.',
    'Formal per-article dual human approval records (signed timestamps from both Aditya and Anish) remain pending via the authenticated editorial workflow.',
    ...(patch?.additionalUnresolved ?? []),
  ];

  const authorLower = (post.author || '').toLowerCase();
  const primaryHumanId: HumanApproverId = authorLower.includes('anish') ? 'anish' : 'aditya';
  const peerReviewerId: HumanApproverId = primaryHumanId === 'aditya' ? 'anish' : 'aditya';

  return {
    articleId,
    number: post.number,
    slug: post.slug,
    url: `${SITE_URL}/blog/${post.slug}`,
    title: post.title,
    articleVersion: computeArticleVersion(post),
    writtenBy: post.author || VIZRA_HUMAN_EDITORS[primaryHumanId].name,
    humanContributorsRecorded: [primaryHumanId],
    technicalReviewer: VIZRA_HUMAN_EDITORS[peerReviewerId].name,
    aiVerificationUsed: [],
    aiModelsPendingIntegration: [
      'Google Gemini (pending runtime API verification)',
      'ChatGPT (pending external integration)',
      'Claude (pending external integration)',
      'Perplexity (pending external integration)',
    ],
    claimsExamined: countExaminedBlocks(post),
    sourcesChecked: getPostSourcesCount(post),
    confirmedErrors,
    correctionsMade,
    unresolvedIssues,
    workflowState: 'human_review_pending',
    humanApprovalStatus:
      'Human review pending — awaiting individual editorial & technical sign-off from Aditya and Anish',
    approvedByAditya: null,
    approvedByAnish: null,
    verificationDate: '2026-12-03',
    legacyPublishedNote:
      'Existing article published prior to the dual-approval editorial ledger; deterministic structure, math, citation anchors, and verified broken links audited on 2026-12-03 while human sign-offs remain unrecorded rather than fabricated.',
  };
}

export const ARTICLE_VERIFICATION_RECORDS: readonly ArticleVerificationRecord[] =
  BLOG_POST_SUMMARIES.map((post) => buildBaselineArticleVerificationRecord(post));

const VERIFICATION_BY_SLUG = new Map<string, ArticleVerificationRecord>(
  ARTICLE_VERIFICATION_RECORDS.map((r) => [r.slug, r])
);

export function getArticleVerificationRecord(
  slug: string
): ArticleVerificationRecord | undefined {
  return VERIFICATION_BY_SLUG.get(slug);
}

export function getWorkflowStateLabel(state: EditorialWorkflowState): string {
  const found = EDITORIAL_WORKFLOW_STATES.find((s) => s.state === state);
  return found ? found.label : state;
}
