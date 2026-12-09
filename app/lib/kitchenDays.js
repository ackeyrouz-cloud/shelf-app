import { supabase } from './supabase';
import { version } from './dataVersion';
import { countByDay } from './shelf';
import { localDateString } from './mealLogs';

const PAGE = 1000;
let cached = null;

// Meals per day for the signed-in user (only the log_date column), paged so
// any history fits. Cached until a meal log changes, the day changes or the
// user does. Feeds the jar shelf, the kitchen-day total and milestones.
export async function getKitchenDayCounts({ fresh = false } = {}) {
  const { data: auth } = await supabase.auth.getSession();
  const userId = auth?.session?.user?.id ?? null;
  const key = { userId, day: localDateString(), v: version('mealLogs') };
  if (!fresh && cached && cached.key.userId === key.userId && cached.key.day === key.day && cached.key.v === key.v) {
    return { counts: cached.counts, error: null };
  }
  const dates = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from('meal_logs')
      .select('log_date')
      .order('log_date', { ascending: false })
      .range(from, from + PAGE - 1);
    if (error) return { counts: {}, error };
    for (const r of data || []) dates.push(r.log_date);
    if (!data || data.length < PAGE) break;
  }
  const counts = countByDay(dates);
  cached = { key, counts };
  return { counts, error: null };
}
