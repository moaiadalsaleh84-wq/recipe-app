/**
 * Weeks in a row, with "Life happens": one pass for a week. A week (Monday to Sunday) with a dinner cooked counts;
 * a week where you use its pass keeps the run going but adds nothing to it (the count is only weeks you really cooked).
 * One pass per week, and only to protect a run you already have. Cook that week after all and the dinner counts.
 */
import { addDays, dayKey } from './firstWeek.ts';

/** Monday of the week of `d` (local time). */
const monday = (d: Date) => addDays(new Date(d.getFullYear(), d.getMonth(), d.getDate()), -((d.getDay() + 6) % 7));
export const weekKeyOf = (d: Date) => dayKey(monday(d));

export type Run = {
  /** Weeks in a row in which you really cooked. */
  count: number;
  /** This week already counts (a dinner, or a pass that holds the run). */
  thisWeek: boolean;
  /** Pass weeks the run is holding across. */
  held: number;
};

export function runOf(dates: readonly string[], passes: readonly string[], now: Date): Run {
  const cookedWeeks = new Set(dates.map((d) => weekKeyOf(new Date(d))));
  const passWeeks = new Set(passes);
  const here = weekKeyOf(now);
  const kept = (w: string) => cookedWeeks.has(w) || passWeeks.has(w);
  const thisWeek = kept(here);
  let at = monday(now);
  if (!thisWeek) at = addDays(at, -7);
  let count = 0;
  let held = 0;
  for (; kept(dayKey(at)); at = addDays(at, -7)) {
    if (cookedWeeks.has(dayKey(at))) count += 1;
    else held += 1;
  }
  return { count, thisWeek, held };
}

/**
 * "Life happens", automatic: when a week has just ended with no dinner cooked and the week before it counted (a run
 * to protect), that week gets the pass, so the run goes on. At most once a week and never two weeks in a row (the week
 * before must be a real one, not a pass). Only ever the week that just ended: nothing is changed in older history.
 * Returns that week (its Monday) when the pass should be used now, else null.
 */
export function autoPass(dates: readonly string[], passes: readonly string[], now: Date): string | null {
  const cookedWeeks = new Set(dates.map((d) => weekKeyOf(new Date(d))));
  const last = dayKey(addDays(monday(now), -7));
  const before = dayKey(addDays(monday(now), -14));
  if (cookedWeeks.has(last) || passes.includes(last)) return null;
  return cookedWeeks.has(before) ? last : null;
}

/** The passes with a week added; old ones beyond 12 weeks are dropped. */
export function addPass(passes: readonly string[], week: string, now: Date): string[] {
  const oldest = dayKey(addDays(monday(now), -7 * 12));
  return [...passes.filter((w) => w !== week && w >= oldest), week];
}
