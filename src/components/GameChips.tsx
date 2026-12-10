import React from 'react';
import { Clock } from 'lucide-react';
import { Collection, UserGame } from '../types';
import { DEFAULT_COLLECTION_COLOR, PLATFORMS } from '../lib/constants';
import {
  COMPLETE_COLLECTION_ID,
  PERMANENT_CHIP_CLASS,
  PermanentCollectionId,
  collectionName,
  isPermanentCollection,
  permanentOf,
} from '../lib/collections';
import { isPerfect } from '../lib/completion';
import { formatHours } from '../lib/format';
import { PlatformIcon } from './PlatformIcon';
import { cn } from '../lib/cn';

const CHIP = 'inline-flex h-6 shrink-0 items-center gap-1.5 rounded-sm px-2 text-75 font-bold';

/** The shelf a game shows as: 100% whenever it is perfect, else its shelf. */
export const shelfShown = (game: UserGame): PermanentCollectionId | null =>
  isPerfect(game) ? COMPLETE_COLLECTION_ID : permanentOf(game.collections);

/** A shelf as a flat chip in its own colour. */
export const ShelfChip: React.FC<{ shelf: PermanentCollectionId; collections: Collection[] }> = ({
  shelf,
  collections,
}) => (
  <span className={cn(CHIP, PERMANENT_CHIP_CLASS[shelf])}>
    {shelf === COMPLETE_COLLECTION_ID ? '100%' : collectionName(shelf, collections)}
  </span>
);

/** A folder as a chip tinted with its colour. */
export const FolderChip: React.FC<{ folder: Collection }> = ({ folder }) => {
  const color = folder.color || DEFAULT_COLLECTION_COLOR;
  return (
    <span
      className={CHIP}
      style={{ color, backgroundColor: `color-mix(in srgb, ${color} 14%, transparent)` }}
    >
      {folder.name}
    </span>
  );
};

/**
 * Everything a game page says about a game in one row: its shelf, platform,
 * hours, then each folder it is in.
 */
export const GameChips: React.FC<{ game: UserGame; collections: Collection[] }> = ({
  game,
  collections,
}) => {
  const shelf = shelfShown(game);
  const folders = collections.filter(
    (c) => !isPermanentCollection(c.id) && game.collections?.includes(c.id),
  );
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {shelf ? <ShelfChip shelf={shelf} collections={collections} /> : null}
      <span className={cn(CHIP, 'bg-gray-200 text-gray-800')}>
        <PlatformIcon platform={game.platform} size={12} />
        {PLATFORMS[game.platform].name}
      </span>
      {game.hoursPlayed > 0 ? (
        <span className={cn(CHIP, 'bg-gray-200 text-gray-800')}>
          <Clock size={12} />
          {formatHours(game.hoursPlayed)} h
        </span>
      ) : null}
      {folders.map((folder) => (
        <FolderChip key={folder.id} folder={folder} />
      ))}
    </div>
  );
};
