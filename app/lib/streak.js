import { supabase } from './supabase';
import { countStreak, dayKey } from './streakCount';
import { version } from './dataVersion';

// Cached until a meal is logged, edited or deleted (lib/mealLogs bumps the
// version), the day changes, or a different user signs in, so Profile
// doesn't recount on every tab switch.
let cached = null;

async function fetchLoggedDays(from, to) {
  const { data, error } = await supabase
    .from('meal_logs')
    .select('log_date')
    .gte('log_date', dayKey(from))
    .lte('log_date', dayKey(to))
    .order('log_date', { ascending: false });
  if (error) return { days: [], error };
  return { days: (data || []).map((r) => r.log_date), error: null };
}

// Meal-logging streak (not water or any other daily metric), counted a
// window at a time so a streak longer than one query's rows still shows
// its full length.
export async function getLoggingStreak({ fresh = false } = {}) {
  const { data: auth } = await supabase.auth.getSession();
  const userId = auth?.session?.user?.id ?? null;
  const key = { userId, day: dayKey(new Date()), logs: version('mealLogs') };
  if (
    !fresh &&
    cached &&
    cached.key.userId === key.userId &&
    cached.key.day === key.day &&
    cached.key.logs === key.logs
  ) {
    return { streak: cached.streak, weekDays: cached.weekDays, error: null };
  }
  const { streak, weekDays, error } = await countStreak(fetchLoggedDays);
  if (!error) cached = { key, streak, weekDays };
  return { streak, weekDays, error };
}
