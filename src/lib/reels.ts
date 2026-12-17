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

/** A creator's card doesn't carry its ingredients, so it needs the owner's tag. */
export const cardIsCheap = (c: { tags: string[] }) => c.tags.some((x) => /cheap|budget/i.test(x));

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

/** The most a photo may be stretched past its own pixels before it looks soft. */
export const MAX_STRETCH = 1.2;

export type PhotoFit = { full: boolean; /** The sharp photo's frame, in points. */ left: number; top: number; width: number; height: number; /** How tall the whole picture is drawn inside that frame (the rest is cropped). */ drawnHeight: number };

/**
 * Where a photo goes on a full-screen page. Enough pixels: it fills the page. Too few: it stays at its
 * sharp size (as wide as the page when it can be), a little above the middle, over a blurred copy of itself.
 * `density`: the phone's pixels per point.
 */
export function fitPhoto(photo: { width: number; height: number }, page: { width: number; height: number }, density: number): PhotoFit {
  const w = photo.width / density;
  const h = photo.height / density;
  const cover = Math.max(page.width / w, page.height / h);
  if (cover <= MAX_STRETCH) return { full: true, left: 0, top: 0, width: page.width, height: page.height, drawnHeight: h * cover };
  const scale = Math.min(MAX_STRETCH, Math.max(1, page.width / w));
  const width = Math.min(page.width, Math.round(w * scale));
  const height = Math.min(page.height, Math.round(h * scale));
  return { full: false, left: (page.width - width) / 2, top: Math.round((page.height - height) * 0.4), width, height, drawnHeight: h * scale };
}

/** Where text was burned into a cover: its top and bottom edge, as fractions of the whole picture. */
export type TextBand = { top: number; bottom: number };

/** The furthest a photo moves up for its text. Further would leave too little of the dish. */
const MAX_LIFT = 0.3;

/**
 * How far up (pt) the photo has to move so that text in the cover ends above `clear`, the top of the recipe's
 * own name on the page. 0 when nothing is in the way. Where the photo ends it fades into the dark.
 */
export function liftForText(fit: PhotoFit, text: readonly TextBand[], clear: number, page: number): number {
  const cut = (fit.drawnHeight - fit.height) / 2;
  const at = (f: number) => fit.top + f * fit.drawnHeight - cut;
  const inTheWay = text.filter((b) => at(b.bottom) > clear && at(b.top) < page);
  if (!inTheWay.length) return 0;
  return Math.min(Math.floor(page * MAX_LIFT), Math.ceil(Math.max(...inTheWay.map((b) => at(b.bottom))) - clear));
}
