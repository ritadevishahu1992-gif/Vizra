import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initFrontendMonitoring } from './lib/monitoring';
import { preloadInitialRoute } from './routes/preloadInitialRoute';

function cleanupLegacyServiceWorkers(): void {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
  try {
    if ('serviceWorker' in navigator && typeof navigator.serviceWorker.getRegistrations === 'function') {
      void navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => {
          registrations.forEach((registration) => {
            void registration.unregister().catch(() => {});
          });
        })
        .catch(() => {});
    }
    if ('caches' in window && typeof window.caches?.keys === 'function') {
      void window.caches
        .keys()
        .then((keys) => {
          keys.forEach((key) => {
            void window.caches.delete(key).catch(() => {});
          });
        })
        .catch(() => {});
    }
  } catch {
    // Non-fatal in restricted browser environments
  }
}

function scheduleIdleTask(task: () => void, timeoutMs = 1500): void {
  if (typeof window === 'undefined') return;
  const ric = (
    window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    }
  ).requestIdleCallback;
  if (typeof ric === 'function') {
    ric(task, { timeout: timeoutMs });
  } else {
    window.setTimeout(task, 200);
  }
}

async function mountApp(): Promise<void> {
  const initialPath = typeof window !== 'undefined' ? window.location.pathname : '/';
  await preloadInitialRoute(initialPath);

  const rootEl = document.getElementById('root');
  if (!rootEl) return;

  createRoot(rootEl).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );

  // Defer non-critical housekeeping off the initial hydration critical path
  scheduleIdleTask(() => {
    cleanupLegacyServiceWorkers();
    initFrontendMonitoring();
  });
}

void mountApp();
