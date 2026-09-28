-- Shelf: training-day context — one row per user per day, mirrors
-- water_logs' structure (a single current value per day, not a running
-- log like meal_logs). Absence of a row for a date means "not set" —
-- baseline macro targets apply, no adjustment. Run this in the Supabase
-- dashboard: Project > SQL Editor > New query > paste > Run.
create table if not exists public.training_days (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,

  log_date date not null,
  training_type text not null check (training_type in ('rest', 'push', 'pull', 'legs', 'cardio')),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  unique (user_id, log_date)
);

create index if not exists training_days_user_date_idx on public.training_days (user_id, log_date);

alter table public.training_days enable row level security;

drop policy if exists "Users can view their own training days" on public.training_days;
create policy "Users can view their own training days"
  on public.training_days for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own training days" on public.training_days;
create policy "Users can insert their own training days"
  on public.training_days for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own training days" on public.training_days;
create policy "Users can update their own training days"
  on public.training_days for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own training days" on public.training_days;
create policy "Users can delete their own training days"
  on public.training_days for delete
  using (auth.uid() = user_id);

drop trigger if exists training_days_set_updated_at on public.training_days;
create trigger training_days_set_updated_at
  before update on public.training_days
  for each row execute function public.set_updated_at();
