import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { FileText, Search } from 'lucide-react';
import { useGame, useNotes } from '../context/GameContext';
import { noteSearchText } from '../lib/notes';
import { PlatformIcon } from './PlatformIcon';
import { cn } from '../lib/cn';

const MAX_RESULTS = 6;

/**
 * The sidebar's one search box: game titles, and note titles and text.
 * Arrow keys move through the results, Enter opens one.
 */
export const GlobalSearch: React.FC = () => {
  const { games, goToGame } = useGame();
  const { notes } = useNotes();
  const navigate = useNavigate();
  const location = useLocation();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const deferred = useDeferredValue(query);

  const q = deferred.trim().toLowerCase();
  const searching = q !== '';
  // Built only while searching, so typing in a note costs nothing here.
  const noteIndex = useMemo(
    () => (searching ? notes.map((note) => ({ note, text: noteSearchText(note) })) : []),
    [notes, searching],
  );

  const results = useMemo(() => {
    if (!q) return [];
    const noteHits = noteIndex
      .filter((entry) => entry.text.includes(q))
      .slice(0, MAX_RESULTS)
      .map(({ note }) => ({
        key: `n:${note.id}`,
        label: note.title.trim() || 'Untitled',
        kind: 'note' as const,
        run: () => navigate(`/notes/${note.id}`),
      }));
    const gameHits = games
      .filter((g) => g.title.toLowerCase().includes(q))
      .slice(0, MAX_RESULTS)
      .map((game) => ({
        key: `g:${game.id}`,
        label: game.title,
        kind: 'game' as const,
        platform: game.platform,
        run: () => goToGame(game.id),
      }));
    return [...noteHits, ...gameHits].slice(0, MAX_RESULTS * 2);
  }, [q, noteIndex, games, navigate, goToGame]);

  useEffect(() => setCursor(0), [q]);
  useEffect(() => {
    setOpen(false);
    setQuery('');
  }, [location.pathname]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  const pick = (index: number) => {
    const hit = results[index];
    if (!hit) return;
    hit.run();
    setOpen(false);
    setQuery('');
  };

  return (
    <div ref={rootRef} className="relative">
      <label className="flex h-9.5 items-center gap-2.5 rounded-control border border-gray-300 bg-gray-100 px-3 focus-within:border-accent-700">
        <Search size={16} className="shrink-0 text-gray-600" />
        <input
          type="search"
          value={query}
          placeholder="Search"
          aria-label="Search games and notes"
          aria-expanded={open && results.length > 0}
          aria-controls="global-search-results"
          role="combobox"
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setCursor((c) => Math.min(results.length - 1, c + 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setCursor((c) => Math.max(0, c - 1));
            } else if (e.key === 'Enter') {
              e.preventDefault();
              pick(cursor);
            } else if (e.key === 'Escape') {
              setOpen(false);
            }
          }}
          className="min-w-0 flex-1 bg-transparent text-90 text-gray-900 outline-none placeholder:text-gray-600"
        />
      </label>

      {open && q ? (
        <div
          id="global-search-results"
          role="listbox"
          className="absolute inset-x-0 top-full z-50 mt-1.5 rounded-md border border-gray-300/70 bg-gray-100 p-1 shadow-[inset_0_1px_0_rgb(255_255_255/0.07),var(--shadow-xl)]"
        >
          {results.length === 0 ? (
            <p className="px-2.5 py-2 text-75 text-gray-600">Nothing found</p>
          ) : (
            results.map((hit, index) => (
              <button
                key={hit.key}
                type="button"
                role="option"
                aria-selected={index === cursor}
                onMouseEnter={() => setCursor(index)}
                onClick={() => pick(index)}
                className={cn(
                  'flex h-9 w-full items-center gap-2.5 rounded-sm px-2.5 text-left text-90 text-gray-800',
                  index === cursor && 'bg-white/8 text-gray-1000',
                )}
              >
                {hit.kind === 'note' ? (
                  <FileText size={15} className="shrink-0 text-violet-900" />
                ) : (
                  <PlatformIcon platform={hit.platform} size={15} />
                )}
                <span className="truncate">{hit.label}</span>
              </button>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
};
