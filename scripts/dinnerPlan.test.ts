import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { Recipe } from '../src/data/mock.ts';
import { splitWeek, weekAhead, weekPlan, weeksInRow } from '../src/lib/dinnerPlan.ts';
import { replan } from '../src/lib/firstWeek.ts';

const recipe = (id: string, minutes: number) => ({ id, title: id, minutes, category: 'Dinner', tags: [], ingredients: [], nutrition: { calories: 500, protein: 20, carbs: 30, fat: 10 } }) as unknown as Recipe;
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

test('an accepted dinner comes first on its night; saves fill the others', () => {
  const planned = { '2026-12-14': recipe('mine', 45) };
  const week = weekPlan({ ...base, planned });
  assert.deepEqual(week.map((d) => d.recipe?.id), ['mine', undefined, 'a', undefined, 'b', undefined, undefined]);
  assert.equal(weekPlan({ ...base, saved: [], planned })[0].recipe?.id, 'mine');
  // Seen from the Sunday before, the accepted Monday is coming.
  assert.deepEqual(weekAhead({ ...base, saved: [], planned, now: new Date(2026, 11, 13, 9) }).flatMap((d) => d.recipe?.id ?? []), ['mine']);
});

test('changing an answer picks the accepted week again, from today on', () => {
  const recipes = ['a', 'b', 'c', 'd'].map((id) => recipe(id, 20));
  const accepted = [{ date: '2026-12-21', recipeId: 'a' }];
  const answers = { nights: 3, maxMinutes: 45, weekendsLonger: false, diets: [], recipes };
  assert.deepEqual(replan(accepted, answers, new Date(2026, 11, 20, 9)).map((d) => d.date), ['2026-12-21', '2026-12-23', '2026-12-25']);
  assert.deepEqual(replan(accepted, answers, new Date(2026, 11, 28, 9)), accepted);
});

test('Today and Your week always show the same dinners, on exactly the chosen nights', () => {
  const many = Array.from({ length: 16 }, (_, i) => recipe(`r${i}`, 20));
  for (let nights = 2; nights <= 7; nights++)
    for (let d = 14; d <= 27; d++) {
      const planned = { '2026-12-21': many[15], '2026-12-22': many[14] };
      const list = weekAhead({ ...base, nights, saved: many, planned, now: new Date(2026, 11, d, 9) });
      // Your week prints this list; Today shows its top day and the rest of it.
      const { top, rest } = splitWeek(list, false);
      const today = [top, ...rest].sort((a, b) => a.date.getTime() - b.date.getTime());
      assert.deepEqual(today, list);
      assert.equal(list.length, 7);
      assert.equal(list.filter((x) => x.recipe).length, nights, `${nights} nights from ${d} Dec`);
      assert.ok(list.every((x) => x.cooking === !!x.recipe));
    }
});

test('both screens read the one list', () => {
  for (const file of ['app/(tabs)/index.tsx', 'app/your-week.tsx', 'components/ReminderSync.tsx'])
    assert.match(readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8'), /useWeekAhead\(\)/, file);
});
