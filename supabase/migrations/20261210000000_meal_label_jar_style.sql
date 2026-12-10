-- 2026-12-10 · "Feed your jar": an optional meal label on each log, and the
-- look the user picked for Jar. XP, levels and which items are unlocked are
-- computed from meal logs and are not stored, so they can't be edited into
-- place; jar_style only records the choice among unlocked items, and the app
-- checks the choice against the level before it writes.
-- Run by hand in the SQL Editor. Safe to run twice. Owner approves any push.

begin;

-- 1. Meal label: optional, chosen in the log sheet. Null = no label (every
-- existing log). No clock times are stored or implied.
alter table public.meal_logs
  add column if not exists meal_label text;

alter table public.meal_logs
  drop constraint if exists meal_logs_meal_label_check;
alter table public.meal_logs
  add constraint meal_logs_meal_label_check
  check (meal_label is null or meal_label in ('breakfast', 'lunch', 'dinner', 'snack'));

-- 2. Jar's look: colour, accessory and shape, from fixed lists. The default
-- is the look every account starts with (level 1).
alter table public.profiles
  add column if not exists jar_style jsonb not null
  default '{"colour": "harvest", "accessory": "none", "shape": "classic"}'::jsonb;

alter table public.profiles
  drop constraint if exists profiles_jar_style_check;
alter table public.profiles
  add constraint profiles_jar_style_check check (
    jsonb_typeof(jar_style) = 'object'
    and jar_style ?& array['colour', 'accessory', 'shape']
    and (jar_style - array['colour', 'accessory', 'shape']) = '{}'::jsonb
    and jar_style ->> 'colour' in ('harvest', 'honey', 'matcha', 'berry', 'blueberry', 'beet',
                                   'mango', 'lavender', 'chili', 'cocoa', 'midnight')
    and jar_style ->> 'accessory' in ('none', 'bandana', 'scarf', 'chef_hat', 'sunglasses',
                                      'apron', 'beanie', 'golden_lid')
    and jar_style ->> 'shape' in ('classic', 'round', 'tall', 'hex')
  );

-- The app writes this itself (row-level security still limits it to the
-- user's own row). meal_logs keeps its existing table-level grants, which
-- cover the new column.
grant update (jar_style) on public.profiles to authenticated;

-- 3. Check: the app's role can write both new columns. Stops the whole
-- migration (nothing applied) if not, instead of failing silently later.
do $$
begin
  if not has_column_privilege('authenticated', 'public.profiles', 'jar_style', 'UPDATE') then
    raise exception 'authenticated cannot update profiles.jar_style';
  end if;
  if not (has_column_privilege('authenticated', 'public.meal_logs', 'meal_label', 'INSERT')
      and has_column_privilege('authenticated', 'public.meal_logs', 'meal_label', 'UPDATE')) then
    raise exception 'authenticated cannot insert or update meal_logs.meal_label';
  end if;
end $$;

commit;
