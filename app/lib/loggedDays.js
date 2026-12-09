import { supabase } from './supabase';
import { localDateString } from './mealLogs';

// "That's my day": optional, and only for the moment itself. Jars, kitchen
// days and the streak never read it.

export async function isDayLogged(date = new Date()) {
  const { data, error } = await supabase
    .from('logged_days')
    .select('log_date')
    .eq('log_date', localDateString(date))
    .maybeSingle();
  return { logged: !!data, error };
}

// Duplicate-safe on the server (on conflict do nothing), so a retry is fine.
export async function markDayLogged(date = new Date()) {
  const { error } = await supabase.rpc('mark_day_logged', { p_date: localDateString(date) });
  return { error };
}
