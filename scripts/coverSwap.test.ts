/** Swapping an import's photo for its cleaner crop in the background. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ImportedPicture, Recipe } from '../src/data/mock.ts';
import { checked, missed, nextToClean, swapPicture } from '../src/lib/coverSwap.ts';

const pic = (p: Partial<ImportedPicture> = {}): ImportedPicture => ({ original: 'o', card: 'c1', square: 's1', hero: 'h1', toCheck: 3, ...p });
const recipe = (p: Partial<Recipe> = {}) => ({ id: 'r1', image: { uri: 'c1' }, importedImage: pic(), ...p }) as Recipe;

test('the clean crop replaces the ordinary one, and is marked as done', () => {
  const r = swapPicture(recipe(), pic(), checked(pic({ card: 'c2' })));
  assert.deepEqual(r.image, { uri: 'c2' });
  assert.equal(r.importedImage?.card, 'c2');
  assert.equal(r.importedImage?.toCheck, undefined);
});

test('only another shape changed: the recipe keeps the very same image', () => {
  const before = recipe();
  const r = swapPicture(before, pic(), checked(pic({ hero: 'h2' })));
  assert.equal(r.image, before.image);
  assert.equal(r.importedImage?.hero, 'h2');
});

test('a photo you chose stays; a picture replaced meanwhile isn’t touched', () => {
  const own = swapPicture(recipe({ image: { uri: 'mine' } }), pic(), pic({ card: 'c2' }));
  assert.deepEqual(own.image, { uri: 'mine' });
  assert.equal(own.importedImage?.card, 'c2');
  const other = recipe({ importedImage: pic({ original: 'new' }) });
  assert.equal(swapPicture(other, pic(), pic({ card: 'c2' })), other);
});

test('no answer: three tries in all, then it stays as it is', () => {
  let p = pic();
  let tries = 0;
  while (p.toCheck) {
    p = missed(p);
    tries += 1;
  }
  assert.equal(tries, 3);
  assert.equal(p.card, 'c1');
});

test('who is next: only marked pictures, once per app start', () => {
  const list = [recipe({ id: 'old', importedImage: pic({ toCheck: undefined }) }), recipe({ id: 'small', importedImage: pic({ lowQuality: true }) }), recipe({ id: 'a' }), recipe({ id: 'b' })];
  assert.equal(nextToClean(list, new Set())?.id, 'a');
  assert.equal(nextToClean(list, new Set(['a']))?.id, 'b');
  assert.equal(nextToClean(list, new Set(['a', 'b'])), undefined);
});
