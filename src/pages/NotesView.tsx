import React, { useEffect, useMemo, useRef } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { FileText, Plus } from 'lucide-react';
import { useGame, useNotes } from '../context/GameContext';
import { useMediaQuery } from '../lib/useMediaQuery';
import { useMainFlush } from '../lib/mainFill';
import { oneOf } from '../lib/usePersistentState';
import { useSyncedPreference } from '../lib/useSyncedPreference';
import { isPermanentCollection } from '../lib/collections';
import { Note, byRecent, makeBlock, noteChecks } from '../lib/notes';
import { NoteCard } from '../components/notes/NoteList';
import { NoteEditor } from '../components/notes/NoteEditor';
import { Button, EmptyState, Select } from '../components/ui';
import { cn } from '../lib/cn';

const SORTS = ['recent', 'title', 'progress'] as const;
type NoteSort = (typeof SORTS)[number];
const SORT_LABEL: Record<NoteSort, string> = { recent: 'Recent', title: 'Title', progress: 'Progress' };

const ALL = 'all';

const compareNotes = (sort: NoteSort) => (a: Note, b: Note): number => {
  if (sort === 'title') return Number(b.pinned) - Number(a.pinned) || a.title.localeCompare(b.title);
  if (sort === 'progress') {
    const ratio = (n: Note) => {
      const { done, total } = noteChecks(n);
      return total ? done / total : -1;
    };
    return Number(b.pinned) - Number(a.pinned) || ratio(b) - ratio(a) || byRecent(a, b);
  }
  return byRecent(a, b);
};

/**
 * Notes: your goals and anything else worth writing down about a game.
 *
 * From 1280 three panes — the sidebar, a 360px list, the note (880px at most).
 * Below that it is the list or the note, one at a time, with back.
 */
export const NotesView: React.FC = () => {
  const { noteId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const { collections, loading } = useGame();
  const { notes, createNote, notesUnavailable } = useNotes();
  const wide = useMediaQuery('(min-width: 80rem)');
  const phone = useMediaQuery('(max-width: 63.99rem)');
  useMainFlush(wide);

  const [folder, setFolder] = useSyncedPreference<string>('notes-folder', ALL, (v): v is string => typeof v === 'string');
  const [sort, setSort] = useSyncedPreference<NoteSort>('notes-sort', 'recent', oneOf(SORTS));

  const folders = collections.filter((c) => !isPermanentCollection(c.id));
  const folderValue = folder !== ALL && folders.some((f) => f.id === folder) ? folder : ALL;

  const shown = useMemo(
    () =>
      notes
        .filter((n) => folderValue === ALL || n.collectionIds.includes(folderValue))
        .sort(compareNotes(sort)),
    [notes, folderValue, sort],
  );

  /* -- /notes/new: make one, then open it in place of this entry ------------- */
  const creating = useRef(false);
  useEffect(() => {
    if (noteId !== 'new' || creating.current || loading) return;
    creating.current = true;
    const game = params.get('game');
    const inFolder = params.get('folder');
    const note = createNote({
      blocks: [makeBlock('text')],
      gameIds: game ? [game] : [],
      collectionIds: inFolder ? [inFolder] : folderValue !== ALL ? [folderValue] : [],
    });
    navigate(`/notes/${note.id}`, { replace: true, state: { fresh: true } });
  }, [noteId, params, createNote, navigate, folderValue, loading]);
  useEffect(() => {
    if (noteId !== 'new') creating.current = false;
  }, [noteId]);

  const open = noteId && noteId !== 'new' ? notes.find((n) => n.id === noteId) : undefined;
  const fresh = Boolean((location.state as { fresh?: boolean } | null)?.fresh);

  const newNote = () => navigate('/notes/new');

  const controls = (
    <div className="flex items-center gap-2">
      <Select
        chip
        active={folderValue !== ALL}
        aria-label="Folder"
        value={folderValue}
        onChange={setFolder}
        options={[
          { value: ALL, label: 'All folders' },
          ...folders.map((f) => ({ value: f.id, label: f.name, color: f.color })),
        ]}
      />
      <Select<NoteSort>
        chip
        active={false}
        aria-label="Sort"
        value={sort}
        onChange={setSort}
        options={SORTS.map((s) => ({ value: s, label: SORT_LABEL[s] }))}
      />
    </div>
  );

  const unavailable = notesUnavailable ? (
    <p className="rounded-md border border-notice-700/50 bg-notice-700/12 p-3 text-75 font-semibold text-notice-900">
      Notes can’t save yet. Settings → Cloud storage → copy the schema SQL and run it in Supabase.
    </p>
  ) : null;

  const list = (
    <div className="flex flex-col gap-1">
      {shown.map((note) => (
        <NoteCard key={note.id} note={note} active={note.id === open?.id} />
      ))}
      {shown.length === 0 && !loading ? (
        <div className="py-10">
          <EmptyState
            icon={<FileText size={22} />}
            title={notes.length === 0 ? 'No notes yet' : 'No notes in this folder'}
            action={
              <Button variant="accent" onClick={newNote}>
                <Plus size={14} />
                New note
              </Button>
            }
          />
        </div>
      ) : null}
    </div>
  );

  const missing =
    noteId && noteId !== 'new' && !open && !loading ? (
      <EmptyState
        icon={<FileText size={22} />}
        title="This note is gone"
        action={
          <Button variant="secondary" buttonStyle="outline" onClick={() => navigate('/notes')}>
            All notes
          </Button>
        }
      />
    ) : null;

  const editor = open ? (
    <NoteEditor
      key={open.id}
      note={open}
      phone={phone}
      autoFocusTitle={fresh}
      onDeleted={() => navigate('/notes', { replace: true })}
    />
  ) : null;

  /* -- Three panes ------------------------------------------------------------ */
  if (wide) {
    return (
      <div className="flex h-full">
        <section className="flex w-90 shrink-0 flex-col border-r border-gray-200">
          <div className="flex items-center justify-between gap-2 px-5 pb-3 pt-5">
            <h1 className="text-300 font-bold text-gray-1000">Notes</h1>
            {controls}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-8">
            {unavailable}
            {list}
          </div>
        </section>
        <article className="min-w-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-220 px-16 pb-24 pt-10">
            {editor ??
              missing ?? (
                <div className="pt-24">
                  <EmptyState
                    icon={<FileText size={22} />}
                    title={notes.length ? 'Pick a note' : 'Write your first goal'}
                    action={
                      <Button variant="accent" onClick={newNote}>
                        <Plus size={14} />
                        New note
                      </Button>
                    }
                  />
                </div>
              )}
          </div>
        </article>
      </div>
    );
  }

  /* -- One at a time ---------------------------------------------------------- */
  if (noteId) {
    return <div className={cn('mx-auto max-w-220', !phone && 'px-2 pb-16')}>{editor ?? missing}</div>;
  }

  return (
    <div className="mx-auto flex max-w-180 flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        {phone ? null : <h1 className="text-500 font-bold text-gray-1000">Notes</h1>}
        {controls}
      </div>
      {unavailable}
      {list}
    </div>
  );
};
