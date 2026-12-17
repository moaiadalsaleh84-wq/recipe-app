import type { Recipe } from '../data/mock';

/** "butter  Chicken" → ["butter", "chicken"]. */
export const searchWords = (text: string) => text.trim().toLowerCase().split(/\s+/).filter(Boolean);

/** Every word of the search somewhere in the title, cuisine or ingredients. */
export function recipeMatches(r: Recipe, words: string[]) {
  const hay = [r.title, r.cuisine ?? '', r.category, ...r.ingredients.map((i) => i.name)].join(' ').toLowerCase();
  return words.every((w) => hay.includes(w));
}

/** To start from on the search page. Picked by hand (nobody's searches are counted); each one finds recipes. */
export const POPULAR_SEARCHES = ['Chicken', 'Pasta', 'Tacos', 'Salmon', 'Burger', 'Noodles', 'Rice', 'Potatoes', 'Feta'];
