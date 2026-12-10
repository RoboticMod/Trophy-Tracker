import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Plus } from 'lucide-react';
import { useNotes } from '../../context/GameContext';
import { UserGame } from '../../types';
import { byRecent, isGoal, isNoteDone, noteChecks } from '../../lib/notes';
import { SectionLabel } from '../ui';
import { cn } from '../../lib/cn';

/**
 * "Your goals" on a game's page: the goal notes linked to it as tick rows with
 * their progress, then a way to start another.
 */
export const GameGoals: React.FC<{ game: UserGame; onOpenNote?: () => void }> = ({
  game,
  onOpenNote,
}) => {
  const { notes } = useNotes();
  const navigate = useNavigate();
  const goals = notes.filter((n) => n.gameIds.includes(game.id) && isGoal(n)).sort(byRecent);
  const finished = goals.filter((n) => isNoteDone(n)).length;

  const go = (to: string) => {
    onOpenNote?.();
    navigate(to);
  };

  return (
    <section className="flex min-w-0 flex-col gap-2">
      <SectionLabel
        title="Your goals"
        action={
          goals.length > 0 ? (
            <span className="shrink-0 text-90 font-bold tabular-nums text-violet-900">
              {finished}/{goals.length}
            </span>
          ) : undefined
        }
      />
      <div className="flex flex-col">
        {goals.map((note) => {
          const done = isNoteDone(note);
          const { done: ticked, total } = noteChecks(note);
          return (
            <button
              key={note.id}
              type="button"
              onClick={() => go(`/notes/${note.id}`)}
              className="flex min-h-10 items-center gap-3 rounded-sm text-left hover:bg-white/3"
            >
              <span
                className={cn(
                  'flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-[5px]',
                  done ? 'bg-violet-900' : 'border-2 border-violet-900/35',
                )}
              >
                {done ? <Check size={12} strokeWidth={3.5} className="text-gray-50" /> : null}
              </span>
              <span
                className={cn(
                  'min-w-0 flex-1 truncate text-100',
                  done ? 'text-gray-600 line-through' : 'text-gray-900',
                )}
              >
                {note.title.trim() || 'Untitled'}
              </span>
              {total > 0 && !done ? (
                <span className="shrink-0 text-75 font-bold tabular-nums text-violet-900">
                  {ticked}/{total}
                </span>
              ) : null}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => go(`/notes/new?game=${encodeURIComponent(game.id)}`)}
          className="flex min-h-10 items-center gap-3 rounded-sm text-left text-100 text-gray-600 hover:bg-white/3 hover:text-gray-800"
        >
          <span className="flex w-4.5 justify-center">
            <Plus size={15} />
          </span>
          Add goal
        </button>
      </div>
    </section>
  );
};
