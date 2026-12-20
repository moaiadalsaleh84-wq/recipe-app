/**
 * The first week shown on onboarding 23: starting next Monday, as many cooking nights as they asked for,
 * each with a real recipe that fits their diet and time. Plain functions, unit-tested in Node.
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
/** The Monday after today: on a Monday, the one a week later. */
export const nextMonday = (now: Date) => addDays(now, ((8 - now.getDay()) % 7) || 7);
/** "Monday 21 Dec" */
export const longDate = (d: Date) => `${DAY_LONG[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
/** "Thu 24 Dec" */
export const shortDate = (d: Date) => `${DAY_NAMES[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;

/** Which nights (0 = Monday) are cooking nights. */
export const NIGHTS: Record<number, number[]> = { 1: [0], 2: [0, 2], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5, 6] };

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
  const cooking = NIGHTS[Math.min(7, Math.max(1, Math.round(nights)))];
  const monday = nextMonday(now);
  const used = new Set<string>();
  // Monday to Friday, or the whole week when they cook on the weekend.
  return Array.from({ length: cooking.some((n) => n > 4) ? 7 : 5 }, (_, i) => {
    const date = addDays(monday, i);
    // Saturday and Sunday only (Friday is a weeknight: "up to 45 min" means Friday too).
    const weekend = i >= 5;
    if (!cooking.includes(i)) return { date, cooking: false, weekend };
    const max = weekend && weekendsLonger ? Infinity : limit;
    const fits = (r: Recipe) => !used.has(r.id) && r.minutes <= max;
    const recipe = (i === cooking[0] ? tasty.find(fits) : undefined) ?? ranked.find(fits);
    if (recipe) used.add(recipe.id);
    return { date, cooking: true, weekend, recipe };
  });
}

/** Your accepted week again, after you changed an answer: days from today on are picked anew, past ones stay. */
export function replan(accepted: { date: string; recipeId: string }[], answers: Omit<Parameters<typeof firstWeek>[0], 'now'>, now: Date) {
  const today = dayKey(now);
  if (!accepted.some((d) => d.date >= today)) return accepted;
  const [y, m, d] = accepted[0].date.split('-').map(Number);
  const start = new Date(y, m - 1, d, 12);
  // The day before that week's Monday, so the same week comes out.
  const before = addDays(start, -((start.getDay() + 6) % 7) - 1);
  const next = firstWeek({ ...answers, now: before }).flatMap((x) => (x.recipe && dayKey(x.date) >= today ? [{ date: dayKey(x.date), recipeId: x.recipe.id }] : []));
  return next.length ? [...accepted.filter((x) => x.date < today), ...next] : accepted;
}
