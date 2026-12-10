import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Gamepad2, Plus, Search, SlidersHorizontal } from 'lucide-react';
import { useGame } from '../context/GameContext';
import { UserGame, PLATFORM_IDS } from '../types';
import { PLATFORMS, comparePlatformOrder } from '../lib/constants';
import { completionPercent, isPerfect, meterTone } from '../lib/completion';
import {
  BACKLOG_COLLECTION_ID,
  BEATEN_COLLECTION_ID,
  COMPLETE_COLLECTION_ID,
  PLAYING_COLLECTION_ID,
  collectionName,
  isPermanentCollection,
} from '../lib/collections';
import { GameSortOption, SORT_LABELS, compareGames } from '../lib/sortGames';
import { oneOf } from '../lib/usePersistentState';
import { useSyncedPreference } from '../lib/useSyncedPreference';
import { useIsPhone, useMediaQuery } from '../lib/useMediaQuery';
import { useMainFlush } from '../lib/mainFill';
import { PhoneHeaderAction } from '../lib/phoneHeader';
import { CoverArt } from './CoverArt';
import { MetaLine } from './MetaLine';
import { TrophyCount } from './TrophyCount';
import { GamePage } from './GamePage';
import { shelfShown } from './GameChips';
import { Button, Dialog, EmptyState, Field, Meter, Select, TextInput } from './ui';
import { cn } from '../lib/cn';

const SORT_OPTIONS = [
  'title-asc',
  'recent',
  'achievement-rating-desc',
  'hours-desc',
  'completion-desc',
] as const satisfies readonly GameSortOption[];

type RatingFilter = 'all' | '9+' | '7.5+' | '6+' | '4+' | 'unrated';
const RATING_OPTIONS = [
  { value: 'all', label: 'Any rating' },
  { value: '9+', label: 'Rated 9 or more' },
  { value: '7.5+', label: 'Rated 7.5 or more' },
  { value: '6+', label: 'Rated 6 or more' },
  { value: '4+', label: 'Rated 4 or more' },
  { value: 'unrated', label: 'Unrated only' },
] as const satisfies readonly { value: RatingFilter; label: string }[];
const RATING_MIN: Record<string, number> = { '9+': 9, '7.5+': 7.5, '6+': 6, '4+': 4 };

type PlatformFilter = 'all' | (typeof PLATFORM_IDS)[number];

const SHELF_PILLS = [
  PLAYING_COLLECTION_ID,
  BACKLOG_COLLECTION_ID,
  BEATEN_COLLECTION_ID,
  COMPLETE_COLLECTION_ID,
] as const;

const isString = (v: unknown): v is string => typeof v === 'string';

/** One pill in the shelf row. Gold text for 100%, a folder's colour for a folder. */
const Pill: React.FC<{
  selected: boolean;
  onClick: () => void;
  tone?: 'trophy';
  color?: string;
  children: React.ReactNode;
}> = ({ selected, onClick, tone, color, children }) => (
  <button
    type="button"
    aria-pressed={selected}
    onClick={onClick}
    style={color && !selected ? { color } : undefined}
    className={cn(
      'inline-flex h-7.5 shrink-0 items-center rounded-full px-3 text-90 transition-colors',
      selected
        ? tone === 'trophy'
          ? 'bg-trophy-100 font-bold text-trophy-900'
          : 'bg-accent-200 font-bold text-accent-900'
        : tone === 'trophy'
          ? 'bg-gray-100 text-trophy-900 hover:bg-gray-200'
          : 'bg-gray-100 text-gray-800 hover:bg-gray-200',
    )}
  >
    {children}
  </button>
);

/** A game in the list: art, title and count, a 3px meter; on a phone, its shelf too. */
const Row: React.FC<{
  game: UserGame;
  selected: boolean;
  shelfName: string | null;
  phone: boolean;
  onOpen: (id: string) => void;
}> = ({ game, selected, shelfName, phone, onOpen }) => (
  <li className={phone ? 'border-t border-gray-200 last:border-b' : undefined}>
    <button
      type="button"
      onClick={() => onOpen(game.id)}
      aria-current={selected ? 'page' : undefined}
      className={cn(
        'flex w-full items-center gap-3 text-left transition-colors',
        phone ? 'py-3.5' : 'rounded-md px-3 py-2.5',
        selected ? 'bg-accent-200' : phone ? '' : 'hover:bg-white/3',
      )}
    >
      <CoverArt
        src={game.coverImage}
        title={game.title}
        className="h-9 w-16 shrink-0 rounded-sm bg-gray-200 object-cover"
      />
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="flex min-w-0 items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-100 font-bold text-gray-1000">
            {game.title}
          </span>
          {game.achievementsTotal > 0 ? <TrophyCount game={game} size={13} className="text-75" /> : null}
        </span>
        <Meter value={completionPercent(game)} tone={meterTone(game)} size="s" />
        {phone ? <MetaLine platform={game.platform} parts={[shelfName]} /> : null}
      </span>
    </button>
  </li>
);

/**
 * Library without a list in the URL: every game as rows, and the game page.
 *
 * From 1280 the rows sit in a 360px column beside the selected game's page,
 * each pane scrolling on its own. Below that it is the list or the page, the
 * page with a way back.
 */
export const LibraryBrowser: React.FC<{ gameId?: string }> = ({ gameId }) => {
  const { games, collections, profile, loading, setIsQuickAddOpen } = useGame();
  const navigate = useNavigate();
  const phone = useIsPhone();
  const desktop = !phone;
  const wide = useMediaQuery('(min-width: 80rem)');
  useMainFlush(desktop);

  const [query, setQuery] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [shelf, setShelf] = useSyncedPreference<string>('library-shelf', 'all', isString);
  const [sortBy, setSortBy] = useSyncedPreference<GameSortOption>(
    'library-sort',
    'title-asc',
    oneOf(SORT_OPTIONS),
  );
  const [rating, setRating] = useSyncedPreference<RatingFilter>(
    'library-rating',
    'all',
    oneOf(RATING_OPTIONS.map((o) => o.value)),
  );
  const [platform, setPlatform] = useSyncedPreference<PlatformFilter>(
    'library-platform-filter',
    'all',
    oneOf(['all', ...PLATFORM_IDS] as const),
  );

  const folders = useMemo(() => collections.filter((c) => !isPermanentCollection(c.id)), [collections]);
  const shelfValue =
    shelf === 'all' || SHELF_PILLS.some((id) => id === shelf) || folders.some((f) => f.id === shelf)
      ? shelf
      : 'all';

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return games
      .filter((g) => {
        if (shelfValue === COMPLETE_COLLECTION_ID) {
          if (!isPerfect(g)) return false;
        } else if (shelfValue !== 'all' && !g.collections?.includes(shelfValue)) return false;
        if (platform !== 'all' && g.platform !== platform) return false;
        if (rating === 'unrated' && (g.rating || 0) > 0) return false;
        if (rating in RATING_MIN && (g.rating || 0) < RATING_MIN[rating]) return false;
        if (q && !g.title.toLowerCase().includes(q) && !g.genres.some((x) => x.toLowerCase().includes(q))) {
          return false;
        }
        return true;
      })
      .sort((a, b) => compareGames(a, b, sortBy) || a.title.localeCompare(b.title));
  }, [games, shelfValue, platform, rating, query, sortBy]);

  const requested = gameId ? games.find((g) => g.id === gameId) : undefined;
  // A game deleted (here or on another device) leaves its address behind.
  const gone = Boolean(gameId) && !requested && !loading;
  useEffect(() => {
    if (gone) navigate('/library', { replace: true });
  }, [gone, navigate]);
  // A wide screen always has a page beside the list: the first game, until you pick one.
  const selected = requested ?? (wide ? shown[0] : undefined);
  const showList = wide || !requested;
  const showPage = Boolean(selected) && (wide || Boolean(requested));

  const open = (id: string) => navigate(`/library/${id}`, { replace: wide });

  const filtered = platform !== 'all' || rating !== 'all';
  const filterButton = (
    <button
      type="button"
      aria-label="Sort and filter"
      title="Sort and filter"
      onClick={() => setFiltersOpen(true)}
      className={cn(
        'flex shrink-0 items-center justify-center rounded-control transition-colors',
        phone ? 'h-11 w-11' : 'h-8 w-8 bg-gray-100 hover:bg-gray-200',
        filtered ? 'text-accent-900' : 'text-gray-700',
      )}
    >
      <SlidersHorizontal size={phone ? 18 : 15} />
    </button>
  );

  const list = (
    <div className="flex min-w-0 flex-col gap-3.5">
      {desktop ? (
        <div className="flex items-center gap-3 px-3">
          <h1 className="text-700 font-bold tracking-tight text-gray-1000">Library</h1>
          <span className="text-150 tabular-nums text-gray-600">{games.length}</span>
          <span className="flex-1" />
          {filterButton}
        </div>
      ) : (
        <PhoneHeaderAction>{filterButton}</PhoneHeaderAction>
      )}

      <div className={cn('relative', desktop && 'mx-3')}>
        <Search
          size={16}
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-600"
        />
        <TextInput
          type="search"
          placeholder="Filter games"
          aria-label="Filter games"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-10"
        />
      </div>

      <div className={cn('scroll-row flex items-center gap-1.5', phone ? '-mx-4 px-4' : 'px-3')}>
        <Pill selected={shelfValue === 'all'} onClick={() => setShelf('all')}>
          All
        </Pill>
        {SHELF_PILLS.map((id) => (
          <Pill
            key={id}
            selected={shelfValue === id}
            tone={id === COMPLETE_COLLECTION_ID ? 'trophy' : undefined}
            onClick={() => setShelf(shelfValue === id ? 'all' : id)}
          >
            {id === COMPLETE_COLLECTION_ID ? '100%' : collectionName(id, collections)}
          </Pill>
        ))}
        {phone
          ? folders.map((folder) => (
              <Pill
                key={folder.id}
                selected={shelfValue === folder.id}
                color={folder.color}
                onClick={() => setShelf(shelfValue === folder.id ? 'all' : folder.id)}
              >
                {folder.name}
              </Pill>
            ))
          : null}
      </div>

      {shown.length > 0 ? (
        <ul className={cn('flex flex-col', !phone && 'gap-0.5 pb-6')}>
          {shown.map((game) => {
            const s = shelfShown(game);
            return (
              <Row
                key={game.id}
                game={game}
                selected={!phone && selected?.id === game.id}
                shelfName={s ? (s === COMPLETE_COLLECTION_ID ? '100%' : collectionName(s, collections)) : null}
                phone={phone}
                onOpen={open}
              />
            );
          })}
        </ul>
      ) : !loading ? (
        games.length === 0 ? (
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
          <p className="px-3 py-4 text-90 text-gray-600">No games match</p>
        )
      ) : null}
    </div>
  );

  const filterDialog = (
    <Dialog
      isOpen={filtersOpen}
      onClose={() => setFiltersOpen(false)}
      title="Sort and filter"
      footer={
        <Button variant="accent" size="l" className="w-full md:w-auto" onClick={() => setFiltersOpen(false)}>
          Done
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Sort by">
          {(field) => (
            <Select
              {...field}
              value={sortBy}
              onChange={setSortBy}
              options={SORT_OPTIONS.map((o) => ({ value: o, label: SORT_LABELS[o] }))}
            />
          )}
        </Field>
        <Field label="Platform">
          {(field) => (
          <Select<PlatformFilter>
            {...field}
            value={platform}
            onChange={setPlatform}
            options={[
              { value: 'all', label: 'Any platform' },
              ...[...PLATFORM_IDS]
                .sort((a, b) => comparePlatformOrder(a, b, profile.platformOrder))
                .map((p) => ({ value: p, label: PLATFORMS[p].name })),
            ]}
          />
          )}
        </Field>
        <Field label="Rating">
          {(field) => <Select {...field} value={rating} onChange={setRating} options={RATING_OPTIONS} />}
        </Field>
      </div>
    </Dialog>
  );

  if (phone) {
    return (
      <>
        {requested ? <GamePage key={requested.id} game={requested} /> : list}
        {filterDialog}
      </>
    );
  }

  return (
    <div className="flex h-full min-h-0">
      {showList ? (
        <aside
          className={cn(
            'min-h-0 shrink-0 overflow-y-auto pt-10',
            wide ? 'w-90 border-r border-gray-200 px-3' : 'mx-auto w-full max-w-180 px-9',
          )}
        >
          {list}
        </aside>
      ) : null}
      {showPage && selected ? (
        <div key={selected.id} className="min-h-0 min-w-0 flex-1 overflow-y-auto">
          <GamePage game={selected} backTo={wide ? undefined : '/library'} />
        </div>
      ) : null}
      {filterDialog}
    </div>
  );
};
