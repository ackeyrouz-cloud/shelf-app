-- Hardening only: no data or policy changes. Safe to run more than once.
-- Run manually in the Supabase SQL Editor.

-- Pin each function's search_path. Both bodies were checked: every table and
-- auth reference is schema-qualified, and the rest are pg_catalog built-ins.
alter function public.set_updated_at() set search_path = '';
alter function public.increment_water(date, numeric) set search_path = '';

-- Index the foreign keys that had none, so deleting a referenced row
-- (a training type, custom food or meal log) doesn't scan the whole table.
create index if not exists training_days_type_id_idx on public.training_days (type_id);
create index if not exists meal_logs_custom_food_id_idx on public.meal_logs (custom_food_id);
create index if not exists meal_plans_meal_log_id_idx on public.meal_plans (meal_log_id);
