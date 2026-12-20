import type { Recipe } from '../data/mock';

/** "butter  Chicken" → ["butter", "chicken"]. "chicken, 20 min" → ["chicken", "<=20"]: at most 20 minutes. */
export const searchWords = (text: string) =>
  text
    .toLowerCase()
    .replace(/(\d+)\s*min(utes?|s)?\b/g, '<=$1')
    .split(/[\s,]+/)
    .filter(Boolean);

/** Every word of the search somewhere in the title, cuisine or ingredients. */
export function recipeMatches(r: Recipe, words: string[]) {
  const hay = [r.title, r.cuisine ?? '', r.category, ...r.ingredients.map((i) => i.name)].join(' ').toLowerCase();
  return words.every((w) => (w.startsWith('<=') ? r.minutes <= Number(w.slice(2)) : hay.includes(w)));
}

/** What a search finds: looked for among all the recipes, never only in the chip or cookbook that happened to be open. */
export const searchRecipes = (all: Recipe[], text: string) => {
  const words = searchWords(text);
  return words.length ? all.filter((r) => recipeMatches(r, words)) : all;
};

/** To start from on the search page. Picked by hand (nobody's searches are counted); each one finds recipes. */
export const POPULAR_SEARCHES = ['Chicken', 'Pasta', 'Tacos', 'Salmon', 'Burger', 'Noodles', 'Rice', 'Potatoes', 'Feta'];
