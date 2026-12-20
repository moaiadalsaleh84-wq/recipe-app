import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Recipe } from '../src/data/mock.ts';
import { dayKey, firstWeek, longDate, nextMonday } from '../src/lib/firstWeek.ts';

const recipe = (id: string, minutes: number, name = 'tomato') =>
  ({ id, title: id, minutes, category: 'Dinner', tags: [], ingredients: [{ name }], nutrition: { calories: 500, protein: 20, carbs: 30, fat: 10 }, calories: 500, difficulty: 'Easy' }) as unknown as Recipe;
const recipes = [recipe('a', 20), recipe('b', 30), recipe('c', 40), recipe('slow', 90), recipe('pork', 10, 'bacon')];
const base = { now: new Date(2026, 11, 20, 9), nights: 3, maxMinutes: 45, weekendsLonger: false, recipes, diets: ['No pork'] };

test('next Monday is a real date, a week on when today is Monday', () => {
  assert.equal(longDate(nextMonday(new Date(2026, 11, 20))), 'Monday 21 Dec');
  assert.equal(dayKey(nextMonday(new Date(2026, 11, 21))), '2026-12-28');
});

test('three nights: Mon, Wed, Fri, different recipes that fit diet and time', () => {
  const week = firstWeek(base);
  assert.deepEqual(week.map((d) => d.cooking), [true, false, true, false, true]);
  const ids = week.flatMap((d) => (d.recipe ? [d.recipe.id] : []));
  assert.equal(new Set(ids).size, 3);
  assert.ok(!ids.includes('pork') && !ids.includes('slow'));
});

test('a night is left open when nothing else fits, and weekends may run long', () => {
  assert.equal(firstWeek({ ...base, nights: 5 }).filter((d) => d.recipe).length, 3);
  const week = firstWeek({ ...base, nights: 7, weekendsLonger: true });
  assert.equal(week.length, 7);
  assert.equal(week[4].recipe, undefined); // Friday is a weeknight
  assert.equal(week[5].recipe?.id, 'slow'); // Saturday may run long
});

test('night one is the most appetizing dinner that fits; lunches and snacks are never dinner', () => {
  const toastie = { ...recipe('three-cheese-toastie', 10), category: 'Lunch' } as Recipe;
  const wings = { ...recipe('sticky-chicken-wings', 10), category: 'Snacks' } as Recipe;
  const week = firstWeek({ ...base, nights: 5, recipes: [toastie, wings, recipe('plain', 15), recipe('butter-chicken', 45), recipe('double-smash-burger', 20)] });
  assert.equal(week[0].recipe?.id, 'butter-chicken');
  assert.deepEqual(week.flatMap((d) => d.recipe?.id ?? []).sort(), ['butter-chicken', 'double-smash-burger', 'plain']);
  assert.equal(firstWeek({ ...base, maxMinutes: 30, recipes: [recipe('butter-chicken', 45), recipe('double-smash-burger', 20)] })[0].recipe?.id, 'double-smash-burger');
});

test('exactly what they picked: nights, time and minutes, on every weeknight (Friday too)', () => {
  const many = [recipe('a', 20), recipe('b', 30), recipe('c', 40), recipe('d', 25), recipe('e', 35), recipe('biryani', 75), recipe('f', 45)];
  for (const nights of [2, 3, 4, 5, 6, 7]) {
    const week = firstWeek({ ...base, nights, maxMinutes: 45, weekendsLonger: true, recipes: many });
    const cooking = week.filter((d) => d.cooking);
    assert.equal(cooking.length, nights === 7 ? 7 : Math.min(nights, week.length));
    for (const d of week) if (d.recipe && d.date.getDay() >= 1 && d.date.getDay() <= 5) assert.ok(d.recipe.minutes <= 45, `${d.recipe.id} on day ${d.date.getDay()}`);
  }
});
