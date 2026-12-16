/** The pure parts of Discover's feed: its order, and what counts as cheap. scripts/reels.test.ts. */
import type { Recipe } from '../data/mock';
// The .ts ending lets the unit tests (plain Node) load this file too.
import { isStaple } from './pantry.ts';

/** Meat, fish and extras that make a dinner expensive. */
const PRICEY = /\b(beef|steak|sirloin|brisket|veal|lamb|duck|bacon|prosciutto|salmon|tuna|cod|halibut|shrimps?|prawns?|scallops?|crab|lobster|protein powder|pine nuts?|saffron)\b/i;
/** More different things than this to buy adds up, however cheap each one is. */
const MAX_TO_BUY = 10;

/** "Cheap": nothing pricey in it and a short shopping list (salt, pepper and water don't count). An estimate: recipes have no prices. */
export function isCheap(r: Pick<Recipe, 'ingredients'>) {
  if (!r.ingredients.length || r.ingredients.some((i) => PRICEY.test(i.name))) return false;
  return new Set(r.ingredients.filter((i) => !isStaple(i.name)).map((i) => i.name.toLowerCase())).size <= MAX_TO_BUY;
}

/**
 * The app's recipes with the creators' woven in, one after each, from place `from` on. Creators' recipes
 * arrive a moment later than the app's own, so everything before `from` (what you've already
 * seen) stays exactly where it was.
 */
export function weave<A, B>(own: A[], creators: B[], from: number): (A | B)[] {
  const out: (A | B)[] = own.slice(0, from);
  const rest = own.slice(from);
  for (let i = 0; i < Math.max(rest.length, creators.length); i++) {
    if (i < creators.length) out.push(creators[i]);
    if (i < rest.length) out.push(rest[i]);
  }
  return out;
}
