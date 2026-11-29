/**
 * VIZRA SERVER-SIDE TRANSACTIONAL EMAIL SERVICE (AGENTMAIL ADAPTER)
 *
 * Routes all transactional emails through the centralized AgentMail SDK
 * infrastructure (`src/server/email/agentMailService.ts`).
 * All credentials remain strictly server-side.
 */

import { getEmailConfig } from '../server/config/envConfig';
import {
  sendViaAgentMail,
  isAgentMailConfigured,
  type AgentMailSendResult,
} from '../server/email/agentMailService';

export interface TransactionalEmailPayload {
  from?: string;
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  cc?: string | string[];
  bcc?: string | string[];
  replyTo?: string;
  headers?: Record<string, string>;
  tags?: Array<{ name: string; value: string }>;
  eventType?: string;
  dedupKey?: string;
}

export interface TransactionalEmailResult {
  success: boolean;
  status: 'accepted' | 'duplicate_suppressed' | 'unconfigured' | 'failed';
  messageId?: string;
  error?: string;
}

export function isEmailServiceConfigured(): boolean {
  return isAgentMailConfigured();
}

export function getDefaultSenderEmail(): string {
  return getEmailConfig().fromAddress;
}

export function getAdminNotificationEmail(): string {
  return getEmailConfig().adminNotificationEmail;
}

export async function sendTransactionalEmail(
  payload: TransactionalEmailPayload
): Promise<TransactionalEmailResult> {
  const result: AgentMailSendResult = await sendViaAgentMail({
    to: payload.to,
    subject: payload.subject,
    html: payload.html,
    text: payload.text || payload.subject,
    eventType: payload.eventType || 'transactional',
    dedupKey: payload.dedupKey,
    cc: payload.cc,
    bcc: payload.bcc,
    replyTo: payload.replyTo,
    headers: payload.headers,
  });

  return {
    success: result.ok,
    status: result.status,
    messageId: result.messageId,
    error: result.error,
  };
}

export const sendEmail = sendTransactionalEmail;
