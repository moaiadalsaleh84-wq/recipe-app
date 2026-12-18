import assert from 'node:assert/strict';
import { test } from 'node:test';
import { savedTimes } from '../src/lib/socialProof.ts';

test('a real count is said plainly', () => {
  assert.equal(savedTimes(1), 'Saved once');
  assert.equal(savedTimes(2), 'Saved 2 times');
  assert.equal(savedTimes(999), 'Saved 999 times');
  assert.equal(savedTimes(1000), 'Saved 1K times');
  assert.equal(savedTimes(1234), 'Saved 1.2K times');
  assert.equal(savedTimes(9999), 'Saved 10K times');
  assert.equal(savedTimes(15400), 'Saved 15K times');
});

test('no real number, no line: never a made-up one', () => {
  for (const n of [0, -3, NaN, Infinity, null, undefined]) assert.equal(savedTimes(n as number), null);
});
