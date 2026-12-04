import React, { useState, useEffect, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Shield, Sliders, Check, RotateCcw, X } from 'lucide-react';
import { Dialog } from './Dialog';
import {
  supabase,
  getActiveSupabaseAccessToken,
  getCurrentSupabaseUserSnapshot,
} from '../../lib/supabase';
import {
  savePrivacyPreferencesToFirestore,
  getPrivacyPreferencesFromFirestore,
} from '../../services/firestoreService';

export const CURRENT_CONSENT_VERSION = '2.0';
export const CURRENT_POLICY_VERSION = '2026-11-29';

export type ConsentActionType =
  | 'ACCEPT_ALL'
  | 'REJECT_OPTIONAL'
  | 'REJECT_NON_ESSENTIAL'
  | 'CUSTOMIZE'
  | 'WITHDRAW';

export type ConsentSourceType =
  | 'Cookie Banner'
  | 'Settings'
  | 'Cookie Policy Page'
  | 'Footer Settings'
  | 'Omnia Workspace'
  | 'Advertising Disclosure';

export interface CookiePreferences {
  consentVersion: string;
  policyVersion: string;
  necessary: true;
  essential: true;
  functional: boolean;
  analytics: boolean;
  advertising: boolean;
  marketing: boolean;
  action: ConsentActionType;
  timestamp: string;
  updatedAt: number;
  consentId: string;
  source: ConsentSourceType;
}

export const CONSENT_STORAGE_KEY = 'vizra_cookie_consent_v1';
export const CONSENT_ID_STORAGE_KEY = 'vizra_anonymous_consent_id_v1';
export const CONSENT_HISTORY_STORAGE_KEY = 'vizra_cookie_consent_history_v1';
export const CONSENT_EVENT_NAME = 'vizra:cookie-consent-updated';
export const OPEN_CONSENT_MODAL_EVENT = 'vizra:open-cookie-preferences';

/**
 * Generates or retrieves a persistent anonymous random ID for consent recordkeeping.
 * Contains zero PII or device fingerprinting.
 */
export function getOrCreateAnonymousConsentId(): string {
  try {
    const existing = localStorage.getItem(CONSENT_ID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,80}$/.test(existing)) {
      return existing;
    }
    const randomPart =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '')
        : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
    const newId = `cns_${randomPart}`;
    localStorage.setItem(CONSENT_ID_STORAGE_KEY, newId);
    return newId;
  } catch {
    return `cns_ephemeral_${Date.now().toString(36)}`;
  }
}

/**
 * Reads the saved consent record from localStorage.
 * Returns null if no consent has been given OR if a material consentVersion / policyVersion
 * update requires renewed consent. Never converts a previous rejection into acceptance.
 */
export function getSavedCookieConsent(): CookiePreferences | null {
  try {
    const raw = localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;

    // Require explicit consentVersion & policyVersion match; if outdated, return null to re-prompt
    if (
      parsed.consentVersion !== CURRENT_CONSENT_VERSION ||
      parsed.policyVersion !== CURRENT_POLICY_VERSION
    ) {
      return null;
    }

    const consentId =
      typeof parsed.consentId === 'string' && parsed.consentId.length >= 8
        ? parsed.consentId
        : getOrCreateAnonymousConsentId();

    const advertising =
      typeof parsed.advertising === 'boolean'
        ? parsed.advertising
        : Boolean(parsed.marketing);

    return {
      consentVersion: CURRENT_CONSENT_VERSION,
      policyVersion: CURRENT_POLICY_VERSION,
      necessary: true,
      essential: true,
      functional: Boolean(parsed.functional),
      analytics: Boolean(parsed.analytics),
      advertising,
      marketing: advertising,
      action:
        parsed.action === 'ACCEPT_ALL' ||
        parsed.action === 'REJECT_OPTIONAL' ||
        parsed.action === 'REJECT_NON_ESSENTIAL' ||
        parsed.action === 'CUSTOMIZE' ||
        parsed.action === 'WITHDRAW'
          ? parsed.action
          : 'CUSTOMIZE',
      timestamp:
        typeof parsed.timestamp === 'string'
          ? parsed.timestamp
          : new Date(Number(parsed.updatedAt) || Date.now()).toISOString(),
      updatedAt: Number(parsed.updatedAt) || Date.now(),
      consentId,
      source: parsed.source || 'Cookie Banner',
    };
  } catch {
    return null;
  }
}

/**
 * Reads previous consent decisions saved even across older versions so we can pre-fill toggles
 * conservatively without ever turning a rejected toggle on.
 */
function getPreviousRawToggles(): {
  functional: boolean;
  analytics: boolean;
  advertising: boolean;
} {
  try {
    const raw = localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return { functional: false, analytics: false, advertising: false };
    const parsed = JSON.parse(raw);
    return {
      functional: Boolean(parsed?.functional),
      analytics: Boolean(parsed?.analytics),
      advertising:
        typeof parsed?.advertising === 'boolean'
          ? parsed.advertising
          : Boolean(parsed?.marketing),
    };
  } catch {
    return { functional: false, analytics: false, advertising: false };
  }
}

export function getLocalConsentAuditHistory(): CookiePreferences[] {
  try {
    const raw = localStorage.getItem(CONSENT_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Helper to open the Cookie Preferences modal from anywhere in the app
 * (Footer, Cookie Policy, Advertising Disclosure, Settings, Omnia AI).
 */
export function openCookiePreferencesModal(
  source: ConsentSourceType = 'Footer Settings'
): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(OPEN_CONSENT_MODAL_EVENT, { detail: { source } })
    );
  }
}

/**
 * Triggers Google AdSense Privacy & Messaging (Funding Choices) consent revocation
 * dialog if active in the current production runtime. Returns true if invoked.
 */
export function openGoogleAdConsentIfAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as {
    googlefc?: {
      callbackQueue?: Array<Record<string, unknown>>;
      showRevocationMessage?: () => void;
    };
  };
  try {
    if (typeof w.googlefc?.showRevocationMessage === 'function') {
      w.googlefc.showRevocationMessage();
      return true;
    }
    if (Array.isArray(w.googlefc?.callbackQueue)) {
      w.googlefc.callbackQueue.push({
        INITIAL_CCPA_DATA_READY: () => {
          w.googlefc?.showRevocationMessage?.();
        },
      });
      return true;
    }
  } catch {
    // Ignore if Funding Choices script is blocked or inactive
  }
  return false;
}

/**
 * Synchronizes consent decision with the backend API (/api/privacy/consent)
 * and, for verified signed-in accounts, with owner-only Firestore privacy preferences.
 * Fails gracefully without blocking the user.
 */
export async function syncConsentRecordToBackend(
  record: CookiePreferences
): Promise<{ ok: boolean; eventId?: string; sheetsSyncStatus?: string }> {
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    const [idToken, currentUser] = await Promise.all([
      getActiveSupabaseAccessToken(),
      getCurrentSupabaseUserSnapshot(),
    ]);
    if (idToken) {
      headers['Authorization'] = `Bearer ${idToken}`;
    }

    const isVerified = Boolean(
      currentUser && (currentUser.email_confirmed_at || currentUser.confirmed_at)
    );
    if (currentUser && isVerified) {
      void savePrivacyPreferencesToFirestore({
        userId: currentUser.id,
        consentId: record.consentId,
        consentVersion: record.consentVersion,
        policyVersion: record.policyVersion,
        analytics: record.analytics,
        functional: record.functional,
        advertising: record.advertising,
        action: record.action,
        updatedAt: record.timestamp,
      });
    }

    const response = await fetch('/api/privacy/consent', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        consentId: record.consentId,
        consentVersion: record.consentVersion,
        policyVersion: record.policyVersion,
        action: record.action,
        necessary: true,
        functional: record.functional,
        analytics: record.analytics,
        advertising: record.advertising,
        marketing: record.advertising,
        source: record.source,
      }),
    });
    if (!response.ok) return { ok: false };
    const data = await response.json();
    return {
      ok: Boolean(data.success),
      eventId: data.audit?.eventId,
      sheetsSyncStatus: data.audit?.sheetsSyncStatus,
    };
  } catch {
    return { ok: false };
  }
}

/**
 * Executes a consent update, persists locally, cleans up withdrawn storage if needed,
 * emits global event, and syncs asynchronously to server & Firestore.
 */
export function commitCookieConsentDecision(params: {
  action: ConsentActionType;
  analytics: boolean;
  functional: boolean;
  advertising?: boolean;
  marketing?: boolean;
  source: ConsentSourceType;
}): CookiePreferences {
  const now = Date.now();
  const timestamp = new Date(now).toISOString();
  const consentId = getOrCreateAnonymousConsentId();

  const isRejectOrWithdraw =
    params.action === 'REJECT_OPTIONAL' ||
    params.action === 'REJECT_NON_ESSENTIAL' ||
    params.action === 'WITHDRAW';

  const requestedAdvertising =
    typeof params.advertising === 'boolean'
      ? params.advertising
      : Boolean(params.marketing);

  const resolvedAdvertising = isRejectOrWithdraw
    ? false
    : params.action === 'ACCEPT_ALL'
      ? true
      : requestedAdvertising;

  const record: CookiePreferences = {
    consentVersion: CURRENT_CONSENT_VERSION,
    policyVersion: CURRENT_POLICY_VERSION,
    necessary: true,
    essential: true,
    functional: isRejectOrWithdraw
      ? false
      : params.action === 'ACCEPT_ALL'
        ? true
        : Boolean(params.functional),
    analytics: isRejectOrWithdraw
      ? false
      : params.action === 'ACCEPT_ALL'
        ? true
        : Boolean(params.analytics),
    advertising: resolvedAdvertising,
    marketing: resolvedAdvertising,
    action: params.action,
    timestamp,
    updatedAt: now,
    consentId,
    source: params.source,
  };

  try {
    localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(record));

    // Preserve previous events in the local audit history (bounded to 50 entries)
    const history = getLocalConsentAuditHistory();
    history.push(record);
    localStorage.setItem(
      CONSENT_HISTORY_STORAGE_KEY,
      JSON.stringify(history.slice(-50))
    );

    // If Advertising consent is withdrawn/disabled, purge optional promotional session state
    if (!record.advertising) {
      sessionStorage.removeItem('vizra_engage_dismissed_cards');
    }

    window.dispatchEvent(new CustomEvent(CONSENT_EVENT_NAME, { detail: record }));
  } catch {
    // Ignore storage quota errors
  }

  // Non-blocking backend + optional Firestore / Google Sheets record sync
  void syncConsentRecordToBackend(record);

  return record;
}

const BANNER_DISMISSED_SESSION_KEY = 'vizra_cookie_banner_dismissed_v1';

export const CookieConsent: React.FC<{
  onConsentChange?: (prefs: CookiePreferences) => void;
}> = ({ onConsentChange }) => {
  const location = useLocation();
  const [isBannerVisible, setIsBannerVisible] = useState(false);
  const [isCustomizeOpen, setIsCustomizeOpen] = useState(false);
  const [modalSource, setModalSource] = useState<ConsentSourceType>('Cookie Banner');

  // Optional categories strictly default to FALSE until valid consent is obtained
  const [functionalEnabled, setFunctionalEnabled] = useState(false);
  const [analyticsEnabled, setAnalyticsEnabled] = useState(false);
  const [advertisingEnabled, setAdvertisingEnabled] = useState(false);
  const [hasExistingConsent, setHasExistingConsent] = useState(false);

  const syncFromStorage = useCallback(() => {
    const existing = getSavedCookieConsent();
    if (existing) {
      setFunctionalEnabled(existing.functional);
      setAnalyticsEnabled(existing.analytics);
      setAdvertisingEnabled(existing.advertising);
      setHasExistingConsent(true);
      setIsBannerVisible(false);
      onConsentChange?.(existing);
    } else {
      // Check if an older version existed; preserve only false or prior explicit choices without defaulting to true
      const prev = getPreviousRawToggles();
      setFunctionalEnabled(prev.functional);
      setAnalyticsEnabled(prev.analytics);
      setAdvertisingEnabled(prev.advertising);
      setHasExistingConsent(false);
      // Avoid displaying two simultaneous overlapping consent dialogs if Google Funding Choices CMP is open
      const googleCmpActive =
        typeof document !== 'undefined' &&
        Boolean(document.querySelector('.fc-consent-root'));
      let dismissedPreviously = false;
      try {
        dismissedPreviously =
          sessionStorage.getItem(BANNER_DISMISSED_SESSION_KEY) === '1' ||
          localStorage.getItem(BANNER_DISMISSED_SESSION_KEY) === '1';
      } catch {
        dismissedPreviously = false;
      }
      if (!googleCmpActive && !dismissedPreviously) {
        setIsBannerVisible(true);
      }
    }
  }, [onConsentChange]);

  useEffect(() => {
    syncFromStorage();
  }, [syncFromStorage]);

  // Hydrate authenticated user's saved Firestore consent preferences across devices when current version matches
  useEffect(() => {
    const authListener = supabase?.auth.onAuthStateChange((_event, session) => {
      const sbUser = session?.user;
      if (!sbUser || !(sbUser.email_confirmed_at || sbUser.confirmed_at)) return;
      if (getSavedCookieConsent()) return;

      void getPrivacyPreferencesFromFirestore(sbUser.id).then((remote) => {
        if (
          !remote ||
          remote.consentVersion !== CURRENT_CONSENT_VERSION ||
          remote.policyVersion !== CURRENT_POLICY_VERSION
        ) {
          return;
        }
        const hydrated: CookiePreferences = {
          consentVersion: remote.consentVersion,
          policyVersion: remote.policyVersion,
          necessary: true,
          essential: true,
          functional: Boolean(remote.functional),
          analytics: Boolean(remote.analytics),
          advertising: Boolean(remote.advertising),
          marketing: Boolean(remote.advertising),
          action: remote.action,
          timestamp: remote.updatedAt,
          updatedAt: Date.parse(remote.updatedAt) || Date.now(),
          consentId: remote.consentId,
          source: 'Settings',
        };
        try {
          localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(hydrated));
          window.dispatchEvent(
            new CustomEvent(CONSENT_EVENT_NAME, { detail: hydrated })
          );
        } catch {
          // Non-fatal
        }
        setFunctionalEnabled(hydrated.functional);
        setAnalyticsEnabled(hydrated.analytics);
        setAdvertisingEnabled(hydrated.advertising);
        setHasExistingConsent(true);
        setIsBannerVisible(false);
        onConsentChange?.(hydrated);
      });
    });

    return () => {
      authListener?.data.subscription.unsubscribe();
    };
  }, [onConsentChange]);

  // Listen for external triggers (Footer, Cookie Policy, Advertising Disclosure, Settings, Omnia)
  useEffect(() => {
    const handleOpenModal = (event: Event) => {
      const customEvt = event as CustomEvent<{ source?: ConsentSourceType }>;
      const src = customEvt.detail?.source || 'Footer Settings';
      const existing = getSavedCookieConsent();
      if (existing) {
        setFunctionalEnabled(existing.functional);
        setAnalyticsEnabled(existing.analytics);
        setAdvertisingEnabled(existing.advertising);
        setHasExistingConsent(true);
      } else {
        setFunctionalEnabled(false);
        setAnalyticsEnabled(false);
        setAdvertisingEnabled(false);
      }
      setModalSource(src);
      setIsCustomizeOpen(true);
    };

    const handleExternalUpdate = (event: Event) => {
      const customEvt = event as CustomEvent<CookiePreferences>;
      if (customEvt.detail) {
        setFunctionalEnabled(customEvt.detail.functional);
        setAnalyticsEnabled(customEvt.detail.analytics);
        setAdvertisingEnabled(
          Boolean(customEvt.detail.advertising ?? customEvt.detail.marketing)
        );
        setHasExistingConsent(true);
        setIsBannerVisible(false);
        onConsentChange?.(customEvt.detail);
      }
    };

    window.addEventListener(OPEN_CONSENT_MODAL_EVENT, handleOpenModal);
    window.addEventListener(CONSENT_EVENT_NAME, handleExternalUpdate);
    return () => {
      window.removeEventListener(OPEN_CONSENT_MODAL_EVENT, handleOpenModal);
      window.removeEventListener(CONSENT_EVENT_NAME, handleExternalUpdate);
    };
  }, [onConsentChange]);

  const handleDecision = (
    action: ConsentActionType,
    sourceOverride?: ConsentSourceType
  ) => {
    try {
      sessionStorage.setItem(BANNER_DISMISSED_SESSION_KEY, '1');
      localStorage.setItem(BANNER_DISMISSED_SESSION_KEY, '1');
    } catch {
      // Ignore storage error
    }
    const record = commitCookieConsentDecision({
      action,
      functional: functionalEnabled,
      analytics: analyticsEnabled,
      advertising: advertisingEnabled,
      marketing: advertisingEnabled,
      source: sourceOverride || modalSource,
    });
    setFunctionalEnabled(record.functional);
    setAnalyticsEnabled(record.analytics);
    setAdvertisingEnabled(record.advertising);
    setHasExistingConsent(true);
    setIsBannerVisible(false);
    setIsCustomizeOpen(false);
    onConsentChange?.(record);
  };

  const handleDismissWithoutConsent = () => {
    try {
      sessionStorage.setItem(BANNER_DISMISSED_SESSION_KEY, '1');
      localStorage.setItem(BANNER_DISMISSED_SESSION_KEY, '1');
    } catch {
      // Non-fatal; dismissal does not grant consent
    }
    setFunctionalEnabled(false);
    setAnalyticsEnabled(false);
    setAdvertisingEnabled(false);
    setIsBannerVisible(false);
  };

  const isBlogArticleRoute =
    location.pathname.startsWith('/blog/') && location.pathname.length > '/blog/'.length;

  return (
    <>
      <AnimatePresence>
        {isBannerVisible && !isCustomizeOpen && (
          <motion.aside
            role="region"
            aria-label="Cookie and privacy consent banner"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className={`fixed ${
              isBlogArticleRoute ? 'bottom-18 sm:bottom-20' : 'bottom-3 sm:bottom-5'
            } left-3 right-3 sm:left-auto sm:right-5 sm:w-[400px] max-w-[calc(100vw-1.5rem)] z-[85] rounded-2xl bg-white/95 dark:bg-[#111111]/95 backdrop-blur-xl border border-neutral-200 dark:border-white/[0.12] p-4 shadow-2xl text-neutral-900 dark:text-white select-none`}
          >
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 rounded-lg bg-[#DC2626]/15 border border-[#DC2626]/30 flex items-center justify-center text-[#EB3B2D] shrink-0">
                  <Shield size={14} />
                </div>
                <div className="min-w-0">
                  <h2 className="text-xs font-semibold text-neutral-900 dark:text-white tracking-tight truncate">
                    Privacy &amp; Cookie Preferences
                  </h2>
                  <span className="text-[10px] font-mono text-neutral-600 dark:text-neutral-400 block truncate">
                    Policy v{CURRENT_POLICY_VERSION} · Optional categories off
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleDismissWithoutConsent}
                aria-label="Dismiss cookie notice without consenting"
                title="Dismiss without granting optional consent"
                className="p-1.5 rounded-lg text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/70 dark:hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] transition-colors cursor-pointer shrink-0"
              >
                <X size={14} />
              </button>
            </div>

            <p className="text-[11px] text-neutral-700 dark:text-neutral-200 mt-2.5 leading-snug">
              Strictly necessary storage keeps authentication and consent choices working. Optional Functional, Analytics, and Advertising settings (Google AdSense pending review; Monetag temporarily paused) remain off unless you accept.{' '}
              <Link
                to="/privacy-policy"
                className="font-semibold text-neutral-900 dark:text-white underline decoration-[#EB3B2D] underline-offset-4 hover:text-[#DC2626] dark:hover:text-[#EB3B2D] transition-colors"
              >
                Privacy
              </Link>
              ,{' '}
              <Link
                to="/cookie-policy"
                className="font-semibold text-neutral-900 dark:text-white underline decoration-[#EB3B2D] underline-offset-4 hover:text-[#DC2626] dark:hover:text-[#EB3B2D] transition-colors"
              >
                Cookies
              </Link>
              , &amp;{' '}
              <Link
                to="/advertising-disclosure"
                className="font-semibold text-neutral-900 dark:text-white underline decoration-[#EB3B2D] underline-offset-4 hover:text-[#DC2626] dark:hover:text-[#EB3B2D] transition-colors"
              >
                Ads
              </Link>
              .
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleDecision('ACCEPT_ALL', 'Cookie Banner')}
                className="flex-1 py-2 px-3 rounded-xl bg-white text-black font-semibold text-[11px] hover:bg-neutral-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] transition-colors cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap"
              >
                <Check size={12} />
                <span>Accept All</span>
              </button>
              <button
                type="button"
                onClick={() => handleDecision('REJECT_NON_ESSENTIAL', 'Cookie Banner')}
                className="flex-1 py-2 px-3 rounded-xl bg-[#171717] hover:bg-neutral-800 border border-white/[0.1] text-neutral-200 hover:text-white font-medium text-[11px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] transition-colors cursor-pointer whitespace-nowrap"
              >
                Reject Optional
              </button>
              <button
                type="button"
                onClick={() => {
                  setModalSource('Cookie Banner');
                  setIsCustomizeOpen(true);
                }}
                className="py-2 px-2.5 rounded-xl bg-[#090909] hover:bg-[#171717] border border-white/[0.1] text-neutral-300 hover:text-white text-[11px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] transition-colors cursor-pointer flex items-center gap-1 whitespace-nowrap"
                aria-label="Manage privacy and cookie preferences"
              >
                <Sliders size={11} className="text-[#EB3B2D]" />
                <span>Manage</span>
              </button>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Granular Privacy & Cookie Preferences Modal */}
      <Dialog
        isOpen={isCustomizeOpen}
        onClose={() => setIsCustomizeOpen(false)}
        title="Privacy & Cookie Preferences"
        description="Control optional functional, analytics, and advertising technologies. Strictly Necessary storage is required for authentication and security. Closing without saving does not grant consent."
        badge={`v${CURRENT_CONSENT_VERSION}`}
        maxWidth="lg"
        footer={
          <div className="w-full flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {hasExistingConsent && (
                <button
                  type="button"
                  onClick={() => handleDecision('WITHDRAW', modalSource)}
                  className="px-3.5 py-2 rounded-xl bg-[#171717] hover:bg-red-950/40 border border-white/[0.08] hover:border-[#EB3B2D]/40 text-xs font-medium text-neutral-300 hover:text-[#EB3B2D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] transition-colors cursor-pointer inline-flex items-center gap-1.5"
                >
                  <RotateCcw size={12} />
                  <span>Withdraw Consent</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => handleDecision('REJECT_NON_ESSENTIAL', modalSource)}
                className="px-3.5 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-xs font-medium text-neutral-300 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] transition-colors cursor-pointer"
              >
                Reject Non-Essential
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleDecision('ACCEPT_ALL', modalSource)}
                className="px-3.5 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-white text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] transition-colors cursor-pointer"
              >
                Accept All
              </button>
              <button
                type="button"
                onClick={() => handleDecision('CUSTOMIZE', modalSource)}
                className="px-4 py-2 rounded-xl bg-white hover:bg-neutral-200 text-black text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] transition-colors cursor-pointer"
              >
                Save Preferences
              </button>
            </div>
          </div>
        }
      >
        <div className="space-y-3">
          {/* Category 1: Strictly Necessary */}
          <div className="p-3.5 rounded-xl bg-[#090909] border border-white/[0.08] flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-white">
                  1. Strictly Necessary
                </span>
                <span className="text-[10px] font-mono text-[#EB3B2D]">
                  · Always Enabled
                </span>
              </div>
              <p className="text-[11px] text-neutral-400 mt-1 leading-relaxed">
                Essential for Supabase Authentication sessions, CSRF/SSRF protection, API rate-limiting, age-assurance routing, and storing your consent choices (vizra_cookie_consent_v1 and capability cookies). Cannot be disabled.
              </p>
            </div>
            <input
              type="checkbox"
              checked
              disabled
              aria-label="Strictly Necessary storage always enabled"
              className="mt-1 w-4 h-4 accent-[#DC2626] cursor-not-allowed opacity-70"
            />
          </div>

          {/* Category 2: Functional */}
          <label className="p-3.5 rounded-xl bg-[#090909] border border-white/[0.08] flex items-start justify-between gap-4 cursor-pointer hover:border-white/[0.16] transition-colors">
            <div>
              <div className="text-xs font-semibold text-white">
                2. Functional
              </div>
              <p className="text-[11px] text-neutral-400 mt-1 leading-relaxed">
                Remembers optional workspace customization across sessions, including visual theme preference (vizra_theme_mode_v1), audio cue mute state, response style presets, and local Omnia convenience settings.
              </p>
            </div>
            <input
              type="checkbox"
              checked={functionalEnabled}
              onChange={(e) => setFunctionalEnabled(e.target.checked)}
              aria-label="Enable optional Functional preferences"
              className="mt-1 w-4 h-4 accent-[#DC2626] cursor-pointer"
            />
          </label>

          {/* Category 3: Analytics */}
          <label className="p-3.5 rounded-xl bg-[#090909] border border-white/[0.08] flex items-start justify-between gap-4 cursor-pointer hover:border-white/[0.16] transition-colors">
            <div>
              <div className="text-xs font-semibold text-white">
                3. Analytics
              </div>
              <p className="text-[11px] text-neutral-400 mt-1 leading-relaxed">
                Enables optional client-side diagnostic telemetry and updates Google Consent Mode analytics_storage signaling. Note: Vercel Web Analytics (@vercel/analytics) operates cookieless without cross-site tracking identifiers.
              </p>
            </div>
            <input
              type="checkbox"
              checked={analyticsEnabled}
              onChange={(e) => setAnalyticsEnabled(e.target.checked)}
              aria-label="Enable optional Analytics"
              className="mt-1 w-4 h-4 accent-[#DC2626] cursor-pointer"
            />
          </label>

          {/* Category 4: Advertising */}
          <label className="p-3.5 rounded-xl bg-[#090909] border border-white/[0.08] flex items-start justify-between gap-4 cursor-pointer hover:border-white/[0.16] transition-colors">
            <div>
              <div className="text-xs font-semibold text-white">
                4. Advertising
              </div>
              <p className="text-[11px] text-neutral-400 mt-1 leading-relaxed">
                Controls consent-gated third-party advertising scripts on eligible public informational pages, including Google AdSense (ca-pub-2808034055890408, currently pending approval and subject to activation), Monetag (currently paused during Google AdSense review, configuration retained), Google Consent Mode v2 ad signals, and VIZRA Engage frequency caps. Advertising scripts are never enabled on private AI workspaces (/ai, /workspace, /settings, /history), legal pages, or Omnia Youth accounts. You may also adjust Google ad settings at{' '}
                <a
                  href="https://adssettings.google.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-neutral-200 underline hover:text-white"
                >
                  Google Ad Settings
                </a>
                .
              </p>
            </div>
            <input
              type="checkbox"
              checked={advertisingEnabled}
              onChange={(e) => setAdvertisingEnabled(e.target.checked)}
              aria-label="Enable optional Advertising technologies"
              className="mt-1 w-4 h-4 accent-[#DC2626] cursor-pointer"
            />
          </label>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-500">
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to="/privacy-policy"
                onClick={() => setIsCustomizeOpen(false)}
                className="hover:text-white underline underline-offset-4 transition-colors"
              >
                Privacy Policy
              </Link>
              <span>·</span>
              <Link
                to="/cookie-policy"
                onClick={() => setIsCustomizeOpen(false)}
                className="hover:text-white underline underline-offset-4 transition-colors"
              >
                Cookie Policy
              </Link>
              <span>·</span>
              <Link
                to="/advertising-disclosure"
                onClick={() => setIsCustomizeOpen(false)}
                className="hover:text-white underline underline-offset-4 transition-colors"
              >
                Advertising Disclosure
              </Link>
              <span>·</span>
              <Link
                to="/terms-and-conditions"
                onClick={() => setIsCustomizeOpen(false)}
                className="hover:text-white underline underline-offset-4 transition-colors"
              >
                Terms
              </Link>
            </div>
            <span className="font-mono text-[10px]">
              Schema v{CURRENT_CONSENT_VERSION} · Policy v{CURRENT_POLICY_VERSION}
            </span>
          </div>
        </div>
      </Dialog>
    </>
  );
};
