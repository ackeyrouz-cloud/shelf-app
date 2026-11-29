-- Shelf: version saved targets so a formula change reaches existing accounts.
-- The app recomputes targets on start when targets_version is older than the
-- formula's version, unless the user typed their own (targets_custom).
-- Existing rows start at version 0 and not custom, so they refresh once.
-- Run in the Supabase dashboard: Project > SQL Editor > New query > paste > Run.
alter table public.profiles add column if not exists targets_version integer not null default 0;
alter table public.profiles add column if not exists targets_custom boolean not null default false;
