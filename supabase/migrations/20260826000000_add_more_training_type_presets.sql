-- Shelf: round out the built-in training type presets. The original
-- training_types migration (20260824000000) shipped only 5 built-ins
-- (Rest/Push/Pull/Legs/Cardio) — not enough to cover common splits
-- without forcing everyone into custom types. Adds 4 more as ordinary
-- built-in rows (user_id null, same as the original 5), so they show up
-- everywhere built-ins already do (Profile's type row, the Training
-- screen's day picker, Quick setup) with no new code path. Run this in
-- the Supabase dashboard: Project > SQL Editor > New query > paste > Run.
insert into public.training_types (slug, name, emoji, intensity, carb_multiplier) values
  ('upper', 'Upper', '🙌', 'moderate', 1.15),
  ('lower', 'Lower', '🦿', 'moderate', 1.25),
  ('full_body', 'Full Body', '🔁', 'moderate', 1.20),
  ('sport', 'Sport', '⚽', 'moderate', 1.20)
on conflict (slug) do nothing;
