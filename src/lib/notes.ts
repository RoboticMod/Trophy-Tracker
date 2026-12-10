/**
 * Notes: the model and its rules, with no React.
 *
 * A note is a title, a few properties (games, folders, status, difficulty,
 * pinned) and an ordered list of blocks. A goal is simply a note: its progress
 * is its ticked checklist items over all of them.
 */

export type NoteStatus = 'idea' | 'active' | 'done';
export type NoteDifficulty = 'easy' | 'hard' | 'brutal';

export const NOTE_STATUSES: readonly NoteStatus[] = ['idea', 'active', 'done'];
export const NOTE_DIFFICULTIES: readonly NoteDifficulty[] = ['easy', 'hard', 'brutal'];

export const STATUS_LABEL: Record<NoteStatus, string> = {
  idea: 'Idea',
  active: 'In progress',
  done: 'Done',
};

export const DIFFICULTY_LABEL: Record<NoteDifficulty, string> = {
  easy: 'Easy',
  hard: 'Hard',
  brutal: 'Brutal',
};

/** A moment in a video, and what it is for. Seconds from the start. */
export interface VideoStamp {
  t: number;
  label: string;
}

export type Block =
  | { id: string; type: 'text'; text: string }
  | { id: string; type: 'heading'; text: string }
  | { id: string; type: 'check'; text: string; done: boolean }
  | { id: string; type: 'counter'; label: string; value: number; goal?: number; step?: number }
  | { id: string; type: 'progress'; label: string; value: number }
  | { id: string; type: 'trophies'; gameId: string }
  | { id: string; type: 'youtube'; videoId: string; start?: number; stamps: VideoStamp[] }
  | { id: string; type: 'callout'; text: string; tone: 'info' | 'missable' }
  | { id: string; type: 'spoiler'; text: string }
  | { id: string; type: 'toggle'; title: string; text: string }
  | { id: string; type: 'divider' };

export type BlockType = Block['type'];

export interface Note {
  id: string;
  title: string;
  blocks: Block[];
  gameIds: string[];
  /** Folders, which are ordinary collections. */
  collectionIds: string[];
  status: NoteStatus;
  difficulty: NoteDifficulty | null;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
  /**
   * When the note last became done, set and cleared by `GameContext.updateNote`
   * on the crossing. Notes finished before 0.27.0 have none: read `doneAt`.
   */
  completedAt?: string;
}

/** When a done note was finished: its completion time, else its last edit. */
export const doneAt = (note: Pick<Note, 'completedAt' | 'updatedAt'>): string =>
  note.completedAt ?? note.updatedAt;

export const newId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

/** A fresh, empty block of a type. */
export function makeBlock(type: BlockType, gameId?: string): Block {
  const id = newId();
  switch (type) {
    case 'text':
    case 'heading':
    case 'spoiler':
      return { id, type, text: '' };
    case 'check':
      return { id, type, text: '', done: false };
    case 'counter':
      return { id, type, label: '', value: 0, step: 1 };
    case 'progress':
      return { id, type, label: '', value: 0 };
    case 'trophies':
      return { id, type, gameId: gameId ?? '' };
    case 'youtube':
      return { id, type, videoId: '', stamps: [] };
    case 'callout':
      return { id, type, text: '', tone: 'info' };
    case 'toggle':
      return { id, type, title: '', text: '' };
    case 'divider':
      return { id, type };
  }
}

/** Checklist items ticked, and how many there are. */
export function noteChecks(note: Pick<Note, 'blocks'>): { done: number; total: number } {
  let done = 0;
  let total = 0;
  for (const block of note.blocks) {
    if (block.type !== 'check') continue;
    total += 1;
    if (block.done) done += 1;
  }
  return { done, total };
}

/**
 * Whether a note counts as a goal in the figures (Home's "Goals 1/2", Stats):
 * it has something to tick, or it was marked done. A reference note — a
 * loadout, a route — is not one.
 */
export const isGoal = (note: Pick<Note, 'blocks' | 'status'>): boolean =>
  note.status === 'done' || note.blocks.some((block) => block.type === 'check');

/** Done by status, or by every checklist item being ticked. */
export function isNoteDone(note: Pick<Note, 'blocks' | 'status'>): boolean {
  if (note.status === 'done') return true;
  const { done, total } = noteChecks(note);
  return total > 0 && done === total;
}

/** Everything a search should find in a note, lower-cased. */
export function noteSearchText(note: Note): string {
  const parts: string[] = [note.title];
  for (const block of note.blocks) {
    switch (block.type) {
      case 'text':
      case 'heading':
      case 'check':
      case 'callout':
        parts.push(block.text);
        break;
      case 'counter':
      case 'progress':
        parts.push(block.label);
        break;
      case 'toggle':
        parts.push(block.title, block.text);
        break;
      case 'youtube':
        block.stamps.forEach((stamp) => parts.push(stamp.label));
        break;
      default:
        break;
    }
  }
  return parts.join('\n').toLowerCase();
}

/* -------------------------------------------------------------------------- */
/* YouTube                                                                     */
/* -------------------------------------------------------------------------- */

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

/** "1h2m3s", "2m10s", "130", "1:02:03" or "2:10" as seconds. */
export function parseTime(value: string | null | undefined): number | undefined {
  if (!value) return undefined;
  const v = value.trim();
  if (/^\d+$/.test(v)) return Number(v);
  const hms = v.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
  if (hms && (hms[1] || hms[2] || hms[3])) {
    return Number(hms[1] ?? 0) * 3600 + Number(hms[2] ?? 0) * 60 + Number(hms[3] ?? 0);
  }
  const colon = v.split(':').map(Number);
  if (colon.length >= 2 && colon.length <= 3 && colon.every((n) => Number.isFinite(n) && n >= 0)) {
    return colon.reduce((sum, n) => sum * 60 + n, 0);
  }
  return undefined;
}

/** Seconds as "3:15" or "1:02:03". */
export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

/**
 * The video id and start time in a YouTube link, or null for anything else.
 * Accepts watch, youtu.be, shorts, live and embed links.
 */
export function parseYouTube(input: string): { videoId: string; start?: number } | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^(www\.|m\.|music\.)/, '');
  let id: string | null = null;

  if (host === 'youtu.be') {
    id = url.pathname.slice(1).split('/')[0];
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (url.pathname === '/watch') id = url.searchParams.get('v');
    else {
      const match = url.pathname.match(/^\/(?:shorts|live|embed)\/([^/?#]+)/);
      id = match?.[1] ?? null;
    }
  }

  if (!id || !VIDEO_ID.test(id)) return null;
  const start = parseTime(url.searchParams.get('t') ?? url.searchParams.get('start'));
  return start ? { videoId: id, start } : { videoId: id };
}

/** The privacy-enhanced player, starting at a time and playing at once. */
export const youTubeEmbedUrl = (videoId: string, start?: number): string => {
  const params = new URLSearchParams({ autoplay: '1', rel: '0' });
  if (start) params.set('start', String(Math.floor(start)));
  return `https://www.youtube-nocookie.com/embed/${videoId}?${params.toString()}`;
};

export const youTubeThumbUrl = (videoId: string): string =>
  `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

export const youTubeWatchUrl = (videoId: string, start?: number): string =>
  `https://www.youtube.com/watch?v=${videoId}${start ? `&t=${Math.floor(start)}s` : ''}`;

/* -------------------------------------------------------------------------- */
/* Repair                                                                      */
/* -------------------------------------------------------------------------- */

const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const num = (v: unknown, fallback = 0): number =>
  typeof v === 'number' && Number.isFinite(v) ? v : fallback;
const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];

/** One block as written by any version, or null when it cannot be read. */
function repairBlock(raw: unknown): Block | null {
  if (!raw || typeof raw !== 'object') return null;
  const b = raw as Record<string, unknown>;
  const id = typeof b.id === 'string' && b.id ? b.id : newId();
  switch (b.type) {
    case 'text':
    case 'heading':
    case 'spoiler':
      return { id, type: b.type, text: str(b.text) };
    case 'check':
      return { id, type: 'check', text: str(b.text), done: b.done === true };
    case 'counter': {
      const goal = num(b.goal, 0);
      return {
        id,
        type: 'counter',
        label: str(b.label),
        value: num(b.value),
        goal: goal > 0 ? goal : undefined,
        step: Math.max(1, num(b.step, 1)),
      };
    }
    case 'progress':
      return { id, type: 'progress', label: str(b.label), value: Math.min(100, Math.max(0, num(b.value))) };
    case 'trophies':
      return { id, type: 'trophies', gameId: str(b.gameId) };
    case 'youtube': {
      const stamps = Array.isArray(b.stamps)
        ? b.stamps.flatMap((s): VideoStamp[] => {
            const o = s as Record<string, unknown> | null;
            return o && typeof o.t === 'number' ? [{ t: o.t, label: str(o.label) }] : [];
          })
        : [];
      const start = num(b.start, 0);
      return { id, type: 'youtube', videoId: str(b.videoId), start: start || undefined, stamps };
    }
    case 'callout':
      return { id, type: 'callout', text: str(b.text), tone: b.tone === 'missable' ? 'missable' : 'info' };
    case 'toggle':
      return { id, type: 'toggle', title: str(b.title), text: str(b.text) };
    case 'divider':
      return { id, type: 'divider' };
    default:
      return null;
  }
}

/** A note as read from the database or a backup, made whole. */
export function repairNote(raw: unknown): Note | null {
  if (!raw || typeof raw !== 'object') return null;
  const n = raw as Record<string, unknown>;
  if (typeof n.id !== 'string' || !n.id) return null;
  const now = new Date().toISOString();
  const status = NOTE_STATUSES.includes(n.status as NoteStatus) ? (n.status as NoteStatus) : 'active';
  const difficulty = NOTE_DIFFICULTIES.includes(n.difficulty as NoteDifficulty)
    ? (n.difficulty as NoteDifficulty)
    : null;
  return {
    id: n.id,
    title: str(n.title),
    blocks: Array.isArray(n.blocks)
      ? n.blocks.map(repairBlock).filter((b): b is Block => b !== null)
      : [],
    gameIds: strings(n.gameIds),
    collectionIds: strings(n.collectionIds),
    status,
    difficulty,
    pinned: n.pinned === true,
    createdAt: typeof n.createdAt === 'string' ? n.createdAt : now,
    updatedAt: typeof n.updatedAt === 'string' ? n.updatedAt : now,
    completedAt: typeof n.completedAt === 'string' && n.completedAt ? n.completedAt : undefined,
  };
}

/** Pinned first, then most recently edited. */
export const byRecent = (a: Note, b: Note): number =>
  Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt);
