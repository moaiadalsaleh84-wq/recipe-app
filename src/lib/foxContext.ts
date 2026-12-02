/**
 * What the fox knows right now (the FoxController's input): the time, the streak, whether tonight
 * counts, your longest streak and how long since you last cooked.
 */
import type { FoxContext } from '../components/mascot/controller';
import { useStats } from '../state/stats';
import { useStore } from '../state/store';
import { longestStreak } from './progress';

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
