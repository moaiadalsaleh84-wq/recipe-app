/** What the fox remembers about you, for his lines in celebrations. */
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
  // Days since you last showed up (a dinner or leftovers), like the streak counts them.
  const away = daysSince(stats.streakDates, now);
  const lastDay = stats.streakDates.length ? stats.streakDates.reduce((a, b) => (a > b ? a : b)) : null;
  // The streak as it stood on the last day that counted: what broke, if today's streak is 0.
  const lost = stats.streak === 0 && lastDay ? streakInfo(stats.streakDates, new Date(lastDay)).days : 0;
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
