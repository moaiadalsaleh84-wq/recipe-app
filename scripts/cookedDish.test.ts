import assert from 'node:assert/strict';
import { test } from 'node:test';
import { byMonth, dishOf, withDishes } from '../src/lib/cookedDish.ts';

const e = (recipeId: string, date: string) => ({ recipeId, date, servings: 2 });

test('a stamp keeps the name and picture, so it survives the recipe being removed', () => {
  assert.deepEqual(dishOf({ title: 'Soup', image: { uri: 'file://a.jpg' } }), { title: 'Soup', image: 'file://a.jpg' });
  assert.deepEqual(dishOf({ title: 'Soup', image: 7 }), { title: 'Soup' });
  const [a, b, c] = withDishes([e('mine', '1'), e('pancakes', '2'), e('nothing', '3')], [{ id: 'mine', title: 'Mine', image: null }]);
  assert.equal(a.title, 'Mine');
  assert.equal(b.title, 'Fluffy Lemon Pancakes');
  assert.equal(c.title, undefined);
});

test('the Wall: by month, newest first, the year only for other years', () => {
  const months = byMonth([e('a', '2025-12-02T18:00:00'), e('b', '2026-11-30T18:00:00'), e('c', '2026-12-05T18:00:00'), e('d', '2026-12-09T18:00:00')], new Date('2026-12-20'));
  assert.deepEqual(months.map((m) => [m.label, m.items.map((i) => i.recipeId)]), [['December', ['d', 'c']], ['November', ['b']], ['December 2025', ['a']]]);
});
