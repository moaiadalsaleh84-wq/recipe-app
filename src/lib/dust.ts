/**
 * Saved recipes that gather dust. A recipe you saved and never cooked slowly gets dusty, counted from its real
 * save date; cooking it wipes it clean for good. Nothing is invented: no save date, no dust. Pure functions
 * (the screens read them through useDust), so the rules are tested on their own.
 */
import type { Recipe } from '../data/mock';

/** 0 = fresh; 1 = a light layer; 2 = more, greyer; 3 = heavy, with a cobweb. */
export type DustStage = 0 | 1 | 2 | 3;
/** The days a recipe has been waiting when each stage starts. */
export const DUST_FROM = [14, 30, 60] as const;

export const dustStage = (days: number): DustStage => (days >= DUST_FROM[2] ? 3 : days >= DUST_FROM[1] ? 2 : days >= DUST_FROM[0] ? 1 : 0);

const MS = 86_400_000;
const midnight = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());

/** Whole calendar days from `from` (an ISO time) to `to`; never negative. */
export function daysBetween(from: string, to: Date): number {
  const t = new Date(from);
  if (Number.isNaN(t.getTime())) return 0;
  return Math.max(0, Math.round((midnight(to) - midnight(t)) / MS));
}

const plural = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;

/** The small label on a dusty recipe. Fresh ones have none. */
export function dustLabel(days: number): string | null {
  const stage = dustStage(days);
  if (stage === 1) return `Saved ${plural(days)} ago`;
  if (stage === 2) return `Gathering dust · ${plural(days)}`;
  if (stage === 3) return `Still waiting · ${plural(days)}`;
  return null;
}

export type Dated = Pick<Recipe, 'id' | 'custom' | 'addedAt'>;

/** When a recipe was saved: your own recipe's creation time (its addedAt, or the time in its id), else the day you saved it (savedAt). */
export function savedOn(r: Dated, savedAt: Record<string, string>): string | undefined {
  if (r.custom) {
    if (r.addedAt && !Number.isNaN(Date.parse(r.addedAt))) return r.addedAt;
    const m = r.id.match(/^my-([0-9a-z]+)-/);
    const t = m ? parseInt(m[1], 36) : 0;
    if (t > 1e12 && t < 4e12) return new Date(t).toISOString();
  }
  return savedAt[r.id];
}

export type DustInfo = { days: number; stage: Exclude<DustStage, 0>; label: string };

/** How dusty a recipe is now, or null: not saved, already cooked, no real save date, or still fresh. */
export function dustOf(r: Dated, input: { saved: boolean; cooked: ReadonlySet<string>; savedAt: Record<string, string>; now: Date; /** Settings → Dusty saves; on unless turned off. */ on?: boolean }): DustInfo | null {
  if (input.on === false || !input.saved || input.cooked.has(r.id)) return null;
  const on = savedOn(r, input.savedAt);
  if (!on) return null;
  const days = daysBetween(on, input.now);
  const stage = dustStage(days);
  return stage === 0 ? null : { days, stage, label: dustLabel(days)! };
}

/** The dusty ones, dustiest first. */
export function dustiest<T extends Dated>(list: T[], info: (r: T) => DustInfo | null): { recipe: T; dust: DustInfo }[] {
  return list.flatMap((recipe) => {
    const dust = info(recipe);
    return dust ? [{ recipe, dust }] : [];
  }).sort((a, b) => b.dust.days - a.dust.days);
}

/**
 * Days a recipe waited before this cook, when this cook is the first one and the wait was long enough to be dusty;
 * otherwise null. `at` is the cook's time (ISO) or now; `cooks` are the times of every cook of the recipe so far.
 */
export function rescuedAfter(r: Dated, input: { savedAt: Record<string, string>; cooks: string[]; at: Date }): number | null {
  const on = savedOn(r, input.savedAt);
  if (!on) return null;
  if (input.cooks.some((c) => Date.parse(c) < input.at.getTime())) return null;
  const days = daysBetween(on, input.at);
  return dustStage(days) === 0 ? null : days;
}

/** Saves from before dates were kept have none: they start counting today (never an invented older date). */
export function stampSaves(favorites: string[], savedAt: Record<string, string>, now: Date): Record<string, string> {
  const missing = favorites.filter((id) => !savedAt[id]);
  if (!missing.length) return savedAt;
  const today = now.toISOString();
  return { ...savedAt, ...Object.fromEntries(missing.map((id) => [id, today])) };
}

/** The card on Today: the dustiest save, but never the dinner already shown as tonight's; then the next dustiest, or none. */
export function dustiestToShow<T extends Dated>(list: { recipe: T; dust: DustInfo }[], input: { saved: string[]; shown?: string }) {
  return list.find((d) => d.recipe.id !== input.shown && input.saved.includes(d.recipe.id));
}
