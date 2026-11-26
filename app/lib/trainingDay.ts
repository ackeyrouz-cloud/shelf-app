import { supabase } from './supabase';
import { localDateString } from './mealLogs';
import type { Intensity } from './trainingConstants';

type DbError = { code?: string; message?: string } | null | undefined;

export interface TrainingDayEntry {
  typeId: string | null;
  intensity: Intensity;
}

/** 'YYYY-MM-DD' -> that day's entry. */
export type TrainingWeekMap = Record<string, TrainingDayEntry>;

function addDays(date: Date, delta: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + delta);
}

// Logs the real error in dev and turns it into a message worth showing a
// user — a schema problem (missing table/column, a stale NOT NULL on a
// column the app no longer writes) tells them something actionable
// instead of a blanket "check your connection" that sends them chasing
// their wifi for a bug that was never going to go away on retry.
export function describeTrainingDayError(error: DbError): string {
  if (__DEV__) console.error('[trainingDay]', error);
  if (!error) return '';
  if (
    ['42P01', '42703', '23502'].includes(error.code ?? '') ||
    /does not exist|violates not-null/i.test(error.message || '')
  ) {
    return "Your app's database schema is out of date — ask your developer to run the latest migration.";
  }
  if (error.code === '42501' || /row-level security/i.test(error.message || '')) {
    return "Couldn't save that — you don't have permission to. Try signing out and back in.";
  }
  return "Couldn't save that. Check your connection and try again.";
}

// Monday-start week containing `date` — a real calendar week (for the
// week strip's M T W T F S S), not mealPlans.js's rolling-from-today
// window, which is a different concept used for a different screen.
export function trainingWeekStart(date: Date = new Date()): Date {
  const day = date.getDay(); // 0 = Sunday
  const diffToMonday = day === 0 ? -6 : 1 - day;
  return addDays(date, diffToMonday);
}

export function trainingWeekDates(weekStart: Date): Date[] {
  return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
}

// null typeId means "not set" — the caller's baseline targets apply
// unchanged. intensity always has a value (defaults to 'moderate') since
// it's meaningless on its own without a type, but harmless to carry.
export async function getTrainingDayForDate(date: Date = new Date()) {
  const { data, error } = await supabase
    .from('training_days')
    .select('type_id, intensity')
    .eq('log_date', localDateString(date))
    .maybeSingle();
  if (error) return { typeId: null, intensity: 'moderate' as Intensity, error };
  return {
    typeId: (data?.type_id as string | null) ?? null,
    intensity: ((data?.intensity as Intensity | null) ?? 'moderate') as Intensity,
    error: null,
  };
}

// Plain upsert, not an RPC — this sets the day's value outright rather
// than accumulating like water's increment_water, so there's no
// read-then-write race to guard against. userId is passed explicitly (as
// logMeal does) rather than read from supabase.auth.getUser() here.
export async function setTrainingDayForDate(
  userId: string,
  { typeId, intensity = 'moderate' }: { typeId: string | null; intensity?: Intensity },
  date: Date = new Date(),
) {
  return supabase
    .from('training_days')
    .upsert(
      { user_id: userId, log_date: localDateString(date), type_id: typeId, intensity },
      { onConflict: 'user_id,log_date' },
    );
}

export async function clearTrainingDayForDate(date: Date = new Date()) {
  return supabase.from('training_days').delete().eq('log_date', localDateString(date));
}

// Resolves a date's stored {typeId, intensity} into the full type row —
// used wherever the caller needs the type's own name/slug/multiplier, not
// just its id (RecipesScreen's recipe-guidance request, Profile's targets
// calculation).
export async function getTrainingContextForDate(date: Date = new Date()) {
  const { typeId, intensity, error } = await getTrainingDayForDate(date);
  if (error || !typeId) return { type: null, intensity, error };
  const { data: type, error: typeError } = await supabase
    .from('training_types')
    .select('*')
    .eq('id', typeId)
    .maybeSingle();
  if (typeError) return { type: null, intensity, error: typeError };
  return { type, intensity, error: null };
}

// For the week strip and the weekly plan editor — one query for all 7
// days, returned as a plain { 'YYYY-MM-DD': { typeId, intensity } } map
// so callers never have to care which dates came back empty.
export async function getTrainingDaysForWeek(weekStart: Date) {
  const dates = trainingWeekDates(weekStart).map(localDateString);
  const { data, error } = await supabase
    .from('training_days')
    .select('log_date, type_id, intensity')
    .gte('log_date', dates[0])
    .lte('log_date', dates[6]);
  if (error) return { data: {}, error };
  const map: TrainingWeekMap = {};
  for (const row of data || []) {
    map[row.log_date] = { typeId: row.type_id, intensity: row.intensity };
  }
  return { data: map, error: null };
}

// Reads the 7 days immediately before weekStart and re-applies whichever
// of them had a type set onto the corresponding day of weekStart's week.
// Days with nothing set in the previous week are left untouched in the
// current one (there's nothing to copy), and this never clears a day
// that already has something set — "no destructive surprise" is the
// whole point of a copy action.
export async function copyLastWeek(userId: string, weekStart: Date) {
  const previousWeekStart = addDays(weekStart, -7);
  const { data: previous, error } = await getTrainingDaysForWeek(previousWeekStart);
  if (error) return { error };
  const thisWeekDates = trainingWeekDates(weekStart);
  const previousWeekDates = trainingWeekDates(previousWeekStart).map(localDateString);
  const writes = [];
  for (let i = 0; i < 7; i++) {
    const entry = previous[previousWeekDates[i]];
    if (entry?.typeId) writes.push(setTrainingDayForDate(userId, entry, thisWeekDates[i]));
  }
  const results = await Promise.all(writes);
  const failed = results.find((r) => r.error);
  return { error: failed?.error ?? null, copiedCount: writes.length };
}
