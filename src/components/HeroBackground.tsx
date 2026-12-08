import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useTheme } from '../context/ThemeContext';

const HeroBackgroundCanvas = lazy(() =>
  import('./HeroBackgroundCanvas').then((m) => ({ default: m.HeroBackgroundCanvas }))
);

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
  videoSrc?: string;
  videoWebmSrc?: string;
  posterSrc?: string;
  videoOpacity?: number;
  keepEnergyOverlayWithVideo?: boolean;
  className?: string;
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
  const [videoReady, setVideoReady] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [enableCanvas, setEnableCanvas] = useState(false);

  const hasActiveVideo = Boolean((videoSrc || videoWebmSrc) && !videoFailed);
  const shouldRunProceduralCanvas =
    !hasActiveVideo || !videoReady || keepEnergyOverlayWithVideo;

  // Defer loading & mounting the decorative procedural canvas until after LCP / main-thread idle
  useEffect(() => {
    if (!shouldRunProceduralCanvas) return;
    let cancelled = false;
    const activate = () => {
      if (!cancelled) setEnableCanvas(true);
    };

    const idleWin = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    let idleId: number | null = null;
    let timerId: number | null = null;

    if (typeof idleWin.requestIdleCallback === 'function') {
      idleId = idleWin.requestIdleCallback(activate, { timeout: 1200 });
    } else {
      timerId = window.setTimeout(activate, 450);
    }

    return () => {
      cancelled = true;
      if (idleId !== null && typeof idleWin.cancelIdleCallback === 'function') {
        idleWin.cancelIdleCallback(idleId);
      }
      if (timerId !== null) {
        window.clearTimeout(timerId);
      }
    };
  }, [shouldRunProceduralCanvas]);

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

      {/* Layer 2: Lazy-loaded Web-Worker-backed Electric Gaze Dither Canvas2D Layer */}
      {shouldRunProceduralCanvas && enableCanvas && (
        <Suspense fallback={null}>
          <HeroBackgroundCanvas isLight={isLight} containerRef={containerRef} />
        </Suspense>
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
