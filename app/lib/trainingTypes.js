import { supabase } from './supabase';
import { CARB_MULTIPLIERS } from './trainingConstants';
import { bump, version } from './dataVersion';

// Re-exported for every existing caller that imports these from here —
// the constants themselves now live in trainingConstants.ts (no
// Supabase import) so targets.ts and its unit test can use them without
// pulling in a React Native module.
export { INTENSITY_LEVELS, INTENSITY_INFO, nextIntensity } from './trainingConstants';

// Built-in types (user_id null) plus this user's own custom ones — RLS
// already scopes the select to exactly that set, so a plain select works.
// Ordered built-ins-first, each group alphabetical, for a stable chip row.
// Cached per signed-in user until a type is created or deleted (either
// clears it), or a caller asks for fresh data (pull to refresh).
let cached = null;

export function invalidateTrainingTypes() {
  bump('trainingTypes');
}

export async function getTrainingTypes({ fresh = false } = {}) {
  const { data: auth } = await supabase.auth.getSession();
  const userId = auth?.session?.user?.id ?? null;
  const v = version('trainingTypes');
  if (!fresh && cached && cached.userId === userId && cached.v === v) return { data: cached.data, error: null };
  const { data, error } = await supabase
    .from('training_types')
    .select('*')
    .order('user_id', { ascending: true, nullsFirst: true })
    .order('name', { ascending: true });
  if (error) return { data: [], error };
  cached = { userId, v, data: data || [] };
  return { data: cached.data, error: null };
}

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
  // The column is required by the table; targets are computed from the day's
  // intensity, so it just records that intensity's multiplier.
  const carbMultiplier = CARB_MULTIPLIERS[intensity] ?? 1;
  const { data, error } = await supabase
    .from('training_types')
    .insert({ user_id: userId, name: name.trim(), emoji, intensity, carb_multiplier: carbMultiplier })
    .select()
    .single();
  if (!error) invalidateTrainingTypes();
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
  const result = await supabase.from('training_types').delete().eq('id', type.id);
  if (!result.error) invalidateTrainingTypes();
  return result;
}
