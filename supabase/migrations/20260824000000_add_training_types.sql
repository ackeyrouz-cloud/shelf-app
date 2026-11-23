-- Shelf: training types + per-day intensity. Builds on training_days
-- (20260823000000) rather than replacing it — that migration's
-- training_type text column is left in place, unused by new code, so
-- nothing here is destructive or needs the old data thrown away.
--
-- Why a new table instead of widening training_type's CHECK: the
-- Training screen now needs a real "My training types" library (user-
-- created types with their own emoji/name/intensity, editable, reusable
-- across many days) — a CHECK constraint can't model that, a table can.
-- Built-in types (Rest/Push/Pull/Legs/Cardio) become ordinary rows with
-- user_id = null, shared read-only by everyone; custom types are
-- ordinary rows owned by one user. Run this in the Supabase dashboard:
-- Project > SQL Editor > New query > paste > Run.
create table if not exists public.training_types (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,  -- null = built-in, visible to everyone
  slug text unique,  -- stable key for built-ins only (used by server-side recipe guidance); null for custom types

  name text not null,
  emoji text not null default '💪',
  -- The default intensity a day gets when this type is first picked —
  -- just a prefill for the day's own (independently adjustable) dial,
  -- not the value actually used in the targets calculation.
  intensity text not null default 'moderate' check (intensity in ('rest', 'light', 'moderate', 'hard')),
  -- Base carb multiplier for this type, before the day's own intensity
  -- scalar is applied on top (see app/lib/targets.js's
  -- applyTrainingDayAdjustment for the combined formula).
  carb_multiplier numeric not null default 1.0 check (carb_multiplier > 0),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists training_types_user_name_idx on public.training_types (user_id, name);

insert into public.training_types (slug, name, emoji, intensity, carb_multiplier) values
  ('rest', 'Rest', '😌', 'rest', 0.85),
  ('push', 'Push', '💪', 'moderate', 1.15),
  ('pull', 'Pull', '🏋️', 'moderate', 1.15),
  ('legs', 'Legs', '🦵', 'moderate', 1.25),
  ('cardio', 'Cardio', '🏃', 'moderate', 1.20)
on conflict (slug) do nothing;

alter table public.training_types enable row level security;

drop policy if exists "Anyone can view built-in or their own training types" on public.training_types;
create policy "Anyone can view built-in or their own training types"
  on public.training_types for select
  using (user_id is null or auth.uid() = user_id);

drop policy if exists "Users can insert their own training types" on public.training_types;
create policy "Users can insert their own training types"
  on public.training_types for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own training types" on public.training_types;
create policy "Users can update their own training types"
  on public.training_types for update
  using (auth.uid() = user_id and user_id is not null)
  with check (auth.uid() = user_id and user_id is not null);

drop policy if exists "Users can delete their own training types" on public.training_types;
create policy "Users can delete their own training types"
  on public.training_types for delete
  using (auth.uid() = user_id and user_id is not null);

drop trigger if exists training_types_set_updated_at on public.training_types;
create trigger training_types_set_updated_at
  before update on public.training_types
  for each row execute function public.set_updated_at();

-- training_days: which type (by reference, not by a re-checked string)
-- and how hard that specific day was — independently adjustable from
-- whatever default the type itself suggests.
alter table public.training_days add column if not exists type_id uuid references public.training_types(id) on delete set null;
alter table public.training_days add column if not exists intensity text not null default 'moderate' check (intensity in ('rest', 'light', 'moderate', 'hard'));

-- Backfill existing rows (written by the old training_type-only code
-- path) onto the matching built-in row, so nothing already saved goes
-- back to "not set" once the app switches to reading type_id.
update public.training_days td
set type_id = tt.id
from public.training_types tt
where td.type_id is null and tt.slug = td.training_type;
