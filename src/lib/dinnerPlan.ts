/**
 * The one plan: Monday to Sunday, on as many nights as you said, every cooking night with a dinner and no dish twice
 * in a week. For each night: the dinner you accepted for that date, else one you saved, else one from your first
 * week, else one of ours; always inside your diet. Today, Your week and the reminders all read this. It depends on
 * the dates, never on the time of day, so it doesn't shuffle as the week goes by. Plain functions, tested in Node.
 */
import type { Recipe } from '../data/mock';
// The .ts endings let the unit tests (plain Node) load these files too.
import { addDays, dayKey, NIGHTS, openingNights } from './firstWeek.ts';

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
  /** Our own dinners that fit your diet, best first: they fill what's left. Empty until you have a week or a save. */
  ours?: Recipe[];
  /** Date → a dinner you put there yourself ("Add to plan"). It wins, also on a night off. */
  picks?: Record<string, Recipe>;
  /** Dates you made a night off. */
  off?: ReadonlySet<string>;
  /** Dates you made a cooking night without naming a dish. */
  on?: ReadonlySet<string>;
  /** The night your first week started (YYYY-MM-DD). */
  firstNight?: string;
  /** The dinners of the days just before this week (the last week's plan), so a dish isn't repeated across the Sunday–Monday line. */
  before?: { date: Date; recipeId: string }[];
};

/** Which dish is on which day, in a plan (what was cooked, or what is planned). */
export const datedOf = (days: PlanDay[]) => days.flatMap((d) => (d.recipe?.id ?? d.cooked ? [{ date: d.date, recipeId: (d.recipe?.id ?? d.cooked)! }] : []));

const dayNumber = (d: Date) => Math.round(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86_400_000);

export const maxFor = (date: Date, maxMinutes: number, weekendsLonger: boolean) => (maxMinutes >= 60 || ((date.getDay() === 0 || date.getDay() === 6) && weekendsLonger) ? Infinity : maxMinutes);

/** Saved dinners short enough for that day, ones you never cooked first. */
export function fitting({ date, maxMinutes, weekendsLonger, saved, cooked }: Pick<Input, 'maxMinutes' | 'weekendsLonger' | 'saved' | 'cooked'> & { date: Date }) {
  const done = new Set(cooked.map((c) => c.recipeId));
  return saved.filter((r) => r.minutes <= maxFor(date, maxMinutes, weekendsLonger)).sort((a, b) => Number(done.has(a.id)) - Number(done.has(b.id)));
}

/** Monday to Sunday of the week `now` is in. */
export function weekPlan(input: Input): PlanDay[] {
  const { now, nights, maxMinutes, weekendsLonger, saved, cooked, ours = [], picks = {} } = input;
  const cooking = NIGHTS[Math.min(7, Math.max(1, Math.round(nights)))];
  const monday = mondayOf(now);
  const dates = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const planned = input.planned ?? {};
  const first = input.firstNight ? new Date(`${input.firstNight}T12:00:00`) : undefined;
  const opening = first && openingNights(first, nights);
  // What's already taken this week: cooked, put there by you, or accepted for one of its nights.
  const eaten = dates.map((date) => cooked.find((c) => dayKey(new Date(c.date)) === dayKey(date))?.recipeId);
  const used = new Set<string>(eaten.filter((id) => id !== undefined));
  dates.forEach((date, i) => {
    const mine = picks[dayKey(date)];
    if (mine && !eaten[i]) used.add(mine.id);
  });
  const days: PlanDay[] = dates.map((date, i) => {
    const key = dayKey(date);
    const done = eaten[i];
    // Your first seven days start on the night you joined, whatever the weekday; after that, your usual weekdays.
    const usual = first && key >= input.firstNight! && key <= dayKey(addDays(first, 6)) ? opening![dayNumber(date) - dayNumber(first)] : cooking.includes(i);
    const night = !input.off?.has(key) && (usual || !!picks[key] || !!input.on?.has(key));
    // Accepted for this night but cooked or picked for another: something else takes its place.
    const accepted = planned[key] && !used.has(planned[key].id) ? planned[key] : undefined;
    const recipe = night && !done ? (picks[key] ?? accepted) : undefined;
    if (recipe) used.add(recipe.id);
    return { date, cooking: night, cooked: done, recipe };
  });
  const firstWeek = Object.values(input.planned ?? {});
  const open = days.filter((d) => d.cooking && !d.cooked && !d.recipe);
  const free = (r: Recipe) => !used.has(r.id);
  // Every dish with its day, as far as it is known: cooked ever, the days before this week, and this week as it fills.
  const dated = [...cooked.map((c) => ({ date: new Date(c.date), recipeId: c.recipeId })), ...(input.before ?? []), ...datedOf(days)];
  /** Not within `gap` days of the same dish (before or after). */
  const apart = (day: PlanDay, gap: number) => (r: Recipe) => dated.every((x) => x.recipeId !== r.id || Math.abs(dayNumber(x.date) - dayNumber(day.date)) > gap);
  const take = (day: PlanDay, r: Recipe | undefined) => {
    if (r) {
      used.add(r.id);
      dated.push({ date: day.date, recipeId: r.id });
    }
    day.recipe = r;
  };
  // Every night that something fits first, so a long dish still waits for the weekend. A dish is never repeated within
  // 3 days; if that leaves nothing, at least never on the next day.
  for (const day of open) {
    const pick = (gap: number) => {
      const ok = apart(day, gap);
      const fits = (r: Recipe) => free(r) && ok(r) && r.minutes <= maxFor(day.date, maxMinutes, weekendsLonger);
      return fitting({ date: day.date, maxMinutes, weekendsLonger, saved, cooked }).find((r) => free(r) && ok(r)) ?? firstWeek.find(fits) ?? ours.find(fits);
    };
    take(day, pick(3) ?? pick(1));
  }
  // Nothing left that is quick enough: the quickest of the rest, rather than an empty night.
  for (const day of open) {
    if (day.recipe) continue;
    const rest = [...saved, ...ours].filter(free).sort((a, b) => a.minutes - b.minutes);
    take(day, rest.find(apart(day, 3)) ?? rest.find(apart(day, 1)));
  }
  return days;
}

/** The week to show: this one, or the next once this one has no dinner left from today on. */
export function shownWeek(input: Input) {
  const today = dayKey(input.now);
  const days = weekPlan(input);
  if (days.some((d) => dayKey(d.date) >= today && (d.cooking || d.cooked || input.off?.has(dayKey(d.date))))) return { days, next: false };
  return { days: weekPlan({ ...input, now: addDays(mondayOf(input.now), 7), before: datedOf(days) }), next: true };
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

/**
 * What Today shows of that week: the day at the top (today, or the next planned one when there is nothing for today,
 * not even a saved `idea`) and the other days for the row under it.
 */
export function splitWeek(days: PlanDay[], now: Date, idea: boolean) {
  const today = dayKey(now);
  const mine = days.find((d) => dayKey(d.date) === today);
  const top = mine && (mine.recipe || mine.cooked || idea) ? mine : idea ? undefined : days.find((d) => d.recipe && dayKey(d.date) > today);
  return { top, rest: days.filter((d) => d !== top) };
}
