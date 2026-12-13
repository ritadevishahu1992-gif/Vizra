import { track } from '@vercel/analytics';
import { getSavedCookieConsent } from '../components/ui/CookieConsent';

export type ConversionEventName =
  | 'organic_landing_visit'
  | 'signup_cta_click'
  | 'registration_started'
  | 'registration_completed'
  | 'free_tool_used'
  | 'article_to_product_click'
  | 'first_visit_activated'
  | 'onboarding_started'
  | 'onboarding_step_viewed'
  | 'onboarding_completed'
  | 'onboarding_skipped'
  | 'onboarding_revisited'
  | 'first_task_started'
  | 'first_task_completed'
  | 'capability_discovered'
  | 'first_session_exit'
  | 'beginner_comprehension_feedback'
  | 'article_feedback';

export interface ConversionEventPayload {
  page?: string;
  category?: string;
  source?: string;
  location?: string;
  target?: string;
  method?: 'github' | 'google' | 'email';
  tool?: string;
  action?: string;
  preset?: string;
  articleSlug?: string;
  helpful?: boolean;
  placement?: string;
  referrerHost?: string;
  step?: number;
  goal?: string;
  capabilityId?: string;
  availability?: 'Available' | 'Coming Soon' | 'External Tool';
  durationSec?: number;
  isFirstVisit?: boolean;
  clear?: boolean;
  mode?: string;
}

export interface LoggedConversionEvent {
  id: string;
  event: ConversionEventName;
  payload: ConversionEventPayload;
  timestamp: number;
  analyticsConsentGranted: boolean;
}

const FORBIDDEN_PII_KEYS = new Set([
  'email',
  'name',
  'username',
  'uid',
  'userid',
  'user_id',
  'prompt',
  'input',
  'text',
  'message',
  'password',
  'token',
  'phone',
  'ip',
]);

const ALLOWED_KEYS = new Set([
  'page',
  'category',
  'source',
  'location',
  'target',
  'method',
  'tool',
  'action',
  'preset',
  'articleSlug',
  'placement',
  'referrerHost',
  'step',
  'goal',
  'capabilityId',
  'availability',
  'durationSec',
  'isFirstVisit',
  'clear',
  'mode',
]);

const MAX_LOG_ENTRIES = 100;
const conversionEventLog: LoggedConversionEvent[] = [];

const FIRST_TASK_STARTED_KEY = 'vizra_first_task_started_at_v1';
const FIRST_TASK_DONE_KEY = 'vizra_first_task_completed_v1';
const FIRST_VISIT_SEEN_KEY = 'vizra_first_visit_seen_v1';

function sanitizeConversionPayload(
  raw: Record<string, unknown> = {}
): Record<string, string | number | boolean> {
  const clean: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (FORBIDDEN_PII_KEYS.has(key.toLowerCase().trim())) continue;
    if (!ALLOWED_KEYS.has(key)) continue;
    if (value === undefined || value === null) continue;
    if (typeof value === 'boolean' || typeof value === 'number') {
      clean[key] = value;
    } else if (typeof value === 'string') {
      const trimmed = value.trim();
      if (trimmed.length > 0) {
        clean[key] = trimmed.slice(0, 80);
      }
    }
  }
  return clean;
}

function getSafeReferrerHost(): string | undefined {
  if (typeof document === 'undefined' || !document.referrer) return undefined;
  try {
    const url = new URL(document.referrer);
    if (url.hostname === window.location.hostname) return 'internal';
    return url.hostname.slice(0, 64);
  } catch {
    return undefined;
  }
}

/**
 * Privacy-respecting SaaS conversion funnel tracker.
 * - Sends zero PII and strips any disallowed fields.
 * - Respects saved cookie consent preferences: cookieless aggregate conversion
 *   events dispatch through @vercel/analytics only when optional analytics have
 *   not been explicitly rejected/withdrawn, and never stores tracking cookies.
 */
export function trackConversionEvent(
  event: ConversionEventName,
  rawPayload: ConversionEventPayload = {}
): LoggedConversionEvent {
  const consent = typeof window !== 'undefined' ? getSavedCookieConsent() : null;
  const analyticsConsentGranted = Boolean(consent?.analytics);
  const explicitlyRejected =
    consent !== null &&
    (consent.action === 'REJECT_OPTIONAL' ||
      consent.action === 'WITHDRAW' ||
      !consent.analytics);

  const enrichedRaw: Record<string, unknown> = { ...rawPayload };
  if (event === 'organic_landing_visit' && !enrichedRaw.referrerHost) {
    const refHost = getSafeReferrerHost();
    if (refHost) enrichedRaw.referrerHost = refHost;
  }

  const sanitized = sanitizeConversionPayload(enrichedRaw);

  const entry: LoggedConversionEvent = {
    id: `conv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    event,
    payload: sanitized as ConversionEventPayload,
    timestamp: Date.now(),
    analyticsConsentGranted,
  };

  try {
    conversionEventLog.push(entry);
    if (conversionEventLog.length > MAX_LOG_ENTRIES) {
      conversionEventLog.shift();
    }

    if (typeof window !== 'undefined' && !explicitlyRejected && analyticsConsentGranted) {
      track(event, sanitized);
    }
  } catch {
    // Tracking must never break user flows
  }

  return entry;
}

/**
 * Marks the start of a user's first workspace task so we can compute
 * aggregate, consent-gated time-to-first-successful-task without any PII.
 */
export function markFirstTaskStarted(source: string, goal?: string): void {
  if (typeof window === 'undefined') return;
  try {
    if (localStorage.getItem(FIRST_TASK_DONE_KEY) === '1') return;
    if (!sessionStorage.getItem(FIRST_TASK_STARTED_KEY)) {
      sessionStorage.setItem(FIRST_TASK_STARTED_KEY, String(Date.now()));
    }
    trackConversionEvent('first_task_started', { source, goal });
  } catch {
    // Ignore storage restrictions
  }
}

/**
 * Records a user's first successful AI or tool task completion once per browser.
 */
export function recordFirstTaskCompleted(mode: string, source = '/ai'): void {
  if (typeof window === 'undefined') return;
  try {
    if (localStorage.getItem(FIRST_TASK_DONE_KEY) === '1') return;
    localStorage.setItem(FIRST_TASK_DONE_KEY, '1');
    const startedRaw = sessionStorage.getItem(FIRST_TASK_STARTED_KEY);
    const startedAt = startedRaw ? Number(startedRaw) : NaN;
    const durationSec =
      Number.isFinite(startedAt) && startedAt > 0
        ? Math.max(1, Math.min(3600, Math.round((Date.now() - startedAt) / 1000)))
        : undefined;
    trackConversionEvent('first_task_completed', {
      mode,
      source,
      durationSec,
    });
  } catch {
    // Ignore storage restrictions
  }
}

/**
 * Tracks first-visit activation once per browser and detects whether this is a first visit.
 */
export function trackFirstVisitActivation(page: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const alreadySeen = localStorage.getItem(FIRST_VISIT_SEEN_KEY) === '1';
    if (!alreadySeen) {
      localStorage.setItem(FIRST_VISIT_SEEN_KEY, '1');
      trackConversionEvent('first_visit_activated', {
        page,
        isFirstVisit: true,
      });
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function hasCompletedFirstTask(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(FIRST_TASK_DONE_KEY) === '1';
  } catch {
    return false;
  }
}

export function getLoggedConversionEvents(): LoggedConversionEvent[] {
  return [...conversionEventLog];
}
