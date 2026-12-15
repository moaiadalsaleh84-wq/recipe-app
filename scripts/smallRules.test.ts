/** The line after cooking, and Discover's balanced columns. Run: node --test scripts/smallRules.test.ts */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { balanceColumns } from '../src/lib/columns.ts';
import { servedTitle } from '../src/lib/servedTitle.ts';

test('what it says after cooking fits the dish', () => {
  assert.equal(servedTitle({ category: 'Dessert', title: 'Brown Butter Cookies' }), 'Fresh out of the oven.');
  assert.equal(servedTitle({ category: 'Dinner', title: 'Chocolate Chip Cookies' }), 'Fresh out of the oven.');
  assert.equal(servedTitle({ category: 'Snacks', title: 'Smashed Potatoes' }), 'Dinner’s served.');
  assert.equal(servedTitle({ category: 'Breakfast', title: 'Protein Baked Oats' }), 'Breakfast is served.');
  assert.equal(servedTitle({ category: 'Dinner', title: 'Crab Cakes' }), 'Dinner’s served.');
  for (const title of ['Vanilla Ice Cream', 'Mango Sorbet', 'Tiramisu', 'No-Bake Cheesecake']) assert.equal(servedTitle({ category: 'Dessert', title }), 'Sweet treat’s ready.', title);
  // An import with no category is filed under Dinner.
  assert.equal(servedTitle({ category: 'Dinner', title: 'Ninja Creami Ice Cream' }), 'Sweet treat’s ready.');
  assert.equal(servedTitle({ category: 'Dessert', title: 'Oreo Truffles', steps: ['Crush and mix.', 'Chill in the fridge for 1 hour.'] }), 'Sweet treat’s ready.');
  assert.equal(servedTitle({ category: 'Dessert', title: 'Sugar Cookies', steps: ['Chill the dough.', 'Bake for 10 min.'] }), 'Fresh out of the oven.');
});
test('each next card goes in the shorter column', () => {
  assert.deepEqual(balanceColumns([1, 2, 3, 4], () => 10), [[1, 3], [2, 4]]);
  const items = Array.from({ length: 21 }, (_, i) => (i % 2 ? 240 : 260));
  const [a, b] = balanceColumns(items, (h) => h).map((c) => c.reduce((n, h) => n + h, 0));
  assert.ok(Math.abs(a - b) <= 260);
});
