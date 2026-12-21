import type { Recipe } from '../data/mock';

/** "butter  Chicken" → ["butter", "chicken"]. "chicken, 20 min" → ["chicken", "<=20"]: at most 20 minutes. */
export const searchWords = (text: string) =>
  text
    .toLowerCase()
    .replace(/(\d+)\s*min(utes?|s)?\b/g, '<=$1')
    .split(/[\s,]+/)
    .filter(Boolean);

/** True when the two words differ by at most `max` edits (a letter more, less, different, or two swapped). */
export function nearWord(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return false;
  const prev2: number[] = [];
  let prev: number[] = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, (prev2[j - 2] ?? Infinity) + 1);
      row.push(v);
    }
    prev2.length = 0;
    prev2.push(...prev);
    prev = row;
  }
  return prev[b.length] <= max;
}

/** Every word of the search somewhere in the title, cuisine or ingredients. A small typo still finds it ("Chiken"). */
export function recipeMatches(r: Recipe, words: string[]) {
  const hay = [r.title, r.cuisine ?? '', r.category, ...r.ingredients.map((i) => i.name)].join(' ').toLowerCase();
  let tokens: string[] | undefined;
  return words.every((w) => {
    if (w.startsWith('<=')) return r.minutes <= Number(w.slice(2));
    if (hay.includes(w)) return true;
    // Short words must be exact; longer ones may be one letter off (two, when long).
    if (w.length < 4 || /\d/.test(w)) return false;
    const max = w.length >= 8 ? 2 : 1;
    tokens ??= hay.split(/[^a-z0-9]+/).filter((t) => t.length >= 3);
    return tokens.some((t) => nearWord(t, w, max) || (t.length > w.length && [w.length, w.length + 1].some((n) => nearWord(t.slice(0, n), w, max))));
  });
}

/** What a search finds: looked for among all the recipes, never only in the chip or cookbook that happened to be open. */
export const searchRecipes = (all: Recipe[], text: string) => {
  const words = searchWords(text);
  return words.length ? all.filter((r) => recipeMatches(r, words)) : all;
};

/** To start from on the search page. Picked by hand (nobody's searches are counted); each one finds recipes. */
export const POPULAR_SEARCHES = ['Chicken', 'Pasta', 'Tacos', 'Salmon', 'Burger', 'Noodles', 'Rice', 'Potatoes', 'Feta'];
