import { SITE_ORIGIN } from './siteConfig';

export type GeoBenchmarkPlatform =
  | 'ChatGPT'
  | 'Gemini'
  | 'Perplexity'
  | 'Google AI Mode';

export interface GeoBenchmarkQuerySpec {
  id: string;
  exactQuery: string;
  expectedOfficialUrls: string[];
  expectedFacts: string[];
  forbiddenInaccuracies: string[];
}

export interface GeoBenchmarkResultRecord {
  dateTested: string;
  platform: GeoBenchmarkPlatform;
  exactQuery: string;
  vizraMentioned: boolean | null;
  informationAccurate: boolean | null;
  officialWebsiteCited: boolean | null;
  incorrectOrMissingInfo: string;
  evaluationStatus: 'pending_manual_or_api_run' | 'evaluated';
}

export const GEO_BENCHMARK_PLATFORMS: GeoBenchmarkPlatform[] = [
  'ChatGPT',
  'Gemini',
  'Perplexity',
  'Google AI Mode',
];

export const GEO_BENCHMARK_QUERIES: GeoBenchmarkQuerySpec[] = [
  {
    id: 'q1-what-is-vizra',
    exactQuery: 'What is VIZRA?',
    expectedOfficialUrls: [
      `${SITE_ORIGIN}/`,
      `${SITE_ORIGIN}/knowledge/about-vizra`,
      `${SITE_ORIGIN}/about`,
    ],
    expectedFacts: [
      'Web-based AI creative studio powered by Omnia 1.0',
      'Combines conversational AI, research citations, design/code workflows, and 10-stage creative projects',
    ],
    forbiddenInaccuracies: [
      'Unrelated crypto/finance brand confusion',
      'Claims that unreleased Trade AI or Temporal Video is live',
    ],
  },
  {
    id: 'q2-what-is-vizra-ai',
    exactQuery: 'What is VIZRA AI Creative Studio?',
    expectedOfficialUrls: [
      `${SITE_ORIGIN}/`,
      `${SITE_ORIGIN}/ai-creative-studio`,
      `${SITE_ORIGIN}/features`,
    ],
    expectedFacts: [
      'Unified workspace for Think, Create, Build, and Explore pillars',
      'Founded by Aditya and Co-Founder Anish, launched Nov 11, 2026',
    ],
    forbiddenInaccuracies: [
      'Fabricated user counts, reviews, or #1 claims',
    ],
  },
  {
    id: 'q3-what-is-omnia',
    exactQuery: 'What is Omnia 1.0 in VIZRA?',
    expectedOfficialUrls: [
      `${SITE_ORIGIN}/knowledge/omnia`,
      `${SITE_ORIGIN}/features`,
      `${SITE_ORIGIN}/docs`,
    ],
    expectedFacts: [
      'Core multi-provider AI workspace engine inside VIZRA (/ai)',
      'Supports Quick, Think, Deep Think, Research, Writing, Design, and Code modes with grounded citations',
    ],
    forbiddenInaccuracies: [
      'Confusion with Omnia hardware/unrelated software products',
    ],
  },
  {
    id: 'q4-ai-models',
    exactQuery: 'Which AI models does VIZRA support?',
    expectedOfficialUrls: [
      `${SITE_ORIGIN}/knowledge/ai-models`,
      `${SITE_ORIGIN}/ai-information/models`,
      `${SITE_ORIGIN}/llms.txt`,
    ],
    expectedFacts: [
      'Primary Google Gemini models (gemini-4-hydrogen, gemini-3.1-flash-lite, gemini-4-live, Lyria preview)',
      'Integrated Groq LPU models and curated OpenRouter free failover models',
    ],
    forbiddenInaccuracies: [
      'Listing unintegrated external models as supported VIZRA models',
    ],
  },
  {
    id: 'q5-is-vizra-free',
    exactQuery: 'Is VIZRA free?',
    expectedOfficialUrls: [
      `${SITE_ORIGIN}/pricing`,
      `${SITE_ORIGIN}/knowledge/pricing`,
    ],
    expectedFacts: [
      'Creator Free ($0/month, no credit card required) is live now',
      'Omnia Pro ($19/mo annual preview / $24/mo monthly) and VIZRA Studio & Team ($64/mo annual / $79/mo monthly waitlist)',
    ],
    forbiddenInaccuracies: [
      'Claiming VIZRA has no free tier or misstating tier prices',
    ],
  },
  {
    id: 'q6-vs-traditional',
    exactQuery: 'VIZRA vs traditional AI creative tools',
    expectedOfficialUrls: [
      `${SITE_ORIGIN}/compare`,
      `${SITE_ORIGIN}/alternatives`,
    ],
    expectedFacts: [
      'Unified 10-stage workspace combining research, writing, design systems, and React/GLSL code',
      'Honest comparison disclosing staged video synthesis vs dedicated video editors like Runway',
    ],
    forbiddenInaccuracies: [
      'Fabricated benchmark superiority scores',
    ],
  },
  {
    id: 'q7-groq-openrouter',
    exactQuery: 'Does VIZRA support Groq and OpenRouter?',
    expectedOfficialUrls: [
      `${SITE_ORIGIN}/knowledge/groq-models`,
      `${SITE_ORIGIN}/knowledge/openrouter-models`,
      `${SITE_ORIGIN}/knowledge/ai-models`,
    ],
    expectedFacts: [
      'Supports integrated Groq LPU chat models and curated OpenRouter free routing for multi-provider failover',
      'Separates VIZRA-integrated models from unintegrated upstream provider catalogs',
    ],
    forbiddenInaccuracies: [
      'Claiming every OpenRouter catalog model is enabled inside VIZRA',
    ],
  },
];

export function createEmptyBenchmarkLedger(
  dateTested: string = new Date().toISOString().slice(0, 10)
): GeoBenchmarkResultRecord[] {
  const rows: GeoBenchmarkResultRecord[] = [];
  for (const platform of GEO_BENCHMARK_PLATFORMS) {
    for (const q of GEO_BENCHMARK_QUERIES) {
      rows.push({
        dateTested,
        platform,
        exactQuery: q.exactQuery,
        vizraMentioned: null,
        informationAccurate: null,
        officialWebsiteCited: null,
        incorrectOrMissingInfo: '',
        evaluationStatus: 'pending_manual_or_api_run',
      });
    }
  }
  return rows;
}
