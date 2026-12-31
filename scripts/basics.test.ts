import assert from 'node:assert/strict';
import { test } from 'node:test';
import { basicsNote } from '../src/lib/basics.ts';

test('the basics are named: "salt, pepper and water not counted"', () => {
  assert.equal(basicsNote(['Salt', 'Pepper', 'Water']), 'salt, pepper and water not counted');
  assert.equal(basicsNote(['Salt', 'Water']), 'salt and water not counted');
  assert.equal(basicsNote(['Salt']), 'salt not counted');
});

test('the same one twice is said once, and a long list is cut short', () => {
  assert.equal(basicsNote(['Salt', 'salt', 'Water']), 'salt and water not counted');
  assert.equal(basicsNote(['Salt', 'Pepper', 'Water', 'Olive oil', 'Sugar']), 'salt, pepper, water and 2 more not counted');
  assert.equal(basicsNote([]), '');
});
