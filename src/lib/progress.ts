/**
 * Chef levels and badges. XP is derived from what you've actually done, so it can
 * never drift or double-count: cook a meal, add a recipe, finish a list, earn a badge.
 */
import type { IconName } from '../components/Icon';
import { MASCOT_ON } from '../components/mascot/config.ts';
import type { CookedEntry, Recipe, WeekPlan } from '../data/mock';

export const XP = { cooked: 50, ownRecipe: 30, imported: 5, importsPerDay: 3, listDone: 20, badge: 25, pet: 2, petCap: 25, challenge: 100 } as const;

export const LEVELS = [
  // A young fox is a kit: the first title fits our fox.
  { at: 0, title: 'Kitchen Kit' },
  { at: 100, title: 'Prep Cook' },
  // Added in the redesign so the numbers match the owner's screens (Line Cook = Level 4, Sous Chef =
  // Level 5). The XP needed for every other title is unchanged.
  { at: 175, title: 'Home Cook' },
  { at: 250, title: 'Line Cook' },
  { at: 500, title: 'Sous Chef' },
  { at: 900, title: 'Head Chef' },
  { at: 1400, title: 'Master Chef' },
  { at: 2100, title: 'Legendary Chef' },
];

export type ProgressInput = {
  cooked: CookedEntry[];
  customRecipes: Recipe[];
  plan: WeekPlan;
  favorites: string[];
  fun: { pets: number; listsDone: number; badges: string[]; bonusXp?: number; /** Weekly challenges claimed (week keys, e.g. "2026-W48"). */ challenges?: string[] };
  streak: number;
};

export type Badge = {
  id: string;
  title: string;
  hint: string;
  icon: IconName;
  /** How far along: [done so far, needed]. Earned when done reaches needed. */
  count: (p: ProgressInput) => readonly [number, number];
  earned: (p: ProgressInput) => boolean;
};

const badge = (id: string, title: string, hint: string, icon: IconName, count: Badge['count']): Badge => ({
  id,
  title,
  hint,
  icon,
  count,
  earned: (p) => {
    const [done, needed] = count(p);
    return done >= needed;
  },
});

export const BADGES: Badge[] = [
  badge('first-dish', 'First Dish', 'Cook your first meal in Cook Mode', 'pot', (p) => [p.cooked.length, 1]),
  badge('on-a-roll', 'On a Roll', 'Cook 3 days in a row', 'flame', (p) => [p.streak, 3]),
  badge('ten-club', 'Ten Meal Club', 'Cook 10 meals', 'crown', (p) => [p.cooked.length, 10]),
  badge('fifty-club', '50 Meals', 'Cook 50 meals', 'star', (p) => [p.cooked.length, 50]),
  badge('explorer', 'Explorer', 'Cook 5 different recipes', 'shuffle', (p) => [new Set(p.cooked.map((c) => c.recipeId)).size, 5]),
  // Only recipes you wrote yourself: imported ones don't count (older saved recipes have no origin: written).
  badge('writer', 'Recipe Writer', 'Add a recipe of your own', 'edit', (p) => [p.customRecipes.filter((r) => r.origin !== 'import').length, 1]),
  badge('planner', 'Week Planner', 'Plan 7 meals in one week', 'calendar', (p) => [Object.values(p.plan).reduce((n, d) => n + Object.keys(d).length, 0), 7]),
  badge('shopper', 'Shopping Champ', 'Tick off a whole grocery list', 'cart', (p) => [p.fun.listsDone, 1]),
  badge('collector', 'Collector', 'Save 5 favorite recipes', 'heartFill', (p) => [p.favorites.length, 5]),
  // Finish a weekly challenge ("Cook 5 dinners") and claim it.
  badge('weeknight-hero', 'Weeknight Hero', 'Finish a weekly challenge', 'trophy', (p) => [p.fun.challenges?.length ?? 0, 1]),
  // Needs the mascot on screen to pet; hidden while the mascot is switched off.
  ...(MASCOT_ON ? [badge('best-friends', 'Best Friends', 'Pet Biscuit 10 times', 'paw', (p) => [p.fun.pets, 10])] : []),
];

/**
* The badge to aim for next: "First Dish" until you've cooked, then the unearned one you're
 * closest to.
 */
export function nextBadge(p: ProgressInput, earnedIds: string[]) {
  // The first badge is always about cooking: nothing else comes before "First Dish".
  const first = BADGES[0];
  if (!earnedIds.includes(first.id) && !first.earned(p)) {
    const [done, needed] = first.count(p);
    return { badge: first, done, needed };
  }
  let best: { badge: Badge; done: number; needed: number } | null = null;
  for (const b of BADGES) {
    if (earnedIds.includes(b.id)) continue;
    const [done, needed] = b.count(p);
    if (done >= needed) continue;
    if (!best || done / needed > best.done / best.needed) best = { badge: b, done, needed };
  }
  return best;
}

/** When a saved recipe was added: its addedAt, or the time in its id ("my-<base36 time>-xxxx"). */
export function addedTime(r: { id: string; addedAt?: string }): number | null {
  if (r.addedAt) return Date.parse(r.addedAt);
  const m = r.id.match(/^my-([0-9a-z]+)-/);
  const t = m ? parseInt(m[1], 36) : NaN;
  return Number.isFinite(t) && t > 1e12 ? t : null;
}

/** Imports earn 5 XP each, for at most 3 imports a (local) day; a recipe you write earns 30. */
export function recipeXp(recipes: { id: string; origin?: string; addedAt?: string }[]) {
  const perDay = new Map<string, number>();
  let xp = 0;
  for (const r of recipes) {
    if (r.origin !== 'import') {
      xp += XP.ownRecipe;
      continue;
    }
    const t = addedTime(r);
    const d = t === null ? 'unknown' : new Date(t);
    const day = typeof d === 'string' ? d : `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    const n = perDay.get(day) ?? 0;
    if (n < XP.importsPerDay) xp += XP.imported;
    perDay.set(day, n + 1);
  }
  return xp;
}

export function xpFor(p: ProgressInput) {
  return (
    p.cooked.length * XP.cooked +
    recipeXp(p.customRecipes) +
    p.fun.listsDone * XP.listDone +
    p.fun.badges.length * XP.badge +
    Math.min(p.fun.pets, XP.petCap) * XP.pet +
    // Lucky-pan bonuses from cooking.
    (p.fun.bonusXp ?? 0) +
    // Weekly challenges you claimed ("Cook 5 dinners").
    (p.fun.challenges?.length ?? 0) * XP.challenge
  );
}

export function levelFor(xp: number) {
  let i = 0;
  while (i + 1 < LEVELS.length && xp >= LEVELS[i + 1].at) i++;
  const cur = LEVELS[i];
  const next = LEVELS[i + 1];
  return {
    level: i + 1,
    title: cur.title,
    next: next ?? null,
    /** 0..1 progress to the next level (1 at max level). */
    progress: next ? (xp - cur.at) / (next.at - cur.at) : 1,
    toNext: next ? next.at - xp : 0,
  };
}

const dayKey = (d: Date) => d.toDateString();
/**
 * Days in a row with at least one meal finished in Cook Mode, in local time. The streak runs up to
 * today or yesterday: it isn't broken until today ends without a cook.
 *
 * Streak Freeze (the "Chef's Pass"): one single missed day is forgiven, at most once a week, so one
 * off-day never wipes out a streak. Two missed days in a row still end it. Frozen days don't count
 * as cooked days. Nothing to buy or switch on. `now` is for tests.
 */
export function streakInfo(dates: string[], now: Date = new Date(), freezes: string[] = []): { days: number; frozen: string[] } {
  const days = new Set(dates.map((d) => dayKey(new Date(d))));
  // Days you used a freeze on yourself ("Night out? Use a freeze"): they keep the streak alive but
  // don't add a day.
  const used = new Set(freezes.map((d) => dayKey(new Date(d))));
  const cursor = new Date(now);
  if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  // A freeze used today keeps yesterday's streak, so start from yesterday.
  if (used.has(dayKey(now)) && !days.has(dayKey(now))) cursor.setTime(new Date(now).setDate(now.getDate() - 1));
  let n = 0;
  const frozen: string[] = [];
  // Days walked back since the last freeze (a freeze is allowed again after 7).
  let sinceFreeze = Infinity;
  for (;;) {
    if (days.has(dayKey(cursor))) {
      n += 1;
      sinceFreeze += 1;
      cursor.setDate(cursor.getDate() - 1);
      continue;
    }
    if (used.has(dayKey(cursor))) {
      frozen.push(cursor.toISOString());
      sinceFreeze = 0;
      cursor.setDate(cursor.getDate() - 1);
      continue;
    }
    const before = new Date(cursor);
    before.setDate(before.getDate() - 1);
    if (sinceFreeze < 7 || !days.has(dayKey(before))) break;
    frozen.push(cursor.toISOString());
    sinceFreeze = 0;
    cursor.setDate(cursor.getDate() - 1);
  }
  return { days: n, frozen };
}

/** The streak in days (see streakInfo for the Streak Freeze). */
export const streakOf = (dates: string[], now: Date = new Date(), freezes: string[] = []) => streakInfo(dates, now, freezes).days;

/**
 * Streak freezes ready to use: 1, unless one was used (by you, or automatically for a missed day)
 * in the last 7 days. One a week, nothing to buy.
 */
export function freezesLeft(dates: string[], freezes: string[] = [], now: Date = new Date()): number {
  const weekAgo = new Date(now);
  weekAgo.setDate(weekAgo.getDate() - 7);
  const recent = (d: string) => new Date(d) > weekAgo && new Date(d) <= now;
  if (freezes.some(recent)) return 0;
  return streakInfo(dates, now, freezes).frozen.some(recent) ? 0 : 1;
}

/** Monday 00:00 (local) of the week `now` is in. */
export function weekStart(now: Date = new Date()): Date {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

/** ISO week number (1–53) and its key, e.g. { week: 48, key: "2026-W48" }. */
export function isoWeek(now: Date = new Date()): { week: number; key: string } {
  const d = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return { week, key: `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}` };
}

/** The weekly challenge: cook dinner on 5 different days this week (Monday to Sunday). */
export const CHALLENGE_GOAL = 5;
export function challengeProgress(dates: string[], now: Date = new Date()): { done: number; goal: number; complete: boolean } {
  const start = weekStart(now).getTime();
  const end = start + 7 * 86400000;
  const days = new Set(dates.filter((d) => {
    const t = new Date(d).getTime();
    return t >= start && t < end;
  }).map((d) => dayKey(new Date(d))));
  const done = Math.min(days.size, CHALLENGE_GOAL);
  return { done, goal: CHALLENGE_GOAL, complete: done >= CHALLENGE_GOAL };
}

/** The longest run of days in a row with a cooked dinner or leftovers, ever (freezes not counted). */
export function longestStreak(dates: string[]): number {
  const days = [...new Set(dates.map((d) => {
    const x = new Date(d);
    return new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  }))].sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  let prev = NaN;
  for (const t of days) {
    // Next calendar day (23–25 hours later, so daylight saving changes still count).
    run = t - prev > 20 * 3600000 && t - prev < 28 * 3600000 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = t;
  }
  return best;
}
