import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Plus } from 'lucide-react';
import { useNotes } from '../../context/GameContext';
import { UserGame } from '../../types';
import { byRecent, isGoal, isNoteDone, noteChecks } from '../../lib/notes';
import { SectionRule } from '../ui';
import { cn } from '../../lib/cn';

/**
 * "Your goals" in a game's details: the notes linked to it, as tick rows with
 * their progress, and a way to start another.
 */
export const GameGoals: React.FC<{ game: UserGame; onOpenNote: () => void }> = ({ game, onOpenNote }) => {
  const { notes } = useNotes();
  const navigate = useNavigate();
  const linked = notes.filter((n) => n.gameIds.includes(game.id)).sort(byRecent);
  const goals = linked.filter(isGoal);
  const finished = goals.filter((n) => isNoteDone(n)).length;

  const go = (to: string) => {
    onOpenNote();
    navigate(to);
  };

  return (
    <section className="flex flex-col gap-3">
      <SectionRule
        title="Your goals"
        count={goals.length > 0 ? `${finished}/${goals.length}` : undefined}
      />
      <div className="flex flex-col">
        {linked.map((note) => {
          const done = isNoteDone(note);
          const { done: ticked, total } = noteChecks(note);
          return (
            <button
              key={note.id}
              type="button"
              onClick={() => go(`/notes/${note.id}`)}
              className="flex min-h-11 items-center gap-3 rounded-sm px-1 text-left hover:bg-white/4"
            >
              <span
                className={cn(
                  'flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px]',
                  done ? 'bg-violet-900' : 'border-2 border-violet-900/35',
                )}
              >
                {done ? <Check size={13} strokeWidth={3} className="text-gray-50" /> : null}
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
                <span className="shrink-0 text-75 tabular-nums text-violet-900">
                  {ticked}/{total}
                </span>
              ) : null}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => go(`/notes/new?game=${encodeURIComponent(game.id)}`)}
          className="flex h-11 items-center gap-2 rounded-sm px-1 text-90 font-bold text-accent-900 hover:bg-accent-700/10"
        >
          <Plus size={15} />
          New goal
        </button>
      </div>
    </section>
  );
};
