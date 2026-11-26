-- Slugs identify built-in training types (user_id is null). Stop users from
-- creating or renaming their own types onto a slug, which would block a
-- future built-in preset with that slug from being seeded.
-- Run manually in the Supabase SQL Editor. Safe to run more than once.

-- 1. Clear any slug a user row already holds (the app never sets one).
update public.training_types set slug = null where user_id is not null and slug is not null;

-- 2. Enforce it in the table itself.
alter table public.training_types drop constraint if exists training_types_slug_builtin_only;
alter table public.training_types
  add constraint training_types_slug_builtin_only check (user_id is null or slug is null);

-- 3. And in the policies, so the error is a clear RLS denial.
drop policy if exists "Users can insert their own training types" on public.training_types;
create policy "Users can insert their own training types"
  on public.training_types for insert
  with check (auth.uid() = user_id and slug is null);

drop policy if exists "Users can update their own training types" on public.training_types;
create policy "Users can update their own training types"
  on public.training_types for update
  using (auth.uid() = user_id and user_id is not null)
  with check (auth.uid() = user_id and user_id is not null and slug is null);
