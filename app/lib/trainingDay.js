import { supabase } from './supabase';
import { localDateString } from './mealLogs';

export const TRAINING_TYPES = [
  { v: 'rest', label: 'Rest' },
  { v: 'push', label: 'Push' },
  { v: 'pull', label: 'Pull' },
  { v: 'legs', label: 'Legs' },
  { v: 'cardio', label: 'Cardio' },
];

// null means "not set" — the caller's baseline targets apply unchanged.
export async function getTrainingTypeForDate(date = new Date()) {
  const { data, error } = await supabase
    .from('training_days')
    .select('training_type')
    .eq('log_date', localDateString(date))
    .maybeSingle();
  if (error) return { trainingType: null, error };
  return { trainingType: data?.training_type ?? null, error: null };
}

// Plain upsert, not an RPC — this sets the day's value outright rather than
// accumulating like water's increment_water, so there's no read-then-write
// race to guard against. userId is passed explicitly (as logMeal does)
// rather than read from supabase.auth.getUser() here.
export async function setTrainingTypeForDate(userId, trainingType, date = new Date()) {
  return supabase
    .from('training_days')
    .upsert(
      { user_id: userId, log_date: localDateString(date), training_type: trainingType },
      { onConflict: 'user_id,log_date' },
    );
}

// Tapping the already-active chip clears back to "not set" for that day.
export async function clearTrainingTypeForDate(date = new Date()) {
  return supabase
    .from('training_days')
    .delete()
    .eq('log_date', localDateString(date));
}
