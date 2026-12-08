// Web Worker for offloading HeroBackground Electric Gaze 4x4 Bayer dither math off the main thread.

const BAYER_4X4 = new Float32Array([
  0 / 16, 8 / 16, 2 / 16, 10 / 16,
  12 / 16, 4 / 16, 14 / 16, 6 / 16,
  3 / 16, 11 / 16, 1 / 16, 9 / 16,
  15 / 16, 7 / 16, 13 / 16, 5 / 16,
]);

const BUCKETS = 8;

interface InitMessage {
  type: 'init';
  cols: number;
  rows: number;
  cellSize: number;
  cellLum: Float32Array;
  cellSeed: Float32Array;
  densityBoost: number;
  intensityFactor: number;
  coverageThreshold: number;
}

interface FrameMessage {
  type: 'frame';
  t: number;
  isAnimActive: boolean;
}

let cols = 0;
let rows = 0;
let cellSize = 12;
let cellLum: Float32Array<ArrayBufferLike> = new Float32Array(0);
let cellSeed: Float32Array<ArrayBufferLike> = new Float32Array(0);
let densityBoost = 1.09;
let intensityFactor = 0.252;
let coverageThreshold = 1;

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

self.onmessage = (event: MessageEvent<InitMessage | FrameMessage>) => {
  const msg = event.data;
  if (!msg) return;

  if (msg.type === 'init') {
    cols = msg.cols;
    rows = msg.rows;
    cellSize = msg.cellSize;
    cellLum = msg.cellLum;
    cellSeed = msg.cellSeed;
    densityBoost = msg.densityBoost;
    intensityFactor = msg.intensityFactor;
    coverageThreshold = msg.coverageThreshold;
    return;
  }

  if (msg.type === 'frame') {
    if (cols <= 0 || rows <= 0 || cellLum.length === 0) {
      self.postMessage({ type: 'rendered', buckets: [], lengths: [] });
      return;
    }

    const subDiv = 2;
    const subSize = cellSize / subDiv;
    const dotPad = Math.max(0.5, subSize * 0.16);
    const maxRectsPerBucket = Math.max(64, Math.ceil(cols * rows * 2));
    // Allocate compact per-bucket typed arrays (3 floats per rect: x, y, w)
    const buckets: Float32Array[] = [];
    const lengths = new Int32Array(BUCKETS);
    for (let b = 0; b < BUCKETS; b++) {
      buckets.push(new Float32Array(maxRectsPerBucket * 3));
    }

    const { t, isAnimActive } = msg;

    for (let r = 0; r < rows; r++) {
      const y = r * cellSize;
      const rowOffset = r * cols;
      for (let c = 0; c < cols; c++) {
        const idx = rowOffset + c;
        const seed = cellSeed[idx];
        if (coverageThreshold < 1 && seed > coverageThreshold) continue;

        const baseLum = cellLum[idx];
        if (baseLum <= 0.02) continue;

        let mod = 1;
        if (isAnimActive) {
          const wave = Math.sin(t * 1.9 + seed * 6.28318 + c * 0.17 - r * 0.19);
          mod = 1 + wave * 0.65 * intensityFactor;
        }

        const effLum = clamp01(baseLum * mod * densityBoost);
        if (effLum <= 0.03) continue;

        const bucketIdx = Math.min(BUCKETS - 1, (effLum * BUCKETS) | 0);
        const buf = buckets[bucketIdx];
        let ptr = lengths[bucketIdx];
        const cap = buf.length;
        const x = c * cellSize;

        for (let sy = 0; sy < subDiv; sy++) {
          const by = ((r * subDiv + sy) & 3) * 4;
          for (let sx = 0; sx < subDiv; sx++) {
            const threshold = BAYER_4X4[by + ((c * subDiv + sx) & 3)];
            if (effLum > threshold && ptr + 3 <= cap) {
              const subScale = clamp01((effLum - threshold * 0.65) * 1.35);
              const w = Math.max(1.2, (subSize - dotPad) * subScale);
              buf[ptr++] = x + sx * subSize + (subSize - w) * 0.5;
              buf[ptr++] = y + sy * subSize + (subSize - w) * 0.5;
              buf[ptr++] = w;
            }
          }
        }
        lengths[bucketIdx] = ptr;
      }
    }

    // Trim each bucket view & transfer buffers zero-copy back to main thread
    const trimmedBuffers: ArrayBuffer[] = [];
    const trimmedLengths: number[] = [];
    for (let b = 0; b < BUCKETS; b++) {
      const len = lengths[b];
      trimmedLengths.push(len);
      const slice = buckets[b].slice(0, len);
      trimmedBuffers.push(slice.buffer);
    }

    (self as unknown as Worker).postMessage(
      { type: 'rendered', buffers: trimmedBuffers, lengths: trimmedLengths },
      trimmedBuffers
    );
  }
};
