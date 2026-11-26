import { supabase } from './supabase';

// Re-exported for every existing caller that imports these from here —
// the constants themselves now live in trainingConstants.js (no
// Supabase import) so targets.js and its unit test can use them without
// pulling in a React Native module.
export { INTENSITY_LEVELS, INTENSITY_INFO, INTENSITY_SCALARS } from './trainingConstants';

// Built-in types (user_id null) plus this user's own custom ones — RLS
// already scopes the select to exactly that set, so a plain select works.
// Ordered built-ins-first, each group alphabetical, for a stable chip row.
export async function getTrainingTypes() {
  const { data, error } = await supabase
    .from('training_types')
    .select('*')
    .order('user_id', { ascending: true, nullsFirst: true })
    .order('name', { ascending: true });
  if (error) return { data: [], error };
  return { data: data || [], error: null };
}

// A sensible default multiplier derived from the chosen intensity alone —
// custom types have no muscle-group category to key off the way built-ins
// do, so intensity is the only signal available at creation time. Still
// independently adjustable per day afterward, same as any other type.
const DEFAULT_MULTIPLIER_BY_INTENSITY = { rest: 0.85, light: 1.05, moderate: 1.15, hard: 1.25 };

// Turns a raw Supabase/Postgres error into something a user can actually
// act on, instead of one generic "couldn't save" for every cause. Logged
// in full in dev builds either way — __DEV__ is a React Native global,
// always defined, true only in a development bundle, so this never
// reaches a production build's console.
export function describeTrainingTypeError(error, name) {
  if (__DEV__) console.error('[trainingTypes]', error);
  if (!error) return '';
  // Postgres unique_violation — our own (user_id, name) index, or the
  // built-in-only slug index if something stranger collided.
  if (error.code === '23505') {
    return `You already have a type called "${name}".`;
  }
  // undefined_table — the migration that creates training_types hasn't
  // been run against this Supabase project yet.
  if (error.code === '42P01' || /relation .* does not exist/i.test(error.message || '')) {
    return "Training types aren't set up on this database yet — run the latest migration (20260824000000_add_training_types.sql) in Supabase, then try again.";
  }
  if (error.code === '42501' || /row-level security/i.test(error.message || '')) {
    return "Couldn't save that type — you don't have permission to. Try signing out and back in.";
  }
  return "Couldn't save that type. Check your connection and try again.";
}

export async function createTrainingType({ userId, name, emoji, intensity = 'moderate' }) {
  const carbMultiplier = DEFAULT_MULTIPLIER_BY_INTENSITY[intensity] ?? 1.15;
  const { data, error } = await supabase
    .from('training_types')
    .insert({ user_id: userId, name: name.trim(), emoji, intensity, carb_multiplier: carbMultiplier })
    .select()
    .single();
  return { data, error };
}

// Reuses an existing type (built-in or this user's own) with a
// case-insensitive matching name instead of creating a duplicate — used
// by the quick-setup presets, which may run more than once (re-doing
// onboarding, picking a preset a second time) and would otherwise hit
// the (user_id, name) unique constraint on the second attempt.
export async function findOrCreateTrainingType(types, { userId, name, emoji, intensity }) {
  const existing = types.find(
    (t) => t.name.toLowerCase() === name.toLowerCase() && (t.user_id === userId || t.user_id == null),
  );
  if (existing) return { data: existing, error: null };
  return createTrainingType({ userId, name, emoji, intensity });
}

// Built-in types (user_id null) are never deletable — RLS's delete
// policy already enforces this server-side; this is just the matching
// client-side guard so a mis-wired UI call fails fast and obviously.
export async function deleteTrainingType(type) {
  if (!type?.user_id) return { error: new Error('Built-in training types cannot be deleted.') };
  return supabase.from('training_types').delete().eq('id', type.id);
}
