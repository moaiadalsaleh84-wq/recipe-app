/**
 * The first week shown on onboarding 23: starting tonight, on the nights they will cook (as many as they asked for,
 * tonight first and then on the same weekdays as Your week), each with a real recipe that fits their diet and time. Plain functions, unit-tested in Node.
 */
import type { Recipe } from '../data/mock';
import type { Goal } from '../data/onboarding';
// The .ts endings let the unit tests (plain Node) load these files too.
import { appetite } from '../data/appetite.ts';
import { rankPicks } from './onboardingPicks.ts';

export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
/** "Monday 21 Dec" */
export const longDate = (d: Date) => `${DAY_LONG[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
/** "Thu 24 Dec" */
export const shortDate = (d: Date) => `${DAY_NAMES[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;

/** Which nights (0 = Monday) are cooking nights. */
export const NIGHTS: Record<number, number[]> = { 1: [0], 2: [0, 2], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5, 6] };

/**
 * The seven days from the first night: which are cooking nights. Tonight, then their usual weekdays until they have as
 * many as they asked for (starting on a Monday, that is simply their usual week).
 */
export function openingNights(start: Date, nights: number) {
  const count = Math.min(7, Math.max(1, Math.round(nights)));
  let left = count - 1;
  return Array.from({ length: 7 }, (_, i) => {
    if (i === 0) return true;
    if (left <= 0 || !NIGHTS[count].includes((addDays(start, i).getDay() + 6) % 7)) return false;
    left -= 1;
    return true;
  });
}

export type WeekDay = { date: Date; cooking: boolean; weekend: boolean; recipe?: Recipe };

export function firstWeek({
  now,
  nights,
  maxMinutes,
  weekendsLonger,
  recipes,
  pantry = [],
  diets,
  goal,
}: {
  now: Date;
  nights: number;
  /** 60 means an hour or more: no limit. */
  maxMinutes: number;
  weekendsLonger: boolean;
  recipes: Recipe[];
  pantry?: string[];
  diets: readonly string[];
  goal?: readonly Goal[];
}): WeekDay[] {
  const limit = maxMinutes >= 60 ? Infinity : maxMinutes;
  const ranked = rankPicks({ recipes, pantry, diets, goal, maxMinutes: Infinity }).map((p) => p.recipe).filter((r) => r.category === 'Dinner');
  // Night one is the most mouth-watering dish that fits.
  const tasty = appetite.flatMap((id) => ranked.filter((r) => r.id === id));
  const used = new Set<string>();
  const opening = openingNights(now, nights);
  const days = opening.map((cooking, i) => {
    const date = addDays(now, i);
    return { date, cooking, weekend: date.getDay() === 0 || date.getDay() === 6 };
  });
  // Five rows, or all seven when they cook on the last two.
  const shown = days.slice(0, days.slice(5).some((d) => d.cooking) ? 7 : 5);
  return shown.map(({ date, cooking: cooks, weekend }) => {
    // Saturday and Sunday only (Friday is a weeknight: "up to 45 min" means Friday too).
    if (!cooks) return { date, cooking: false, weekend };
    const max = weekend && weekendsLonger ? Infinity : limit;
    const fits = (r: Recipe) => !used.has(r.id) && r.minutes <= max;
    const recipe = (used.size === 0 ? tasty.find(fits) : undefined) ?? ranked.find(fits);
    if (recipe) used.add(recipe.id);
    return { date, cooking: true, weekend, recipe };
  });
}

/** Your accepted week again, after you changed an answer: days from today on are picked anew, past ones stay. */
export function replan(accepted: { date: string; recipeId: string }[], answers: Omit<Parameters<typeof firstWeek>[0], 'now'>, now: Date, firstNight = accepted[0]?.date) {
  const today = dayKey(now);
  if (!accepted.some((d) => d.date >= today)) return accepted;
  // From the day that week started, so the same week comes out.
  const [y, m, d] = firstNight.split('-').map(Number);
  const next = firstWeek({ ...answers, now: new Date(y, m - 1, d, 12) }).flatMap((x) => (x.recipe && dayKey(x.date) >= today ? [{ date: dayKey(x.date), recipeId: x.recipe.id }] : []));
  return next.length ? [...accepted.filter((x) => x.date < today), ...next] : accepted;
}
