/**
 * Words and picks for the Home tab (Tonight): quick dinners for an evening when the streak is
 * at risk, and what to call last night's dinner.
 */
import type { CookedEntry, Recipe } from '../data/mock';
import { pantryMatch } from './moods';
import { fitsDiet } from './onboardingPicks';

const isMain = (r: Recipe) => r.category === 'Dinner' || r.category === 'Lunch';

/**
 * Quick dinners for a nervous streak: mains you can make in 20 minutes (30 if there are none),
 * fitting your diet, the most "at home" first. Returns the minutes limit with them.
 */
export function rescueDinners(recipes: Recipe[], pantry: string[], diets: readonly string[], count = 3) {
  for (const limit of [20, 30]) {
    const list = recipes
      .filter((r) => isMain(r) && r.minutes <= limit && fitsDiet(r, diets))
      .map((r) => ({ recipe: r, ...pantryMatch(r, pantry) }))
      .sort((a, b) => b.have / Math.max(1, b.needed) - a.have / Math.max(1, a.needed) || a.recipe.minutes - b.recipe.minutes);
    if (list.length) return { limit, list: list.slice(0, count) };
  }
  return { limit: 20, list: [] };
}

/** A short note for a rescue dinner row: "15 min · 5 ingredients". */
export function rescueNote(r: Recipe) {
  const n = r.ingredients.length;
  return `${r.minutes} min · ${n} ingredient${n === 1 ? '' : 's'}`;
}

/** The dinner you'd be eating leftovers of: the latest one cooked before today (last 3 days). */
export function lastNightsDinner(cooked: CookedEntry[], getRecipe: (id: string) => Recipe | undefined, now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const entry = cooked.filter((c) => new Date(c.date).getTime() < today && today - new Date(c.date).getTime() < 3 * 86400000).sort((a, b) => b.date.localeCompare(a.date))[0];
  const recipe = entry ? getRecipe(entry.recipeId) : undefined;
  if (!entry || !recipe) return null;
  const yesterday = today - new Date(entry.date).getTime() <= 86400000;
  return { recipe, label: yesterday ? `Yesterday’s ${recipe.title}` : `Your ${recipe.title}` };
}

/** "8:04 PM" */
export function clockTime(d: Date) {
  const h = d.getHours() % 12 || 12;
  return `${h}:${String(d.getMinutes()).padStart(2, '0')} ${d.getHours() < 12 ? 'AM' : 'PM'}`;
}

/** The streak is at risk: you have one, nothing counts for today yet, and it's 7 pm or later. */
export const AT_RISK_HOUR = 19;
