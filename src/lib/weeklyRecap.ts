/**
 * "Your week in the kitchen": a Sunday-evening notification that opens a recap card (dinners cooked, dusty saves
 * rescued, new stamps, a share button). Rules, all kept here so they are tested:
 *  - only when notifications are on and you cooked at least one dinner that week (nothing at all after a week of none),
 *  - never more than one Brio notification a day besides timers: the trial reminder wins (it was promised), then this
 *    recap, and the daily dinner idea steps aside on the recap's day,
 *  - kind words, never guilt.
 */
import { addDays, dayKey } from './firstWeek.ts';
import { earnedInWeek, type MilestoneId } from './milestones.ts';
import { weekKeyOf } from './run.ts';

/** Sunday evening, local time. */
export const RECAP_HOUR = 20;

export type Cooked = { date: string; recipeId: string };

export type Recap = {
  /** The week's Monday, "YYYY-MM-DD". */
  week: string;
  dinners: number;
  /** The dinners of the week, oldest first. */
  dishes: Cooked[];
  rescued: number;
  stamps: MilestoneId[];
};

/** What the week held, from real history only. */
export function weekRecap(input: { cooked: readonly Cooked[]; rescues: readonly string[]; earned: Record<string, string>; week: string }): Recap {
  const inWeek = (iso: string) => weekKeyOf(new Date(iso)) === input.week;
  const dishes = input.cooked.filter((c) => inWeek(c.date)).sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
  return { week: input.week, dinners: dishes.length, dishes, rescued: input.rescues.filter(inWeek).length, stamps: earnedInWeek(input.week, input.earned) };
}

/** "28 Dec to 3 Jan" for the week that starts on this Monday. */
export function weekLabel(week: string): string {
  const [y, m, d] = week.split('-').map(Number);
  const from = new Date(y, m - 1, d);
  const to = addDays(from, 6);
  const f = (x: Date) => x.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  return `${f(from)} to ${f(to)}`;
}

/** When the recap goes out this week (Sunday evening), or null: not while there is nothing cooked, notifications are off, or Sunday evening has passed. */
export function recapAt(input: { now: Date; cookedThisWeek: number; enabled: boolean; trialReminderDay?: string }): Date | null {
  if (!input.enabled || input.cookedThisWeek < 1) return null;
  const [y, m, d] = weekKeyOf(input.now).split('-').map(Number);
  const sunday = addDays(new Date(y, m - 1, d), 6);
  const at = new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate(), RECAP_HOUR, 0, 0, 0);
  if (at.getTime() <= input.now.getTime()) return null;
  // The trial reminder was promised and goes out that day: one notification a day.
  if (input.trialReminderDay && input.trialReminderDay === dayKey(at)) return null;
  return at;
}

/** The notification's words. Friendly, about what you did. */
export function recapText(r: Pick<Recap, 'dinners' | 'rescued'>): { title: string; body: string } {
  const dinners = `${r.dinners} ${r.dinners === 1 ? 'dinner' : 'dinners'}`;
  const rescued = r.rescued > 0 ? ` and rescued ${r.rescued} dusty ${r.rescued === 1 ? 'save' : 'saves'}` : '';
  return { title: 'Your week in the kitchen', body: `You cooked ${dinners}${rescued}. Take a look.` };
}

/** The days the daily dinner idea must skip: any day that already has a recap or a trial reminder. */
export function quietDays(input: { recapDay?: string | null; trialReminderDay?: string | null }): string[] {
  return [input.trialReminderDay, input.recapDay].filter((d): d is string => !!d);
}
