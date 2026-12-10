import React from 'react';
import { UserGame } from '../types';
import { isPerfect } from '../lib/completion';
import { TrophyBadge } from './TrophyBadge';
import { cn } from '../lib/cn';

/**
 * A game's award count, the way it reads everywhere: the platform's mark,
 * muted until the game is at 100%, then "38/42" — gold once it is.
 */
export const TrophyCount: React.FC<{
  game: Pick<UserGame, 'platform' | 'achievementsUnlocked' | 'achievementsTotal'>;
  size?: number;
  className?: string;
}> = ({ game, size = 14, className }) => {
  const perfect = isPerfect(game);
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 text-90 font-bold tabular-nums',
        perfect ? 'text-trophy-900' : 'text-gray-800',
        className,
      )}
    >
      <TrophyBadge platform={game.platform} size={size} muted={!perfect} glow={false} />
      {game.achievementsUnlocked}/{game.achievementsTotal}
    </span>
  );
};
