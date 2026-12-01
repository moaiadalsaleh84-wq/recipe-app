/**
 * The weekly recap ("You cooked 5 dinners. I'm emotional."): which week to show, and its numbers.
 * Shown once per week: from Sunday 6 pm for the week that's ending, otherwise for last week, and
 * only when you cooked at least once that week.
 */
import type { CookedEntry, Rating } from '../data/mock.ts';
import { XP, isoWeek, longestStreak, weekStart } from './progress.ts';

/** The week to recap now: this week from Sunday 6 pm, otherwise last week. Returns its Monday. */
export function recapWeek(now: Date = new Date()): Date {
  const thisMonday = weekStart(now);
  const sundayEvening = now.getDay() === 0 && now.getHours() >= 18;
  if (sundayEvening) return thisMonday;
  const last = new Date(thisMonday);
  last.setDate(last.getDate() - 7);
  return last;
}

const RATING_RANK: Record<Rating, number> = { amazing: 3, yum: 2, meh: 1 };

export type Recap = {
  key: string;
  monday: Date;
  sunday: Date;
  dinners: number;
  newRecipes: number;
  /** The longest run of days in a row with a dinner, inside this week. */
  bestRun: number;
  xp: number;
  top: { recipeId: string; rating?: Rating; times: number } | null;
};

/** The numbers for the week starting `monday`. */
export function recapFor(cooked: CookedEntry[], monday: Date, challengeClaimed: boolean): Recap {
  const start = monday.getTime();
  const end = start + 7 * 86400000;
  const inWeek = cooked.filter((c) => {
    const t = new Date(c.date).getTime();
    return t >= start && t < end;
  });
  const before = new Set(cooked.filter((c) => new Date(c.date).getTime() < start).map((c) => c.recipeId));
  const byRecipe = new Map<string, { times: number; rating?: Rating }>();
  for (const c of inWeek) {
    const cur = byRecipe.get(c.recipeId) ?? { times: 0 };
    cur.times += 1;
    if (c.rating && (!cur.rating || RATING_RANK[c.rating] > RATING_RANK[cur.rating])) cur.rating = c.rating;
    byRecipe.set(c.recipeId, cur);
  }
  // Top dish: the best rating, then the most cooked.
  const top = [...byRecipe.entries()].sort((a, b) => (RATING_RANK[b[1].rating ?? 'meh'] ?? 0) - (RATING_RANK[a[1].rating ?? 'meh'] ?? 0) || b[1].times - a[1].times)[0];
  const sunday = new Date(end - 86400000);
  return {
    key: isoWeek(monday).key,
    monday,
    sunday,
    dinners: inWeek.length,
    newRecipes: [...byRecipe.keys()].filter((id) => !before.has(id)).length,
    bestRun: longestStreak(inWeek.map((c) => c.date)),
    xp: inWeek.length * XP.cooked + (challengeClaimed ? XP.challenge : 0),
    top: top ? { recipeId: top[0], ...top[1] } : null,
  };
}

/** "23–29 Nov" (or "28 Dec – 3 Jan" across months). */
export function weekRange(monday: Date, sunday: Date) {
  const m = (d: Date) => d.toLocaleString('en-GB', { month: 'short' });
  return monday.getMonth() === sunday.getMonth() ? `${monday.getDate()}–${sunday.getDate()} ${m(sunday)}` : `${monday.getDate()} ${m(monday)} – ${sunday.getDate()} ${m(sunday)}`;
}
