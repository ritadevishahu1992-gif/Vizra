import React, { useEffect, useRef } from 'react';
import { HERO_BACKGROUND_CONFIG, ELECTRIC_GAZE_PARAMS } from './HeroBackground';

interface HeroBackgroundCanvasProps {
  isLight: boolean;
  containerRef: React.RefObject<HTMLDivElement | null>;
}

const BAYER_4X4: readonly number[] = [
  0 / 16, 8 / 16, 2 / 16, 10 / 16,
  12 / 16, 4 / 16, 14 / 16, 6 / 16,
  3 / 16, 11 / 16, 1 / 16, 9 / 16,
  15 / 16, 7 / 16, 13 / 16, 5 / 16,
];

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function parseHexColor(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 0,
      parseInt(clean[1] + clean[1], 16) || 0,
      parseInt(clean[2] + clean[2], 16) || 0,
    ];
  }
  const num = parseInt(clean, 16) || 0;
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function hashCell(col: number, row: number): number {
  let n = col * 374761393 + row * 668265263;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

export const HeroBackgroundCanvas: React.FC<HeroBackgroundCanvasProps> = ({
  isLight,
  containerRef,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const params = ELECTRIC_GAZE_PARAMS;
    const tintRgb = parseHexColor(params.tint);
    const ditherBucketColors = Array.from({ length: 8 }, (_, idx) => {
      const level = (idx + 0.6) / 8;
      const gray = clampByte(level * 245);
      const r = clampByte(gray * 0.85 + tintRgb[0] * level * 0.18);
      const g = clampByte(gray * 0.85 + tintRgb[1] * level * 0.18);
      const b = clampByte(gray * 0.85 + tintRgb[2] * level * 0.18);
      return `rgb(${r},${g},${b})`;
    });

    const densityBoost = 1 + (params.density / 100) * 0.45;
    const speedFactor = (params.animSpeed.intensity / 100) * 3.4;
    const intensityFactor = (params.animIntensity.intensity / 100) * 0.42;
    const coverageThreshold = clamp01(params.coverage / 100);
    const contrastFactor = Math.max(0, params.contrast / 100);

    let animationFrameId = 0;
    let isVisibleInViewport = true;
    let isTabVisible = !document.hidden;
    let lastRenderTs = 0;
    let workerBusy = false;
    let disposed = false;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let prefersReducedMotion = motionQuery.matches;

    let width = 0;
    let height = 0;
    let cols = 0;
    let rows = 0;
    let activeCellSize = 14;

    const sampleCanvas = document.createElement('canvas');
    const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });

    let cellLum = new Float32Array(0);
    let cellSeedArr = new Float32Array(0);

    // Try spawning our dedicated Web Worker to offload dither grid math from the main thread
    let worker: Worker | null = null;
    try {
      worker = new Worker(new URL('../workers/heroDitherWorker.ts', import.meta.url), {
        type: 'module',
      });
      worker.onmessage = (event: MessageEvent<{ type: string; buffers?: ArrayBuffer[] }>) => {
        workerBusy = false;
        if (disposed || !event.data || event.data.type !== 'rendered' || !event.data.buffers) {
          return;
        }
        const buffers = event.data.buffers;
        ctx.clearRect(0, 0, width, height);
        for (let b = 0; b < buffers.length; b++) {
          const coords = new Float32Array(buffers[b]);
          if (coords.length === 0) continue;
          ctx.fillStyle = ditherBucketColors[b];
          ctx.beginPath();
          for (let i = 0; i < coords.length; i += 3) {
            const sz = coords[i + 2];
            ctx.rect(coords[i], coords[i + 1], sz, sz);
          }
          ctx.fill();
        }
      };
      worker.onerror = () => {
        workerBusy = false;
        worker?.terminate();
        worker = null;
      };
    } catch {
      worker = null;
    }

    const sourceImage = new Image();
    sourceImage.crossOrigin = 'anonymous';
    sourceImage.decoding = 'async';
    (sourceImage as HTMLImageElement & { fetchPriority?: string }).fetchPriority = 'low';
    let imageLoaded = false;

    const rebuildCellGrid = () => {
      if (!sampleCtx || width <= 0 || height <= 0) return;

      activeCellSize = width < 768 ? 18 : 13;
      cols = Math.max(1, Math.ceil(width / activeCellSize));
      rows = Math.max(1, Math.ceil(height / activeCellSize));

      sampleCanvas.width = cols;
      sampleCanvas.height = rows;
      sampleCtx.clearRect(0, 0, cols, rows);

      if (imageLoaded && sourceImage.naturalWidth > 0 && sourceImage.naturalHeight > 0) {
        const imgAspect = sourceImage.naturalWidth / sourceImage.naturalHeight;
        const canvasAspect = width / height;
        let sx = 0;
        let sy = 0;
        let sw = sourceImage.naturalWidth;
        let sh = sourceImage.naturalHeight;
        if (imgAspect > canvasAspect) {
          sw = sourceImage.naturalHeight * canvasAspect;
          sx = (sourceImage.naturalWidth - sw) * 0.5;
        } else {
          sh = sourceImage.naturalWidth / canvasAspect;
          sy = (sourceImage.naturalHeight - sh) * 0.35;
        }
        sampleCtx.drawImage(sourceImage, sx, sy, sw, sh, 0, 0, cols, rows);
      } else {
        const grad = sampleCtx.createRadialGradient(
          cols * 0.5,
          rows * 0.42,
          cols * 0.04,
          cols * 0.5,
          rows * 0.45,
          Math.max(cols, rows) * 0.58
        );
        grad.addColorStop(0, '#e4e8f0');
        grad.addColorStop(0.28, '#7a8291');
        grad.addColorStop(0.62, '#23262d');
        grad.addColorStop(1, '#050505');
        sampleCtx.fillStyle = grad;
        sampleCtx.fillRect(0, 0, cols, rows);
      }

      const imgData = sampleCtx.getImageData(0, 0, cols, rows).data;
      const totalCells = cols * rows;
      cellLum = new Float32Array(totalCells);
      cellSeedArr = new Float32Array(totalCells);

      for (let r = 0; r < rows; r++) {
        const rowOffset = r * cols;
        for (let c = 0; c < cols; c++) {
          const i = rowOffset + c;
          cellSeedArr[i] = hashCell(c, r);
          const p = i * 4;
          const ar = clampByte((imgData[p] - 128) * contrastFactor + 128);
          const ag = clampByte((imgData[p + 1] - 128) * contrastFactor + 128);
          const ab = clampByte((imgData[p + 2] - 128) * contrastFactor + 128);
          const lum = (0.2126 * ar + 0.7152 * ag + 0.0722 * ab) / 255;
          cellLum[i] = clamp01(params.invert ? 1 - lum : lum);
        }
      }

      if (worker) {
        worker.postMessage({
          type: 'init',
          cols,
          rows,
          cellSize: activeCellSize,
          cellLum,
          cellSeed: cellSeedArr,
          densityBoost,
          intensityFactor,
          coverageThreshold,
        });
      }
    };

    const applyDimensions = (rawW: number, rawH: number) => {
      const nextW = Math.max(320, Math.floor(rawW));
      const nextH = Math.max(240, Math.floor(rawH));
      if (width !== nextW || height !== nextH) {
        width = nextW;
        height = nextH;
        canvas.width = width;
        canvas.height = height;
        rebuildCellGrid();
      }
    };

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width: w, height: h } = entry.contentRect;
      if (w > 0 && h > 0) {
        applyDimensions(w, h);
      }
    });
    resizeObserver.observe(container);

    // Defer decorative reference image fetch until after window load + idle so it never blocks LCP
    let photoTimer: number | null = null;
    const schedulePhotoFetch = () => {
      if (disposed) return;
      photoTimer = window.setTimeout(() => {
        if (!disposed) {
          sourceImage.src = HERO_BACKGROUND_CONFIG.sourcePhotoSrc;
        }
      }, 650);
    };
    sourceImage.onload = () => {
      if (disposed) return;
      imageLoaded = true;
      rebuildCellGrid();
    };
    if (document.readyState === 'complete') {
      schedulePhotoFetch();
    } else {
      window.addEventListener('load', schedulePhotoFetch, { once: true });
    }

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          isVisibleInViewport = entry.isIntersecting;
        }
      },
      { threshold: 0.01 }
    );
    intersectionObserver.observe(container);

    const handleVisibilityChange = () => {
      isTabVisible = !document.hidden;
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const handleMotionPreferenceChange = (e: MediaQueryListEvent) => {
      prefersReducedMotion = e.matches;
    };
    motionQuery.addEventListener('change', handleMotionPreferenceChange);

    const startTime = performance.now();

    const drawMainThreadFallback = (t: number, isAnimActive: boolean) => {
      const BUCKETS = 8;
      const subDiv = 2;
      const subSize = activeCellSize / subDiv;
      const dotPad = Math.max(0.5, subSize * 0.16);
      const bucketCoords: number[][] = Array.from({ length: BUCKETS }, () => []);

      for (let r = 0; r < rows; r++) {
        const y = r * activeCellSize;
        const rowOffset = r * cols;
        for (let c = 0; c < cols; c++) {
          const idx = rowOffset + c;
          const seed = cellSeedArr[idx];
          const baseLum = cellLum[idx];
          if (baseLum <= 0.02) continue;
          let mod = 1;
          if (isAnimActive) {
            mod = 1 + Math.sin(t * 1.9 + seed * 6.28318 + c * 0.17 - r * 0.19) * 0.65 * intensityFactor;
          }
          const effLum = clamp01(baseLum * mod * densityBoost);
          if (effLum <= 0.03) continue;
          const bucket = bucketCoords[Math.min(BUCKETS - 1, (effLum * BUCKETS) | 0)];
          const x = c * activeCellSize;
          for (let sy = 0; sy < subDiv; sy++) {
            const by = ((r * subDiv + sy) & 3) * 4;
            for (let sx = 0; sx < subDiv; sx++) {
              const threshold = BAYER_4X4[by + ((c * subDiv + sx) & 3)];
              if (effLum > threshold) {
                const subScale = clamp01((effLum - threshold * 0.65) * 1.35);
                const w = Math.max(1.2, (subSize - dotPad) * subScale);
                bucket.push(
                  x + sx * subSize + (subSize - w) * 0.5,
                  y + sy * subSize + (subSize - w) * 0.5,
                  w
                );
              }
            }
          }
        }
      }

      ctx.clearRect(0, 0, width, height);
      for (let b = 0; b < BUCKETS; b++) {
        const coords = bucketCoords[b];
        if (coords.length === 0) continue;
        ctx.fillStyle = ditherBucketColors[b];
        ctx.beginPath();
        for (let i = 0; i < coords.length; i += 3) {
          const sz = coords[i + 2];
          ctx.rect(coords[i], coords[i + 1], sz, sz);
        }
        ctx.fill();
      }
    };

    const drawFrame = (now: number) => {
      if (disposed) return;
      animationFrameId = requestAnimationFrame(drawFrame);

      if ((!isVisibleInViewport || !isTabVisible) && now - startTime > 120) return;
      if (width <= 0 || height <= 0 || cols <= 0 || rows <= 0) return;

      // Throttle ambient background to ~15 FPS (66ms) to preserve main-thread headroom
      if (lastRenderTs > 0 && now - lastRenderTs < 66 && !prefersReducedMotion) return;
      lastRenderTs = now;

      const timeSec = prefersReducedMotion ? 2.4 : (now - startTime) * 0.001;
      const isAnimActive =
        params.animated &&
        !prefersReducedMotion &&
        params.animSpeed.enabled &&
        params.animIntensity.enabled;
      const t = timeSec * speedFactor;

      if (worker) {
        if (!workerBusy) {
          workerBusy = true;
          worker.postMessage({ type: 'frame', t, isAnimActive });
        }
      } else {
        drawMainThreadFallback(t, isAnimActive);
      }

      if (prefersReducedMotion) {
        cancelAnimationFrame(animationFrameId);
      }
    };

    animationFrameId = requestAnimationFrame(drawFrame);

    return () => {
      disposed = true;
      window.removeEventListener('load', schedulePhotoFetch);
      if (photoTimer !== null) window.clearTimeout(photoTimer);
      cancelAnimationFrame(animationFrameId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      motionQuery.removeEventListener('change', handleMotionPreferenceChange);
      if (worker) {
        worker.terminate();
        worker = null;
      }
    };
  }, [containerRef, isLight]);

  return (
    <canvas
      ref={canvasRef}
      className={`absolute inset-0 w-full h-full object-cover ${
        isLight ? 'opacity-30 mix-blend-multiply' : 'opacity-80'
      }`}
    />
  );
};
