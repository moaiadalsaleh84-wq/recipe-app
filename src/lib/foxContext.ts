/**
 * What the fox knows right now (the FoxController's input): the time, the streak, whether tonight
 * counts, your longest streak and how long since you last cooked.
 */
import type { FoxContext } from '../components/mascot/controller';
import { useStats } from '../state/stats';
import { useStore } from '../state/store';
import { foxNameOf } from '../data/onboarding';
import type { LineVars } from '../components/mascot/lineBank';
import { longestStreak, streakInfo } from './progress';

const DAY = 86_400_000;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** Whole days between your last cooked dinner and today (0 = today), or undefined if never. */
export function daysSince(dates: string[], now: Date) {
  if (!dates.length) return undefined;
  const last = dates.reduce((a, b) => (a > b ? a : b));
  return Math.round((startOfDay(now) - startOfDay(new Date(last))) / DAY);
}

export function useFoxContext(now: Date = new Date()): FoxContext {
  const stats = useStats(now);
  const { cooked } = useStore();
  return {
    now,
    streak: stats.streak,
    todaySafe: stats.todaySafe,
    cookedToday: stats.cookedToday,
    best: longestStreak(stats.streakDates),
    daysAway: daysSince(
      cooked.map((c) => c.date),
      now,
    ),
  };
}

/**
 * What the fox remembers about you: your last dish, the one you loved most recently ("Loved it"),
 * days since you last cooked, your longest streak, and the streak that just broke (if one did).
 * Plus both your names. Feed it straight into foxLine().
 */
export function useFoxMemory(now: Date = new Date()): LineVars {
  const { cooked, getRecipe, profile } = useStore();
  const stats = useStats(now);
  const newest = [...cooked].sort((a, b) => b.date.localeCompare(a.date));
  const last = newest[0] ? getRecipe(newest[0].recipeId) : undefined;
  const loved = newest.find((c) => c.rating === 'amazing');
  const favorite = loved ? getRecipe(loved.recipeId) : undefined;
  const away = daysSince(
    cooked.map((c) => c.date),
    now,
  );
  // The streak as it stood on the last day you cooked: what broke, if today's streak is 0.
  const lost = stats.streak === 0 && newest[0] ? streakInfo(stats.streakDates, new Date(newest[0].date)).days : 0;
  return {
    fox: foxNameOf(profile),
    you: profile.name.trim().split(/\s+/)[0] || undefined,
    lastDish: last?.title,
    favorite: favorite?.title,
    days: away,
    best: longestStreak(stats.streakDates),
    streak: stats.streak,
    lost,
  };
}
