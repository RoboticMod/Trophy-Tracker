# Redesign handoff: Notebook layout (written 2026-12-09, at 0.23.0)

> **Status, 2026-12-11:** Phases 1–3 shipped as 0.24.0–0.26.1. **Phase 4 below is
> superseded** by `CLAUDE_CODE_HANDOFF.md` and the pictures in `design/redesign/`.
> Kept for the reasoning behind each phase.

Read `Orientation.md` and `CLAUDE_CODE_HANDOFF.md` first. Their working rules,
ship steps (lint, build, changelog, version bump in three places, Orientation
under 250 lines) and hard rules all still apply. This file says **what** to
build. Work in the four phases below, **one phase per version**, and stop after
each so Ibrar can commit, push and check it on his phone.

Design reference (Ibrar can open it; you may not be able to):
https://claude.ai/artifact/2MUDyvQDappE2QpxHASjqg — the section titled
**"B · Decluttered"** (frames named `Clean · …` and `Clean phone · …`) is the
chosen layout. Everything else on that canvas is rejected exploration. The spec
below is complete without the link.

## What the app becomes

A notes app for game goals, on top of the existing library. Trophy and
achievement **counts** still sync from Steam and PSN. Ibrar writes his own
challenges (e.g. "Beat Elden Ring at Rune Level 1", "Unlock every camo in
BO7") as **notes** with checklists. The Call of Duty camo tracker and the
per-game award lists go away.

## Phase 1 — remove (0.24.0)

Before deleting anything, grep for every import of it. Delete code, never
data: **no `drop table`**, no destructive SQL. Leave old tables and columns in
place so a rollback loses nothing. Write one line in `schema.sql` comments
saying they are no longer read.

1. **Call of Duty camo tracker, all of it.**
   - `pages/CallOfDutyView.tsx`, `components/camo/*` (5 files), `lib/camo.ts`,
     `lib/useCamoHistory.ts`.
   - In `GameContext`: `camoGames`, `camoUnavailable`, `saveCamoGame`,
     `deleteCamoGame`, the `camo` queue kind, the camo load, and camo in the
     snapshot and `replaceAll`.
   - In `db.ts`: `listCamoGames`, `upsertCamoGame`, `deleteCamoGame`,
     `isCamoTableMissing`.
   - The `/call-of-duty` route, its nav entry, `showCallOfDuty`, Home's CoD
     panel, the CoD entry in Lists, `camo-*` tokens and `camo-swatch-*`
     utilities in `index.css`.
   - Backup: stop exporting `camoGames`. Restoring an old backup that has them
     must still work and simply ignore them. Bump the backup format to 6.0.0.
   - `localCache`: bump `CACHE_VERSION`.
2. **Per-game award lists.** Keep the counts (`achievementsUnlocked`,
   `achievementsTotal`) and everything that syncs them.
   - Remove `lib/awards.ts`, `components/TrophiesSection.tsx`, and the
     `game_awards` reads and writes in `db.ts`.
   - Remove the edge function routes `/me/steam/awards` and
     `/me/psn/awards/:id` in `supabase/functions/game-data/index.ts`. Tell
     Ibrar to redeploy it with `npx.cmd supabase functions deploy game-data`.
   - Rarity tiers (Ultra rare and so on) go with them.
3. **Dead-code sweep.** After 1 and 2, find every file under `src/` that
   nothing imports any more (likely candidates: `GameCatalogCard`,
   `DonutChart`, `Sparkline`, `Gauge`, `MetricCard`, `OverlayBadge`,
   `MarqueeText`). Delete only what is truly unreferenced. Then check
   `package.json` dependencies the same way. List what you deleted in your
   summary.
4. Update `Orientation.md`: drop the camo and award-list sections.

## Phase 2 — new shell and navigation (0.25.0)

**Four tabs, fixed: Home · Notes · Library · Stats.** Remove tab reordering
and hiding: `DEFAULT_NAV_ORDER`, `DEFAULT_TAB_VISIBILITY`, `resolveNavOrder`,
`navRank`, the Settings › Customization › Navigation card, and the "More"
overflow. Old stored `SidebarConfig` keys are ignored, not migrated. Settings
moves into `ProfileMenu`.

**Desktop, from 1024px: one left sidebar (232px), no top bar.** Top to bottom:
- Wordmark, and a "+" button (36px, accent fill) on the right. It opens a small
  menu: **New note** / **Add game** (the existing `QuickAddModal`).
- One search box (38px). It searches game titles and note titles and text.
- The 4 tabs: icon + label, 40px rows, active = `accent-200` fill with
  `accent-900` text.
- **Lists** heading, then the four permanent shelves: Playing (play icon),
  Backlog (clock), Beaten (flag), 100% (trophy, in `trophy-*` gold). Each
  opens Library filtered to it.
- **Folders** heading, then the user's ordinary collections, each with a
  colour dot from its existing `color`. "New folder" lives in the "+" menu,
  not as a row.
- No counts anywhere in the sidebar. `ProfileMenu` and sync status sit at the
  bottom.

**Below 1024px: the phone layout.** A 56px header holds the title and one
"+" (40px, opening the same menu) and nothing else: no search icon, no count
badge. The bottom bar is 60px with the 4 tabs, icon + label. On a page you
reach by going deeper (a game or a note), the header shows back + title.

**Routes.** Library absorbs the shelf and list pages:
- `/library?list=playing|backlog|beaten|complete|<collectionId>`.
- Delete `CurrentlyPlayingView`, `BacklogView`, `AchievementsView` and
  `CollectionsView`, and redirect their old paths to the matching `?list=`.
- `SearchView` stays only as the Add game flow if `QuickAddModal` needs it.
  Otherwise remove it as well.
- Lists' 2:3 poster previews go with `CollectionsView`. Check whether
  `useGameLogos`, `useGamePosters` and the edge function's `/poster` route are
  still used anywhere. If not, remove them, keep the DB columns, and say so.

## Phase 3 — notes (0.26.0)

**Data.** Add a new `notes` table to `schema.sql`, re-runnable, with RLS like
`games`:
- `id`, `user_id`, `title`, `blocks jsonb`.
- `game_ids text[]` (zero, one or many games).
- `collection_ids text[]` (folders, which are ordinary collections).
- `status` (`idea` | `active` | `done`).
- `difficulty` (`easy` | `hard` | `brutal` | null).
- `pinned bool`, `created_at`, `updated_at`.

Writes go through `GameContext` with a `note` queue kind, exactly as the camo
tracker's did: optimistic, an offline queue, last-write-wins on `updated_at`.
Add notes to backups (6.0.0) and the snapshot.

**Blocks** (`blocks` is an ordered array):
- `text`: plain paragraphs. No rich text in v1.
- `check`: one checklist item, `{ text, done }`.
- `counter`: `{ label, value }` with − and + (44px buttons).
- `trophies`: `{ gameId }`. It shows that game's live `38 / 42` and an accent
  meter, read from the game. It stores no copy of the count.

**A goal is a note.** Its progress is ticked `check` blocks over all `check`
blocks. It counts as done when `status` is `done` or every check is ticked.
"Your goals" on a game's page lists the notes linked to that game.

**Notes tab.**
- **Desktop from 1280:** three panes. Sidebar, then a 360px list (folder
  name and a "Recent" sort dropdown at the top), then the note page (max
  880px).
- **1024–1279:** list or page, with back.
- **Phone:** a list, with two dropdowns at the top ("All folders", "Recent").
  Opening a note gives a full page. The bottom bar is replaced while editing
  by a row of 4 block buttons: Checklist · Counter · Trophies · Text.
- **List card:** title, game name (or "N games"), then a meter + `3/5`. Done
  shows a green meter and "Done"; an idea with no checks shows "Idea".
- **Note page:** title (36px desktop, 28px phone), then chips for game,
  folder and status, then the blocks. Desktop adds blocks with `/` (a small
  menu, the same 4 types).

## Phase 4 — Home, Library, game page, Stats (0.27.0)

**Copy rule for this phase (Ibrar's words: "no yapping").** No secondary
status lines: no "synced 4 min ago", no "last one 2 days ago", no "started
2 Nov", no platform names after counts, no explanatory subtitles under
headings, no helper hints. Headings, titles, numbers and dates of events stay.

- **Home** has three things:
  - Pinned notes: a sideways row of note cards.
  - Now playing: art thumb, title, goals `1/4` in violet, then an accent meter
    and `38/42`.
  - Recent: a feed of `Goal` (violet chip) completions and `Trophy` (accent
    chip) count jumps such as "+2 trophies · Elden Ring". This reuses the
    notifications data, which already compares counts.
  
  Remove Closest to 100%, Up next and the CoD panel.
- **Library.**
  - **Desktop:** sidebar, then a 360px game list (72×40 art, title, %,
    meter), then the game page.
  - **Phone:** the existing 2-column `grid-cards`. Above it, one row of shelf
    chips (All · Playing · Backlog · Beaten · 100% in gold) that scrolls
    sideways, and a sort icon in the header.
  - **Filters:** "All platforms" is one dropdown, not chips.
- **Game page** replaces the game details dialog as the place you read a
  game. Editing stays in the existing dialog, opened by an Edit button.
  Top to bottom:
  - Art (16:9 on a phone, a 180px banner on desktop).
  - Title.
  - Chips for its shelf and folders.
  - **Trophies** block: big `38` / `42` and an accent meter, nothing else.
  - **Your goals:** its notes as tick rows.
  - **Notes:** the existing `game.notes` text.
  - **Linked notes:** links to the notes.
- **Stats:**
  - A period dropdown (All time / This year / This month).
  - Four tiles with no sub-lines: Games, At 100% (gold), Earned, Your goals
    `9/24` (violet).
  - Earned by platform (bars).
  - Goals by folder (violet bars).
  - Toughest goals done: done notes sorted by difficulty, then date.

## Colour meanings after this redesign

- **Violet means "your goals".** It is free now that the camo dark tier and
  Ultra rare are gone. Update the token comments in `index.css`.
- **Blue** is progress and interaction, **gold** is 100% only, **green** is
  done and synced, **orange** is warning. Unchanged.
- **Folder dots** use each collection's own colour. They must never be gold.

## Open questions for Ibrar (ask; don't decide)

1. Old Supabase tables (`camo_games`, `game_awards`) and his camo data: leave
   them, or give him a separate, clearly labelled drop script?
2. Beaten had no page before. It now gets a sidebar row and a Library filter.
   Is that fine?
3. Should notes accept images (Supabase Storage)? Not in v1 unless he says so.
