/**
 * What goes on the share cards (9:16, for Instagram and TikTok stories). Only real numbers: the counts of your own
 * saves and dinners, the stamps you really made. Pure functions, so the rules are tested on their own; the pictures
 * are drawn in components/share.
 */
import type { CookedEntry } from '../data/mock';

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
export const monthOf = (d: Date) => d.toLocaleDateString('en-GB', { month: 'long' });
/** "30 December 2026". */
/** "18 Oct". */
export const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
export const longDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

/** Your first name, never longer than fits a card: a long one ends in "…". Empty when there is none. */
export function firstName(name: string, max = 16): string {
  const first = name.trim().split(/\s+/)[0] ?? '';
  return first.length > max ? `${first.slice(0, max - 1)}…` : first;
}

/** A dish name that can't spill off a card. */
export const fitTitle = (title: string, max = 44): string => {
  const t = title.trim() || 'A dinner you cooked';
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
};

/** `entry`: the dinner you cooked of it (its stamp), when you did. */
export type Dish = { id: string; cooked: boolean; stage: 0 | 1 | 2 | 3; entry?: CookedEntry };

/** The small row of dishes: the ones you cooked first (bright), then the saves that wait the longest (dusty). */
export function dishRow(saves: Dish[], max = 6): Dish[] {
  const cooked = saves.filter((d) => d.cooked);
  const waiting = saves.filter((d) => !d.cooked).sort((a, b) => b.stage - a.stage);
  return [...cooked, ...waiting].slice(0, max);
}

/** "Saved 214. Cooked 12.": the number of your saves and of the dinners you stamped. */
export function savedVsCooked(input: { saved: number; cooked: number; name: string; now: Date; dishes: Dish[] }) {
  const { saved, cooked } = input;
  return {
    lines: [`Saved ${saved}.`, `Cooked ${cooked}.`] as const,
    month: `${monthOf(input.now)} ${input.now.getFullYear()}`,
    name: firstName(input.name),
    // Never a guilt trip: with nothing cooked yet it looks ahead.
    note: cooked === 0 ? 'The first dinner is the best one.' : saved > cooked ? 'Saved is easy. Cooked is better.' : 'Everything I saved, I cooked.',
    dishes: dishRow(input.dishes),
    /** One size for both lines, the biggest the longest one fits in the card's width. */
    size: headlineSize([`Saved ${saved}.`, `Cooked ${cooked}.`]),
  };
}

/** The biggest type (up to 84) that keeps the longest line inside the card's width (312 points). Each character takes at most about half its size; both lines use one size, so they shrink together and the number is never cut. */
export const headlineSize = (lines: string[]): number => Math.max(44, Math.min(84, Math.floor(312 / (Math.max(...lines.map((l) => l.length)) * 0.5))));

/** Dish pictures on the Saved vs Cooked card: a few are big, six are smaller (three to a row). */
export const dishSize = (count: number): number => (count <= 3 ? 92 : 82);

const monthKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}`;

/** "12 dinners cooked in December" with the stamps of that month, oldest first. */
export function monthCard(input: { cooked: CookedEntry[]; month: Date; name: string; max?: number }) {
  const mine = input.cooked.filter((c) => monthKey(new Date(c.date)) === monthKey(input.month)).sort((a, b) => a.date.localeCompare(b.date));
  const name = monthOf(input.month);
  const max = input.max ?? 30;
  return {
    count: mine.length,
    headline: mine.length === 0 ? `No dinners cooked in ${name} yet` : `${mine.length} ${plural(mine.length, 'dinner', 'dinners')} cooked in ${name}`,
    /** "December." and "4 dinners.", the big title. */
    lines: [`${name}.`, mine.length === 0 ? 'No dinners yet.' : `${mine.length} ${plural(mine.length, 'dinner', 'dinners')}.`] as const,
    stamps: mine.slice(0, max),
    more: Math.max(0, mine.length - max),
    weeks: monthGrid(input.month, mine),
    name: firstName(input.name),
  };
}

export type Day = { day: number; entry?: CookedEntry } | null;

/** The month as a calendar: weeks from Monday to Sunday, every day, the empty corners null. A day with a dinner carries it (the latest, when there are two). */
export function monthGrid(month: Date, cooked: CookedEntry[]): Day[][] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: Day[] = Array.from({ length: (first.getDay() + 6) % 7 }, () => null);
  for (let day = 1; day <= days; day++) {
    const entries = cooked.filter((c) => monthKey(new Date(c.date)) === monthKey(month) && new Date(c.date).getDate() === day);
    cells.push({ day, entry: entries.sort((a, b) => a.date.localeCompare(b.date)).at(-1) });
  }
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
}

/** "Rescued after 41 days." for a save that waited, then was cooked. */
export function rescueCard(input: { days: number; title: string; date: string; saved: string; name: string }) {
  return {
    headline: `Rescued after ${input.days} ${plural(input.days, 'day', 'days')}.`,
    title: fitTitle(input.title),
    date: longDate(input.date),
    savedLabel: `Saved ${shortDate(input.saved)}`,
    cookedLabel: `Cooked ${shortDate(input.date)}`,
    name: firstName(input.name),
  };
}

/** After any cook: the dish with its stamp, the date, and who cooked it. */
export function stampCard(input: { title: string; date: string; name: string }) {
  const name = firstName(input.name);
  const by = name ? `Cooked by ${name}` : 'Cooked at home';
  return { title: fitTitle(input.title, 36), date: longDate(input.date), by, line: `${by} · ${shortDate(input.date)}` };
}

/** A milestone stamp earned: its name, what it took, and when. */
export function milestoneCard(input: { title: string; how: string; date: string; name: string }) {
  const name = firstName(input.name);
  return { title: input.title, how: input.how, line: `${name ? `${name} · ` : ''}${longDate(input.date)}` };
}

/** The week in the kitchen: only what really happened. */
export function recapCard(input: { dinners: number; rescued: number; stamps: number; label: string; name: string }) {
  const name = firstName(input.name);
  const n = (c: number, one: string, many: string) => `${c} ${c === 1 ? one : many}`;
  const facts = [{ big: String(input.dinners), small: input.dinners === 1 ? 'dinner cooked' : 'dinners cooked' }];
  if (input.rescued > 0) facts.push({ big: String(input.rescued), small: input.rescued === 1 ? 'dusty save rescued' : 'dusty saves rescued' });
  if (input.stamps > 0) facts.push({ big: String(input.stamps), small: input.stamps === 1 ? 'new stamp' : 'new stamps' });
  return { kicker: 'YOUR WEEK IN THE KITCHEN', label: input.label, facts, by: name ? `${name}’s week` : 'My week', line: `${n(input.dinners, 'dinner', 'dinners')} · ${input.label}` };
}
