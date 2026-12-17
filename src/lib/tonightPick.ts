/**
 * Tonight's pick, the same everywhere (Home, the empty shopping list, the empty cooking history):
 * the dinner planned for tonight if there is one, else the day's pick from rankPicks (fits the diet
 * and goal, your ratings, 45 minutes or less unless nothing fits, best pantry match), rotating
 * among the top three.
 */
import { useDeferredValue, useMemo } from 'react';
import type { Recipe } from '../data/mock';
import type { Goal } from '../data/onboarding';
import { useStore } from '../state/store';
import { pantryMatch } from './moods';
import { pickForDay, rankPicks, type Pick, type Ratings } from './onboardingPicks';

/** Monday = 0. */
export const todayIndex = () => (new Date().getDay() + 6) % 7;
/** A number that goes up by one every local day. */
export const dayNumber = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);

export type TonightPick = Pick & {
  /** True when it's the dinner planned for tonight. */
  fromPlan: boolean;
};

/** `shift`: pull to refresh on Recipes asks for another idea (the next of the top three). */
export function useTonightPick(shift = 0) {
  const store = useStore();
  const { plan, getRecipe, cooked } = store;
  // Ranking every recipe takes a moment: the tap that changed something shows first, then the picks follow.
  const allRecipes = useDeferredValue(store.allRecipes);
  const profile = useDeferredValue(store.profile);
  const pantry = useDeferredValue(store.pantry);
  // What you have at home (ticked on a recipe page, or bought on the list) helps pick dinner and
  // gives the "2 of 5 at home" count.
  // Your latest rating of each recipe (history is newest first).
  const ratings = useMemo(() => {
    const out: Ratings = {};
    for (const c of cooked) if (c.rating && !out[c.recipeId]) out[c.recipeId] = c.rating;
    return out;
  }, [cooked]);
  const planned = getRecipe(plan[todayIndex()]?.Dinner);
  const goal = profile.goals as Goal[];
  // Tonight's pick is always a dinner (Explore may call a dish "Lunch"; then it's not tonight's
  // dinner). Only when no dinner fits do the other mains come in.
  const picks = useMemo(() => {
    const all = rankPicks({ recipes: allRecipes, pantry, diets: profile.diets, goal, ratings });
    const dinners = all.filter((p) => p.recipe.category === 'Dinner');
    return dinners.length ? dinners : all;
  }, [allRecipes, pantry, profile.diets, goal, ratings]);

  // The planned dinner first, then the day's three picks: "another idea" (shift) moves through them, never the same one twice in a row.
  const ideas: TonightPick[] = useMemo(() => {
    const n = Math.min(3, picks.length);
    const day = Array.from({ length: n }, (_, i) => ({ ...pickForDay(picks, dayNumber() + i)!, fromPlan: false }));
    if (planned) return [{ ...withMatch(planned, pantry), fromPlan: true }, ...day.filter((p) => p.recipe.id !== planned.id)];
    if (day.length) return day;
    // No pick that fits: the first main dish (never a dessert, snack or breakfast), else nothing.
    const main = allRecipes.find((r) => r.category === 'Dinner') ?? allRecipes.find((r) => r.category === 'Lunch');
    return main ? [{ ...withMatch(main, pantry), fromPlan: false }] : [];
  }, [planned, picks, pantry, allRecipes]);
  const tonight = ideas.length ? ideas[shift % ideas.length] : undefined;

  /** Tomorrow's pick (a different recipe than tonight when possible). */
  const tomorrow = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    const p = pickForDay(picks, dayNumber(d));
    if (p && p.recipe.id !== tonight?.recipe.id) return p;
    return picks.find((x) => x.recipe.id !== tonight?.recipe.id);
  }, [picks, tonight]);

  return { tonight, ideas, tomorrow, picks };
}

function withMatch(recipe: Recipe, pantry: string[]): Pick {
  const m = pantryMatch(recipe, pantry);
  return { recipe, have: m.have, needed: m.needed };
}

/**
 * Tomorrow's dinner, the same on Home (after tonight is done) and the Streak screen: the dinner
 * planned for tomorrow, else tomorrow's pick, never what you cooked today.
 */
export function useTomorrowDinner(): (Pick & { fromPlan: boolean }) | undefined {
  const { plan, getRecipe, cooked, pantry } = useStore();
  const { tomorrow, picks } = useTonightPick();
  const today = new Date().toDateString();
  const cookedToday = new Set(cooked.filter((c) => new Date(c.date).toDateString() === today).map((c) => c.recipeId));
  const planned = getRecipe(plan[(todayIndex() + 1) % 7]?.Dinner);
  if (planned) return { ...withMatch(planned, pantry), fromPlan: true };
  const p = [tomorrow, ...picks].find((x) => x && !cookedToday.has(x.recipe.id));
  return p ? { ...p, fromPlan: false } : undefined;
}
