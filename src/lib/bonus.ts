/** The recipe's main ingredient, for chef's tips and "You might also like". */
import type { TipKey } from '../data/chefTips.ts';
import type { Recipe } from '../data/mock';

const KEYS: [TipKey, RegExp][] = [
  ['chicken', /chicken/i],
  ['rice', /\brice\b|biryani/i],
  ['pasta', /pasta|penne|spaghetti|noodle|fusilli|linguine/i],
  ['potato', /potato/i],
  ['mushroom', /mushroom/i],
  ['chocolate', /chocolate|cocoa/i],
  ['pastry', /pastry|dough/i],
  ['pepper', /pepper(?!corn)|peppers/i],
  ['tomato', /tomato|passata/i],
  ['cheese', /cheese|feta|mozzarella|parmesan|cheddar/i],
  ['egg', /\begg/i],
];

/** The recipe's main ingredient for tips: the first match in its title, else in its ingredients. */
export function mainIngredient(r: Pick<Recipe, 'title' | 'ingredients'>): TipKey {
  for (const [key, re] of KEYS) if (re.test(r.title)) return key;
  for (const ing of r.ingredients) for (const [key, re] of KEYS) if (key !== 'pepper' && re.test(ing.name)) return key;
  return 'any';
}
