/**
 * Picks built from onboarding answers: which recipes fit a diet, how many you can cook with what you
 * have, and tonight's pick. Plain functions over the recipe list, so they're unit-tested in Node.
 */
import type { Rating, Recipe } from '../data/mock';
import type { Goal } from '../data/onboarding';
// The .ts endings let the unit tests (plain Node) load these files too.
import { mainIngredient } from './bonus.ts';
import { pantryMatch } from './moods.ts';

const MEAT = /\b(chicken|beef|pork|lamb|mince|bacon|ham|sausages?|turkey|duck|chorizo|prosciutto|salami|pepperoni|veal|pancetta)\b/i;
const FISH = /\b(fish|salmon|tuna|cod|prawns?|shrimps?|anchov\w*|sardines?|mackerel|haddock|crab|mussels?|squid)\b/i;
const PORK = /\b(pork|bacon|ham|chorizo|prosciutto|salami|pepperoni|pancetta|lard)\b/i;
// "Coconut milk", "oat milk" and the like are fine for dairy free.
const DAIRY = /(?<!coconut |oat |almond |soy |rice |peanut )\b(milk|cream|butter|cheese|feta|parmesan|mozzarella|cheddar|yogh?urt|paneer|ghee|halloumi|ricotta|mascarpone|custard)\b/i;

// Halal here means no pork and no alcohol: how the meat was prepared is up to whoever buys it. Wine vinegar is fine.
const ALCOHOL = /\b(wine(?! vinegar)|beer|rum|brandy|vodka|whisk(?:e)?y|liqueur|mirin|sake|sherry|bourbon|kirsch|amaretto|marsala)\b/i;
const NUTS = /\b(nuts?|almonds?|walnuts?|pecans?|cashews?|pistachios?|hazelnuts?|macadamias?|peanuts?|pine ?nuts?|praline|marzipan|frangipane|nutella|pesto|satay)\b/i;
const SHELLFISH = /\b(prawns?|shrimps?|crab|lobster|mussels?|clams?|oysters?|scallops?|crayfish|langoustines?|squid|calamari|octopus)\b/i;
const SPICY = /\b(chill?i(?:es|s)?|cayenne|jalape\S*|sriracha|harissa|gochujang|gochugaru|hot sauce|hot honey|curry paste|chipotle|birria|kimchi)\b/i;
const STARCHY = /\b(pasta|spaghetti|penne|noodles?|rice|bread|buns?|wraps?|tortillas?|potato\w*|flour|sugar|oats|gnocchi)\b/i;

const ingredientText = (r: Recipe) => r.ingredients.map((i) => i.name).join(', ');

/** True when a recipe fits every diet choice. Uses the recipe's tags, and its ingredients where tags can't tell. */
export function fitsDiet(r: Recipe, diets: readonly string[]): boolean {
  const text = ingredientText(r);
  const tags = r.tags as readonly string[];
  const flags = r.diet;
  // Allergies and the like read the name too ("Pesto Eggs Toast").
  const all = `${r.title}, ${text}`;
  return diets.every((d) => {
    if (d === 'Halal') return (flags ? flags.porkFree : !PORK.test(all)) && !ALCOHOL.test(all);
    if (d === 'Nut allergy') return !NUTS.test(all);
    if (d === 'No shellfish') return !SHELLFISH.test(all);
    if (d === 'Not too spicy') return !SPICY.test(all);
    // Grams per serving when known; without them, leave out the obviously starchy.
    if (d === 'Low carb') return r.nutrition?.carbs ? r.nutrition.carbs <= 35 : !STARCHY.test(all);
    // Checked recipe data carries its own diet flags and tags: used as given, never recalculated.
    if (flags) {
      if (d === 'Vegetarian') return flags.vegetarian;
      if (d === 'Vegan') return flags.vegan;
      if (d === 'Gluten free') return flags.glutenFree;
      if (d === 'Dairy free') return flags.dairyFree;
      if (d === 'No pork') return flags.porkFree;
      if (d === 'High protein') return tags.includes('High protein');
      // Pescatarian has no flag: no meat in the ingredients (fish is fine).
    }
    switch (d) {
      case 'Vegetarian':
        return tags.includes('Vegetarian') || tags.includes('Vegan') || (!MEAT.test(text) && !FISH.test(text));
      case 'Vegan':
        return tags.includes('Vegan');
      case 'Pescatarian':
        return !MEAT.test(text);
      case 'High protein':
        return tags.includes('High protein') || r.nutrition.protein >= 25;
      case 'Gluten free':
        return tags.includes('Gluten free');
      case 'Dairy free':
        return !DAIRY.test(text);
      case 'No pork':
        return !PORK.test(text);
      default:
        return true; // an older saved choice we don't know: don't filter on it
    }
  });
}

/** Can mostly make it: you have at least half of its ingredients (salt, pepper and water don't count). */
export const canMostlyMake = (r: Recipe, pantry: string[]) => {
  const m = pantryMatch(r, pantry);
  return m.needed > 0 && m.have / m.needed >= 0.5;
};

/** "{n} recipes you can cook right now": recipes (fitting the diet) you have at least half of. */
export const cookableCount = (recipes: Recipe[], pantry: string[], diets: readonly string[] = []) =>
  recipes.filter((r) => fitsDiet(r, diets) && canMostlyMake(r, pantry)).length;

/** Does a recipe suit a goal? Get in shape: high protein. Learn to cook: easy. Eat healthier: lighter. */
function suitsGoal(r: Recipe, goal: Goal) {
  if (goal === 'muscle') return (r.tags as readonly string[]).includes('High protein') || r.nutrition.protein >= 30;
  if (goal === 'learn') return r.difficulty === 'Easy';
  if (goal === 'healthier') return r.calories <= 600;
  return true;
}

export type Pick = { recipe: Recipe; have: number; needed: number; /** Why it ranks high, when your ratings did it: "you loved Butter Chicken". */ because?: string };

/** Your latest rating of each recipe you've rated: loved ones come up more, "meh" ones less. */
export type Ratings = Record<string, Rating>;

/**
 * How your ratings move a recipe: +2 if you loved it, +1 if it shares its main ingredient with one
 * you loved, -2 if you said "meh". 0 otherwise. Returns the loved recipe behind a boost, if any.
 */
export function tasteScore(r: Recipe, ratings: Ratings, all: Recipe[]): { score: number; loved?: Recipe } {
  const own = ratings[r.id];
  if (own === 'meh') return { score: -2 };
  if (own === 'amazing') return { score: 2, loved: r };
  const key = mainIngredient(r);
  if (key === 'any') return { score: 0 };
  const loved = all.find((x) => x.id !== r.id && ratings[x.id] === 'amazing' && mainIngredient(x) === key);
  return loved ? { score: 1, loved } : { score: 0 };
}

/**
 * Tonight's picks, best first: fits the diet, a main (not dessert), 45 minutes or less if any fit;
 * then your goals, the more it suits the better (Get in shape → high protein, Learn to cook → easy, Eat healthier → lighter,
 * Save money → fewest missing ingredients first), then your taste (ratings), then the best pantry
 * match, then the quickest.
 */
export function rankPicks({
  recipes,
  pantry,
  diets,
  goal,
  maxMinutes = 45,
  ratings = {},
}: {
  recipes: Recipe[];
  pantry: string[];
  diets: readonly string[];
  /** One goal, or everything that matters to you. */
  goal?: Goal | readonly Goal[];
  maxMinutes?: number;
  /** Ratings from your cooking history (see tasteScore). */
  ratings?: Ratings;
}): Pick[] {
  const goals: readonly Goal[] = !goal ? [] : typeof goal === 'string' ? [goal] : goal;
  // Main dishes only (lunch or dinner): never a dessert, a snack or breakfast.
  const mains = recipes.filter((r) => (r.category === 'Dinner' || r.category === 'Lunch') && fitsDiet(r, diets));
  const quick = mains.filter((r) => r.minutes <= maxMinutes);
  const pool = quick.length ? quick : mains;
  const scored = pool.map((recipe) => {
    const m = pantryMatch(recipe, pantry);
    const taste = tasteScore(recipe, ratings, recipes);
    return { recipe, have: m.have, needed: m.needed, ratio: m.needed ? m.have / m.needed : 0, missing: m.needed - m.have, fit: goals.filter((g) => suitsGoal(recipe, g)).length, taste: taste.score, loved: taste.loved };
  });
  scored.sort(
    (a, b) =>
      b.fit - a.fit ||
      b.taste - a.taste ||
      (goals.includes('save') ? a.missing - b.missing || b.ratio - a.ratio : b.ratio - a.ratio || a.missing - b.missing) ||
      a.recipe.minutes - b.recipe.minutes ||
      a.recipe.title.localeCompare(b.recipe.title),
  );
  return scored.map(({ recipe, have, needed, taste, loved }) => ({ recipe, have, needed, ...(taste > 0 && loved ? { because: loved.id === recipe.id ? 'you loved it' : `you loved ${loved.title}` } : {}) }));
}

/** The pick for a given day: rotates among the top three, so the daily reminder isn't always the same dish. */
export function pickForDay(picks: Pick[], dayNumber: number): Pick | undefined {
  const top = picks.slice(0, Math.min(3, picks.length));
  return top.length ? top[((dayNumber % top.length) + top.length) % top.length] : undefined;
}
