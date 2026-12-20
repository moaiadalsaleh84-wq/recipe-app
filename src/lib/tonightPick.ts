/**
 * Tonight's idea, the same everywhere (Today, the reminder, the empty shopping list): the dinner planned for
 * tonight (your accepted week) if there is one, else one of your own saved recipes, inside your weeknight time and
 * diet. With nothing planned or saved there is no idea.
 */
import { useDeferredValue, useMemo } from 'react';
import type { Recipe } from '../data/mock';
import type { Goal } from '../data/onboarding';
import { useStore } from '../state/store';
import { answersOf } from './answers';
import { fitting, isDinner, weekAhead } from './dinnerPlan';
import { dayKey } from './firstWeek';
import { pantryMatch } from './moods';
import { fitsDiet, rankPicks, type Pick, type Ratings } from './onboardingPicks';

/** Monday = 0. */
export const todayIndex = () => (new Date().getDay() + 6) % 7;

export type TonightPick = Pick & {
  /** True when it's the dinner planned for tonight. */
  fromPlan: boolean;
};

/** Your saves (hearted, imported or written), and the dinners among them that fit your diet, best first. */
export function useSavedDinners() {
  const { favorites, customRecipes, getRecipe, pantry, profile, cooked } = useStore();
  const saves = useMemo(() => {
    const out = new Map<string, Recipe>();
    for (const r of [...customRecipes, ...favorites.map((id) => getRecipe(id))]) if (r) out.set(r.id, r);
    return [...out.values()];
  }, [favorites, customRecipes, getRecipe]);
  const ratings = useMemo(() => {
    const out: Ratings = {};
    // History is newest first: your latest rating counts.
    for (const c of cooked) if (c.rating && !out[c.recipeId]) out[c.recipeId] = c.rating;
    return out;
  }, [cooked]);
  const dinners = useMemo(
    () => rankPicks({ recipes: saves.filter((r) => isDinner(r) && fitsDiet(r, profile.diets)), pantry, diets: profile.diets, goal: profile.goals as Goal[], ratings, maxMinutes: Infinity }).map((p) => p.recipe),
    [saves, pantry, profile.diets, profile.goals, ratings],
  );
  return { saves, dinners };
}

/** The week you accepted, by date, without anything your diet now leaves out. */
export function usePlannedDinners() {
  const { profile, getRecipe } = useStore();
  return useMemo(() => {
    const out: Record<string, Recipe> = {};
    for (const d of profile.firstWeek ?? []) {
      const r = getRecipe(d.recipeId);
      if (r && fitsDiet(r, profile.diets)) out[d.date] = r;
    }
    return out;
  }, [profile.firstWeek, profile.diets, getRecipe]);
}

/** The next seven days of dinners (see lib/dinnerPlan). Every screen that names a dinner for a day reads this. */
export function useWeekAhead() {
  const { plan, getRecipe, cooked, profile } = useStore();
  const { maxMinutes, weekendsLonger, nightsPerWeek } = answersOf(profile);
  const { dinners } = useSavedDinners();
  const planned = usePlannedDinners();
  const picked = getRecipe(plan[todayIndex()]?.Dinner);
  const today = dayKey(new Date());
  return useMemo(
    () => weekAhead({ now: new Date(), nights: nightsPerWeek, maxMinutes, weekendsLonger, saved: dinners, cooked, planned, picked }),
    // `today`: the list moves on when the date does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [today, nightsPerWeek, maxMinutes, weekendsLonger, dinners, cooked, planned, picked],
  );
}

/** `shift`: "another idea" moves to the next one. */
export function useTonightPick(shift = 0) {
  const store = useStore();
  const { cooked } = store;
  const pantry = useDeferredValue(store.pantry);
  const { maxMinutes, weekendsLonger } = answersOf(store.profile);
  const { dinners } = useSavedDinners();
  const accepted = usePlannedDinners();
  const picked = store.getRecipe(store.plan[todayIndex()]?.Dinner);
  const today = useWeekAhead()[0].recipe;

  const ideas: TonightPick[] = useMemo(() => {
    const now = new Date();
    const planned = picked ?? accepted[dayKey(now)];
    const rest = fitting({ date: now, maxMinutes, weekendsLonger, saved: dinners, cooked }).filter((r) => r.id !== today?.id);
    return [...(today ? [today] : []), ...rest].map((recipe) => ({ ...withMatch(recipe, pantry), fromPlan: recipe === planned }));
  }, [picked, accepted, today, dinners, cooked, pantry, maxMinutes, weekendsLonger]);
  const tonight = ideas.length ? ideas[shift % ideas.length] : undefined;

  return { tonight, ideas };
}

function withMatch(recipe: Recipe, pantry: string[]): Pick {
  const m = pantryMatch(recipe, pantry);
  return { recipe, have: m.have, needed: m.needed };
}

/** Tomorrow's dinner (the Streak screen): planned, else another of your saves. */
export function useTomorrowDinner(): (Pick & { fromPlan: boolean }) | undefined {
  const { plan, getRecipe, pantry } = useStore();
  const { ideas } = useTonightPick();
  const planned = getRecipe(plan[(todayIndex() + 1) % 7]?.Dinner);
  if (planned) return { ...withMatch(planned, pantry), fromPlan: true };
  return ideas[1] ? { ...ideas[1], fromPlan: false } : undefined;
}
