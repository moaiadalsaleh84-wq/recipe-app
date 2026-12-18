import type { Aisle, Ingredient } from '../data/mock';
import { shopAisle, type ShopAisle } from './aisles';

const UNITS: Record<string, { unit: string; factor: number }> = {
  g: { unit: 'g', factor: 1 },
  gram: { unit: 'g', factor: 1 },
  grams: { unit: 'g', factor: 1 },
  kg: { unit: 'g', factor: 1000 },
  ml: { unit: 'ml', factor: 1 },
  l: { unit: 'ml', factor: 1000 },
  litre: { unit: 'ml', factor: 1000 },
  liter: { unit: 'ml', factor: 1000 },
  tbsp: { unit: 'tbsp', factor: 1 },
  tablespoon: { unit: 'tbsp', factor: 1 },
  tablespoons: { unit: 'tbsp', factor: 1 },
  tsp: { unit: 'tsp', factor: 1 },
  teaspoon: { unit: 'tsp', factor: 1 },
  teaspoons: { unit: 'tsp', factor: 1 },
  cup: { unit: 'cups', factor: 1 },
  cups: { unit: 'cups', factor: 1 },
  oz: { unit: 'oz', factor: 1 },
  lb: { unit: 'lb', factor: 1 },
  pinch: { unit: 'pinch', factor: 1 },
  bunch: { unit: 'bunch', factor: 1 },
  can: { unit: 'cans', factor: 1 },
  cans: { unit: 'cans', factor: 1 },
  clove: { unit: 'cloves', factor: 1 },
  cloves: { unit: 'cloves', factor: 1 },
  slice: { unit: 'slices', factor: 1 },
  slices: { unit: 'slices', factor: 1 },
};

/** The store's aisles (lib/aisles, the one lookup table) as the names recipes are saved with. */
const SAVED_AS: Record<ShopAisle, Aisle> = { Pantry: 'Pantry', Spices: 'Pantry', 'Meat & fish': 'Meat & Fish', Produce: 'Produce', 'Dairy & eggs': 'Dairy & Eggs', Bakery: 'Bakery', Frozen: 'Other', Other: 'Other' };

const fraction = (s: string) => {
  const map: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };
  if (map[s] !== undefined) return map[s];
  if (/^\d+\/\d+$/.test(s)) {
    const [a, b] = s.split('/').map(Number);
    return b ? a / b : NaN;
  }
  return Number(s.replace(',', '.'));
};

/** "200 g flour" → { quantity: 200, unit: 'g', name: 'Flour' }. Lines without a number get quantity 0 (no amount, e.g. "salt to taste"). */
export function parseIngredient(line: string, index: number): Ingredient | null {
  const text = line.trim().replace(/^[-•*]\s*/, '');
  if (!text) return null;
  // Mixed and plain fractions first, so "1/2" isn't read as "1".
  const m = text.match(/^(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?|[½¼¾⅓⅔])\s*([a-zA-Z]+\.?)?\s*(?:of\s+)?(.*)$/);
  let quantity = 0;
  let unit = '';
  let name = text;
  if (m) {
    const parts = m[1].split(/\s+/);
    quantity = parts.reduce((sum, p) => sum + fraction(p), 0);
    const maybeUnit = (m[2] ?? '').toLowerCase().replace('.', '');
    const known = UNITS[maybeUnit];
    if (known) {
      unit = known.unit;
      quantity *= known.factor;
      name = m[3];
    } else {
      name = `${m[2] ?? ''} ${m[3]}`.trim();
    }
  }
  if (m && (!Number.isFinite(quantity) || quantity <= 0)) quantity = 1;
  name = name.trim() || text;
  name = name.charAt(0).toUpperCase() + name.slice(1);
  const aisle = aisleFor(name);
  const id = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item'}-${index}`;
  return { id, name, quantity, unit, aisle };
}

/** Which grocery aisle an ingredient belongs in. */
export const aisleFor = (name: string): Aisle => SAVED_AS[shopAisle(name)];
