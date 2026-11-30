/**
 * Words and picks for the Home tab (Tonight): the chips under a recipe, the fox's line, rescue
 * dinners for an evening when the streak is at risk, and what to call last night's dinner.
 */
import type { Accent } from '../components/night';
import type { CookedEntry, Recipe } from '../data/mock';
import { pantryMatch } from './moods';
import { fitsDiet } from './onboardingPicks';

/** Up to three chips: the cuisine (saffron), a diet (green), one more (sky). */
export function recipeChips(r: Recipe): { label: string; accent: Accent }[] {
  const out: { label: string; accent: Accent }[] = [];
  if (r.cuisine) out.push({ label: r.cuisine, accent: 'saffron' });
  const diet = r.tags.find((x) => x === 'Vegan') ?? r.tags.find((x) => x === 'Vegetarian') ?? (r.diet?.vegan ? 'Vegan' : r.diet?.vegetarian ? 'Vegetarian' : undefined);
  if (diet) out.push({ label: diet, accent: 'green' });
  const other = r.tags.find((x) => x !== diet && x !== 'Vegan' && x !== 'Vegetarian');
  if (other) out.push({ label: other === 'Quick' ? 'Quick' : other, accent: 'sky' });
  else if (r.minutes <= 25 && out.length < 3) out.push({ label: 'Quick', accent: 'sky' });
  return out.slice(0, 3);
}

const NIGHTS: [RegExp, string][] = [
  [/pizza/i, 'Pizza'],
  [/pasta|penne|spaghetti|gnocchi|noodle/i, 'Pasta'],
  [/taco|quesadilla|burrito/i, 'Taco'],
  [/curry|masala|biryani|butter chicken/i, 'Curry'],
  [/burger/i, 'Burger'],
  [/fried rice|rice bowl|bowl/i, 'Bowl'],
];

/** "Pizza night! You already have 2 of 5 at home." */
export function foxLineFor(r: Recipe, have: number, needed: number): string {
  const word = NIGHTS.find(([re]) => re.test(r.title))?.[1] ?? r.cuisine ?? 'Dinner';
  const night = `${word} night!`;
  if (needed === 0) return `${night} Everything’s ready to go.`;
  if (have === 0) return `${night} I’ll write the shopping list.`;
  if (have === needed) return `${night} You have all ${needed} at home.`;
  return `${night} You already have ${have} of ${needed} at home.`;
}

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
