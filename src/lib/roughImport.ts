/**
 * Rough imports: the AI couldn't read the link, so the recipe was copied straight from the page. It's
 * kept for this user only and marked `rough`; importing the link again reads it with the AI and
 * replaces it. Pure (types only), so scripts/rough.test.ts runs it in plain Node.
 */
import type { Recipe } from '../data/mock';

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

export const DAILY_CAP_TITLE = 'Lots of cooking today!';

/** When to come back after the app's daily limit (it resets at midnight UTC), from the seconds left. */
export function dailyCapMessage(retryAfter?: number) {
  const hours = (retryAfter ?? 4 * 3600) / 3600;
  return hours <= 1 ? 'Try again in about an hour.' : hours <= 8 ? 'Try again in a few hours.' : 'Try again tomorrow.';
}
