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
  | 'operational'
  | 'degraded'
  | 'unavailable'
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
  /** User-facing availability label (Operational | Degraded | Temporarily Unavailable | Maintenance | Preview) */
  availabilityLabel: string;
  /** Compact badge label for tight header spaces */
  shortLabel: string;
  latencyMs: number | null;
  lastCheckedAt: Date | null;
  isChecking: boolean;
  details: SystemStatusDetails;
  refresh: () => Promise<void>;
}

const POLL_INTERVAL_MS = 30_000;
const HEALTH_TIMEOUT_MS = 5_000;
const HEAVY_TRAFFIC_LATENCY_MS = 600;
const LIMITED_ACCESS_LATENCY_MS = 2_500;
const LIVE_SIGNAL_TTL_MS = 40_000;

interface ProviderHealthSnapshot {
  provider?: string;
  status?: 'healthy' | 'degraded' | 'unavailable' | string;
  consecutiveFailures?: number;
}

interface HealthApiResponse {
  status?: string;
  serviceState?: SystemStatusLevel | 'maintenance' | 'preview';
  maintenance?: boolean;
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
  operational: 'Operational',
  degraded: 'Degraded',
  unavailable: 'Temporarily Unavailable',
  maintenance: 'Maintenance',
  preview: 'Preview',
};

export const AVAILABILITY_SHORT_LABELS: Record<AvailabilityState, string> = {
  operational: 'Operational',
  degraded: 'Degraded',
  unavailable: 'Unavailable',
  maintenance: 'Maintenance',
  preview: 'Preview',
};

function availabilityToLegacyLevel(state: AvailabilityState): SystemStatusLevel {
  if (state === 'operational' || state === 'preview') return 'normal';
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
  reason: 'All core VIZRA services and Omnia AI are operating normally.',
};

const SystemStatusContext = createContext<SystemStatusContextValue | null>(null);

export const SystemStatusProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [availability, setAvailability] = useState<AvailabilityState>('operational');
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<Date | null>(null);
  const [isChecking, setIsChecking] = useState<boolean>(false);
  const [details, setDetails] = useState<SystemStatusDetails>(DEFAULT_DETAILS);

  const inFlightRef = useRef<boolean>(false);
  const lastCheckTsRef = useRef<number>(0);
  const recentSignalRef = useRef<ApiHealthSignalDetail | null>(null);
  const recoveryTimerRef = useRef<number | null>(null);
  const mountedRef = useRef<boolean>(true);

  const checkHealth = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    if (mountedRef.current) {
      setIsChecking(true);
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      inFlightRef.current = false;
      lastCheckTsRef.current = Date.now();
      if (mountedRef.current) {
        setAvailability('unavailable');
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
      const hasAnyHealthyProvider =
        providerEntries.length > 0
          ? providerEntries.some((p) => p.status !== 'unavailable')
          : true;

      const aiServiceReady = hasExplicitProviderFlags
        ? activeProviders.length > 0 && hasAnyHealthyProvider
        : data.status === 'ok';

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
        allModelsDegraded ||
        queueSaturated ||
        elapsedMs >= LIMITED_ACCESS_LATENCY_MS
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
        } else if (elapsedMs >= LIMITED_ACCESS_LATENCY_MS) {
          reason = `High response latency detected (${elapsedMs} ms). AI responses may be intermittent.`;
        } else {
          reason = 'Omnia AI is temporarily unavailable. Please try again in a moment.';
        }
      } else if (
        data.serviceState === 'heavy_traffic' ||
        elapsedMs >= HEAVY_TRAFFIC_LATENCY_MS ||
        queuedRequests > 0 ||
        highConcurrency ||
        degradedModels.length > 0 ||
        avgQueueWaitMs >= 1500
      ) {
        computedState = 'degraded';
        if (queuedRequests > 0) {
          reason = `Handling elevated traffic (${queuedRequests} queued). Responses may take slightly longer.`;
        } else if (degradedModels.length > 0) {
          reason = 'Some models are under load; automatic fallback routing is active.';
        } else if (elapsedMs >= HEAVY_TRAFFIC_LATENCY_MS) {
          reason = `Elevated response latency (${elapsedMs} ms). Omnia remains available.`;
        } else {
          reason = 'High concurrent demand detected across Omnia AI services.';
        }
      } else if (signalActive && signal && signal.kind !== 'ok') {
        computedState = signal.kind === 'limited_access' ? 'unavailable' : 'degraded';
        reason =
          signal.kind === 'limited_access'
            ? 'A recent AI request encountered a temporary service interruption.'
            : 'A recent AI request encountered elevated load. Automatic retries are active.';
      }

      if (mountedRef.current) {
        setAvailability(computedState);
        setLatencyMs(elapsedMs);
        setLastCheckedAt(new Date());
        setDetails({
          apiReachable: true,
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
      if (mountedRef.current) {
        setAvailability('unavailable');
        setLatencyMs(null);
        setLastCheckedAt(new Date());
        setDetails({
          ...DEFAULT_DETAILS,
          apiReachable: false,
          aiServiceReady: false,
          reason:
            'Unable to reach the VIZRA API gateway right now. Documentation and local tools remain accessible.',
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
    void checkHealth();

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void checkHealth();
      }
    }, POLL_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (
        document.visibilityState === 'visible' &&
        Date.now() - lastCheckTsRef.current >= 10_000
      ) {
        void checkHealth();
      }
    };

    const handleOnline = () => {
      void checkHealth();
    };

    const handleOffline = () => {
      setAvailability('unavailable');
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
        setAvailability('unavailable');
        setDetails((prev) => ({
          ...prev,
          reason: 'Temporary service interruption detected on a live AI request.',
        }));
      } else if (detail.kind === 'heavy_traffic') {
        setAvailability((prev) => (prev === 'unavailable' ? prev : 'degraded'));
        setDetails((prev) => ({
          ...prev,
          reason: 'Elevated traffic detected on recent requests. Automatic retries are active.',
        }));
      } else if (detail.kind === 'ok') {
        recentSignalRef.current = null;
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
      refresh: checkHealth,
    }),
    [legacyLevel, availability, latencyMs, lastCheckedAt, isChecking, details, checkHealth]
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
