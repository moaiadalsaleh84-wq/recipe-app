import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { mergeIngredients } from '../src/lib/groceries.ts';
import { ingredientSections, sectionTiles } from '../src/lib/ingredientSections.ts';

let n = 0;
const ing = (name: string, note?: string, quantity: number | null = 1, unit = 'tsp') => ({ id: `i${n++}`, name, quantity, unit, aisle: 'Pantry', ...(note ? { note } : {}) });
const shape = (l: ReturnType<typeof ing>[]) => ingredientSections(l).map((s) => [s.title, ...s.rows.map((r) => (r.item.note ? `${r.item.name} (${r.item.note})` : r.item.name))]);

const burger = () => [
  ing('Chicken breast', undefined, 500, 'g'), ing('Buttermilk', undefined, 300, 'ml'),
  ing('Salt', 'for the marinade'), ing('Egg', undefined, 1, ''), ing('Garlic', 'finely grated, for the marinade'),
  ing('Flour', undefined, 125, 'g'),
  ing('Salt', 'for the coating'), ing('Paprika', 'for the coating'),
  ing('Honey', 'for the glaze'), ing('Salt', 'for the glaze'),
  ing('Parsley', 'chopped'), ing('Vegetable oil', 'for deep frying', 500, 'ml'),
];

test('parts get a heading once, rows lose that note and keep the rest', () => {
  assert.deepEqual(shape(burger()), [
    [null, 'Chicken breast', 'Buttermilk', 'Flour', 'Parsley (chopped)', 'Vegetable oil (for deep frying)'],
    ['Marinade', 'Salt', 'Egg', 'Garlic (finely grated)'],
    ['Coating', 'Salt', 'Paprika'],
    ['Glaze', 'Honey', 'Salt'],
  ]);
});

test('a part with one row stays a note, and purposes are not parts', () => {
  const list = [ing('Salt', 'for the marinade'), ing('Salt', 'for the coating'), ing('Oil', 'for frying'), ing('Butter', 'for frying'), ing('Oil', 'for the pan'), ing('Butter', 'for the pan')];
  assert.deepEqual(ingredientSections(list).map((s) => s.title), [null]);
  assert.equal(ingredientSections(list)[0].rows[0].item.note, 'for the marinade');
});

test('the steps complete a part: what is only used there joins, what is cooked later does not', () => {
  const [cream, garlic, salt, beef, beefSalt] = [ing('Sour cream'), ing('Garlic', 'for the crema'), ing('Salt', 'for the crema'), ing('Beef'), ing('Salt')];
  const list = [cream, garlic, salt, beef, beefSalt];
  const use = (...l: typeof list) => ({ ingredientIds: l.map((x) => x.id) });
  const names = (steps: ReturnType<typeof use>[]) => ingredientSections(list, steps).map((s) => [s.title, ...s.rows.map((r) => r.item.name)]);
  assert.deepEqual(names([use(cream, garlic, salt, beef), use(beef, beefSalt)]), [[null, 'Beef', 'Salt'], ['Crema', 'Sour cream', 'Garlic', 'Salt']]);
});

test('parts written in the name work too', () => {
  assert.deepEqual(shape([ing('Salt for the chicken'), ing('Pepper (for the chicken)'), ing('Rice')]), [[null, 'Rice'], ['Chicken', 'Salt', 'Pepper']]);
});

test('setting out: the same thing merges inside a part, never across parts; every line has one tile', () => {
  const list = [...burger(), ing('Salt', 'for the glaze')];
  const s = sectionTiles(list);
  const salts = s.flatMap((x) => x.tiles.filter((t) => t.item.name === 'Salt').map((t) => [x.title, t.item.quantity, t.parts]));
  assert.deepEqual(salts, [['Marinade', 1, 1], ['Coating', 1, 1], ['Glaze', 2, 2]]);
  const lines = s.flatMap((x) => x.tiles.flatMap((t) => t.lines));
  assert.deepEqual([...lines].sort(), list.map((x, i) => `${x.id}-${i}`).sort());
  assert.equal(new Set(s.flatMap((x) => x.tiles.map((t) => t.key))).size, s.flatMap((x) => x.tiles).length);
});

test('groceries still make one row of it', () => {
  const salt = mergeIngredients([], 'r', burger()).filter((x) => x.name === 'Salt');
  assert.equal(salt.length, 1);
  assert.equal(salt[0].quantity, 3);
});

test('built-in recipes: no ingredient is lost or doubled', () => {
  const data = JSON.parse(readFileSync(new URL('../data/pantry-pop-recipes.json', import.meta.url), 'utf8'));
  for (const r of Array.isArray(data) ? data : data.recipes) {
    const s = ingredientSections(r.ingredients as ReturnType<typeof ing>[], r.steps);
    if (process.env.SHOW && s.length > 1) console.log(r.id, JSON.stringify(s.map((x) => [x.title, ...x.rows.map((y) => y.item.name + (y.item.note ? ` (${y.item.note})` : ''))])));
    assert.deepEqual(s.flatMap((x) => x.rows.map((y) => y.index)).sort((a, b) => a - b), r.ingredients.map((_: unknown, i: number) => i), r.id);
  }
});
