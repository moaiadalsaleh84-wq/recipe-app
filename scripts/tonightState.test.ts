import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Recipe } from '../src/data/mock.ts';
import { weekPlan } from '../src/lib/dinnerPlan.ts';
import { addDays, dayKey } from '../src/lib/firstWeek.ts';
import { circleOf, tonightOf } from '../src/lib/tonightState.ts';

const recipe = (id: string) => ({ id, title: id, minutes: 20, category: 'Dinner', tags: [], ingredients: [], nutrition: { calories: 500, protein: 20, carbs: 30, fat: 10 } }) as unknown as Recipe;
const saved = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map(recipe);
// Monday 14 December 2026.
const monday = new Date(2026, 11, 14, 9);

test('the circle and the big card always agree about tonight, for every number of nights and every weekday', () => {
  for (let nights = 1; nights <= 7; nights++) {
    for (let dow = 0; dow < 7; dow++) {
      const now = addDays(monday, dow);
      const key = dayKey(now);
      const variants: Record<string, object> = {
        plain: {},
        picked: { picks: { [key]: saved[7] } },
        'chosen off': { off: new Set([key]) },
        'made a cooking night': { on: new Set([key]) },
        'cooked today': {},
      };
      for (const [name, extra] of Object.entries(variants)) {
        const cooked = name === 'cooked today' ? [{ recipeId: 'a', date: now.toISOString() }] : [];
        const today = weekPlan({ now, nights, maxMinutes: 45, weekendsLonger: true, saved, cooked, ...extra }).find((d) => dayKey(d.date) === key)!;
        const state = tonightOf(today);
        const circle = circleOf(today, false);
        const label = `${nights} nights, day ${dow}, ${name}`;
        // The big card offers an idea unless tonight is off; the circle says Off exactly then.
        assert.equal(circle === 'off', state === 'off', label);
        assert.equal(circle === 'dish' || circle === 'open', state !== 'off', label);
        if (state === 'cooked') assert.equal(circle, 'dish', label);
        if (today.recipe && !today.cooked) assert.equal(circle, 'dish', `${label}: a planned dinner shows its photo or plate`);
        if (name === 'chosen off') assert.equal(state, 'off', label);
        if (name === 'picked' || name === 'made a cooking night') assert.notEqual(state, 'off', label);
      }
    }
  }
});

test('days gone by are empty circles, never Off', () => {
  const today = weekPlan({ now: addDays(monday, 3), nights: 3, maxMinutes: 45, weekendsLonger: true, saved, cooked: [] })[0];
  assert.equal(circleOf(today, true), 'empty');
});

test('no plan for today: an idea is allowed (nothing says it is off)', () => {
  assert.equal(tonightOf(undefined), 'dinner');
});

import { runOf } from '../src/lib/run.ts';

test('cooking tonight anyway on an off night counts as normal: a stamped dinner, a counted week', () => {
  // Thursday 17 Dec, 3 nights (Mon, Wed, Fri): Thursday is off.
  const thu = addDays(monday, 3);
  const plan = (cooked: { recipeId: string; date: string }[]) => weekPlan({ now: thu, nights: 3, maxMinutes: 45, weekendsLonger: true, saved, cooked }).find((d) => dayKey(d.date) === dayKey(thu))!;
  assert.equal(tonightOf(plan([])), 'off');
  const cooked = [{ recipeId: 'a', date: thu.toISOString() }];
  assert.equal(tonightOf(plan(cooked)), 'cooked');
  assert.equal(circleOf(plan(cooked), false), 'dish');
  // The week counts for the run, the same as any other night.
  assert.equal(runOf(cooked.map((c) => c.date), [], thu).thisWeek, true);
  assert.equal(runOf([], [], thu).thisWeek, false);
});
