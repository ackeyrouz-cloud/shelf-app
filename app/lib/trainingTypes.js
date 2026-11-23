import { supabase } from './supabase';

export const INTENSITY_LEVELS = [
  { v: 'rest', label: 'Rest' },
  { v: 'light', label: 'Light' },
  { v: 'moderate', label: 'Moderate' },
  { v: 'hard', label: 'Hard' },
];

// Multiplies on top of a type's own carb_multiplier for the specific day's
// dial — see applyTrainingDayAdjustment in targets.js for how the two
// combine. "Rest" intensity deliberately pulls a day back toward a true
// rest day's adjustment even if a muscle-group type is still selected
// (picked Legs but it was an easy session), rather than the type alone
// deciding the outcome.
export const INTENSITY_SCALARS = { rest: 0.7, light: 0.9, moderate: 1.0, hard: 1.15 };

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

export async function createTrainingType({ userId, name, emoji, intensity = 'moderate' }) {
  const carbMultiplier = DEFAULT_MULTIPLIER_BY_INTENSITY[intensity] ?? 1.15;
  const { data, error } = await supabase
    .from('training_types')
    .insert({ user_id: userId, name: name.trim(), emoji, intensity, carb_multiplier: carbMultiplier })
    .select()
    .single();
  return { data, error };
}

// Built-in types (user_id null) are never deletable — RLS's delete
// policy already enforces this server-side; this is just the matching
// client-side guard so a mis-wired UI call fails fast and obviously.
export async function deleteTrainingType(type) {
  if (!type?.user_id) return { error: new Error('Built-in training types cannot be deleted.') };
  return supabase.from('training_types').delete().eq('id', type.id);
}
