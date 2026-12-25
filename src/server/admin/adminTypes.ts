export type AdminRole = 'super_admin' | 'admin' | 'moderator' | 'analyst' | 'support';

export type AdminPermission =
  | 'dashboard:read'
  | 'users:read'
  | 'users:manage'
  | 'projects:read'
  | 'projects:moderate'
  | 'content:read'
  | 'content:manage'
  | 'announcements:read'
  | 'announcements:manage'
  | 'analytics:read'
  | 'analytics:export'
  | 'features:read'
  | 'features:manage'
  | 'ai:read'
  | 'ai:manage'
  | 'ai:probe'
  | 'monitoring:read'
  | 'monetization:read'
  | 'monetization:manage'
  | 'support:read'
  | 'support:manage'
  | 'security:read'
  | 'audit:read'
  | 'settings:read'
  | 'settings:manage'
  | 'roles:read'
  | 'roles:manage'
  | 'notifications:read'
  | 'notifications:manage';

export const ROLE_PERMISSIONS_MATRIX: Record<AdminRole, AdminPermission[]> = {
  super_admin: [
    'dashboard:read',
    'users:read',
    'users:manage',
    'projects:read',
    'projects:moderate',
    'content:read',
    'content:manage',
    'announcements:read',
    'announcements:manage',
    'analytics:read',
    'analytics:export',
    'features:read',
    'features:manage',
    'ai:read',
    'ai:manage',
    'ai:probe',
    'monitoring:read',
    'monetization:read',
    'monetization:manage',
    'support:read',
    'support:manage',
    'security:read',
    'audit:read',
    'settings:read',
    'settings:manage',
    'roles:read',
    'roles:manage',
    'notifications:read',
    'notifications:manage',
  ],
  admin: [
    'dashboard:read',
    'users:read',
    'users:manage',
    'projects:read',
    'projects:moderate',
    'content:read',
    'content:manage',
    'announcements:read',
    'announcements:manage',
    'analytics:read',
    'analytics:export',
    'features:read',
    'features:manage',
    'ai:read',
    'ai:manage',
    'ai:probe',
    'monitoring:read',
    'monetization:read',
    'monetization:manage',
    'support:read',
    'support:manage',
    'security:read',
    'audit:read',
    'settings:read',
    'notifications:read',
    'notifications:manage',
  ],
  moderator: [
    'dashboard:read',
    'users:read',
    'projects:read',
    'projects:moderate',
    'content:read',
    'content:manage',
    'announcements:read',
    'support:read',
    'support:manage',
    'notifications:read',
    'notifications:manage',
  ],
  analyst: [
    'dashboard:read',
    'analytics:read',
    'analytics:export',
    'features:read',
    'ai:read',
    'monitoring:read',
    'monetization:read',
    'projects:read',
    'content:read',
    'notifications:read',
  ],
  support: [
    'dashboard:read',
    'users:read',
    'projects:read',
    'support:read',
    'support:manage',
    'notifications:read',
    'notifications:manage',
  ],
};

export const ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: 'Super Admin',
  admin: 'Admin',
  moderator: 'Moderator',
  analyst: 'Analyst',
  support: 'Support',
};

export const ROLE_DESCRIPTIONS: Record<AdminRole, string> = {
  super_admin: 'Complete administrative permissions including role assignments, settings, and maintenance mode.',
  admin: 'Operational management across users, projects, content, AI routing, monetization, and support.',
  moderator: 'Project submission reviews, content moderation, safety reports, and community ticket handling.',
  analyst: 'Strictly read-only access to analytics, feature usage, AI telemetry, and exportable reports.',
  support: 'Support queue management, ticket resolution, and permitted account diagnostics.',
};

export interface AdminProfileRecord {
  id: string;
  email: string;
  displayName: string;
  role: AdminRole;
  status: 'active' | 'disabled';
  source: 'provisioned' | 'env_allowlist' | 'api_key';
  createdAt: string;
  createdBy: string;
  lastActiveAt?: string;
}

export interface AdminAuditLogEntry {
  eventId: string;
  adminId: string;
  adminEmail: string;
  role: AdminRole;
  action: string;
  resourceType: string;
  resourceId: string;
  result: 'success' | 'denied' | 'failed';
  reason?: string;
  metadata?: Record<string, string | number | boolean | null>;
  timestamp: string;
}

export type AnnouncementStatus = 'draft' | 'scheduled' | 'published' | 'archived';

export interface PlatformAnnouncementRecord {
  id: string;
  title: string;
  summary: string;
  body: string;
  category: 'feature' | 'update' | 'maintenance' | 'security' | 'general';
  status: AnnouncementStatus;
  targetAudience: 'all' | 'authenticated' | 'pro' | 'admins';
  isNewFeature: boolean;
  scheduledAt?: string;
  publishedAt?: string;
  expiresAt?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface PlatformFeatureFlagRecord {
  id: string;
  key: string;
  name: string;
  description: string;
  category: 'studio' | 'ai' | 'content' | 'monetization' | 'platform';
  enabled: boolean;
  status: 'live' | 'beta' | 'paused' | 'planned';
  routePath?: string;
  updatedBy: string;
  updatedAt: string;
}

export type NotificationType =
  | 'new_user'
  | 'project_submission'
  | 'project_review_required'
  | 'payment_event'
  | 'api_failure'
  | 'provider_outage'
  | 'database_incident'
  | 'security_alert'
  | 'support_ticket';

export interface AdminNotificationRecord {
  id: string;
  type: NotificationType;
  severity: 'info' | 'warning' | 'critical';
  title: string;
  message: string;
  linkSection?: string;
  resourceId?: string;
  read: boolean;
  createdAt: string;
}

export interface PlatformSettingsRecord {
  platformName: string;
  tagline: string;
  supportEmail: string;
  defaultLocale: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  sessionTimeoutMinutes: number;
  allowProjectSubmissions: boolean;
  allowNewsletterSignups: boolean;
  requireEmailVerification: boolean;
  publicAnnouncementsBanner: boolean;
  allowedAdminRoles: AdminRole[];
  updatedBy: string;
  updatedAt: string;
}

export interface SettingsHistoryEntry {
  id: string;
  changedBy: string;
  changedAt: string;
  reason: string;
  changedKeys: string[];
}

export type AIProviderKey = 'gemini' | 'groq' | 'openrouter';

export interface CustomAIModelEntry {
  id: string;
  apiModelId: string;
  provider: AIProviderKey;
  name: string;
  description?: string;
  contextLength?: number;
  supportsVision?: boolean;
  supportsWebSearch?: boolean;
  addedBy: string;
  addedAt: string;
}

export interface FallbackModelSlot {
  provider: AIProviderKey;
  modelId: string;
  priority: number;
}

export interface AIRoutingConfigRecord {
  defaultModelId: string;
  defaultProvider: AIProviderKey;
  enabledProviders: {
    gemini: boolean;
    groq: boolean;
    openrouter: boolean;
  };
  disabledModels: string[]; // Canonical "provider:modelId" lowercase keys
  customModels: CustomAIModelEntry[];
  fallbackModels: FallbackModelSlot[];
  searchGroundingEnabled: boolean;
  failoverEnabled: boolean;
  failoverOrder: Array<AIProviderKey>;
  maxFailoverAttempts: number;
  retryLimit: number;
  requestTimeoutMs: number;
  perAttemptTimeoutMs: number;
  updatedBy: string;
  updatedAt: string;
}

export type ConfigSnapshotScope = 'ai_routing' | 'platform_settings' | 'feature_flag';

export interface ConfigSnapshotRecord {
  id: string;
  scope: ConfigSnapshotScope;
  resourceId: string;
  version: number;
  summary: string;
  previousValue: Record<string, unknown>;
  newValue: Record<string, unknown>;
  changedBy: string;
  changedAt: string;
  reason: string;
  result: 'applied' | 'rolled_back' | 'failed';
  rolledBackAt?: string;
  rolledBackBy?: string;
}

export type TicketStatus = 'open' | 'in_progress' | 'waiting' | 'resolved' | 'closed';
export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface SupportTicketWorkflow {
  ticketId: string;
  sourceType: 'contact' | 'safety_report' | 'early_access';
  status: TicketStatus;
  priority: TicketPriority;
  assignedTo?: string;
  internalNotes: Array<{
    id: string;
    author: string;
    text: string;
    createdAt: string;
  }>;
  resolution?: string;
  updatedAt: string;
}

export type ProjectModerationStatus =
  | 'submitted'
  | 'in_review'
  | 'approved'
  | 'rejected'
  | 'changes_requested'
  | 'archived';

export interface ProjectModerationMeta {
  submissionId: string;
  status: ProjectModerationStatus;
  moderatorNotes: Array<{
    id: string;
    author: string;
    text: string;
    createdAt: string;
  }>;
  reviewHistory: Array<{
    id: string;
    action: string;
    fromStatus: string;
    toStatus: string;
    actor: string;
    reason?: string;
    timestamp: string;
  }>;
  updatedAt: string;
}

export interface DailyTrafficBucket {
  date: string; // YYYY-MM-DD
  apiRequests: number;
  aiRequests: number;
  chatRequests: number;
  musicRequests: number;
  scienceRequests: number;
  researchRequests: number;
  errors: number;
  projectSubmissions: number;
  contactTickets: number;
  safetyReports: number;
}

export interface AdminUserOverlay {
  uid: string;
  status: 'active' | 'suspended' | 'disabled';
  reason?: string;
  updatedBy: string;
  updatedAt: string;
}

export interface MonetizationPlanOverride {
  planId: 'starter' | 'pro' | 'studio';
  name: string;
  description: string;
  monthlyPriceUsd: number;
  yearlyPriceUsd: number;
  limit: number;
  available: boolean;
  promoLabel?: string;
  updatedBy: string;
  updatedAt: string;
}

export interface ReportedTrafficMilestone {
  id: string;
  date: string; // YYYY-MM-DD
  label: string;
  visitorsMillions: number;
  visitorsDisplay: string;
  pageViewsMillions: number;
  pageViewsDisplay: string;
  source: string;
  verificationStatus: 'reported_internal' | 'verified';
  notes?: string;
  recordedBy: string;
  recordedAt: string;
}

