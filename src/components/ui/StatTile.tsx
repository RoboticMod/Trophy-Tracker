import React from 'react';
import { cn } from '../../lib/cn';

interface StatTileProps {
  label: string;
  value: string;
  /** One line of detail under the number. */
  caption?: string;
  /** Overrides the value ink, for a figure that carries its own verdict. */
  color?: string;
  /**
   * "inset" is a well cut into the panel around it. A tile standing on the page
   * itself has no panel to be cut into, and the well reads as a black hole
   * there — "panel" gives it the same glass as every card beside it. "card" is
   * the flat gray-100 tile of Stats' headline row.
   */
  surface?: 'inset' | 'panel' | 'card';
  /** The value's ink by meaning, for the "card" surface. */
  tone?: 'trophy' | 'accent' | 'violet';
  /** A smaller grey " / 6" after the value. */
  total?: string;
  /** A mark in the top-right corner. */
  corner?: React.ReactNode;
}

const CARD_TONE: Record<NonNullable<StatTileProps['tone']>, string> = {
  trophy: 'text-trophy-900',
  accent: 'text-accent-900',
  violet: 'text-violet-900',
};

/**
 * The compact form of the same idea: label, number, detail, no chrome. Used in
 * a strip where several related figures belong together and a card apiece would
 * break them into separate thoughts.
 */
export const StatTile: React.FC<StatTileProps> = ({
  label,
  value,
  caption,
  color,
  surface = 'inset',
  tone,
  total,
  corner,
}) =>
  surface === 'card' ? (
    <div className="relative rounded-lg bg-gray-100 px-4 py-4 md:px-5.5 md:py-5.5">
      {corner ? <span className="absolute right-4 top-4 md:right-5 md:top-5">{corner}</span> : null}
      <div className="truncate pr-8 text-90 font-bold text-gray-800">{label}</div>
      <div className="mt-2 flex items-baseline gap-1.5 md:mt-2.5">
        <span
          className={cn(
            'text-600 font-bold leading-none tabular-nums md:text-900',
            tone ? CARD_TONE[tone] : 'text-gray-1000',
          )}
        >
          {value}
        </span>
        {total ? (
          <span className="text-90 font-bold tabular-nums text-gray-600 md:text-200">/ {total}</span>
        ) : null}
      </div>
    </div>
  ) : (
  <div
    className={
      surface === 'panel'
        ? 'panel rounded-lg px-3.5 py-3 sm:px-5 sm:py-4'
        : 'panel-inset rounded-md px-3 py-2.5 sm:px-3.5 sm:py-3'
    }
  >
    {/* Same reasoning as the card above: on a phone a clipped label says less
        than a wrapped one. */}
    <div className="eyebrow text-gray-600 line-clamp-2 sm:truncate">{label}</div>
    <div
      className="mt-1.5 text-400 font-bold leading-none tabular-nums text-gray-1000 sm:text-500"
      style={color ? { color } : undefined}
    >
      {value}
    </div>
    {caption ? (
      <div className="mt-1 text-50 text-gray-600 line-clamp-2 sm:truncate">{caption}</div>
    ) : null}
  </div>
);
