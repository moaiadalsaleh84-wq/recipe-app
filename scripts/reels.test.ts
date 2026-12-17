/** Discover's feed: the order of the recipes, and the Cheap filter. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Recipe } from '../src/data/mock.ts';
import { fitPhoto, isCheap, liftForText, MAX_STRETCH, weave } from '../src/lib/reels.ts';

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

test('photos: full screen when sharp enough, never stretched when not', () => {
  const page = { width: 393, height: 756 };
  // The app's tall photos and a good TikTok cover fill the page.
  assert.equal(fitPhoto({ width: 1290, height: 2500 }, page, 3).full, true);
  assert.equal(fitPhoto({ width: 1179, height: 2094 }, page, 3).full, true);
  // A wide card photo and a small cover don't: edge to edge, but not stretched.
  for (const photo of [{ width: 1600, height: 1200 }, { width: 1014, height: 1473 }, { width: 600, height: 600 }]) {
    const f = fitPhoto(photo, page, 3);
    assert.equal(f.full, false);
    assert.ok(f.drawnHeight / (photo.height / 3) <= MAX_STRETCH + 0.001);
    assert.ok(f.width <= page.width && f.height <= page.height && f.top >= 0 && f.left >= 0);
  }
  assert.equal(fitPhoto({ width: 1014, height: 1473 }, page, 3).width, 393);
});

test('text burned into a cover: the photo moves up until the recipe’s name is clear of it', () => {
  const page = { width: 393, height: 756 };
  const fit = fitPhoto({ width: 1179, height: 2094 }, page, 3);
  const clear = 540;
  const bottomOf = (f: number) => fit.top + f * fit.drawnHeight - (fit.drawnHeight - fit.height) / 2;
  const low = { top: 0.7, bottom: 0.75 };
  const lift = liftForText(fit, [low], clear, page.height);
  assert.ok(lift > 0 && Math.abs(bottomOf(low.bottom) - lift - clear) <= 1);
  // Higher up, or no text at all: it stays where it is.
  assert.equal(liftForText(fit, [{ top: 0.1, bottom: 0.2 }], clear, page.height), 0);
  assert.equal(liftForText(fit, [], clear, page.height), 0);
  // Never so far that the dish is gone.
  assert.ok(liftForText(fit, [{ top: 0.9, bottom: 0.99 }], 300, page.height) <= page.height * 0.3);
});
