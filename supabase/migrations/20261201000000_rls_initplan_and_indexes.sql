-- 2026-12-01 · Optimize pass, Supabase: RLS evaluated once per query, two indexes.
-- Run by hand in the SQL Editor (the owner applies migrations). Safe to run
-- twice. Nothing here changes who can see what: every policy keeps the same
-- condition, only auth.uid() becomes (select auth.uid()), which Postgres
-- evaluates once per statement instead of once per row.
--
-- 0. BEFORE: check the live policies match what this file expects (36 rows,
--    each "using"/"with check" calling auth.uid()). If a row differs, stop
--    and send it to me instead of running step 2.
--      select tablename, policyname, cmd, qual, with_check
--      from pg_policies where schemaname = 'public' order by 1, 2;
--
-- 1. BEFORE and AFTER: paste each into the SQL Editor with your own user id
--    (Authentication > Users) and compare the plans and "Execution Time".
--    The set_config lines make the query run as you, through RLS.
--      begin;
--      set local role authenticated;
--      select set_config('request.jwt.claims', json_build_object('sub', '<your-user-id>', 'role', 'authenticated')::text, true);
--      explain (analyze, buffers) select * from public.meal_logs where source <> 'recipe' order by logged_at desc limit 40;
--      explain (analyze, buffers) select log_date from public.meal_logs where log_date between current_date - 59 and current_date order by log_date desc;
--      explain (analyze, buffers) select id, name from public.pantry_items order by created_at;
--      rollback;
--    Before: "Filter: (auth.uid() = user_id)" on every row. After: an InitPlan
--    computes auth.uid() once, and the recent-foods and pantry queries use the
--    new indexes instead of a sort.

begin;

-- 2. Policies: same conditions, auth.uid() evaluated once per statement.
alter policy "Users can view their own profile" on public.profiles using ((select auth.uid()) = id);
alter policy "Users can insert their own profile" on public.profiles with check ((select auth.uid()) = id);
alter policy "Users can update their own profile" on public.profiles using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
alter policy "Users can delete their own profile" on public.profiles using ((select auth.uid()) = id);
alter policy "Users can view their own pantry items" on public.pantry_items using ((select auth.uid()) = user_id);
alter policy "Users can insert their own pantry items" on public.pantry_items with check ((select auth.uid()) = user_id);
alter policy "Users can update their own pantry items" on public.pantry_items using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
alter policy "Users can delete their own pantry items" on public.pantry_items using ((select auth.uid()) = user_id);
alter policy "Users can view their own meal logs" on public.meal_logs using ((select auth.uid()) = user_id);
alter policy "Users can insert their own meal logs" on public.meal_logs with check ((select auth.uid()) = user_id);
alter policy "Users can update their own meal logs" on public.meal_logs using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
alter policy "Users can delete their own meal logs" on public.meal_logs using ((select auth.uid()) = user_id);
alter policy "Users can view their own custom foods" on public.custom_foods using ((select auth.uid()) = user_id);
alter policy "Users can insert their own custom foods" on public.custom_foods with check ((select auth.uid()) = user_id);
alter policy "Users can update their own custom foods" on public.custom_foods using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
alter policy "Users can delete their own custom foods" on public.custom_foods using ((select auth.uid()) = user_id);
alter policy "Users can view their own water logs" on public.water_logs using ((select auth.uid()) = user_id);
alter policy "Users can insert their own water logs" on public.water_logs with check ((select auth.uid()) = user_id);
alter policy "Users can update their own water logs" on public.water_logs using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
alter policy "Users can delete their own water logs" on public.water_logs using ((select auth.uid()) = user_id);
alter policy "Users can view their own meal plans" on public.meal_plans using ((select auth.uid()) = user_id);
alter policy "Users can insert their own meal plans" on public.meal_plans with check ((select auth.uid()) = user_id);
alter policy "Users can update their own meal plans" on public.meal_plans using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
alter policy "Users can delete their own meal plans" on public.meal_plans using ((select auth.uid()) = user_id);
alter policy "Users can view their own shopping list items" on public.shopping_list_items using ((select auth.uid()) = user_id);
alter policy "Users can insert their own shopping list items" on public.shopping_list_items with check ((select auth.uid()) = user_id);
alter policy "Users can update their own shopping list items" on public.shopping_list_items using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
alter policy "Users can delete their own shopping list items" on public.shopping_list_items using ((select auth.uid()) = user_id);
alter policy "Users can view their own training days" on public.training_days using ((select auth.uid()) = user_id);
alter policy "Users can insert their own training days" on public.training_days with check ((select auth.uid()) = user_id);
alter policy "Users can update their own training days" on public.training_days using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
alter policy "Users can delete their own training days" on public.training_days using ((select auth.uid()) = user_id);
alter policy "Anyone can view built-in or their own training types" on public.training_types using (user_id is null or (select auth.uid()) = user_id);
alter policy "Users can delete their own training types" on public.training_types using ((select auth.uid()) = user_id and user_id is not null);
alter policy "Users can insert their own training types" on public.training_types with check ((select auth.uid()) = user_id and slug is null);
alter policy "Users can update their own training types" on public.training_types using ((select auth.uid()) = user_id and user_id is not null) with check ((select auth.uid()) = user_id and user_id is not null and slug is null);

-- 3. Indexes.
-- "Log again" list: newest non-recipe logs for one user.
create index if not exists meal_logs_user_recent_idx
  on public.meal_logs (user_id, logged_at desc)
  where source <> 'recipe';

-- Pantry is always read in the order items were added.
create index if not exists pantry_items_user_created_idx
  on public.pantry_items (user_id, created_at);
-- The new index starts with user_id, so it covers everything the old one did.
drop index if exists public.pantry_items_user_id_idx;

-- Refresh planner statistics for the tables touched (allowed inside a
-- transaction, unlike vacuum).
analyze public.meal_logs;
analyze public.pantry_items;

commit;
