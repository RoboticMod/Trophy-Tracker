import React from 'react';
import { cn } from '../../lib/cn';
import { useInView } from '../../lib/useInView';

interface MeterProps {
  /** 0-100. */
  value: number;
  label?: string;
  tone?: 'accent' | 'trophy' | 'positive' | 'violet';
  className?: string;
  /** Paints the fill with a raw colour, for per-platform breakdowns. */
  color?: string;
  /** 3px in a list row, 6px by default, 8px for the one meter a dialog is built around. */
  size?: 's' | 'm' | 'l';
}

const TONE: Record<NonNullable<MeterProps['tone']>, string> = {
  accent: 'bg-accent-700',
  trophy: 'bg-trophy-700',
  positive: 'bg-positive-700',
  violet: 'bg-violet-900',
};

/** Matching bloom per tone, so the fill reads as lit rather than painted. */
const TONE_GLOW: Record<NonNullable<MeterProps['tone']>, string> = {
  accent: 'shadow-[0_0_9px_-2px_var(--color-accent-700)]',
  trophy: 'shadow-[0_0_9px_-2px_var(--color-trophy-700)]',
  positive: 'shadow-[0_0_9px_-2px_var(--color-positive-700)]',
  violet: 'shadow-[0_0_9px_-2px_var(--color-violet-900)]',
};

export const Meter: React.FC<MeterProps> = ({
  value,
  label,
  tone = 'accent',
  className,
  color,
  size = 'm',
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));

  // The sweep up to the figure is the point of a meter, and one that ran while
  // the meter was below the fold is a sweep nobody saw — a game added to a
  // section further down the page used to arrive already full. It waits until
  // it is on screen, and from then on tracks the value as it changes.
  const [ref, seen] = useInView<HTMLDivElement>(0.6);

  return (
    <div
      ref={ref}
      role="meter"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className={cn(
        size === 'l' ? 'h-2' : size === 's' ? 'h-0.75' : 'h-1.5',
        'w-full overflow-hidden rounded-full',
        'bg-gray-300/60 shadow-[inset_0_1px_2px_rgb(0_0_0/0.5)]',
        className,
      )}
    >
      {/* A CSS transition, not an animation library: a library of 150 games
          draws 150 of these, and a JS-driven tween each was real work on a
          phone for a sweep the browser can run on its own. */}
      <div
        // A raw colour carries its own bloom inline, since there is no token
        // class to pair it with.
        style={{
          width: seen ? `${clamped}%` : 0,
          ...(color ? { backgroundColor: color, boxShadow: `0 0 8px -3px ${color}` } : null),
        }}
        className={cn(
          'h-full rounded-full transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
          color ? '' : cn(TONE[tone], TONE_GLOW[tone]),
        )}
      />
    </div>
  );
};
