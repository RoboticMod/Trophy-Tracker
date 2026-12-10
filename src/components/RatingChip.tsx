import React from 'react';
import { formatRating, ratingColor } from '../lib/rating';
import { cn } from '../lib/cn';

/**
 * A game's score on its art: a dark scrim with a hairline ring in the score's
 * own colour, so the verdict reads from across a grid before the digits do.
 * White figures inside — the ring already says how good. A shadow with no
 * offset lifts it off a bright picture.
 *
 * Positioning is the caller's (`className`), e.g. "absolute left-2.5 top-2.5".
 */
export const RatingChip: React.FC<{ rating: number; className?: string }> = ({
  rating,
  className,
}) => (
  <span
    title={`Game rated ${formatRating(rating)} out of 10`}
    className={cn(
      'z-10 inline-flex h-5.5 min-w-8 items-center justify-center rounded-sm bg-gray-25/55 px-1.5 text-75 font-bold tabular-nums text-gray-1000 [text-shadow:0_0_4px_rgb(3_5_10/0.8)] md:h-6 md:min-w-9 md:text-90',
      className,
    )}
    style={{ boxShadow: `inset 0 0 0 1px ${ratingColor(rating)}, 0 0 8px rgb(3 5 10 / 0.75)` }}
  >
    {formatRating(rating)}
  </span>
);
