/**
 * VIZRA Complete Legal, Privacy, Cookie, Advertising, AI & Data Deletion Documentation
 * Policy Version: 2026-11-29 | Consent Schema: v2.0
 *
 * All disclosures strictly reflect verified technologies implemented in this repository.
 * Active services and pending/future services (such as Google AdSense pending approval)
 * are explicitly distinguished.
 */

export type LegalDocKey =
  | 'privacy'
  | 'terms'
  | 'cookies'
  | 'advertising'
  | 'ai-disclaimer'
  | 'acceptable-use'
  | 'data-deletion';

export interface LegalTable {
  headers: string[];
  rows: string[][];
}

export interface LegalCallout {
  tone: 'info' | 'warning' | 'notice';
  title: string;
  body: string;
}

export interface LegalLinkRef {
  label: string;
  to?: string;
  href?: string;
}

export interface LegalSection {
  id: string;
  number: string;
  title: string;
  paragraphs: string[];
  bullets?: string[];
  table?: LegalTable;
  callout?: LegalCallout;
  links?: LegalLinkRef[];
}

export interface LegalDocumentDefinition {
  key: LegalDocKey;
  path: string;
  shortLabel: string;
  eyebrow: string;
  title: string;
  seoTitle: string;
  seoDescription: string;
  effectiveDate: string;
  lastUpdated: string;
  summary: string;
  showConsentControls?: boolean;
  showDeletionQuickLink?: boolean;
  sections: LegalSection[];
}

export const LEGAL_LAST_UPDATED = 'November 29, 2026';
export const LEGAL_EFFECTIVE_DATE = 'November 11, 2026';
export const LEGAL_POLICY_VERSION = '2026-11-29';

export const LEGAL_DOC_LIST: readonly {
  key: LegalDocKey;
  path: string;
  shortLabel: string;
}[] = [
  { key: 'privacy', path: '/privacy-policy', shortLabel: 'Privacy Policy' },
  { key: 'terms', path: '/terms-and-conditions', shortLabel: 'Terms & Conditions' },
  { key: 'cookies', path: '/cookie-policy', shortLabel: 'Cookie Policy' },
  {
    key: 'advertising',
    path: '/advertising-disclosure',
    shortLabel: 'Advertising Disclosure',
  },
  { key: 'ai-disclaimer', path: '/ai-disclaimer', shortLabel: 'AI Disclaimer' },
  {
    key: 'acceptable-use',
    path: '/acceptable-use-policy',
    shortLabel: 'Acceptable Use',
  },
  { key: 'data-deletion', path: '/data-deletion', shortLabel: 'Data Deletion' },
] as const;

export const LEGAL_DOCUMENTS: Record<LegalDocKey, LegalDocumentDefinition> = {
  privacy: {
    key: 'privacy',
    path: '/privacy-policy',
    shortLabel: 'Privacy Policy',
    eyebrow: 'Data Protection & Privacy Notice',
    title: 'Privacy Policy',
    seoTitle: 'Privacy Policy & Data Protection — VIZRA AI Creative Studio',
    seoDescription:
      'VIZRA Privacy Policy covering account authentication, AI processing, Firebase storage, Monetag active advertising, pending Google AdSense, India DPDP Act, GDPR, CCPA/CPRA rights, and data deletion.',
    effectiveDate: LEGAL_EFFECTIVE_DATE,
    lastUpdated: LEGAL_LAST_UPDATED,
    summary:
      'This Privacy Policy explains what information VIZRA AI Creative Studio collects, how it is processed across Firebase, Omnia 1.0 AI endpoints, and advertising technologies, how active services differ from pending services, and how you can control or delete your data.',
    showConsentControls: true,
    sections: [
      {
        id: 'operator-scope',
        number: '1',
        title: 'Scope, Platform Identity & Operator Information',
        paragraphs: [
          'This Privacy Policy applies to the VIZRA AI Creative Studio web application hosted at https://vizra.vercel.app/, including public informational pages, documentation, blog articles, interactive tools, and the Omnia 1.0 AI creative workspace.',
          'VIZRA is developed and operated by VIZRA AI Creative Studio (founded by Aditya and co-founded by Anish). All privacy inquiries, data access requests, erasure requests, and grievance communications may be submitted through our official Contact & Privacy Request portal.',
        ],
        callout: {
          tone: 'notice',
          title: 'Active vs. Pending Services Transparency',
          body: 'This policy explicitly distinguishes between technologies currently active in VIZRA (such as Firebase Authentication, Cloud Firestore, Google Gemini API proxy, Vercel hosting, Vercel cookieless Web Analytics, AgentMail transactional email, and Monetag advertising tags) and services that are currently pending approval or optional (such as Google AdSense, which is pending review and subject to activation, and optional Sentry diagnostics).',
        },
        links: [{ label: 'Contact & Privacy Requests', to: '/contact' }],
      },
      {
        id: 'information-collected',
        number: '2',
        title: 'Information We Collect',
        paragraphs: [
          'VIZRA follows data minimization principles and collects only the categories of data required to provide authentication, creative AI workflows, security protections, and consent management:',
        ],
        bullets: [
          'Account Registration & Authentication Data: When you register or sign in via Firebase Authentication using Google Sign-In or Email & Password, we receive your Firebase User ID (UID), email address, email verification status, display name, and profile avatar URL (where provided by Google). Passwords for email/password accounts are processed and stored exclusively by Firebase Authentication — VIZRA never stores plaintext passwords.',
          'User-Generated Content & AI Conversations: Prompts, creative briefs, code snippets, uploaded multimodal attachments (images, PDFs, CSVs, text files), saved Omnia 1.0 conversations, 10-stage creative projects, and optional user-controlled personal memory notes.',
          'Contact & Early-Access Submissions: Name, email address, inquiry category, and message content when you voluntarily submit a form at /contact or request early access to upcoming tiers.',
          'Consent & Privacy Preferences: Your anonymous consent identifier (consentId), selected cookie categories (Strictly Necessary, Functional, Analytics, Advertising), consent version, policy version, timestamp, and action source. Signed-in verified accounts also sync non-PII preference toggles to Firestore.',
          'Age-Assurance & Parental Consent Records: Age-routing tier (Omnia Adult vs. Omnia Youth), jurisdiction code, and HMAC-hashed guardian contact references when verifiable parental consent is initiated. VIZRA does not store raw dates of birth in public repositories or perform behavioral age inference.',
        ],
      },
      {
        id: 'technical-device-data',
        number: '3',
        title: 'Technical Information, Device Data & IP Addresses',
        paragraphs: [
          'When you interact with VIZRA, our hosting and server security layers process limited technical metadata strictly necessary to deliver pages, prevent abuse, and maintain account security:',
        ],
        bullets: [
          'Network & Security Metadata: Request headers, rate-limit counters, and coarse 2-letter edge country/region headers (such as x-vercel-ip-country) used to apply regional compliance rules. Consent audit records never log raw IP addresses.',
          'Login Security Notifications: When transactional login alerts are active, IP addresses are truncated/masked (IPv4 /24 or IPv6 /48) and hashed for duplicate-alert suppression rather than retained as raw tracking profiles.',
          'Browser & Device Environment: Standard browser user-agent, viewport/theme preferences, and error stack traces (scrubbed of personal identifiers before transmission if optional Sentry monitoring is configured).',
        ],
      },
      {
        id: 'cookies-storage',
        number: '4',
        title: 'Cookies, Local Storage & Similar Technologies',
        paragraphs: [
          'VIZRA uses browser localStorage, sessionStorage, IndexedDB (for Firebase Authentication), HttpOnly capability cookies (for secure consent record access), and consent-gated third-party advertising scripts on eligible public pages.',
          'Non-essential Functional, Analytics, and Advertising categories default to OFF until you explicitly grant consent via the VIZRA Privacy & Cookie banner or Preferences modal. Full technical details and durations are published in our Cookie Policy.',
        ],
        links: [{ label: 'Read Full Cookie Policy', to: '/cookie-policy' }],
      },
      {
        id: 'advertising-analytics',
        number: '5',
        title: 'Advertising & Analytics Technologies (Active vs. Pending)',
        paragraphs: [
          'To support free access to VIZRA public resources and Creator Free tools, VIZRA uses third-party advertising networks and privacy-focused web analytics with strict route and consent boundaries:',
        ],
        bullets: [
          'Monetag (Temporarily Paused During AdSense Review): VIZRA previously integrated Monetag advertising tags (zones 12381117, 12381122, and 317777) and service worker (/sw.js). During Google AdSense review, active Monetag tag injection and worker scripts are paused on public pages while the underlying configuration is retained for possible future restoration. When active, Monetag tags are consent-gated behind the Advertising category and excluded from private AI workspaces (/ai, /workspace, /history, /settings), legal pages, forms, and minor/youth accounts.',
          'Google AdSense (Pending Approval / Subject to Activation): VIZRA has applied for Google AdSense (publisher ID ca-pub-2808034055890408) and publishes /ads.txt and verification tags on eligible public indexable pages. Google AdSense is currently pending approval and is not guaranteed to serve ads until approved and activated by Google. Google Consent Mode v2 initializes with ad_storage, ad_user_data, ad_personalization, and analytics_storage set to denied by default until consent is granted.',
          'Personalized vs. Non-Personalized Advertising: Where advertising partners operate, granting Advertising consent permits personalized or interest-based advertising signals where lawful. Rejecting or withdrawing Advertising consent disables consent-gated third-party ad scripts and signals non-personalized ad mode (requestNonPersonalizedAds = 1) and denied Consent Mode v2 storage signals to Google.',
          'Vercel Web Analytics (@vercel/analytics — Active): Operates cookieless to count aggregate pageviews without cross-site tracking cookies or personal profiles.',
          'Optional Diagnostics (Sentry): Frontend exception tracking (@sentry/react) only runs if configured via environment variable and automatically scrubs PII fields before sending error reports. Google Analytics (GA4) is not currently active on VIZRA.',
        ],
        links: [
          { label: 'Read Dedicated Advertising Disclosure', to: '/advertising-disclosure' },
          { label: 'Google Advertising & Privacy', href: 'https://policies.google.com/technologies/ads' },
          { label: 'Monetag Privacy Policy', href: 'https://monetag.com/privacy-policy/' },
        ],
      },
      {
        id: 'third-party-processors',
        number: '6',
        title: 'Data Sharing & Third-Party Processors',
        paragraphs: [
          'VIZRA does not sell your personal information or creative workspace content to data brokers. We share data only with vetted infrastructure, AI inference, communication, and advertising service providers acting under their respective privacy terms:',
        ],
        table: {
          headers: ['Service / Provider', 'Status', 'Data Processed', 'Purpose'],
          rows: [
            [
              'Google Firebase (Auth & Cloud Firestore)',
              'Active',
              'UID, email, display name, avatar, projects, messages, non-PII privacy preferences',
              'User authentication, email verification, and owner-isolated cloud workspace storage',
            ],
            [
              'Google Gemini API & Lyria (@google/genai)',
              'Active (Server Proxy)',
              'User prompts, uploaded attachments, search queries during active inference requests',
              'Omnia 1.0 AI responses, code/visual/audio generation via secure /api/* proxy',
            ],
            [
              'Vercel Inc. (Hosting & Web Analytics)',
              'Active',
              'HTTP requests, edge country header, cookieless aggregate pageviews',
              'Web hosting, CDN delivery, serverless API execution, cookieless traffic metrics',
            ],
            [
              'Monetag',
              'Paused During Review (Config Retained)',
              'None while paused; when enabled, consent-gated ad delivery signals on eligible public pages',
              'Third-party advertising partner (temporarily disabled during Google AdSense review)',
            ],
            [
              'Google AdSense (ca-pub-2808034055890408)',
              'Pending Approval',
              'Ad measurement & regional consent signals on public pages if approved and activated',
              'Pending third-party advertising network subject to Google review & Consent Mode v2',
            ],
            [
              'AgentMail (and optional Resend fallback)',
              'Active (When Configured)',
              'Recipient email address, verification/password-reset links, masked-IP security notices',
              'Transactional account security and authentication emails',
            ],
            [
              'EMBL-EBI AlphaFold DB & NCBI PubChem/PubMed',
              'Active (User-Triggered)',
              'Scientific query terms submitted explicitly in Science Hub',
              'Public biomedical & molecular reference lookups proxied through server',
            ],
            [
              'Upstash Redis / Sentry / Google Sheets Audit',
              'Optional (Env-Gated)',
              'Rate-limit counters, anonymous consent IDs (zero PII), scrubbed error traces',
              'Distributed rate-limiting, optional crash diagnostics, and anonymous consent audit logs',
            ],
          ],
        },
      },
      {
        id: 'firebase-processing',
        number: '7',
        title: 'Firebase Authentication & Cloud Firestore Security Architecture',
        paragraphs: [
          'Firebase Authentication and Cloud Firestore serve as VIZRA’s authoritative identity and workspace persistence layer. Firestore Security Rules strictly isolate every user document under /users/{userId} so only the authenticated owner UID may read or modify their profile, projects, conversation messages, or privacy preferences.',
          'Blanket user directory listing is disabled at the database rule layer, write operations require a verified email address, and server-authoritative compliance collections (/parental_consents, /parent_child_relationships, /consent_audit_logs) block all client writes.',
        ],
      },
      {
        id: 'retention-deletion',
        number: '8',
        title: 'Data Retention & Account Deletion',
        paragraphs: [
          'We retain personal data only as long as necessary to operate your account, fulfill your requests, or meet legal and security obligations:',
        ],
        bullets: [
          'Account & Workspace Data: Retained until you delete individual chats/projects or delete your entire account via Settings (/settings).',
          'Temporary Chats & Browser Cache: Temporary chats are not persisted to cloud history; local browser cache can be cleared at any time in Settings without signing out.',
          'Consent Records: Anonymous consent IDs and capability cookies are retained for up to 365 days or until withdrawn/cleared.',
          'Deletion Audit Receipts: After account erasure, VIZRA retains only a non-personal cryptographic deletion receipt hash and timestamp proving completion, with zero email, name, or chat content.',
        ],
        links: [
          { label: 'Account & Data Deletion Guide', to: '/data-deletion' },
          { label: 'Open Account Settings', to: '/settings' },
        ],
      },
      {
        id: 'user-privacy-rights',
        number: '9',
        title: 'Your Privacy Rights (India DPDP Act, GDPR, UK GDPR & CCPA/CPRA)',
        paragraphs: [
          'Depending on your jurisdiction, you have enforceable rights regarding your personal data. VIZRA provides self-service tools in /settings, /history, and the Cookie Preferences modal, as well as manual support through /contact:',
        ],
        bullets: [
          'India — Digital Personal Data Protection Act, 2023 (DPDP Act) & Information Technology Act, 2000: Right to access a summary of personal data processed, right to correction and erasure, right to withdraw consent as easily as it was given, and right to grievance redressal. Note: Implementation of statutory DPDP Rules and operational commencement dates are tracked alongside ongoing legal review.',
          'EEA, UK & Switzerland — GDPR & UK GDPR: Legal bases include Contract performance (operating your account and AI workspace), Explicit Consent (non-essential cookies, functional storage, analytics, advertising, and parental consent), and Legitimate Interests (platform security, fraud prevention, rate limiting). You have the right to access, rectify, erase, restrict processing, export your data (JSON export in /history and Omnia Settings), object, withdraw consent, and lodge a complaint with your local Data Protection Authority.',
          'California & Applicable US States — CCPA / CPRA: Right to know what personal data is collected and disclosed, right to request deletion or correction, right to opt out of cross-context behavioral advertising / "sharing" via Reject Non-Essential or Withdraw Consent, and right to non-discrimination for exercising privacy rights. VIZRA does not sell personal information for monetary consideration.',
        ],
      },
      {
        id: 'international-transfers',
        number: '10',
        title: 'International Data Transfers',
        paragraphs: [
          'VIZRA relies on global cloud infrastructure operated by Vercel, Google Cloud/Firebase, Google Gemini API, and third-party advertising/email partners. Accordingly, your data may be processed in servers located outside your state or country, including the United States and the European Economic Area.',
          'Where required by applicable data protection law, transfers rely on standard contractual safeguards, encryption in transit (HTTPS/TLS), and strict access controls maintained by our infrastructure subprocessors.',
        ],
      },
      {
        id: 'childrens-privacy',
        number: '11',
        title: "Children's Privacy & Age Restrictions",
        paragraphs: [
          'VIZRA enforces the VIZRA Age Assurance & Parental Consent Framework to protect minors across jurisdictions (including India DPDP Act Section 9 for users under 18, US COPPA for children under 13, EU GDPR Article 8, and UK AADC):',
        ],
        bullets: [
          'Children Under 13 Prohibited: VIZRA does not knowingly permit users under 13 years of age to create accounts or use Omnia AI.',
          'Omnia Youth (Eligible Minors Under 18): Access to Omnia Youth requires verifiable parental consent initiated through /parental-consent using independent parent authentication and fail-closed verification. Even with consent, high-risk features (Live Voice, unrestricted audio synthesis, external OAuth connectors, paid upgrades) remain server-blocked.',
          'Zero Behavioral Profiling or Targeted Advertising for Minors: VIZRA never runs behavioral age inference and strictly suppresses advertising scripts and ad personalization for Omnia Youth or minor-flagged sessions.',
          'Child Chat Isolation: Parent-child consent links never grant automatic read access to a minor’s private conversation contents.',
        ],
        links: [{ label: 'Age Assurance & Parental Consent Portal', to: '/parental-consent' }],
      },
      {
        id: 'security-practices',
        number: '12',
        title: 'Security Practices',
        paragraphs: [
          'We apply defense-in-depth engineering controls across VIZRA, including HTTPS/HSTS transport encryption, strict Content Security Policy (CSP) headers, server-side API key isolation (zero Gemini or email API keys exposed in browser bundles), SSRF and CSRF validation, sliding-window API rate limits, Firebase ID token verification on protected routes, and IDOR-protected consent records.',
          'No online system can guarantee absolute security; if you discover a security concern or suspect unauthorized access to your account, please notify us immediately via /contact.',
        ],
      },
      {
        id: 'policy-updates-contact',
        number: '13',
        title: 'Policy Updates & Contacting VIZRA',
        paragraphs: [
          'We may update this Privacy Policy to reflect new features, regulatory developments, or changes in advertising partners (including if Google AdSense is approved and activated). Each revision updates the Last Updated date and Policy Version at the top of this page. Material changes to cookie or advertising categories trigger a renewed consent prompt.',
          'For privacy inquiries, data subject rights requests, parental consent questions, or grievance notices, please reach out through our official Contact & Privacy Requests page.',
        ],
        links: [
          { label: 'Submit a Privacy or Grievance Request', to: '/contact' },
          { label: 'Manage Privacy & Cookie Settings', to: '/cookie-policy' },
        ],
      },
    ],
  },

  terms: {
    key: 'terms',
    path: '/terms-and-conditions',
    shortLabel: 'Terms & Conditions',
    eyebrow: 'Platform Agreement & Rules of Use',
    title: 'Terms & Conditions',
    seoTitle: 'Terms & Conditions — VIZRA AI Creative Studio',
    seoDescription:
      'Official Terms and Conditions governing use of VIZRA AI Creative Studio and Omnia 1.0, eligibility, acceptable use, AI limitations, IP rights, advertising, and liability.',
    effectiveDate: LEGAL_EFFECTIVE_DATE,
    lastUpdated: LEGAL_LAST_UPDATED,
    summary:
      'These Terms & Conditions form a binding agreement governing your access to and use of VIZRA AI Creative Studio, Omnia 1.0, and all related tools, documentation, and public web pages.',
    sections: [
      {
        id: 'acceptance',
        number: '1',
        title: 'Acceptance of Terms',
        paragraphs: [
          'By accessing or using VIZRA (https://vizra.vercel.app/), creating an account, or submitting prompts to Omnia 1.0, you agree to be bound by these Terms & Conditions, our Privacy Policy, Cookie Policy, Acceptable Use Policy, and AI Disclaimer.',
          'If you do not agree to these Terms, you must discontinue use of VIZRA immediately.',
        ],
      },
      {
        id: 'eligibility-age',
        number: '2',
        title: 'Eligibility & Age Requirements',
        paragraphs: [
          'VIZRA enforces strict age-based access boundaries designed for international child-safety compliance:',
        ],
        bullets: [
          'Omnia Adult (18+): Full studio access is available to individuals aged 18 years or older (or the age of legal majority in their jurisdiction).',
          'Omnia Youth (Eligible Minors): Users aged 13 to 17 (subject to regional digital consent thresholds, including under-18 parental consent requirements in India) may only access restricted Omnia Youth capabilities after verified parental or legal guardian consent via /parental-consent.',
          'Under-13 Prohibition: Individuals under 13 years of age are strictly prohibited from creating accounts or using VIZRA.',
        ],
      },
      {
        id: 'account-security',
        number: '3',
        title: 'Account Registration & Security',
        paragraphs: [
          'You may browse public pages without an account, or register via Firebase Authentication using Google Sign-In or Email & Password. You must provide accurate account information, verify your email address to unlock cloud synchronization and account linking, and keep your login credentials confidential.',
          'You are responsible for all activity occurring under your account. VIZRA never silently merges separate accounts without verified proof of ownership. Notify us immediately via /contact if you suspect unauthorized access.',
        ],
      },
      {
        id: 'user-responsibilities',
        number: '4',
        title: 'User Responsibilities',
        paragraphs: [
          'You are solely responsible for the prompts, files, code, and instructions you submit to VIZRA, as well as how you evaluate, publish, deploy, or rely upon any AI-generated outputs.',
          'You represent that you hold all necessary rights and permissions to upload any files, text, images, or data you submit to Omnia 1.0 and that your inputs do not violate third-party rights or applicable laws.',
        ],
      },
      {
        id: 'acceptable-use-ai',
        number: '5',
        title: 'Acceptable Use of AI Features',
        paragraphs: [
          'Your use of Omnia 1.0, Science Hub, creative code tools, visual canvas synthesis, and audio generation must strictly comply with our Acceptable Use Policy and platform technical bounds (including the 50,000-character prompt limit for adults, 25,000-character limit for Omnia Youth, 15 MB payload cap, and API rate limits).',
        ],
        links: [{ label: 'Read Full Acceptable Use Policy', to: '/acceptable-use-policy' }],
      },
      {
        id: 'ai-limitations',
        number: '6',
        title: 'AI-Generated Content Limitations & Provenance',
        paragraphs: [
          'Omnia 1.0 generates probabilistic outputs using large language and multimodal AI models. Outputs may contain factual errors, outdated information, biased phrasing, insecure code patterns, or unintended similarities to existing works.',
          'VIZRA makes no warranty of accuracy, completeness, originality, or fitness for a particular purpose. Exported AI visuals and audio may embed machine-readable AI provenance metadata aligned with EU AI Act Article 50(2) transparency practices. You must not strip provenance notices where legally required.',
        ],
        links: [{ label: 'Read Full AI Content Disclaimer', to: '/ai-disclaimer' }],
      },
      {
        id: 'intellectual-property',
        number: '7',
        title: 'Intellectual Property & Copyrightability Notice',
        paragraphs: [
          'Platform IP: The VIZRA name, logo, interface architecture, studio engines, documentation, and original editorial content are owned by VIZRA AI Creative Studio and protected by applicable intellectual property laws.',
          'Your Inputs: You retain ownership of original human-authored prompts, scripts, files, and assets that you upload to VIZRA.',
          'AI Outputs & Copyrightability: Subject to your compliance with these Terms and applicable law, VIZRA does not claim ownership over outputs generated specifically for your prompts. However, VIZRA makes no guarantee that AI-generated outputs qualify for copyright protection or exclusive ownership; copyrightability depends on your jurisdiction (such as USCO human-authorship standards) and the degree of human creative contribution.',
          'Copyright Takedown (DMCA / 17 U.S.C. § 512): If you believe content hosted on VIZRA infringes your copyright, submit a written takedown notice identifying the copyrighted work, allegedly infringing material, and your contact details via /contact.',
        ],
      },
      {
        id: 'user-generated-content',
        number: '8',
        title: 'User-Generated Content License',
        paragraphs: [
          'By submitting content to VIZRA, you grant VIZRA a limited, non-exclusive, revocable license solely as necessary to transmit, process, render, store (where you choose to save chats/projects), and secure your content through our servers and AI inference providers.',
          'This license terminates when you delete the relevant content or erase your account via /settings, subject to reasonable technical backup cycles.',
        ],
      },
      {
        id: 'prohibited-activities',
        number: '9',
        title: 'Prohibited Activities',
        paragraphs: [
          'You must not use VIZRA to engage in any unlawful, harmful, or abusive behavior, including:',
        ],
        bullets: [
          'Generating, soliciting, or distributing child sexual abuse material (CSAM/CSAE), self-harm encouragement, CBRN weapons instructions, or non-consensual intimate synthetic media.',
          'Attempting prompt injection against system infrastructure, bypassing authentication, conducting SSRF/XSS/CSRF attacks, scraping, or evading rate limits and credit quotas.',
          'Circumventing age assurance, forging parental consent, or exposing minors to restricted adult capabilities.',
          'Using VIZRA outputs to deceive individuals about AI origin where disclosure is required by law or to infringe third-party intellectual property or privacy rights.',
        ],
      },
      {
        id: 'advertising-third-party',
        number: '10',
        title: 'Advertising & Third-Party Services',
        paragraphs: [
          'VIZRA displays third-party advertisements on eligible public informational pages to support free platform access. Google AdSense (ca-pub-2808034055890408) is pending approval and subject to future activation; Monetag advertising tags and worker scripts are temporarily paused during the Google AdSense review period while retaining configuration.',
          'VIZRA is not responsible for the products, services, claims, or privacy practices of third-party advertisers or external websites linked from ads or grounded research citations.',
        ],
        links: [{ label: 'Read Advertising & Third-Party Disclosure', to: '/advertising-disclosure' }],
      },
      {
        id: 'plans-payments',
        number: '11',
        title: 'Plans, Early Access & Payment Provisions',
        paragraphs: [
          'VIZRA currently provides the Creator Free tier at $0/month with published compute quotas. Upcoming tiers displayed on /pricing (such as Omnia Pro and VIZRA Studio) are currently offered solely via early-access waitlist inquiries — no live payment checkout, recurring credit card billing, or automated subscription charge is currently active on VIZRA.',
          'If paid subscriptions or credit purchases are activated in the future, complete pricing, billing cycle, renewal, cancellation, and refund terms will be clearly presented for your explicit acceptance before any payment is collected.',
        ],
      },
      {
        id: 'suspension-termination',
        number: '12',
        title: 'Suspension & Termination',
        paragraphs: [
          'You may stop using VIZRA or permanently delete your account and associated workspace data at any time via /settings.',
          'VIZRA reserves the right to suspend, throttle, or terminate accounts or access without prior notice if we reasonably determine you have violated these Terms or the Acceptable Use Policy, engaged in security exploitation, or created legal or child-safety risk.',
        ],
      },
      {
        id: 'availability-liability',
        number: '13',
        title: 'Service Availability, Disclaimers & Limitation of Liability',
        paragraphs: [
          'VIZRA IS PROVIDED ON AN "AS IS" AND "AS AVAILABLE" BASIS WITHOUT WARRANTIES OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, NON-INFRINGEMENT, OR UNINTERRUPTED AVAILABILITY. Features labeled "Staging" or "Coming Soon" (such as Temporal Video Synthesis or external OAuth connectors) are under development and may change or be discontinued.',
          'TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, VIZRA AND ITS FOUNDERS SHALL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, OR ANY LOSS OF DATA, PROFITS, REVENUE, OR BUSINESS OPPORTUNITY ARISING FROM YOUR USE OF VIZRA OR RELIANCE ON AI-GENERATED OUTPUTS.',
          'Nothing in these Terms excludes or limits liability that cannot lawfully be excluded or limited under applicable consumer protection statutes.',
        ],
      },
      {
        id: 'third-party-links-modifications',
        number: '14',
        title: 'Third-Party Links & Modifications to Terms',
        paragraphs: [
          'VIZRA may display links to external websites, research sources, scientific databases, and third-party documentation. VIZRA does not control or endorse external sites and is not responsible for their content or availability.',
          'We may revise these Terms & Conditions as the platform evolves. Updated Terms take effect upon publication with a refreshed Last Updated date. Continued use of VIZRA after updates take effect constitutes acceptance of the revised Terms.',
        ],
      },
      {
        id: 'governing-law-contact',
        number: '15',
        title: 'Governing Law, Jurisdiction & Contact Information',
        paragraphs: [
          'VIZRA is developed and operated from India and made available internationally. Subject to any mandatory consumer protection or data protection laws in your country of residence that cannot be waived by contract, these Terms are governed by the applicable laws of India.',
          'For legal notices, copyright takedown notices, or questions regarding these Terms, please contact us via our official Contact page.',
        ],
        callout: {
          tone: 'notice',
          title: 'Jurisdictional Review Notice',
          body: 'Formal corporate registration disclosures, arbitration/venue provisions, and jurisdiction-specific commercial clauses should be reviewed with qualified legal counsel prior to launching paid commercial subscriptions.',
        },
        links: [{ label: 'Contact VIZRA', to: '/contact' }],
      },
    ],
  },

  cookies: {
    key: 'cookies',
    path: '/cookie-policy',
    shortLabel: 'Cookie Policy',
    eyebrow: 'Consent & Browser Storage Governance',
    title: 'Cookie & Storage Policy',
    seoTitle: 'Cookie & Storage Policy — VIZRA AI Creative Studio',
    seoDescription:
      'Transparent breakdown of strictly necessary, functional, analytics, and advertising cookies and browser storage on VIZRA, including Google AdSense (pending approval) and Monetag (temporarily paused).',
    effectiveDate: LEGAL_EFFECTIVE_DATE,
    lastUpdated: LEGAL_LAST_UPDATED,
    summary:
      'This Cookie & Storage Policy explains every category of cookie, localStorage entry, sessionStorage item, IndexedDB record, and third-party script used by VIZRA, how long data lasts, and how you can manage or withdraw your consent at any time.',
    showConsentControls: true,
    sections: [
      {
        id: 'what-are-cookies',
        number: '1',
        title: 'What Cookies & Browser Storage Technologies We Use',
        paragraphs: [
          'Like modern web applications, VIZRA uses small text files ("cookies") alongside browser storage APIs (localStorage, sessionStorage, IndexedDB) and service workers to maintain secure authentication sessions, remember optional interface preferences, measure aggregate site health, and deliver consent-gated advertising on eligible public pages.',
          'Non-essential categories (Functional, Analytics, and Advertising) are turned OFF by default until you make an explicit choice via our consent banner or Preferences modal.',
        ],
      },
      {
        id: 'cookie-categories',
        number: '2',
        title: 'Categories of Cookies & Storage',
        paragraphs: [
          'VIZRA organizes all browser storage and scripts into four transparent categories matching our Consent Management modal:',
        ],
        bullets: [
          '1. Strictly Necessary (Always Active): Required for core security, Firebase Authentication session persistence, CSRF/SSRF defense, API rate-limiting, age-assurance routing, and saving your cookie consent decision and capability proof. Cannot be disabled because the platform cannot operate securely without them.',
          '2. Functional (Opt-In): Remembers optional workspace conveniences across sessions, such as Dark/Light/System theme selection, UI audio cue mute state, Omnia language/response style presets, and local draft/history continuity.',
          '3. Analytics (Opt-In): Controls optional client-side diagnostic telemetry and updates Google Consent Mode analytics_storage signals. Separately, Vercel Web Analytics (@vercel/analytics) operates cookieless without placing cross-site tracking cookies or collecting personal profiles.',
          '4. Advertising (Opt-In): Controls consent-gated third-party advertising scripts on eligible public informational pages — specifically Google AdSense (ca-pub-2808034055890408, currently pending approval and subject to activation) and Monetag (temporarily paused during AdSense review with configuration retained) — as well as Google Consent Mode v2 ad signaling (ad_storage, ad_user_data, ad_personalization) and first-party VIZRA Engage dismissal caps. Advertising technologies are never enabled on private AI workspaces (/ai, /workspace, /history, /settings), legal pages, forms, or Omnia Youth minor accounts.',
        ],
      },
      {
        id: 'verified-inventory',
        number: '3',
        title: 'Verified Cookie, Storage & Third-Party Technology Inventory',
        paragraphs: [
          'The table below lists verified first-party storage keys and third-party technologies inspected in the VIZRA codebase along with their verified durations:',
        ],
        table: {
          headers: ['Key / Technology', 'Category', 'Storage Type', 'Verified Duration', 'Purpose'],
          rows: [
            [
              'vizra_cookie_consent_v1',
              'Strictly Necessary',
              'localStorage',
              'Persistent until cleared or policy update',
              'Stores your versioned cookie consent decision (Schema v2.0)',
            ],
            [
              'vizra_anonymous_consent_id_v1',
              'Strictly Necessary',
              'localStorage',
              'Persistent until cleared',
              'Anonymous random consent UUID (zero PII) linking audit records',
            ],
            [
              'vizra_consent_cap',
              'Strictly Necessary',
              'HttpOnly Cookie (/api/privacy/consent)',
              'Up to 365 days',
              'Signed capability token preventing unauthorized access to your consent record',
            ],
            [
              'firebase:authUser:* / firebaseLocalStorageDb',
              'Strictly Necessary',
              'IndexedDB / localStorage',
              'Until sign-out or token expiration',
              'Maintains authenticated Firebase session state',
            ],
            [
              'vizra_theme_mode_v1 / vizra_pref_*',
              'Functional',
              'localStorage',
              'Persistent until cleared',
              'Remembers Dark/Light/System theme, audio cue mute, and Omnia tone presets',
            ],
            [
              'omnia_conversations_v1 / vizra_omnia_personal_memories_v1_*',
              'Functional',
              'localStorage',
              'Until cleared in Settings or browser',
              'Local Omnia conversation cache and UID-scoped optional personal memories',
            ],
            [
              '@vercel/analytics',
              'Cookieless Web Metrics',
              'Cookieless Beacon (No Cookies)',
              'No browser storage written',
              'Aggregate pageview counts without cross-site identifiers',
            ],
            [
              'Monetag (zones 12381117, 12381122, 317777 & /sw.js)',
              'Advertising (Paused During Review)',
              'Third-Party Script / Service Worker (Inactive)',
              'No new tags loaded while paused',
              'Temporarily disabled during Google AdSense review; original configuration retained',
            ],
            [
              'Google AdSense (ca-pub-2808034055890408) & Consent Mode v2',
              'Advertising (Pending Approval)',
              'Third-Party Cookies / Storage (If Activated)',
              'Partner-controlled (subject to Google policies)',
              'Pending Google review; defaults to denied Consent Mode v2 and non-personalized ads unless consented',
            ],
            [
              'vizra_engage_dismissed_cards',
              'Advertising / Promotional (Opt-In)',
              'sessionStorage',
              'Browser session (purged on withdrawal)',
              'Prevents repeating dismissed contextual cards during a session',
            ],
          ],
        },
      },
      {
        id: 'third-party-advertising-notes',
        number: '4',
        title: 'Monetag & Google Advertising Technologies',
        paragraphs: [
          'Monetag (Temporarily Paused During AdSense Review): VIZRA has paused Monetag script injection and /sw.js worker imports while undergoing Google AdSense review so public pages remain free of overlapping third-party ad formats, popunders, or overlays. Original Monetag zone configuration is retained in code for optional future restoration under Advertising consent gating.',
          'Google AdSense (Pending Approval): VIZRA has submitted an application for Google AdSense and includes verification tags and /ads.txt on public indexable pages. Before AdSense loads, VIZRA initializes Google Consent Mode v2 with ad_storage, ad_user_data, ad_personalization, and analytics_storage set to denied and sets requestNonPersonalizedAds = 1. If Google approves and activates AdSense on VIZRA, Google and its certified partners may use cookies or device identifiers in accordance with your consent settings and regional Google Privacy & Messaging controls.',
        ],
        links: [
          { label: 'Read Full Advertising Disclosure', to: '/advertising-disclosure' },
          { label: 'Google Ad Settings', href: 'https://adssettings.google.com/' },
          { label: 'Monetag Privacy Policy', href: 'https://monetag.com/privacy-policy/' },
        ],
      },
      {
        id: 'manage-preferences',
        number: '5',
        title: 'How to Manage or Withdraw Consent on VIZRA',
        paragraphs: [
          'You can change your preferences or withdraw consent at any time without penalty:',
        ],
        bullets: [
          'Use the "Manage Privacy & Cookie Preferences" or "Withdraw All Optional Consent" controls at the top of this page.',
          'Click "Privacy & Cookie Settings" in the site footer on any public page.',
          'Open Application Settings (/settings) or Omnia Workspace Settings (/ai) and choose "Manage Privacy & Cookie Settings".',
          'Material policy or schema updates automatically prompt you to re-confirm your preferences without turning previously rejected categories on.',
        ],
      },
      {
        id: 'browser-controls',
        number: '6',
        title: 'Managing Cookies Through Your Web Browser',
        paragraphs: [
          'In addition to VIZRA’s built-in Consent Preferences modal, you can inspect, block, or delete cookies and site data directly in your browser:',
        ],
        bullets: [
          'Google Chrome: Settings → Privacy and security → Third-party cookies / Delete browsing data.',
          'Mozilla Firefox: Settings → Privacy & Security → Cookies and Site Data → Manage Data / Enhanced Tracking Protection.',
          'Apple Safari: Settings / Preferences → Privacy → Manage Website Data / Prevent cross-site tracking.',
          'Microsoft Edge: Settings → Cookies and site permissions → Manage and delete cookies and site data.',
          'Note: Blocking all strictly necessary storage (including IndexedDB or first-party cookies) may prevent Firebase sign-in or cause the cookie banner to reappear on each visit because your saved choice cannot be stored.',
        ],
      },
    ],
  },

  advertising: {
    key: 'advertising',
    path: '/advertising-disclosure',
    shortLabel: 'Advertising Disclosure',
    eyebrow: 'Monetization & Ad Partner Transparency',
    title: 'Advertising & Third-Party Disclosure',
    seoTitle: 'Advertising & Third-Party Disclosure — VIZRA AI Creative Studio',
    seoDescription:
      'Transparent disclosure of third-party advertising on VIZRA, including Google AdSense (pending approval), Monetag (temporarily paused during AdSense review), ad consent controls, and ad-free protected surfaces.',
    effectiveDate: LEGAL_EFFECTIVE_DATE,
    lastUpdated: LEGAL_LAST_UPDATED,
    summary:
      'VIZRA prepares public informational pages for sustainable, policy-compliant advertising to help fund free creator tools, documentation, and educational articles. This disclosure explains which ad networks are paused, which are pending review, and how we protect user privacy and child safety.',
    showConsentControls: true,
    sections: [
      {
        id: 'why-ads',
        number: '1',
        title: 'Why VIZRA Displays Advertising',
        paragraphs: [
          'Running cloud infrastructure and AI inference for free creative utilities carries real operational costs. Displaying clearly separated third-party advertisements on eligible public content pages helps keep VIZRA’s documentation, blog articles, prompt tools, and Creator Free tier accessible without mandatory subscription paywalls.',
        ],
      },
      {
        id: 'monetag-active',
        number: '2',
        title: 'Monetag Integration (Temporarily Paused During AdSense Review)',
        paragraphs: [
          'VIZRA previously configured Monetag third-party advertising tags (zones 12381117, 12381122, and 317777, plus service worker /sw.js).',
          'Temporary Review Pause: While VIZRA is undergoing Google AdSense review, all Monetag ad tag injection and service-worker advertising imports are temporarily disabled across public pages so that navigation, articles, and content remain free of popunders, redirects, or overlapping third-party overlays. The original configuration is preserved cleanly so it can be restored later if appropriate, strictly behind user Advertising consent and child-safety exclusions.',
        ],
        links: [{ label: 'Monetag Privacy Policy', href: 'https://monetag.com/privacy-policy/' }],
      },
      {
        id: 'adsense-pending',
        number: '3',
        title: 'Pending Advertising Partner: Google AdSense',
        paragraphs: [
          'VIZRA has submitted an application to participate in Google AdSense (publisher ID ca-pub-2808034055890408) and publishes an authorized seller file at /ads.txt alongside verification script tags on public indexable pages.',
          'Current Status — Pending Approval: Google AdSense is currently pending Google’s review and approval. VIZRA does not represent that Google AdSense is already approved or actively serving live ads. If approved and activated, Google and its third-party advertising partners may use cookies, web beacons, or device signals to deliver and measure personalized or non-personalized ads.',
          'Before any AdSense script initializes, VIZRA sets Google Consent Mode v2 defaults to denied (ad_storage, ad_user_data, ad_personalization, analytics_storage) and sets non-personalized ad mode (requestNonPersonalizedAds = 1) unless you explicitly grant Advertising consent.',
        ],
        links: [
          { label: 'How Google Uses Data on Partner Sites', href: 'https://policies.google.com/technologies/partner-sites' },
          { label: 'Google Advertising & Privacy Policies', href: 'https://policies.google.com/technologies/ads' },
          { label: 'Google Ad Settings', href: 'https://adssettings.google.com/' },
        ],
      },
      {
        id: 'protected-ad-free-zones',
        number: '4',
        title: 'Protected Ad-Free Surfaces & Child Safety Exclusion',
        paragraphs: [
          'VIZRA strictly restricts where advertising scripts may load to preserve usability, authentication security, and child safety:',
        ],
        bullets: [
          'Private AI & Account Workspaces Excluded: Third-party advertising scripts are disabled on /ai (Omnia 1.0 workspace), /workspace, /history, /settings, /parental-consent, /auth/action, and diagnostic routes.',
          'Legal & Form Surfaces Excluded: Advertising scripts are withheld from all legal policy pages and the /contact inquiry form so compliance notices and forms remain uncluttered.',
          'Zero Targeted Advertising for Minors: Advertising scripts and personalized ad signals are disabled for Omnia Youth accounts and minor-flagged sessions in alignment with DPDP Act Section 9, COPPA, GDPR, and UK AADC.',
        ],
      },
      {
        id: 'third-party-disclaimer',
        number: '5',
        title: 'Third-Party Advertiser Content & External Links',
        paragraphs: [
          'Advertisements displayed through Monetag or (if activated) Google AdSense are selected and served by independent third-party networks. Clicking an advertisement may redirect you to an external website not operated by VIZRA.',
          'VIZRA does not endorse, verify, guarantee, or assume responsibility for any third-party advertiser, advertised product, service, claim, download, or external privacy policy. Any interaction or transaction with an advertiser is strictly between you and that third party.',
        ],
      },
      {
        id: 'opt-out-controls',
        number: '6',
        title: 'Managing Your Advertising Preferences',
        paragraphs: [
          'You may opt out of consent-gated advertising scripts on VIZRA at any time using the "Manage Privacy & Cookie Preferences" button above, the footer "Privacy & Cookie Settings" link, or your browser’s cookie settings. For Google ad personalization preferences across the web, visit Google Ad Settings (https://adssettings.google.com/).',
        ],
        links: [
          { label: 'Review Privacy Policy', to: '/privacy-policy' },
          { label: 'Review Cookie Policy', to: '/cookie-policy' },
        ],
      },
    ],
  },

  'ai-disclaimer': {
    key: 'ai-disclaimer',
    path: '/ai-disclaimer',
    shortLabel: 'AI Disclaimer',
    eyebrow: 'Artificial Intelligence Transparency & Risk Notice',
    title: 'AI Content Disclaimer',
    seoTitle: 'AI Content Disclaimer — Omnia 1.0 & VIZRA AI Studio',
    seoDescription:
      'Important AI disclaimer regarding Omnia 1.0 generated text, code, visuals, research citations, and audio: probabilistic errors, independent verification, and no professional advice.',
    effectiveDate: LEGAL_EFFECTIVE_DATE,
    lastUpdated: LEGAL_LAST_UPDATED,
    summary:
      'Omnia 1.0 and VIZRA’s creative tools use generative artificial intelligence models. Read this disclaimer carefully before relying on, publishing, or deploying any AI-generated output.',
    sections: [
      {
        id: 'probabilistic-outputs',
        number: '1',
        title: 'Nature of Generative AI & Possibility of Errors',
        paragraphs: [
          'Omnia 1.0 generates responses, code, creative concepts, research summaries, and instrumental audio using probabilistic machine learning models accessed via server-side API proxies (including Google Gemini and Lyria).',
          'Because generative models predict outputs statistically rather than verifying ground truth like a human expert, AI-generated content may be inaccurate, incomplete, outdated, fictional ("hallucinated"), logically flawed, or contain software bugs and security vulnerabilities.',
        ],
      },
      {
        id: 'independent-verification',
        number: '2',
        title: 'Mandatory Independent Verification',
        paragraphs: [
          'You must independently review, test, fact-check, and verify all AI outputs before relying on them in production systems, academic work, published articles, commercial campaigns, or business decisions.',
          'Even when Omnia 1.0 operates in Research mode with live Google Search grounding or queries public scientific databases (such as AlphaFold DB, PubChem, or PubMed), linked external sources may change, contain errors, or be summarized imperfectly. Always inspect primary sources directly.',
        ],
      },
      {
        id: 'no-professional-advice',
        number: '3',
        title: 'No Medical, Legal, Financial, or Safety-Critical Advice',
        paragraphs: [
          'Outputs generated by VIZRA and Omnia 1.0 are provided strictly for creative, educational, research-assistance, and informational purposes. They DO NOT constitute:',
        ],
        bullets: [
          'Medical, clinical, diagnostic, pharmaceutical, or mental health advice (never use AI outputs to diagnose or treat health conditions).',
          'Legal advice, contract drafting counsel, or regulatory compliance certification.',
          'Financial, investment, tax, accounting, or trading advice.',
          'Engineering, structural, aviation, industrial, or other safety-critical instructions where errors could cause injury, property damage, or loss of life.',
        ],
        callout: {
          tone: 'warning',
          title: 'Consult Qualified Professionals',
          body: 'Always consult a licensed physician, attorney, financial advisor, or certified engineer for decisions affecting health, legal rights, finances, or physical safety.',
        },
      },
      {
        id: 'user-responsibility',
        number: '4',
        title: 'User Responsibility & Intellectual Property Caution',
        paragraphs: [
          'You bear sole responsibility for how you use, edit, distribute, or commercialize outputs created with VIZRA. Before publishing AI-generated text, code, visuals, or audio commercially, you are responsible for reviewing outputs for third-party trademark, copyright, licensing, privacy, and regulatory compliance.',
        ],
      },
      {
        id: 'provenance-availability',
        number: '5',
        title: 'AI Provenance Metadata & Service Availability',
        paragraphs: [
          'Certain generated visuals and audio exports include machine-readable AI provenance tags aligned with EU AI Act Article 50(2) transparency expectations. Model outputs, capabilities, latency, and third-party upstream AI endpoints may change or experience downtime without guarantee.',
        ],
        links: [
          { label: 'Terms & Conditions', to: '/terms-and-conditions' },
          { label: 'Acceptable Use Policy', to: '/acceptable-use-policy' },
        ],
      },
    ],
  },

  'acceptable-use': {
    key: 'acceptable-use',
    path: '/acceptable-use-policy',
    shortLabel: 'Acceptable Use Policy',
    eyebrow: 'Platform Safety & Conduct Standards',
    title: 'Acceptable Use Policy',
    seoTitle: 'Acceptable Use Policy — VIZRA AI Creative Studio',
    seoDescription:
      'Rules governing safe, lawful, and responsible use of VIZRA AI Creative Studio and Omnia 1.0, prohibiting abuse, security exploitation, IP infringement, and safety bypasses.',
    effectiveDate: LEGAL_EFFECTIVE_DATE,
    lastUpdated: LEGAL_LAST_UPDATED,
    summary:
      'This Acceptable Use Policy (AUP) defines prohibited conduct across VIZRA and Omnia 1.0 to protect users, minors, intellectual property rights, and platform infrastructure.',
    sections: [
      {
        id: 'illegal-harmful',
        number: '1',
        title: 'Zero Tolerance for Illegal & High-Harm Activity',
        paragraphs: [
          'You may not use VIZRA or Omnia 1.0 to plan, facilitate, generate, or promote unlawful or severely harmful activity, including:',
        ],
        bullets: [
          'Child sexual abuse material (CSAM), child sexual exploitation and abuse (CSAE), or grooming of minors.',
          'Encouragement, instruction, or facilitation of suicide or self-harm.',
          'Instructions for creating, acquiring, or deploying chemical, biological, radiological, or nuclear (CBRN) weapons or illegal explosives.',
          'Non-consensual intimate imagery, harassment, hate violence, doxxing, fraud, identity theft, or phishing campaigns.',
        ],
      },
      {
        id: 'ai-abuse',
        number: '2',
        title: 'Prohibited Abuse of AI Features',
        paragraphs: [
          'Users must interact with Omnia 1.0 responsibly and may not:',
        ],
        bullets: [
          'Attempt adversarial jailbreaks, system-prompt exfiltration, or deliberate bypass of built-in content safety and child-safety guardrails.',
          'Use AI outputs for deceptive impersonation of real individuals, election interference, or undisclosed synthetic disinformation where disclosure is legally required.',
          'Use automated bots or scripts to harvest, scrape, or systematically extract model outputs or replicate VIZRA services.',
        ],
      },
      {
        id: 'security-exploitation',
        number: '3',
        title: 'Unauthorized Access & Security Exploitation',
        paragraphs: [
          'You must not probe, attack, or compromise the security or integrity of VIZRA, its users, or connected cloud infrastructure:',
        ],
        bullets: [
          'No unauthorized access to other users’ accounts, Firestore documents, consent records, or administrative diagnostic routes.',
          'No exploitation attempts involving SQL/NoSQL injection, XSS, CSRF, SSRF, credential stuffing, session hijacking, or webhook forgery.',
          'No malware generation, exploit payload delivery, or uploading malicious files designed to compromise browsers or servers.',
        ],
      },
      {
        id: 'spam-disruption',
        number: '4',
        title: 'Spam, Automated Abuse & Disrupting Service Availability',
        paragraphs: [
          'You may not flood API endpoints, circumvent sliding-window rate limits or credit quotas via multi-account abuse, generate bulk spam, or execute denial-of-service / resource exhaustion attacks against VIZRA servers or upstream AI APIs.',
        ],
      },
      {
        id: 'ip-infringement',
        number: '5',
        title: 'Intellectual Property & Privacy Infringement',
        paragraphs: [
          'Do not upload copyrighted files, proprietary source code, or confidential personal data of third parties unless you possess legal authorization to process them. Do not use VIZRA to intentionally infringe patents, copyrights, trademarks, or trade secrets.',
        ],
      },
      {
        id: 'age-safety-circumvention',
        number: '6',
        title: 'Circumventing Age Restrictions & Safety Controls',
        paragraphs: [
          'Falsifying age declarations, impersonating a parent or legal guardian, forging parental consent verifications, or attempting to unlock restricted adult capabilities on an Omnia Youth account is strictly prohibited and will result in immediate access revocation.',
        ],
      },
      {
        id: 'enforcement-reporting',
        number: '7',
        title: 'Enforcement & Reporting Violations',
        paragraphs: [
          'VIZRA enforces automated rate limits, payload size bounds, and server-side safety gates. Confirmed violations of this Acceptable Use Policy may result in content removal, temporary throttling, permanent account suspension, or reporting to relevant authorities where required by law.',
          'To report abuse, copyright infringement, child-safety concerns, or security vulnerabilities, contact us immediately via /contact.',
        ],
        links: [
          { label: 'Report Abuse or Security Concern', to: '/contact' },
          { label: 'Terms & Conditions', to: '/terms-and-conditions' },
        ],
      },
    ],
  },

  'data-deletion': {
    key: 'data-deletion',
    path: '/data-deletion',
    shortLabel: 'Account & Data Deletion',
    eyebrow: 'Right to Erasure & Self-Service Purge',
    title: 'Account & Data Deletion Guide',
    seoTitle: 'Account & Data Deletion Guide — VIZRA AI Creative Studio',
    seoDescription:
      'Step-by-step instructions to delete your VIZRA account and personal data via self-service Settings or manual privacy request, including exact data inventory and timelines.',
    effectiveDate: LEGAL_EFFECTIVE_DATE,
    lastUpdated: LEGAL_LAST_UPDATED,
    summary:
      'You are in full control of your VIZRA account and workspace data. Follow this guide to erase your account immediately through self-service Settings or submit a manual deletion request.',
    showDeletionQuickLink: true,
    sections: [
      {
        id: 'self-service-steps',
        number: '1',
        title: 'Option 1: Immediate Self-Service Account & Data Deletion',
        paragraphs: [
          'If you can sign in to your VIZRA account, you can permanently delete your account and workspace data directly inside Application Settings without waiting for manual support:',
        ],
        bullets: [
          'Step 1: Sign in to your VIZRA account (if you plan to delete your Firebase login credentials, sign in freshly so Firebase security checks pass without requiring re-authentication).',
          'Step 2: Navigate to Application Settings (/settings).',
          'Step 3: Scroll to the "Cache & Account Erasure Controls" section and click "Delete Account & Data".',
          'Step 4: Review the erasure summary, type DELETE in the confirmation field, and click "Permanently Delete".',
          'Step 5: Wait for the confirmation notice displaying your non-personal deletion receipt ID. You will be automatically signed out once erasure completes.',
        ],
        links: [{ label: 'Go Directly to Application Settings (/settings)', to: '/settings' }],
      },
      {
        id: 'manual-request',
        number: '2',
        title: 'Option 2: Manual Data Deletion Request (If You Cannot Sign In)',
        paragraphs: [
          'If you no longer have access to your login method, submitted an inquiry via /contact without creating an account, or are a parent/guardian requesting erasure of a minor’s records, you may request manual deletion through our Contact & Privacy Request portal:',
        ],
        bullets: [
          'Open /contact and select a privacy/account inquiry.',
          'Provide the email address associated with your account or submission and clearly state "Account & Data Deletion Request".',
          'For account security, we may ask you to confirm ownership from the registered email address before erasing records.',
        ],
        links: [{ label: 'Submit a Manual Deletion Request (/contact)', to: '/contact' }],
      },
      {
        id: 'what-is-deleted',
        number: '3',
        title: 'Exact Inventory of Data Deleted',
        paragraphs: [
          'Executing self-service account deletion triggers DELETE /api/account/data alongside client-side Firestore cascade deletion and browser storage cleanup:',
        ],
        table: {
          headers: ['Data Store', 'Records Purged', 'Behavior'],
          rows: [
            [
              'Cloud Firestore (users/{uid}/*)',
              'User profile document, 10-stage creative projects, conversation messages, privacy preference document',
              'Deleted immediately via owner-authenticated cascade',
            ],
            [
              'Firebase Authentication',
              'User account record & linked Google/Email sign-in credentials',
              'Deleted immediately (if Firebase returns auth/requires-recent-login, sign in again and retry)',
            ],
            [
              'VIZRA Server Stores',
              'Credit usage ledger, OAuth token vault, API tokens, age-assurance & parental consent records, matching contact submissions',
              'Purged immediately by DELETE /api/account/data',
            ],
            [
              'Browser Storage (Current Device)',
              'Local Omnia conversations, drafts, UID-scoped personal memories, local uploaded asset metadata, active plan cache',
              'Removed immediately on completion',
            ],
          ],
        },
      },
      {
        id: 'what-is-retained',
        number: '4',
        title: 'What Is Retained & Why',
        paragraphs: [
          'After completing an erasure request, VIZRA minimizes retained information strictly to what is required for compliance accountability and security integrity:',
        ],
        bullets: [
          'Non-PII Deletion Audit Receipt: A cryptographic receipt hash and UTC timestamp are recorded in server audit logs to verify that an erasure request was fulfilled. This receipt contains zero email addresses, display names, prompts, or chat content.',
          'Legal & Security Holds: Where strictly required to comply with applicable law, prevent active security abuse, or resolve an ongoing legal dispute, minimal records may be preserved only for the legally required period.',
        ],
      },
      {
        id: 'third-party-limitations',
        number: '5',
        title: 'Third-Party Processor Retention Limitations',
        paragraphs: [
          'Deleting your VIZRA account purges VIZRA-controlled databases and Firebase user records, but cannot retroactively erase independent third-party infrastructure logs or browser cookies stored on other devices:',
        ],
        bullets: [
          'Google Gemini API & Cloud Logs: Transient API inference logs and Vercel edge HTTP access logs roll off automatically according to Google Cloud and Vercel standard infrastructure retention schedules.',
          'Advertising Partner Cookies: Third-party cookies previously set in your browser by Monetag or (if activated) Google AdSense remain in your browser until you clear browser cookies/site data or opt out via browser settings and Google Ad Settings.',
          'Other Devices: Local browser cache (localStorage) on other devices you previously signed into should be cleared manually via your browser settings or "Clear Local Cache".',
        ],
      },
      {
        id: 'timelines',
        number: '6',
        title: 'Expected Deletion Timelines',
        paragraphs: [
          'Self-Service Deletion (/settings): Automated erasure of VIZRA server stores, Firestore workspace documents, and Firebase Authentication runs immediately upon confirmation (typically completing within seconds).',
          'Manual Deletion Requests (/contact): Verified manual privacy and erasure requests are acknowledged and processed without undue delay and no later than 30 calendar days from identity verification (or shorter where required by applicable law).',
        ],
        links: [
          { label: 'Read Full Privacy Policy', to: '/privacy-policy' },
          { label: 'Open Application Settings', to: '/settings' },
        ],
      },
    ],
  },
};

export function resolveLegalDocKeyFromPath(pathname: string): LegalDocKey {
  const clean = (pathname || '/privacy-policy')
    .split('?')[0]
    .replace(/\/+$/, '')
    .toLowerCase();
  if (clean === '/terms-and-conditions' || clean === '/terms') return 'terms';
  if (clean === '/cookie-policy' || clean === '/cookies') return 'cookies';
  if (clean === '/advertising-disclosure') return 'advertising';
  if (clean === '/ai-disclaimer') return 'ai-disclaimer';
  if (clean === '/acceptable-use-policy') return 'acceptable-use';
  if (clean === '/data-deletion') return 'data-deletion';
  return 'privacy';
}
