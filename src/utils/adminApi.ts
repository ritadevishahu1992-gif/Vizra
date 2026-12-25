import { getActiveSupabaseAccessToken } from '../lib/supabase';
import { getInMemoryAdminKey } from './adminSession';

export type AdminRole =
  | 'super_admin'
  | 'admin'
  | 'moderator'
  | 'analyst'
  | 'support';

export interface AdminSessionUser {
  id: string;
  email: string;
  displayName: string;
  role: AdminRole;
  authMethod: 'supabase_allowlist' | 'admin_api_key';
  permissions: string[];
  sessionExpiresAt: string;
  mfaConfigured: boolean;
}

export class AdminApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code = 'ADMIN_API_ERROR') {
    super(message);
    this.name = 'AdminApiError';
    this.status = status;
    this.code = code;
  }
}

export async function buildAdminAuthHeaders(
  includeJson = false,
  overrideAdminKey?: string
): Promise<HeadersInit> {
  const headers: Record<string, string> = {};
  if (includeJson) {
    headers['Content-Type'] = 'application/json';
  }

  const key = (overrideAdminKey ?? getInMemoryAdminKey() ?? '').trim();
  if (key) {
    headers['X-Admin-Key'] = key;
  } else {
    const token = await getActiveSupabaseAccessToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }

  return headers;
}

export async function adminFetch<T = unknown>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
    body?: unknown;
    adminKeyOverride?: string;
    signal?: AbortSignal;
  } = {}
): Promise<T> {
  const method = options.method || 'GET';
  const hasBody = options.body !== undefined && method !== 'GET';
  const headers = await buildAdminAuthHeaders(hasBody, options.adminKeyOverride);

  const res = await fetch(path, {
    method,
    headers,
    body: hasBody ? JSON.stringify(options.body) : undefined,
    credentials: 'same-origin',
    signal: options.signal,
  });

  let payload: any = null;
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    payload = await res.json().catch(() => null);
  } else {
    const text = await res.text().catch(() => '');
    payload = text ? { message: text } : null;
  }

  if (!res.ok) {
    const errMsg =
      payload?.error?.message ||
      payload?.message ||
      (res.status === 401
        ? 'Administrator authentication required.'
        : res.status === 403
          ? 'You do not have permission to perform this action.'
          : res.status === 429
            ? 'Too many requests. Please wait and try again.'
            : `Request failed with status ${res.status}.`);
    const errCode = payload?.error?.code || `HTTP_${res.status}`;
    throw new AdminApiError(errMsg, res.status, errCode);
  }

  return payload as T;
}

export function hasAdminPermission(
  session: AdminSessionUser | null | undefined,
  permission: string
): boolean {
  if (!session) return false;
  if (session.role === 'super_admin') return true;
  return session.permissions.includes(permission);
}

export function formatAdminRoleLabel(role: AdminRole | string): string {
  switch (role) {
    case 'super_admin':
      return 'Super Admin';
    case 'admin':
      return 'Administrator';
    case 'moderator':
      return 'Moderator';
    case 'analyst':
      return 'Analyst';
    case 'support':
      return 'Support';
    default:
      return role;
  }
}

export function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '—';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return new Date(ts).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatCompactNumber(val: number | null | undefined): string {
  if (typeof val !== 'number' || !Number.isFinite(val)) return '—';
  if (Math.abs(val) >= 1_000_000) return `${(val / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (Math.abs(val) >= 10_000) return `${(val / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return val.toLocaleString('en-US');
}

export function formatUptimeDuration(seconds: number | null | undefined): string {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0) return '—';
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  if (mins > 0) return `${mins}m`;
  return `${Math.floor(seconds)}s`;
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) before CSV export.
 */
function sanitizeCsvCell(raw: unknown): string {
  const str = String(raw ?? '').replace(/\r?\n/g, ' ').trim();
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function downloadCsvFile(
  filename: string,
  headers: string[],
  rows: Array<Array<unknown>>
): void {
  const lines = [
    headers.map(sanitizeCsvCell).join(','),
    ...rows.map((r) => r.map(sanitizeCsvCell).join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
