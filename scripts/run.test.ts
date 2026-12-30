import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addPass, autoPass, runOf, weekKeyOf } from '../src/lib/run.ts';

// Wednesday 30 Dec 2026. Weeks start on Monday: 28 Dec (this), 21 Dec, 14 Dec, 7 Dec, 30 Nov.
const now = new Date(2026, 11, 30, 18);
const at = (m: number, d: number) => new Date(2026, m, d, 19).toISOString();
const LAST = '2026-12-21';

test('weeks in a row: a dinner in each week, up to this week or last', () => {
  assert.deepEqual(runOf([at(11, 29), at(11, 22), at(11, 16)], [], now), { count: 3, thisWeek: true, held: 0 });
  const open = runOf([at(11, 22), at(11, 16)], [], now);
  assert.equal(open.count, 2);
  assert.equal(open.thisWeek, false);
});

test('a missed week breaks the run, with no pass', () => {
  assert.equal(runOf([at(11, 16), at(11, 9)], [], now).count, 0);
});

test('a pass week keeps the run going and adds nothing to the count', () => {
  const dates = [at(11, 16), at(11, 9)];
  assert.equal(runOf(dates, [], now).count, 0);
  const held = runOf(dates, [LAST], now);
  assert.equal(held.count, 2, 'the run is kept');
  assert.equal(held.held, 1);
  assert.equal(held.thisWeek, false);
});

test('a pass in the middle holds the run across it', () => {
  const r = runOf([at(11, 29), at(11, 22), at(11, 8)], ['2026-12-14'], now);
  assert.equal(r.count, 3);
  assert.equal(r.held, 1);
});

test('two quiet weeks in a row still break it', () => {
  assert.equal(runOf([at(11, 8)], ['2026-12-14'], now).count, 0);
});

test('cooking in a pass week: the dinner counts and it is a real week', () => {
  const r = runOf([at(11, 22), at(11, 29)], [weekKeyOf(now)], now);
  assert.equal(r.count, 2);
  assert.equal(r.held, 0);
});

test('automatic pass: last week ended with no dinner and the week before counted', () => {
  assert.equal(autoPass([at(11, 16), at(11, 9)], [], now), LAST);
});

test('no pass when last week was cooked, or there was no run to protect', () => {
  assert.equal(autoPass([at(11, 22), at(11, 16)], [], now), null);
  assert.equal(autoPass([], [], now), null);
  assert.equal(autoPass([at(11, 2)], [], now), null, 'the run was already broken');
});

test('never two weeks in a row, and only once for a week', () => {
  // Pass used for 14 Dec; now 21 Dec is empty too: the week before is a pass, not a real one.
  assert.equal(autoPass([at(11, 9)], ['2026-12-14'], now), null);
  assert.equal(autoPass([at(11, 16), at(11, 9)], [LAST], now), null, 'already used');
});

test('only the week that just ended: older history is never rewritten', () => {
  // Quiet for 3 weeks after a run: the pass cannot reach back.
  assert.equal(autoPass([at(10, 30)], [], now), null);
});

test('after the pass, the run lasts until this week ends, and no longer', () => {
  const dates = [at(11, 16), at(11, 9)];
  const passed = addPass([], LAST, now);
  assert.equal(runOf(dates, passed, now).count, 2);
  // Next week (4 Jan) is the new "now": 28 Dec stays empty, the week before is a pass: broken.
  const next = new Date(2027, 0, 5, 18);
  assert.equal(autoPass(dates, passed, next), null);
  assert.equal(runOf(dates, passed, next).count, 0);
});

test('passes are added once, and old ones are forgotten', () => {
  assert.deepEqual(addPass([], LAST, now), [LAST]);
  assert.deepEqual(addPass([LAST], LAST, now), [LAST]);
  assert.deepEqual(addPass(['2020-01-06'], LAST, now), [LAST]);
});
