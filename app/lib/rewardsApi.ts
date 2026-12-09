// The rewards' server calls, written against an injected client so they can
// be tested with mocked responses (lib/cookbook.js and lib/loggedDays.js
// pass the real Supabase client). Every call returns its error; none throw.

interface RpcClient {
  rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ error: unknown }>;
}

export interface RecipeLike {
  title: string;
  time?: unknown;
  difficulty?: unknown;
  ingredients?: unknown;
  steps?: unknown;
  usesFromShelf?: unknown;
  missing?: unknown;
  calories?: unknown;
  proteinG?: unknown;
  carbsG?: unknown;
  fatG?: unknown;
  fiberG?: unknown;
}

/** One cookbook entry per recipe: the title, lower case, single spaces. */
export function recipeKey(title: string): string {
  return String(title).toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 200);
}

/** What's kept so a recipe can be cooked again: exactly what was generated. */
export function recipeBody(r: RecipeLike) {
  const {
    title,
    time,
    difficulty,
    ingredients,
    steps,
    usesFromShelf,
    missing,
    calories,
    proteinG,
    carbsG,
    fatG,
    fiberG,
  } = r;
  return {
    title,
    time,
    difficulty,
    ingredients,
    steps,
    usesFromShelf,
    missing,
    calories,
    proteinG,
    carbsG,
    fatG,
    fiberG,
  };
}

/** "YYYY-MM-DD" in local time (same as meal_logs.log_date). */
export function localDay(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export async function stampRecipeWith(client: RpcClient, recipe: RecipeLike) {
  if (!recipe?.title || !recipeKey(recipe.title)) return { error: new Error('Recipe has no title') };
  const { error } = await client.rpc('stamp_recipe', {
    p_key: recipeKey(recipe.title),
    p_title: String(recipe.title).slice(0, 200),
    p_recipe: recipeBody(recipe),
  });
  return { error: error ?? null };
}

export async function unstampRecipeWith(client: RpcClient, title: string) {
  if (!title || !recipeKey(title)) return { error: new Error('Recipe has no title') };
  const { error } = await client.rpc('unstamp_recipe', { p_key: recipeKey(title) });
  return { error: error ?? null };
}

// Duplicate-safe on the server (on conflict do nothing), so a retry is fine.
export async function markDayLoggedWith(client: RpcClient, date: Date) {
  const { error } = await client.rpc('mark_day_logged', { p_date: localDay(date) });
  return { error: error ?? null };
}
