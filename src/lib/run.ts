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
  /** This week already counts (a dinner, or this week's pass). */
  thisWeek: boolean;
  /** This week's pass is used and no dinner was cooked yet. */
  passed: boolean;
  /** Pass weeks the run is holding across. */
  held: number;
  /** "Life happens" can be used now: a run to protect, nothing cooked this week, the pass not used yet. */
  canPass: boolean;
};

export function runOf(dates: readonly string[], passes: readonly string[], now: Date): Run {
  const cookedWeeks = new Set(dates.map((d) => weekKeyOf(new Date(d))));
  const passWeeks = new Set(passes);
  const here = weekKeyOf(now);
  const cookedNow = cookedWeeks.has(here);
  const passed = passWeeks.has(here) && !cookedNow;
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
  // A run to protect: last week counted (cooked or passed).
  const lastWeek = dayKey(addDays(monday(now), -7));
  const canPass = !cookedNow && !passed && kept(lastWeek);
  return { count, thisWeek, passed, held, canPass };
}

/** The passes with this week's added (or taken away). Other weeks' stay as they are; old ones beyond 12 weeks are dropped. */
export function withPass(passes: readonly string[], week: string, on: boolean, now: Date): string[] {
  const oldest = dayKey(addDays(monday(now), -7 * 12));
  const rest = passes.filter((w) => w !== week && w >= oldest);
  return on ? [...rest, week] : rest;
}
