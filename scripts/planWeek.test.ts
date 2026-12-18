import assert from 'node:assert/strict';
import { test } from 'node:test';
import { planWeek, swapPick } from '../src/lib/planWeek.ts';

const ranked = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => ({ id }));

test('planWeek: five dinners at most, yours and the app’s taking turns, nothing twice or taken', () => {
  const out = planWeek({ ranked, saved: new Set(['c', 'f']), days: [2, 3, 4, 5, 6], taken: new Set(['a']) });
  assert.deepEqual(out, { 2: 'c', 3: 'b', 4: 'f', 5: 'd', 6: 'e' });
  assert.equal(Object.keys(planWeek({ ranked, saved: new Set(), days: [0, 1, 2, 3, 4, 5, 6], taken: new Set() })).length, 5);
  // Fewer recipes than days: fills what it can.
  assert.deepEqual(planWeek({ ranked: ranked.slice(0, 2), saved: new Set(), days: [4, 5, 6], taken: new Set() }), { 4: 'a', 5: 'b' });
});

test('swapPick: the next one down, never one already planned, wraps around', () => {
  assert.equal(swapPick({ ranked, current: 'b', taken: new Set(['c']) })?.id, 'd');
  assert.equal(swapPick({ ranked, current: 'g', taken: new Set() })?.id, 'a');
  assert.equal(swapPick({ ranked: [{ id: 'a' }], current: 'a', taken: new Set() }), undefined);
});
