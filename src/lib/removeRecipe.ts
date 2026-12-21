/**
 * Deleting one of your recipes, or hiding one of ours: it leaves every planned night, the List, your favorites and
 * cookbooks. Dinners you already cooked stay on the Wall. Undo puts back only what was taken, so anything you did
 * meanwhile stays. Plain functions, tested in Node.
 */
import type { CookedEntry, Cookbook, GroceryItem, Recipe, WeekPlan } from '../data/mock';
import type { Profile } from '../data/onboarding';
// The .ts ending lets the unit tests (plain Node) load this file too.
import { withDishes } from './cookedDish.ts';

export type Removable = {
  customRecipes: Recipe[];
  /** Ids of our own recipes you hid. */
  hidden: string[];
  favorites: string[];
  cookbooks: Cookbook[];
  covers: Record<string, string>;
  plan: WeekPlan;
  planAdded: string[];
  groceries: GroceryItem[];
  cooked: CookedEntry[];
  profile: Profile;
};

export function removeFrom(s: Removable, id: string): Removable {
  const mine = s.customRecipes.find((r) => r.id === id);
  const picks = s.profile.picks;
  return {
    customRecipes: s.customRecipes.filter((r) => r.id !== id),
    hidden: mine ? s.hidden : [...s.hidden.filter((x) => x !== id), id],
    favorites: s.favorites.filter((x) => x !== id),
    cookbooks: s.cookbooks.map((c) => (c.recipeIds.includes(id) ? { ...c, recipeIds: c.recipeIds.filter((x) => x !== id) } : c)),
    covers: mine ? Object.fromEntries(Object.entries(s.covers).filter(([k]) => k !== id)) : s.covers,
    plan: Object.fromEntries(Object.entries(s.plan).map(([day, meals]) => [day, Object.fromEntries(Object.entries(meals ?? {}).filter(([, r]) => r !== id))])),
    planAdded: s.planAdded.filter((k) => !k.endsWith(`|${id}`)),
    // A line only this recipe asked for goes. One that others share (or you typed yourself) stays, amount and all.
    groceries: s.groceries.flatMap((g) => {
      if (!g.recipeIds.includes(id)) return [g];
      const recipeIds = g.recipeIds.filter((x) => x !== id);
      return recipeIds.length || g.key.startsWith('item-') ? [{ ...g, recipeIds }] : [];
    }),
    // Its dinners on the Wall keep its name and picture.
    cooked: mine ? withDishes(s.cooked, [mine]) : s.cooked,
    // A night with no dish of yours goes back to automatic planning.
    profile: {
      ...s.profile,
      ...(picks ? { picks: Object.fromEntries(Object.entries(picks).filter(([, v]) => v !== id)) } : {}),
      ...(s.profile.firstWeek ? { firstWeek: s.profile.firstWeek.filter((d) => d.recipeId !== id) } : {}),
    },
  };
}

/** `list` with `item` back where it was, unless it's there again. */
const putBack = <T,>(list: T[], item: T, at: number, same: (x: T) => boolean) => (list.some(same) ? list : [...list.slice(0, at), item, ...list.slice(at)]);

/** Undo: `now` with everything `before` had of this recipe. */
export function restoreTo(now: Removable, before: Removable, id: string): Removable {
  let customRecipes = now.customRecipes;
  const mine = before.customRecipes.findIndex((r) => r.id === id);
  if (mine >= 0) customRecipes = putBack(customRecipes, before.customRecipes[mine], mine, (r) => r.id === id);
  const fav = before.favorites.indexOf(id);
  const plan: WeekPlan = { ...now.plan };
  for (const [day, meals] of Object.entries(before.plan)) {
    for (const [meal, r] of Object.entries(meals ?? {})) {
      const d = Number(day);
      if (r === id && !plan[d]?.[meal as keyof WeekPlan[number]]) plan[d] = { ...plan[d], [meal]: id };
    }
  }
  let groceries = now.groceries;
  before.groceries.forEach((g, i) => {
    if (!g.recipeIds.includes(id)) return;
    const there = groceries.some((x) => x.key === g.key);
    groceries = there ? groceries.map((x) => (x.key === g.key ? { ...x, recipeIds: putBack(x.recipeIds, id, g.recipeIds.indexOf(id), (r) => r === id) } : x)) : putBack(groceries, g, i, (x) => x.key === g.key);
  });
  const picks = { ...now.profile.picks };
  for (const [date, v] of Object.entries(before.profile.picks ?? {})) if (v === id && !picks[date]) picks[date] = id;
  const accepted = (before.profile.firstWeek ?? []).filter((d) => d.recipeId === id && !now.profile.firstWeek?.some((x) => x.date === d.date));
  return {
    customRecipes,
    hidden: before.hidden.includes(id) ? now.hidden : now.hidden.filter((x) => x !== id),
    favorites: fav < 0 ? now.favorites : putBack(now.favorites, id, fav, (x) => x === id),
    cookbooks: now.cookbooks.map((c) => {
      const at = before.cookbooks.find((b) => b.id === c.id)?.recipeIds.indexOf(id) ?? -1;
      return at < 0 ? c : { ...c, recipeIds: putBack(c.recipeIds, id, at, (x) => x === id) };
    }),
    covers: before.covers[id] && !now.covers[id] ? { ...now.covers, [id]: before.covers[id] } : now.covers,
    plan,
    planAdded: [...new Set([...now.planAdded, ...before.planAdded.filter((k) => k.endsWith(`|${id}`))])],
    groceries,
    cooked: now.cooked,
    profile: {
      ...now.profile,
      ...(before.profile.picks ? { picks } : {}),
      ...(accepted.length ? { firstWeek: [...(now.profile.firstWeek ?? []), ...accepted].sort((a, b) => a.date.localeCompare(b.date)) } : {}),
    },
  };
}
