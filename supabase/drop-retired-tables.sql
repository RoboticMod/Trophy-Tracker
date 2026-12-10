-- DROP RETIRED TABLES — run only when you are sure. This cannot be undone.
--
-- Since 0.24.0 the app no longer reads or writes these two tables:
--   camo_games   your Call of Duty camo tracker data
--   game_awards  cached per-game award lists (rebuilt from Steam/PSN, so no loss)
--
-- Before running: Settings -> Backup -> Export, and keep an old (5.0.0) backup
-- file if you might ever want the camo data back. Backups made from 0.24.0 on
-- no longer include it.
--
-- Supabase: SQL Editor -> New query -> paste -> Run.

drop table if exists public.camo_games;
drop table if exists public.game_awards;
