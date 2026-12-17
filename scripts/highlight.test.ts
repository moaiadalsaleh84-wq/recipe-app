import assert from 'node:assert/strict';
import { test } from 'node:test';
import { highlight } from '../src/lib/highlight.ts';

const on = (s: string) => highlight(s).filter((p) => p.on).map((p) => p.text);

test('times, amounts and temperatures are picked out', () => {
  assert.deepEqual(on('Simmer for 8 minutes, then add 30 g butter.'), ['8 minutes', '30 g']);
  assert.deepEqual(on('Bake at 200°C (400°F) for 10–12 min.'), ['200°C', '400°F', '10–12 min']);
  assert.deepEqual(on('Add 1 1/2 cups stock and ½ tsp salt, cook 1 hour 10 minutes.'), ['1 1/2 cups', '½ tsp', '1 hour', '10 minutes']);
  assert.deepEqual(on('Wait 5 to 6 minutes.'), ['5 to 6 minutes']);
});

test('spaces that never break count as spaces', () => {
  assert.deepEqual(on('Fry for 8\u00A0minutes at 180\u00A0°C.'), ['8\u00A0minutes', '180\u00A0°C']);
});

test('other numbers and words stay plain', () => {
  assert.deepEqual(on('Cut into 4 pieces. Add 2 eggs and 3 garlic cloves.'), []);
  assert.deepEqual(on('Use 2 large pans and 2 lemons.'), []);
});

test('nothing is lost: the pieces make up the whole step', () => {
  for (const s of ['8 minutes', 'Stir.', 'Add 30 g, wait 2 min, serve.', '']) assert.equal(highlight(s).map((p) => p.text).join(''), s);
});
