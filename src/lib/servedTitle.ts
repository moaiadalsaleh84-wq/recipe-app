import type { Category } from '../data/mock';

/** Baking, when the category doesn't say it (an import with no category is filed under Dinner). */
const BAKED = /\b(cookies?|brownies?|blondies?|cupcakes?|muffins?|scones?|cinnamon rolls?|banana bread|shortbread|croissants?|donuts?|doughnuts?|cheesecake|(chocolate|carrot|sponge|lemon|birthday) cake)\b/i;

/** Cold treats: never "out of the oven", whatever the category says. */
const COLD = /\b(ice[- ]?creams?|nice cream|gelato|sorbet|sherbet|popsicles?|ice pops?|ice lollies|frozen yogh?urt|froyo|semifreddo|granita|affogato|milkshakes?|sundaes?|tiramisu|panna cotta|mousse|parfaits?|trifle|icebox|no[- ]bake|(chocolate|banana|vanilla|chia|mango|rice) pudding)\b/i;

/** The big line after cooking: dinner's served, or what fits the dish better. */
export function servedTitle({ category, title, steps = [] }: { category: Category; title: string; steps?: readonly string[] }): string {
  const method = steps.join(' ');
  const cold = COLD.test(title) && !/\bbaked\b/i.test(title);
  // A dessert that's chilled and never baked (the name doesn't always say so).
  const chilled = category === 'Dessert' && /\b(freez(e|er|ing)|chill|refrigerat\w*|fridge)\b/i.test(method) && !/\b(oven|bak(e|ed|ing))\b/i.test(method);
  if ((cold && category !== 'Breakfast') || chilled) return 'Sweet treat’s ready.';
  if (category === 'Dessert' || BAKED.test(title)) return 'Fresh out of the oven.';
  if (category === 'Breakfast') return 'Breakfast is served.';
  return 'Dinner’s served.';
}
