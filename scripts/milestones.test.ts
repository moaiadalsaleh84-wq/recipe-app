import assert from 'node:assert/strict';
import { test } from 'node:test';
import { earnedBy, earnedInWeek, fullWeek, mergeEarned, milestoneStatus, MILESTONES, rescueDates } from '../src/lib/milestones.ts';

const at = (m: number, d: number, h = 19) => new Date(2026, m, d, h).toISOString();
const cook = (n: number) => Array.from({ length: n }, (_, i) => ({ date: new Date(2026, 9, 1 + i, 19).toISOString(), recipeId: `r${i}` }));
const status = (cooked: ReturnType<typeof cook>, rescues: string[] = [], nights = 5) => Object.fromEntries(milestoneStatus({ cooked, rescues, nights }).map((s) => [s.id, s]));

test('eight stamps, each with a plain way to unlock it', () => {
  assert.equal(MILESTONES.length, 8);
  assert.equal(new Set(MILESTONES.map((m) => m.id)).size, 8);
  for (const m of MILESTONES) assert.ok(m.how.length > 8 && m.title.length > 2);
});

test('the dinner stamps unlock on the 1st, 5th, 10th, 25th and 50th dinner, dated that dinner', () => {
  const list = cook(50);
  const s = status(list);
  assert.equal(s['first-dinner'].earnedAt, list[0].date);
  assert.equal(s['dinners-5'].earnedAt, list[4].date);
  assert.equal(s['dinners-10'].earnedAt, list[9].date);
  assert.equal(s['dinners-25'].earnedAt, list[24].date);
  assert.equal(s['dinners-50'].earnedAt, list[49].date);
  const few = status(cook(4));
  assert.equal(few['dinners-5'].earnedAt, null);
  assert.equal(few['dinners-5'].have, 4);
  assert.equal(few['first-dinner'].earnedAt !== null, true);
});

test('with no dinners nothing is earned and progress is zero', () => {
  const s = status([]);
  for (const m of MILESTONES) assert.equal(s[m.id].earnedAt, null);
  assert.equal(s['dinners-5'].have, 0);
});

test('a rescue is the first cook of a save that had gathered dust', () => {
  const find = (id: string) => ({ id, custom: false as const });
  const savedAt = { old: at(8, 1), fresh: at(11, 20), again: at(8, 1) };
  const cooked = [
    { date: at(11, 1), recipeId: 'old' }, // 61 days: a rescue
    { date: at(11, 25), recipeId: 'fresh' }, // 5 days: not dusty
    { date: at(11, 2), recipeId: 'again' }, // a rescue
    { date: at(11, 20), recipeId: 'again' }, // the second cook: not one
  ];
  assert.deepEqual(rescueDates(cooked, find, savedAt), [at(11, 1), at(11, 2)]);
  assert.deepEqual(rescueDates(cooked, () => undefined, savedAt), [], 'a removed recipe is not counted');
  assert.deepEqual(rescueDates(cooked, find, {}), [], 'no save date, no rescue');
});

test('first rescue and 5 rescued', () => {
  const r = [at(11, 1), at(11, 2), at(11, 3), at(11, 4), at(11, 5), at(11, 6)];
  const s = status(cook(6), r);
  assert.equal(s['first-rescue'].earnedAt, r[0]);
  assert.equal(s['rescues-5'].earnedAt, r[4]);
  assert.equal(status(cook(6), r.slice(0, 4))['rescues-5'].have, 4);
  assert.equal(status(cook(6), [])['first-rescue'].earnedAt, null);
});

test('a full week: every planned night cooked within one Monday to Sunday week', () => {
  // Week of 21 Dec 2026 (Monday): 3 planned nights.
  const week = [at(11, 21), at(11, 23), at(11, 25)].map((date, i) => ({ date, recipeId: `w${i}` }));
  assert.equal(fullWeek(week, 3).earnedAt, week[2].date);
  assert.equal(fullWeek(week.slice(0, 2), 3).earnedAt, null);
  assert.equal(fullWeek(week.slice(0, 2), 3).best, 2);
  // Two dinners on one night are one night; dinners spread over two weeks do not add up.
  const same = [{ date: at(11, 21, 12), recipeId: 'a' }, { date: at(11, 21, 19), recipeId: 'b' }, { date: at(11, 22), recipeId: 'c' }];
  assert.equal(fullWeek(same, 3).earnedAt, null);
  const split = [{ date: at(11, 20), recipeId: 'a' }, { date: at(11, 22), recipeId: 'b' }, { date: at(11, 23), recipeId: 'c' }];
  assert.equal(fullWeek(split, 3).earnedAt, null, 'Sunday 20 Dec is the week before');
});

test('what you planned: a week of 2 nights is full after 2', () => {
  const two = [{ date: at(11, 21), recipeId: 'a' }, { date: at(11, 22), recipeId: 'b' }];
  assert.equal(status(two as never, [], 2)['full-week'].earnedAt, two[1].date);
  assert.equal(status(two as never, [], 5)['full-week'].earnedAt, null);
  assert.equal(status(two as never, [], 5)['full-week'].have, 2);
});

test('an earned stamp is kept, even if the history changes; new ones are added', () => {
  const saved = { 'first-dinner': at(9, 1) };
  const merged = mergeEarned(saved, milestoneStatus({ cooked: cook(5), rescues: [], nights: 5 }));
  assert.equal(merged['first-dinner'], at(9, 1));
  assert.ok(merged['dinners-5']);
  assert.deepEqual(mergeEarned(merged, milestoneStatus({ cooked: [], rescues: [], nights: 5 })), merged, 'nothing is taken back');
});

test('the unlock moment: only the stamps this dinner earned, and not twice', () => {
  const list = cook(5);
  const s = milestoneStatus({ cooked: list, rescues: [], nights: 5 });
  assert.deepEqual(earnedBy(list[4].date, s, {}), ['dinners-5']);
  assert.deepEqual(earnedBy(list[0].date, s, {}), ['first-dinner']);
  assert.deepEqual(earnedBy(list[4].date, s, { 'dinners-5': list[4].date }), []);
  assert.deepEqual(earnedBy(list[2].date, s, {}), []);
});

test('the stamps earned in a week', () => {
  const earned = { 'first-dinner': at(11, 22), 'dinners-5': at(11, 28), 'dinners-10': at(11, 30) };
  assert.deepEqual(earnedInWeek('2026-12-28', earned), ['dinners-5', 'dinners-10']);
  assert.deepEqual(earnedInWeek('2026-12-21', earned), ['first-dinner']);
  assert.deepEqual(earnedInWeek('2026-12-14', earned), []);
});

import { earners, lockedNote, shownEarners } from '../src/lib/milestones.ts';

test('locked stamps say the progress once, and a hint only when the name does not say it', () => {
  const s = status(cook(9), [], 3);
  assert.equal(lockedNote(s['dinners-10']), '9/10');
  assert.equal(lockedNote(status([], [], 3)['first-dinner']), 'Cook one');
  assert.equal(lockedNote(status([], [], 3)['dinners-5']), '0/5');
  assert.equal(lockedNote(status([], [], 3)['first-rescue']), 'Cook a dusty save');
  assert.equal(lockedNote(status([], [], 3)['full-week']), 'Cook every planned night');
  const two = [{ date: at(11, 21), recipeId: 'a' }, { date: at(11, 22), recipeId: 'b' }];
  assert.equal(lockedNote(status(two as never, [], 5)['full-week']), '2/5 nights');
});

test('the dishes that earned a stamp', () => {
  const list = cook(12);
  const e5 = earners('dinners-5', { cooked: list, rescues: [], nights: 3 });
  assert.deepEqual(e5.map((c) => c.recipeId), ['r0', 'r1', 'r2', 'r3', 'r4']);
  assert.deepEqual(earners('first-dinner', { cooked: list, rescues: [], nights: 3 }).map((c) => c.recipeId), ['r0']);
  const resc = earners('rescues-5', { cooked: list, rescues: [list[2].date, list[7].date], nights: 3 });
  assert.deepEqual(resc.map((c) => c.recipeId), ['r2', 'r7']);
  const week = [{ date: at(11, 21), recipeId: 'a' }, { date: at(11, 23), recipeId: 'b' }, { date: at(11, 25), recipeId: 'c' }, { date: at(11, 26), recipeId: 'late' }];
  assert.deepEqual(earners('full-week', { cooked: week, rescues: [], nights: 3 }).map((c) => c.recipeId), ['a', 'b', 'c']);
  assert.deepEqual(earners('full-week', { cooked: week.slice(0, 2), rescues: [], nights: 3 }), []);
});

test('with many dishes: the latest 6 and "+N"', () => {
  const e = earners('dinners-50', { cooked: cook(50), rescues: [], nights: 3 });
  const s = shownEarners(e);
  assert.equal(s.shown.length, 6);
  assert.equal(s.shown[5].recipeId, 'r49');
  assert.equal(s.more, 44);
  assert.equal(shownEarners(e.slice(0, 5)).more, 0);
});
