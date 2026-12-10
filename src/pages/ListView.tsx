import React, { useMemo, useState } from 'react';
import { NavLink, Navigate } from 'react-router-dom';
import { Folder, Loader2, Pencil, Play } from 'lucide-react';
import { useGame, useNotes } from '../context/GameContext';
import { Collection, UserGame } from '../types';
import { DEFAULT_COLLECTION_COLOR, PLATFORMS } from '../lib/constants';
import { completionPercent, isPerfect, meterTone } from '../lib/completion';
import {
  BACKLOG_COLLECTION_ID,
  BEATEN_COLLECTION_ID,
  COMPLETE_COLLECTION_ID,
  PLAYING_COLLECTION_ID,
  UNSHELVED_FILTER,
  fileInPermanent,
  isPermanentCollection,
  permanentOf,
} from '../lib/collections';
import { GameSortOption, compareGames } from '../lib/sortGames';
import { byRecent, isGoal, isNoteDone } from '../lib/notes';
import { formatCount, formatDay, formatHours, formatLastPlayed, sumHours } from '../lib/format';
import { oneOf } from '../lib/usePersistentState';
import { useSyncedPreference } from '../lib/useSyncedPreference';
import { useIsPhone } from '../lib/useMediaQuery';
import { PhoneHeaderAction } from '../lib/phoneHeader';
import { SHELF_ICONS } from '../components/CollectionIcon';
import { CoverArt } from '../components/CoverArt';
import { FolderEditDialog } from '../components/FolderDialogs';
import { MetaLine } from '../components/MetaLine';
import { PlatformIcon } from '../components/PlatformIcon';
import { RatingChip } from '../components/RatingChip';
import { SortControl } from '../components/SortControl';
import { TrophyBadge, TrophyPair } from '../components/TrophyBadge';
import { TrophyCount } from '../components/TrophyCount';
import { ShelfChip, shelfShown } from '../components/GameChips';
import { NoteTile } from '../components/notes/NoteTile';
import { Button, Meter, PageHeader, PageIconTone, SectionLabel } from '../components/ui';
import { cn } from '../lib/cn';

/** Goals done and in all, per game: one pass over the notes for a whole page. */
type GoalTally = Map<string, { done: number; total: number }>;

function useGoalTally(): GoalTally {
  const { notes } = useNotes();
  return useMemo(() => {
    const tally: GoalTally = new Map();
    for (const note of notes) {
      if (!isGoal(note)) continue;
      const done = isNoteDone(note);
      for (const id of note.gameIds) {
        const entry = tally.get(id) ?? { done: 0, total: 0 };
        entry.total += 1;
        if (done) entry.done += 1;
        tally.set(id, entry);
      }
    }
    return tally;
  }, [notes]);
}

/** A day in the middle of a sentence: "added yesterday", "added 4 Dec". */
const dayInText = (iso: string) => {
  const day = formatDay(iso);
  return day === 'Today' || day === 'Yesterday' ? day.toLowerCase() : day;
};

/** A game's page, the target a whole card or row links to. */
const gamePath = (game: UserGame) => `/library/${game.id}`;

/**
 * A link stretched over its card, so the card is one target and the controls
 * inside it (Start, + Add) still take their own clicks above it.
 */
const CardLink: React.FC<{ game: UserGame; className?: string; children: React.ReactNode }> = ({
  game,
  className,
  children,
}) => (
  <NavLink
    to={gamePath(game)}
    className={cn('min-w-0 truncate after:absolute after:inset-0 after:content-[""]', className)}
  >
    {children}
  </NavLink>
);

const PageShell: React.FC<{
  title: React.ReactNode;
  count: number;
  icon: React.ReactNode;
  iconTone?: PageIconTone;
  iconColor?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}> = ({ title, count, icon, iconTone, iconColor, action, children }) => {
  const { loading, games } = useGame();
  const phone = useIsPhone();
  return (
    <div className="mx-auto flex max-w-[1760px] flex-col gap-7 md:gap-8">
      {/* On a phone the controls go to the fixed header, and the title is there already. */}
      {phone ? (
        action
      ) : (
        <PageHeader
          title={title}
          count={count}
          icon={icon}
          iconTone={iconTone}
          iconColor={iconColor}
          action={action}
        />
      )}
      {loading && games.length === 0 ? (
        <div className="flex justify-center py-16 text-gray-600">
          <Loader2 size={24} className="animate-spin" aria-label="Loading library" />
        </div>
      ) : (
        children
      )}
    </div>
  );
};

const Empty: React.FC = () => <p className="py-6 text-90 text-gray-600">No games here</p>;

/* -- Playing ---------------------------------------------------------------- */

const PLAYING_SORTS = ['recent', 'hours-desc', 'completion-desc', 'title-asc'] as const;

const PlayingCard: React.FC<{
  game: UserGame;
  goals?: { done: number; total: number };
  phone: boolean;
}> = ({ game, goals, phone }) => {
  const percent = completionPercent(game);
  const meta = [`${formatHours(game.hoursPlayed)} h`, game.lastPlayedAt ? formatLastPlayed(game.lastPlayedAt) : null];
  return (
    <article className="relative flex flex-col overflow-hidden rounded-lg bg-gray-100 transition-colors hover:bg-gray-200">
      <CoverArt
        src={game.coverImage}
        title={game.title}
        className="aspect-[13/4] w-full bg-gray-200 object-cover md:aspect-video"
      />
      <div className="flex flex-1 flex-col gap-3 px-4 pb-4 pt-3.5 md:px-5 md:pb-5 md:pt-4">
        {phone ? (
          <div className="flex items-baseline gap-3">
            <CardLink game={game} className="flex-1 text-150 font-bold text-gray-1000">
              {game.title}
            </CardLink>
            <MetaLine parts={meta} className="shrink-0" />
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <CardLink game={game} className="text-150 font-bold text-gray-1000">
              {game.title}
            </CardLink>
            <MetaLine platform={game.platform} parts={meta} />
          </div>
        )}

        {phone ? (
          <div className="flex items-center gap-3">
            <Meter value={percent} tone={meterTone(game)} size="s" label={`${game.title} progress`} />
            <TrophyCount game={game} size={13} />
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-3">
              <TrophyCount game={game} size={13} />
              <span className="text-75 tabular-nums text-gray-700">{percent}%</span>
            </div>
            <Meter value={percent} tone={meterTone(game)} size="s" label={`${game.title} progress`} />
          </div>
        )}

        {goals ? (
          phone ? (
            <div className="flex items-center gap-3">
              <Meter value={(goals.done / goals.total) * 100} tone="violet" size="s" label="Goals" />
              <span className="shrink-0 text-75 font-bold tabular-nums text-violet-900">
                Goals {goals.done}/{goals.total}
              </span>
            </div>
          ) : (
            <div className="mt-auto flex flex-col gap-2 pt-1">
              <div className="flex items-center justify-between text-75">
                <span className="text-gray-700">Your goals</span>
                <span className="font-bold tabular-nums text-violet-900">
                  {goals.done}/{goals.total}
                </span>
              </div>
              <Meter value={(goals.done / goals.total) * 100} tone="violet" size="s" label="Goals" />
            </div>
          )
        ) : phone ? null : (
          <div className="mt-auto flex items-center justify-between pt-1 text-75">
            <span className="text-gray-600">No goals yet</span>
            <NavLink
              to={`/notes/new?game=${encodeURIComponent(game.id)}`}
              className="relative z-10 text-gray-700 hover:text-accent-900"
            >
              + Add
            </NavLink>
          </div>
        )}
      </div>
    </article>
  );
};

const PlayingPage: React.FC = () => {
  const { games } = useGame();
  const phone = useIsPhone();
  const tally = useGoalTally();
  const [sortBy, setSortBy] = useSyncedPreference<GameSortOption>('playing-sort', 'recent', oneOf(PLAYING_SORTS));
  const shown = useMemo(
    () =>
      games
        .filter((g) => g.collections?.includes(PLAYING_COLLECTION_ID))
        .sort((a, b) => compareGames(a, b, sortBy) || a.title.localeCompare(b.title)),
    [games, sortBy],
  );
  const Icon = SHELF_ICONS[PLAYING_COLLECTION_ID];
  return (
    <PageShell
      title="Playing"
      count={shown.length}
      icon={<Icon size={17} fill="currentColor" />}
      iconTone="accent"
      action={<SortControl id="playing-sort" value={sortBy} onChange={setSortBy} options={PLAYING_SORTS} />}
    >
      {shown.length > 0 ? (
        <div className="grid gap-3 md:grid-cols-2 md:gap-5 xl:grid-cols-3">
          {shown.map((game) => (
            <PlayingCard key={game.id} game={game} goals={tally.get(game.id)} phone={phone} />
          ))}
        </div>
      ) : (
        <Empty />
      )}
    </PageShell>
  );
};

/* -- Backlog ---------------------------------------------------------------- */

const BACKLOG_SORTS = ['added-desc', 'title-asc', 'recent'] as const;
const BACKLOG_COLUMNS = 'grid grid-cols-[minmax(0,1fr)_9rem_11rem_6.5rem_5.5rem] items-center gap-4';

const yearOf = (date?: string) => {
  const year = date ? new Date(date).getFullYear() : NaN;
  return Number.isFinite(year) ? String(year) : null;
};

const BacklogPage: React.FC = () => {
  const { games, updateGame } = useGame();
  const phone = useIsPhone();
  const [sortBy, setSortBy] = useSyncedPreference<GameSortOption>('backlog-sort', 'added-desc', oneOf(BACKLOG_SORTS));
  const shown = useMemo(
    () =>
      games
        .filter((g) => g.collections?.includes(BACKLOG_COLLECTION_ID))
        .sort((a, b) => compareGames(a, b, sortBy) || a.title.localeCompare(b.title)),
    [games, sortBy],
  );
  const start = (game: UserGame) =>
    updateGame(game.id, { collections: fileInPermanent(game.collections ?? [], PLAYING_COLLECTION_ID) });
  const Icon = SHELF_ICONS[BACKLOG_COLLECTION_ID];

  return (
    <PageShell
      title="Backlog"
      count={shown.length}
      icon={<Icon size={17} />}
      action={<SortControl id="backlog-sort" value={sortBy} onChange={setSortBy} options={BACKLOG_SORTS} />}
    >
      {shown.length === 0 ? (
        <Empty />
      ) : phone ? (
        <ul>
          {shown.map((game) => (
            <li key={game.id} className="relative flex items-center gap-3 border-b border-gray-200 py-3 last:border-b-0">
              <CoverArt src={game.coverImage} title={game.title} className="h-9 w-16 shrink-0 rounded-sm bg-gray-200 object-cover" />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <CardLink game={game} className="text-100 font-bold text-gray-1000">
                  {game.title}
                </CardLink>
                <MetaLine
                  platform={game.platform}
                  parts={[`${game.achievementsUnlocked}/${game.achievementsTotal}`, `added ${dayInText(game.addedAt)}`]}
                />
              </div>
              <Button
                iconOnly
                size="l"
                aria-label={`Start ${game.title}`}
                className="relative z-10"
                onClick={() => start(game)}
              >
                <Play size={14} fill="currentColor" />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-col">
          <div className={cn(BACKLOG_COLUMNS, 'border-b border-gray-200 pb-2.5 text-75 font-bold text-gray-600')}>
            <span>Game</span>
            <span>Platform</span>
            <span>Progress</span>
            <span>Added</span>
            <span />
          </div>
          {shown.map((game) => {
            const started = game.achievementsUnlocked > 0;
            return (
              <div key={game.id} className={cn(BACKLOG_COLUMNS, 'relative h-18 border-b border-gray-200 hover:bg-white/2')}>
                <div className="flex min-w-0 items-center gap-4">
                  <CoverArt src={game.coverImage} title={game.title} className="h-13.5 w-24 shrink-0 rounded-sm bg-gray-200 object-cover" />
                  <div className="flex min-w-0 flex-col gap-1">
                    <CardLink game={game} className="text-100 font-bold text-gray-1000">
                      {game.title}
                    </CardLink>
                    <MetaLine parts={[game.genres[0], yearOf(game.releaseDate)]} />
                  </div>
                </div>
                <span className="flex min-w-0 items-center gap-2 text-90 text-gray-800">
                  <PlatformIcon platform={game.platform} size={14} />
                  <span className="truncate">{PLATFORMS[game.platform].name}</span>
                </span>
                <span className="flex items-center gap-3">
                  {started ? (
                    <>
                      <TrophyCount game={game} size={13} className="text-75" />
                      <span className="w-14">
                        <Meter value={completionPercent(game)} size="s" label={`${game.title} progress`} />
                      </span>
                    </>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-75 tabular-nums text-gray-600">
                      <TrophyBadge platform={game.platform} size={13} muted glow={false} />
                      {game.achievementsUnlocked}/{game.achievementsTotal}
                    </span>
                  )}
                </span>
                <span className="text-90 tabular-nums text-gray-700">{formatDay(game.addedAt)}</span>
                <Button size="m" className="relative z-10 justify-self-end" onClick={() => start(game)}>
                  <Play size={12} fill="currentColor" />
                  Start
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </PageShell>
  );
};

/* -- Beaten and 100% -------------------------------------------------------- */

const SHELF_SORTS = ['completed-desc', 'completed-asc', 'hours-desc', 'title-asc'] as const;

const TrophyShelf: React.FC<{ complete: boolean }> = ({ complete }) => {
  const { games } = useGame();
  const phone = useIsPhone();
  const [sortBy, setSortBy] = useSyncedPreference<GameSortOption>(
    complete ? 'complete-sort' : 'beaten-sort',
    'completed-desc',
    oneOf(SHELF_SORTS),
  );
  const shown = useMemo(
    () =>
      games
        .filter((g) => (complete ? isPerfect(g) : g.collections?.includes(BEATEN_COLLECTION_ID)))
        .sort((a, b) => compareGames(a, b, sortBy) || a.title.localeCompare(b.title)),
    [games, sortBy, complete],
  );
  const earned = shown.reduce((sum, g) => sum + g.achievementsUnlocked, 0);
  const shelf = complete ? COMPLETE_COLLECTION_ID : BEATEN_COLLECTION_ID;
  const Icon = SHELF_ICONS[shelf];

  const figures: [string, string][] = [
    [formatCount(shown.length), 'games'],
    ...(complete ? [[formatCount(earned), phone ? 'earned' : 'trophies & achievements'] as [string, string]] : []),
    [`${formatHours(sumHours(shown))} h`, 'played'],
  ];

  return (
    <PageShell
      title={complete ? <span className="text-trophy-900">100%</span> : 'Beaten'}
      count={shown.length}
      icon={<Icon size={17} />}
      iconTone={complete ? 'trophy' : 'positive'}
      action={
        <SortControl
          id={complete ? 'complete-sort' : 'beaten-sort'}
          value={sortBy}
          onChange={setSortBy}
          options={SHELF_SORTS}
          labels={{
            'completed-desc': complete ? 'Date completed' : 'Date beaten',
            'completed-asc': 'Oldest first',
          }}
        />
      }
    >
      <div
        className={cn(
          'flex items-center gap-8 rounded-lg border px-5 py-4 md:gap-12 md:px-6 md:py-5',
          complete ? 'border-trophy-700/30 bg-trophy-100' : 'border-positive-700/30 bg-positive-100',
        )}
      >
        {figures.map(([value, label]) => (
          <div key={label} className="flex flex-col gap-0.5">
            <span
              className={cn(
                'text-500 font-bold tabular-nums md:text-700',
                complete ? 'text-trophy-900' : 'text-positive-900',
              )}
            >
              {value}
            </span>
            <span className="text-75 text-gray-700">{label}</span>
          </div>
        ))}
        <span className="ml-auto">
          {complete ? <TrophyPair size={phone ? 30 : 40} /> : <Icon size={28} className="text-positive-900" />}
        </span>
      </div>

      {shown.length > 0 ? (
        <div className="grid grid-cols-3 gap-x-3 gap-y-5 md:grid-cols-4 md:gap-x-5 lg:grid-cols-5 xl:grid-cols-6">
          {shown.map((game) => (
            <article key={game.id} className="relative flex min-w-0 flex-col gap-1.5">
              <div className="relative overflow-hidden rounded-lg bg-gray-200">
                <CoverArt src={game.coverImage} title={game.title} className="aspect-[3/4] w-full object-cover" />
                {game.rating ? <RatingChip rating={game.rating} className="absolute left-2 top-2" /> : null}
                {complete ? (
                  <TrophyBadge platform={game.platform} size={phone ? 20 : 24} className="absolute right-2 top-2" />
                ) : null}
              </div>
              <CardLink game={game} className="mt-1 text-100 font-bold text-gray-1000">
                {game.title}
              </CardLink>
              <MetaLine
                platform={phone && complete ? undefined : game.platform}
                parts={[
                  complete ? <span className="font-bold text-trophy-900">100%</span> : null,
                  game.completedAt ? formatDay(game.completedAt) : null,
                  phone ? null : `${formatHours(game.hoursPlayed)} h`,
                ]}
              />
            </article>
          ))}
        </div>
      ) : (
        <Empty />
      )}
    </PageShell>
  );
};

/* -- Folder and Unshelved: notes, then games as rows ------------------------- */

const GameRows: React.FC<{ games: UserGame[] }> = ({ games }) => {
  const { collections } = useGame();
  const phone = useIsPhone();
  const tally = useGoalTally();
  return (
    <ul className="border-t border-gray-200">
      {games.map((game) => {
        const shelf = shelfShown(game);
        const goals = tally.get(game.id);
        const meter = (
          <Meter value={completionPercent(game)} tone={meterTone(game)} size="s" label={`${game.title} progress`} />
        );
        return phone ? (
          <li key={game.id} className="relative flex items-center gap-3 border-b border-gray-200 py-3">
            <CoverArt src={game.coverImage} title={game.title} className="h-9 w-16 shrink-0 rounded-sm bg-gray-200 object-cover" />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <div className="flex items-center gap-2">
                <CardLink game={game} className="flex-1 text-100 font-bold text-gray-1000">
                  {game.title}
                </CardLink>
                {shelf ? <ShelfChip shelf={shelf} collections={collections} /> : null}
                <TrophyCount game={game} size={12} className="text-75" />
              </div>
              {meter}
            </div>
          </li>
        ) : (
          <li
            key={game.id}
            className="relative grid h-19.5 grid-cols-[minmax(0,1fr)_6rem_13rem_4.5rem] items-center gap-5 border-b border-gray-200 hover:bg-white/2"
          >
            <div className="flex min-w-0 items-center gap-5">
              <CoverArt src={game.coverImage} title={game.title} className="h-13.5 w-24 shrink-0 rounded-sm bg-gray-200 object-cover" />
              <div className="flex min-w-0 flex-col gap-1">
                <CardLink game={game} className="text-150 font-bold text-gray-1000">
                  {game.title}
                </CardLink>
                <MetaLine platform={game.platform} parts={[`${formatHours(game.hoursPlayed)} h`]} />
              </div>
            </div>
            <span>{shelf ? <ShelfChip shelf={shelf} collections={collections} /> : null}</span>
            <span className="flex items-center gap-3">
              {meter}
              <TrophyCount game={game} size={13} className="text-75" />
            </span>
            <span className="text-right text-75 font-bold tabular-nums text-violet-900">
              {goals ? (
                `Goals ${goals.done}/${goals.total}`
              ) : (
                <span className="font-normal text-gray-500">—</span>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
};

const FolderPage: React.FC<{ folder: Collection }> = ({ folder }) => {
  const { games } = useGame();
  const { notes } = useNotes();
  const phone = useIsPhone();
  const [editing, setEditing] = useState(false);
  const color = folder.color || DEFAULT_COLLECTION_COLOR;
  const folderNotes = notes.filter((n) => n.collectionIds.includes(folder.id)).sort(byRecent);
  const folderGames = games
    .filter((g) => g.collections?.includes(folder.id))
    .sort((a, b) => compareGames(a, b, 'recent') || a.title.localeCompare(b.title));
  const newNote = `/notes/new?folder=${encodeURIComponent(folder.id)}`;

  return (
    <>
      {phone ? (
        <PhoneHeaderAction>
          <button
            type="button"
            aria-label="Edit folder"
            onClick={() => setEditing(true)}
            className="flex h-11 w-11 items-center justify-center rounded-md text-gray-800 hover:bg-white/5"
          >
            <Pencil size={18} />
          </button>
        </PhoneHeaderAction>
      ) : null}
      <PageShell
        title={folder.name}
        count={folderGames.length}
        icon={<span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />}
        iconColor={color}
        action={
          phone ? undefined : (
            <Button size="m" onClick={() => setEditing(true)}>
              <Pencil size={13} />
              Edit folder
            </Button>
          )
        }
      >
        <section className="flex flex-col gap-3.5">
          <SectionLabel
            title={`Notes · ${folderNotes.length}`}
            link={{ to: newNote, label: phone ? '+ New' : '+ New note' }}
          />
          {folderNotes.length > 0 ? (
            phone ? (
              <div className="scroll-row -mx-4 flex gap-3 px-4">
                {folderNotes.map((note) => (
                  <NoteTile key={note.id} note={note} edgeColor={color} className="w-47 shrink-0" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">
                {folderNotes.map((note) => (
                  <NoteTile key={note.id} note={note} edgeColor={color} />
                ))}
              </div>
            )
          ) : null}
        </section>
        <section className="flex flex-col gap-3.5">
          <SectionLabel title={`Games · ${folderGames.length}`} />
          {folderGames.length > 0 ? <GameRows games={folderGames} /> : <Empty />}
        </section>
      </PageShell>
      <FolderEditDialog folder={folder} isOpen={editing} onClose={() => setEditing(false)} />
    </>
  );
};

const UnshelvedPage: React.FC = () => {
  const { games } = useGame();
  const shown = games
    .filter((g) => permanentOf(g.collections) === null)
    .sort((a, b) => a.title.localeCompare(b.title));
  return (
    <PageShell title="Unshelved" count={shown.length} icon={<Folder size={17} />}>
      {shown.length > 0 ? <GameRows games={shown} /> : <Empty />}
    </PageShell>
  );
};

/**
 * One shelf or folder as its own page, at `/library?list=`. Each shelf is laid
 * out for what it holds: Playing as cards with goals, Backlog as rows with a
 * Start button, Beaten and 100% as a cover shelf, a folder as its notes then
 * its games.
 */
export const ListView: React.FC<{ list: string }> = ({ list }) => {
  const { collections, loading } = useGame();
  switch (list) {
    case PLAYING_COLLECTION_ID:
      return <PlayingPage />;
    case BACKLOG_COLLECTION_ID:
      return <BacklogPage />;
    case BEATEN_COLLECTION_ID:
      return <TrophyShelf complete={false} />;
    case COMPLETE_COLLECTION_ID:
      return <TrophyShelf complete />;
    case UNSHELVED_FILTER:
      return <UnshelvedPage />;
  }
  const folder = collections.find((c) => c.id === list && !isPermanentCollection(c.id));
  if (folder) return <FolderPage key={folder.id} folder={folder} />;
  // A folder that is gone (deleted here or elsewhere) has nothing to show.
  return loading && collections.length === 0 ? null : <Navigate to="/library" replace />;
};
