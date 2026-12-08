import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  API_HEALTH_SIGNAL_EVENT,
  type ApiHealthSignalDetail,
} from '../utils/apiErrorHandler';

export type SystemStatusLevel = 'normal' | 'heavy_traffic' | 'limited_access';

export type AvailabilityState =
  | 'checking'
  | 'operational'
  | 'degraded'
  | 'unavailable'
  | 'offline'
  | 'maintenance'
  | 'preview';

export interface SystemStatusDetails {
  apiReachable: boolean;
  aiServiceReady: boolean;
  activeProviders: string[];
  activeRequests: number;
  maxConcurrent: number;
  queuedRequests: number;
  maxQueueSize: number;
  degradedModels: string[];
  backendP95LatencyMs: number | null;
  reason: string;
}

export interface SystemStatusContextValue {
  /** Legacy 3-tier status retained for backwards compatibility */
  level: SystemStatusLevel;
  /** Legacy label retained for backwards compatibility */
  label: 'Normal' | 'Heavy Traffic' | 'Limited Access';
  /** Canonical unified availability state across the entire VIZRA UI */
  availability: AvailabilityState;
  /** User-facing availability label (Checking | Operational | Degraded | Temporarily Unavailable | Offline | Maintenance | Preview) */
  availabilityLabel: string;
  /** Compact badge label for tight header spaces */
  shortLabel: string;
  latencyMs: number | null;
  lastCheckedAt: Date | null;
  isChecking: boolean;
  details: SystemStatusDetails;
  refresh: () => Promise<void>;
}

const POLL_INTERVAL_MS = 45_000;
const HEALTH_TIMEOUT_MS = 8_000;
const HEAVY_TRAFFIC_LATENCY_MS = 1_500;
const LIVE_SIGNAL_TTL_MS = 40_000;

interface ProviderHealthSnapshot {
  provider?: string;
  status?: 'healthy' | 'degraded' | 'unavailable' | 'unconfigured' | 'auth_error' | 'billing_error' | string;
  consecutiveFailures?: number;
}

interface HealthApiResponse {
  status?: string;
  serviceState?: SystemStatusLevel | 'maintenance' | 'preview';
  maintenance?: boolean;
  gateway?: {
    status?: string;
    reachable?: boolean;
  };
  aiEngine?: {
    status?: 'operational' | 'degraded' | 'unavailable';
    healthyProviders?: string[];
    degradedProviders?: string[];
    configuredProviders?: string[];
    hasAutomaticFailover?: boolean;
  };
  hasGemini?: boolean;
  hasGroq?: boolean;
  hasOpenRouter?: boolean;
  providers?: Record<string, ProviderHealthSnapshot>;
  reliability?: {
    activeAiRequests?: number;
    maxConcurrentAiRequests?: number;
    queuedAiRequests?: number;
    maxQueueSize?: number;
    avgQueueWaitMs?: number;
    avgResponseLatencyMs?: number;
    p95ResponseLatencyMs?: number;
    modelHealth?: Record<string, { degraded?: boolean; consecutiveFailures?: number }>;
  };
}

export const STATUS_LABELS: Record<
  SystemStatusLevel,
  'Normal' | 'Heavy Traffic' | 'Limited Access'
> = {
  normal: 'Normal',
  heavy_traffic: 'Heavy Traffic',
  limited_access: 'Limited Access',
};

export const AVAILABILITY_LABELS: Record<AvailabilityState, string> = {
  checking: 'Checking',
  operational: 'Operational',
  degraded: 'Degraded',
  unavailable: 'Temporarily Unavailable',
  offline: 'Offline',
  maintenance: 'Maintenance',
  preview: 'Preview',
};

export const AVAILABILITY_SHORT_LABELS: Record<AvailabilityState, string> = {
  checking: 'Checking',
  operational: 'Operational',
  degraded: 'Degraded',
  unavailable: 'Unavailable',
  offline: 'Offline',
  maintenance: 'Maintenance',
  preview: 'Preview',
};

function availabilityToLegacyLevel(state: AvailabilityState): SystemStatusLevel {
  if (state === 'operational' || state === 'preview' || state === 'checking') return 'normal';
  if (state === 'degraded') return 'heavy_traffic';
  return 'limited_access';
}

const DEFAULT_DETAILS: SystemStatusDetails = {
  apiReachable: true,
  aiServiceReady: true,
  activeProviders: [],
  activeRequests: 0,
  maxConcurrent: 6,
  queuedRequests: 0,
  maxQueueSize: 24,
  degradedModels: [],
  backendP95LatencyMs: null,
  reason: 'Verifying VIZRA API gateway and Omnia AI service health...',
};

const SystemStatusContext = createContext<SystemStatusContextValue | null>(null);

export const SystemStatusProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const initialOffline =
    typeof navigator !== 'undefined' && navigator.onLine === false;

  const [availability, setAvailability] = useState<AvailabilityState>(
    initialOffline ? 'offline' : 'checking'
  );
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<Date | null>(null);
  const [isChecking, setIsChecking] = useState<boolean>(!initialOffline);
  const [details, setDetails] = useState<SystemStatusDetails>(
    initialOffline
      ? {
          ...DEFAULT_DETAILS,
          apiReachable: false,
          aiServiceReady: false,
          reason:
            'Your browser appears offline. Static pages remain readable, and Omnia AI will resume once reconnected.',
        }
      : DEFAULT_DETAILS
  );

  const inFlightRef = useRef<boolean>(false);
  const lastCheckTsRef = useRef<number>(0);
  const recentSignalRef = useRef<ApiHealthSignalDetail | null>(null);
  const recoveryTimerRef = useRef<number | null>(null);
  const hasSucceededOnceRef = useRef<boolean>(false);
  const mountedRef = useRef<boolean>(true);

  const checkHealth = useCallback(async (isRetryAttempt = false) => {
    if (inFlightRef.current && !isRetryAttempt) return;
    inFlightRef.current = true;
    if (mountedRef.current) {
      setIsChecking(true);
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      inFlightRef.current = false;
      lastCheckTsRef.current = Date.now();
      if (mountedRef.current) {
        setAvailability('offline');
        setLatencyMs(null);
        setLastCheckedAt(new Date());
        setDetails({
          ...DEFAULT_DETAILS,
          apiReachable: false,
          aiServiceReady: false,
          reason:
            'Your browser appears offline. Static pages remain readable, and Omnia AI will resume once reconnected.',
        });
        setIsChecking(false);
      }
      return;
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), HEALTH_TIMEOUT_MS);
    const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();

    try {
      const response = await fetch(`/api/health?t=${Date.now()}`, {
        method: 'GET',
        cache: 'no-store',
        headers: {
          Accept: 'application/json',
        },
        signal: controller.signal,
      });

      const elapsedMs = Math.max(
        1,
        Math.round(
          (typeof performance !== 'undefined' ? performance.now() : Date.now()) - startTime
        )
      );

      window.clearTimeout(timeoutId);

      if (!response.ok) {
        const nextState: AvailabilityState =
          response.status === 503
            ? 'maintenance'
            : response.status === 429
            ? 'degraded'
            : 'unavailable';
        if (mountedRef.current) {
          setAvailability(nextState);
          setLatencyMs(elapsedMs);
          setLastCheckedAt(new Date());
          setDetails({
            ...DEFAULT_DETAILS,
            apiReachable: response.status === 429,
            aiServiceReady: response.status === 429,
            reason:
              response.status === 429
                ? 'Elevated request volume detected. Responses may take slightly longer than usual.'
                : response.status === 503
                ? 'VIZRA services are undergoing maintenance or restarting. Please check back shortly.'
                : 'Unable to verify live AI service health right now. Core studio pages remain accessible.',
          });
        }
        return;
      }

      const data = (await response.json()) as HealthApiResponse;
      hasSucceededOnceRef.current = true;
      const rel = data.reliability || {};
      const activeRequests = Number(rel.activeAiRequests ?? 0);
      const maxConcurrent = Number(rel.maxConcurrentAiRequests ?? 6);
      const queuedRequests = Number(rel.queuedAiRequests ?? 0);
      const maxQueueSize = Number(rel.maxQueueSize ?? 24);
      const avgQueueWaitMs = Number(rel.avgQueueWaitMs ?? 0);
      const backendP95LatencyMs =
        typeof rel.p95ResponseLatencyMs === 'number' && rel.p95ResponseLatencyMs > 0
          ? rel.p95ResponseLatencyMs
          : null;

      const modelHealthMap = rel.modelHealth || {};
      const modelNames = Object.keys(modelHealthMap);
      const degradedModels = modelNames.filter((name) => Boolean(modelHealthMap[name]?.degraded));
      const allModelsDegraded =
        modelNames.length > 0 && degradedModels.length === modelNames.length;

      const activeProviders: string[] = [];
      if (data.hasGemini) activeProviders.push('Gemini');
      if (data.hasGroq) activeProviders.push('Groq');
      if (data.hasOpenRouter) activeProviders.push('OpenRouter');

      const hasExplicitProviderFlags =
        data.hasGemini !== undefined ||
        data.hasGroq !== undefined ||
        data.hasOpenRouter !== undefined;

      const providerEntries = data.providers ? Object.values(data.providers) : [];
      const configuredProviderEntries = providerEntries.filter(
        (p) => p.status && p.status !== 'unconfigured'
      );
      const healthyProviderEntries = configuredProviderEntries.filter(
        (p) => p.status === 'healthy'
      );
      const usableProviderEntries = configuredProviderEntries.filter(
        (p) => p.status === 'healthy' || p.status === 'degraded'
      );

      const hasHealthyProvider =
        data.aiEngine?.healthyProviders
          ? data.aiEngine.healthyProviders.length > 0
          : configuredProviderEntries.length > 0
          ? healthyProviderEntries.length > 0
          : activeProviders.length > 0;

      const hasUsableProvider =
        configuredProviderEntries.length > 0
          ? usableProviderEntries.length > 0
          : hasHealthyProvider;

      const aiServiceReady = hasExplicitProviderFlags
        ? activeProviders.length > 0 && hasUsableProvider
        : data.status === 'ok';

      const someProvidersDegraded =
        configuredProviderEntries.some(
          (p) =>
            p.status === 'degraded' ||
            p.status === 'auth_error' ||
            p.status === 'billing_error'
        ) || (data.aiEngine?.degradedProviders?.length ?? 0) > 0;

      const queueSaturated = maxQueueSize > 0 && queuedRequests >= maxQueueSize;
      const highConcurrency =
        maxConcurrent > 0 && activeRequests >= Math.max(1, Math.ceil(maxConcurrent * 0.7));

      const signal = recentSignalRef.current;
      const signalActive =
        signal !== null && Date.now() - signal.timestamp < LIVE_SIGNAL_TTL_MS;

      let computedState: AvailabilityState = 'operational';
      let reason = 'All core VIZRA services and Omnia AI are operating normally.';

      if (data.maintenance || data.serviceState === 'maintenance') {
        computedState = 'maintenance';
        reason = 'VIZRA AI services are currently in scheduled maintenance.';
      } else if (data.serviceState === 'preview') {
        computedState = 'preview';
        reason = 'Running in Preview mode. Core creative tools are available to explore.';
      } else if (
        data.status !== 'ok' ||
        !aiServiceReady ||
        data.serviceState === 'limited_access' ||
        (allModelsDegraded && !hasHealthyProvider) ||
        queueSaturated
      ) {
        computedState = 'unavailable';
        if (!aiServiceReady) {
          reason =
            'Omnia AI is temporarily unavailable. Static studio tools, guides, and documentation remain accessible.';
        } else if (allModelsDegraded) {
          reason =
            'AI model providers are currently experiencing an interruption. Please try again shortly.';
        } else if (queueSaturated) {
          reason = 'Request capacity is currently full. New AI requests may be delayed.';
        } else {
          reason = 'Omnia AI is temporarily unavailable. Please try again in a moment.';
        }
      } else if (
        data.serviceState === 'heavy_traffic' ||
        elapsedMs >= HEAVY_TRAFFIC_LATENCY_MS ||
        queuedRequests > 0 ||
        highConcurrency ||
        degradedModels.length > 0 ||
        someProvidersDegraded ||
        avgQueueWaitMs >= 1500
      ) {
        computedState = 'degraded';
        if (queuedRequests > 0) {
          reason = `Handling elevated traffic (${queuedRequests} queued). Responses may take slightly longer.`;
        } else if (degradedModels.length > 0 || someProvidersDegraded) {
          reason = 'One or more AI routes are under load; automatic fallback routing is active.';
        } else if (elapsedMs >= HEAVY_TRAFFIC_LATENCY_MS) {
          reason = `Elevated response latency (${elapsedMs} ms). Omnia remains available.`;
        } else {
          reason = 'High concurrent demand detected across Omnia AI services.';
        }
      } else if (signalActive && signal && signal.kind !== 'ok') {
        computedState = signal.kind === 'limited_access' && !hasHealthyProvider ? 'unavailable' : 'degraded';
        reason =
          computedState === 'unavailable'
            ? 'A recent AI request encountered a temporary service interruption.'
            : 'A recent AI request encountered elevated load. Automatic retries are active.';
      }

      if (mountedRef.current) {
        setAvailability(computedState);
        setLatencyMs(elapsedMs);
        setLastCheckedAt(new Date());
        setDetails({
          apiReachable: data.gateway?.reachable ?? true,
          aiServiceReady,
          activeProviders,
          activeRequests,
          maxConcurrent,
          queuedRequests,
          maxQueueSize,
          degradedModels,
          backendP95LatencyMs,
          reason,
        });
      }
    } catch {
      window.clearTimeout(timeoutId);
      // Avoid flashing false "Temporarily Unavailable" during initial cold-start timeout
      if (!hasSucceededOnceRef.current && !isRetryAttempt && mountedRef.current) {
        await new Promise((resolve) => window.setTimeout(resolve, 1_200));
        if (mountedRef.current) {
          inFlightRef.current = false;
          await checkHealth(true);
          return;
        }
      }
      if (mountedRef.current) {
        const isOfflineNow =
          typeof navigator !== 'undefined' && navigator.onLine === false;
        setAvailability(isOfflineNow ? 'offline' : 'unavailable');
        setLatencyMs(null);
        setLastCheckedAt(new Date());
        setDetails({
          ...DEFAULT_DETAILS,
          apiReachable: false,
          aiServiceReady: false,
          reason: isOfflineNow
            ? 'Your browser appears offline. Static pages remain readable, and Omnia AI will resume once reconnected.'
            : 'Unable to reach the VIZRA API gateway right now. Documentation and local tools remain accessible.',
        });
      }
    } finally {
      inFlightRef.current = false;
      lastCheckTsRef.current = Date.now();
      if (mountedRef.current) {
        setIsChecking(false);
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    const path = typeof window !== 'undefined' ? window.location.pathname : '/';
    const isWorkspacePath =
      path.startsWith('/ai') || path.startsWith('/workspace') || path.startsWith('/studio');

    let initialTimer: number | null = null;
    let initialIdleId: number | null = null;
    const idleWin =
      typeof window !== 'undefined'
        ? (window as Window & {
            requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
          })
        : null;

    const scheduleDeferredHealthCheck = () => {
      if (!mountedRef.current) return;
      if (idleWin && typeof idleWin.requestIdleCallback === 'function') {
        initialIdleId = idleWin.requestIdleCallback(
          () => {
            if (mountedRef.current) void checkHealth();
          },
          { timeout: 2500 }
        );
      } else if (typeof window !== 'undefined') {
        initialTimer = window.setTimeout(() => {
          if (mountedRef.current) void checkHealth();
        }, 1500);
      }
    };

    let boundLoadListener = false;
    if (isWorkspacePath) {
      void checkHealth();
    } else if (typeof document !== 'undefined' && document.readyState === 'complete') {
      scheduleDeferredHealthCheck();
    } else if (typeof window !== 'undefined') {
      boundLoadListener = true;
      window.addEventListener('load', scheduleDeferredHealthCheck, { once: true });
    }

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void checkHealth();
      }
    }, POLL_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (
        document.visibilityState === 'visible' &&
        Date.now() - lastCheckTsRef.current >= 15_000
      ) {
        void checkHealth();
      }
    };

    const handleOnline = () => {
      if (mountedRef.current) {
        setAvailability('checking');
      }
      void checkHealth();
    };

    const handleOffline = () => {
      setAvailability('offline');
      setLatencyMs(null);
      setLastCheckedAt(new Date());
      setDetails({
        ...DEFAULT_DETAILS,
        apiReachable: false,
        aiServiceReady: false,
        reason:
          'Your browser appears offline. Static pages remain readable, and Omnia AI will resume once reconnected.',
      });
    };

    const handleApiSignal = (event: Event) => {
      const customEvent = event as CustomEvent<ApiHealthSignalDetail>;
      const detail = customEvent.detail;
      if (!detail) return;
      recentSignalRef.current = detail;

      if (detail.kind === 'limited_access') {
        setAvailability((prev) => (prev === 'offline' ? 'offline' : 'degraded'));
        setDetails((prev) => ({
          ...prev,
          reason: 'A live AI request encountered an interruption. Verifying service availability...',
        }));
      } else if (detail.kind === 'heavy_traffic') {
        setAvailability((prev) =>
          prev === 'unavailable' || prev === 'offline' ? prev : 'degraded'
        );
        setDetails((prev) => ({
          ...prev,
          reason: 'Elevated traffic detected on recent requests. Automatic retries are active.',
        }));
      } else if (detail.kind === 'ok') {
        recentSignalRef.current = null;
        setAvailability((prev) => (prev === 'degraded' || prev === 'unavailable' ? 'operational' : prev));
        setDetails((prev) => ({
          ...prev,
          apiReachable: true,
          aiServiceReady: true,
          reason: 'All core VIZRA services and Omnia AI are operating normally.',
        }));
      }

      if (detail.kind !== 'ok') {
        if (recoveryTimerRef.current !== null) {
          window.clearTimeout(recoveryTimerRef.current);
        }
        recoveryTimerRef.current = window.setTimeout(() => {
          recoveryTimerRef.current = null;
          void checkHealth();
        }, 4_000);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener(API_HEALTH_SIGNAL_EVENT, handleApiSignal);

    return () => {
      mountedRef.current = false;
      if (boundLoadListener && typeof window !== 'undefined') {
        window.removeEventListener('load', scheduleDeferredHealthCheck);
      }
      if (initialTimer !== null) {
        window.clearTimeout(initialTimer);
      }
      if (
        initialIdleId !== null &&
        typeof window !== 'undefined' &&
        'cancelIdleCallback' in window
      ) {
        (
          window as Window & { cancelIdleCallback: (id: number) => void }
        ).cancelIdleCallback(initialIdleId);
      }
      window.clearInterval(intervalId);
      if (recoveryTimerRef.current !== null) {
        window.clearTimeout(recoveryTimerRef.current);
      }
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener(API_HEALTH_SIGNAL_EVENT, handleApiSignal);
    };
  }, [checkHealth]);

  const legacyLevel = availabilityToLegacyLevel(availability);
  const manualRefresh = useCallback(() => checkHealth(false), [checkHealth]);

  const value = useMemo<SystemStatusContextValue>(
    () => ({
      level: legacyLevel,
      label: STATUS_LABELS[legacyLevel],
      availability,
      availabilityLabel: AVAILABILITY_LABELS[availability],
      shortLabel: AVAILABILITY_SHORT_LABELS[availability],
      latencyMs,
      lastCheckedAt,
      isChecking,
      details,
      refresh: manualRefresh,
    }),
    [legacyLevel, availability, latencyMs, lastCheckedAt, isChecking, details, manualRefresh]
  );

  return (
    <SystemStatusContext.Provider value={value}>
      {children}
    </SystemStatusContext.Provider>
  );
};

export function useSystemStatus(): SystemStatusContextValue {
  const ctx = useContext(SystemStatusContext);
  if (!ctx) {
    return {
      level: 'normal',
      label: 'Normal',
      availability: 'operational',
      availabilityLabel: 'Operational',
      shortLabel: 'Operational',
      latencyMs: null,
      lastCheckedAt: null,
      isChecking: false,
      details: DEFAULT_DETAILS,
      refresh: async () => {},
    };
  }
  return ctx;
}
