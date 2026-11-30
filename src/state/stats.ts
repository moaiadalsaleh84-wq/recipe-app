/**
 * The numbers every screen shows, worked out in ONE place so they always agree: streak, freezes,
 * XP, level, the weekly challenge and today's status. Read them with `useStats()`.
 *
 * - A day counts for the streak when you cooked a dinner OR logged leftovers. A freeze keeps the
 *   streak alive without adding a day (see lib/progress streakInfo).
 * - The weekly challenge counts days you cooked (not leftovers), Monday to Sunday.
 */
import { useEffect, useMemo, useState } from 'react';
import { challengeProgress, freezesLeft, isoWeek, levelFor, streakInfo, xpFor, type ProgressInput } from '../lib/progress';
import { useStoreSelector } from './store';

const sameDay = (iso: string, now: Date) => new Date(iso).toDateString() === now.toDateString();

/** The current time, updated every `ms` (default a minute), so "evening" states switch on time. */
export function useNow(ms = 60_000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

/** Pure version, for tests and press handlers. */
export function statsFor(p: Omit<ProgressInput, 'streak'> & { leftovers: { date: string }[]; freezes: string[] }, now: Date = new Date()) {
  const cookedDates = p.cooked.map((c) => c.date);
  const streakDates = [...cookedDates, ...p.leftovers.map((l) => l.date)];
  const info = streakInfo(streakDates, now, p.freezes);
  const streak = info.days;
  const xp = xpFor({ ...p, streak });
  const level = levelFor(xp);
  const { week, key: weekKey } = isoWeek(now);
  const challenge = challengeProgress(cookedDates, now);
  const cookedToday = cookedDates.some((d) => sameDay(d, now));
  const leftoversToday = p.leftovers.some((l) => sameDay(l.date, now));
  const frozenToday = p.freezes.some((d) => sameDay(d, now));
  return {
    streak,
    /** Days bridged by a freeze (yours or automatic). */
    frozen: info.frozen,
    freezesLeft: freezesLeft(streakDates, p.freezes, now),
    xp,
    level,
    week,
    weekKey,
    challenge,
    challengeClaimed: !!p.fun.challenges?.includes(weekKey),
    /** Meals finished in Cook Mode, ever. */
    mealsCooked: p.cooked.length,
    cookedToday,
    leftoversToday,
    frozenToday,
    /** Today already counts for the streak (cooked, leftovers or a freeze). */
    todaySafe: cookedToday || leftoversToday || frozenToday,
    /** Every day that counts for the streak (cooked or leftovers), as ISO dates. */
    streakDates,
  };
}

export type Stats = ReturnType<typeof statsFor>;

export function useStats(now: Date = new Date()): Stats {
  const cooked = useStoreSelector((s) => s.cooked);
  const leftovers = useStoreSelector((s) => s.leftovers);
  const freezes = useStoreSelector((s) => s.freezes);
  const customRecipes = useStoreSelector((s) => s.customRecipes);
  const plan = useStoreSelector((s) => s.plan);
  const favorites = useStoreSelector((s) => s.favorites);
  const fun = useStoreSelector((s) => s.fun);
  const day = now.toDateString();
  return useMemo(
    () => statsFor({ cooked, leftovers, freezes, customRecipes, plan, favorites, fun }, now),
    // `now` only matters per day (and the caller passes a fresh one when it needs the time).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cooked, leftovers, freezes, customRecipes, plan, favorites, fun, day],
  );
}
