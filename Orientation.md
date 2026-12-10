# Orientation

Read this at the start of a session instead of the codebase. It says what the app
is, where each thing lives, and which rules are load-bearing. Under 250 lines on
purpose — if it stops fitting, something in it has stopped being orientation.

## What it is

**Trophy Tracker** — a notes app for game goals on top of a Steam and
PlayStation 5 library. Trophy and achievement **counts** sync from the
platforms; Ibrar writes his own challenges as **notes** with checklists,
counters and the rest.

React 19 · TypeScript · Vite 6 · Tailwind v4 · react-router 7 (hash) · motion ·
Supabase (Postgres + Auth + one edge function). No test framework:
`npm run lint` (`tsc --noEmit`) is the safety net; `npm run dev` serves on 3000.

## Routes

Every route below `/` renders inside [`AppLayout`](src/components/AppLayout.tsx).
Four fixed tabs: **Home · Notes · Library · Stats** ([`lib/navigation.ts`](src/lib/navigation.ts)).

| Path | File | What it is |
|---|---|---|
| `/` | `pages/DashboardView.tsx` | Home: Pinned notes, Now playing rows, Recent feed (trophies, goals, 100%, beaten) |
| `/notes`, `/notes/:id` | `pages/NotesView.tsx` | Notes list and the note editor; `/notes/new?game=&folder=` makes one |
| `/library`, `/library/:gameId` | `pages/LibraryView.tsx` → `LibraryBrowser` | Every game as rows + the game page (`GamePage`); from 1280 side by side |
| `/library?list=` | `pages/ListView.tsx` | Its own page per list: Playing cards, Backlog table, Beaten/100% cover shelf, folder (notes, then game rows), Unshelved rows |
| `/stats` | `pages/StatsView.tsx` | Period (`stats-period`), four tiles, four bar sections (`statsOrder`) |
| `/settings` | `pages/SettingsView.tsx` | From 1024 a 220px section list + one group; below, a profile card and grouped rows, `?section=<id>` opens one |
| `/setup` | `pages/SetupView.tsx` | Where a brand-new account lands |

Redirects: `/playing`, `/backlog`, `/achievements`, `/collections?list=`,
`/search` → Library; `/call-of-duty` → Home. Signed out: `AuthView`. No
Supabase credentials: `SetupNotice`.

## The data model

A game is a row with counts, dates, an optional platform link, and an array of
**collection ids**. That array is the whole filing system.

**Four collections are permanent** ([`lib/collections.ts`](src/lib/collections.ts)):
`perm-backlog · perm-playing · perm-beaten · perm-complete` — the sidebar's
**Lists**. Everything else is a **folder** (an ordinary collection): deletable,
coloured, any number per game and per note.

- A game is on **at most one** shelf. `fileInPermanent`, `toggleCollection` and
  `normalizeCollections` (before every push) enforce it.
- Shelves are undeletable, app-coloured (`withPermanentColors`), permanent
  **by id, never a stored flag**. `listParamFor` / `listFromParam` map them to
  Library's `?list=` names.

**100% has exactly one definition**: `isPerfect` in
[`lib/completion.ts`](src/lib/completion.ts). `perm-complete` *follows* it;
Library's `?list=complete` filters by `isPerfect`, not by the shelf.

**Notes** ([`lib/notes.ts`](src/lib/notes.ts), all rules, no React): one
`notes` row per note — `title`, `blocks jsonb`, `game_ids text[]`,
`collection_ids text[]`, `status` (`idea·active·done`), `difficulty`
(`easy·hard·brutal`·null), `pinned`, timestamps, `completed_at` (set/cleared
by `updateNote` on the done crossing; `doneAt` falls back to `updatedAt`). Blocks: `text`, `heading`,
`check`, `counter` (value, optional goal and step), `progress` (0–100),
`trophies` (a gameId; reads the game's live count, stores no copy), `youtube`
(videoId, start, stamps), `callout` (info·missable), `spoiler`, `toggle`,
`divider`. `repairNote` fixes anything read from the DB or a backup.

- **A goal is a note** with a check block or status done (`isGoal`). Progress =
  ticked / all `check` blocks (`noteChecks`); done when `status` is done or
  every check is ticked (`isNoteDone`). Counters' goals do not count.
- An empty note (no title, games, folders or words) is deleted when you leave it.

## Data flow

```
UI  →  GameContext  →  optimistic setState (+ latest ref)
                    →  push()  →  db.ts  →  Supabase
                              ↘  on failure: localCache queue, retried on reconnect
```

[`GameContext`](src/context/GameContext.tsx) is the only writer, notes included.
Notes are exposed through **`useNotes()`**, a second context the same provider
owns, so typing in a note does not re-render library readers.

- **Optimistic, always**; a failed write queues. A `latest` ref sits beside
  state for reads across an await.
- **Notes save on a pause** (`NOTE_SAVE_MS`, 700 ms per note), flushed on
  `pagehide`. `db.upsertNote` is last-write-wins on `updated_at` (reads the
  row's time first; an older write is skipped). No `touch_updated_at` trigger on
  `notes` — the client's edit time is the one compared.
- **`localCache` snapshot** paints the last library first, written 1 s after
  state settles; `CACHE_VERSION` 3. Queue kinds: game, collections,
  collection, profile, note. Old `camo` entries are dropped on flush.
- **Later tables load on their own** (`platform_accounts`, `notes`): a project
  missing one keeps its library; Notes says it cannot save.
- **Restore replaces**: `replaceAll` deletes, through the queue, every game,
  folder and (when the backup has them) note not in the backup. Backups are
  **6.0.0**; an older backup's `camoGames` is ignored, one without `notes`
  keeps the current notes.

## Sync

One edge function, `supabase/functions/game-data`, because the upstreams send no
CORS headers and the Steam key must not ship in the bundle. Routes: `search`,
`app/:id(/players)`, `me/steam/{resolve,library,achievements}`,
`me/psn/{link,unlink,titles,title/:id}`, `me/delete`.

- [`SyncContext`](src/context/SyncContext.tsx) is the only place platform data is
  fetched: on open, periodically, on focus, on reconnect, on add or link.
- [`useSteamSync`](src/lib/useSteamSync.ts) / [`usePsnSync`](src/lib/usePsnSync.ts)
  fetch and write; [`lib/sync.ts`](src/lib/sync.ts) holds only the **rules**.
- A sync never touches `rating`; its shelf moves announce themselves
  (`automatic: true` → `GameMovedDialog`). PSN counts follow `usePsnTrophyScope`.
- Cover art backfills from RAWG ([`useCoverArt`](src/lib/useCoverArt.ts)) at
  idle. A miss is recorded and retried in a week.

## Design system

[`src/index.css`](src/index.css) — one `@theme` block of tokens, then utilities.
**No raw hex outside it** (folder colours are row data, picked from
`COLLECTION_COLORS`). Each colour means one thing: **blue** progress and
interaction, **gold 100% only**, **green** done/synced, **orange** (`notice`)
warning, offline and missable, **violet "your goals"** (checklist meters,
goal counters, spoilers). Folder dots are never gold.

- **Class strings must be literal.** Tailwind v4 scans source text.
- **`cn` joins, it does not merge.** A variant is a prop, never an outside override.
- Primitives live in [`components/ui/`](src/components/ui), re-exported from
  `index.ts`. `Meter` tones: accent, trophy, positive, violet; sizes s·m·l.
- **Shared pieces (Phase 4):** `PageHeader` (28px H1, icon tile, count, one
  control), `SectionLabel`, rows with a `gray-200` line above each and below
  the last, `meterTone(game)` (gold 100%, green Beaten, else blue),
  `TrophyCount`, `MetaLine`, `RatingChip`, `NoteTile`, `StatTile surface="card"`,
  `Segmented` (sign-in, add game).

## Shell

- **From 1024px: a 232px sidebar, no top bar.** Wordmark and **+** (New note /
  Add game / New folder, [`AddMenu`](src/components/AddMenu.tsx)); one search
  box for games and notes ([`GlobalSearch`](src/components/GlobalSearch.tsx));
  the four tabs; **Lists** (the shelves, 100% in gold); **Folders** (colour
  dots). Account menu, bell and sync at the foot. No counts.
- **Below 1024: the phone layout.** 60px header (22px title): back on deeper pages (a note,
  a game, a filtered list, Settings) + title, the page's slot (`PhoneHeaderAction`), the
  account avatar (Sync now, Settings, Log out) and **+**. 60px bottom bar, the
  four tabs. On a note the bar is replaced by its block bar.
- **Pages that lay out their own panes** claim `useMainFlush()` (Notes and
  Library on a desktop): main drops its padding and scroll, each pane scrolls itself.
- **Scroll is per history entry** (`location.key`): restored on POP, top on push.
- **Every `Dialog` is a bottom sheet on a phone** and portals to `<body>`.
- **Game page** ([`GamePage`](src/components/GamePage.tsx)): banner, chips
  (`GameChips`), trophies, **Your goals** ([`GameGoals`](src/components/notes/GameGoals.tsx)),
  notes about this game alone, linked notes, delete. Cards, search and
  `goToGame` all open `/library/:id`. **The edit dialog is the only way to edit a game.**
- **Folders** are created from + and edited from Library (`FolderEditDialog`:
  name, colour, delete — games and notes stay).

## Notes UI

- **Notes tab** ([`NotesView`](src/pages/NotesView.tsx)): from 1280 three panes
  (sidebar, 360px list, note ≤ 880px); below that list or note. "All folders"
  and Recent/Title/Progress dropdowns (synced prefs `notes-folder`, `notes-sort`).
- **List card** ([`NoteCard`](src/components/notes/NoteList.tsx)): title, game
  or "N games", violet meter + `3/5`; green "Done"; "Idea" with no checks.
- **Editor** ([`NoteEditor`](src/components/notes/NoteEditor.tsx), blocks in
  [`Blocks.tsx`](src/components/notes/Blocks.tsx)): title, pin, ⋯ (delete);
  chips for games, folders, status, difficulty; the checklist meter; blocks in a
  motion `Reorder.Group`.
  - Each block has a grip: drag to move (touch too — `touch-action: none`),
    tap for Turn into / Step and goal / Duplicate / Move / Delete.
  - `/` in a text block opens the block menu; `[] `, `# `, `> `, `! `, `---`
    convert as typed. Enter makes the next line (a checklist continues; an
    empty item ends it); Backspace on an empty line merges back.
  - Pasting a YouTube link embeds it. The player is a thumbnail until pressed,
    then `youtube-nocookie.com`; a stamp restarts it at that time.
- Plain text only in v1 — no rich text, no images.

## What is load-bearing

**Copy is a few words, or none** — kept only for an error, what a destructive
action costs, or something you must do.

- **Every game opens its page** (`/library/:id`): list rows, cards and covers
  are a stretched `NavLink` over the item, controls inside sit above it (`z-10`).
- **100% reads gold**: gold count, gold "100%", the award at full colour. The
  foil (`trophy-glow`, `trophy-spot`, `trophy-sweep`) is left only in the
  added / moved dialogs and notifications.
- **Beaten has a date**: filing a game onto Beaten sets `completedAt` when it
  has none (`updateGame`); clearing follows the 100% rules only.
  Desktop main padding is 40px 48px 64px (`page-container`).
- **Sort lives in `SortControl`** — a phone-header icon, a `PageHeader` pill
  from 768.
- **Notifications**: each settled sync compares award counts with the device's
  marks and files what moved — per game, 30 days, 50 max, per device. Home's
  Recent feed reads them (Trophy / 100% chips).
- **Naming**: users see "Folders", "PlayStation"; code and stored keys keep
  `collections`, `ps5`, `sidebarConfig`. Old `SidebarConfig` keys (tab
  visibility, order, names) may still be stored and are ignored.
- **Version and changelog**: [`lib/changelog.ts`](src/lib/changelog.ts) is the
  one source — `APP_VERSION` is its newest entry; `package.json` and both
  `trophy-tracker` lines in `package-lock.json` match. Middle number for a
  feature, last for small changes. **Every shipped change adds an entry.**

### Performance rules

A library runs to 150 games, so anything per row is paid 150 times.

- **Rows and cards do not read the game context.** A page reads it once (goal
  counts in one pass, `useGoalTally`) and passes each item its slice.
- **Notes live in `useNotes()`**, not `useGame()`: a keystroke must not reach
  library readers. Search builds its note index only while there is a query.
- **Windows mount on first open** via [`lib/lazyDialogs.tsx`](src/lib/lazyDialogs.tsx);
  pages via `preloadable` in `App.tsx`, both prefetched on idle. Not `React.lazy`.
- **No `layout` animation, no per-card blur or big shadow.** No backdrop blur
  over scrolling content.
- YouTube embeds load nothing but a thumbnail until pressed.

### Retired (0.24–0.26)

- **Call of Duty camo tracker** and **per-game award lists**: code removed.
  The `camo_games` and `game_awards` tables stay in `schema.sql`, unread;
  [`supabase/drop-retired-tables.sql`](supabase/drop-retired-tables.sql) drops
  them when Ibrar decides to. `logo_image` / `poster_image` columns stay, unread.
- Playing, Backlog, 100% and Lists pages, Search page, tab customisation.

### Known gaps

- **Not exercised against a live account**: everything was driven end to end
  in a browser against a mocked Supabase (fixtures, intercepted REST) — notes,
  the shell, Library filters, drag, cleanup of empty notes. The real round trip
  (RLS on `notes`, the `updated_at` comparison) is the first live test.
- `upsertNote` is two requests (read time, then write). An RPC with a
  conditional upsert would make it one.
- `deleteCollection` writes once per affected game and note.
- **Phase 4** (see `CLAUDE_CODE_HANDOFF.md`): 0.27.0 built the shared pieces,
  Home and Stats; 0.28.0 Library and the game page; 0.29.0 the list pages;
  0.30.0 Settings, sign-in, setup, folder and add/edit dialogs. Not matched to
  the pictures yet: Edit's two-column fields, Store details, Connected accounts
  rows on Setup. Stats' Earned ignores the period.
- **Mixed line endings**: CRLF in `App.tsx`, `db.ts`, `types.ts`, several
  `ui/` files, `package-lock.json`, the edge function, `schema.sql`. Keep each
  file's own.

---

*Updated per session. If something here is no longer true, fix it here first.*
