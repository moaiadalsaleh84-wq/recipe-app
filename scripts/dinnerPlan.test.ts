import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Recipe } from '../src/data/mock.ts';
import { weekPlan, weeksInRow } from '../src/lib/dinnerPlan.ts';

const recipe = (id: string, minutes: number) => ({ id, title: id, minutes, category: 'Dinner' }) as unknown as Recipe;
const saved = [recipe('a', 20), recipe('slow', 90), recipe('b', 30)];
// Monday 14 December 2026.
const base = { now: new Date(2026, 11, 14, 9), nights: 3, maxMinutes: 45, weekendsLonger: true, saved, cooked: [] as { recipeId: string; date: string }[] };

test('plans only the nights you asked for, only from saves, inside the time limit', () => {
  const week = weekPlan(base);
  assert.deepEqual(week.map((d) => d.cooking), [true, false, true, false, true, false, false]);
  assert.deepEqual(week.map((d) => d.recipe?.id), ['a', undefined, 'b', undefined, undefined, undefined, undefined]);
});

test('nothing saved: nothing planned', () => {
  assert.ok(weekPlan({ ...base, saved: [] }).every((d) => !d.recipe));
});

test('a long dish waits for the weekend, and past days are left alone', () => {
  const week = weekPlan({ ...base, nights: 7, now: new Date(2026, 11, 19, 9) });
  assert.equal(week[5].recipe?.id, 'a');
  assert.equal(week[6].recipe?.id, 'slow');
  assert.ok(week.slice(0, 5).every((d) => !d.recipe));
});

test('what you cooked this week is shown, not planned again', () => {
  const week = weekPlan({ ...base, now: new Date(2026, 11, 16, 9), cooked: [{ recipeId: 'a', date: new Date(2026, 11, 14, 19).toISOString() }] });
  assert.equal(week[0].cooked, 'a');
  assert.equal(week[2].recipe?.id, 'b');
});

test('weeks in a row', () => {
  const on = (d: number) => new Date(2026, 11, d, 19).toISOString();
  const now = new Date(2026, 11, 18, 9);
  assert.deepEqual(weeksInRow([], now), { count: 0, thisWeek: false });
  assert.deepEqual(weeksInRow([on(1), on(8)], now), { count: 2, thisWeek: false });
  assert.deepEqual(weeksInRow([on(1), on(8), on(15)], now), { count: 3, thisWeek: true });
  assert.deepEqual(weeksInRow([on(1), on(15)], now), { count: 1, thisWeek: true });
});
