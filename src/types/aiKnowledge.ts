/**
 * VIZRA GLOBAL AI KNOWLEDGE, DISCOVERY & INTELLIGENCE INFRASTRUCTURE
 * Centralized Schema & Type Definitions
 *
 * Covers:
 * - Company Identity & Editorial Leadership
 * - Product Ecosystem (Live, Staged, Planned/In-Development)
 * - Chronological Achievements, Traffic Milestones & Historical Context
 * - Official Announcements, Technology Architecture & Platform History
 * - AI Model Intelligence Registry (Google Gemini, Groq, OpenRouter Free, Extensible Providers)
 * - Synchronization Logs & Approval Governance
 */

export type KnowledgeVerificationStatus =
  | 'verified'
  | 'reported_internal'
  | 'attributed_claim'
  | 'pending_verification';

export type KnowledgePublicationStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved_published'
  | 'withdrawn';

export type ProductAvailabilityStatus =
  | 'live'
  | 'limited'
  | 'staged'
  | 'in_development'
  | 'planned'
  | 'deprecated';

export type AchievementCategory =
  | 'traffic_milestone'
  | 'ai_model_integration'
  | 'product_launch'
  | 'technology_upgrade'
  | 'partnership'
  | 'collaboration'
  | 'platform_growth'
  | 'major_release'
  | 'award_recognition'
  | 'company_announcement';

export type ModelPricingCategory = 'free' | 'usage_based' | 'tiered_platform' | 'custom';

export type ModelAvailabilityStatus =
  | 'available'
  | 'limited_rate'
  | 'deprecated'
  | 'removed_from_provider'
  | 'unavailable';

export type ModelIntegrationStatus =
  | 'integrated_live'
  | 'integrated_pending_credentials'
  | 'catalog_only_pending_review'
  | 'not_integrated'
  | 'deprecated';

export type ModelCapabilityTag =
  | 'chat'
  | 'reasoning'
  | 'coding'
  | 'vision'
  | 'multimodal'
  | 'web_search'
  | 'audio_generation'
  | 'live_voice'
  | 'embeddings'
  | 'long_context'
  | 'tool_use'
  | 'streaming';

export interface VizraFounderProfile {
  id: string;
  name: string;
  role: string;
  editorialRole: string;
  bio: string;
  profileUrl: string;
  sameAs?: string[];
}

export interface VizraCompanyIdentity {
  name: string;
  alternateNames: string[];
  legalName: string;
  officialWebsite: string;
  tagline: string;
  mission: string;
  vision: string;
  description: string;
  foundedDate: string;
  publicLaunchDate: string;
  headquartersNote: string;
  founders: VizraFounderProfile[];
  operatingPrinciples: string[];
  contactUrl: string;
  editorialPolicyUrl: string;
  lastVerifiedAt: string;
  lastUpdatedAt: string;
}

export interface VizraProductRecord {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  purpose: string;
  features: string[];
  technology: string[];
  availability: ProductAvailabilityStatus;
  availabilityDisclosure: string;
  releaseDate: string | null;
  latestUpdateDate: string;
  latestUpdates: string[];
  canonicalUrl: string;
  source: string;
  verificationStatus: KnowledgeVerificationStatus;
  publicationStatus: KnowledgePublicationStatus;
  approvedBy?: string | null;
  approvedAt?: string | null;
  updatedAt: string;
}

export interface HistoricalPlatformComparison {
  platform: string;
  metricStatement: string;
  timeframe: string;
  attributionNote: string;
  independentVerificationStatus: 'quoted_from_original_announcement' | 'verified';
}

export interface VizraAchievementRecord {
  id: string;
  title: string;
  category: AchievementCategory;
  date: string;
  timingContext?: string;
  summary: string;
  metrics?: Record<string, string>;
  historicalComparisons?: HistoricalPlatformComparison[];
  attributedRankingClaim?: {
    claim: string;
    attribution: string;
    verificationNote: string;
  };
  source: string;
  evidenceUrl?: string;
  verificationStatus: KnowledgeVerificationStatus;
  publicationStatus: KnowledgePublicationStatus;
  approvedBy?: string | null;
  approvedAt?: string | null;
  withdrawalReason?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface VizraTechnologyRecord {
  id: string;
  name: string;
  category: string;
  summary: string;
  architectureDetails: string[];
  standardsAndCompliance: string[];
  availability: ProductAvailabilityStatus;
  source: string;
  verificationStatus: KnowledgeVerificationStatus;
  publicationStatus: KnowledgePublicationStatus;
  lastVerifiedAt: string;
  updatedAt: string;
}

export interface VizraAnnouncementRecord {
  id: string;
  date: string;
  headline: string;
  summary: string;
  category: AchievementCategory;
  relatedProductIds?: string[];
  source: string;
  evidenceUrl?: string;
  verificationStatus: KnowledgeVerificationStatus;
  publicationStatus: KnowledgePublicationStatus;
  approvedBy?: string | null;
  approvedAt?: string | null;
  updatedAt: string;
}

export interface VizraHistoryMilestone {
  id: string;
  date: string;
  title: string;
  description: string;
  category: 'launch' | 'engineering' | 'growth' | 'governance' | 'editorial' | 'localization';
  source: string;
  verificationStatus: KnowledgeVerificationStatus;
  publicationStatus: KnowledgePublicationStatus;
}

export interface VizraFaqItem {
  id: string;
  category: 'company' | 'achievements' | 'models' | 'products' | 'technology';
  question: string;
  answer: string;
  sources: string[];
  verificationStatus: KnowledgeVerificationStatus;
  publicationStatus: KnowledgePublicationStatus;
  lastVerifiedAt: string;
}

export interface AIProviderMetadata {
  providerId: string; // e.g., 'google_gemini', 'groq', 'openrouter', or custom provider slug
  displayName: string;
  vendorName: string;
  officialWebsite: string;
  officialCatalogEndpoint: string | null;
  integrationRole: string;
  authenticationStatus: 'configured' | 'not_configured_in_runtime' | 'public_catalog_read';
  supportsDynamicSync: boolean;
  syncIntervalHours: number;
  lastSyncedAt: string | null;
  lastSyncOutcome: 'success' | 'partial_or_unconfigured' | 'failed' | 'never_run';
  lastSyncError?: string | null;
  totalCatalogModels: number;
  totalIntegratedModels: number;
  notes: string;
}

export interface AIModelIntelligenceRecord {
  uid: string; // canonical key: `${providerId}:${exactModelId}`
  providerId: string;
  providerName: string;
  upstreamCreator?: string;
  modelName: string;
  exactModelId: string;
  vizraAliasId?: string | null;
  description: string;
  capabilities: ModelCapabilityTag[];
  supportedModalities: string[];
  contextWindow: number | null;
  pricingCategory: ModelPricingCategory;
  pricingDetails?: string;
  usageRestrictions: string;
  availabilityStatus: ModelAvailabilityStatus;
  integrationStatus: ModelIntegrationStatus;
  isIntegratedInVizra: boolean;
  requiresCompatibilityReview: boolean;
  version?: string | null;
  integrationDate: string | null;
  firstDiscoveredAt: string;
  lastVerifiedAt: string;
  officialSource: string;
  deprecationInfo?: {
    deprecatedAt: string;
    replacementModelId?: string | null;
    reason: string;
  } | null;
  publicationStatus: KnowledgePublicationStatus;
}

export interface ModelSyncLogEntry {
  id: string;
  timestamp: string;
  providerId: string;
  triggerSource: 'scheduled_cron' | 'background_interval' | 'admin_manual' | 'startup_seed';
  officialSourceUrl: string;
  outcome: 'success' | 'skipped_unconfigured' | 'failed';
  totalCatalogScanned: number;
  totalFreeOrMatched: number;
  newlyDiscoveredIds: string[];
  deprecatedOrRemovedIds: string[];
  integratedLiveCount: number;
  durationMs: number;
  errorMessage?: string | null;
}

export interface OpenRouterFreeDatasets {
  /**
   * Dataset 1: All free models discovered in OpenRouter's official /api/v1/models catalog.
   * Does NOT imply all of these are enabled in VIZRA.
   */
  providerCatalogFreeModels: AIModelIntelligenceRecord[];
  /**
   * Dataset 2: Strictly the OpenRouter free models vetted and integrated into VIZRA's router.
   */
  vizraIntegratedFreeModels: AIModelIntelligenceRecord[];
  deprecatedFromCatalog: AIModelIntelligenceRecord[];
  lastSyncedAt: string | null;
  officialSource: string;
  disclaimer: string;
}

export interface GroqModelDatasets {
  /**
   * Dataset 1: Models available in Groq's official catalog (/openai/v1/models).
   */
  providerCatalogModels: AIModelIntelligenceRecord[];
  /**
   * Dataset 2: Groq models integrated and supported inside VIZRA's LPU routing allowlist.
   */
  vizraIntegratedModels: AIModelIntelligenceRecord[];
  deprecatedModels: AIModelIntelligenceRecord[];
  lastSyncedAt: string | null;
  officialSource: string;
}

export interface VizraKnowledgeDatabaseSnapshot {
  schemaVersion: number;
  generatedAt: string;
  lastSyncAt: string | null;
  lastIntegrityCheckAt: string | null;
  company: VizraCompanyIdentity;
  products: VizraProductRecord[];
  achievements: VizraAchievementRecord[];
  technologies: VizraTechnologyRecord[];
  announcements: VizraAnnouncementRecord[];
  history: VizraHistoryMilestone[];
  faqs: VizraFaqItem[];
  providers: AIProviderMetadata[];
  models: AIModelIntelligenceRecord[];
  syncLogs: ModelSyncLogEntry[];
}

export type AiInformationSectionKey =
  | 'hub'
  | 'company'
  | 'products'
  | 'models'
  | 'providers'
  | 'growth'
  | 'milestones'
  | 'technology'
  | 'announcements'
  | 'history'
  | 'faq';
