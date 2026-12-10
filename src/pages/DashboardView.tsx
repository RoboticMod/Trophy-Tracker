import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Gamepad2, Plus } from 'lucide-react';
import { useGame, useNotes } from '../context/GameContext';
import { useNotifications } from '../context/NotificationsContext';
import { CoverArt } from '../components/CoverArt';
import { MetaLine } from '../components/MetaLine';
import { TrophyCount } from '../components/TrophyCount';
import { awardNounFor } from '../components/TrophyBadge';
import { NoteTile } from '../components/notes/NoteTile';
import { isPerfect, completionPercent, meterTone } from '../lib/completion';
import { BEATEN_COLLECTION_ID, PLAYING_COLLECTION_ID } from '../lib/collections';
import { compareGames } from '../lib/sortGames';
import { Note, byRecent, doneAt, isGoal, isNoteDone } from '../lib/notes';
import { UserGame } from '../types';
import { Button, EmptyState, Meter, PageHeader, SectionLabel } from '../components/ui';
import { formatDay, formatHours, formatLastPlayed } from '../lib/format';
import { useIsPhone } from '../lib/useMediaQuery';
import { cn } from '../lib/cn';

/** Rows in Recent. */
const RECENT_ROWS = 10;

type RecentKind = 'trophy' | 'goal' | 'perfect' | 'beaten';

interface RecentItem {
  id: string;
  kind: RecentKind;
  at: string;
  text: string;
  /** The game it concerns, after a "·". */
  game?: string;
  onOpen: () => void;
}

const CHIP_LABEL: Record<RecentKind, string> = {
  trophy: 'Trophy',
  goal: 'Goal',
  perfect: '100%',
  beaten: 'Beaten',
};

const CHIP_CLASS: Record<RecentKind, string> = {
  trophy: 'bg-accent-200 text-accent-900',
  goal: 'bg-violet-100 text-violet-900',
  perfect: 'bg-trophy-100 text-trophy-900',
  beaten: 'bg-positive-100 text-positive-900',
};

/** Goals linked to a game: done, and how many. */
type GoalTally = { done: number; total: number };

/**
 * One Playing game: art, title with its count, a 3px meter, then hours and
 * when it was last played, with violet "Goals 1/2" at the end.
 */
const PlayingRow: React.FC<{
  game: UserGame;
  goals?: GoalTally;
  phone: boolean;
  onOpen: () => void;
}> = ({ game, goals, phone, onOpen }) => (
  <li className="border-t border-gray-200 last:border-b">
    <button
      type="button"
      onClick={onOpen}
      className="group flex w-full items-center gap-4 py-3.5 text-left md:gap-4 md:py-3.5"
    >
      <CoverArt
        src={game.coverImage}
        title={game.title}
        className={cn(
          'shrink-0 rounded-md bg-gray-200 object-cover',
          phone ? 'h-9 w-16' : 'h-15.75 w-28',
        )}
      />
      <span className="flex min-w-0 flex-1 flex-col gap-2">
        <span className="flex min-w-0 items-center gap-3">
          <span className="min-w-0 flex-1 truncate text-150 font-bold text-gray-1000 group-hover:text-accent-900">
            {game.title}
          </span>
          {game.achievementsTotal > 0 ? <TrophyCount game={game} /> : null}
        </span>
        <Meter value={completionPercent(game)} tone={meterTone(game)} size="s" label={`${game.title} progress`} />
        <span className="flex min-w-0 items-center gap-3">
          <MetaLine
            platform={game.platform}
            className="flex-1"
            parts={[
              phone || !game.hoursPlayed ? null : `${formatHours(game.hoursPlayed)} h`,
              formatLastPlayed(game.lastPlayedAt),
            ]}
          />
          {goals && goals.total > 0 ? (
            <span className="shrink-0 text-75 font-bold tabular-nums text-violet-900">
              Goals {goals.done}/{goals.total}
            </span>
          ) : null}
        </span>
      </span>
    </button>
  </li>
);

/** One event in Recent: a chip of fixed width, the text, the day. */
const RecentRow: React.FC<{ item: RecentItem }> = ({ item }) => (
  <li className="border-t border-gray-200 last:border-b">
    <button
      type="button"
      onClick={item.onOpen}
      className="flex min-h-13 w-full items-center gap-3 py-3 text-left hover:bg-white/2"
    >
      <span
        className={cn(
          'inline-flex h-5.5 w-15 shrink-0 items-center justify-center rounded-sm text-75 font-bold',
          CHIP_CLASS[item.kind],
        )}
      >
        {CHIP_LABEL[item.kind]}
      </span>
      <span className="min-w-0 flex-1 truncate text-100 text-gray-900">
        {item.text}
        {item.game ? (
          <>
            <span className="text-gray-600"> · </span>
            {item.game}
          </>
        ) : null}
      </span>
      <span className="shrink-0 text-75 tabular-nums text-gray-600">{formatDay(item.at)}</span>
    </button>
  </li>
);

/**
 * Home: pinned notes, what you are playing, and what happened lately.
 *
 * A wide screen puts Now playing and Recent side by side under the pins; a
 * phone stacks them, the pins becoming a sideways row.
 */
export const DashboardView: React.FC = () => {
  const { games, loading, goToGame, setIsQuickAddOpen } = useGame();
  const { notes } = useNotes();
  const { notifications } = useNotifications();
  const phone = useIsPhone();
  const navigate = useNavigate();

  const pinned = useMemo(() => notes.filter((n) => n.pinned).sort(byRecent), [notes]);

  const playing = useMemo(
    () =>
      games
        .filter((g) => g.collections?.includes(PLAYING_COLLECTION_ID))
        .sort((a, b) => compareGames(a, b, 'recent') || a.title.localeCompare(b.title)),
    [games],
  );

  /** Each game's goals, for "Goals 1/2" on its row. */
  const goalsByGame = useMemo(() => {
    const tally = new Map<string, GoalTally>();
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

  /** Awards from the bell, goals finished, and games beaten — newest first. */
  const recent = useMemo(() => {
    const byId = new Map(games.map((g) => [g.id, g]));
    const items: RecentItem[] = [];

    for (const n of notifications) {
      const game = byId.get(n.gameId);
      if (!game) continue;
      const gained = n.to - n.from;
      items.push(
        n.completed
          ? { id: n.id, kind: 'perfect', at: n.at, text: game.title, onOpen: () => goToGame(game.id) }
          : {
              id: n.id,
              kind: 'trophy',
              at: n.at,
              text: `+${gained} ${awardNounFor(game.platform, gained).toLowerCase()}`,
              game: game.title,
              onOpen: () => goToGame(game.id),
            },
      );
    }

    const goalGame = (note: Note) => {
      const linked = note.gameIds.flatMap((id) => byId.get(id) ?? []);
      return linked.length === 1 ? linked[0].title : linked.length > 1 ? `${linked.length} games` : undefined;
    };
    for (const note of notes) {
      if (!isGoal(note) || !isNoteDone(note)) continue;
      items.push({
        id: `goal-${note.id}`,
        kind: 'goal',
        at: doneAt(note),
        text: note.title.trim() || 'Untitled',
        game: goalGame(note),
        onOpen: () => navigate(`/notes/${note.id}`),
      });
    }

    // A beaten game's date is its "Date completed", when one was given.
    for (const game of games) {
      if (!game.completedAt || isPerfect(game) || !game.collections?.includes(BEATEN_COLLECTION_ID)) continue;
      items.push({
        id: `beaten-${game.id}`,
        kind: 'beaten',
        at: game.completedAt,
        text: game.title,
        onOpen: () => goToGame(game.id),
      });
    }

    return items
      .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
      .slice(0, RECENT_ROWS);
  }, [notifications, notes, games, goToGame, navigate]);

  const empty = !loading && games.length === 0 && notes.length === 0;

  const pinnedSection =
    pinned.length > 0 ? (
      <section className="flex flex-col gap-3.5 md:gap-4">
        <SectionLabel title="Pinned" link={phone ? undefined : { to: '/notes', label: 'All notes' }} />
        {phone ? (
          <div className="scroll-row -mx-4 flex gap-3 px-4">
            {pinned.map((note) => (
              <NoteTile key={note.id} note={note} className="w-55 shrink-0" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-4">
            {pinned.map((note) => (
              <NoteTile key={note.id} note={note} />
            ))}
          </div>
        )}
      </section>
    ) : null;

  const playingSection = (
    <section className="flex min-w-0 flex-col gap-3.5 md:gap-4">
      <SectionLabel
        title="Now playing"
        link={phone || playing.length === 0 ? undefined : { to: '/library?list=playing', label: 'Playing' }}
      />
      {playing.length > 0 ? (
        <ul>
          {playing.map((game) => (
            <PlayingRow
              key={game.id}
              game={game}
              goals={goalsByGame.get(game.id)}
              phone={phone}
              onOpen={() => goToGame(game.id)}
            />
          ))}
        </ul>
      ) : (
        <p className="border-y border-gray-200 py-4 text-90 text-gray-600">Nothing in progress</p>
      )}
    </section>
  );

  const recentSection =
    recent.length > 0 ? (
      <section className="flex min-w-0 flex-col gap-3.5 md:gap-4">
        <SectionLabel title="Recent" />
        <ul>
          {recent.map((item) => (
            <RecentRow key={item.id} item={item} />
          ))}
        </ul>
      </section>
    ) : null;

  return (
    <div className="flex flex-col gap-7 md:gap-10">
      <PageHeader title="Home" />

      {empty ? (
        <EmptyState
          icon={<Gamepad2 size={24} />}
          title="Your library is empty"
          action={
            <Button variant="accent" onClick={() => setIsQuickAddOpen(true)}>
              <Plus size={14} />
              Add game
            </Button>
          }
        />
      ) : (
        <>
          {pinnedSection}
          <div className="grid gap-7 md:gap-10 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] xl:gap-12">
            {playingSection}
            {recentSection}
          </div>
        </>
      )}
    </div>
  );
};
