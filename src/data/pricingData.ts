import { SITE_ORIGIN } from '../config/siteConfig';

export type PlanId = 'starter' | 'pro' | 'studio';

export interface VizraPricingPlan {
  id: PlanId;
  name: string;
  availabilityStatus: string;
  monthlyPriceUsd: number;
  annualMonthlyEquivalentUsd: number;
  annualTotalUsd: number;
  billingFrequency: string;
  usageLimits: string;
  aiModelAvailability: string;
  includedFeatures: string[];
  supportLevel: string;
  schemaDescription: string;
}

export const VIZRA_PRICING_PLANS: VizraPricingPlan[] = [
  {
    id: 'starter',
    name: 'Creator Free',
    availabilityStatus: 'Available Now',
    monthlyPriceUsd: 0,
    annualMonthlyEquivalentUsd: 0,
    annualTotalUsd: 0,
    billingFrequency: 'Free / No card required',
    usageLimits: '60 requests/min · Up to 3 active guided projects · 10 MB uploads/file',
    aiModelAvailability:
      'Omnia 1.0 (Google Gemini) + verified Groq & OpenRouter failover models',
    includedFeatures: [
      'Omnia Quick, Think & Research modes',
      'Live web-backed answers with clickable HTTPS citations',
      'Up to 3 active 10-stage creative project workspaces',
      'Image, PDF & document uploads up to 10 MB per file',
      'Free AI Prompt Optimizer & standard creative tools',
    ],
    supportLevel: 'Public Help Docs & Community Support',
    schemaDescription:
      'Creator Free ($0 forever): Omnia 1.0 Quick, Think, and Research modes, verified search citations, up to 3 active 10-stage workspaces, 60 req/min, and 10 MB uploads.',
  },
  {
    id: 'pro',
    name: 'Omnia Pro',
    availabilityStatus: 'Commercial Preview',
    monthlyPriceUsd: 24,
    annualMonthlyEquivalentUsd: 19,
    annualTotalUsd: 228,
    billingFrequency: 'Monthly ($24/mo) or Annual ($19/mo · $228/yr, 20% off) — Preview',
    usageLimits: '240 requests/min (Preview) · Unlimited active projects · 15 MB uploads/file',
    aiModelAvailability:
      'Priority Omnia 1.0 multi-provider routing across Google Gemini, Groq & OpenRouter',
    includedFeatures: [
      'Everything in Creator Free, plus unlimited 10-stage workspaces',
      'Priority Deep Research & faster response speeds',
      'Audio Studio & Live Voice early access preview (Adult 18+)',
      'Science & Research Explorer tools (AlphaFold, PubChem, PubMed)',
      'Cross-device cloud project sync when signed in',
    ],
    supportLevel: 'Priority Email Support',
    schemaDescription:
      'Omnia Pro (Commercial Preview): $19/mo billed annually ($228/yr) or $24/mo monthly. Unlimited 10-stage projects, 240 req/min quota, 15 MB uploads, Audio Studio & Live Voice preview.',
  },
  {
    id: 'studio',
    name: 'VIZRA Studio & Team',
    availabilityStatus: 'Coming Soon · Waitlist',
    monthlyPriceUsd: 79,
    annualMonthlyEquivalentUsd: 64,
    annualTotalUsd: 768,
    billingFrequency: 'Monthly ($79/mo) or Annual ($64/mo · $768/yr, 20% off) — Waitlist',
    usageLimits: 'Custom team concurrency limits · Unlimited shared projects · 15 MB + Team Library',
    aiModelAvailability:
      'Full Omnia multi-provider routing + private team reference library context',
    includedFeatures: [
      'Everything in Omnia Pro, plus shared team workspaces',
      'Role-based workspace permissions & centralized administration',
      'Private team reference libraries & shared custom context',
      'Priority studio onboarding & usage controls',
      'Enhanced privacy & governance controls for commercial teams',
    ],
    supportLevel: 'Shared Roles & Dedicated Studio Onboarding',
    schemaDescription:
      'VIZRA Studio & Team (Coming Soon · Waitlist): $64/mo billed annually ($768/yr) or $79/mo monthly. Custom concurrency limits, shared team workspaces, role permissions, and dedicated onboarding.',
  },
];

export interface PricingComparisonAttributeRow {
  attribute: string;
  starter: string;
  pro: string;
  studio: string;
}

export const PRICING_COMPARISON_MATRIX: PricingComparisonAttributeRow[] = [
  {
    attribute: 'Plan Status',
    starter: 'Available Now',
    pro: 'Commercial Preview (No active card charge)',
    studio: 'Coming Soon · Waitlist',
  },
  {
    attribute: 'Monthly Price',
    starter: '$0 / month',
    pro: '$24 / month',
    studio: '$79 / month',
  },
  {
    attribute: 'Annual Billing Price',
    starter: '$0 / year',
    pro: '$19 / month ($228 / year · 20% off)',
    studio: '$64 / month ($768 / year · 20% off)',
  },
  {
    attribute: 'Billing Frequency',
    starter: 'Free forever · No card required',
    pro: 'Monthly or Annual (Preview registration)',
    studio: 'Monthly or Annual (Waitlist registration)',
  },
  {
    attribute: 'Included Features',
    starter:
      'Omnia Quick, Think & Research, web citations, 3 active projects, Prompt Optimizer',
    pro: 'Unlimited projects, Priority Deep Research, Audio & Live Voice preview, cloud sync',
    studio: 'Shared team workspaces, role permissions, private team libraries, central controls',
  },
  {
    attribute: 'Usage Limitations',
    starter: '60 req/min · 3 active projects · 10 MB uploads/file',
    pro: '240 req/min (Preview) · Unlimited projects · 15 MB uploads/file',
    studio: 'Custom team limits · Unlimited shared workspaces · 15 MB + Team Library',
  },
  {
    attribute: 'AI Model Availability',
    starter: 'Google Gemini (Omnia 1.0) + verified Groq & OpenRouter failover',
    pro: 'Priority routing across integrated Google Gemini, Groq & OpenRouter models',
    studio: 'Full multi-provider routing + private team library RAG context',
  },
  {
    attribute: 'Support Level',
    starter: 'Help Docs & Community',
    pro: 'Priority Email Support',
    studio: 'Shared Roles & Dedicated Onboarding',
  },
];

export function buildPricingOffersJsonLd(): Record<string, unknown>[] {
  return [
    {
      '@type': 'Offer',
      name: 'Creator Free',
      price: '0',
      priceCurrency: 'USD',
      availability: 'https://schema.org/InStock',
      url: `${SITE_ORIGIN}/pricing`,
      description: VIZRA_PRICING_PLANS[0].schemaDescription,
    },
    {
      '@type': 'Offer',
      name: 'Omnia Pro (Annual Preview)',
      price: '19',
      priceCurrency: 'USD',
      billingDuration: 'P1M',
      availability: 'https://schema.org/PreOrder',
      url: `${SITE_ORIGIN}/pricing`,
      description: VIZRA_PRICING_PLANS[1].schemaDescription,
    },
    {
      '@type': 'Offer',
      name: 'Omnia Pro (Monthly Preview)',
      price: '24',
      priceCurrency: 'USD',
      billingDuration: 'P1M',
      availability: 'https://schema.org/PreOrder',
      url: `${SITE_ORIGIN}/pricing`,
      description: VIZRA_PRICING_PLANS[1].schemaDescription,
    },
    {
      '@type': 'Offer',
      name: 'VIZRA Studio & Team (Annual Waitlist)',
      price: '64',
      priceCurrency: 'USD',
      billingDuration: 'P1M',
      availability: 'https://schema.org/PreOrder',
      url: `${SITE_ORIGIN}/pricing`,
      description: VIZRA_PRICING_PLANS[2].schemaDescription,
    },
    {
      '@type': 'Offer',
      name: 'VIZRA Studio & Team (Monthly Waitlist)',
      price: '79',
      priceCurrency: 'USD',
      billingDuration: 'P1M',
      availability: 'https://schema.org/PreOrder',
      url: `${SITE_ORIGIN}/pricing`,
      description: VIZRA_PRICING_PLANS[2].schemaDescription,
    },
  ];
}
