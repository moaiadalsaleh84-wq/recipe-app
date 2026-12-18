/**
 * The "Add to your list" sheet's sums, kept apart from the screen so they can be tested. Every way into
 * the sheet goes through these: Groceries' "Add tonight's ingredients", a recipe page's "Add to list",
 * and Plan's "Shop the week".
 */
import type { Ingredient, Recipe } from '../data/mock';
import { mergeSameIngredients, slotKey } from './groceries.ts';
import { isStaple, pantryHas } from './pantry.ts';

/** One row of the sheet: an ingredient (lines of the recipe listed twice are one row). */
export type AddRow = { key: string; item: Ingredient; lines: Ingredient[] };
/** One recipe's part of the sheet. */
export type AddGroup = { recipe: Recipe; servings: number; rows: AddRow[] };

/** The same rules as the grocery list: an ingredient listed twice is one row with the total. */
export const rowsOf = (r: Recipe): AddRow[] =>
  mergeSameIngredients(r.ingredients).map((m) => ({ key: `${r.id}|${m.key}`, item: m.item, lines: r.ingredients.filter((i, n) => m.lines.includes(`${i.id}-${n}`)) }));

/** One recipe, for `servings` (default: the recipe's own). */
export function recipeGroups(recipe: Recipe | undefined, servings?: number): AddGroup[] {
  return recipe ? [{ recipe, servings: Math.max(1, servings || recipe.servings), rows: rowsOf(recipe) }] : [];
}

/** Every planned meal not yet added this week, each recipe once. */
export function weekGroups(plan: Record<string, Partial<Record<string, string>> | undefined>, planAdded: string[], getRecipe: (id: string) => Recipe | undefined, week: string, meals: readonly string[]): AddGroup[] {
  const done = new Set(planAdded);
  const out: AddGroup[] = [];
  for (const [day, slots] of Object.entries(plan)) {
    for (const meal of meals) {
      const rid = slots?.[meal];
      if (!rid || done.has(slotKey(week, day, meal, rid))) continue;
      const r = getRecipe(rid);
      if (r && !out.some((g) => g.recipe.id === r.id)) out.push({ recipe: r, servings: r.servings, rows: rowsOf(r) });
    }
  }
  return out;
}

/** What starts ticked: everything except what you have at home (your pantry, salt, pepper, water). */
export function startTicked(groups: AddGroup[], pantry: string[]): Set<string> {
  return new Set(groups.flatMap((g) => g.rows.filter((r) => !isStaple(r.item.name) && !pantryHas(pantry, r.item.name)).map((r) => r.key)));
}

/** The ticked lines of each recipe, scaled to the servings shown (the week is added as planned). */
export function chosenFor(groups: AddGroup[], ticked: Set<string>, week: boolean) {
  return groups.map((g) => ({ recipeId: g.recipe.id, ingredients: g.rows.filter((r) => ticked.has(r.key)).flatMap((r) => r.lines), scale: week ? 1 : g.servings / g.recipe.servings }));
}
