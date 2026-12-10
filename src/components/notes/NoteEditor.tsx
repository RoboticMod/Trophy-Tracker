import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Reorder, useDragControls } from 'motion/react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckSquare,
  ChevronRight,
  Copy,
  EyeOff,
  FolderPlus,
  GripVertical,
  Hash,
  Heading,
  Minus,
  MoreHorizontal,
  Pin,
  Plus,
  Search,
  Settings2,
  SlidersHorizontal,
  Trash2,
  Trophy,
  Type,
  X,
  Youtube,
} from 'lucide-react';
import { useGame, useNotes } from '../../context/GameContext';
import {
  Block,
  BlockType,
  DIFFICULTY_LABEL,
  NOTE_DIFFICULTIES,
  NOTE_STATUSES,
  Note,
  NoteDifficulty,
  NoteStatus,
  STATUS_LABEL,
  makeBlock,
  newId,
  noteChecks,
  parseYouTube,
} from '../../lib/notes';
import { isPermanentCollection } from '../../lib/collections';
import { Button, Dialog, Meter, Select } from '../ui';
import { cn } from '../../lib/cn';
import {
  AutoText,
  CalloutBlock,
  CheckBlock,
  CounterBlock,
  DividerBlock,
  HeadingBlock,
  ProgressBlock,
  SpoilerBlock,
  TextBlock,
  TextHandlers,
  ToggleBlock,
  TrophiesBlock,
  YouTubeBlock,
} from './Blocks';

/* -------------------------------------------------------------------------- */
/* The block types, as the "/" menu, the "+" and the phone sheet offer them    */
/* -------------------------------------------------------------------------- */

interface BlockKind {
  type: BlockType;
  label: string;
  icon: React.ElementType;
  /** Typed after "/" to find it, besides its label. */
  keywords: string;
  group: 'Track' | 'Media' | 'Write';
}

export const BLOCK_KINDS: readonly BlockKind[] = [
  { type: 'check', label: 'Checklist', icon: CheckSquare, keywords: 'todo task check', group: 'Track' },
  { type: 'counter', label: 'Counter', icon: Hash, keywords: 'count number deaths goal', group: 'Track' },
  { type: 'progress', label: 'Progress bar', icon: SlidersHorizontal, keywords: 'percent slider', group: 'Track' },
  { type: 'trophies', label: 'Trophies', icon: Trophy, keywords: 'achievements synced', group: 'Track' },
  { type: 'youtube', label: 'YouTube', icon: Youtube, keywords: 'video', group: 'Media' },
  { type: 'text', label: 'Text', icon: Type, keywords: 'paragraph', group: 'Write' },
  { type: 'heading', label: 'Heading', icon: Heading, keywords: 'title h1', group: 'Write' },
  { type: 'callout', label: 'Callout', icon: AlertTriangle, keywords: 'note missable warning tip', group: 'Write' },
  { type: 'spoiler', label: 'Spoiler', icon: EyeOff, keywords: 'hidden blur', group: 'Write' },
  { type: 'toggle', label: 'Toggle', icon: ChevronRight, keywords: 'collapse fold', group: 'Write' },
  { type: 'divider', label: 'Divider', icon: Minus, keywords: 'line rule hr', group: 'Write' },
];

/** Blocks whose words can be carried into another text-like type. */
const TEXTUAL: readonly BlockType[] = ['text', 'heading', 'check', 'callout', 'spoiler'];

const textOf = (block: Block): string => {
  switch (block.type) {
    case 'toggle':
      return block.title;
    case 'counter':
    case 'progress':
      return block.label;
    case 'text':
    case 'heading':
    case 'check':
    case 'callout':
    case 'spoiler':
      return block.text;
    default:
      return '';
  }
};

/** A block turned into another type, keeping its words where it can. */
function convert(block: Block, type: BlockType, gameId?: string): Block {
  const next = { ...makeBlock(type, gameId), id: block.id } as Block;
  const text = textOf(block);
  switch (next.type) {
    case 'text':
    case 'heading':
    case 'check':
    case 'callout':
    case 'spoiler':
      return { ...next, text };
    case 'toggle':
      return { ...next, title: text };
    case 'counter':
    case 'progress':
      return { ...next, label: text };
    default:
      return next;
  }
}

/** "/che" → the kinds that match "che". */
const matchKinds = (query: string): BlockKind[] => {
  const q = query.toLowerCase();
  return BLOCK_KINDS.filter((k) => !q || k.label.toLowerCase().includes(q) || k.keywords.includes(q));
};

/** Markdown-ish starts that turn a text block into another type as you type. */
const SHORTCUTS: [RegExp, BlockType][] = [
  [/^\[ ?\] $/, 'check'],
  [/^# $/, 'heading'],
  [/^> $/, 'toggle'],
  [/^! $/, 'callout'],
  [/^---$/, 'divider'],
];

/* -------------------------------------------------------------------------- */
/* Small popovers                                                              */
/* -------------------------------------------------------------------------- */

/** Closes on a press outside and on Escape. */
function useDismiss(open: boolean, onClose: () => void, ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('pointerdown', down);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', down);
      document.removeEventListener('keydown', key);
    };
  }, [open, onClose, ref]);
}

const menuClass =
  'z-40 w-56 rounded-md border border-gray-300/70 bg-gray-100 p-1 shadow-[inset_0_1px_0_rgb(255_255_255/0.07),var(--shadow-xl)]';

const MenuItem: React.FC<{
  icon?: React.ElementType;
  active?: boolean;
  danger?: boolean;
  onClick: () => void;
  onMouseEnter?: () => void;
  children: React.ReactNode;
}> = ({ icon: Icon, active, danger, onClick, onMouseEnter, children }) => (
  <button
    type="button"
    role="menuitem"
    onMouseDown={(e) => e.preventDefault()}
    onClick={onClick}
    onMouseEnter={onMouseEnter}
    className={cn(
      'flex h-10 w-full items-center gap-2.5 rounded-sm px-2.5 text-left text-90 transition-colors lg:h-8.5',
      danger ? 'text-negative-900 hover:bg-negative-700/12' : 'text-gray-800 hover:bg-white/8 hover:text-gray-1000',
      active && 'bg-accent-200 text-gray-1000',
    )}
  >
    {Icon ? <Icon size={15} className={cn('shrink-0', danger ? '' : 'text-gray-600')} /> : null}
    {children}
  </button>
);

/** The list of block types, grouped. Shared by "/", "+" and the phone sheet. */
const KindList: React.FC<{
  kinds: BlockKind[];
  cursor?: number;
  onPick: (type: BlockType) => void;
  onHover?: (index: number) => void;
}> = ({ kinds, cursor, onPick, onHover }) => {
  if (kinds.length === 0) return <p className="px-2.5 py-2 text-75 text-gray-600">No block called that</p>;
  let lastGroup = '';
  return (
    <>
      {kinds.map((kind, index) => {
        const header = kind.group !== lastGroup ? kind.group : null;
        lastGroup = kind.group;
        return (
          <React.Fragment key={kind.type}>
            {header ? (
              <span className="eyebrow block px-2.5 pb-1 pt-2 text-gray-600">{header}</span>
            ) : null}
            <MenuItem
              icon={kind.icon}
              active={cursor === index}
              onClick={() => onPick(kind.type)}
              onMouseEnter={() => onHover?.(index)}
            >
              {kind.label}
            </MenuItem>
          </React.Fragment>
        );
      })}
    </>
  );
};

/* -------------------------------------------------------------------------- */
/* One block, with its handle and menu                                         */
/* -------------------------------------------------------------------------- */

interface RowProps {
  block: Block;
  /** Sits right under the block before it (a run of checklist items). */
  tight: boolean;
  index: number;
  count: number;
  noteGameIds: string[];
  phone: boolean;
  focusToken?: number;
  slash: { query: string; cursor: number } | null;
  onChange: (updates: Partial<Block>) => void;
  onReplace: (block: Block) => void;
  onInsertAfter: (block: Block) => void;
  onDelete: (focusPrevious: boolean) => void;
  onMove: (direction: -1 | 1) => void;
  onDuplicate: () => void;
  onFocus: () => void;
  onSlashKey: (event: React.KeyboardEvent<HTMLTextAreaElement>) => boolean;
  onSlashPick: (type: BlockType) => void;
  onSlashHover: (index: number) => void;
}

const BlockRow: React.FC<RowProps> = (props) => {
  const { block, index, count, phone, slash } = props;
  const controls = useDragControls();
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const dragged = useRef(false);
  useDismiss(menuOpen, () => setMenuOpen(false), menuRef);

  const handlers: TextHandlers = {
    focusToken: props.focusToken,
    onFocus: props.onFocus,
  };

  if (block.type === 'text') {
    handlers.onKey = props.onSlashKey;
    handlers.onEnter = () => props.onInsertAfter(makeBlock('text'));
    handlers.onEmptyBackspace = () => props.onDelete(true);
    handlers.onPaste = (e) => {
      const pasted = e.clipboardData.getData('text').trim();
      const video = parseYouTube(pasted);
      if (!video) return;
      e.preventDefault();
      const youtube: Block = { ...makeBlock('youtube'), ...video, stamps: [] } as Block;
      if (block.text.trim() === '') props.onReplace({ ...youtube, id: block.id });
      else props.onInsertAfter(youtube);
    };
  } else if (block.type === 'heading') {
    handlers.onEnter = () => props.onInsertAfter(makeBlock('text'));
    handlers.onEmptyBackspace = () => props.onReplace(convert(block, 'text'));
  } else if (block.type === 'check') {
    handlers.onEnter = () =>
      block.text.trim() === ''
        ? props.onReplace(convert(block, 'text'))
        : props.onInsertAfter(makeBlock('check'));
    handlers.onEmptyBackspace = () => props.onReplace(convert(block, 'text'));
  } else if (block.type === 'counter' || block.type === 'progress') {
    // A label is one line.
    handlers.onEnter = () => undefined;
  }

  const onText = (updates: Partial<Block>) => {
    // Shortcuts only from a plain text block, and only as they are typed.
    if (block.type === 'text' && 'text' in updates && typeof updates.text === 'string') {
      const hit = SHORTCUTS.find(([pattern]) => pattern.test(updates.text as string));
      if (hit) {
        const next = makeBlock(hit[1]);
        props.onReplace({ ...next, id: block.id } as Block);
        if (hit[1] === 'divider') props.onInsertAfter(makeBlock('text'));
        return;
      }
    }
    props.onChange(updates);
  };

  const body = (() => {
    const common = { ...handlers, onChange: onText };
    switch (block.type) {
      case 'text':
        return (
          <TextBlock
            {...common}
            block={block}
            placeholder={count === 1 ? (phone ? 'Write something' : 'Write, or type / for blocks') : undefined}
          />
        );
      case 'heading':
        return <HeadingBlock {...common} block={block} />;
      case 'check':
        return <CheckBlock {...common} block={block} />;
      case 'counter':
        return (
          <CounterBlock
            {...common}
            block={block}
            settingsOpen={settingsOpen}
            onCloseSettings={() => setSettingsOpen(false)}
          />
        );
      case 'progress':
        return <ProgressBlock {...common} block={block} />;
      case 'trophies':
        return <TrophiesBlock {...common} block={block} noteGameIds={props.noteGameIds} />;
      case 'youtube':
        return <YouTubeBlock {...common} block={block} />;
      case 'callout':
        return <CalloutBlock {...common} block={block} />;
      case 'spoiler':
        return <SpoilerBlock {...common} block={block} />;
      case 'toggle':
        return <ToggleBlock {...common} block={block} />;
      case 'divider':
        return <DividerBlock />;
    }
  })();

  const kinds = slash ? matchKinds(slash.query) : [];

  return (
    <Reorder.Item
      as="div"
      value={block}
      dragListener={false}
      dragControls={controls}
      onDragStart={() => (dragged.current = true)}
      onDragEnd={() => window.setTimeout(() => (dragged.current = false), 50)}
      className={cn('group/block relative flex items-start gap-1', index > 0 && (props.tight ? 'mt-1' : 'mt-3.5'))}
      whileDrag={{ scale: 1.01, zIndex: 20 }}
    >
      <div ref={menuRef} className={cn('relative shrink-0', phone ? '-ml-2' : '-ml-9')}>
        <button
          type="button"
          aria-label="Drag to move, or open the block menu"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onPointerDown={(e) => controls.start(e)}
          onClick={() => {
            if (!dragged.current) setMenuOpen((v) => !v);
          }}
          style={{ touchAction: 'none' }}
          className={cn(
            'mt-1 flex h-8 w-7 cursor-grab items-center justify-center rounded-sm text-gray-600 transition-opacity hover:bg-gray-200 hover:text-gray-900 active:cursor-grabbing',
            phone
              ? 'opacity-50'
              : 'opacity-0 focus-visible:opacity-100 group-hover/block:opacity-100 group-focus-within/block:opacity-100',
            menuOpen && 'opacity-100',
          )}
        >
          <GripVertical size={16} />
        </button>

        {menuOpen ? (
          <div role="menu" className={cn(menuClass, 'absolute left-0 top-full mt-1')}>
            {TEXTUAL.includes(block.type) ? (
              <>
                <span className="eyebrow block px-2.5 pb-1 pt-1.5 text-gray-600">Turn into</span>
                {BLOCK_KINDS.filter((k) => TEXTUAL.includes(k.type) && k.type !== block.type).map((k) => (
                  <MenuItem
                    key={k.type}
                    icon={k.icon}
                    onClick={() => {
                      setMenuOpen(false);
                      props.onReplace(convert(block, k.type));
                    }}
                  >
                    {k.label}
                  </MenuItem>
                ))}
                <div className="my-1 h-px bg-gray-300" />
              </>
            ) : null}
            {block.type === 'counter' ? (
              <MenuItem
                icon={Settings2}
                onClick={() => {
                  setMenuOpen(false);
                  setSettingsOpen(true);
                }}
              >
                Step and goal
              </MenuItem>
            ) : null}
            <MenuItem
              icon={Copy}
              onClick={() => {
                setMenuOpen(false);
                props.onDuplicate();
              }}
            >
              Duplicate
            </MenuItem>
            {index > 0 ? (
              <MenuItem
                icon={ArrowUp}
                onClick={() => {
                  setMenuOpen(false);
                  props.onMove(-1);
                }}
              >
                Move up
              </MenuItem>
            ) : null}
            {index < count - 1 ? (
              <MenuItem
                icon={ArrowDown}
                onClick={() => {
                  setMenuOpen(false);
                  props.onMove(1);
                }}
              >
                Move down
              </MenuItem>
            ) : null}
            <div className="my-1 h-px bg-gray-300" />
            <MenuItem
              icon={Trash2}
              danger
              onClick={() => {
                setMenuOpen(false);
                props.onDelete(false);
              }}
            >
              Delete
            </MenuItem>
          </div>
        ) : null}
      </div>

      <div className="relative min-w-0 flex-1">
        {body}
        {slash ? (
          <div role="menu" className={cn(menuClass, 'absolute left-0 top-full mt-1 max-h-80 overflow-y-auto')}>
            <KindList kinds={kinds} cursor={slash.cursor} onPick={props.onSlashPick} onHover={props.onSlashHover} />
          </div>
        ) : null}
      </div>
    </Reorder.Item>
  );
};

/* -------------------------------------------------------------------------- */
/* Property pickers                                                            */
/* -------------------------------------------------------------------------- */

const Chip: React.FC<{
  tone?: 'accent' | 'positive' | 'violet';
  onRemove?: () => void;
  removeLabel?: string;
  children: React.ReactNode;
}> = ({ tone, onRemove, removeLabel, children }) => (
  <span
    className={cn(
      'flex h-8 items-center gap-1.5 rounded-full pl-3 text-90',
      onRemove ? 'pr-1' : 'pr-3',
      tone === 'accent'
        ? 'bg-accent-200 text-accent-900'
        : tone === 'positive'
          ? 'bg-positive-700/16 text-positive-900'
          : tone === 'violet'
            ? 'bg-violet-100 text-violet-900'
            : 'bg-gray-200 text-gray-800',
    )}
  >
    {children}
    {onRemove ? (
      <button
        type="button"
        aria-label={removeLabel}
        onClick={onRemove}
        className="flex h-6 w-6 items-center justify-center rounded-full text-gray-600 hover:bg-white/10 hover:text-gray-1000"
      >
        <X size={12} />
      </button>
    ) : null}
  </span>
);

/** A "+ Game" or "+ Folder" chip opening a searchable checklist. */
const PickerChip: React.FC<{
  label: string;
  icon: React.ElementType;
  options: { id: string; label: string; color?: string }[];
  selected: string[];
  onToggle: (id: string) => void;
  searchable?: boolean;
}> = ({ label, icon: Icon, options, selected, onToggle, searchable }) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(open, () => setOpen(false), ref);
  const q = query.trim().toLowerCase();
  const shown = options.filter((o) => !q || o.label.toLowerCase().includes(q)).slice(0, 40);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          setOpen((v) => !v);
          setQuery('');
        }}
        className="flex h-8 items-center gap-1.5 rounded-full border border-dashed border-gray-400 px-3 text-90 text-gray-700 transition-colors hover:border-gray-500 hover:text-gray-1000"
      >
        <Icon size={14} />
        {label}
      </button>
      {open ? (
        <div role="menu" className={cn(menuClass, 'absolute left-0 top-full mt-1.5 w-64')}>
          {searchable ? (
            <label className="mb-1 flex h-9 items-center gap-2 rounded-sm bg-gray-200 px-2.5">
              <Search size={14} className="text-gray-600" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Find"
                aria-label={`Find ${label.toLowerCase()}`}
                className="min-w-0 flex-1 bg-transparent text-90 text-gray-900 outline-none"
              />
            </label>
          ) : null}
          <div className="max-h-64 overflow-y-auto">
            {shown.length === 0 ? (
              <p className="px-2.5 py-2 text-75 text-gray-600">Nothing here</p>
            ) : (
              shown.map((o) => (
                <MenuItem key={o.id} onClick={() => onToggle(o.id)} active={selected.includes(o.id)}>
                  {o.color ? (
                    <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: o.color }} />
                  ) : null}
                  <span className="min-w-0 flex-1 truncate">{o.label}</span>
                  {selected.includes(o.id) ? <span className="text-75 text-accent-900">✓</span> : null}
                </MenuItem>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* The editor                                                                  */
/* -------------------------------------------------------------------------- */

/** Empty notes waiting to be removed, by id — see the editor's cleanup. */
const pendingEmptyDeletes = new Map<string, number>();

export const NoteEditor: React.FC<{
  note: Note;
  phone: boolean;
  /** Put the caret in the title on arrival (a note just made). */
  autoFocusTitle?: boolean;
  onDeleted: () => void;
}> = ({ note, phone, autoFocusTitle, onDeleted }) => {
  const { games, collections } = useGame();
  const { updateNote, deleteNote } = useNotes();
  const [focus, setFocus] = useState<{ id: string; token: number } | null>(null);
  const [slash, setSlash] = useState<{ id: string; cursor: number } | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const lastFocused = useRef<string | null>(null);
  const addRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [titleToken] = useState(() => (autoFocusTitle ? Date.now() : 0));
  useDismiss(addOpen, () => setAddOpen(false), addRef);
  useDismiss(menuOpen, () => setMenuOpen(false), menuRef);

  const blocks = note.blocks;
  const setBlocks = (next: Block[]) => updateNote(note.id, { blocks: next });
  const focusBlock = (id: string) => setFocus({ id, token: Date.now() });

  // A note left with nothing in it is not kept: opening "New note" and
  // walking away should not leave an empty card in the list. Scheduled rather
  // than immediate, so a remount of the same note (StrictMode, a resize that
  // swaps layouts) cancels it.
  const latest = useRef(note);
  latest.current = note;
  useEffect(() => {
    const pending = pendingEmptyDeletes.get(note.id);
    if (pending !== undefined) window.clearTimeout(pending);
    pendingEmptyDeletes.delete(note.id);
    return () => {
      const n = latest.current;
      const empty =
        !n.title.trim() &&
        n.gameIds.length === 0 &&
        n.collectionIds.length === 0 &&
        n.blocks.every((b) => b.type === 'text' && !b.text.trim());
      if (!empty) return;
      pendingEmptyDeletes.set(
        n.id,
        window.setTimeout(() => {
          pendingEmptyDeletes.delete(n.id);
          deleteNote(n.id);
        }, 0),
      );
    };
  }, [note.id, deleteNote]);

  /* -- Block operations ------------------------------------------------------ */
  const replaceAt = (id: string, block: Block) => setBlocks(blocks.map((b) => (b.id === id ? block : b)));
  const insertAfter = (id: string | null, block: Block) => {
    const at = id ? blocks.findIndex((b) => b.id === id) : -1;
    const next = [...blocks];
    next.splice(at === -1 ? blocks.length : at + 1, 0, block);
    setBlocks(next);
    focusBlock(block.id);
  };
  const removeAt = (id: string, focusPrevious: boolean) => {
    const at = blocks.findIndex((b) => b.id === id);
    if (focusPrevious && at <= 0) return;
    const next = blocks.filter((b) => b.id !== id);
    setBlocks(next.length ? next : [makeBlock('text')]);
    if (focusPrevious) {
      const previous = [...blocks.slice(0, at)].reverse().find((b) => b.type !== 'divider');
      if (previous) focusBlock(previous.id);
    }
  };
  const move = (id: string, direction: -1 | 1) => {
    const at = blocks.findIndex((b) => b.id === id);
    const to = at + direction;
    if (at === -1 || to < 0 || to >= blocks.length) return;
    const next = [...blocks];
    [next[at], next[to]] = [next[to], next[at]];
    setBlocks(next);
  };
  const duplicate = (id: string) => {
    const block = blocks.find((b) => b.id === id);
    if (block) insertAfter(id, { ...structuredClone(block), id: newId() });
  };

  /** Adds a block where the caret last was, or at the end. */
  const add = (type: BlockType) => {
    const block = makeBlock(type, note.gameIds[0]);
    const target = lastFocused.current && blocks.some((b) => b.id === lastFocused.current) ? lastFocused.current : null;
    const current = target ? blocks.find((b) => b.id === target) : undefined;
    // An empty text line is replaced rather than left behind.
    if (current && current.type === 'text' && !current.text.trim()) {
      replaceAt(current.id, { ...block, id: current.id } as Block);
      focusBlock(current.id);
    } else insertAfter(target ?? blocks[blocks.length - 1]?.id ?? null, block);
    setAddOpen(false);
  };

  /* -- "/" menu ---------------------------------------------------------------- */
  const slashQuery = (block: Block): string | null =>
    block.type === 'text' && /^\/\S*$/.test(block.text) ? block.text.slice(1) : null;

  const pickSlash = (id: string, type: BlockType) => {
    const block = blocks.find((b) => b.id === id);
    if (!block) return;
    replaceAt(id, { ...makeBlock(type, note.gameIds[0]), id } as Block);
    setSlash(null);
    focusBlock(id);
  };

  /* -- Properties ---------------------------------------------------------- */
  const folders = collections.filter((c) => !isPermanentCollection(c.id));
  const noteGames = note.gameIds.map((id) => games.find((g) => g.id === id)).filter(Boolean);
  const noteFolders = note.collectionIds.map((id) => folders.find((f) => f.id === id)).filter(Boolean);
  const toggleIn = (list: string[], id: string) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  const gameOptions = useMemo(
    () => [...games].sort((a, b) => a.title.localeCompare(b.title)).map((g) => ({ id: g.id, label: g.title })),
    [games],
  );
  const { done, total } = noteChecks(note);

  return (
    <div className="flex flex-col gap-6">
      {/* Title, pin and the note menu ------------------------------------- */}
      <div className="flex flex-col gap-3.5">
        <div className="flex items-start gap-2">
          <AutoText
            value={note.title}
            onChange={(title) => updateNote(note.id, { title })}
            onEnter={() => blocks[0] && focusBlock(blocks[0].id)}
            placeholder="Untitled"
            focusToken={titleToken || undefined}
            ariaLabel="Note title"
            className="min-w-0 flex-1 text-700 font-bold leading-9 tracking-tight text-gray-1000 lg:text-900 lg:leading-11"
          />
          <button
            type="button"
            aria-pressed={note.pinned}
            aria-label={note.pinned ? 'Unpin' : 'Pin'}
            onClick={() => updateNote(note.id, { pinned: !note.pinned })}
            className={cn(
              'flex h-11 w-11 shrink-0 items-center justify-center rounded-md transition-colors hover:bg-white/5 lg:h-9 lg:w-9',
              note.pinned ? 'text-trophy-900' : 'text-gray-600',
            )}
          >
            <Pin size={18} className={cn(note.pinned && 'fill-current')} />
          </button>
          <div ref={menuRef} className="relative">
            <button
              type="button"
              aria-label="Note menu"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-gray-600 hover:bg-white/5 hover:text-gray-1000 lg:h-9 lg:w-9"
            >
              <MoreHorizontal size={18} />
            </button>
            {menuOpen ? (
              <div role="menu" className={cn(menuClass, 'absolute right-0 top-full mt-1')}>
                <MenuItem
                  icon={Trash2}
                  danger
                  onClick={() => {
                    setMenuOpen(false);
                    setConfirmDelete(true);
                  }}
                >
                  Delete note
                </MenuItem>
              </div>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {noteGames.map((game) =>
            game ? (
              <Chip
                key={game.id}
                onRemove={() => updateNote(note.id, { gameIds: note.gameIds.filter((id) => id !== game.id) })}
                removeLabel={`Unlink ${game.title}`}
              >
                <span className="max-w-48 truncate">{game.title}</span>
              </Chip>
            ) : null,
          )}
          {noteFolders.map((folder) =>
            folder ? (
              <Chip
                key={folder.id}
                onRemove={() =>
                  updateNote(note.id, { collectionIds: note.collectionIds.filter((id) => id !== folder.id) })
                }
                removeLabel={`Take out of ${folder.name}`}
              >
                <span aria-hidden className="h-2 w-2 rounded-full" style={{ backgroundColor: folder.color }} />
                {folder.name}
              </Chip>
            ) : null,
          )}
          <Select<NoteStatus>
            chip
            active
            aria-label="Status"
            value={note.status}
            onChange={(status) => updateNote(note.id, { status })}
            options={NOTE_STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))}
          />
          <Select<NoteDifficulty | 'none'>
            chip
            active={note.difficulty !== null}
            aria-label="Difficulty"
            value={note.difficulty ?? 'none'}
            onChange={(d) => updateNote(note.id, { difficulty: d === 'none' ? null : d })}
            options={[
              { value: 'none', label: 'Difficulty' },
              ...NOTE_DIFFICULTIES.map((d) => ({ value: d, label: DIFFICULTY_LABEL[d] })),
            ]}
          />
          <PickerChip
            label="Game"
            icon={Plus}
            searchable
            options={gameOptions}
            selected={note.gameIds}
            onToggle={(id) => updateNote(note.id, { gameIds: toggleIn(note.gameIds, id) })}
          />
          {folders.length > 0 ? (
            <PickerChip
              label="Folder"
              icon={FolderPlus}
              options={folders.map((f) => ({ id: f.id, label: f.name, color: f.color }))}
              selected={note.collectionIds}
              onToggle={(id) => updateNote(note.id, { collectionIds: toggleIn(note.collectionIds, id) })}
            />
          ) : null}
        </div>

        {total > 0 ? (
          <div className="flex items-center gap-3">
            <Meter
              value={(done / total) * 100}
              tone={done === total ? 'positive' : 'violet'}
              label="Checklist progress"
              className="max-w-80"
            />
            <span className="shrink-0 text-75 tabular-nums text-gray-700">
              {done}/{total}
            </span>
          </div>
        ) : null}
      </div>

      {/* Blocks ------------------------------------------------------------ */}
      <Reorder.Group
        as="div"
        axis="y"
        values={blocks}
        onReorder={setBlocks}
        className={cn('flex flex-col', phone ? 'pl-5' : '')}
      >
        {blocks.map((block, index) => {
          const query = slash?.id === block.id ? slashQuery(block) : null;
          const kinds = query !== null ? matchKinds(query) : [];
          return (
            <BlockRow
              key={block.id}
              block={block}
              index={index}
              tight={block.type === 'check' && blocks[index - 1]?.type === 'check'}
              count={blocks.length}
              noteGameIds={note.gameIds}
              phone={phone}
              focusToken={focus?.id === block.id ? focus.token : undefined}
              slash={query !== null && slash ? { query, cursor: Math.min(slash.cursor, Math.max(0, kinds.length - 1)) } : null}
              onFocus={() => (lastFocused.current = block.id)}
              onChange={(updates) => {
                const next = { ...block, ...updates } as Block;
                replaceAt(block.id, next);
                if (slashQuery(next) !== null) setSlash({ id: block.id, cursor: 0 });
                else if (slash?.id === block.id) setSlash(null);
              }}
              onReplace={(next) => replaceAt(block.id, next)}
              onInsertAfter={(next) => insertAfter(block.id, next)}
              onDelete={(focusPrevious) => removeAt(block.id, focusPrevious)}
              onMove={(direction) => move(block.id, direction)}
              onDuplicate={() => duplicate(block.id)}
              onSlashPick={(type) => pickSlash(block.id, type)}
              onSlashHover={(cursor) => setSlash({ id: block.id, cursor })}
              onSlashKey={(e) => {
                if (query === null || !slash) return false;
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setSlash({ id: block.id, cursor: Math.min(kinds.length - 1, slash.cursor + 1) });
                  return true;
                }
                if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  setSlash({ id: block.id, cursor: Math.max(0, slash.cursor - 1) });
                  return true;
                }
                if (e.key === 'Enter') {
                  e.preventDefault();
                  const kind = kinds[Math.min(slash.cursor, kinds.length - 1)];
                  if (kind) pickSlash(block.id, kind.type);
                  return true;
                }
                if (e.key === 'Escape') {
                  setSlash(null);
                  return true;
                }
                return false;
              }}
            />
          );
        })}
      </Reorder.Group>

      {/* Add a block: the "+" on a wide screen ----------------------------- */}
      {phone ? null : (
        <div ref={addRef} className="relative">
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={addOpen}
            onClick={() => setAddOpen((v) => !v)}
            className="flex h-9 items-center gap-2 rounded-sm px-2 text-90 text-gray-600 transition-colors hover:bg-white/5 hover:text-gray-1000"
          >
            <Plus size={16} />
            Add block
          </button>
          {addOpen ? (
            <div role="menu" className={cn(menuClass, 'absolute left-0 top-full mt-1 max-h-96 overflow-y-auto')}>
              <KindList kinds={[...BLOCK_KINDS]} onPick={add} />
            </div>
          ) : null}
        </div>
      )}

      {/* The phone's block bar, in place of the tabs while a note is open --- */}
      {phone ? <PhoneBlockBar onAdd={add} /> : null}

      <Dialog
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete this note?"
        footer={
          <div className="flex w-full justify-end gap-2">
            <Button buttonStyle="subtle" onClick={() => setConfirmDelete(false)}>
              Keep
            </Button>
            <Button
              variant="negative"
              onClick={() => {
                setConfirmDelete(false);
                deleteNote(note.id);
                onDeleted();
              }}
            >
              Delete
            </Button>
          </div>
        }
      >
        <p className="text-100 text-gray-800">“{note.title.trim() || 'Untitled'}” goes for good.</p>
      </Dialog>
    </div>
  );
};

/** Checklist · Counter · Trophies · Text, and More for the rest. */
const PhoneBlockBar: React.FC<{ onAdd: (type: BlockType) => void }> = ({ onAdd }) => {
  const [more, setMore] = useState(false);
  const quick: { type: BlockType; label: string; icon: React.ElementType }[] = [
    { type: 'check', label: 'Checklist', icon: CheckSquare },
    { type: 'counter', label: 'Counter', icon: Hash },
    { type: 'trophies', label: 'Trophies', icon: Trophy },
    { type: 'text', label: 'Text', icon: Type },
  ];
  const button =
    'flex h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-md bg-gray-200 text-50 font-bold text-gray-800 active:bg-gray-300';

  return createPortal(
    <>
      <div
        className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 bg-gray-100/96 px-2.5 pb-[calc(0.5rem+env(safe-area-inset-bottom))] pt-2"
        // Keeps the bar from stealing focus, so the keyboard stays up.
        onMouseDown={(e) => e.preventDefault()}
      >
        <div className="flex gap-1.5">
          {quick.map(({ type, label, icon: Icon }) => (
            <button key={type} type="button" onClick={() => onAdd(type)} className={button}>
              <Icon size={17} />
              {label}
            </button>
          ))}
          <button type="button" onClick={() => setMore(true)} className={button} aria-label="More blocks">
            <Plus size={17} />
            More
          </button>
        </div>
      </div>
      <Dialog isOpen={more} onClose={() => setMore(false)} title="Add block">
        <div className="grid grid-cols-3 gap-2">
          {BLOCK_KINDS.map(({ type, label, icon: Icon }) => (
            <button
              key={type}
              type="button"
              onClick={() => {
                setMore(false);
                onAdd(type);
              }}
              className="flex h-18 flex-col items-center justify-center gap-1.5 rounded-lg bg-gray-200 text-75 font-bold text-gray-900 active:bg-gray-300"
            >
              <Icon size={20} className="text-gray-700" />
              {label}
            </button>
          ))}
        </div>
      </Dialog>
    </>,
    document.body,
  );
};
