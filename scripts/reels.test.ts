/** Discover's feed: the order of the recipes, and the Cheap filter. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Recipe } from '../src/data/mock.ts';
import { isCheap, weave } from '../src/lib/reels.ts';

const r = (...names: string[]) => ({ ingredients: names.map((name) => ({ name })) }) as unknown as Recipe;

test('creators are woven in after what you have seen, and nobody is lost', () => {
  assert.deepEqual(weave(['a', 'b', 'c'], [1, 2], 1), ['a', 1, 'b', 2, 'c']);
  assert.deepEqual(weave(['a', 'b', 'c', 'd'], [1], 3), ['a', 'b', 'c', 1, 'd']);
  assert.deepEqual(weave([], [1, 2], 1), [1, 2]);
  assert.deepEqual(weave(['a'], [1, 2], 5), ['a', 1, 2]);
  assert.deepEqual(weave(['a', 'b'], [], 1), ['a', 'b']);
});

test('cheap: nothing pricey and a short shopping list', () => {
  assert.equal(isCheap(r('Baby potatoes', 'Olive oil', 'Garlic', 'Salt')), true);
  assert.equal(isCheap(r('Sirloin steak', 'Butter')), false);
  assert.equal(isCheap(r('Salmon fillets', 'Rice')), false);
  assert.equal(isCheap(r('Coconut milk', 'Rice')), true);
  assert.equal(isCheap(r(...Array.from({ length: 14 }, (_, i) => `thing ${i}`))), false);
  assert.equal(isCheap(r()), false);
});
