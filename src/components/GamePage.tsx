import React, { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ExternalLink, FileText, Pencil, Trash2 } from 'lucide-react';
import { useGame, useNotes } from '../context/GameContext';
import { UserGame } from '../types';
import { completionPercent, isPerfect, meterTone } from '../lib/completion';
import { byRecent, isNoteDone, noteChecks } from '../lib/notes';
import { EditGameModal, GameInfoModal } from '../lib/lazyDialogs';
import { PhoneHeaderAction } from '../lib/phoneHeader';
import { useIsPhone } from '../lib/useMediaQuery';
import { useCelebration } from '../lib/useCelebration';
import { Celebration } from './Celebration';
import { CoverArt } from './CoverArt';
import { GameChips } from './GameChips';
import { RatingChip } from './RatingChip';
import { TrophyBadge, awardNoun } from './TrophyBadge';
import { GameGoals } from './notes/GameGoals';
import { NoteTile } from './notes/NoteTile';
import { Button, Meter, SectionLabel } from './ui';
import { cn } from '../lib/cn';

/**
 * One game, as a page: a banner with its art fading into the page, the title
 * and chips; then its trophies, your goals, the notes about it alone and the
 * notes it shares with other games.
 *
 * Edit and Store details open the existing dialogs. Delete sits at the foot,
 * behind one confirming click.
 */
export const GamePage: React.FC<{
  game: UserGame;
  /** Where a back control goes, where the page has no header of its own to hold one. */
  backTo?: string;
  className?: string;
}> = ({ game, backTo, className }) => {
  const { collections, deleteGame, added } = useGame();
  // A completion waiting to be celebrated plays here, unless the dialog
  // announcing this same game is open over the page and plays it instead.
  const burst = useCelebration(game, added?.gameId !== game.id);
  const { notes } = useNotes();
  const navigate = useNavigate();
  const phone = useIsPhone();

  const [editOpen, setEditOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  useEffect(() => setConfirmDelete(false), [game.id]);

  const perfect = isPerfect(game);
  const percent = completionPercent(game);
  const linked = notes.filter((n) => n.gameIds.includes(game.id)).sort(byRecent);
  const ownNotes = linked.filter((n) => n.gameIds.length === 1);
  const sharedNotes = linked.filter((n) => n.gameIds.length > 1);

  const storeButton = (
    <Button buttonStyle="fill" variant="secondary" size="m" onClick={() => setInfoOpen(true)}>
      <ExternalLink size={14} />
      Store details
    </Button>
  );
  const editButton = (
    <Button variant="accent" size="m" onClick={() => setEditOpen(true)}>
      <Pencil size={14} />
      Edit
    </Button>
  );

  return (
    <div className={cn('flex min-w-0 flex-col', className)}>
      {phone ? (
        <PhoneHeaderAction>
          <button
            type="button"
            aria-label="Store details"
            onClick={() => setInfoOpen(true)}
            className="flex h-11 w-11 items-center justify-center rounded-md text-gray-800 hover:bg-white/5"
          >
            <ExternalLink size={18} />
          </button>
          <span className="pr-1">{editButton}</span>
        </PhoneHeaderAction>
      ) : null}

      {/* Banner --------------------------------------------------------------- */}
      <div
        className={cn(
          'relative flex flex-col justify-end overflow-hidden',
          phone ? '-mx-4 -mt-3 h-45 px-4 pb-1' : 'h-65 px-12 pb-2',
        )}
      >
        <CoverArt
          src={game.coverImage}
          title={game.title}
          className="absolute inset-0 h-full w-full object-cover opacity-45"
        />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-gray-50/40 via-gray-50/70 to-gray-50" />
        {burst !== null ? <Celebration key={burst} platform={game.platform} scale="large" /> : null}
        {!phone ? (
          <div className="absolute inset-x-12 top-5 flex items-center gap-2">
            {backTo ? (
              <NavLink
                to={backTo}
                className="mr-auto inline-flex h-8 items-center gap-1 rounded-sm pr-2 text-90 font-bold text-gray-800 hover:text-gray-1000"
              >
                <ChevronLeft size={16} />
                Library
              </NavLink>
            ) : (
              <span className="mr-auto" />
            )}
            {storeButton}
            {editButton}
          </div>
        ) : null}
        <div className="relative flex flex-col gap-2.5">
          <h1 className="flex items-center gap-3 text-700 font-bold tracking-tight text-gray-1000 md:text-900">
            <span className="min-w-0">{game.title}</span>
            {game.rating ? <RatingChip rating={game.rating} /> : null}
          </h1>
          <GameChips game={game} collections={collections} />
        </div>
      </div>

      {/* Body ----------------------------------------------------------------- */}
      <div className={cn('flex flex-col gap-8 md:gap-10', phone ? 'pt-6' : 'px-12 pb-16 pt-10')}>
        <div className="grid gap-8 md:gap-12 xl:grid-cols-2">
          <section className="flex min-w-0 flex-col gap-3">
            <SectionLabel title={awardNoun(game.platform)} />
            <div className="flex items-center gap-3">
              <TrophyBadge platform={game.platform} size={phone ? 36 : 44} muted={!perfect} />
              <span className="flex items-baseline gap-2 tabular-nums">
                <span
                  className={cn(
                    'text-1000 font-bold leading-none',
                    perfect ? 'text-trophy-900' : 'text-gray-1000',
                  )}
                >
                  {game.achievementsUnlocked}
                </span>
                <span className="text-500 font-bold text-gray-600">/ {game.achievementsTotal}</span>
              </span>
              <span
                className={cn(
                  'ml-auto text-150 font-bold tabular-nums',
                  perfect ? 'text-trophy-900' : 'text-gray-800',
                )}
              >
                {percent}%
              </span>
            </div>
            <Meter value={percent} tone={meterTone(game)} label={`${game.title} progress`} />
          </section>

          <GameGoals game={game} />
        </div>

        <section className="flex min-w-0 flex-col gap-3.5">
          <SectionLabel
            title="Notes"
            action={
              <NavLink
                to={`/notes/new?game=${encodeURIComponent(game.id)}`}
                className="shrink-0 text-90 text-accent-900 hover:text-accent-1000"
              >
                + {phone ? 'New' : 'New note'}
              </NavLink>
            }
          />
          {ownNotes.length > 0 ? (
            phone ? (
              <div className="scroll-row -mx-4 flex gap-3 px-4">
                {ownNotes.map((note) => (
                  <NoteTile key={note.id} note={note} className="w-55 shrink-0" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4 2xl:grid-cols-3">
                {ownNotes.map((note) => (
                  <NoteTile key={note.id} note={note} />
                ))}
              </div>
            )
          ) : null}
          {game.notes ? (
            <p className="whitespace-pre-wrap rounded-lg bg-gray-100 px-4.5 py-4 text-90 leading-5 text-gray-800">
              {game.notes}
            </p>
          ) : null}
        </section>

        {sharedNotes.length > 0 ? (
          <section className="flex min-w-0 flex-col gap-3">
            <SectionLabel title="Linked notes" />
            <ul>
              {sharedNotes.map((note) => {
                const { done, total } = noteChecks(note);
                return (
                  <li key={note.id} className="border-t border-gray-200 last:border-b">
                    <button
                      type="button"
                      onClick={() => navigate(`/notes/${note.id}`)}
                      className="flex min-h-12 w-full items-center gap-3 text-left hover:bg-white/2"
                    >
                      <FileText size={16} className="shrink-0 text-gray-600" />
                      <span className="min-w-0 flex-1 truncate text-100 text-gray-900">
                        {note.title.trim() || 'Untitled'}
                      </span>
                      {total > 0 ? (
                        <span className="shrink-0 text-75 font-bold tabular-nums text-violet-900">
                          {isNoteDone(note) ? total : done}/{total}
                        </span>
                      ) : null}
                      <ChevronRight size={16} className="shrink-0 text-gray-600" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}

        <div className="flex items-center gap-2 pt-2">
          {confirmDelete ? (
            <>
              <span className="text-90 text-gray-800">Delete this game permanently?</span>
              <Button
                variant="negative"
                size="m"
                onClick={() => {
                  deleteGame(game.id);
                  navigate('/library', { replace: true });
                }}
              >
                Delete
              </Button>
              <Button buttonStyle="subtle" size="m" onClick={() => setConfirmDelete(false)}>
                Keep
              </Button>
            </>
          ) : (
            <Button
              variant="negative"
              buttonStyle="subtle"
              size="m"
              className="-ml-4"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 size={14} />
              Delete game
            </Button>
          )}
        </div>
      </div>

      <EditGameModal game={game} isOpen={editOpen} onClose={() => setEditOpen(false)} />
      <GameInfoModal
        game={game}
        isOpen={infoOpen}
        onClose={() => setInfoOpen(false)}
        onEdit={() => {
          setInfoOpen(false);
          setEditOpen(true);
        }}
      />
    </div>
  );
};
