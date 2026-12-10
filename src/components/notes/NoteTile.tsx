import React from 'react';
import { NavLink } from 'react-router-dom';
import { useGame } from '../../context/GameContext';
import { Note, noteChecks } from '../../lib/notes';
import { formatDay } from '../../lib/format';
import { Meter } from '../ui';
import { MetaLine } from '../MetaLine';
import { cn } from '../../lib/cn';

/**
 * What a note without checks shows at its foot: its first counter or progress
 * block and the value, else when it was last edited.
 */
function footFor(note: Note): string {
  for (const block of note.blocks) {
    if (block.type === 'counter') {
      return `${block.label.trim() || 'Counter'} ${block.value}${block.goal ? `/${block.goal}` : ''}`;
    }
    if (block.type === 'progress') return `${block.label.trim() || 'Progress'} ${block.value}%`;
  }
  const day = formatDay(note.updatedAt);
  return `Edited ${day === 'Today' || day === 'Yesterday' ? day.toLowerCase() : day}`;
}

/**
 * A note as a card in a grid or a sideways row (Home's Pinned): title, its
 * game or "3 games", then a violet meter and "3/5" — or, with nothing to tick,
 * its first counter or progress value.
 */
export const NoteTile: React.FC<{
  note: Note;
  /** A 2px top edge in this colour: a folder's page shows its notes this way. */
  edgeColor?: string;
  className?: string;
}> = ({ note, edgeColor, className }) => {
  const { games } = useGame();
  const { done, total } = noteChecks(note);
  const linked = note.gameIds.flatMap((id) => games.find((g) => g.id === id) ?? []);
  const single = linked.length === 1 ? linked[0] : null;

  return (
    <NavLink
      to={`/notes/${note.id}`}
      style={edgeColor ? { borderTop: `2px solid ${edgeColor}` } : undefined}
      className={cn(
        'flex min-h-26 min-w-0 flex-col gap-1.5 rounded-lg bg-gray-100 px-4.5 py-4 transition-colors hover:bg-gray-200',
        className,
      )}
    >
      <span className="truncate text-150 font-bold text-gray-900">
        {note.title.trim() || 'Untitled'}
      </span>
      {single ? (
        <MetaLine platform={single.platform} parts={[single.title]} />
      ) : linked.length > 1 ? (
        <MetaLine parts={[`${linked.length} games`]} />
      ) : null}
      <span className="mt-auto flex items-center gap-3 pt-2">
        {total > 0 ? (
          <>
            <Meter value={(done / total) * 100} tone="violet" size="s" label="Checklist progress" />
            <span className="shrink-0 text-75 tabular-nums text-gray-700">
              {done}/{total}
            </span>
          </>
        ) : (
          <span className="truncate text-75 tabular-nums text-gray-600">{footFor(note)}</span>
        )}
      </span>
    </NavLink>
  );
};
