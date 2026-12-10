import React from 'react';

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
   * there — "panel" gives it the same glass as every card beside it.
   */
  surface?: 'inset' | 'panel';
}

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
}) => (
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
