import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
  useNavigationType,
  useSearchParams,
} from 'react-router-dom';
import { ChevronLeft, CloudOff, RefreshCw, X } from 'lucide-react';
import { useGame } from '../context/GameContext';
import { GameAddedDialog } from './GameAddedDialog';
import { GameMovedDialog } from './GameMovedDialog';
import { QuickAddModal, prefetchDialogs } from '../lib/lazyDialogs';
import { NotificationBell } from './NotificationBell';
import { UserGame } from '../types';
import { APP_NAME } from '../lib/constants';
import { isPerfect } from '../lib/completion';
import { VOLUME_PREF_KEY, adoptSoundVolume } from '../lib/sound';
import { useSync } from '../context/SyncContext';
import { relativeTime } from '../lib/format';
import {
  BACKLOG_COLLECTION_ID,
  BEATEN_COLLECTION_ID,
  COMPLETE_COLLECTION_ID,
  PLAYING_COLLECTION_ID,
  collectionName,
  isPermanentCollection,
  listFromParam,
  listParamFor,
  permanentOf,
} from '../lib/collections';
import { Button } from './ui';
import { SHELF_ICONS } from './CollectionIcon';
import { cn } from '../lib/cn';
import { useMediaQuery } from '../lib/useMediaQuery';
import { Wordmark } from './Wordmark';
import { ProfileMenu } from './ProfileMenu';
import { PhoneHeaderContext } from '../lib/phoneHeader';
import { MainFillContext, MainFlushContext } from '../lib/mainFill';
import { TABS, tabFor } from '../lib/navigation';
import { AddMenu } from './AddMenu';
import { GlobalSearch } from './GlobalSearch';
import { NewFolderDialog } from './FolderDialogs';

/**
 * How long a followed game is given to turn up on the current page before the
 * app decides this page is not where it went. Past the card exit animation: a
 * re-filed game's old card is still in the document for its 200ms fade.
 */
const FOLLOW_LOOKUP_MS = 300;

/** Pages with a route but no tab, and the name the phone header gives them. */
const UNTABBED_TITLES: Record<string, string> = {
  '/settings': 'Settings',
  '/setup': 'Set up your library',
};

/** Library, filtered to the shelf a game is on — where its card can be seen. */
const shelfFor = (game: UserGame): string => {
  if (isPerfect(game)) return `/library?list=${listParamFor(COMPLETE_COLLECTION_ID)}`;
  const shelf = permanentOf(game.collections);
  return shelf ? `/library?list=${listParamFor(shelf)}` : '/library';
};

/** The sidebar's shelf rows, in the order a game moves through them. */
const SHELF_ROWS = [
  PLAYING_COLLECTION_ID,
  BACKLOG_COLLECTION_ID,
  BEATEN_COLLECTION_ID,
  COMPLETE_COLLECTION_ID,
] as const;

/** The lit rule along the top edge of the current bottom-bar item. */
const ActiveRule: React.FC = () => (
  <span
    aria-hidden
    className="absolute inset-x-3.5 top-0 h-0.5 rounded-full bg-accent-800 shadow-[0_0_9px_-1px_var(--color-accent-700)]"
  />
);

/**
 * A sidebar row: icon or dot, then a label. 40px for tabs, 36px for lists.
 * Lit in accent, except 100% (gold) and a folder (a quiet grey: its dot
 * already carries the colour).
 */
const SideLink: React.FC<{
  to: string;
  active: boolean;
  tall?: boolean;
  tone?: 'trophy' | 'folder';
  children: React.ReactNode;
}> = ({ to, active, tall, tone, children }) => (
  <NavLink
    to={to}
    aria-current={active ? 'page' : undefined}
    className={cn(
      'flex items-center gap-3 rounded-control px-3 text-90 transition-colors',
      tall ? 'h-10' : 'h-9',
      active
        ? tone === 'trophy'
          ? 'bg-trophy-100 font-bold text-trophy-900'
          : tone === 'folder'
            ? 'bg-gray-200 font-bold text-gray-900'
            : 'bg-accent-200 font-bold text-accent-900'
        : tone === 'trophy'
          ? 'text-trophy-900 hover:bg-white/5'
          : 'text-gray-800 hover:bg-white/5 hover:text-gray-1000',
    )}
  >
    {children}
  </NavLink>
);

export const AppLayout: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const {
    isQuickAddOpen,
    setIsQuickAddOpen,
    games,
    collections,
    isOnline,
    pendingWrites,
    error,
    needsSetup,
    dismissError,
    loading,
    follow,
    sidebarConfig,
  } = useGame();

  const desktop = useMediaQuery('(min-width: 64rem)');
  const canGoBack = typeof window !== 'undefined' && window.history.length > 1;

  /* -- Where we are --------------------------------------------------------- */
  const tab = tabFor(location.pathname);
  const listParam = location.pathname === '/library' ? listFromParam(params.get('list')) : null;
  const noteId = location.pathname.match(/^\/notes\/([^/]+)/)?.[1] ?? null;
  const gameId = location.pathname.match(/^\/library\/([^/]+)/)?.[1] ?? null;
  const pageGame = gameId ? games.find((g) => g.id === gameId) : undefined;

  /** Deeper than a tab: a note, a game, a filtered list, Settings. Shows back. */
  const deep = Boolean(noteId || pageGame || listParam || UNTABBED_TITLES[location.pathname]);

  const pageTitle = noteId
    ? 'Notes'
    : pageGame
      ? pageGame.title
      : listParam
      ? listParam === 'unshelved'
        ? 'Unshelved'
        : collectionName(listParam, collections)
      : (UNTABBED_TITLES[location.pathname] ?? tab?.name ?? APP_NAME);

  const folders = useMemo(
    () => collections.filter((c) => !isPermanentCollection(c.id)),
    [collections],
  );

  /* -- Following a game onto the page it landed on --------------------------- */
  const followContext = useRef({ games, pathname: location.pathname, search: location.search, navigate });
  followContext.current = { games, pathname: location.pathname, search: location.search, navigate };

  useEffect(() => {
    if (!follow) return;
    // On a game's own page the move is shown in place.
    if (/^\/library\/[^/]+/.test(followContext.current.pathname)) return;
    const timer = window.setTimeout(() => {
      const { games: library, pathname, search, navigate: go } = followContext.current;
      if (document.querySelector(`[data-game-id="${CSS.escape(follow.gameId)}"]`)) return;
      const game = library.find((g) => g.id === follow.gameId);
      if (!game) return;
      const destination = shelfFor(game);
      if (destination !== pathname + search) go(destination);
    }, FOLLOW_LOOKUP_MS);
    return () => window.clearTimeout(timer);
  }, [follow]);

  /* -- Sound level from the profile, for a device with none of its own ------- */
  useEffect(() => {
    if (loading) return;
    adoptSoundVolume(sidebarConfig?.prefs?.[VOLUME_PREF_KEY]);
  }, [loading, sidebarConfig]);

  /* -- Sync ----------------------------------------------------------------- */
  const sync = useSync();
  const syncing = sync.running || loading;
  const syncTitle = !isOnline
    ? 'Offline — changes are queued'
    : syncing
      ? 'Syncing…'
      : `${pendingWrites > 0 ? `${pendingWrites} change(s) waiting · ` : ''}Sync now${
          sync.lastRunAt ? ` — last synced ${relativeTime(sync.lastRunAt)}` : ''
        }`;
  const runSync = () => {
    if (!syncing && isOnline) void sync.syncEverything();
  };

  /* -- Dialogs -------------------------------------------------------------- */
  const [addMounted, setAddMounted] = useState(false);
  useEffect(() => {
    if (isQuickAddOpen) setAddMounted(true);
  }, [isQuickAddOpen]);
  useEffect(() => prefetchDialogs(), []);
  const [newFolderOpen, setNewFolderOpen] = useState(false);

  /* -- Page slots ----------------------------------------------------------- */
  const [headerSlot, setHeaderSlot] = useState<HTMLElement | null>(null);
  const mainRef = useRef<HTMLElement>(null);

  const [fillClaims, setFillClaims] = useState(0);
  const claimFill = useCallback(() => {
    setFillClaims((n) => n + 1);
    return () => setFillClaims((n) => n - 1);
  }, []);
  /** A page that lays out its own panes edge to edge (Notes on a wide screen). */
  const [flushClaims, setFlushClaims] = useState(0);
  const claimFlush = useCallback(() => {
    setFlushClaims((n) => n + 1);
    return () => setFlushClaims((n) => n - 1);
  }, []);
  const flush = flushClaims > 0;

  /* -- Scroll per history entry --------------------------------------------- */
  const navigationType = useNavigationType();
  const scrollPositions = useRef(new Map<string, number>());
  const currentKey = useRef(location.key);
  currentKey.current = location.key;

  useEffect(() => {
    const main = mainRef.current;
    if (!main) return;
    let frame = 0;
    const save = () => {
      frame = 0;
      scrollPositions.current.set(currentKey.current, main.scrollTop);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(save);
    };
    main.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      if (frame) cancelAnimationFrame(frame);
      main.removeEventListener('scroll', onScroll);
    };
  }, []);

  useLayoutEffect(() => {
    const main = mainRef.current;
    if (!main) return;
    const saved = navigationType === 'POP' ? scrollPositions.current.get(location.key) : undefined;
    if (saved === undefined) {
      main.scrollTo({ top: 0 });
      return;
    }
    const until = performance.now() + 600;
    let frame = 0;
    const restore = () => {
      main.scrollTop = saved;
      if (Math.abs(main.scrollTop - saved) > 1 && performance.now() < until) {
        frame = requestAnimationFrame(restore);
      }
    };
    restore();
    const stop = () => cancelAnimationFrame(frame);
    main.addEventListener('wheel', stop, { once: true, passive: true });
    main.addEventListener('touchstart', stop, { once: true, passive: true });
    return () => {
      stop();
      main.removeEventListener('wheel', stop);
      main.removeEventListener('touchstart', stop);
    };
  }, [location.key, navigationType]);

  const openAdd = {
    onNewNote: () => navigate('/notes/new'),
    onAddGame: () => setIsQuickAddOpen(true),
    onNewFolder: () => setNewFolderOpen(true),
  };

  /** The editor brings its own block toolbar on a phone, in place of the bar. */
  const hideBottomBar = !desktop && Boolean(noteId);

  return (
    <div className="relative flex h-dvh w-full overflow-hidden bg-gray-50 text-gray-900">
      <div aria-hidden className="app-ambient" />

      {/* Desktop sidebar --------------------------------------------------- */}
      {desktop ? (
        <aside className="relative z-20 flex w-58 shrink-0 flex-col border-r border-gray-200 bg-gray-100/88">
          <div className="flex min-h-0 flex-1 flex-col gap-5.5 overflow-y-auto px-3.5 pb-3 pt-5">
          <div className="flex items-center justify-between gap-2 pl-1.5">
            <NavLink to="/" aria-label={`${APP_NAME} home`} className="min-w-0 rounded-md hover:opacity-80">
              <Wordmark size="xs" />
            </NavLink>
            <AddMenu {...openAdd} size="desktop" />
          </div>

          <GlobalSearch />

          <nav aria-label="Main" className="flex flex-col gap-0.5">
            {TABS.map((t) => {
              const Icon = t.icon;
              return (
                <SideLink key={t.path} to={t.path} tall active={tab?.path === t.path && !listParam}>
                  <Icon size={19} className="shrink-0" />
                  {t.name}
                </SideLink>
              );
            })}
          </nav>

          <div className="flex flex-col gap-0.5">
            <span className="eyebrow px-3 pb-1.5 text-gray-600">Lists</span>
            {SHELF_ROWS.map((id) => {
              const Icon = SHELF_ICONS[id];
              return (
                <SideLink
                  key={id}
                  to={`/library?list=${listParamFor(id)}`}
                  active={listParam === id}
                  tone={id === COMPLETE_COLLECTION_ID ? 'trophy' : undefined}
                >
                  <Icon
                    size={17}
                    className={cn('shrink-0', id === COMPLETE_COLLECTION_ID ? 'text-trophy-700' : 'text-gray-600')}
                  />
                  {id === COMPLETE_COLLECTION_ID ? '100%' : collectionName(id, collections)}
                </SideLink>
              );
            })}
          </div>

          {folders.length > 0 ? (
            <div className="flex flex-col gap-0.5">
              <span className="eyebrow px-3 pb-1.5 text-gray-600">Folders</span>
              {folders.map((folder) => (
                <SideLink
                  key={folder.id}
                  to={`/library?list=${folder.id}`}
                  active={listParam === folder.id}
                  tone="folder"
                >
                  <span
                    aria-hidden
                    className="mx-1 h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: folder.color }}
                  />
                  <span className="truncate">{folder.name}</span>
                </SideLink>
              ))}
            </div>
          ) : null}

          </div>

          <div className="flex items-center gap-2 border-t border-gray-200 px-3.5 py-3">
            <ProfileMenu />
            <span className="flex-1" />
            <NotificationBell variant="bar" />
            <button
              type="button"
              onClick={runSync}
              disabled={!isOnline || syncing}
              title={syncTitle}
              aria-label={syncTitle}
              className="flex h-9 w-9 items-center justify-center rounded-control text-gray-700 transition-colors hover:bg-white/5 hover:text-gray-1000 disabled:cursor-default"
            >
              {!isOnline ? (
                <CloudOff size={16} className="text-notice-900" />
              ) : syncing || pendingWrites > 0 ? (
                <RefreshCw size={16} className={cn('text-accent-900', syncing && 'animate-spin')} />
              ) : (
                <span className="h-2 w-2 rounded-full bg-positive-900 shadow-[0_0_8px_-1px_var(--color-positive-900)]" />
              )}
            </button>
          </div>
        </aside>
      ) : null}

      <div className="relative flex min-w-0 flex-1 flex-col">
        {/* Phone header ---------------------------------------------------- */}
        {desktop ? null : (
          <header className="fixed inset-x-0 top-0 z-30 border-b border-gray-200 bg-gray-100/96 pt-[env(safe-area-inset-top)]">
            <div className="flex h-15 items-center gap-1 pl-1 pr-2">
              {deep ? (
                <button
                  type="button"
                  aria-label="Go back"
                  disabled={!canGoBack}
                  onClick={() => navigate(-1)}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-gray-800 hover:bg-white/5 disabled:text-gray-500"
                >
                  <ChevronLeft size={21} />
                </button>
              ) : null}
              <h1
                className={cn(
                  'min-w-0 flex-1 truncate text-500 font-bold tracking-tight text-gray-1000',
                  !deep && 'pl-3',
                )}
              >
                {pageTitle}
              </h1>
              <span ref={setHeaderSlot} className="contents" />
              {deep ? null : <ProfileMenu compact onSync={runSync} syncTitle={syncTitle} />}
              {noteId ? null : <AddMenu {...openAdd} size="phone" />}
            </div>
          </header>
        )}

        {/* Content ---------------------------------------------------------- */}
        <main
          ref={mainRef}
          data-fill={fillClaims > 0 ? '' : undefined}
          data-flush={flush ? '' : undefined}
          className={cn(
            'relative z-10 min-h-0 flex-1 overflow-y-auto',
            desktop
              ? flush
                ? 'overflow-hidden'
                : 'pb-16 pt-10'
              : cn(
                  'px-4 pt-[calc(4.5rem+env(safe-area-inset-top))]',
                  hideBottomBar
                    ? 'pb-[calc(5rem+env(safe-area-inset-bottom))]'
                    : 'pb-[calc(5.5rem+env(safe-area-inset-bottom))]',
                ),
          )}
        >
          <div className={cn(desktop && !flush && 'page-container', flush && 'h-full')}>
            {needsSetup && !error && location.pathname !== '/setup' ? (
              <div className="mx-auto mb-5 flex max-w-[1760px] flex-wrap items-center gap-3 rounded-md border border-accent-700/45 bg-accent-700/12 p-3 text-75 font-semibold text-accent-900">
                <span className="flex-1">Your library isn’t set up yet.</span>
                <Button variant="accent" size="s" onClick={() => navigate('/setup')}>
                  Go to setup
                </Button>
              </div>
            ) : null}

            {error ? (
              <div
                role="alert"
                className="mx-auto mb-5 flex max-w-[1760px] items-start gap-3 rounded-md border border-notice-700/50 bg-notice-700/12 p-3 text-75 font-semibold text-notice-900"
              >
                <span className="flex-1">{error}</span>
                <button
                  type="button"
                  onClick={dismissError}
                  aria-label="Dismiss message"
                  className="rounded-sm p-0.5 hover:bg-notice-700/20"
                >
                  <X size={14} />
                </button>
              </div>
            ) : null}

            <PhoneHeaderContext.Provider value={headerSlot}>
              <MainFillContext.Provider value={claimFill}>
                <MainFlushContext.Provider value={claimFlush}>
                  <Outlet />
                </MainFlushContext.Provider>
              </MainFillContext.Provider>
            </PhoneHeaderContext.Provider>
          </div>
        </main>

        {/* Phone bottom bar: the four tabs ------------------------------------ */}
        {desktop || hideBottomBar ? null : (
          <nav
            aria-label="Main"
            className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 bg-gray-100/96 pb-[env(safe-area-inset-bottom)]"
          >
            <div className="flex h-15 items-stretch px-1">
              {TABS.map((t) => {
                const active = tab?.path === t.path;
                const Icon = t.icon;
                return (
                  <NavLink
                    key={t.path}
                    to={t.path}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'relative flex flex-1 flex-col items-center justify-center gap-0.75 text-50 font-bold uppercase tracking-[0.06em] transition-colors',
                      active ? 'text-accent-900' : 'text-gray-600',
                    )}
                  >
                    {active ? <ActiveRule /> : null}
                    <Icon size={21} />
                    <span>{t.name}</span>
                  </NavLink>
                );
              })}
            </div>
          </nav>
        )}
      </div>

      {addMounted ? <QuickAddModal /> : null}
      <NewFolderDialog
        isOpen={newFolderOpen}
        onClose={() => setNewFolderOpen(false)}
        onCreated={(folder) => navigate(`/library?list=${folder.id}`)}
      />
      <GameAddedDialog />
      <GameMovedDialog />
    </div>
  );
};
