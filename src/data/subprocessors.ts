/**
 * Single shared sub-processor and third-party service disclosure table
 * reused across VIZRA Privacy Policy, Terms & Conditions, and Cookie Policy.
 *
 * Only technologies actually present in the repository are listed.
 * Active, consent-gated, pending-approval, and env-gated services are
 * clearly distinguished.
 */

export interface SubprocessorEntry {
  service: string;
  status: string;
  dataProcessed: string;
  purpose: string;
}

export const VIZRA_SUBPROCESSORS: readonly SubprocessorEntry[] = [
  {
    service: 'Supabase Authentication',
    status: 'Active',
    dataProcessed:
      'UID, email, email verification status, display name, OAuth profile avatar, JWT session',
    purpose:
      'Primary user authentication, Google OAuth & Email/Password sign-in, session security',
  },
  {
    service: 'Google Firebase (Cloud Firestore)',
    status: 'Active',
    dataProcessed:
      'Owner-scoped creator profile, projects, saved messages, non-PII privacy preferences',
    purpose: 'Owner-isolated cloud workspace persistence & real-time presence',
  },
  {
    service: 'Vercel Inc. (Hosting & Consent-Gated Web Analytics)',
    status: 'Active',
    dataProcessed:
      'HTTP requests, edge country header; optional analytics beacons only after Analytics consent',
    purpose:
      'Web hosting, CDN delivery, serverless API execution, consent-gated aggregate traffic metrics',
  },
  {
    service: 'Google Tag Manager (GTM-PKHBJKZ2) & GA4 (when configured)',
    status: 'Active (Consent-Gated)',
    dataProcessed:
      'Consent signals; tag loading strictly deferred until Analytics or Advertising consent',
    purpose: 'Consent-aware tag orchestration and optional GA4 measurement when configured',
  },
  {
    service: 'Google AdSense (ca-pub-2808034055890408)',
    status: 'Pending Approval (Consent-Gated)',
    dataProcessed:
      'Passive verification meta tag on public verification routes; ad script loads only after adult Advertising consent on editorial routes',
    purpose:
      'Pending third-party advertising network subject to Google review, Consent Mode v2 & certified CMP for EEA/UK/CH',
  },
  {
    service: 'Google Gemini API & Lyria (@google/genai)',
    status: 'Active (Server Proxy)',
    dataProcessed:
      'User prompts, uploaded attachments, selected model requests during active inference',
    purpose:
      'Omnia 1.0 multimodal responses, code/visual/audio generation via secure /api/* proxy',
  },
  {
    service: 'Groq API (LPU Inference)',
    status: 'Active (Server Proxy, When Configured)',
    dataProcessed: 'User prompts and chat history for selected Groq-routed requests',
    purpose: 'Low-latency text/reasoning inference and failover via protected /api/* proxy',
  },
  {
    service: 'OpenRouter API',
    status: 'Active (Server Proxy, When Configured)',
    dataProcessed: 'User prompts and chat history for selected OpenRouter-routed requests',
    purpose: 'Curated free-tier and resilient multi-model failover via protected /api/* proxy',
  },
  {
    service: 'AgentMail (and optional Resend fallback)',
    status: 'Active (When Configured)',
    dataProcessed:
      'Recipient email address, verification/password-reset links, masked-IP security notices',
    purpose: 'Transactional account security and authentication emails',
  },
  {
    service: 'Sentry (@sentry/react)',
    status: 'Optional (Env-Gated)',
    dataProcessed: 'Scrubbed error stack traces and release identifiers (PII stripped before send)',
    purpose: 'Frontend/backend crash diagnostics only when DSN environment variable is enabled',
  },
  {
    service: 'Upstash Redis',
    status: 'Optional (Env-Gated)',
    dataProcessed: 'Transient sliding-window rate-limit counters and non-PII session keys',
    purpose: 'Distributed API rate limiting only when Redis credentials are configured',
  },
  {
    service: 'EMBL-EBI AlphaFold DB & NCBI PubChem / PubMed',
    status: 'Active (User-Triggered)',
    dataProcessed: 'Scientific query terms submitted explicitly in Science Hub',
    purpose: 'Public biomedical & molecular reference lookups proxied through server',
  },
] as const;

export function getSubprocessorsTable(): { headers: string[]; rows: string[][] } {
  return {
    headers: ['Service / Provider', 'Status', 'Data Processed', 'Purpose'],
    rows: VIZRA_SUBPROCESSORS.map((item) => [
      item.service,
      item.status,
      item.dataProcessed,
      item.purpose,
    ]),
  };
}
