import { supabase } from './supabase';

// One entry per recipe, keyed by its normalised title.
export function recipeKey(title) {
  return String(title).toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 200);
}

// What's kept so a recipe can be cooked again: exactly what was generated.
function recipeBody(recipe) {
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
  } = recipe;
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

// Cooked it: first cook adds the recipe, later cooks add a stamp. Atomic on
// the server (stamp_recipe), so two quick taps never lose one.
export async function stampRecipe(recipe) {
  const { error } = await supabase.rpc('stamp_recipe', {
    p_key: recipeKey(recipe.title),
    p_title: String(recipe.title).slice(0, 200),
    p_recipe: recipeBody(recipe),
  });
  return { error };
}

// Undo for one stamp (removes the entry if it was the only one).
export async function unstampRecipe(title) {
  const { error } = await supabase.rpc('unstamp_recipe', { p_key: recipeKey(title) });
  return { error };
}

export async function getCookbook() {
  const { data, error } = await supabase
    .from('cookbook_entries')
    .select('id, title, recipe, times_cooked, first_cooked_at, last_cooked_at')
    .order('last_cooked_at', { ascending: false });
  return { data: data || [], error };
}
