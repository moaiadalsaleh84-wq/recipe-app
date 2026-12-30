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
import { appetite } from '../data/appetite';
import { datedOf, fitting, isDinner, mondayOf, shownWeek, weekPlan } from './dinnerPlan';
import { addDays, dayKey } from './firstWeek';
import { pantryMatch } from './moods';
import { NIGHT_OFF, splitPicks } from './nights';
import { tonightOf } from './tonightState';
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

/** Everything the plan (lib/dinnerPlan) needs. Every screen that names a dinner for a day goes through here. */
function usePlanInput() {
  const { getRecipe, cooked, profile, allRecipes } = useStore();
  const { maxMinutes, weekendsLonger, nightsPerWeek } = answersOf(profile);
  const { saves, dinners } = useSavedDinners();
  const planned = usePlannedDinners();
  const { dishes: picks, off, on } = useMemo(() => splitPicks(profile.picks, getRecipe), [profile.picks, getRecipe]);
  // Our dinners fill a plan you have; with no week and nothing saved, nothing is put in for you.
  const started = !!profile.firstWeek || saves.length > 0 || cooked.length > 0 || Object.keys(picks).length > 0 || on.size > 0;
  const ours = useMemo(() => {
    if (!started) return [];
    const taste = (r: Recipe) => (appetite.indexOf(r.id) + 1 || appetite.length + 1);
    return allRecipes.filter((r) => isDinner(r) && fitsDiet(r, profile.diets)).sort((a, b) => taste(a) - taste(b) || a.title.localeCompare(b.title));
  }, [started, allRecipes, profile.diets]);
  const today = dayKey(new Date());
  const firstNight = profile.firstNight;
  return useMemo(
    () => ({ now: new Date(), nights: nightsPerWeek, maxMinutes, weekendsLonger, saved: dinners, cooked, planned, ours, picks, off, on, firstNight }),
    // `today`: the plan moves on when the date does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [today, nightsPerWeek, maxMinutes, weekendsLonger, dinners, cooked, planned, ours, picks, off, on, firstNight],
  );
}

/** The week Today and Your week show, and this calendar week (for the circles on Today). */
export function useWeek() {
  const input = usePlanInput();
  return useMemo(() => ({ ...shownWeek(input), thisWeek: weekPlan(input) }), [input]);
}

/** One day of this week or the next, what else that week cooks, and every dinner of ours that fits your diet. */
export function useDay(key: string) {
  const input = usePlanInput();
  return useMemo(() => {
    const here = weekPlan(input);
    const week = here.some((d) => dayKey(d.date) === key) ? here : weekPlan({ ...input, now: addDays(mondayOf(input.now), 7), before: datedOf(here) });
    const day = week.find((d) => dayKey(d.date) === key);
    const taken = new Set(week.filter((d) => dayKey(d.date) !== key).flatMap((d) => d.recipe?.id ?? d.cooked ?? []));
    return { day, taken, saved: input.saved };
  }, [input, key]);
}

/** Today and the six days after it, from the same plan. */
export function useComingDays() {
  const input = usePlanInput();
  return useMemo(() => {
    const from = dayKey(input.now);
    const to = dayKey(addDays(input.now, 6));
    const here = weekPlan(input);
    const next = weekPlan({ ...input, now: addDays(mondayOf(input.now), 7), before: datedOf(here) });
    return [...here, ...next].filter((d) => dayKey(d.date) >= from && dayKey(d.date) <= to);
  }, [input]);
}

/** The dinners of the next seven days, for the reminders. */
export function useComingDinners() {
  const days = useComingDays();
  return useMemo(() => days.filter((d) => d.recipe), [days]);
}

/** `shift`: "another idea" moves to the next one. */
export function useTonightPick(shift = 0) {
  const store = useStore();
  const { cooked } = store;
  const pantry = useDeferredValue(store.pantry);
  const { maxMinutes, weekendsLonger } = answersOf(store.profile);
  const { dinners } = useSavedDinners();
  const key = dayKey(new Date());
  const todayPlan = useWeek().thisWeek.find((d) => dayKey(d.date) === key);
  const today = todayPlan?.recipe;

  // A night off (one you chose, or just not one of your cooking nights): no idea is offered, the same as the week's circle says Off.
  const nightOff = store.profile.picks?.[key] === NIGHT_OFF || tonightOf(todayPlan) === 'off';
  const ideas: TonightPick[] = useMemo(() => {
    // You took tonight off: no idea is offered.
    if (nightOff) return [];
    const rest = fitting({ date: new Date(), maxMinutes, weekendsLonger, saved: dinners, cooked }).filter((r) => r.id !== today?.id);
    return [...(today ? [today] : []), ...rest].map((recipe) => ({ ...withMatch(recipe, pantry), fromPlan: recipe === today }));
  }, [nightOff, today, dinners, cooked, pantry, maxMinutes, weekendsLonger]);
  const tonight = ideas.length ? ideas[shift % ideas.length] : undefined;

  return { tonight, ideas };
}

function withMatch(recipe: Recipe, pantry: string[]): Pick {
  const m = pantryMatch(recipe, pantry);
  return { recipe, have: m.have, needed: m.needed };
}
