import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Plus, RefreshCw } from 'lucide-react';
import { useGame } from '../context/GameContext';
import { GameCatalogCard } from '../components/GameCatalogCard';
import { ConnectedAccounts } from '../components/ConnectedAccounts';
import { Button } from '../components/ui';
import { canSearchRawg, useCatalogSettings } from '../lib/catalog';
import { cn } from '../lib/cn';

/**
 * Where a brand-new account lands.
 *
 * A first sign-in used to be met with "Could not load your library from the
 * cloud" — an error message for the entirely ordinary state of having nothing
 * saved yet. (It was often a real failure too, but of seeding rather than of
 * loading: collection ids were globally unique, so every account after the
 * first genuinely could not write its starter rows.)
 *
 * This is the honest version of that moment: four things worth doing, in the
 * order they matter, reusing the Settings cards rather than restating them.
 */

/** One numbered step. Done steps fold to a tick and one status word. */
const Step: React.FC<{
  index: number;
  title: string;
  status?: React.ReactNode;
  state: 'done' | 'current' | 'todo';
  children?: React.ReactNode;
}> = ({ index, title, status, state, children }) => (
  <section className="flex gap-4 border-b border-gray-200 py-5">
    <span
      className={cn(
        'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-75 font-bold tabular-nums',
        state === 'done'
          ? 'bg-positive-100 text-positive-900'
          : state === 'current'
            ? 'border-2 border-accent-700 text-accent-900'
            : 'border border-gray-300 text-gray-700',
      )}
    >
      {state === 'done' ? <Check size={14} strokeWidth={3} /> : index}
    </span>
    <div className="flex min-w-0 flex-1 flex-col gap-4">
      <div className="flex flex-col gap-0.5">
        <h2 className={cn('text-150 font-bold', state === 'todo' ? 'text-gray-800' : 'text-gray-1000')}>{title}</h2>
        {status ? <div className="text-75 text-gray-600">{status}</div> : null}
      </div>
      {state === 'done' ? null : children}
    </div>
  </section>
);

export const SetupView: React.FC = () => {
  const navigate = useNavigate();
  const { games, isOnline, error, loading, refresh, platformAccounts, setIsQuickAddOpen } = useGame();
  const { source, rawgKey } = useCatalogSettings();

  const linked = Boolean(platformAccounts?.steamId || platformAccounts?.psnAccountId);
  const done = [
    isOnline && !error,
    source === 'steam' || canSearchRawg(rawgKey),
    linked,
    games.length > 0,
  ];
  const current = done.findIndex((d) => !d);
  const stateOf = (i: number): 'done' | 'current' | 'todo' =>
    done[i] ? 'done' : i === current ? 'current' : 'todo';
  // One primary button on screen: Add game is it only once it is the step at hand.
  const addIsCurrent = current === 3;

  return (
    <div className="mx-auto max-w-160 pb-10 pt-2">
      <div className="flex items-baseline justify-between gap-4">
        <h1 className="text-700 font-bold tracking-tight text-gray-1000">Set up your library</h1>
        <span className="text-90 font-bold tabular-nums text-gray-700">
          {done.filter(Boolean).length} of 4
        </span>
      </div>
      <div className="mt-6 grid grid-cols-4 gap-1.5 border-b border-gray-200 pb-6">
        {done.map((d, i) => (
          <span
            key={i}
            className={cn(
              'h-1 rounded-full',
              d ? 'bg-positive-700' : i === current ? 'bg-accent-700' : 'bg-gray-300',
            )}
          />
        ))}
      </div>

      {/* 1. Cloud storage. The real error text, not a euphemism — if something
             is actually wrong, this is the page where saying so is useful. */}
      <Step
        index={1}
        title="Cloud storage"
        state={stateOf(0)}
        status={
          <span className={cn('flex items-center gap-1.5', isOnline ? 'text-positive-900' : 'text-notice-900')}>
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />
            {isOnline ? (error ? 'Needs attention' : 'Connected') : 'Offline'}
          </span>
        }
      >
        {error ? (
          <p className="rounded-md border border-negative-700/45 bg-negative-700/10 p-3 text-75 text-negative-900">
            {error}
          </p>
        ) : null}
        <div>
          <Button variant="secondary" onClick={refresh} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Retry</span>
          </Button>
        </div>
      </Step>

      {/* 2. Where search looks. The same card Settings shows, not a copy. */}
      <Step
        index={2}
        title="Game catalog"
        state={stateOf(1)}
        status={done[1] ? (source === 'steam' ? 'Steam store' : 'RAWG key saved') : undefined}
      >
        <GameCatalogCard />
      </Step>

      <Step
        index={3}
        title="Connect Steam or PlayStation"
        state={stateOf(2)}
        status={done[2] ? 'Linked' : 'Optional'}
      >
        <ConnectedAccounts />
      </Step>

      <Step index={4} title="Add your first game" state={stateOf(3)} status={done[3] ? `${games.length} added` : undefined}>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant={addIsCurrent ? 'accent' : 'secondary'} size="l" onClick={() => setIsQuickAddOpen(true)}>
            <Plus size={16} />
            <span>Add game</span>
          </Button>
          <Button buttonStyle="subtle" size="l" onClick={() => navigate('/library')}>
            Skip to my library
          </Button>
        </div>
      </Step>
    </div>
  );
};
