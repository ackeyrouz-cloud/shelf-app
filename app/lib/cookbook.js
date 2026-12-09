import { supabase } from './supabase';
import { recipeKey, stampRecipeWith, unstampRecipeWith } from './rewardsApi';

export { recipeKey };

// Cooked it: first cook adds the recipe, later cooks add a stamp. Atomic on
// the server (stamp_recipe), so two quick taps never lose one.
export const stampRecipe = (recipe) => stampRecipeWith(supabase, recipe);

// Undo for one stamp (removes the entry if it was the only one).
export const unstampRecipe = (title) => unstampRecipeWith(supabase, title);

export async function getCookbook() {
  const { data, error } = await supabase
    .from('cookbook_entries')
    .select('id, title, recipe, times_cooked, first_cooked_at, last_cooked_at')
    .order('last_cooked_at', { ascending: false });
  return { data: data || [], error };
}
