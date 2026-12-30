import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runOf, weekKeyOf, withPass } from '../src/lib/run.ts';

// Wednesday 30 Dec 2026. Weeks start on Monday: 28 Dec (this), 21 Dec, 14 Dec, 7 Dec, 30 Nov.
const now = new Date(2026, 11, 30, 18);
const at = (m: number, d: number) => new Date(2026, m, d, 19).toISOString();

test('weeks in a row: a dinner in each week, up to this week or last', () => {
  const dates = [at(11, 29), at(11, 22), at(11, 16)];
  assert.deepEqual(runOf(dates, [], now), { count: 3, thisWeek: true, passed: false, held: 0, canPass: false });
  // This week is still open: last week's run is not lost.
  const open = runOf([at(11, 22), at(11, 16)], [], now);
  assert.equal(open.count, 2);
  assert.equal(open.thisWeek, false);
});

test('a missed week breaks the run, with no pass', () => {
  assert.equal(runOf([at(11, 16), at(11, 9)], [], now).count, 0);
});

test('Life happens: the pass keeps the run going and adds nothing', () => {
  const dates = [at(11, 22), at(11, 16), at(11, 9)];
  const before = runOf(dates, [], now);
  assert.equal(before.count, 3);
  assert.equal(before.canPass, true);
  const used = runOf(dates, [weekKeyOf(now)], now);
  assert.equal(used.count, 3, 'a pass week is not counted');
  assert.equal(used.thisWeek, true);
  assert.equal(used.passed, true);
  assert.equal(used.held, 1);
  assert.equal(used.canPass, false);
});

test('a pass in the middle holds the run across it', () => {
  // Cooked 21 Dec and 7 Dec, passed the week of 14 Dec, cooked this week.
  const r = runOf([at(11, 29), at(11, 22), at(11, 8)], [weekKeyOf(new Date(2026, 11, 15))], now);
  assert.equal(r.count, 3);
  assert.equal(r.held, 1);
});

test('one pass is not a free skip: two quiet weeks in a row still break it', () => {
  // Cooked 7 Dec; passed 14 Dec; nothing 21 Dec: broken, and this week's pass cannot bring it back.
  const r = runOf([at(11, 8)], [weekKeyOf(new Date(2026, 11, 15))], now);
  assert.equal(r.count, 0);
  assert.equal(r.canPass, false);
});

test('no pass to use when there is no run to protect, or this week already has a dinner', () => {
  assert.equal(runOf([], [], now).canPass, false);
  assert.equal(runOf([at(11, 22), at(11, 29)], [], now).canPass, false);
});

test('cooking after using the pass: the dinner counts and the week is a real one', () => {
  const r = runOf([at(11, 22), at(11, 29)], [weekKeyOf(now)], now);
  assert.equal(r.count, 2);
  assert.equal(r.passed, false);
  assert.equal(r.held, 0);
});

test('passes are added, undone, and old ones forgotten', () => {
  const week = weekKeyOf(now);
  assert.deepEqual(withPass([], week, true, now), [week]);
  assert.deepEqual(withPass([week], week, false, now), []);
  assert.deepEqual(withPass(['2020-01-06'], week, true, now), [week]);
  assert.deepEqual(withPass([week], week, true, now), [week]);
});
