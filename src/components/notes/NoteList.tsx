import React from 'react';
import { NavLink } from 'react-router-dom';
import { Pin } from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { Note, isNoteDone, noteChecks } from '../../lib/notes';
import { Meter } from '../ui';
import { cn } from '../../lib/cn';

/**
 * One note in a list: title, its game (or "N games"), then a meter and 3/5.
 * Done shows a green meter and "Done"; an idea with no checks says "Idea".
 */
export const NoteCard: React.FC<{ note: Note; active?: boolean }> = ({ note, active }) => {
  const { games } = useGame();
  const { done, total } = noteChecks(note);
  const finished = isNoteDone(note);
  const linked = note.gameIds.filter((id) => games.some((g) => g.id === id));
  const gameLine =
    linked.length === 1
      ? games.find((g) => g.id === linked[0])?.title
      : linked.length > 1
        ? `${linked.length} games`
        : null;

  return (
    <NavLink
      to={`/notes/${note.id}`}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex flex-col gap-1.5 rounded-tile px-3.5 py-3.5 transition-colors',
        active ? 'bg-gray-200 ring-1 ring-gray-400' : 'hover:bg-white/4',
      )}
    >
      <span className="flex items-start gap-2">
        <span className="min-w-0 flex-1 text-200 font-bold leading-5 text-gray-1000">
          {note.title.trim() || 'Untitled'}
        </span>
        {note.pinned ? <Pin size={13} className="mt-0.5 shrink-0 fill-current text-trophy-900" /> : null}
      </span>
      {gameLine ? <span className="truncate text-75 text-gray-700">{gameLine}</span> : null}
      {finished ? (
        <span className="flex items-center gap-2.5 pt-1">
          <Meter value={100} tone="positive" label="Done" />
          <span className="shrink-0 text-75 text-positive-900">Done</span>
        </span>
      ) : total > 0 ? (
        <span className="flex items-center gap-2.5 pt-1">
          <Meter value={(done / total) * 100} tone="violet" label="Checklist progress" />
          <span className="shrink-0 text-75 tabular-nums text-gray-700">
            {done}/{total}
          </span>
        </span>
      ) : note.status === 'idea' ? (
        <span className="text-75 text-gray-600">Idea</span>
      ) : null}
    </NavLink>
  );
};
