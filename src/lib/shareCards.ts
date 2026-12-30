/**
 * What goes on the share cards (9:16, for Instagram and TikTok stories). Only real numbers: the counts of your own
 * saves and dinners, the stamps you really made. Pure functions, so the rules are tested on their own; the pictures
 * are drawn in components/share.
 */
import type { CookedEntry } from '../data/mock';

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
export const monthOf = (d: Date) => d.toLocaleDateString('en-GB', { month: 'long' });
/** "30 December 2026". */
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

export type Dish = { id: string; cooked: boolean; stage: 0 | 1 | 2 | 3 };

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
  };
}

const monthKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}`;

/** "12 dinners cooked in December" with the stamps of that month, oldest first. */
export function monthCard(input: { cooked: CookedEntry[]; month: Date; name: string; max?: number }) {
  const mine = input.cooked.filter((c) => monthKey(new Date(c.date)) === monthKey(input.month)).sort((a, b) => a.date.localeCompare(b.date));
  const name = monthOf(input.month);
  const max = input.max ?? 30;
  return {
    count: mine.length,
    headline: mine.length === 0 ? `No dinners cooked in ${name} yet` : `${mine.length} ${plural(mine.length, 'dinner', 'dinners')} cooked in ${name}`,
    stamps: mine.slice(0, max),
    more: Math.max(0, mine.length - max),
    name: firstName(input.name),
  };
}

/** "Rescued after 41 days." for a save that waited, then was cooked. */
export function rescueCard(input: { days: number; title: string; date: string; name: string }) {
  return { headline: `Rescued after ${input.days} ${plural(input.days, 'day', 'days')}.`, title: fitTitle(input.title), date: longDate(input.date), name: firstName(input.name) };
}

/** After any cook: the dish with its stamp, the date, and who cooked it. */
export function stampCard(input: { title: string; date: string; name: string }) {
  const name = firstName(input.name);
  return { title: fitTitle(input.title), date: longDate(input.date), by: name ? `Cooked by ${name}` : 'Cooked at home' };
}

/** How big each stamp is on the month card: a few stamps are big, a full month is small, so the card always looks full. */
export const monthStampSize = (count: number): number => (count <= 4 ? 100 : count <= 9 ? 80 : count <= 16 ? 62 : count <= 25 ? 52 : 46);
