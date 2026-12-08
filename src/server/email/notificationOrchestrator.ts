/**
 * VIZRA CENTRALIZED NOTIFICATION ORCHESTRATOR
 *
 * Coordinates all VIZRA authentication, security, account, billing, and support
 * email workflows through AgentMail + Supabase Auth Admin SDK.
 *
 * Guarantees:
 * - Zero fake verification or password-reset links (always Supabase Auth Admin SDK)
 * - Verification resend cooldown (60 seconds per user, max 5/hour)
 * - Password-reset per-email throttling (prevents email bombing + enumeration)
 * - Event-based duplicate suppression across retries and reloads
 * - Non-blocking error handling with honest status reporting
 */

import crypto from 'crypto';
import { getAgentMailConfig, getAppUrl } from '../config/envConfig';
import { generateSupabaseActionLink } from '../supabaseAdmin';
import { sendViaAgentMail, type AgentMailSendResult } from './agentMailService';
import {
  renderEmailVerificationTemplate,
  renderPasswordResetTemplate,
  renderWelcomeEmailTemplate,
  renderNewAccountAdminTemplate,
  renderPasswordChangedTemplate,
  renderEmailChangedTemplate,
  renderSecurityAlertTemplate,
  renderAccountUpdateTemplate,
  renderBillingNotificationTemplate,
  renderSupportAcknowledgementTemplate,
} from './templates/vizraEmailTemplates';
import { maskIpAddress } from '../security';

const VERIFICATION_COOLDOWN_MS = 60 * 1000;
const VERIFICATION_HOURLY_MAX = 5;
const PASSWORD_RESET_EMAIL_WINDOW_MS = 15 * 60 * 1000;
const PASSWORD_RESET_EMAIL_MAX = 3;

interface ResendTracker {
  lastSentAt: number;
  hourlyTimestamps: number[];
}

const verificationResendMap = new Map<string, ResendTracker>();
const passwordResetEmailMap = new Map<string, number[]>();

export function clearNotificationCooldownsForTesting(): void {
  verificationResendMap.clear();
  passwordResetEmailMap.clear();
}

function createCorrelationId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
}

export function formatAuthProviderLabel(provider?: string): string {
  const normalized = (provider || '').toLowerCase();
  if (normalized.includes('github')) return 'GitHub Sign-In';
  if (normalized.includes('google')) return 'Google Sign-In';
  if (normalized.includes('password') || normalized === 'email') return 'Email & Password';
  return provider || 'Supabase Authentication';
}

export interface VerificationEmailDispatchOutcome {
  ok: boolean;
  code:
    | 'VERIFICATION_EMAIL_ACCEPTED'
    | 'COOLDOWN_ACTIVE'
    | 'HOURLY_LIMIT_REACHED'
    | 'LINK_GENERATION_FAILED'
    | 'ADMIN_IAM_UNAVAILABLE'
    | 'EMAIL_UNCONFIGURED'
    | 'EMAIL_DISPATCH_FAILED';
  message: string;
  retryAfterSec?: number;
  correlationId?: string;
  delivery?: AgentMailSendResult;
}

export async function dispatchVerificationEmailForUser(params: {
  uid: string;
  email: string;
  displayName?: string;
  appUrl?: string;
  forceBypassCooldown?: boolean;
}): Promise<VerificationEmailDispatchOutcome> {
  const now = Date.now();
  const tracker = verificationResendMap.get(params.uid) || {
    lastSentAt: 0,
    hourlyTimestamps: [],
  };
  tracker.hourlyTimestamps = tracker.hourlyTimestamps.filter((ts) => now - ts < 60 * 60 * 1000);

  if (!params.forceBypassCooldown && tracker.lastSentAt > 0) {
    const elapsed = now - tracker.lastSentAt;
    if (elapsed < VERIFICATION_COOLDOWN_MS) {
      const retryAfterSec = Math.max(1, Math.ceil((VERIFICATION_COOLDOWN_MS - elapsed) / 1000));
      return {
        ok: false,
        code: 'COOLDOWN_ACTIVE',
        retryAfterSec,
        message: `Please wait ${retryAfterSec} seconds before requesting another verification email.`,
      };
    }
  }

  if (tracker.hourlyTimestamps.length >= VERIFICATION_HOURLY_MAX) {
    return {
      ok: false,
      code: 'HOURLY_LIMIT_REACHED',
      retryAfterSec: 600,
      message: 'Verification email limit reached for this hour. Please try again later.',
    };
  }

  const appUrl = params.appUrl || getAppUrl();
  const redirectTo = `${appUrl.replace(/\/+$/, '')}/auth/action?provider=supabase&mode=signup`;
  const linkResult = await generateSupabaseActionLink({
    type: 'signup',
    email: params.email,
    redirectTo,
  });

  if (!linkResult.ok || !linkResult.actionUrl) {
    const isAdminUnavailable = linkResult.code === 'SERVICE_ROLE_UNAVAILABLE';
    return {
      ok: false,
      code: isAdminUnavailable ? 'ADMIN_IAM_UNAVAILABLE' : 'LINK_GENERATION_FAILED',
      message: isAdminUnavailable
        ? 'Verification link service is awaiting SUPABASE_SERVICE_ROLE_KEY configuration on the server.'
        : 'Unable to generate a verification link right now. Please try again shortly.',
    };
  }

  const correlationId = createCorrelationId('viz_ver');
  const rendered = renderEmailVerificationTemplate({
    recipientName: params.displayName,
    recipientEmail: params.email,
    verificationUrl: linkResult.actionUrl,
    appUrl,
    correlationId,
  });

  const delivery = await sendViaAgentMail({
    to: params.email,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
    eventType: 'email_verification',
    headers: { 'X-Vizra-Correlation-Id': correlationId },
    maxRetries: 2,
  });

  if (delivery.ok) {
    tracker.lastSentAt = now;
    tracker.hourlyTimestamps.push(now);
    verificationResendMap.set(params.uid, tracker);
    return {
      ok: true,
      code: 'VERIFICATION_EMAIL_ACCEPTED',
      message: 'Verification email dispatched. Please check your inbox and spam folder.',
      retryAfterSec: Math.ceil(VERIFICATION_COOLDOWN_MS / 1000),
      correlationId,
      delivery,
    };
  }

  return {
    ok: false,
    code: delivery.status === 'unconfigured' ? 'EMAIL_UNCONFIGURED' : 'EMAIL_DISPATCH_FAILED',
    message: 'We could not dispatch the verification email right now. Please try again shortly.',
    correlationId,
    delivery,
  };
}

export interface PasswordResetDispatchOutcome {
  /** Always safe generic user-facing message to prevent account enumeration */
  genericMessage: string;
  internalStatus:
    | 'accepted'
    | 'user_not_found'
    | 'throttled_email'
    | 'admin_iam_unavailable'
    | 'email_unconfigured'
    | 'failed';
  correlationId: string;
  delivery?: AgentMailSendResult;
}

export async function dispatchPasswordResetEmail(params: {
  email: string;
  ipAddress?: string;
  appUrl?: string;
}): Promise<PasswordResetDispatchOutcome> {
  const genericMessage =
    'If an account exists for that email address, password reset instructions have been sent.';
  const correlationId = createCorrelationId('viz_pwd');
  const cleanEmail = params.email.trim().toLowerCase();
  const emailHash = crypto.createHash('sha256').update(cleanEmail).digest('hex').slice(0, 24);

  const now = Date.now();
  const recent = (passwordResetEmailMap.get(emailHash) || []).filter(
    (ts) => now - ts < PASSWORD_RESET_EMAIL_WINDOW_MS
  );
  if (recent.length >= PASSWORD_RESET_EMAIL_MAX) {
    passwordResetEmailMap.set(emailHash, recent);
    return {
      genericMessage,
      internalStatus: 'throttled_email',
      correlationId,
    };
  }

  const appUrl = params.appUrl || getAppUrl();
  const redirectTo = `${appUrl.replace(/\/+$/, '')}/auth/action?provider=supabase&mode=recovery`;
  const linkResult = await generateSupabaseActionLink({
    type: 'recovery',
    email: cleanEmail,
    redirectTo,
  });

  if (!linkResult.ok || !linkResult.actionUrl) {
    return {
      genericMessage,
      internalStatus:
        linkResult.code === 'SERVICE_ROLE_UNAVAILABLE' ? 'admin_iam_unavailable' : 'failed',
      correlationId,
    };
  }

  const rendered = renderPasswordResetTemplate({
    recipientEmail: cleanEmail,
    resetUrl: linkResult.actionUrl,
    appUrl,
    correlationId,
    requestedIpMasked: params.ipAddress ? maskIpAddress(params.ipAddress) : undefined,
  });

  const delivery = await sendViaAgentMail({
    to: cleanEmail,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
    eventType: 'password_reset',
    headers: { 'X-Vizra-Correlation-Id': correlationId },
    maxRetries: 2,
  });

  if (delivery.ok) {
    recent.push(now);
    passwordResetEmailMap.set(emailHash, recent);
    return {
      genericMessage,
      internalStatus: 'accepted',
      correlationId,
      delivery,
    };
  }

  return {
    genericMessage,
    internalStatus: delivery.status === 'unconfigured' ? 'email_unconfigured' : 'failed',
    correlationId,
    delivery,
  };
}

export async function dispatchWelcomeVerifiedEmail(params: {
  uid: string;
  email: string;
  displayName?: string;
  authProvider?: string;
  appUrl?: string;
}): Promise<AgentMailSendResult> {
  const appUrl = params.appUrl || getAppUrl();
  const correlationId = createCorrelationId('viz_wel');
  const rendered = renderWelcomeEmailTemplate({
    recipientName: params.displayName,
    recipientEmail: params.email,
    providerLabel: formatAuthProviderLabel(params.authProvider),
    appUrl,
    correlationId,
  });

  return sendViaAgentMail({
    to: params.email,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
    eventType: 'welcome_verified',
    dedupKey: `welcome_${params.uid}`,
    dedupTtlMs: 365 * 24 * 60 * 60 * 1000,
    headers: { 'X-Vizra-Correlation-Id': correlationId },
  });
}

export async function dispatchNewAccountAdminNotification(params: {
  uid: string;
  email: string;
  displayName?: string;
  authProvider?: string;
  emailVerified: boolean;
  appUrl?: string;
}): Promise<AgentMailSendResult | null> {
  const adminEmail = getAgentMailConfig().adminNotificationEmail;
  if (!adminEmail || !adminEmail.includes('@')) return null;

  const appUrl = params.appUrl || getAppUrl();
  const correlationId = createCorrelationId('viz_new');
  const anonymizedUid =
    params.uid.length > 8 ? `${params.uid.slice(0, 4)}...${params.uid.slice(-4)}` : params.uid;
  const rendered = renderNewAccountAdminTemplate({
    userEmail: params.email,
    anonymizedUid,
    displayName: params.displayName,
    authProvider: formatAuthProviderLabel(params.authProvider),
    emailVerified: params.emailVerified,
    timestamp: new Date().toUTCString(),
    appUrl,
    correlationId,
  });

  return sendViaAgentMail({
    to: adminEmail,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
    eventType: 'new_account_admin',
    dedupKey: `new_account_admin_${params.uid}`,
    dedupTtlMs: 365 * 24 * 60 * 60 * 1000,
    headers: { 'X-Vizra-Correlation-Id': correlationId },
  });
}

export async function dispatchPasswordChangedNotification(params: {
  uid: string;
  email: string;
  ipAddress?: string;
  deviceSummary?: string;
  eventNonce?: string;
  appUrl?: string;
}): Promise<AgentMailSendResult> {
  const appUrl = params.appUrl || getAppUrl();
  const correlationId = createCorrelationId('viz_pwc');
  const rendered = renderPasswordChangedTemplate({
    recipientEmail: params.email,
    changedAt: new Date().toUTCString(),
    ipAddress: params.ipAddress ? maskIpAddress(params.ipAddress) : undefined,
    deviceSummary: params.deviceSummary,
    appUrl,
    correlationId,
  });

  const bucket = params.eventNonce || String(Math.floor(Date.now() / 60000));
  return sendViaAgentMail({
    to: params.email,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
    eventType: 'password_changed',
    dedupKey: `pw_changed_${params.uid}_${bucket}`,
    dedupTtlMs: 30 * 60 * 1000,
    headers: { 'X-Vizra-Correlation-Id': correlationId },
  });
}

export async function dispatchEmailChangedNotification(params: {
  uid: string;
  previousEmail?: string;
  newEmail: string;
  eventNonce?: string;
  appUrl?: string;
}): Promise<AgentMailSendResult> {
  const appUrl = params.appUrl || getAppUrl();
  const correlationId = createCorrelationId('viz_emc');
  const rendered = renderEmailChangedTemplate({
    previousEmail: params.previousEmail,
    newEmail: params.newEmail,
    changedAt: new Date().toUTCString(),
    appUrl,
    correlationId,
  });

  const recipients = Array.from(
    new Set([params.newEmail, params.previousEmail].filter((e): e is string => Boolean(e && e.includes('@'))))
  );
  const bucket = params.eventNonce || String(Math.floor(Date.now() / 60000));

  return sendViaAgentMail({
    to: recipients,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
    eventType: 'email_changed',
    dedupKey: `email_changed_${params.uid}_${bucket}`,
    dedupTtlMs: 30 * 60 * 1000,
    headers: { 'X-Vizra-Correlation-Id': correlationId },
  });
}

export async function dispatchSecurityAlertNotification(params: {
  uid: string;
  email: string;
  title: string;
  summary: string;
  detailRows?: Array<{ label: string; value: string }>;
  eventKey: string;
  appUrl?: string;
}): Promise<AgentMailSendResult> {
  const appUrl = params.appUrl || getAppUrl();
  const correlationId = createCorrelationId('viz_sec');
  const rendered = renderSecurityAlertTemplate({
    recipientEmail: params.email,
    title: params.title,
    summary: params.summary,
    detailRows: params.detailRows,
    appUrl,
    correlationId,
  });

  return sendViaAgentMail({
    to: params.email,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
    eventType: 'security_alert',
    dedupKey: `sec_${params.uid}_${params.eventKey}`,
    dedupTtlMs: 12 * 60 * 60 * 1000,
    headers: { 'X-Vizra-Correlation-Id': correlationId },
  });
}

export async function dispatchAccountUpdateNotification(params: {
  uid: string;
  email: string;
  title: string;
  summary: string;
  detailRows?: Array<{ label: string; value: string }>;
  eventKey: string;
  appUrl?: string;
}): Promise<AgentMailSendResult> {
  const appUrl = params.appUrl || getAppUrl();
  const correlationId = createCorrelationId('viz_upd');
  const rendered = renderAccountUpdateTemplate({
    recipientEmail: params.email,
    title: params.title,
    summary: params.summary,
    detailRows: params.detailRows,
    appUrl,
    correlationId,
  });

  return sendViaAgentMail({
    to: params.email,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
    eventType: 'account_update',
    dedupKey: `upd_${params.uid}_${params.eventKey}`,
    dedupTtlMs: 24 * 60 * 60 * 1000,
    headers: { 'X-Vizra-Correlation-Id': correlationId },
  });
}

export async function dispatchBillingNotification(params: {
  uid: string;
  email: string;
  planName: string;
  billingCycle: string;
  amountFormatted?: string;
  eventId: string;
  appUrl?: string;
}): Promise<AgentMailSendResult> {
  const appUrl = params.appUrl || getAppUrl();
  const correlationId = createCorrelationId('viz_bil');
  const rendered = renderBillingNotificationTemplate({
    recipientEmail: params.email,
    planName: params.planName,
    billingCycle: params.billingCycle,
    amountFormatted: params.amountFormatted,
    effectiveDate: new Date().toUTCString(),
    appUrl,
    correlationId,
  });

  return sendViaAgentMail({
    to: params.email,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
    eventType: 'billing_notification',
    dedupKey: `billing_${params.eventId}`,
    dedupTtlMs: 30 * 24 * 60 * 60 * 1000,
    headers: { 'X-Vizra-Correlation-Id': correlationId },
  });
}

export async function dispatchSupportAcknowledgement(params: {
  name: string;
  email: string;
  submissionId: string;
  topic: string;
  receivedAt: string;
  appUrl?: string;
}): Promise<AgentMailSendResult> {
  const appUrl = params.appUrl || getAppUrl();
  const rendered = renderSupportAcknowledgementTemplate({
    recipientName: params.name,
    recipientEmail: params.email,
    submissionId: params.submissionId,
    topic: params.topic,
    receivedAt: params.receivedAt,
    appUrl,
  });

  return sendViaAgentMail({
    to: params.email,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
    eventType: 'support_acknowledgement',
    dedupKey: `support_${params.submissionId}`,
    dedupTtlMs: 7 * 24 * 60 * 60 * 1000,
    headers: { 'X-Vizra-Ticket-Id': params.submissionId },
  });
}
