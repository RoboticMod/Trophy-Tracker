import React, { useMemo, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { BarChart3, Check, ChevronDown, ChevronUp, GripVertical } from 'lucide-react';
import { useGame, useNotes } from '../context/GameContext';
import { PLATFORMS, comparePlatformOrder } from '../lib/constants';
import {
  BACKLOG_COLLECTION_ID,
  BEATEN_COLLECTION_ID,
  PLAYING_COLLECTION_ID,
  collectionName,
  isPermanentCollection,
} from '../lib/collections';
import { isPerfect } from '../lib/completion';
import { Note, NoteDifficulty, doneAt, isGoal, isNoteDone } from '../lib/notes';
import { formatCount, formatDay } from '../lib/format';
import { oneOf } from '../lib/usePersistentState';
import { useSyncedPreference } from '../lib/useSyncedPreference';
import { useIsPhone } from '../lib/useMediaQuery';
import { PhoneHeaderAction } from '../lib/phoneHeader';
import { PLATFORM_IDS } from '../types';
import { PlatformIcon } from '../components/PlatformIcon';
import { TrophyPair } from '../components/TrophyBadge';
import { EmptyState, Meter, PageHeader, SectionLabel, Select, StatTile } from '../components/ui';
import { cn } from '../lib/cn';

/* -------------------------------------------------------------------------- */
/* Period                                                                      */
/* -------------------------------------------------------------------------- */

const PERIODS = ['all', 'year', 'month'] as const;
type Period = (typeof PERIODS)[number];

const PERIOD_LABEL: Record<Period, string> = {
  all: 'All time',
  year: 'This year',
  month: 'This month',
};

/** Whether a moment falls in the period. Nothing dated is never in a bounded one. */
const inPeriod = (iso: string | undefined, period: Period): boolean => {
  if (period === 'all') return true;
  if (!iso) return false;
  const when = new Date(iso);
  const now = new Date();
  return (
    when.getFullYear() === now.getFullYear() &&
    (period === 'year' || when.getMonth() === now.getMonth())
  );
};

/* -------------------------------------------------------------------------- */
/* Sections                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * The sections, in the order they appear until you change it. A stored
 * `statsOrder` from before 0.27.0 names ids that are gone ("headline",
 * "distribution", "activity"); those are dropped and the new ones appended.
 */
const SECTIONS = [
  { id: 'lists', name: 'Games by list' },
  { id: 'platforms', name: 'Earned by platform' },
  { id: 'folders', name: 'Goals by folder' },
  { id: 'toughest', name: 'Toughest goals done' },
] as const;

const DEFAULT_STATS_ORDER = SECTIONS.map((s) => s.id) as string[];
const sectionName = (id: string) => SECTIONS.find((s) => s.id === id)?.name ?? id;

/** Rows in Toughest goals done. */
const TOUGHEST_ROWS = 5;

const DIFFICULTY_RANK: Record<NoteDifficulty, number> = { brutal: 0, hard: 1, easy: 2 };
const rankOf = (note: Note) => (note.difficulty ? DIFFICULTY_RANK[note.difficulty] : 3);

/** One labelled bar: label (or a dot/icon and label), a 6px bar, the figure. */
const BarRow: React.FC<{
  label: React.ReactNode;
  value: number;
  tone?: 'accent' | 'trophy' | 'positive' | 'violet';
  color?: string;
  figure: React.ReactNode;
}> = ({ label, value, tone, color, figure }) => (
  <div className="grid min-h-8 grid-cols-[7.75rem_minmax(0,1fr)_2.5rem] items-center gap-3 md:grid-cols-[9.75rem_minmax(0,1fr)_4.5rem] md:gap-0">
    <span className="flex min-w-0 items-center gap-2 text-100 text-gray-800">{label}</span>
    <Meter value={value} tone={tone} color={color} />
    <span className="text-right text-100 font-bold tabular-nums text-gray-1000">{figure}</span>
  </div>
);

/** Share of the biggest figure in a group, so the longest bar fills its track. */
const shareOf = (value: number, max: number) => (max > 0 ? (value / max) * 100 : 0);

/**
 * Stats: four headline tiles and four sections, all following one period.
 *
 * The period cannot honestly filter what was earned: only the counts are
 * synced, never when each award was unlocked. So Earned is always all time.
 */
export const StatsView: React.FC = () => {
  const { games, collections, profile, sidebarConfig, updateSidebarConfig } = useGame();
  const { notes } = useNotes();
  const phone = useIsPhone();
  const [period, setPeriod] = useSyncedPreference<Period>('stats-period', 'all', oneOf(PERIODS));
  const [isReordering, setIsReordering] = useState(false);

  /**
   * A stored order can be stale both ways: it may name a section that is gone,
   * and it will not name one added since. Keep the known ones, append the rest.
   */
  const storedOrder = sidebarConfig?.statsOrder;
  const order = useMemo(() => {
    const kept = (storedOrder ?? []).filter((id) => DEFAULT_STATS_ORDER.includes(id));
    return [...kept, ...DEFAULT_STATS_ORDER.filter((id) => !kept.includes(id))];
  }, [storedOrder]);

  const moveSection = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= order.length) return;
    const next = [...order];
    [next[index], next[target]] = [next[target], next[index]];
    updateSidebarConfig({ statsOrder: next });
  };

  /* -- Figures --------------------------------------------------------------- */

  /** Games added in the period. */
  const added = useMemo(() => games.filter((g) => inPeriod(g.addedAt, period)), [games, period]);
  /** Games that reached 100% in the period (all of them, for all time). */
  const perfect = useMemo(
    () => games.filter((g) => isPerfect(g) && (period === 'all' || inPeriod(g.completedAt, period))),
    [games, period],
  );
  const earned = useMemo(() => games.reduce((sum, g) => sum + g.achievementsUnlocked, 0), [games]);

  const goals = useMemo(() => notes.filter(isGoal), [notes]);
  /** Goals finished in the period. */
  const goalsDone = useMemo(
    () => goals.filter((n) => isNoteDone(n) && inPeriod(doneAt(n), period)),
    [goals, period],
  );
  /** Goals that were open at some point in the period: made then, or finished then. */
  const goalsInPeriod = useMemo(
    () =>
      period === 'all'
        ? goals
        : goals.filter((n) => inPeriod(n.createdAt, period) || goalsDone.includes(n)),
    [goals, goalsDone, period],
  );

  const onShelf = (id: string) => added.filter((g) => g.collections?.includes(id)).length;
  const listRows = [
    {
      key: 'playing',
      label: collectionName(PLAYING_COLLECTION_ID, collections),
      value: onShelf(PLAYING_COLLECTION_ID),
      tone: 'accent' as const,
    },
    {
      key: 'backlog',
      label: collectionName(BACKLOG_COLLECTION_ID, collections),
      value: onShelf(BACKLOG_COLLECTION_ID),
      color: 'var(--color-gray-600)',
    },
    {
      key: 'beaten',
      label: collectionName(BEATEN_COLLECTION_ID, collections),
      value: onShelf(BEATEN_COLLECTION_ID),
      tone: 'positive' as const,
    },
    { key: 'perfect', label: '100%', value: perfect.length, tone: 'trophy' as const },
  ];
  const listMax = Math.max(...listRows.map((r) => r.value));

  const platformRows = PLATFORM_IDS.map((platform) => ({
    platform,
    value: games
      .filter((g) => g.platform === platform)
      .reduce((sum, g) => sum + g.achievementsUnlocked, 0),
    count: games.filter((g) => g.platform === platform).length,
  }))
    .filter((row) => row.count > 0)
    .sort((a, b) => comparePlatformOrder(a.platform, b.platform, profile.platformOrder));
  const platformMax = Math.max(0, ...platformRows.map((r) => r.value));

  const folderRows = useMemo(() => {
    const folders = collections.filter((c) => !isPermanentCollection(c.id));
    const tally = (list: Note[]) => ({
      done: list.filter((n) => goalsDone.includes(n)).length,
      total: list.length,
    });
    const rows = folders.map((folder) => ({
      key: folder.id,
      name: folder.name,
      color: folder.color,
      ...tally(goalsInPeriod.filter((n) => n.collectionIds.includes(folder.id))),
    }));
    const loose = tally(
      goalsInPeriod.filter((n) => !n.collectionIds.some((id) => folders.some((f) => f.id === id))),
    );
    return [
      ...rows,
      { key: 'none', name: 'No folder', color: 'var(--color-gray-400)', ...loose },
    ].filter((row) => row.total > 0);
  }, [collections, goalsInPeriod, goalsDone]);

  const toughest = useMemo(
    () =>
      [...goalsDone]
        .sort((a, b) => rankOf(a) - rankOf(b) || doneAt(b).localeCompare(doneAt(a)))
        .slice(0, TOUGHEST_ROWS),
    [goalsDone],
  );

  if (games.length === 0 && goals.length === 0) {
    return (
      <div className="flex flex-col gap-8 md:gap-10">
        <PageHeader title="Stats" />
        <EmptyState icon={<BarChart3 size={24} />} title="No statistics yet" />
      </div>
    );
  }

  /* -- Sections ---------------------------------------------------------------- */

  const lists = (
    <div className="flex flex-col gap-1">
      {listRows.map((row) => (
        <BarRow
          key={row.key}
          label={<span className="truncate">{row.label}</span>}
          value={shareOf(row.value, listMax)}
          tone={row.tone}
          color={row.color}
          figure={formatCount(row.value)}
        />
      ))}
    </div>
  );

  const platforms = (
    <div className="flex flex-col gap-1">
      {platformRows.map((row) => (
        <BarRow
          key={row.platform}
          label={
            <>
              <PlatformIcon platform={row.platform} size={14} className="text-gray-800" />
              <span className="truncate">{PLATFORMS[row.platform].name}</span>
            </>
          }
          value={shareOf(row.value, platformMax)}
          tone="accent"
          figure={formatCount(row.value)}
        />
      ))}
    </div>
  );

  const folders =
    folderRows.length > 0 ? (
      <div className="flex flex-col gap-1">
        {folderRows.map((row) => (
          <BarRow
            key={row.key}
            label={
              <>
                <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: row.color }} />
                <span className="truncate">{row.name}</span>
              </>
            }
            value={(row.done / row.total) * 100}
            tone="violet"
            figure={`${row.done}/${row.total}`}
          />
        ))}
      </div>
    ) : null;

  const gameFor = (note: Note) => {
    const linked = note.gameIds.flatMap((id) => games.find((g) => g.id === id) ?? []);
    return linked.length === 1 ? linked[0] : null;
  };

  const toughestList =
    toughest.length > 0 ? (
      <ul>
        {toughest.map((note) => {
          const game = gameFor(note);
          return (
            <li key={note.id} className="border-t border-gray-200 last:border-b">
              <NavLink
                to={`/notes/${note.id}`}
                className="flex min-h-12 items-center gap-3 py-3 hover:bg-white/2"
              >
                <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] bg-violet-900">
                  <Check size={11} strokeWidth={3.5} className="text-gray-50" />
                </span>
                <span className="min-w-0 flex-1 truncate text-100 text-gray-900">
                  {note.title.trim() || 'Untitled'}
                </span>
                {game && !phone ? (
                  <span className="flex min-w-0 max-w-[40%] items-center gap-1.5 text-75 text-gray-700">
                    <PlatformIcon platform={game.platform} size={12} className="text-gray-700" />
                    <span className="truncate">{game.title}</span>
                  </span>
                ) : null}
                <span className="w-12 shrink-0 text-right text-75 tabular-nums text-gray-600">
                  {formatDay(doneAt(note))}
                </span>
              </NavLink>
            </li>
          );
        })}
      </ul>
    ) : null;

  const content: Record<string, React.ReactNode> = {
    lists,
    platforms: platformRows.length > 0 ? platforms : null,
    folders,
    toughest: toughestList,
  };

  const periodSelect = (
    <Select<Period>
      chip
      active={false}
      aria-label="Period"
      value={period}
      onChange={setPeriod}
      options={PERIODS.map((p) => ({ value: p, label: PERIOD_LABEL[p] }))}
    />
  );

  return (
    <div className="flex flex-col gap-6 md:gap-10">
      {phone ? (
        <PhoneHeaderAction>
          {periodSelect}
          <button
            type="button"
            onClick={() => setIsReordering((open) => !open)}
            aria-pressed={isReordering}
            aria-label={isReordering ? 'Done reordering' : 'Reorder sections'}
            title={isReordering ? 'Done reordering' : 'Reorder sections'}
            className={cn(
              'flex h-11 w-11 items-center justify-center rounded-md transition-colors',
              isReordering ? 'bg-accent-200 text-accent-900' : 'text-gray-700 hover:bg-white/5',
            )}
          >
            <GripVertical size={18} />
          </button>
        </PhoneHeaderAction>
      ) : (
        <PageHeader title="Stats" action={periodSelect} />
      )}

      <div className="grid grid-cols-2 gap-2.5 md:gap-4 xl:grid-cols-4">
        <StatTile surface="card" label="Games" value={formatCount(added.length)} />
        <StatTile
          surface="card"
          label="At 100%"
          value={formatCount(perfect.length)}
          tone="trophy"
          corner={<TrophyPair size={18} />}
        />
        <StatTile surface="card" label="Earned" value={formatCount(earned)} tone="accent" />
        <StatTile
          surface="card"
          label="Your goals"
          value={formatCount(goalsDone.length)}
          total={formatCount(goalsInPeriod.length)}
          tone="violet"
        />
      </div>

      <div className="grid gap-6 md:gap-10 xl:grid-cols-2 xl:gap-x-14">
        {order.map((id, index) => {
          const body = content[id];
          if (!body && !isReordering) return null;
          return (
            <section key={id} className="flex min-w-0 flex-col gap-3 md:gap-4">
              <SectionLabel
                title={sectionName(id)}
                action={
                  isReordering ? (
                    <span className="-my-3 flex shrink-0">
                      <button
                        type="button"
                        onClick={() => moveSection(index, -1)}
                        disabled={index === 0}
                        aria-label={`Move ${sectionName(id)} up`}
                        className="flex h-11 w-11 items-center justify-center rounded-md text-gray-800 disabled:text-gray-500"
                      >
                        <ChevronUp size={18} />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSection(index, 1)}
                        disabled={index === order.length - 1}
                        aria-label={`Move ${sectionName(id)} down`}
                        className="flex h-11 w-11 items-center justify-center rounded-md text-gray-800 disabled:text-gray-500"
                      >
                        <ChevronDown size={18} />
                      </button>
                    </span>
                  ) : undefined
                }
              />
              {body}
            </section>
          );
        })}
      </div>
    </div>
  );
};
