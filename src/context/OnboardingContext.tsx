import React, { createContext, useCallback, useContext, useState } from 'react';
import { trackConversionEvent } from '../services/conversionTracking';

const STORAGE_KEY = 'vizra_beginner_onboarding_v1';

export type OnboardingStatus = 'new' | 'completed' | 'skipped';

interface StoredOnboardingState {
  status: OnboardingStatus;
  lastGoal?: string;
  updatedAt: number;
}

interface OnboardingContextValue {
  isOpen: boolean;
  status: OnboardingStatus;
  isFirstVisitPromptVisible: boolean;
  openOnboarding: (source?: string) => void;
  closeOnboarding: () => void;
  skipOnboarding: (step: number, source?: string) => void;
  dismissInlinePrompt: () => void;
  completeOnboarding: (goal: string) => void;
}

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

function readStoredState(): StoredOnboardingState {
  if (typeof window === 'undefined') {
    return { status: 'new', updatedAt: 0 };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { status: 'new', updatedAt: 0 };
    const parsed = JSON.parse(raw) as Partial<StoredOnboardingState>;
    if (
      parsed.status === 'completed' ||
      parsed.status === 'skipped' ||
      parsed.status === 'new'
    ) {
      return {
        status: parsed.status,
        lastGoal: parsed.lastGoal,
        updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
      };
    }
  } catch {
    // Ignore storage parse/access errors
  }
  return { status: 'new', updatedAt: 0 };
}

function writeStoredState(next: StoredOnboardingState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota/privacy restrictions
  }
}

export const OnboardingProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [stored, setStored] = useState<StoredOnboardingState>(() => readStoredState());
  const [isOpen, setIsOpen] = useState(false);

  const openOnboarding = useCallback(
    (source = 'manual') => {
      const isRevisit = stored.status !== 'new';
      trackConversionEvent(isRevisit ? 'onboarding_revisited' : 'onboarding_started', {
        source,
        isFirstVisit: !isRevisit,
      });
      setIsOpen(true);
    },
    [stored.status]
  );

  const closeOnboarding = useCallback(() => {
    setIsOpen(false);
  }, []);

  const skipOnboarding = useCallback((step: number, source = 'modal') => {
    const next: StoredOnboardingState = {
      status: 'skipped',
      updatedAt: Date.now(),
    };
    writeStoredState(next);
    setStored(next);
    setIsOpen(false);
    trackConversionEvent('onboarding_skipped', { step, source });
  }, []);

  const dismissInlinePrompt = useCallback(() => {
    const next: StoredOnboardingState = {
      status: 'skipped',
      updatedAt: Date.now(),
    };
    writeStoredState(next);
    setStored(next);
    trackConversionEvent('onboarding_skipped', { step: 0, source: 'inline_welcome' });
  }, []);

  const completeOnboarding = useCallback((goal: string) => {
    const next: StoredOnboardingState = {
      status: 'completed',
      lastGoal: goal,
      updatedAt: Date.now(),
    };
    writeStoredState(next);
    setStored(next);
    setIsOpen(false);
    trackConversionEvent('onboarding_completed', { goal });
  }, []);

  return (
    <OnboardingContext.Provider
      value={{
        isOpen,
        status: stored.status,
        isFirstVisitPromptVisible: stored.status === 'new',
        openOnboarding,
        closeOnboarding,
        skipOnboarding,
        dismissInlinePrompt,
        completeOnboarding,
      }}
    >
      {children}
    </OnboardingContext.Provider>
  );
};

export function useOnboarding(): OnboardingContextValue {
  const ctx = useContext(OnboardingContext);
  if (!ctx) {
    throw new Error('useOnboarding must be used inside OnboardingProvider');
  }
  return ctx;
}
