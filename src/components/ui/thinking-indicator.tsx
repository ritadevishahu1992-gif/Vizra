import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { cn } from '@/lib/utils';
import { playThinkingCompleteCue, playThinkingStartCue } from '../../utils/uiSoundCues';

export interface ThinkingIndicatorProps {
  /** Ordered list of status words to cycle through while processing */
  words?: string[];
  /** Cycle interval in milliseconds (default: 3200ms) */
  interval?: number;
  /** Whether to render the animated morphing gradient sparkle icon (default: true) */
  showIcon?: boolean;
  /** Play subtle start/complete audio cues when system audio is not muted (default: true) */
  soundEnabled?: boolean;
  /** Play completion cue automatically on unmount (can be controlled by parent to skip on error/cancel) */
  playCompleteOnUnmount?: boolean;
  /** Optional className for container layout adjustments */
  className?: string;
}

const DEFAULT_WORDS = ['Thinking', 'Reasoning', 'Planning'];

// Morphing 4-point sparkle paths with matched SVG command structure for smooth interpolation
const SPARKLE_PATHS = [
  'M12 2.2 C12.8 7.8 16.2 11.2 21.8 12 C16.2 12.8 12.8 16.2 12 21.8 C11.2 16.2 7.8 12.8 2.2 12 C7.8 11.2 11.2 7.8 12 2.2 Z',
  'M12 3.8 C13.9 8.1 15.9 10.1 20.2 12 C15.9 13.9 13.9 15.9 12 20.2 C10.1 15.9 8.1 13.9 3.8 12 C8.1 10.1 10.1 8.1 12 3.8 Z',
  'M12 1.8 C12.5 8.2 15.8 11.5 22.2 12 C15.8 12.5 12.5 15.8 12 22.2 C11.5 15.8 8.2 12.5 1.8 12 C8.2 11.5 11.5 8.2 12 1.8 Z',
  'M12 2.2 C12.8 7.8 16.2 11.2 21.8 12 C16.2 12.8 12.8 16.2 12 21.8 C11.2 16.2 7.8 12.8 2.2 12 C7.8 11.2 11.2 7.8 12 2.2 Z',
];

interface SparkleIconProps {
  reducedMotion: boolean;
}

const MorphingSparkleIcon: React.FC<SparkleIconProps> = ({ reducedMotion }) => {
  const rawId = useId();
  const gradientId = `thinking-sparkle-grad-${rawId.replace(/:/g, '')}`;

  return (
    <span
      aria-hidden="true"
      className="relative inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center"
    >
      <motion.svg
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-[18px] w-[18px] overflow-visible"
        animate={
          reducedMotion
            ? undefined
            : {
                rotate: [0, 12, -8, 0],
                scale: [1, 1.07, 0.96, 1],
              }
        }
        transition={
          reducedMotion
            ? undefined
            : {
                duration: 3.6,
                repeat: Infinity,
                ease: 'easeInOut',
              }
        }
      >
        <defs>
          <linearGradient
            id={gradientId}
            x1="2"
            y1="2"
            x2="22"
            y2="22"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#eb3b2d" />
            <stop offset="52%" stopColor="#f43f5e" />
            <stop offset="100%" stopColor="#fb923c" />
          </linearGradient>
        </defs>

        <motion.path
          d={SPARKLE_PATHS[0]}
          fill={`url(#${gradientId})`}
          animate={
            reducedMotion
              ? undefined
              : {
                  d: SPARKLE_PATHS,
                }
          }
          transition={
            reducedMotion
              ? undefined
              : {
                  duration: 2.8,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }
          }
        />

        {/* Secondary micro-sparkle accent */}
        <motion.circle
          cx="19.2"
          cy="4.8"
          r="1.35"
          fill={`url(#${gradientId})`}
          animate={
            reducedMotion
              ? { opacity: 0.7 }
              : {
                  opacity: [0.25, 0.95, 0.25],
                  scale: [0.7, 1.15, 0.7],
                }
          }
          transition={
            reducedMotion
              ? undefined
              : {
                  duration: 2.2,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }
          }
          style={{ transformOrigin: '19.2px 4.8px' }}
        />
      </motion.svg>
    </span>
  );
};

export const ThinkingIndicator: React.FC<ThinkingIndicatorProps> = ({
  words = DEFAULT_WORDS,
  interval = 3200,
  showIcon = true,
  soundEnabled = true,
  playCompleteOnUnmount = true,
  className,
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const soundEnabledRef = useRef(soundEnabled);
  const playCompleteRef = useRef(playCompleteOnUnmount);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
    playCompleteRef.current = playCompleteOnUnmount;
  }, [soundEnabled, playCompleteOnUnmount]);

  // Subtle start & completion audio cues respecting system-wide mute settings
  useEffect(() => {
    if (!soundEnabledRef.current) return;
    const mountedAt = Date.now();
    playThinkingStartCue();

    return () => {
      if (soundEnabledRef.current && playCompleteRef.current && Date.now() - mountedAt >= 120) {
        playThinkingCompleteCue();
      }
    };
  }, []);

  const safeWords = useMemo(() => {
    const cleaned = Array.isArray(words)
      ? words.map((w) => w.trim()).filter(Boolean)
      : [];
    return cleaned.length > 0 ? cleaned : DEFAULT_WORDS;
  }, [words]);

  const safeInterval = useMemo(
    () => (Number.isFinite(interval) ? Math.max(400, interval) : 3200),
    [interval]
  );

  // Reserve the width of the longest word to prevent horizontal layout shifts on word change
  const longestWord = useMemo(
    () =>
      safeWords.reduce(
        (longest, word) => (word.length > longest.length ? word : longest),
        safeWords[0]
      ),
    [safeWords]
  );

  const [activeIndex, setActiveIndex] = useState(0);

  // Reset index cleanly if the words list shrinks or changes
  useEffect(() => {
    setActiveIndex(0);
  }, [safeWords]);

  useEffect(() => {
    if (safeWords.length <= 1) return;

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % safeWords.length);
    }, safeInterval);

    return () => window.clearInterval(timer);
  }, [safeWords, safeInterval]);

  const currentWord = safeWords[activeIndex % safeWords.length] ?? DEFAULT_WORDS[0];

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      data-testid="omnia-thinking-indicator"
      className={cn(
        'inline-flex items-center gap-2 py-1 text-sm font-medium leading-5 select-none',
        className
      )}
    >
      {/* Screen-reader live announcement */}
      <span className="sr-only">{currentWord}</span>

      {showIcon && <MorphingSparkleIcon reducedMotion={prefersReducedMotion} />}

      {/* Fixed-footprint grid slot prevents horizontal/vertical CLS during word transitions */}
      <span
        aria-hidden="true"
        className="relative inline-grid items-center overflow-hidden py-0.5"
      >
        <span className="col-start-1 row-start-1 invisible whitespace-nowrap pointer-events-none select-none tracking-tight">
          {longestWord}
        </span>

        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={currentWord}
            initial={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 0, y: 6, filter: 'blur(2px)' }
            }
            animate={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 1, y: 0, filter: 'blur(0px)' }
            }
            exit={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 0, y: -6, filter: 'blur(2px)' }
            }
            transition={{
              duration: prefersReducedMotion ? 0 : 0.24,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="col-start-1 row-start-1 inline-flex items-center whitespace-nowrap tracking-tight"
          >
            {prefersReducedMotion ? (
              <span className="text-zinc-600 dark:text-zinc-300">
                {currentWord}
              </span>
            ) : (
              <motion.span
                className="inline-block bg-[length:240%_100%] bg-clip-text text-transparent [--shimmer-base:#52525b] [--shimmer-peak:#09090b] dark:[--shimmer-base:#8b8b96] dark:[--shimmer-peak:#ffffff]"
                style={{
                  backgroundImage:
                    'linear-gradient(100deg, var(--shimmer-base) 25%, var(--shimmer-peak) 50%, var(--shimmer-base) 75%)',
                }}
                initial={{ backgroundPosition: '120% 50%' }}
                animate={{ backgroundPosition: '-120% 50%' }}
                transition={{
                  duration: 2.1,
                  repeat: Infinity,
                  ease: 'linear',
                }}
              >
                {currentWord}
              </motion.span>
            )}
          </motion.span>
        </AnimatePresence>
      </span>
    </div>
  );
};

export default ThinkingIndicator;
