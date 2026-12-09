import { supabase } from './supabase';
import { localDateString } from './mealLogs';
import { buildRecap, weekStart } from './recap';

// This week's numbers for the recap: two small reads (no writes).
export async function getWeekRecap(today = new Date()) {
  const monday = weekStart(today);
  const [logs, stamps] = await Promise.all([
    supabase
      .from('meal_logs')
      .select('log_date, source, recipe_title')
      .gte('log_date', localDateString(monday))
      .lte('log_date', localDateString(today)),
    supabase.from('cookbook_entries').select('title').gte('first_cooked_at', monday.toISOString()),
  ]);
  if (logs.error || stamps.error) return { recap: null, error: logs.error || stamps.error };
  return {
    recap: buildRecap(
      logs.data || [],
      (stamps.data || []).map((s) => s.title),
    ),
    error: null,
  };
}
