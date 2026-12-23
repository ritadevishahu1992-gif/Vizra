/**
 * In-memory holder for an administrator passkey entered during a browser session.
 * Never persists the raw admin key in localStorage or sessionStorage.
 * Also purges any legacy `vizra_admin_key` entry left in sessionStorage.
 */

const LEGACY_ADMIN_SESSION_KEY = 'vizra_admin_key';

let inMemoryAdminKey: string | null = null;

function purgeLegacySessionStorageKey(): void {
  try {
    if (typeof window !== 'undefined' && typeof window.sessionStorage !== 'undefined') {
      window.sessionStorage.removeItem(LEGACY_ADMIN_SESSION_KEY);
    }
  } catch {
    // Ignore storage access errors in restricted contexts
  }
}

export function getInMemoryAdminKey(): string | null {
  purgeLegacySessionStorageKey();
  return inMemoryAdminKey;
}

export function setInMemoryAdminKey(key: string): void {
  const trimmed = typeof key === 'string' ? key.trim() : '';
  inMemoryAdminKey = trimmed || null;
  purgeLegacySessionStorageKey();
}

export function clearInMemoryAdminKey(): void {
  inMemoryAdminKey = null;
  purgeLegacySessionStorageKey();
}

export function hasInMemoryAdminKey(): boolean {
  return Boolean(getInMemoryAdminKey());
}
