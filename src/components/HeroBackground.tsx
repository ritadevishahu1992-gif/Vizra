import React, { useEffect, useRef, useState } from 'react';
import { useTheme } from '../context/ThemeContext';

/**
 * Optional configuration for drop-in video replacement and Electric Gaze ASCII parameters.
 */
export const HERO_BACKGROUND_CONFIG = {
  defaultVideoSrc: '' as string,
  defaultVideoWebmSrc: '' as string,
  defaultPosterSrc: '' as string,
  sourcePhotoSrc: '/ascii-editor/demos/generated/ref-002.webp',
  loopDurationSeconds: 28,
};

export interface AsciiPfxItem {
  enabled: boolean;
  intensity: number;
}

export interface AsciiLightPoint {
  x: number;
  y: number;
  radius?: number;
  intensity?: number;
  color?: string;
}

export interface ElectricGazeParams {
  renderMode:
    | 'characters'
    | 'dither'
    | 'mosaic'
    | 'pixel'
    | 'dots'
    | 'cross'
    | 'diamond'
    | 'voxel'
    | 'lego'
    | 'mixed'
    | 'lines'
    | 'diagonal'
    | 'braille'
    | 'disco'
    | 'hexdump'
    | 'matrix'
    | 'rings'
    | 'hearts'
    | 'stars'
    | 'hexagons'
    | 'triangles'
    | 'bubbles'
    | 'hatch'
    | 'contour'
    | 'halfblocks';
  bgMode: 'none' | 'original' | 'blurred' | 'solid';
  bgBlur: number;
  bgOpacity: number;
  cellSize: number;
  coverage: number;
  invert: boolean;
  styleBlend: GlobalCompositeOperation;
  charSet: 'standard' | 'detailed' | 'blocks' | 'binary' | 'minimal' | 'custom';
  customChars: string;
  brightness: number;
  contrast: number;
  edgeEmphasis: number;
  density: number;
  toneCurve: Array<{ x: number; y: number }>;
  tint: string;
  tintOpacity: number;
  overlayBlend: GlobalCompositeOperation;
  saturation: number;
  grayscale: number;
  blurType: 'off' | 'gaussian' | 'radial' | 'tilt' | 'progressive';
  blurAmount: number;
  blurAngle: number;
  directionalBothSides: boolean;
  tiltFocus: number;
  tiltPosition: number;
  tiltFeather: number;
  lensFocus: number;
  blurCenterX: number;
  blurCenterY: number;
  progressivePosition: number;
  progressiveReverse: boolean;
  pfx: {
    vignette: AsciiPfxItem;
    scanLines: AsciiPfxItem;
    chromatic: AsciiPfxItem;
    bloom: AsciiPfxItem;
    filmGrain: AsciiPfxItem;
    glitch: AsciiPfxItem;
    pixelate: AsciiPfxItem;
    halftone: AsciiPfxItem;
    filmDust: AsciiPfxItem;
  };
  animated: boolean;
  animStyle: 'wave' | 'pulse' | 'shimmer' | 'ripple' | 'flicker';
  animSpeed: {
    enabled: boolean;
    intensity: number;
  };
  animIntensity: {
    enabled: boolean;
    intensity: number;
  };
  lights: {
    enabled: boolean;
    points: AsciiLightPoint[];
  };
  mask: {
    enabled: boolean;
    tool: string;
    brushSize: number;
    showOverlay: boolean;
    invert: boolean;
    dataUrl: string | null;
    shapes: unknown[];
  };
}

export const ELECTRIC_GAZE_PARAMS: ElectricGazeParams = {
  renderMode: 'dither',
  bgMode: 'none',
  bgBlur: 12,
  bgOpacity: 90,
  cellSize: 9,
  coverage: 100,
  invert: false,
  styleBlend: 'source-over',
  charSet: 'standard',
  customChars: '',
  brightness: 0,
  contrast: 158,
  edgeEmphasis: 0,
  density: 20,
  toneCurve: [
    { x: 0, y: 0 },
    { x: 1, y: 1 },
  ],
  tint: '#3ca6ff',
  tintOpacity: 0,
  overlayBlend: 'multiply',
  saturation: 100,
  grayscale: 0,
  blurType: 'off',
  blurAmount: 35,
  blurAngle: 0,
  directionalBothSides: false,
  tiltFocus: 35,
  tiltPosition: 50,
  tiltFeather: 15,
  lensFocus: 40,
  blurCenterX: 50,
  blurCenterY: 50,
  progressivePosition: 55,
  progressiveReverse: false,
  pfx: {
    vignette: { enabled: false, intensity: 38 },
    scanLines: { enabled: false, intensity: 40 },
    chromatic: { enabled: false, intensity: 15 },
    bloom: { enabled: false, intensity: 25 },
    filmGrain: { enabled: false, intensity: 30 },
    glitch: { enabled: false, intensity: 20 },
    pixelate: { enabled: false, intensity: 15 },
    halftone: { enabled: false, intensity: 20 },
    filmDust: { enabled: false, intensity: 20 },
  },
  animated: true,
  animStyle: 'shimmer',
  animSpeed: {
    enabled: true,
    intensity: 100,
  },
  animIntensity: {
    enabled: true,
    intensity: 60,
  },
  lights: {
    enabled: false,
    points: [],
  },
  mask: {
    enabled: false,
    tool: 'freehand',
    brushSize: 30,
    showOverlay: false,
    invert: false,
    dataUrl: null,
    shapes: [],
  },
};

export interface HeroBackgroundProps {
  /** Optional MP4 video URL to replace/overlay the procedural background */
  videoSrc?: string;
  /** Optional WebM video URL for multi-format optimization */
  videoWebmSrc?: string;
  /** Optional poster image URL shown while the video loads */
  posterSrc?: string;
  /** Opacity of the video layer (0 to 1, default 0.55 to preserve dark obsidian mood) */
  videoOpacity?: number;
  /** Keep subtle red energy accents layered over the video when a video is active */
  keepEnergyOverlayWithVideo?: boolean;
  /** Additional className for the root container */
  className?: string;
}

const CHAR_SETS: Record<string, string> = {
  standard: ' .:-=+*#%@',
  detailed: ' .\'`^",:;Il!i><~+_-?][}{1)(|/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$',
  blocks: ' ░▒▓█',
  binary: ' 01',
  minimal: ' ·+█',
};

// 4x4 Bayer ordered dither matrix normalized to [0, 1)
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
    const r = parseInt(clean[0] + clean[0], 16) || 0;
    const g = parseInt(clean[1] + clean[1], 16) || 0;
    const b = parseInt(clean[2] + clean[2], 16) || 0;
    return [r, g, b];
  }
  const num = parseInt(clean, 16) || 0;
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function evaluateToneCurve(
  t: number,
  curve: Array<{ x: number; y: number }>
): number {
  if (!curve || curve.length < 2) return clamp01(t);
  if (t <= curve[0].x) return clamp01(curve[0].y);
  for (let i = 0; i < curve.length - 1; i++) {
    const p0 = curve[i];
    const p1 = curve[i + 1];
    if (t <= p1.x) {
      const span = Math.max(1e-5, p1.x - p0.x);
      const local = (t - p0.x) / span;
      return clamp01(p0.y + local * (p1.y - p0.y));
    }
  }
  return clamp01(curve[curve.length - 1].y);
}

function hashCell(col: number, row: number): number {
  let n = col * 374761393 + row * 668265263;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

function applyColorAdjustments(
  rIn: number,
  gIn: number,
  bIn: number,
  params: ElectricGazeParams,
  tintRgb: [number, number, number]
): [number, number, number] {
  // 1. Brightness (-100..100)
  const bOffset = (params.brightness / 100) * 255;
  let r = rIn + bOffset;
  let g = gIn + bOffset;
  let b = bIn + bOffset;

  // 2. Contrast (100 = neutral, 158 = +58% contrast boost)
  const cFactor = Math.max(0, params.contrast / 100);
  r = (r - 128) * cFactor + 128;
  g = (g - 128) * cFactor + 128;
  b = (b - 128) * cFactor + 128;

  // Tone curve
  if (
    params.toneCurve.length > 2 ||
    params.toneCurve[0]?.x !== 0 ||
    params.toneCurve[0]?.y !== 0 ||
    params.toneCurve[1]?.x !== 1 ||
    params.toneCurve[1]?.y !== 1
  ) {
    r = evaluateToneCurve(r / 255, params.toneCurve) * 255;
    g = evaluateToneCurve(g / 255, params.toneCurve) * 255;
    b = evaluateToneCurve(b / 255, params.toneCurve) * 255;
  }

  // 3. Saturation (100 = neutral) & 4. Grayscale (0..100)
  const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const satFactor = Math.max(0, params.saturation / 100) * (1 - params.grayscale / 100);
  r = luma + (r - luma) * satFactor;
  g = luma + (g - luma) * satFactor;
  b = luma + (b - luma) * satFactor;

  // 5. Tint at tintOpacity via overlayBlend
  if (params.tintOpacity > 0) {
    const alpha = clamp01(params.tintOpacity / 100);
    const [tr, tg, tb] = tintRgb;
    let br = tr;
    let bg = tg;
    let bb = tb;
    if (params.overlayBlend === 'multiply') {
      br = (r * tr) / 255;
      bg = (g * tg) / 255;
      bb = (b * tb) / 255;
    } else if (params.overlayBlend === 'screen') {
      br = 255 - ((255 - r) * (255 - tr)) / 255;
      bg = 255 - ((255 - g) * (255 - tg)) / 255;
      bb = 255 - ((255 - b) * (255 - tb)) / 255;
    }
    r = r + (br - r) * alpha;
    g = g + (bg - g) * alpha;
    b = b + (bb - b) * alpha;
  }

  return [clampByte(r), clampByte(g), clampByte(b)];
}

export const HeroBackground: React.FC<HeroBackgroundProps> = ({
  videoSrc = HERO_BACKGROUND_CONFIG.defaultVideoSrc,
  videoWebmSrc = HERO_BACKGROUND_CONFIG.defaultVideoWebmSrc,
  posterSrc = HERO_BACKGROUND_CONFIG.defaultPosterSrc,
  videoOpacity = 0.55,
  keepEnergyOverlayWithVideo = true,
  className = '',
}) => {
  const { theme } = useTheme();
  const isLight = theme === 'light';
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [videoReady, setVideoReady] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  const hasActiveVideo = Boolean((videoSrc || videoWebmSrc) && !videoFailed);
  const shouldRunProceduralCanvas =
    !hasActiveVideo || !videoReady || keepEnergyOverlayWithVideo;

  useEffect(() => {
    if (!shouldRunProceduralCanvas) return;

    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const params = ELECTRIC_GAZE_PARAMS;
    const tintRgb = parseHexColor(params.tint);
    const activeChars =
      params.charSet === 'custom' && params.customChars.length > 0
        ? params.customChars
        : CHAR_SETS[params.charSet] || CHAR_SETS.standard;

    let animationFrameId = 0;
    let isVisibleInViewport = true;
    let isTabVisible = !document.hidden;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let prefersReducedMotion = motionQuery.matches;

    let width = 0;
    let height = 0;
    let cols = 0;
    let rows = 0;
    let activeCellSize = Math.max(12, params.cellSize);

    // Offscreen sampling buffer for the source photo
    const sampleCanvas = document.createElement('canvas');
    const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });

    // Cell sample caches: [r, g, b, lum, edge, seed] per cell
    let cellR = new Float32Array(0);
    let cellG = new Float32Array(0);
    let cellB = new Float32Array(0);
    let cellLum = new Float32Array(0);
    let cellEdge = new Float32Array(0);
    let cellSeedArr = new Float32Array(0);

    // Load source photo (/ascii-editor/demos/generated/ref-002.webp) asynchronously
    const sourceImage = new Image();
    sourceImage.crossOrigin = 'anonymous';
    sourceImage.decoding = 'async';
    let imageLoaded = false;

    // Optional mask image if mask.enabled && mask.dataUrl
    let maskImage: HTMLImageElement | null = null;
    let maskLoaded = false;
    if (params.mask.enabled && params.mask.dataUrl) {
      maskImage = new Image();
      maskImage.crossOrigin = 'anonymous';
      maskImage.decoding = 'async';
      maskImage.onload = () => {
        maskLoaded = true;
      };
      maskImage.src = params.mask.dataUrl;
    }

    const rebuildCellGrid = () => {
      if (!sampleCtx || width <= 0 || height <= 0) return;

      // Adaptive cell size keeps visual dither crisp while minimizing main-thread fill operations
      activeCellSize =
        width < 768
          ? Math.max(16, params.cellSize)
          : Math.max(12, params.cellSize);
      cols = Math.max(1, Math.ceil(width / activeCellSize));
      rows = Math.max(1, Math.ceil(height / activeCellSize));

      sampleCanvas.width = cols;
      sampleCanvas.height = rows;
      sampleCtx.clearRect(0, 0, cols, rows);

      if (imageLoaded && sourceImage.naturalWidth > 0 && sourceImage.naturalHeight > 0) {
        // Object-cover projection of the source photo into the grid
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
        // High-contrast fallback portrait/gaze field while webp finishes decoding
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
      cellR = new Float32Array(totalCells);
      cellG = new Float32Array(totalCells);
      cellB = new Float32Array(totalCells);
      cellLum = new Float32Array(totalCells);
      cellEdge = new Float32Array(totalCells);
      cellSeedArr = new Float32Array(totalCells);

      for (let r = 0; r < rows; r++) {
        const rowOffset = r * cols;
        for (let c = 0; c < cols; c++) {
          const i = rowOffset + c;
          cellSeedArr[i] = hashCell(c, r);
          const p = i * 4;
          const [ar, ag, ab] = applyColorAdjustments(
            imgData[p],
            imgData[p + 1],
            imgData[p + 2],
            params,
            tintRgb
          );
          cellR[i] = ar;
          cellG[i] = ag;
          cellB[i] = ab;
          let lum = (0.2126 * ar + 0.7152 * ag + 0.0722 * ab) / 255;
          if (params.invert) {
            lum = 1 - lum;
          }
          cellLum[i] = clamp01(lum);
        }
      }

      if (params.edgeEmphasis > 0) {
        const edgeWeight = params.edgeEmphasis / 100;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const idx = r * cols + c;
            const left = cellLum[r * cols + Math.max(0, c - 1)];
            const right = cellLum[r * cols + Math.min(cols - 1, c + 1)];
            const up = cellLum[Math.max(0, r - 1) * cols + c];
            const down = cellLum[Math.min(rows - 1, r + 1) * cols + c];
            const mag = Math.min(1, Math.hypot(right - left, down - up) * 1.8);
            cellEdge[idx] = mag * edgeWeight;
          }
        }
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

    // Use ResizeObserver contentRect exclusively (eliminates synchronous getBoundingClientRect forced reflow)
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width: w, height: h } = entry.contentRect;
      if (w > 0 && h > 0) {
        applyDimensions(w, h);
      }
    });
    resizeObserver.observe(container);

    // Defer photo loading until after initial paint so LCP text paints uncontested
    let loadDeferredTimer: number | null = null;
    sourceImage.onload = () => {
      imageLoaded = true;
      rebuildCellGrid();
    };
    loadDeferredTimer = window.setTimeout(() => {
      sourceImage.src = HERO_BACKGROUND_CONFIG.sourcePhotoSrc;
    }, 120);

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

    const drawShapeForCell = (
      c: number,
      r: number,
      x: number,
      y: number,
      cellSize: number,
      lum: number,
      cr: number,
      cg: number,
      cb: number,
      timeSec: number,
      cellSeed: number
    ) => {
      const densityBoost = 1 + (params.density / 100) * 0.45;
      const effLum = clamp01(lum * densityBoost);
      if (effLum <= 0.015) return;

      ctx.fillStyle = `rgb(${cr}, ${cg}, ${cb})`;
      ctx.strokeStyle = `rgb(${cr}, ${cg}, ${cb})`;

      switch (params.renderMode) {
        case 'dither': {
          // 4x4 ordered Bayer dither sub-grid inside each cellSize x cellSize cell
          const subDiv = 3;
          const subSize = cellSize / subDiv;
          const dotPad = Math.max(0.35, subSize * 0.14);
          for (let sy = 0; sy < subDiv; sy++) {
            for (let sx = 0; sx < subDiv; sx++) {
              const bayerIdx = ((r * subDiv + sy) & 3) * 4 + ((c * subDiv + sx) & 3);
              const threshold = BAYER_4X4[bayerIdx];
              if (effLum > threshold) {
                const subScale = clamp01((effLum - threshold * 0.65) * 1.35);
                const w = Math.max(1, (subSize - dotPad) * subScale);
                const ox = x + sx * subSize + (subSize - w) * 0.5;
                const oy = y + sy * subSize + (subSize - w) * 0.5;
                ctx.fillRect(ox, oy, w, w);
              }
            }
          }
          break;
        }

        case 'characters':
        case 'hexdump':
        case 'matrix': {
          const charPool =
            params.renderMode === 'hexdump'
              ? '0123456789ABCDEF'
              : params.renderMode === 'matrix'
                ? '012345789Z:・.=*+-<>¦｜'
                : activeChars;
          const charIdx = Math.min(
            charPool.length - 1,
            Math.floor(effLum * charPool.length)
          );
          const glyph = charPool[charIdx];
          if (glyph && glyph !== ' ') {
            if (params.renderMode === 'matrix') {
              const rain = (r + timeSec * 8 + cellSeed * 12) % 16;
              ctx.fillStyle =
                rain < 1.2
                  ? 'rgb(200, 255, 215)'
                  : `rgb(20, ${clampByte(cg * 1.25 + 45)}, 55)`;
            }
            ctx.font = `${Math.max(7, Math.floor(cellSize * 0.95))}px monospace`;
            ctx.textBaseline = 'middle';
            ctx.textAlign = 'center';
            ctx.fillText(glyph, x + cellSize * 0.5, y + cellSize * 0.5);
          }
          break;
        }

        case 'dots':
        case 'disco':
        case 'bubbles': {
          const radius = (cellSize * 0.46) * effLum;
          if (radius > 0.4) {
            ctx.beginPath();
            ctx.arc(x + cellSize * 0.5, y + cellSize * 0.5, radius, 0, Math.PI * 2);
            if (params.renderMode === 'bubbles') {
              ctx.lineWidth = Math.max(1, cellSize * 0.12);
              ctx.stroke();
            } else {
              ctx.fill();
            }
          }
          break;
        }

        case 'mosaic':
        case 'pixel':
        case 'voxel':
        case 'lego': {
          const inset = params.renderMode === 'pixel' ? 0 : Math.max(0.8, cellSize * (1 - effLum) * 0.5);
          const size = Math.max(1, cellSize - inset * 2);
          ctx.fillRect(x + inset, y + inset, size, size);
          if (params.renderMode === 'lego' && size > 3) {
            ctx.beginPath();
            ctx.arc(x + cellSize * 0.5, y + cellSize * 0.5, size * 0.25, 0, Math.PI * 2);
            ctx.stroke();
          }
          break;
        }

        case 'cross':
        case 'hatch': {
          const arm = (cellSize * 0.45) * effLum;
          const cx = x + cellSize * 0.5;
          const cy = y + cellSize * 0.5;
          ctx.lineWidth = Math.max(1, cellSize * 0.14 * effLum);
          ctx.beginPath();
          ctx.moveTo(cx - arm, cy - arm);
          ctx.lineTo(cx + arm, cy + arm);
          if (params.renderMode === 'cross' || effLum > 0.45) {
            ctx.moveTo(cx + arm, cy - arm);
            ctx.lineTo(cx - arm, cy + arm);
          }
          ctx.stroke();
          break;
        }

        case 'diamond': {
          const rad = (cellSize * 0.5) * effLum;
          const cx = x + cellSize * 0.5;
          const cy = y + cellSize * 0.5;
          ctx.beginPath();
          ctx.moveTo(cx, cy - rad);
          ctx.lineTo(cx + rad, cy);
          ctx.lineTo(cx, cy + rad);
          ctx.lineTo(cx - rad, cy);
          ctx.closePath();
          ctx.fill();
          break;
        }

        case 'lines':
        case 'diagonal':
        case 'contour': {
          const h = Math.max(1, cellSize * effLum * 0.75);
          if (params.renderMode === 'diagonal') {
            ctx.lineWidth = Math.max(1, h * 0.35);
            ctx.beginPath();
            ctx.moveTo(x, y + cellSize);
            ctx.lineTo(x + cellSize, y);
            ctx.stroke();
          } else {
            ctx.fillRect(x, y + (cellSize - h) * 0.5, cellSize, h);
          }
          break;
        }

        case 'rings': {
          const rad = (cellSize * 0.42) * effLum;
          if (rad > 0.6) {
            ctx.lineWidth = Math.max(1, cellSize * 0.15 * effLum);
            ctx.beginPath();
            ctx.arc(x + cellSize * 0.5, y + cellSize * 0.5, rad, 0, Math.PI * 2);
            ctx.stroke();
          }
          break;
        }

        case 'halfblocks': {
          const topH = (cellSize * 0.5) * effLum;
          ctx.fillRect(x, y, cellSize - 0.5, topH);
          ctx.fillRect(x, y + cellSize * 0.5, cellSize - 0.5, topH);
          break;
        }

        case 'braille':
        case 'mixed':
        case 'hearts':
        case 'stars':
        case 'hexagons':
        case 'triangles':
        default: {
          const s = Math.max(1, cellSize * effLum * 0.85);
          ctx.fillRect(x + (cellSize - s) * 0.5, y + (cellSize - s) * 0.5, s, s);
          break;
        }
      }
    };

    const drawFrame = (now: number) => {
      animationFrameId = requestAnimationFrame(drawFrame);

      if ((!isVisibleInViewport || !isTabVisible) && now - startTime > 120) {
        return;
      }

      if (width <= 0 || height <= 0 || cols <= 0 || rows <= 0) {
        return;
      }

      // Cap procedural ambient background at ~20 FPS (50ms) to keep main thread idle
      if (lastRenderTs > 0 && now - lastRenderTs < 50 && !prefersReducedMotion) {
        return;
      }
      lastRenderTs = now;

      const timeSec = prefersReducedMotion ? 2.4 : (now - startTime) * 0.001;
      const cellSize = activeCellSize;

      ctx.save();
      ctx.clearRect(0, 0, width, height);

      // Step 1: Background mode (bgMode / bgBlur / bgOpacity)
      if (params.bgMode !== 'none') {
        ctx.save();
        ctx.globalAlpha = clamp01(params.bgOpacity / 100);
        if (params.bgMode === 'solid') {
          ctx.fillStyle = isLight ? '#F8F8FA' : '#050505';
          ctx.fillRect(0, 0, width, height);
        } else if (imageLoaded) {
          if (params.bgMode === 'blurred' && params.bgBlur > 0) {
            ctx.filter = `blur(${params.bgBlur}px)`;
          }
          ctx.drawImage(sourceImage, 0, 0, width, height);
          ctx.filter = 'none';
        }
        ctx.restore();
      }

      // Optional blurType / blurAmount
      if (params.blurType !== 'off' && params.blurAmount > 0) {
        ctx.filter = `blur(${Math.round((params.blurAmount / 100) * 12)}px)`;
      }

      ctx.globalCompositeOperation = params.styleBlend || 'source-over';

      // Step 2, 3, 4 & 8: Grid traversal with coverage, density, color adjustments & animation
      const coverageThreshold = clamp01(params.coverage / 100);
      const isAnimActive =
        params.animated &&
        !prefersReducedMotion &&
        params.animSpeed.enabled &&
        params.animIntensity.enabled;
      const speedFactor = (params.animSpeed.intensity / 100) * 3.4;
      const intensityFactor = (params.animIntensity.intensity / 100) * 0.42;
      const t = timeSec * speedFactor;

      // Fast batched path for the default 'dither' render mode (8 fill calls instead of 100,000+)
      if (params.renderMode === 'dither') {
        const BUCKETS = 8;
        const densityBoost = 1 + (params.density / 100) * 0.45;
        const subDiv = 2;
        const subSize = cellSize / subDiv;
        const dotPad = Math.max(0.5, subSize * 0.16);
        // Quantized bucket coordinates: [x, y, size] packed per bucket
        const bucketCoords: number[][] = Array.from({ length: BUCKETS }, () => []);

        for (let r = 0; r < rows; r++) {
          const y = r * cellSize;
          const rowOffset = r * cols;
          for (let c = 0; c < cols; c++) {
            const idx = rowOffset + c;
            const seed = cellSeedArr[idx];
            if (coverageThreshold < 1 && seed > coverageThreshold) continue;

            const baseLum = cellLum[idx] + cellEdge[idx];
            if (baseLum <= 0.02) continue;

            let mod = 1;
            if (isAnimActive) {
              const wave = Math.sin(t * 1.9 + seed * 6.28318 + c * 0.17 - r * 0.19);
              mod = 1 + wave * 0.65 * intensityFactor;
            }

            const effLum = clamp01(baseLum * mod * densityBoost);
            if (effLum <= 0.03) continue;

            const bucketIdx = Math.min(BUCKETS - 1, Math.floor(effLum * BUCKETS));
            const bucket = bucketCoords[bucketIdx];
            const x = c * cellSize;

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

        // Flush each bucket in a single Canvas2D path fill (zero per-cell string allocations)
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
      } else {
        for (let r = 0; r < rows; r++) {
          const y = r * cellSize;
          const rowOffset = r * cols;
          for (let c = 0; c < cols; c++) {
            const idx = rowOffset + c;
            const seed = cellSeedArr[idx];

            if (coverageThreshold < 1 && seed > coverageThreshold) {
              continue;
            }

            let lum = clamp01(cellLum[idx] + cellEdge[idx]);
            if (lum <= 0.015) continue;

            // Step 8: Animation modulation (shimmer / wave / pulse / ripple / flicker)
            let mod = 1;
            if (isAnimActive) {
              switch (params.animStyle) {
                case 'shimmer': {
                  const waveA = Math.sin(t * 2.1 + seed * Math.PI * 2 + c * 0.17);
                  const waveB = Math.cos(t * 1.45 - r * 0.23 + seed * 4.7);
                  const sparkle = Math.sin(t * 3.8 + (c * 13 + r * 29) * 0.41);
                  mod = 1 + (waveA * 0.45 + waveB * 0.35 + sparkle * 0.2) * intensityFactor;
                  break;
                }
                case 'wave': {
                  mod = 1 + Math.sin(c * 0.14 + r * 0.08 - t * 1.8) * intensityFactor;
                  break;
                }
                case 'pulse': {
                  mod = 1 + Math.sin(t * 2.0) * intensityFactor;
                  break;
                }
                case 'ripple': {
                  const dx = c - cols * 0.5;
                  const dy = r - rows * 0.45;
                  const dist = Math.hypot(dx, dy);
                  mod = 1 + Math.sin(dist * 0.22 - t * 2.5) * intensityFactor;
                  break;
                }
                case 'flicker': {
                  mod =
                    1 +
                    (Math.sin(t * 9.5 + seed * 19.3) > 0.25 ? 1 : -0.6) *
                      intensityFactor;
                  break;
                }
              }
            }

            const animLum = clamp01(lum * mod);
            const cr = clampByte(cellR[idx] * mod);
            const cg = clampByte(cellG[idx] * mod);
            const cb = clampByte(cellB[idx] * mod);

            drawShapeForCell(
              c,
              r,
              c * cellSize,
              y,
              cellSize,
              animLum,
              cr,
              cg,
              cb,
              timeSec,
              seed
            );
          }
        }
      }

      ctx.filter = 'none';

      // Step 5: Post-effects (pfx) for every key where enabled === true
      if (params.pfx.scanLines.enabled && params.pfx.scanLines.intensity > 0) {
        const alpha = (params.pfx.scanLines.intensity / 100) * 0.45;
        ctx.fillStyle = `rgba(0, 0, 0, ${alpha.toFixed(3)})`;
        for (let sy = 0; sy < height; sy += 3) {
          ctx.fillRect(0, sy, width, 1);
        }
      }

      if (params.pfx.bloom.enabled && params.pfx.bloom.intensity > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = (params.pfx.bloom.intensity / 100) * 0.35;
        ctx.filter = 'blur(10px)';
        ctx.drawImage(canvas, 0, 0);
        ctx.restore();
      }

      if (params.pfx.chromatic.enabled && params.pfx.chromatic.intensity > 0) {
        const shift = Math.max(1, (params.pfx.chromatic.intensity / 100) * 6);
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = 0.28;
        ctx.drawImage(canvas, shift, 0);
        ctx.drawImage(canvas, -shift, 0);
        ctx.restore();
      }

      if (params.pfx.vignette.enabled && params.pfx.vignette.intensity > 0) {
        const vAlpha = clamp01((params.pfx.vignette.intensity / 100) * 0.85);
        const vGrad = ctx.createRadialGradient(
          width * 0.5,
          height * 0.5,
          Math.min(width, height) * 0.25,
          width * 0.5,
          height * 0.5,
          Math.max(width, height) * 0.72
        );
        vGrad.addColorStop(0, 'rgba(0,0,0,0)');
        vGrad.addColorStop(1, `rgba(0,0,0,${vAlpha.toFixed(3)})`);
        ctx.fillStyle = vGrad;
        ctx.fillRect(0, 0, width, height);
      }

      if (params.pfx.filmGrain.enabled && params.pfx.filmGrain.intensity > 0) {
        const gAlpha = (params.pfx.filmGrain.intensity / 100) * 0.14;
        ctx.fillStyle = `rgba(255,255,255,${gAlpha.toFixed(3)})`;
        const specks = Math.floor((width * height) / 1400);
        for (let i = 0; i < specks; i++) {
          const gx = ((i * 7919 + ((now | 0) * 13)) % width);
          const gy = ((i * 6271 + ((now | 0) * 29)) % height);
          ctx.fillRect(gx, gy, 1.2, 1.2);
        }
      }

      if (params.pfx.filmDust.enabled && params.pfx.filmDust.intensity > 0) {
        const dAlpha = (params.pfx.filmDust.intensity / 100) * 0.25;
        ctx.fillStyle = `rgba(255,255,255,${dAlpha.toFixed(3)})`;
        const count = Math.floor((params.pfx.filmDust.intensity / 100) * 24);
        for (let i = 0; i < count; i++) {
          const dx = hashCell(i, (now * 0.01) | 0) * width;
          const dy = hashCell((now * 0.01) | 0, i) * height;
          ctx.fillRect(dx, dy, 1.5, 1.5);
        }
      }

      if (params.pfx.glitch.enabled && params.pfx.glitch.intensity > 0) {
        const gProb = (params.pfx.glitch.intensity / 100) * 0.35;
        if (Math.sin(timeSec * 17) > 1 - gProb) {
          const sliceY = ((timeSec * 197) % 1) * (height - 24);
          const sliceH = 8 + ((timeSec * 43) % 18);
          const offset = (Math.sin(timeSec * 61) * params.pfx.glitch.intensity) * 0.25;
          ctx.drawImage(canvas, 0, sliceY, width, sliceH, offset, sliceY, width, sliceH);
        }
      }

      if (params.pfx.halftone.enabled && params.pfx.halftone.intensity > 0) {
        const hAlpha = (params.pfx.halftone.intensity / 100) * 0.18;
        ctx.fillStyle = `rgba(0,0,0,${hAlpha.toFixed(3)})`;
        const step = 6;
        for (let hy = 0; hy < height; hy += step) {
          for (let hx = 0; hx < width; hx += step) {
            ctx.fillRect(hx, hy, 1.5, 1.5);
          }
        }
      }

      if (params.pfx.pixelate.enabled && params.pfx.pixelate.intensity > 0) {
        const pxScale = Math.max(2, Math.floor((params.pfx.pixelate.intensity / 100) * 10));
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(
          canvas,
          0,
          0,
          width / pxScale,
          height / pxScale,
          0,
          0,
          width,
          height
        );
        ctx.imageSmoothingEnabled = true;
      }

      // Step 6: Point lights (if lights.enabled)
      if (params.lights.enabled && params.lights.points.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (const pt of params.lights.points) {
          const lx = pt.x * width;
          const ly = pt.y * height;
          const lRad = (pt.radius ?? 0.25) * Math.max(width, height);
          const lAlpha = clamp01((pt.intensity ?? 50) / 100);
          const [lr, lg, lb] = parseHexColor(pt.color || '#3ca6ff');
          const lGrad = ctx.createRadialGradient(lx, ly, 0, lx, ly, lRad);
          lGrad.addColorStop(0, `rgba(${lr}, ${lg}, ${lb}, ${lAlpha.toFixed(3)})`);
          lGrad.addColorStop(1, `rgba(${lr}, ${lg}, ${lb}, 0)`);
          ctx.fillStyle = lGrad;
          ctx.fillRect(0, 0, width, height);
        }
        ctx.restore();
      }

      // Step 7: Reveal mask (if mask.enabled && maskImage loaded)
      if (params.mask.enabled && maskImage && maskLoaded && imageLoaded) {
        ctx.save();
        ctx.globalCompositeOperation = params.mask.invert
          ? 'destination-in'
          : 'destination-out';
        ctx.drawImage(maskImage, 0, 0, width, height);
        ctx.globalCompositeOperation = 'destination-over';
        ctx.drawImage(sourceImage, 0, 0, width, height);
        ctx.restore();
      }

      ctx.restore();

      if (prefersReducedMotion) {
        cancelAnimationFrame(animationFrameId);
      }
    };

    let lastRenderTs = 0;
    // Precomputed quantized dither palette for zero per-cell string allocation
    const ditherBucketColors = Array.from({ length: 8 }, (_, idx) => {
      const level = (idx + 0.6) / 8;
      const gray = clampByte(level * 245);
      const r = clampByte(gray * 0.85 + tintRgb[0] * level * 0.18);
      const g = clampByte(gray * 0.85 + tintRgb[1] * level * 0.18);
      const b = clampByte(gray * 0.85 + tintRgb[2] * level * 0.18);
      return `rgb(${r},${g},${b})`;
    });

    animationFrameId = requestAnimationFrame(drawFrame);

    return () => {
      if (loadDeferredTimer !== null) {
        window.clearTimeout(loadDeferredTimer);
      }
      cancelAnimationFrame(animationFrameId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      motionQuery.removeEventListener('change', handleMotionPreferenceChange);
    };
  }, [shouldRunProceduralCanvas, isLight]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      data-component="vizra-hero-background"
      data-effect="electric-gaze-ascii"
      className={`absolute inset-0 overflow-hidden bg-[#F8F8FA] dark:bg-[#050505] pointer-events-none select-none z-0 ${className}`}
    >
      {/* Layer 1: Optional Drop-In Looping Video Asset */}
      {hasActiveVideo && (
        <video
          autoPlay
          loop
          muted
          playsInline
          preload="metadata"
          poster={posterSrc || undefined}
          onCanPlay={() => setVideoReady(true)}
          onError={() => setVideoFailed(true)}
          style={{ opacity: videoReady ? videoOpacity : 0 }}
          className="absolute inset-0 w-full h-full object-cover transition-opacity duration-1000 ease-out"
        >
          {videoWebmSrc && <source src={videoWebmSrc} type="video/webm" />}
          {videoSrc && <source src={videoSrc} type="video/mp4" />}
        </video>
      )}

      {/* Layer 2: Electric Gaze ASCII-Art Dither Canvas2D Layer */}
      {shouldRunProceduralCanvas && (
        <canvas
          ref={canvasRef}
          className={`absolute inset-0 w-full h-full object-cover ${
            isLight ? 'opacity-30 mix-blend-multiply' : 'opacity-80'
          }`}
        />
      )}

      {/* Layer 3: Measured Atmospheric Vignette & Contrast Scrims for WCAG Legibility */}
      <div
        className="absolute inset-0"
        style={{
          background: isLight
            ? 'radial-gradient(ellipse 85% 65% at 50% 36%, rgba(248, 248, 250, 0.35) 15%, rgba(248, 248, 250, 0.78) 76%, #F8F8FA 100%)'
            : 'radial-gradient(ellipse 85% 65% at 50% 36%, rgba(5, 5, 5, 0.28) 18%, rgba(5, 5, 5, 0.76) 76%, #050505 100%)',
        }}
      />
      <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#F8F8FA] via-[#F8F8FA]/55 dark:from-[#050505] dark:via-[#050505]/55 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#F8F8FA] via-[#F8F8FA]/85 dark:from-[#090909] dark:via-[#090909]/85 to-transparent" />
    </div>
  );
};
