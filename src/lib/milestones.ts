/**
 * Milestone stamps on the Wall. Every one is earned from your real cooking history, nothing is invented, and the
 * day it was earned is the day of the dinner that earned it:
 *   first dinner, 5 / 10 / 25 / 50 dinners, your first dusty save rescued, 5 rescued, and a full week
 *   (every night you plan to cook, cooked in one Monday-Sunday week).
 * A stamp that is earned is kept (the store remembers it), even if the history changes later.
 */
import { addDays, dayKey } from './firstWeek.ts';
import { rescuedAfter, type Dated } from './dust.ts';

export type MilestoneId = 'first-dinner' | 'dinners-5' | 'dinners-10' | 'dinners-25' | 'dinners-50' | 'first-rescue' | 'rescues-5' | 'full-week';
export type Kind = 'dinners' | 'rescues' | 'week';

export type Milestone = { id: MilestoneId; kind: Kind; need: number; title: string; /** What unlocks it, said plainly. */ how: string; /** A few words for a locked stamp when its name does not already say it. */ hint?: string };

export const MILESTONES: Milestone[] = [
  { id: 'first-dinner', kind: 'dinners', need: 1, title: 'First dinner', how: 'Cook and stamp your first dinner', hint: 'Cook one' },
  { id: 'dinners-5', kind: 'dinners', need: 5, title: '5 dinners', how: 'Cook 5 dinners' },
  { id: 'dinners-10', kind: 'dinners', need: 10, title: '10 dinners', how: 'Cook 10 dinners' },
  { id: 'dinners-25', kind: 'dinners', need: 25, title: '25 dinners', how: 'Cook 25 dinners' },
  { id: 'dinners-50', kind: 'dinners', need: 50, title: '50 dinners', how: 'Cook 50 dinners' },
  { id: 'first-rescue', kind: 'rescues', need: 1, title: 'First rescue', how: 'Cook a dusty save for the first time', hint: 'Cook a dusty save' },
  { id: 'rescues-5', kind: 'rescues', need: 5, title: '5 rescued', how: 'Rescue 5 dusty saves' },
  { id: 'full-week', kind: 'week', need: 0, title: 'A full week', how: 'Cook every night you planned in one week', hint: 'Cook every planned night' },
];

type Cook = { date: string; recipeId: string };

/** The dates of the dinners that rescued a dusty save: its first cook, after it had waited long enough to gather dust. Oldest first. */
export function rescueDates(cooked: readonly Cook[], find: (id: string) => Dated | undefined, savedAt: Record<string, string>): string[] {
  const asc = [...cooked].sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
  const out: string[] = [];
  for (const c of asc) {
    const r = find(c.recipeId);
    if (!r) continue;
    const cooks = asc.filter((x) => x.recipeId === c.recipeId).map((x) => x.date);
    if (rescuedAfter(r, { savedAt, cooks, at: new Date(c.date) }) !== null) out.push(c.date);
  }
  return out;
}

const mondayKey = (d: Date) => dayKey(addDays(new Date(d.getFullYear(), d.getMonth(), d.getDate()), -((d.getDay() + 6) % 7)));

/** The day a week was filled (the dinner that made the Nth different night), and the most nights any one week had. */
export function fullWeek(cooked: readonly Cook[], nights: number): { earnedAt: string | null; best: number } {
  const asc = [...cooked].sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
  const weeks = new Map<string, Set<string>>();
  let earnedAt: string | null = null;
  let best = 0;
  for (const c of asc) {
    const d = new Date(c.date);
    const w = mondayKey(d);
    const days = weeks.get(w) ?? new Set<string>();
    days.add(dayKey(d));
    weeks.set(w, days);
    best = Math.max(best, days.size);
    if (!earnedAt && days.size >= nights) earnedAt = c.date;
  }
  return { earnedAt, best };
}

export type Status = { id: MilestoneId; earnedAt: string | null; have: number; need: number };

/** Every milestone: when it was earned (null: not yet) and how far along you are, from real history. `nights`: the nights a week you plan. */
export function milestoneStatus(input: { cooked: readonly Cook[]; rescues: readonly string[]; nights: number }): Status[] {
  const asc = [...input.cooked].sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
  const week = fullWeek(asc, Math.max(1, input.nights));
  return MILESTONES.map((m) => {
    if (m.kind === 'dinners') return { id: m.id, earnedAt: asc.length >= m.need ? asc[m.need - 1].date : null, have: Math.min(asc.length, m.need), need: m.need };
    if (m.kind === 'rescues') return { id: m.id, earnedAt: input.rescues.length >= m.need ? input.rescues[m.need - 1] : null, have: Math.min(input.rescues.length, m.need), need: m.need };
    return { id: m.id, earnedAt: week.earnedAt, have: Math.min(week.best, Math.max(1, input.nights)), need: Math.max(1, input.nights) };
  });
}

/** What you already earned, plus anything new: a stamp earned once is never taken back. */
export function mergeEarned(saved: Record<string, string> | undefined, status: readonly Status[]): Record<string, string> {
  const out: Record<string, string> = { ...(saved ?? {}) };
  for (const s of status) if (s.earnedAt && !out[s.id]) out[s.id] = s.earnedAt;
  return out;
}

/** The stamps this very dinner earned (for the unlock moment): earned on its date, and not remembered before. */
export function earnedBy(entryDate: string, status: readonly Status[], saved: Record<string, string> | undefined): MilestoneId[] {
  return status.filter((s) => s.earnedAt === entryDate && !saved?.[s.id]).map((s) => s.id);
}

/** Stamps earned in a Monday-Sunday week (its Monday, "YYYY-MM-DD"), by the day each was earned. */
export function earnedInWeek(monday: string, earned: Record<string, string>): MilestoneId[] {
  return (Object.entries(earned) as [MilestoneId, string][]).filter(([, at]) => mondayKey(new Date(at)) === monday).map(([id]) => id);
}

export const milestone = (id: MilestoneId) => MILESTONES.find((m) => m.id === id) as Milestone;

/** What a locked stamp says under its name: the progress ("9/10"), or a few words when there is none yet and the name doesn't say it. */
export function lockedNote(s: Status): string {
  const m = milestone(s.id);
  if (m.kind === 'week') return s.have > 0 ? `${s.have}/${s.need} nights` : (m.hint ?? '');
  return s.need > 1 ? `${s.have}/${s.need}` : (m.hint ?? '');
}

export type Earner = { date: string; recipeId: string };

/** The dinners that earned a stamp, oldest first: the first N for a dinner count, the rescues for a rescue, the week's dinners for a full week. */
export function earners(id: MilestoneId, input: { cooked: readonly Cook[]; rescues: readonly string[]; nights: number }): Earner[] {
  const m = milestone(id);
  const asc = [...input.cooked].sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
  if (m.kind === 'dinners') return asc.slice(0, m.need);
  if (m.kind === 'rescues') return asc.filter((c) => input.rescues.includes(c.date)).slice(0, m.need);
  const at = fullWeek(asc, Math.max(1, input.nights)).earnedAt;
  if (!at) return [];
  const week = mondayKey(new Date(at));
  const seen = new Set<string>();
  return asc.filter((c) => mondayKey(new Date(c.date)) === week && Date.parse(c.date) <= Date.parse(at)).filter((c) => {
    const k = dayKey(new Date(c.date));
    return seen.has(k) ? false : (seen.add(k), true);
  });
}

/** Up to `max` of the latest earners to show as small photos, and how many more there were. */
export const shownEarners = (list: readonly Earner[], max = 6) => ({ shown: list.slice(-max), more: Math.max(0, list.length - max) });
