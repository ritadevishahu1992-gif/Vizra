import React, { useState, useEffect, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Shield, Sliders, Check, RotateCcw, X } from 'lucide-react';
import { Dialog } from './Dialog';
import { useAuth } from '../../context/AuthContext';
import { applyGoogleConsentModeUpdate } from '../../utils/adConsentController';

export const CURRENT_CONSENT_VERSION = '2.0';
export const CURRENT_POLICY_VERSION = '2026-12-06';
export const CONSENT_INTERFACE_VERSION = 'v1.0-banner-modal';

export type ConsentActionType =
  | 'ACCEPT_ALL'
  | 'REJECT_OPTIONAL'
  | 'REJECT_NON_ESSENTIAL'
  | 'CUSTOMIZE'
  | 'WITHDRAW';

export type ConsentSourceType =
  | 'Cookie Banner'
  | 'Settings'
  | 'Privacy Request Center'
  | 'Cookie Policy Page'
  | 'Footer Settings'
  | 'Omnia Workspace'
  | 'Advertising Disclosure';

export interface CookiePreferences {
  consentVersion: string;
  policyVersion: string;
  consentInterfaceVersion: string;
  necessary: true;
  essential: true;
  functional: boolean;
  personalization: boolean;
  analytics: boolean;
  advertising: boolean;
  adPersonalization?: boolean;
  marketing: boolean;
  action: ConsentActionType;
  timestamp: string;
  withdrawnAt: string | null;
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

    const functional = Boolean(parsed.functional);
    const personalization =
      typeof parsed.personalization === 'boolean'
        ? parsed.personalization
        : functional;

    // Ad personalization is strictly independent from functional/workspace personalization
    const adPersonalization = advertising && Boolean(parsed.adPersonalization);

    return {
      consentVersion: CURRENT_CONSENT_VERSION,
      policyVersion: CURRENT_POLICY_VERSION,
      consentInterfaceVersion:
        typeof parsed.consentInterfaceVersion === 'string' && parsed.consentInterfaceVersion
          ? parsed.consentInterfaceVersion
          : CONSENT_INTERFACE_VERSION,
      necessary: true,
      essential: true,
      functional,
      personalization,
      analytics: Boolean(parsed.analytics),
      advertising,
      adPersonalization,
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
      withdrawnAt:
        typeof parsed.withdrawnAt === 'string' && parsed.withdrawnAt.length > 0
          ? parsed.withdrawnAt
          : null,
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
  personalization: boolean;
  analytics: boolean;
  advertising: boolean;
  adPersonalization: boolean;
} {
  try {
    const raw = localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) {
      return { functional: false, personalization: false, analytics: false, advertising: false, adPersonalization: false };
    }
    const parsed = JSON.parse(raw);
    const functional = Boolean(parsed?.functional);
    const personalization =
      typeof parsed?.personalization === 'boolean'
        ? parsed.personalization
        : functional;
    const advertising =
      typeof parsed?.advertising === 'boolean'
        ? parsed.advertising
        : Boolean(parsed?.marketing);
    return {
      functional,
      personalization,
      analytics: Boolean(parsed?.analytics),
      advertising,
      adPersonalization: advertising && Boolean(parsed?.adPersonalization),
    };
  } catch {
    return { functional: false, personalization: false, analytics: false, advertising: false, adPersonalization: false };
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

    const hasStoredAuthSession = (() => {
      try {
        return Boolean(
          localStorage.getItem('vizra_supabase_auth_session_v1') ||
            localStorage.getItem('vizra_active_user_uid_v1')
        );
      } catch {
        return false;
      }
    })();

    if (hasStoredAuthSession) {
      const { getActiveSupabaseAccessToken, getCurrentSupabaseUserSnapshot } =
        await import('../../lib/supabase');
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
        void import('../../services/firestoreService').then(
          ({ savePrivacyPreferencesToFirestore }) =>
            savePrivacyPreferencesToFirestore({
              userId: currentUser.id,
              consentId: record.consentId,
              consentVersion: record.consentVersion,
              policyVersion: record.policyVersion,
              analytics: record.analytics,
              functional: record.functional,
              advertising: record.advertising,
              action: record.action,
              updatedAt: record.timestamp,
            })
        );
      }
    }

    const response = await fetch('/api/privacy/consent', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        consentId: record.consentId,
        consentVersion: record.consentVersion,
        policyVersion: record.policyVersion,
        consentInterfaceVersion: record.consentInterfaceVersion,
        action: record.action,
        necessary: true,
        functional: record.functional,
        personalization: record.personalization,
        analytics: record.analytics,
        advertising: record.advertising,
        marketing: record.advertising,
        withdrawnAt: record.withdrawnAt,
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
 * Executes a consent update, persists locally, dispatches synchronous Google Consent Mode v2
 * `gtag('consent', 'update', ...)` signals, cleans up withdrawn storage if needed,
 * emits global event, and syncs asynchronously to server & Firestore.
 */
export function commitCookieConsentDecision(params: {
  action: ConsentActionType;
  analytics: boolean;
  functional?: boolean;
  personalization?: boolean;
  advertising?: boolean;
  adPersonalization?: boolean;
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

  const requestedFunctional = Boolean(params.functional);
  const requestedPersonalization =
    typeof params.personalization === 'boolean'
      ? params.personalization
      : requestedFunctional;

  const resolvedAdvertising = isRejectOrWithdraw
    ? false
    : params.action === 'ACCEPT_ALL'
      ? true
      : requestedAdvertising;

  const resolvedAdPersonalization = isRejectOrWithdraw
    ? false
    : params.action === 'ACCEPT_ALL'
      ? true
      : resolvedAdvertising && Boolean((params as { adPersonalization?: boolean }).adPersonalization);

  const previous = getSavedCookieConsent();
  const resolvedFunctional = isRejectOrWithdraw
    ? false
    : params.action === 'ACCEPT_ALL'
      ? true
      : requestedFunctional;
  const resolvedPersonalization = isRejectOrWithdraw
    ? false
    : params.action === 'ACCEPT_ALL'
      ? true
      : requestedPersonalization;
  const resolvedAnalytics = isRejectOrWithdraw
    ? false
    : params.action === 'ACCEPT_ALL'
      ? true
      : Boolean(params.analytics);

  const revokedPreviouslyGranted =
    Boolean(previous) &&
    ((previous!.personalization && !resolvedPersonalization) ||
      (previous!.functional && !resolvedFunctional) ||
      (previous!.analytics && !resolvedAnalytics) ||
      (previous!.advertising && !resolvedAdvertising) ||
      (Boolean(previous!.adPersonalization) && !resolvedAdPersonalization));

  const withdrawnAt =
    params.action === 'WITHDRAW' || revokedPreviouslyGranted ? timestamp : null;

  const record: CookiePreferences = {
    consentVersion: CURRENT_CONSENT_VERSION,
    policyVersion: CURRENT_POLICY_VERSION,
    consentInterfaceVersion: CONSENT_INTERFACE_VERSION,
    necessary: true,
    essential: true,
    functional: resolvedFunctional,
    personalization: resolvedPersonalization,
    analytics: resolvedAnalytics,
    advertising: resolvedAdvertising,
    adPersonalization: resolvedAdPersonalization,
    marketing: resolvedAdvertising,
    action: params.action,
    timestamp,
    withdrawnAt,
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

    // Immediately transmit Google Consent Mode v2 update synchronously on user action
    applyGoogleConsentModeUpdate(record, {
      pathname: typeof window !== 'undefined' ? window.location.pathname : '/',
      forceUpdate: true,
    });

    window.dispatchEvent(new CustomEvent(CONSENT_EVENT_NAME, { detail: record }));
  } catch {
    // Ignore storage quota errors
  }

  // Non-blocking backend + optional Firestore / Google Sheets record sync
  void syncConsentRecordToBackend(record);

  return record;
}

/**
 * Awaited variant that returns both the saved preference record and the real
 * backend persistence confirmation (used by the Privacy Request Center).
 */
export async function commitCookieConsentDecisionWithConfirmation(params: {
  action: ConsentActionType;
  analytics: boolean;
  functional?: boolean;
  personalization?: boolean;
  advertising?: boolean;
  adPersonalization?: boolean;
  marketing?: boolean;
  source: ConsentSourceType;
}): Promise<{
  record: CookiePreferences;
  backendConfirmed: boolean;
  eventId?: string;
}> {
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
  const requestedFunctional = Boolean(params.functional);
  const requestedPersonalization =
    typeof params.personalization === 'boolean'
      ? params.personalization
      : requestedFunctional;
  const resolvedAdvertising = isRejectOrWithdraw
    ? false
    : params.action === 'ACCEPT_ALL'
      ? true
      : requestedAdvertising;
  const resolvedAdPersonalization = isRejectOrWithdraw
    ? false
    : params.action === 'ACCEPT_ALL'
      ? true
      : resolvedAdvertising && Boolean(params.adPersonalization);
  const resolvedFunctional = isRejectOrWithdraw
    ? false
    : params.action === 'ACCEPT_ALL'
      ? true
      : requestedFunctional;
  const resolvedPersonalization = isRejectOrWithdraw
    ? false
    : params.action === 'ACCEPT_ALL'
      ? true
      : requestedPersonalization;
  const resolvedAnalytics = isRejectOrWithdraw
    ? false
    : params.action === 'ACCEPT_ALL'
      ? true
      : Boolean(params.analytics);
  const previous = getSavedCookieConsent();
  const revokedPreviouslyGranted =
    Boolean(previous) &&
    ((previous!.personalization && !resolvedPersonalization) ||
      (previous!.functional && !resolvedFunctional) ||
      (previous!.analytics && !resolvedAnalytics) ||
      (previous!.advertising && !resolvedAdvertising) ||
      (Boolean(previous!.adPersonalization) && !resolvedAdPersonalization));

  const record: CookiePreferences = {
    consentVersion: CURRENT_CONSENT_VERSION,
    policyVersion: CURRENT_POLICY_VERSION,
    consentInterfaceVersion: CONSENT_INTERFACE_VERSION,
    necessary: true,
    essential: true,
    functional: resolvedFunctional,
    personalization: resolvedPersonalization,
    analytics: resolvedAnalytics,
    advertising: resolvedAdvertising,
    adPersonalization: resolvedAdPersonalization,
    marketing: resolvedAdvertising,
    action: params.action,
    timestamp,
    withdrawnAt: params.action === 'WITHDRAW' || revokedPreviouslyGranted ? timestamp : null,
    updatedAt: now,
    consentId,
    source: params.source,
  };

  try {
    localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(record));
    const history = getLocalConsentAuditHistory();
    history.push(record);
    localStorage.setItem(CONSENT_HISTORY_STORAGE_KEY, JSON.stringify(history.slice(-50)));
    if (!record.advertising) {
      sessionStorage.removeItem('vizra_engage_dismissed_cards');
    }
    applyGoogleConsentModeUpdate(record, {
      pathname: typeof window !== 'undefined' ? window.location.pathname : '/',
      forceUpdate: true,
    });
    window.dispatchEvent(new CustomEvent(CONSENT_EVENT_NAME, { detail: record }));
  } catch {
    // Ignore storage quota errors
  }

  const syncResult = await syncConsentRecordToBackend(record);
  return {
    record,
    backendConfirmed: syncResult.ok,
    eventId: syncResult.eventId,
  };
}

const BANNER_DISMISSED_SESSION_KEY = 'vizra_cookie_banner_dismissed_v1';

export const CookieConsent: React.FC<{
  onConsentChange?: (prefs: CookiePreferences) => void;
}> = ({ onConsentChange }) => {
  const location = useLocation();
  const { user } = useAuth();
  const [isBannerVisible, setIsBannerVisible] = useState(false);
  const [isCustomizeOpen, setIsCustomizeOpen] = useState(false);
  const [modalSource, setModalSource] = useState<ConsentSourceType>('Cookie Banner');

  // Optional categories strictly default to FALSE until valid consent is obtained
  const [personalizationEnabled, setPersonalizationEnabled] = useState(false);
  const [analyticsEnabled, setAnalyticsEnabled] = useState(false);
  const [advertisingEnabled, setAdvertisingEnabled] = useState(false);
  const [adPersonalizationEnabled, setAdPersonalizationEnabled] = useState(false);
  const [hasExistingConsent, setHasExistingConsent] = useState(false);

  const syncFromStorage = useCallback(() => {
    const existing = getSavedCookieConsent();
    if (existing) {
      setPersonalizationEnabled(existing.personalization);
      setAnalyticsEnabled(existing.analytics);
      setAdvertisingEnabled(existing.advertising);
      setAdPersonalizationEnabled(Boolean(existing.advertising && existing.adPersonalization));
      setHasExistingConsent(true);
      setIsBannerVisible(false);
      onConsentChange?.(existing);
    } else {
      // Check if an older version existed; preserve only false or prior explicit choices without defaulting to true
      const prev = getPreviousRawToggles();
      setPersonalizationEnabled(prev.personalization);
      setAnalyticsEnabled(prev.analytics);
      setAdvertisingEnabled(prev.advertising);
      setAdPersonalizationEnabled(prev.adPersonalization);
      setHasExistingConsent(false);
      // Avoid displaying two simultaneous overlapping consent dialogs if Google Funding Choices CMP is open
      const googleCmpActive =
        typeof document !== 'undefined' &&
        Boolean(document.querySelector('.fc-consent-root'));
      let dismissedThisSession = false;
      try {
        dismissedThisSession =
          sessionStorage.getItem(BANNER_DISMISSED_SESSION_KEY) === '1';
      } catch {
        dismissedThisSession = false;
      }
      if (!googleCmpActive && !dismissedThisSession) {
        setIsBannerVisible(true);
      }
    }
  }, [onConsentChange]);

  useEffect(() => {
    syncFromStorage();
  }, [syncFromStorage]);

  // Hydrate authenticated user's saved Firestore consent preferences across devices when current version matches
  useEffect(() => {
    if (!user?.uid || !user.emailVerified) return;
    if (getSavedCookieConsent()) return;

    let cancelled = false;
    void import('../../services/firestoreService')
      .then(({ getPrivacyPreferencesFromFirestore }) =>
        getPrivacyPreferencesFromFirestore(user.uid)
      )
      .then((remote) => {
        if (
          cancelled ||
          !remote ||
          remote.consentVersion !== CURRENT_CONSENT_VERSION ||
          remote.policyVersion !== CURRENT_POLICY_VERSION
        ) {
          return;
        }
        const hydratedPersonalization = Boolean(remote.functional);
        const hydrated: CookiePreferences = {
          consentVersion: remote.consentVersion,
          policyVersion: remote.policyVersion,
          consentInterfaceVersion: CONSENT_INTERFACE_VERSION,
          necessary: true,
          essential: true,
          functional: hydratedPersonalization,
          personalization: hydratedPersonalization,
          analytics: Boolean(remote.analytics),
          advertising: Boolean(remote.advertising),
          adPersonalization: false,
          marketing: Boolean(remote.advertising),
          action: remote.action,
          timestamp: remote.updatedAt,
          withdrawnAt: remote.action === 'WITHDRAW' ? remote.updatedAt : null,
          updatedAt: Date.parse(remote.updatedAt) || Date.now(),
          consentId: remote.consentId,
          source: 'Settings',
        };
        try {
          localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(hydrated));
          applyGoogleConsentModeUpdate(hydrated, {
            pathname: window.location.pathname,
            forceUpdate: true,
          });
          window.dispatchEvent(
            new CustomEvent(CONSENT_EVENT_NAME, { detail: hydrated })
          );
        } catch {
          // Non-fatal
        }
        setPersonalizationEnabled(hydrated.personalization);
        setAnalyticsEnabled(hydrated.analytics);
        setAdvertisingEnabled(hydrated.advertising);
        setAdPersonalizationEnabled(false);
        setHasExistingConsent(true);
        setIsBannerVisible(false);
        onConsentChange?.(hydrated);
      })
      .catch(() => {
        // Non-fatal Firestore read failure
      });

    return () => {
      cancelled = true;
    };
  }, [user?.uid, user?.emailVerified, onConsentChange]);

  // Listen for external triggers (Footer, Cookie Policy, Advertising Disclosure, Settings, Omnia)
  useEffect(() => {
    const handleOpenModal = (event: Event) => {
      const customEvt = event as CustomEvent<{ source?: ConsentSourceType }>;
      const src = customEvt.detail?.source || 'Footer Settings';
      const existing = getSavedCookieConsent();
      if (existing) {
        setPersonalizationEnabled(existing.personalization);
        setAnalyticsEnabled(existing.analytics);
        setAdvertisingEnabled(existing.advertising);
        setAdPersonalizationEnabled(Boolean(existing.advertising && existing.adPersonalization));
        setHasExistingConsent(true);
      } else {
        setPersonalizationEnabled(false);
        setAnalyticsEnabled(false);
        setAdvertisingEnabled(false);
        setAdPersonalizationEnabled(false);
      }
      setModalSource(src);
      setIsCustomizeOpen(true);
    };

    const handleExternalUpdate = (event: Event) => {
      const customEvt = event as CustomEvent<CookiePreferences>;
      if (customEvt.detail) {
        const adv = Boolean(customEvt.detail.advertising ?? customEvt.detail.marketing);
        setPersonalizationEnabled(
          typeof customEvt.detail.personalization === 'boolean'
            ? customEvt.detail.personalization
            : Boolean(customEvt.detail.functional)
        );
        setAnalyticsEnabled(customEvt.detail.analytics);
        setAdvertisingEnabled(adv);
        setAdPersonalizationEnabled(adv && Boolean(customEvt.detail.adPersonalization));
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
    } catch {
      // Ignore storage error
    }
    const record = commitCookieConsentDecision({
      action,
      functional: personalizationEnabled,
      personalization: personalizationEnabled,
      analytics: analyticsEnabled,
      advertising: advertisingEnabled,
      adPersonalization: advertisingEnabled && adPersonalizationEnabled,
      marketing: advertisingEnabled,
      source: sourceOverride || modalSource,
    } as Parameters<typeof commitCookieConsentDecision>[0]);
    setPersonalizationEnabled(record.personalization);
    setAnalyticsEnabled(record.analytics);
    setAdvertisingEnabled(record.advertising);
    setAdPersonalizationEnabled(Boolean(record.advertising && record.adPersonalization));
    setHasExistingConsent(true);
    setIsBannerVisible(false);
    setIsCustomizeOpen(false);
    onConsentChange?.(record);
  };

  const handleDismissWithoutConsent = () => {
    try {
      // Session-only suppression so returning visitors without a valid consent choice are still prompted
      sessionStorage.setItem(BANNER_DISMISSED_SESSION_KEY, '1');
    } catch {
      // Non-fatal; dismissal does not grant consent
    }
    setPersonalizationEnabled(false);
    setAnalyticsEnabled(false);
    setAdvertisingEnabled(false);
    setAdPersonalizationEnabled(false);
    setIsBannerVisible(false);
  };

  const [isMinimized, setIsMinimized] = useState(false);
  const bannerRef = React.useRef<HTMLElement | null>(null);

  const isWorkspaceRoute = /^\/(ai|workspace|settings|history)(\/|$)/.test(
    location.pathname
  );

  // Reserve matching bottom scroll clearance while the compact bottom bar is visible on public pages
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const rootStyle = document.documentElement.style;
    const isExpandedBottomBar =
      isBannerVisible && !isCustomizeOpen && !isMinimized && !isWorkspaceRoute;

    if (!isExpandedBottomBar) {
      rootStyle.setProperty('--vizra-cookie-bar-offset', '0px');
      return;
    }

    const syncHeight = () => {
      const h = bannerRef.current?.offsetHeight || 88;
      rootStyle.setProperty('--vizra-cookie-bar-offset', `${h + 12}px`);
    };
    syncHeight();

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && bannerRef.current) {
      observer = new ResizeObserver(syncHeight);
      observer.observe(bannerRef.current);
    }
    window.addEventListener('resize', syncHeight);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', syncHeight);
      rootStyle.setProperty('--vizra-cookie-bar-offset', '0px');
    };
  }, [isBannerVisible, isCustomizeOpen, isMinimized, isWorkspaceRoute]);

  return (
    <>
      {isBannerVisible && !isCustomizeOpen && isMinimized && (
        <button
          type="button"
          onClick={() => setIsMinimized(false)}
          aria-label="Privacy Choices — restore cookie preferences banner"
          className={`fixed ${
            isWorkspaceRoute
              ? 'bottom-[138px] right-3 sm:bottom-[142px] sm:right-4'
              : 'bottom-3 right-3 sm:bottom-4 sm:right-4'
          } z-[85] inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/95 dark:bg-[#141418]/95 backdrop-blur-lg border border-neutral-300 dark:border-white/[0.14] shadow-lg text-[11px] font-semibold text-neutral-900 dark:text-white hover:border-[#C81E1E]/60 transition-all duration-150 cursor-pointer animate-fade-up`}
        >
          <Shield size={13} className="text-[#C81E1E] dark:text-[#F25447]" aria-hidden="true" />
          <span>Privacy Choices</span>
        </button>
      )}

      {isBannerVisible && !isCustomizeOpen && !isMinimized && (
        <aside
          ref={bannerRef}
          role="region"
          aria-label="Cookie and privacy consent banner"
          className={
            isWorkspaceRoute
              ? 'fixed bottom-[138px] sm:bottom-[142px] right-3 left-3 sm:left-auto sm:right-4 sm:w-[420px] max-w-[calc(100vw-1.5rem)] z-[85] rounded-2xl bg-white/[0.98] dark:bg-[#0E0E12]/[0.98] backdrop-blur-xl border border-neutral-200 dark:border-white/[0.12] p-3.5 shadow-2xl text-neutral-900 dark:text-white select-none animate-fade-up'
              : 'fixed bottom-0 left-0 right-0 z-[85] bg-white/[0.98] dark:bg-[#0D0D11]/[0.98] backdrop-blur-xl border-t border-neutral-200 dark:border-white/[0.12] shadow-[0_-10px_32px_rgba(0,0,0,0.16)] dark:shadow-[0_-10px_36px_rgba(0,0,0,0.65)] text-neutral-900 dark:text-white select-none animate-fade-up'
          }
        >
          <div
            className={
              isWorkspaceRoute
                ? 'space-y-2.5'
                : 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3'
            }
          >
            <div className="flex items-start gap-2.5 min-w-0 flex-1">
              <div className="w-7 h-7 rounded-lg bg-[#C81E1E]/10 dark:bg-[#F25447]/15 border border-[#C81E1E]/30 flex items-center justify-center text-[#C81E1E] dark:text-[#F25447] shrink-0 mt-0.5">
                <Shield size={14} aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <h2 className="text-xs font-semibold text-neutral-900 dark:text-white tracking-tight">
                    Privacy &amp; Cookie Preferences
                  </h2>
                  <span className="text-[10px] font-mono text-neutral-600 dark:text-neutral-400 leading-snug whitespace-normal break-words">
                    Policy v{CURRENT_POLICY_VERSION} · Optional cookies off by default
                  </span>
                </div>
                <p className="text-[11px] text-neutral-700 dark:text-neutral-300 leading-relaxed">
                  Necessary storage keeps sign-in, security, and your consent choice working. Optional Analytics, Advertising, and Personalization cookies remain off unless you accept them.{' '}
                  <Link
                    to="/privacy-policy"
                    className="font-semibold text-neutral-900 dark:text-white underline decoration-[#EB3B2D] underline-offset-4 hover:text-[#DC2626] dark:hover:text-[#EB3B2D] transition-colors whitespace-nowrap"
                  >
                    Privacy Policy
                  </Link>
                  {' · '}
                  <Link
                    to="/cookie-policy"
                    className="font-semibold text-neutral-900 dark:text-white underline decoration-[#EB3B2D] underline-offset-4 hover:text-[#DC2626] dark:hover:text-[#EB3B2D] transition-colors whitespace-nowrap"
                  >
                    Cookie Policy
                  </Link>
                  .
                </p>
              </div>
            </div>

            {/* Three equally prominent, accessible choices + compact minimize/dismiss controls */}
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleDecision('ACCEPT_ALL', 'Cookie Banner')}
                className="py-2 px-3 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-black hover:bg-neutral-800 dark:hover:bg-neutral-200 font-semibold text-[11px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] transition-colors cursor-pointer inline-flex items-center justify-center gap-1 whitespace-nowrap"
              >
                <Check size={12} />
                <span>Accept All</span>
              </button>
              <button
                type="button"
                onClick={() => handleDecision('REJECT_NON_ESSENTIAL', 'Cookie Banner')}
                className="py-2 px-3 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-black hover:bg-neutral-800 dark:hover:bg-neutral-200 font-semibold text-[11px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] transition-colors cursor-pointer inline-flex items-center justify-center gap-1 whitespace-nowrap"
              >
                <span>Reject All</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setModalSource('Cookie Banner');
                  setIsCustomizeOpen(true);
                }}
                className="py-2 px-3 rounded-xl bg-neutral-100 dark:bg-[#1a1a1f] hover:bg-neutral-200 dark:hover:bg-neutral-800 border border-neutral-300 dark:border-white/[0.16] text-neutral-900 dark:text-white font-semibold text-[11px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] transition-colors cursor-pointer inline-flex items-center justify-center gap-1 whitespace-nowrap"
                aria-label="Customize Preferences"
                title="Customize Preferences"
              >
                <Sliders size={11} className="text-[#EB3B2D]" />
                <span>Customize</span>
              </button>
              <div className="flex items-center gap-0.5 ml-0.5 pl-1.5 border-l border-neutral-200 dark:border-white/[0.1]">
                <button
                  type="button"
                  onClick={() => setIsMinimized(true)}
                  aria-label="Minimize cookie banner"
                  title="Minimize banner"
                  className="px-2 py-1.5 rounded-lg text-[10px] font-medium text-neutral-600 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-200/70 dark:hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] transition-colors cursor-pointer"
                >
                  Minimize
                </button>
                <button
                  type="button"
                  onClick={handleDismissWithoutConsent}
                  aria-label="Dismiss cookie notice without consenting"
                  title="Dismiss for this session without granting optional consent"
                  className="p-1.5 rounded-lg text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/70 dark:hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] transition-colors cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          </div>
        </aside>
      )}

      {/* Granular Privacy & Cookie Preferences Modal */}
      <Dialog
        isOpen={isCustomizeOpen}
        onClose={() => setIsCustomizeOpen(false)}
        title="Customize Cookie Preferences"
        description="Manage optional Analytics, Advertising, and Personalization cookies. Necessary cookies stay enabled for authentication, security, and saving your choice. Closing without saving does not grant consent."
        badge={`v${CURRENT_CONSENT_VERSION}`}
        maxWidth="lg"
        footer={
          <div className="w-full flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {hasExistingConsent && (
                <button
                  type="button"
                  onClick={() => handleDecision('WITHDRAW', modalSource)}
                  className="px-3.5 py-2 rounded-xl bg-red-50 dark:bg-[#171717] hover:bg-red-100 dark:hover:bg-red-950/40 border border-red-300 dark:border-white/[0.1] hover:border-[#EB3B2D]/50 text-xs font-medium text-red-700 dark:text-neutral-200 hover:text-red-800 dark:hover:text-[#EB3B2D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] transition-colors cursor-pointer inline-flex items-center gap-1.5"
                >
                  <RotateCcw size={12} />
                  <span>Withdraw Consent</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => handleDecision('REJECT_NON_ESSENTIAL', modalSource)}
                className="px-3.5 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-900 hover:bg-neutral-200 dark:hover:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-xs font-semibold text-neutral-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] transition-colors cursor-pointer"
              >
                Reject All
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleDecision('ACCEPT_ALL', modalSource)}
                className="px-3.5 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-900 hover:bg-neutral-200 dark:hover:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-xs font-semibold text-neutral-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] transition-colors cursor-pointer"
              >
                Accept All
              </button>
              <button
                type="button"
                onClick={() => handleDecision('CUSTOMIZE', modalSource)}
                className="px-4 py-2 rounded-xl bg-neutral-900 dark:bg-white hover:bg-neutral-800 dark:hover:bg-neutral-200 text-white dark:text-black text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] transition-colors cursor-pointer"
              >
                Save Preferences
              </button>
            </div>
          </div>
        }
      >
        <div className="space-y-3">
          {/* Category 1: Necessary cookies */}
          <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-[#090909] border border-neutral-200 dark:border-white/[0.08] flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-neutral-900 dark:text-white">
                  1. Necessary cookies
                </span>
                <span className="text-[10px] font-mono text-[#C81E1E] dark:text-[#F25447]">
                  · Always Enabled
                </span>
              </div>
              <p className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-1 leading-relaxed">
                Required for sign-in sessions, security protection, API rate-limiting, and storing your cookie consent choices (vizra_cookie_consent_v1). Maps to Google Consent Mode security_storage (granted).
              </p>
            </div>
            <input
              type="checkbox"
              checked
              disabled
              aria-label="Necessary cookies always enabled"
              className="mt-1 w-4 h-4 accent-[#DC2626] cursor-not-allowed opacity-70 shrink-0"
            />
          </div>

          {/* Category 2: Analytics cookies */}
          <label className="p-3.5 rounded-xl bg-neutral-50 dark:bg-[#090909] border border-neutral-200 dark:border-white/[0.08] flex items-start justify-between gap-4 cursor-pointer hover:border-neutral-300 dark:hover:border-white/[0.16] transition-colors">
            <div>
              <div className="text-xs font-semibold text-neutral-900 dark:text-white">
                2. Analytics cookies
              </div>
              <p className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-1 leading-relaxed">
                Controls Google Consent Mode v2 analytics_storage (GTM-PKHBJKZ2 / optional GA4) and Vercel Web Analytics (@vercel/analytics) to measure aggregate page views and site performance. Off by default.
              </p>
            </div>
            <input
              type="checkbox"
              checked={analyticsEnabled}
              onChange={(e) => setAnalyticsEnabled(e.target.checked)}
              aria-label="Enable optional Analytics cookies"
              className="mt-1 w-4 h-4 accent-[#DC2626] cursor-pointer shrink-0"
            />
          </label>

          {/* Category 3: Advertising cookies */}
          <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-[#090909] border border-neutral-200 dark:border-white/[0.08] space-y-3">
            <label className="flex items-start justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-xs font-semibold text-neutral-900 dark:text-white">
                  3. Advertising cookies
                </div>
                <p className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-1 leading-relaxed">
                  Controls Google Consent Mode v2 ad_storage and ad_user_data signals, and enables Google AdSense (ca-pub-2808034055890408) strictly on public editorial pages (/docs, /knowledge, /blog, /blog/*). Off by default. Manage Google settings at{' '}
                  <a
                    href="https://adssettings.google.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-neutral-900 dark:text-neutral-200 underline hover:text-[#DC2626] dark:hover:text-white"
                  >
                    Google Ad Settings
                  </a>
                  .
                </p>
              </div>
              <input
                type="checkbox"
                checked={advertisingEnabled}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setAdvertisingEnabled(checked);
                  if (!checked) setAdPersonalizationEnabled(false);
                }}
                aria-label="Enable optional Advertising cookies"
                className="mt-1 w-4 h-4 accent-[#DC2626] cursor-pointer shrink-0"
              />
            </label>
            <label className="pt-2.5 border-t border-neutral-200 dark:border-white/[0.06] flex items-start justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-[11px] font-semibold text-neutral-800 dark:text-neutral-200">
                  Ad Personalization (ad_personalization)
                </div>
                <p className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5 leading-relaxed">
                  Optional personalized ads on eligible editorial routes. Independent from workspace preferences and requires Advertising cookies above to be enabled. Off by default.
                </p>
              </div>
              <input
                type="checkbox"
                checked={advertisingEnabled && adPersonalizationEnabled}
                disabled={!advertisingEnabled}
                onChange={(e) => setAdPersonalizationEnabled(e.target.checked)}
                aria-label="Enable optional Ad Personalization"
                className="mt-1 w-4 h-4 accent-[#DC2626] cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 shrink-0"
              />
            </label>
          </div>

          {/* Category 4: Functional & Workspace Personalization cookies */}
          <label className="p-3.5 rounded-xl bg-neutral-50 dark:bg-[#090909] border border-neutral-200 dark:border-white/[0.08] flex items-start justify-between gap-4 cursor-pointer hover:border-neutral-300 dark:hover:border-white/[0.16] transition-colors">
            <div>
              <div className="text-xs font-semibold text-neutral-900 dark:text-white">
                4. Functional &amp; Personalization preferences
              </div>
              <p className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-1 leading-relaxed">
                Controls Google Consent Mode v2 functionality_storage and personalization_storage signals, plus optional workspace customization preferences (theme, audio cues, and Omnia response style). Never grants advertising or ad_personalization consent. Off by default.
              </p>
            </div>
            <input
              type="checkbox"
              checked={personalizationEnabled}
              onChange={(e) => setPersonalizationEnabled(e.target.checked)}
              aria-label="Enable optional Functional and Personalization preferences"
              className="mt-1 w-4 h-4 accent-[#DC2626] cursor-pointer shrink-0"
            />
          </label>

          {/* Transparent Regional CMP Scope Disclosure (no false legal claims) */}
          <div className="p-3 rounded-xl bg-amber-500/[0.06] border border-amber-500/25 text-[11px] text-neutral-700 dark:text-neutral-300 leading-relaxed">
            <strong className="text-neutral-900 dark:text-white">Regional Notice:</strong>{' '}
            This interface manages VIZRA&apos;s first-party Google Consent Mode v2 preferences and is <strong>not</strong> a Google-certified IAB TCF v2.2 CMP. Visitors in regions with stricter consent rules (including the EEA, UK, and Switzerland) have optional consent signals defaulted to denied until an explicit choice is saved.
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-600 dark:text-neutral-400">
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to="/privacy-policy"
                onClick={() => setIsCustomizeOpen(false)}
                className="hover:text-neutral-900 dark:hover:text-white underline underline-offset-4 transition-colors"
              >
                Privacy Policy
              </Link>
              <span>·</span>
              <Link
                to="/cookie-policy"
                onClick={() => setIsCustomizeOpen(false)}
                className="hover:text-neutral-900 dark:hover:text-white underline underline-offset-4 transition-colors"
              >
                Cookie Policy
              </Link>
              <span>·</span>
              <Link
                to="/advertising-disclosure"
                onClick={() => setIsCustomizeOpen(false)}
                className="hover:text-neutral-900 dark:hover:text-white underline underline-offset-4 transition-colors"
              >
                Advertising Disclosure
              </Link>
              <span>·</span>
              <Link
                to="/childrens-privacy"
                onClick={() => setIsCustomizeOpen(false)}
                className="hover:text-neutral-900 dark:hover:text-white underline underline-offset-4 transition-colors"
              >
                Children&apos;s Privacy
              </Link>
            </div>
            <span className="font-mono text-[10px]">
              Schema v{CURRENT_CONSENT_VERSION} · Policy v{CURRENT_POLICY_VERSION} · UI {CONSENT_INTERFACE_VERSION}
            </span>
          </div>
        </div>
      </Dialog>
    </>
  );
};
