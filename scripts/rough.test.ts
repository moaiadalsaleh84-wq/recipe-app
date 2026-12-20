/** Rough imports (read without the AI): kept for one user, and replaced by the next import of the link. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Recipe } from '../src/data/mock.ts';
import { dailyCapMessage, isFinished, replaceRough } from '../src/lib/roughImport.ts';

const old = { id: 'my-1', custom: true, title: 'Rough', image: { uri: 'mine' }, steps: ['a'], stepMeta: [{ ingredientIds: ['i1'], timerSeconds: null }], rough: true } as unknown as Recipe;
const fresh = { title: 'Good', image: { uri: 'web' }, steps: ['x', 'y'] } as unknown as Omit<Recipe, 'id' | 'custom'>;

test('only a rough recipe is read again', () => {
  assert.equal(isFinished(old), false);
  assert.equal(isFinished({ ...old, rough: undefined }), true);
});

test('read again: same recipe and photo, new content, no longer rough', () => {
  const r = { ...old, ...replaceRough(old, fresh) };
  assert.equal(r.id, 'my-1');
  assert.equal(r.title, 'Good');
  assert.deepEqual(r.image, { uri: 'mine' });
  assert.equal(r.stepMeta, undefined);
  assert.equal(isFinished(r), true);
  assert.deepEqual({ ...old, ...replaceRough({ ...old, image: null }, fresh) }.image, { uri: 'web' });
});

test('the daily limit says when to come back', () => {
  const now = new Date(2026, 11, 20, 20, 45, 10);
  assert.match(dailyCapMessage(3 * 3600 + 14 * 60 + 50, now), /back at 00:00\. You can type this one now\./);
  assert.match(dailyCapMessage(undefined, now), /back tomorrow/);
});
