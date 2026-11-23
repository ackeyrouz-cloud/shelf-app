-- Shelf: onboarding goal + diet/allergy preferences, set once up front so
-- users never have to re-select them on every Recipes search. Plain
-- columns on profiles (not a new table) — these are per-user singleton
-- preferences, the same shape as every other profile field. Run this in
-- the Supabase dashboard: Project > SQL Editor > New query > paste > Run.
alter table public.profiles add column if not exists goal text check (goal in ('lose', 'maintain', 'gain', 'healthier'));
alter table public.profiles add column if not exists diet_tags text[] not null default '{}';
alter table public.profiles add column if not exists allergies text[] not null default '{}';
