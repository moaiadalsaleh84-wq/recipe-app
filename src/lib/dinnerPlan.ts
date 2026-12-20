/**
 * Today's week: the dinners you accepted as your plan, and on other cooking nights your own saved recipes, on as many
 * nights as you said, inside your weeknight time. Nothing is filled in that you didn't accept or save. Plain functions, unit-tested in Node.
 */
import type { Recipe } from '../data/mock';
// The .ts endings let the unit tests (plain Node) load these files too.
import { addDays, dayKey, NIGHTS } from './firstWeek.ts';

/** Monday of the week `now` is in, at noon. */
export const mondayOf = (now: Date) => addDays(now, -((now.getDay() + 6) % 7));

/** A saved dish that can be dinner: never a snack, breakfast, dessert or lunch. */
export const isDinner = (r: Recipe) => r.category === 'Dinner';

export type PlanDay = { date: Date; cooking: boolean; recipe?: Recipe; /** What was cooked that day. */ cooked?: string };

type Input = {
  now: Date;
  nights: number;
  /** 60 means an hour or more: no limit. */
  maxMinutes: number;
  weekendsLonger: boolean;
  /** Your saved dinners that fit your diet, best first. */
  saved: Recipe[];
  cooked: { recipeId: string; date: string }[];
  /** Date (YYYY-MM-DD) → the dinner you accepted for it. */
  planned?: Record<string, Recipe>;
};

/** Saved dinners short enough for that day, ones you never cooked first. */
export function fitting({ date, maxMinutes, weekendsLonger, saved, cooked }: Omit<Input, 'now' | 'nights'> & { date: Date }) {
  const weekend = date.getDay() === 0 || date.getDay() === 6;
  const max = maxMinutes >= 60 || (weekend && weekendsLonger) ? Infinity : maxMinutes;
  const done = new Set(cooked.map((c) => c.recipeId));
  return saved.filter((r) => r.minutes <= max).sort((a, b) => Number(done.has(a.id)) - Number(done.has(b.id)));
}

/** Monday to Sunday of this week. Days from today on get a dinner on cooking nights. */
export function weekPlan(input: Input): PlanDay[] {
  const { now, nights, cooked, planned = {} } = input;
  const cooking = NIGHTS[Math.min(7, Math.max(1, Math.round(nights)))];
  const monday = mondayOf(now);
  const today = dayKey(now);
  // Cooked this week already: not planned again.
  const used = new Set(cooked.filter((c) => dayKey(new Date(c.date)) >= dayKey(monday)).map((c) => c.recipeId));
  for (const [key, r] of Object.entries(planned)) if (key >= today) used.add(r.id);
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(monday, i);
    const key = dayKey(date);
    const done = cooked.find((c) => dayKey(new Date(c.date)) === key)?.recipeId;
    const day: PlanDay = { date, cooking: cooking.includes(i), cooked: done };
    if (planned[key] && !done && key >= today) {
      day.cooking = true;
      day.recipe = planned[key];
    } else if (day.cooking && !done && key >= today) {
      day.recipe = fitting({ ...input, date }).find((r) => !used.has(r.id));
      if (day.recipe) used.add(day.recipe.id);
    }
    return day;
  });
}

/** Weeks (Monday to Sunday) with at least one dinner cooked, without a gap, up to this week or the last one. */
export function weeksInRow(dates: string[], now: Date) {
  const weeks = new Set(dates.map((d) => dayKey(mondayOf(new Date(d)))));
  const thisWeek = weeks.has(dayKey(mondayOf(now)));
  let at = mondayOf(now);
  if (!thisWeek) at = addDays(at, -7);
  let count = 0;
  for (; weeks.has(dayKey(at)); at = addDays(at, -7)) count += 1;
  return { count, thisWeek };
}

/** The dinners of the next seven days, today included, across the two weeks they fall in. */
export function comingDinners(input: Input) {
  const monday = addDays(mondayOf(input.now), 7);
  const today = dayKey(input.now);
  const last = dayKey(addDays(input.now, 7));
  return [...weekPlan(input), ...weekPlan({ ...input, now: monday }).filter((d) => dayKey(d.date) >= dayKey(monday))].filter((d) => d.recipe && dayKey(d.date) >= today && dayKey(d.date) <= last);
}
