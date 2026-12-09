import { supabase } from './supabase';
import { bump, version } from './dataVersion';

// Local (device) calendar day, not UTC — this is what makes "today's total"
// and history correct regardless of timezone. Never derive a day from a
// timestamptz at query time; always use this at write/read time instead.
export function localDateString(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// The inverse of localDateString, for the rare case a date has to cross a
// navigation boundary as a string param and come back. Never use
// `new Date(dateStr)` for this — the JS Date constructor parses a bare
// "YYYY-MM-DD" string as UTC midnight, which reads back as the *previous*
// local calendar day in any negative-UTC timezone. This builds the Date
// from local components directly instead.
export function parseLocalDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

// macros = { calories, proteinG, carbsG, fatG, fiberG } — for recipe logs,
// the exact per-serving values already shown on the recipe, never
// re-estimated here. For manual entries, the values the user typed for
// this one entry, with servings pinned at 1 (see LogMealScreen).
//
// base/quantity/quantityUnit/offCode/usdaId/customFoodId are only set for
// search- and custom-food-sourced logs — that's what lets a "recent" entry
// be reopened and rescaled to a new quantity later (see foodFromRecentLog in
// lib/foodSearch.js). Recipe and manual logs leave these null: there's no
// per-100 base to rescale from, so "log again" just repeats the same values.
async function bumpOnSuccess(request) {
  const result = await request;
  if (!result.error) bump('mealLogs');
  return result;
}

export async function logMeal({
  userId,
  recipeTitle,
  servings,
  macros,
  source = 'recipe',
  base,
  quantity,
  quantityUnit,
  offCode,
  usdaId,
  customFoodId,
  isEstimated = false,
}) {
  return bumpOnSuccess(
    supabase
      .from('meal_logs')
      .insert({
        user_id: userId,
        log_date: localDateString(),
        recipe_title: recipeTitle,
        servings_logged: servings,
        calories_per_serving: macros.calories,
        protein_g_per_serving: macros.proteinG,
        carbs_g_per_serving: macros.carbsG,
        fat_g_per_serving: macros.fatG,
        fiber_g_per_serving: macros.fiberG ?? null,
        source,
        base_calories_per_100: base?.caloriesPer100 ?? null,
        base_protein_g_per_100: base?.proteinPer100 ?? null,
        base_carbs_g_per_100: base?.carbsPer100 ?? null,
        base_fat_g_per_100: base?.fatPer100 ?? null,
        base_fiber_g_per_100: base?.fiberPer100 ?? null,
        quantity: quantity ?? null,
        quantity_unit: quantityUnit ?? null,
        off_code: offCode ?? null,
        usda_id: usdaId ?? null,
        custom_food_id: customFoodId ?? null,
        is_estimated: isEstimated,
      })
      .select()
      .single(),
  );
}

// Recent, deduplicated-by-name, non-recipe logs — the "before you even type
// anything" quick-log list. This is recency-ranked, not frequency-ranked:
// true frequency (most-often-logged, not just most-recently-logged) would
// need a grouped aggregate query, which isn't built here. In practice the
// two mostly overlap (what you eat often, you also tend to have logged
// recently), so this covers the common case without that added complexity.
export async function getRecentFoods(limit = 8) {
  const { data, error } = await supabase
    .from('meal_logs')
    .select('*')
    .neq('source', 'recipe')
    .order('logged_at', { ascending: false })
    .limit(40);
  if (error) return { data: [], error };

  const seen = new Set();
  const deduped = [];
  for (const log of data) {
    const key = log.recipe_title.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(log);
    if (deduped.length >= limit) break;
  }
  return { data: deduped, error: null };
}

// "Log again" on Profile: the 3 most recent foods, cached until a meal log
// changes, so tab focus costs nothing. Tied to the signed-in user.
let logAgainCache = null;
export async function getLogAgainFoods() {
  const v = version('mealLogs');
  const { data: auth } = await supabase.auth.getSession();
  const userId = auth?.session?.user?.id ?? null;
  if (logAgainCache && logAgainCache.userId === userId && logAgainCache.v === v) {
    return { data: logAgainCache.data, error: null };
  }
  const { data, error } = await getRecentFoods(3);
  if (error) return { data: [], error };
  logAgainCache = { userId, v, data };
  return { data, error: null };
}

export async function getMealLogsForDate(date) {
  return supabase
    .from('meal_logs')
    .select('*')
    .eq('log_date', localDateString(date))
    .order('logged_at', { ascending: true });
}

// The columns a log is made of (everything but its id, owner, day and time),
// so a copy is the same meal: same name, servings, macros and source.
const COPY_COLUMNS = [
  'recipe_title',
  'servings_logged',
  'calories_per_serving',
  'protein_g_per_serving',
  'carbs_g_per_serving',
  'fat_g_per_serving',
  'fiber_g_per_serving',
  'source',
  'base_calories_per_100',
  'base_protein_g_per_100',
  'base_carbs_g_per_100',
  'base_fat_g_per_100',
  'base_fiber_g_per_100',
  'quantity',
  'quantity_unit',
  'off_code',
  'usda_id',
  'custom_food_id',
  'is_estimated',
];

// Yesterday's meals for "Same as yesterday", cached until a meal log changes
// or the day does, so Profile only queries when something moved.
let yesterdayCache = null;
export async function getYesterdayLogs() {
  const today = localDateString();
  const v = version('mealLogs');
  // Tied to the signed-in user: another account on this phone never sees it.
  const { data: auth } = await supabase.auth.getSession();
  const userId = auth?.session?.user?.id ?? null;
  if (yesterdayCache && yesterdayCache.userId === userId && yesterdayCache.today === today && yesterdayCache.v === v) {
    return { data: yesterdayCache.data, error: null };
  }
  const now = new Date();
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const { data, error } = await getMealLogsForDate(yesterday);
  if (error) return { data: [], error };
  yesterdayCache = { userId, today, v, data: data || [] };
  return { data: yesterdayCache.data, error: null };
}

// "Same as yesterday": logs copies of the given meals to today, in one
// insert (all or nothing). Returns the new rows so they can be undone.
export async function relogMeals(userId, logs) {
  const rows = logs.map((log) => {
    const row = { user_id: userId, log_date: localDateString() };
    for (const c of COPY_COLUMNS) row[c] = log[c] ?? null;
    row.is_estimated = !!log.is_estimated;
    return row;
  });
  return bumpOnSuccess(supabase.from('meal_logs').insert(rows).select());
}

// Undo for a batch of logs (Same as yesterday, Cooked it).
export async function deleteMealLogs(ids) {
  return bumpOnSuccess(supabase.from('meal_logs').delete().in('id', ids));
}

export async function updateMealLogServings(id, servings) {
  return bumpOnSuccess(supabase.from('meal_logs').update({ servings_logged: servings }).eq('id', id).select().single());
}

export async function deleteMealLog(id) {
  return bumpOnSuccess(supabase.from('meal_logs').delete().eq('id', id));
}
