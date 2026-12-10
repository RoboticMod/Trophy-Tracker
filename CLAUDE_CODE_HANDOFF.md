# Handoff for Claude Code

Written 2026-12-11, at version **0.26.1**. Read in this order:

1. `Orientation.md` — the map of the codebase and its rules (current as of 0.26.1).
2. This file — working rules, current state, and **Phase 4 as finally designed**.
3. `design/redesign/*.png` — a picture of every screen in this file. **Open the
   image named in each section before building it.** They are the spec; the
   text says what the pictures can't (data, behaviour, what not to build).
4. `REDESIGN_HANDOFF.md` — the original four-phase brief. Phases 1–3 are done.
   Its Phase 4 is **superseded by this file**.

`HANDOFF.md` is an older spec: history, not a to-do list.

## Who you're working with

- Ibrar: a designer and basic coder. Explain plainly; prefer GUI steps over CLI.
  When a CLI step is unavoidable, give the exact command.
- Push back when an idea is weak; don't agree just to agree. Say plainly when
  you're unsure. Ask when a request is ambiguous instead of guessing.
- Replies: bold section headers **Reasoning**, **Answer**, **Caveat**, scannable.
- Windows + PowerShell. `npx` is blocked by execution policy: use **`npx.cmd`**.
- Deploys by committing to `main` in **GitHub Desktop** and pushing. The GitHub
  Actions workflow runs `npm ci`, `npm run lint`, `npm run build`; all three
  must pass. **Never commit or push yourself**; Ibrar does it.

## How every change is shipped (do all of it, every time)

1. Make the change. Keep every existing feature unless this file removes it.
2. `npm run lint` (`tsc --noEmit`) and `npm run build` must both pass.
3. Add an entry at the top of `src/lib/changelog.ts`. `APP_VERSION` comes from
   the newest entry. Middle number for a feature, last for a fix or UI tweak.
4. Bump the same version in `package.json` **and** both `"name": "trophy-tracker"`
   version lines of `package-lock.json` (lines 3 and 9). Nothing else in the lock.
5. Update `Orientation.md` where it is no longer true. Keep it **under 250
   lines** (it is 236) by condensing, not growing.
6. Summarise what changed, then tell him to commit and push.

## Hard rules

- **No raw hex in components.** Colours are tokens in `src/index.css` (the
  table below maps every colour in the pictures to one). Meanings: blue
  (accent) progress and interaction, **gold (trophy) 100% only**, green
  (positive) done/beaten/synced, orange (notice) warning/missable, **violet
  "your goals"** (note checklists and goals). Folder dots are never gold.
- **Tailwind class strings must be literal.** `cn` joins, it doesn't merge.
- **`GameContext` is the only writer** (optimistic, offline queue). Notes are
  read through `useNotes()`, games through `useGame()`. Keep them apart so a
  keystroke in a note never re-renders library readers.
- **`isPerfect` is the only definition of 100%.**
- **Schema changes go in `supabase/schema.sql`**, re-runnable (`if not exists`,
  `drop … if exists`). No destructive SQL; never drop a table or column.
- **Line endings are mixed.** CRLF: `App.tsx`, `lib/db.ts`, `lib/steam.ts`,
  `types.ts`, `context/SyncContext.tsx`, `pages/AuthView.tsx`, `ui/index.ts`,
  `ui/Button.tsx`, `ui/Dialog.tsx`, `ui/Field.tsx`, `ui/Meter.tsx`,
  `ui/OverlayBadge.tsx`, `ui/Switch.tsx`, `EditGameModal.tsx`, `TrophyBadge.tsx`,
  `PlatformIcon.tsx`, `schema.sql`, the edge function, `package-lock.json`,
  `README.md`, `index.html`, `.env.example`, `.github/workflows/deploy.yml`,
  `.claude/launch.json`. `CoverArt.tsx` is **mixed within the file**; don't
  normalise it. Everything else is LF. Keep each file's own.
- **Seed no sample data.** No game art bundled. Every game, note, rating and
  number in the pictures is made up.
- **Copy: "no yapping"** (Ibrar's words). No secondary status lines, no
  platform names after counts, no subtitles under headings, no helper hints.
  Headings, titles, numbers and dates of events stay.

## State of things

### Done (0.24.0 → 0.26.1, one changelog entry each)

- **0.24.0** — Call of Duty camo tracker and per-game award lists removed. Edge
  routes for awards, logos and posters removed. Backups are format 6.0.0.
  `camo_games` / `game_awards` stay in Supabase, unread;
  `supabase/drop-retired-tables.sql` drops them when Ibrar decides.
- **0.25.0** — Fixed four tabs (Home · Notes · Library · Stats). 232px sidebar
  from 1024 (search, tabs, Lists, Folders, account/bell/sync at the foot);
  phone header + bar below. One **+** (`AddMenu`). Playing/Backlog/Beaten/
  100% are `/library?list=` filters; old paths redirect. Folder dialogs in
  `components/FolderDialogs.tsx`. Tab customisation gone.
- **0.26.0** — Notes: `notes` table, `lib/notes.ts`, `NotesView`, `NoteEditor` +
  `Blocks`, `NoteCard`, `GameGoals` in the game dialog.
- **0.26.1** — `useNotes()` context split, debounced snapshot write, dead code
  removed (DonutChart, MetricCard → `ui/StatTile.tsx`, NativeSelect, three CSS
  utilities, poster/logo hooks).

### Shipped deviations from REDESIGN_HANDOFF.md (keep unless Ibrar says)

- The phone header has an **account avatar** (Sync now, Settings, Log out) on
  tab pages: otherwise a phone has no route to Settings.
- **No bell on a phone.** Notifications show in Home's Recent feed.
- Phone note header reads "Notes", not the note title (the title is the H1).

### Check with Ibrar before starting

- 0.24–0.26.1 were applied to his folder from a zip and verified byte-for-byte.
  **Ask whether he has committed and pushed**, so Phase 4 is a clean diff.
- Has he re-run the schema SQL in Supabase (adds `notes`)? Until then Notes
  shows "Notes can't save yet".
- `npx.cmd supabase functions deploy game-data` (the edge function shrank).
- Nothing has been run against his real account yet. Notes' first live save is
  the real test of RLS and the `updated_at` comparison in `db.upsertNote`.

## Phase 4 — every remaining screen

Four versions. **Stop after each** so Ibrar can push and check on his phone.

| Version | Scope | Pictures |
|---|---|---|
| 0.27.0 | shared pieces, note completion date, Home, Stats | `desktop-home`, `phone-home`, `desktop-stats`, `phone-stats` |
| 0.28.0 | Library list + game page | `desktop-library-and-game-page`, `phone-library`, `phone-game-page` |
| 0.29.0 | list pages: Playing, Backlog, Beaten, 100%, folder | `desktop-list-*`, `phone-list-*`, `desktop-folder`, `phone-folder` |
| 0.30.0 | Settings, sign-in, setup, dialogs and menus | `desktop-settings`, `phone-settings`, `*-sign-in`, `desktop-setup`, `dialogs-*`, `phone-add-game` |

Interactive canvas (Ibrar can open it; you probably can't, and don't need to):
https://claude.ai/code/artifact/da981b4b-832c-42ca-b9cc-dffc5213f61a

### Colours in the pictures → tokens

| Picture | Token | Used for |
|---|---|---|
| `#05070b` | `gray-50` | page |
| `#0a0e18` | `gray-75` | sidebar, dialogs, sheets |
| `#0f1422` | `gray-100` | cards, inputs, quiet buttons |
| `#171d2e` | `gray-200` | secondary buttons, art placeholder, row lines |
| `#232b40` | `gray-300` | borders, meter track |
| `#3a4560` / `#333c56` | `gray-400` | the `·` between meta parts |
| `#7d88a8` · `#9aa5c4` · `#c4cce0` · `#e8edf7` | `gray-600` · `700` · `800` · `900` | labels · meta · secondary · text |
| `#0068cc` · `#007aef` · `#0c2444` · `#7da6ff` | `accent-600` · `700` · `200` · `900` | primary button · meters/focus · selected bg · links/selected text |
| `#1a1033` · `#a78bfa` · `#4a4370` | `violet-100` · `violet-900` · `violet-900/35` | goals chip · goals · empty checkbox border |
| `#0b2a20` · `#2bb98c` · `#4ee3b1` | `positive-100` · `700` · `900` | beaten / done |
| `#2b2108` · `#f5b840` · `#ffd47e` · `#5c4515` | `trophy-100` · `700` · `900` · `trophy-700/35` | 100% only |
| `#2a1608` · `#ffb27a` | `notice-100` · `notice-900` | warnings |
| `#2a1212` · `#ff8a8a` · `#3a1a1a` | `negative-100` · `negative-900` · `negative-700/25` | delete, danger zone |
| `#120e05` / `#06120d` | `trophy-700/6` / `positive-700/6` over the page | 100% / Beaten summary strips |
| `#f472b6`, `#52c294` | folder colours (`COLLECTION_COLORS`, data) | folder dots and edges |
| rating chip ring | `ratingColor()` in `lib/rating.ts` | ratings, red → green over 0–10 |

### Shared pieces (build first, in 0.27.0, and reuse everywhere after)

- **Page header:** H1 28/36 bold. Optional 36px icon tile before it (list
  pages), optional count after it in `gray-600` 15px, one control on the right
  (usually a `Select`). Desktop main padding 40px 48px 64px; 32–40px between
  sections. Phone header 60px: 22px bold title, back arrow on deeper pages.
- **Section label:** the existing `eyebrow` utility, with an optional link on
  the right ("All notes", "+ New note").
- **Rows:** a 1px `gray-200` line above each row and below the last. No zebra,
  no cards around lists.
- **Meter colour rule:** 100% → `trophy-700`, on the Beaten shelf →
  `positive-700`, anything else → `accent-700`. Goals → violet.
- **Trophy count:** `TrophyBadge` (muted unless perfect) then `38/42`;
  `trophy-900` text when perfect. This is the app's existing pattern; keep it
  everywhere a count appears.
- **Meta line:** `PlatformIcon` (12px, `gray-700`) leads with **no** separator
  after it, then parts joined by `·` in `gray-400`: "86 h · Today".
- **Rating on art:** the badge `GameCard` already draws top-left (dark scrim,
  1px ring in `ratingColor`, white figures). Extract it into one component.
- **Award on art:** `TrophyBadge` top-right with `overlay-mark-shadow`, only on
  perfect games. **There is no gold ring around covers anywhere** (it was tried
  and rejected as clutter).
- **Sidebar tweaks:** the + button is 32px so the wordmark never touches it.
  The active **100%** list uses gold (`trophy-100` bg, `trophy-900` text), not
  accent. An active folder row uses `gray-200` bg and `gray-900` text.

### 0.27.0 — note completion date, Home, Stats

**1. A completion date on notes (prerequisite).** Home's Recent feed and Stats'
"Toughest goals done" need *when* a goal was finished.
- `schema.sql` §10: `add column if not exists completed_at timestamptz`.
- `lib/notes.ts`: `completedAt?: string` on `Note`; `repairNote` reads it.
  `db.ts` maps `completed_at`.
- `GameContext.updateNote`: on the crossing `!isNoteDone(before) &&
  isNoteDone(after)` set `completedAt = now`; on the reverse crossing clear it.
- Existing done notes have none: show `updatedAt` instead. Don't backfill.
- Backups: optional field through `repairNote`; format stays 6.0.0.

**2. Home** (`pages/DashboardView.tsx`). Pictures `desktop-home`, `phone-home`.
- **Pinned**: pinned notes. Desktop a 3-column grid of note cards; phone a
  sideways row (220px cards). Card: title, meta (platform icon + game, or
  "3 games"), then a violet meter + `3/5`, or the block kind + value for notes
  without checks. Hidden when nothing is pinned.
- **Now playing** (left column, `1.25fr`): one row per Playing game. 112×63
  art · title with the trophy count on the right · meter · meta (hours, last
  played) with violet "Goals 1/2" on the right (omit when it has none).
- **Recent** (right column, `1fr`): one feed, newest first, max ~10. A chip of
  fixed width, then the text, then the date on the right:
  `Trophy` (accent, from `useNotifications()`: "+2 trophies · Elden Ring"),
  `Goal` (violet, notes with `completedAt`), `100%` (gold, a notification with
  `completed: true`), `Beaten` (green; needs the beaten date, see 0.29.0).
- **Remove**: Closest to 100%, Up next, the completion gauge, shelf rows, the
  subtitle. Then sweep `Gauge`, `ClosestRow`, `ShelfRows`, `grid-cards-three`,
  `card-strip`, the `PLAYING_SORT_*` / `BACKLOG_SORT_*` prefs: delete whatever
  nothing else uses (grep every import first; delete code, never data).

**3. Stats** (`pages/StatsView.tsx`). Pictures `desktop-stats`, `phone-stats`.
- A period `Select` (All time / This year / This month), synced pref
  `stats-period`.
- Four `StatTile`s, no sub-lines: **Games**, **At 100%** (gold, `TrophyPair` in
  the tile's corner), **Earned** (`accent-900`), **Your goals** `4 / 6` (violet,
  the total in `gray-600`).
- Four sections, two columns on desktop, stacked on a phone:
  **Games by list** (bars: Playing accent, Backlog `gray-600`, Beaten
  positive, 100% trophy), **Earned by platform** (`PlatformIcon` + name;
  Steam and PlayStation only), **Goals by folder** (folder dot, violet bars,
  `x/y`, plus a "No folder" row), **Toughest goals done** (rows: violet tick,
  goal, platform icon + game, date; brutal → hard → easy → none, then newest).
- Keep the stored `statsOrder` pref working: drop unknown ids, append new ones.
- **Open question, ask Ibrar:** the period can't honestly filter *Earned*.
  Only counts are synced. (a) Earned ignores the period, or (b) record a daily
  per-game count snapshot from now on. Default if he doesn't answer: (a).

### 0.28.0 — Library list and the game page

Pictures `desktop-library-and-game-page`, `phone-library`, `phone-game-page`.

**1. Game page route `/library/:gameId`.** It keeps the Library tab lit
(`tabFor` matches by prefix); on a phone the header shows back + title.
- Top to bottom: **banner** (260px desktop, 240px phone; art fading into the
  page) with Store details (secondary) and Edit (primary) top-right, the title
  (36px desktop) and chips at the bottom left: shelf chip in its colour,
  platform chip with `PlatformIcon`, hours chip with a clock, one chip per
  folder in the folder's colour.
- **Trophies block** headed with the platform's own word (`awardNoun`:
  Trophies / Achievements): a 44px `TrophyBadge` (muted unless perfect), big
  `38` / `42`, the percentage on the right, a 6px meter.
- **Your goals** (`components/notes/GameGoals.tsx`), **Notes** (3-column note
  cards for this game, "+ New note"), **Linked notes** (rows with violet
  progress and a chevron).
- Edit opens `EditGameModal`; Store details opens `GameInfoModal`; Delete
  stays. Port what `GamePersonalModal` shows that the page keeps, then
  **delete `GamePersonalModal`** and its `lazyDialogs` entry.
- `GameCard` stops owning dialogs: a tap navigates to `/library/:id` (phone)
  or selects it (desktop). Keep the rule: **cards don't read the game
  context** (pass `onOpen` from `GameList`). "Go to game" in
  `GameAddedDialog` / `GameMovedDialog` and search results navigate here.

**2. Library layout.**
- **Desktop (≥1024):** sidebar · a 360px list column · the game page. The
  column: "Library" + count + sort icon button, a filter field, one row of
  shelf pills (All · Playing · Backlog · Beaten · 100% in gold text), then rows
  of 64×36 art + title + trophy count + 3px meter; selected row `accent-200`.
  Claim `useMainFlush()` as `NotesView` does from 1280; between 1024 and 1279
  show list *or* page with back.
- **Phone:** rows, not the 2-column grid: 64×36 art, title + count, meter, meta
  (platform icon + shelf name). Pills scroll sideways and include folders.
- **Don't build "2 missable left"** (it appears on an older picture): per-trophy
  data went with the award lists in 0.24, so it can't be computed.
- `useMainFill` may become unused: check, remove it and `main[data-fill]` if so.

### 0.29.0 — list pages

Each shelf gets its own layout. Keep the URLs (`/library?list=playing` etc.);
render the shelf's page when the `list` param names a shelf or a folder.

- **Playing** (`desktop-list-playing`, `phone-list-playing`): 3 cards per row,
  equal height. 16:9 art · title · meta (hours, last played) · count + % +
  meter · "Your goals" with a violet meter, or "No goals yet" + "+ Add". **No
  "Mark beaten" button** (removed on purpose). Sort default: `recent`.
- **Backlog** (`desktop-list-backlog`, `phone-list-backlog`): rows 72px high.
  Columns: 96×54 art + title + `genres[0] · year` (from `releaseDate`) ·
  Platform (icon + name) · Progress (count + 56px meter once started, else a
  muted count) · Added (`addedAt`) · **Start** (quiet button, play icon) which
  moves the game to Playing via `fileInPermanent`. Phone: rows with a square
  play button. Sort default: `recent`. There is no "Recently added" sort
  today; ask Ibrar before adding an `added-desc` option.
- **Beaten** (`desktop-list-beaten`, `phone-list-beaten`) and **100%**
  (`desktop-list-100`, `phone-list-100`) share **one shelf component**:
  - A summary strip. Beaten: green, games + hours, flag icon on the right.
    100%: gold, games + trophies & achievements earned + hours, `TrophyPair`.
  - A grid of 3:4 covers (6 per row desktop, 3 phone). **Rating chip on the
    art top-left on both.** 100% also gets the award top-right.
  - Caption: title, then the meta line. On 100% the meta line starts with a
    gold bold **100%** (this replaces the gold ring). Then date and hours.
  - **Beaten shows no trophy counts** and has no "Back to Playing" button.
  - Sort: Beaten "Date beaten", 100% "Date completed" (`completed-desc`).
  - **Decision for Ibrar: the beaten date.** `completedAt` is only set
    automatically on reaching 100% (or typed into Edit's "Date completed").
    Proposal: when a game is filed onto Beaten without a `completedAt`, set it
    to now; clearing follows the existing 100% rules. If he says no, Beaten
    covers show no date and sort by `recent`.
- **Folder** (`desktop-folder`, `phone-folder`): header with a tile in the
  folder's colour, the name, "Edit folder" (quiet). Notes section first (note
  cards with a 2px top edge in the folder colour, "+ New note"), then games as
  rows: 96×54 art, title + meta, shelf chip, meter + count, violet goals.
- Phone list pages sit under the Library tab with a back arrow.

### 0.30.0 — Settings, sign-in, setup, dialogs and menus

Restyle only: same features, same fields. Match the pictures.
- **Settings** (`desktop-settings`): 220px section list + content up to 640px.
  Account: 64px avatar, name, email, "Upload image"; Display name + Save on one
  line; a "Sign out" row; the delete-account box in `negative` tones.
  **Phone** (`phone-settings`): a profile card and grouped rows opening each
  section. That's a structural change from today's stacked page, so **ask
  Ibrar** before building it; restyle the stacked page if he says no.
- **Sign in** (`desktop-sign-in`, `phone-sign-in`): one 400px panel: Wordmark,
  Sign in / Create account segmented control, 44px fields, "Keep me signed in
  on this device", full-width primary button. The confirm-email state is its
  own panel.
- **Setup** (`desktop-setup`): "2 of 4" plus four progress segments (done
  green, current accent, todo `gray-300`). Done steps show a green tick and
  one status word; the current step is open; Steam and PlayStation rows with
  Link buttons. Only one primary button on screen at a time.
- **Dialogs** (`dialogs-add-edit-store`, `phone-add-game`):
  - Add game: Search / Custom segmented control, focused search field,
    results with an Add button, "Recently played on Steam". Phone: a bottom
    sheet.
  - Edit game: two-column fields, platform select with `PlatformIcon`, the
    existing 0–10 rating slider (`RatingControl`; not stars), folder chips,
    "Remove" in negative text in the footer.
  - Store details: banner with title, three live numbers, fact rows, link
    buttons.
- **Menus and dialogs** (`dialogs-menus-folders-restore`):
  - The + menu has plain `gray-700` icons and **no keyboard shortcuts**.
  - Account menu, notifications panel, new/edit folder (colour swatches with a
    ring on the chosen one), restore confirm (Now vs Backup table, orange where
    the backup has fewer, "Replace" in negative).
  - Notifications today are **trophy progress only**. The picture's "sign-in
    expired" item is illustrative: show it only if a sync error is already
    exposed by `PsnSyncStatus` / `SteamSyncStatus`; otherwise leave it out.

### Notes screens (already shipped): small alignment, any version

The canvas note boards changed slightly after 0.26.0. Check each in the code;
some may already be true:
- Checklist ticks and note progress are **violet**, not green.
- Counter and progress blocks use **accent**, not gold or orange (gold is
  100% only; orange means warning).
- YouTube chapter markers and timestamps are `accent-900`, not gold.
- The trophies block uses a muted `TrophyBadge` and `PlatformIcon`, not a
  generic trophy icon.

## Checking UI work

There are no tests. Two ways that worked in 0.24–0.26:

- **Whole app against a fake Supabase** (best for flows): build with
  `VITE_SUPABASE_URL=https://fakeproj.supabase.co VITE_SUPABASE_ANON_KEY=x
  npx vite build --outDir <tmp>`, serve it, and in Playwright:
  - `addInitScript`: set `localStorage['trophy-tracker.remember-me']='1'` and
    `localStorage['sb-fakeproj-auth-token']` to a session JSON
    (`access_token`, `refresh_token`, `expires_at` a day ahead, `user.id`).
  - `page.route('https://fakeproj.supabase.co/**')`: return fixture arrays for
    `GET /rest/v1/{games,collections,user_profile,notes}` (a one-item array
    works for `maybeSingle`), `[]` with 201 for writes (log them to assert
    saves), `{}` for `/functions/` and `/auth/`.
  - Routes are hash-based: `http://localhost:<port>/#/library/<id>`.
- **Single components** in a throwaway Vite entry with a CSS file that does
  `@import "../src/index.css"` and `@source "../src"`.
- Screenshot at **1440, 1100 and 390** px and compare against the matching
  picture in `design/redesign/`. Delete throwaway files afterwards.

## Open issues (not part of Phase 4 unless Ibrar asks)

1. `db.upsertNote` is two requests (read `updated_at`, then write). A Postgres
   function doing a conditional upsert would make it one.
2. `deleteCollection` writes once per affected game and note; batch it.
3. Notes v1 is plain text: no rich text, images, columns, timer/tally/rating/
   session-log blocks, or a docked YouTube mini player. All are on the canvas;
   none are promised.
4. The YouTube block loads its thumbnail from `i.ytimg.com` before play.
5. Repo hygiene (ask before touching `.gitignore`): `supabase/.temp/` is
   tracked; `.claude/settings.local.json` may be committed; `Claude outputs/`
   is not ignored.
6. An unused-export scan (knip) was never completed; 0.26.1's sweep was by
   hand. Ask Ibrar before running third-party tooling.
