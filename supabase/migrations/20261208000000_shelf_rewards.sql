-- 2026-12-08 · "The shelf that fills": the settings switch, the recap switch,
-- the cookbook and the optional "That's my day" record. Everything else
-- (jars, kitchen days, rest days, milestones, the recap's numbers) is
-- derived from meal_logs and needs no storage.
-- Run by hand in the SQL Editor. Safe to run twice.

begin;

-- 1. Settings: follow the account across phones.
alter table public.profiles
  add column if not exists hide_rewards boolean not null default false,
  add column if not exists recap_enabled boolean not null default true;

-- The app writes these two itself (row-level security still limits it to
-- the user's own row).
grant update (hide_rewards, recap_enabled) on public.profiles to authenticated;

-- 2. Cookbook: every recipe cooked, so it can be cooked again, with its stamps.
create table if not exists public.cookbook_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- Normalised title (lower case, single spaces): one entry per recipe.
  recipe_key text not null check (char_length(recipe_key) between 1 and 200),
  title text not null check (char_length(title) between 1 and 200),
  -- Ingredients, steps, time, servings and per-serving macros, as generated.
  recipe jsonb not null default '{}'::jsonb check (pg_column_size(recipe) <= 65536),
  times_cooked integer not null default 1 check (times_cooked >= 1),
  first_cooked_at timestamptz not null default now(),
  last_cooked_at timestamptz not null default now(),
  unique (user_id, recipe_key)
);

-- The cookbook list is newest-cooked first.
create index if not exists cookbook_entries_user_recent_idx
  on public.cookbook_entries (user_id, last_cooked_at desc);

alter table public.cookbook_entries enable row level security;

-- Signed-in users only; the anonymous role gets nothing.
revoke all on public.cookbook_entries from anon;
grant select, insert, update, delete on public.cookbook_entries to authenticated;

drop policy if exists "Users can view their own cookbook" on public.cookbook_entries;
create policy "Users can view their own cookbook" on public.cookbook_entries
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Users can add to their own cookbook" on public.cookbook_entries;
create policy "Users can add to their own cookbook" on public.cookbook_entries
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "Users can update their own cookbook" on public.cookbook_entries;
create policy "Users can update their own cookbook" on public.cookbook_entries
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Users can delete from their own cookbook" on public.cookbook_entries;
create policy "Users can delete from their own cookbook" on public.cookbook_entries
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Stamp a recipe: first cook creates the entry, later cooks add a stamp.
-- One statement, so two quick taps can't lose a stamp. Runs as the caller
-- (security invoker), so the policies above still apply.
create or replace function public.stamp_recipe(p_key text, p_title text, p_recipe jsonb)
returns public.cookbook_entries
language sql
security invoker
set search_path = ''
as $$
  insert into public.cookbook_entries (user_id, recipe_key, title, recipe)
  values ((select auth.uid()), p_key, p_title, coalesce(p_recipe, '{}'::jsonb))
  on conflict (user_id, recipe_key) do update
    set times_cooked = public.cookbook_entries.times_cooked + 1,
        last_cooked_at = now(),
        title = excluded.title,
        recipe = excluded.recipe
  returning *;
$$;

-- Undo for one stamp: takes it off, and removes the entry if it was the only one.
create or replace function public.unstamp_recipe(p_key text)
returns void
language sql
security invoker
set search_path = ''
as $$
  delete from public.cookbook_entries
    where user_id = (select auth.uid()) and recipe_key = p_key and times_cooked <= 1;
  update public.cookbook_entries
    set times_cooked = times_cooked - 1
    where user_id = (select auth.uid()) and recipe_key = p_key and times_cooked > 1;
$$;

revoke all on function public.stamp_recipe(text, text, jsonb) from public, anon;
revoke all on function public.unstamp_recipe(text) from public, anon;
grant execute on function public.stamp_recipe(text, text, jsonb) to authenticated;
grant execute on function public.unstamp_recipe(text) to authenticated;

-- 3. "That's my day": optional, only for the moment itself. Jars, kitchen
-- days and the streak never read this table.
create table if not exists public.logged_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  log_date date not null,
  closed_at timestamptz not null default now(),
  primary key (user_id, log_date)
);

alter table public.logged_days enable row level security;

revoke all on public.logged_days from anon;
grant select, insert, delete on public.logged_days to authenticated;

drop policy if exists "Users can view their own logged days" on public.logged_days;
create policy "Users can view their own logged days" on public.logged_days
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Users can add their own logged days" on public.logged_days;
create policy "Users can add their own logged days" on public.logged_days
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "Users can remove their own logged days" on public.logged_days;
create policy "Users can remove their own logged days" on public.logged_days
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Marks a day as logged. A second tap (or a retry) is a no-op, not an error.
create or replace function public.mark_day_logged(p_date date)
returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.logged_days (user_id, log_date)
  values ((select auth.uid()), p_date)
  on conflict (user_id, log_date) do nothing;
$$;

revoke all on function public.mark_day_logged(date) from public, anon;
grant execute on function public.mark_day_logged(date) to authenticated;

-- 4. Check: the app's role can write the new profile columns. Stops the
-- whole migration (nothing applied) if not, instead of failing silently later.
do $$
begin
  if not (has_column_privilege('authenticated', 'public.profiles', 'hide_rewards', 'UPDATE')
      and has_column_privilege('authenticated', 'public.profiles', 'recap_enabled', 'UPDATE')) then
    raise exception 'authenticated cannot update profiles.hide_rewards / recap_enabled';
  end if;
end $$;

commit;
