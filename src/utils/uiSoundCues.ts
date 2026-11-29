/**
 * Subtle, non-intrusive Web Audio API UI cues for Omnia's ThinkingIndicator,
 * synchronized with a system-wide mute preference.
 */

export const SYSTEM_AUDIO_MUTE_STORAGE_KEY = 'vizra_system_audio_muted';
export const SYSTEM_AUDIO_MUTE_EVENT = 'vizra:system-audio-mute-change';

let sharedAudioCtx: AudioContext | null = null;
let lastStartCueAt = 0;
let lastCompleteCueAt = 0;
const MIN_CUE_INTERVAL_MS = 180;

export function isSystemAudioMuted(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(SYSTEM_AUDIO_MUTE_STORAGE_KEY);
    return raw === 'true' || raw === '1';
  } catch {
    return false;
  }
}

export function setSystemAudioMuted(muted: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SYSTEM_AUDIO_MUTE_STORAGE_KEY, muted ? 'true' : 'false');
    window.dispatchEvent(
      new CustomEvent<{ muted: boolean }>(SYSTEM_AUDIO_MUTE_EVENT, {
        detail: { muted },
      })
    );
  } catch {
    // Ignore storage quota / private browsing errors
  }
}

export function subscribeSystemAudioMute(listener: (muted: boolean) => void): () => void {
  if (typeof window === 'undefined') return () => {};

  const onCustom = (event: Event) => {
    const customEvent = event as CustomEvent<{ muted?: boolean }>;
    if (typeof customEvent.detail?.muted === 'boolean') {
      listener(customEvent.detail.muted);
    } else {
      listener(isSystemAudioMuted());
    }
  };

  const onStorage = (event: StorageEvent) => {
    if (event.key === SYSTEM_AUDIO_MUTE_STORAGE_KEY) {
      listener(isSystemAudioMuted());
    }
  };

  window.addEventListener(SYSTEM_AUDIO_MUTE_EVENT, onCustom);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(SYSTEM_AUDIO_MUTE_EVENT, onCustom);
    window.removeEventListener('storage', onStorage);
  };
}

function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (sharedAudioCtx && sharedAudioCtx.state !== 'closed') {
    return sharedAudioCtx;
  }
  const AudioCtxCtor =
    window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtxCtor) return null;
  try {
    sharedAudioCtx = new AudioCtxCtor();
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

/**
 * Gently resumes AudioContext when already permitted by user interaction without throwing.
 */
async function resolveReadyAudioContext(): Promise<AudioContext | null> {
  if (isSystemAudioMuted()) return null;
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
    return null;
  }
  const ctx = getOrCreateAudioContext();
  if (!ctx) return null;
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      return null;
    }
  }
  return ctx.state === 'running' ? ctx : null;
}

/**
 * Subtle ascending soft chime played when Omnia starts thinking.
 */
export function playThinkingStartCue(): void {
  if (isSystemAudioMuted()) return;
  const nowMs = Date.now();
  if (nowMs - lastStartCueAt < MIN_CUE_INTERVAL_MS) return;
  lastStartCueAt = nowMs;

  void resolveReadyAudioContext().then((ctx) => {
    if (!ctx || isSystemAudioMuted()) return;
    try {
      const t0 = ctx.currentTime;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, t0); // C5
      osc.frequency.exponentialRampToValueAtTime(622.25, t0 + 0.085); // soft lift

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400, t0);

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.022, t0 + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(t0);
      osc.stop(t0 + 0.13);
    } catch {
      // Never allow audio cue errors to disrupt UI
    }
  });
}

/**
 * Soft, non-intrusive two-tone resolve chime played when ThinkingIndicator completes.
 */
export function playThinkingCompleteCue(): void {
  if (isSystemAudioMuted()) return;
  const nowMs = Date.now();
  if (nowMs - lastCompleteCueAt < MIN_CUE_INTERVAL_MS) return;
  lastCompleteCueAt = nowMs;

  void resolveReadyAudioContext().then((ctx) => {
    if (!ctx || isSystemAudioMuted()) return;
    try {
      const t0 = ctx.currentTime;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1600, t0);
      filter.connect(ctx.destination);

      const notes = [
        { freq: 587.33, offset: 0, duration: 0.11, peak: 0.018 }, // D5
        { freq: 783.99, offset: 0.055, duration: 0.13, peak: 0.024 }, // G5
      ];

      for (const note of notes) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = t0 + note.offset;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(note.freq, start);

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(note.peak, start + 0.016);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + note.duration);

        osc.connect(gain);
        gain.connect(filter);

        osc.start(start);
        osc.stop(start + note.duration + 0.01);
      }
    } catch {
      // Never allow audio cue errors to disrupt UI
    }
  });
}
