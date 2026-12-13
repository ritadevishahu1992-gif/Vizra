import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

export interface LiquidGlassToggleProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Component 02 — Liquid Glass Toggle (Surface Tension)
 * Global Dark Mode / Light Mode switch with smooth CSS spring-curve transition
 * and WCAG 2.2 AA accessible switch semantics.
 */
export const LiquidGlassToggle: React.FC<LiquidGlassToggleProps> = ({
  className = '',
  size = 'md',
}) => {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  const dimensions =
    size === 'sm'
      ? { width: 'w-12', height: 'h-7', knob: 'w-5 h-5', icon: 11, xDark: 22, xLight: 2 }
      : size === 'lg'
      ? { width: 'w-20', height: 'h-10', knob: 'w-7 h-7', icon: 15, xDark: 42, xLight: 3 }
      : { width: 'w-14', height: 'h-8', knob: 'w-6 h-6', icon: 13, xDark: 26, xLight: 2 };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={`Dark mode (${isDark ? 'On' : 'Off'})`}
      onClick={toggleTheme}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggleTheme();
        }
      }}
      className={`min-h-[44px] min-w-[48px] inline-flex items-center justify-center rounded-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#eb3b2d] select-none shrink-0 ${className}`}
    >
      <span
        className={`relative overflow-hidden inline-flex items-center rounded-full p-0.5 transition-colors duration-200 ${dimensions.width} ${dimensions.height} ${
          isDark
            ? 'bg-[#141418] hover:bg-[#1B1B21] border border-white/[0.12] hover:border-white/[0.2]'
            : 'bg-neutral-200 hover:bg-neutral-300/80 border border-neutral-300'
        }`}
      >
        <span
          style={{
            transform: `translateX(${isDark ? dimensions.xDark : dimensions.xLight}px)`,
          }}
          className={`relative rounded-full flex items-center justify-center transition-[transform,background-color] duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${dimensions.knob} ${
            isDark
              ? 'bg-[#26262E] text-neutral-100 border border-white/[0.16] shadow-sm'
              : 'bg-white text-amber-600 border border-neutral-200 shadow-sm'
          }`}
        >
          {isDark ? (
            <Moon size={dimensions.icon} className="text-neutral-200" aria-hidden="true" />
          ) : (
            <Sun size={dimensions.icon} className="text-amber-600" aria-hidden="true" />
          )}
        </span>
      </span>
    </button>
  );
};
