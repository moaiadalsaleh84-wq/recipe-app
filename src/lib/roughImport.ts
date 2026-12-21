/**
 * Rough imports: the AI couldn't read the link, so the recipe was copied straight from the page. It's
 * kept for this user only and marked `rough`; importing the link again reads it with the AI and
 * replaces it. Pure (types only), so scripts/rough.test.ts runs it in plain Node.
 */
import type { Recipe } from '../data/mock';
// The .ts ending lets the unit tests (plain Node) load this file too.
import { clock } from './dinnerTime.ts';

type Fresh = Omit<Recipe, 'id' | 'custom'>;

/** A saved recipe that is opened instead of importing its link again. Rough ones are read again. */
export const isFinished = (r: Recipe) => !r.rough;

/**
 * What changes when a rough recipe is read again with the AI. The photo stays (it's the same page's, or
 * one the user chose), unless there was none. Details the new one doesn't have are cleared, so
 * nothing from the rough steps or ingredients is left behind.
 */
export function replaceRough(old: Recipe, fresh: Fresh): Partial<Fresh> {
  const { image, importedImage, ...rest } = fresh;
  return {
    stepMeta: undefined,
    estimated: undefined,
    servingSize: undefined,
    nutritionBreakdown: undefined,
    ...rest,
    rough: undefined,
    ...(old.image ? {} : { image, importedImage }),
  };
}

export const DAILY_CAP_TITLE = 'That’s all for today.';

/** The daily limit, with the real time it lifts (on this phone's clock), from the seconds left. */
export function dailyCapMessage(retryAfter?: number, now = new Date(), show = (d: Date) => clock(d.getHours() * 60 + d.getMinutes())) {
  const at = retryAfter ? new Date(now.getTime() + retryAfter * 1000) : null;
  // To the nearest minute: the seconds are counted down on the server.
  if (at) at.setTime(Math.round(at.getTime() / 60_000) * 60_000);
  const back = at ? `at ${show(at)}` : 'tomorrow';
  return `Brio has used all its imports for today. They’re back ${back}. You can type this one now.`;
}
