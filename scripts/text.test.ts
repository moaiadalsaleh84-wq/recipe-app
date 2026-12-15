// Names in toasts are cut at a word so the toast stays on one line. Run with: node --test scripts/
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shortName } from '../src/lib/text.ts';

test('short names stay as they are', () => {
  assert.equal(shortName('  Baked Feta Pasta '), 'Baked Feta Pasta');
});

test('long names are cut at a word and never pass the limit', () => {
  assert.equal(shortName('Butter Chicken and Cheese Naan'), 'Butter Chicken and…');
  assert.equal(shortName('Weeknight dinners', 10), 'Weeknight…');
  for (const max of [10, 14, 15, 22]) assert.ok(shortName('Supercalifragilistic Pasta, with Feta', max).length <= max);
});
