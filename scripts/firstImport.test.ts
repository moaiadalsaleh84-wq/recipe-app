import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isFirstLinkImport } from '../src/lib/firstImport.ts';
import { dayKey } from '../src/lib/firstWeek.ts';
import { withPick } from '../src/lib/nights.ts';

const first = { isLink: true, isExample: false, alreadySaved: false, fromOnboarding: false, background: false, importsUsed: 0, seen: false };

test('the first link you ever import is celebrated', () => {
  assert.equal(isFirstLinkImport(first), true);
});

test('only the first: not after one was celebrated or any import was made', () => {
  assert.equal(isFirstLinkImport({ ...first, seen: true }), false);
  assert.equal(isFirstLinkImport({ ...first, importsUsed: 1 }), false);
});

test('not pasted text, not the example, not one you already had', () => {
  assert.equal(isFirstLinkImport({ ...first, isLink: false }), false);
  assert.equal(isFirstLinkImport({ ...first, isExample: true }), false);
  assert.equal(isFirstLinkImport({ ...first, alreadySaved: true }), false);
});

test('not inside the welcome quiz and not in the background', () => {
  assert.equal(isFirstLinkImport({ ...first, fromOnboarding: true }), false);
  assert.equal(isFirstLinkImport({ ...first, background: true }), false);
});

test('"Plan it for tonight" puts the recipe on tonight, keeping the other nights', () => {
  const now = new Date(2026, 11, 30, 18);
  const picks = withPick({ '2026-12-31': 'ramen' }, dayKey(now), 'my-tiktok', now);
  assert.equal(picks['2026-12-30'], 'my-tiktok');
  assert.equal(picks['2026-12-31'], 'ramen');
});
