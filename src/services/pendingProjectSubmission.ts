import type { Project } from '../types/ai';

export const PENDING_PROJECT_SUBMISSION_KEY = 'vizra_pending_project_submission_v1';
const GUEST_CLIENT_ID_KEY = 'vizra_guest_client_id_v1';

export interface PendingProjectSubmissionDraft {
  sourceProjectId?: string;
  title: string;
  category: Project['category'];
  description: string;
  notes?: string;
  returnPath?: string;
  savedAt: number;
}

/**
 * Generates or retrieves an opaque per-tab guest session identifier used for
 * server-side guest rate limiting and session continuity. Never contains PII
 * or authentication tokens.
 */
export function getOrCreateGuestClientId(): string {
  if (typeof window === 'undefined') return 'guest-ssr';
  try {
    const existing = window.sessionStorage.getItem(GUEST_CLIENT_ID_KEY);
    if (existing && /^gst_[a-zA-Z0-9_-]{12,64}$/.test(existing)) {
      return existing;
    }
    const bytes = new Uint8Array(16);
    if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
      window.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i += 1) {
        bytes[i] = Math.floor(Math.random() * 256);
      }
    }
    const id = `gst_${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
    window.sessionStorage.setItem(GUEST_CLIENT_ID_KEY, id);
    return id;
  } catch {
    return `gst_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function savePendingProjectSubmission(
  draft: Omit<PendingProjectSubmissionDraft, 'savedAt'>
): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: PendingProjectSubmissionDraft = {
      sourceProjectId: draft.sourceProjectId?.slice(0, 128),
      title: draft.title.slice(0, 160),
      category: draft.category,
      description: draft.description.slice(0, 4000),
      notes: draft.notes ? draft.notes.slice(0, 4000) : undefined,
      returnPath: draft.returnPath || '/ai',
      savedAt: Date.now(),
    };
    window.sessionStorage.setItem(PENDING_PROJECT_SUBMISSION_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}

export function loadPendingProjectSubmission(): PendingProjectSubmissionDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(PENDING_PROJECT_SUBMISSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingProjectSubmissionDraft>;
    if (!parsed || typeof parsed.title !== 'string' || typeof parsed.description !== 'string') {
      return null;
    }
    // Expire abandoned drafts after 2 hours
    if (typeof parsed.savedAt === 'number' && Date.now() - parsed.savedAt > 2 * 60 * 60 * 1000) {
      window.sessionStorage.removeItem(PENDING_PROJECT_SUBMISSION_KEY);
      return null;
    }
    return {
      sourceProjectId: typeof parsed.sourceProjectId === 'string' ? parsed.sourceProjectId : undefined,
      title: parsed.title,
      category: (parsed.category as Project['category']) || 'video',
      description: parsed.description,
      notes: typeof parsed.notes === 'string' ? parsed.notes : undefined,
      returnPath: typeof parsed.returnPath === 'string' ? parsed.returnPath : '/ai',
      savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function clearPendingProjectSubmission(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(PENDING_PROJECT_SUBMISSION_KEY);
  } catch {
    // Ignore storage errors
  }
}
