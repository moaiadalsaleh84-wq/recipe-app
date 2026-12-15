import type { Category } from '../data/mock';

/** Baking, when the category doesn't say it (an import with no category is filed under Dinner). */
const BAKED = /\b(cookies?|brownies?|blondies?|cupcakes?|muffins?|scones?|cinnamon rolls?|banana bread|shortbread|croissants?|donuts?|doughnuts?|cheesecake|(chocolate|carrot|sponge|lemon|birthday) cake)\b/i;

/** The big line after cooking: dinner's served, or what fits the dish better. */
export function servedTitle({ category, title }: { category: Category; title: string }): string {
  if (category === 'Dessert' || BAKED.test(title)) return 'Fresh out of the oven.';
  if (category === 'Breakfast') return 'Breakfast is served.';
  return 'Dinner’s served.';
}
