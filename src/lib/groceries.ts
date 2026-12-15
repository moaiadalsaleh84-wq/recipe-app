/**
 * Grocery list math, kept free of app imports so it can be tested with plain Node
 * (scripts/groceries.test.ts).
 *
 * - The same ingredient from different recipes adds up ("2 onions" + "3 onions" = 5). Items match
 *   by name (each word singular); amounts are converted to one unit of the same kind (g, ml, tsp or
 *   the count) and added at full precision, then rounded once, when shown (src/lib/scale.ts).
 *   Dry goods in ml or cups add onto grams ("200 g flour" + "1 cup flour"). Other different kinds stay
 *   separate lines ("200 g butter" and "2 tbsp butter"), and a pinch or "to taste"
 *   never adds onto a number.
 * - The same ingredient twice in one recipe ("salt for the chicken", "salt for the flour") becomes
 *   one line named without the "for…" part. The list shows "total" only when 2+ recipes were added up.
 * - Adding the week's plan is safe to repeat: each planned meal is added once per week.
 */
import { combine, unitInfo } from './scale.ts';

type Aisle = string;
export type ListItem = { key: string; name: string; quantity: number; unit: string; aisle: Aisle; recipeIds: string[]; checked: boolean; /** Two lines of one recipe added up ("¾ tsp total"). */ total?: boolean };
/** quantity null = a pinch / to taste: goes on the list without a number. */
export type ListIngredient = { id: string; name: string; quantity: number | null; unit: string; aisle: Aisle };

/** An ingredient name for matching on the grocery list: lower case, each word singular. "Red Peppers" → "red pepper". */
export const groceryName = (name: string) =>
  name
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .split(/[^a-z]+/)
    .filter(Boolean)
    .map((w) => (w.length > 3 ? w.replace(/ies$/, 'y').replace(/(oes|ches|shes|sses)$/, (x) => x.slice(0, -2)).replace(/([^s])s$/, '$1') : w))
    .join(' ');

/**
 * The ingredient without what it's for: "Kosher salt for the chicken" → "Kosher salt",
 * "Oil (for frying)" → "Oil". Used to find the same ingredient listed twice in one recipe.
 */
export const baseIngredientName = (name: string) => {
  const base = name
    .replace(/\s*\(\s*for\b[^)]*\)/i, '')
    .replace(/\s*,?\s+for\s+(the\s+|a\s+|an\s+)?[\p{L} -]+$/iu, '')
    .trim();
  return base || name.trim();
};

/** The key two lines of the same ingredient share: "Kosher salt for the flour" → "kosher salt". */
export const sameIngredientKey = (name: string) => groceryName(baseIngredientName(name));

type Line = { id: string; name: string; quantity: number | null; unit: string };

/**
 * One recipe's ingredients with the same ingredient listed twice (salt for the chicken and salt for
 * the flour) added up into one line, for "Grab your stuff". Lines that can't be added (a pinch and
 * a number, grams and a count) stay separate. Order follows the first appearance. `key` is the
 * first line's `${id}-${index}`; `lines` lists every line merged into it.
 */
export function mergeSameIngredients<T extends Line>(list: T[]): { key: string; item: T; parts: number; lines: string[] }[] {
  const out: { key: string; item: T; parts: number; lines: string[] }[] = [];
  list.forEach((ing, i) => {
    const same = sameIngredientKey(ing.name);
    const noAmount = (x: Line) => x.quantity == null || unitInfo(x.unit).family === 'none';
    const hit = out.find(
      (o) => sameIngredientKey(o.item.name) === same && (noAmount(o.item) && noAmount(ing) ? true : combine(o.item, ing, same) != null),
    );
    if (!hit) {
      out.push({ key: `${ing.id}-${i}`, item: ing, parts: 1, lines: [`${ing.id}-${i}`] });
      return;
    }
    const sum = noAmount(hit.item) ? null : combine(hit.item, ing, same);
    hit.item = { ...hit.item, name: baseIngredientName(hit.item.name), ...(sum ? { quantity: sum.quantity, unit: sum.unit } : {}) };
    hit.parts += 1;
    hit.lines.push(`${ing.id}-${i}`);
  });
  return out;
}

/** Adds a recipe's ingredients to the list. Existing items keep everything and only grow; nothing is removed. */
export function mergeIngredients<T extends ListItem>(list: T[], recipeId: string, ingredients: ListIngredient[], scale = 1): T[] {
  const next = [...list];
  // Items this call added or grew: a second line of the same recipe adds onto them ("total").
  const touched = new Set<number>();
  for (const ing of ingredients) {
    const noAmount = ing.quantity == null || unitInfo(ing.unit).family === 'none';
    // Full precision: no rounding until the amount is shown.
    const qty = noAmount ? 0 : (ing.quantity as number) * scale;
    const unit = noAmount ? (ing.quantity == null ? 'pinch' : ing.unit) : ing.unit;
    const same = sameIngredientKey(ing.name);
    const isPinch = (i: ListItem) => !(i.quantity > 0) && unitInfo(i.unit).family === 'none';
    const idx = next.findIndex((i) => sameIngredientKey(i.name) === same && (noAmount ? isPinch(i) : !isPinch(i) && combine({ quantity: i.quantity, unit: i.unit }, { quantity: qty, unit }, same) != null));
    if (idx >= 0) {
      const existing = next[idx];
      const sum = noAmount ? { quantity: 0, unit: existing.unit } : combine({ quantity: existing.quantity, unit: existing.unit }, { quantity: qty, unit }, same)!;
      const twice = touched.has(idx);
      next[idx] = {
        ...existing,
        ...(twice ? { name: baseIngredientName(existing.name), total: true } : {}),
        quantity: sum.quantity,
        unit: sum.unit,
        // More is needed now, so it's back on the list (a second pinch doesn't change anything).
        checked: noAmount ? existing.checked : false,
        recipeIds: existing.recipeIds.includes(recipeId) ? existing.recipeIds : [...existing.recipeIds, recipeId],
      };
      touched.add(idx);
    } else {
      next.push({ key: `${ing.id}|${unit}`, name: ing.name, quantity: qty, unit, aisle: ing.aisle, recipeIds: [recipeId], checked: false } as T);
      touched.add(next.length - 1);
    }
  }
  return next;
}

/**
 * How many list rows these ingredients become: the same ingredient twice ("Garlic" in two steps, or
 * in two recipes) is one row. Used for "Added 18 items", so the toast matches what you see.
 */
export function rowsFor(groups: { recipeId: string; ingredients: ListIngredient[]; scale?: number }[]): number {
  let list: ListItem[] = [];
  for (const g of groups) list = mergeIngredients(list, g.recipeId, g.ingredients, g.scale ?? 1);
  return list.length;
}

/** The Monday of the week `date` is in, as YYYY-MM-DD (local time). */
export function weekId(date = new Date()) {
  const d = new Date(date);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** One planned meal, as remembered after it was added: "2026-11-16|0|Dinner|butter-chicken". */
export const slotKey = (week: string, day: number | string, meal: string, recipeId: string) => `${week}|${day}|${meal}|${recipeId}`;

/**
 * "Add this week to groceries". Each planned meal is added once per week, so pressing the button
 * again adds nothing new. A meal added to the plan later, or a meal that was changed, is added
 * the next time. Manually added items and amounts already on the list are never touched except to
 * grow. Next week, the plan can be added again.
 */
export function addWeekToList<T extends ListItem>(
  list: T[],
  plan: Record<number | string, Partial<Record<string, string>>>,
  added: string[],
  getIngredients: (recipeId: string) => ListIngredient[] | undefined,
  week: string,
  /** Only the ingredients you ticked (the "Add to your list" sheet). Default: all of them. */
  pick?: (recipeId: string, ingredient: ListIngredient) => boolean,
): { list: T[]; added: string[]; meals: number; items: number } {
  // Only this week's record matters; older weeks are dropped so the list stays small.
  const done = new Set(added.filter((k) => k.startsWith(`${week}|`)));
  let next = list;
  let meals = 0;
  let items = 0;
  for (const [day, slots] of Object.entries(plan)) {
    for (const [meal, recipeId] of Object.entries(slots ?? {})) {
      if (!recipeId) continue;
      const key = slotKey(week, day, meal, recipeId);
      if (done.has(key)) continue;
      const all = getIngredients(recipeId);
      if (!all) continue;
      const ingredients = pick ? all.filter((ing) => pick(recipeId, ing)) : all;
      next = mergeIngredients(next, recipeId, ingredients);
      done.add(key);
      meals += 1;
      items += ingredients.length;
    }
  }
  return { list: next, added: [...done], meals, items };
}

/** "eggs\nmilk, butter" → ["eggs", "milk", "butter"] (each up to 60 characters). */
export const splitItems = (text: string) =>
  text
    .split(/[\n,;]+/)
    .map((n) => n.replace(/^[-•*\s]+/, '').trim().slice(0, 60))
    .filter(Boolean);
