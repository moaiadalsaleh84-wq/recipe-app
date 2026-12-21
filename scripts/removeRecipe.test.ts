/** Delete, hide, undo, and what they clean up. Run: node --test scripts/removeRecipe.test.ts */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Recipe } from '../src/data/mock.ts';
import { removeFrom, restoreTo, type Removable } from '../src/lib/removeRecipe.ts';

const mine = { id: 'my-pasta', custom: true, title: 'My Pasta', image: { uri: 'file://p.jpg' } } as unknown as Recipe;
const item = (key: string, recipeIds: string[]) => ({ key, name: key, quantity: 1, unit: '', aisle: 'Other', recipeIds, checked: false }) as Removable['groceries'][number];
const state = (): Removable => ({
  customRecipes: [mine],
  hidden: [],
  favorites: ['shakshuka', 'my-pasta'],
  cookbooks: [{ id: 'c', name: 'Weeknight', recipeIds: ['a', 'my-pasta', 'b'] }],
  covers: { 'my-pasta': 'file://c.jpg' },
  plan: { 1: { Dinner: 'my-pasta', Lunch: 'shakshuka' } },
  planAdded: ['2026-12-21|1|Dinner|my-pasta'],
  groceries: [item('penne', ['my-pasta']), item('garlic', ['my-pasta', 'shakshuka']), item('item-milk', ['my-pasta']), item('eggs', ['shakshuka'])],
  cooked: [{ recipeId: 'my-pasta', date: '2026-12-20T18:00:00Z', servings: 2 }],
  profile: { picks: { '2026-12-22': 'my-pasta', '2026-12-23': 'shakshuka' }, firstWeek: [{ date: '2026-12-24', recipeId: 'my-pasta' }] } as unknown as Removable['profile'],
});

test('delete takes it out of the plan, the List and cookbooks, and the Wall keeps the dinner', () => {
  const after = removeFrom(state(), 'my-pasta');
  assert.deepEqual(after.customRecipes, []);
  assert.deepEqual(after.favorites, ['shakshuka']);
  assert.deepEqual(after.cookbooks[0].recipeIds, ['a', 'b']);
  assert.deepEqual(after.plan, { 1: { Lunch: 'shakshuka' } });
  assert.deepEqual(after.planAdded, []);
  assert.deepEqual(after.profile.picks, { '2026-12-23': 'shakshuka' });
  assert.deepEqual(after.profile.firstWeek, []);
  assert.deepEqual(after.groceries.map((g) => [g.key, g.recipeIds]), [['garlic', ['shakshuka']], ['item-milk', []], ['eggs', ['shakshuka']]]);
  assert.equal(after.cooked[0].title, 'My Pasta');
  assert.deepEqual(after.hidden, []);
});

test('undo puts everything back where it was', () => {
  const before = state();
  const back = restoreTo(removeFrom(before, 'my-pasta'), before, 'my-pasta');
  assert.deepEqual({ ...back, cooked: before.cooked }, before);
});

test('undo keeps what you did in between', () => {
  const before = state();
  const after = removeFrom(before, 'my-pasta');
  after.profile = { ...after.profile, picks: { ...after.profile.picks, '2026-12-22': 'shakshuka' } };
  after.favorites = ['new', ...after.favorites];
  const back = restoreTo(after, before, 'my-pasta');
  assert.equal(back.profile.picks?.['2026-12-22'], 'shakshuka');
  assert.ok(back.favorites.includes('new') && back.favorites.includes('my-pasta'));
});

test('one of ours is hidden, not deleted, and undo shows it again', () => {
  const before = state();
  const after = removeFrom(before, 'shakshuka');
  assert.deepEqual(after.hidden, ['shakshuka']);
  assert.equal(after.customRecipes.length, 1);
  assert.deepEqual(after.profile.picks, { '2026-12-22': 'my-pasta' });
  assert.deepEqual(restoreTo(after, before, 'shakshuka'), before);
});
