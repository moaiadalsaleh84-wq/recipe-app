import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chosenFor, recipeGroups, startTicked, weekGroups } from '../src/lib/addToList.ts';
import { addWeekToList, mergeIngredients, rowsFor, type ListItem } from '../src/lib/groceries.ts';

// Small recipes shaped like the app's (only the fields these sums use).
const ing = (id: string, name: string, quantity: number | null, unit: string, aisle = 'Produce') => ({ id, name, quantity, unit, aisle });
const curry = {
  id: 'curry',
  title: 'Curry',
  servings: 2,
  ingredients: [ing('chicken', 'Chicken thighs', 350, 'g', 'Meat & fish'), ing('onion', 'Onion', 1, ''), ing('garlic', 'Garlic', 2, 'clove'), ing('salt', 'Salt', null, ''), ing('garlic', 'Garlic', 1, 'clove'), ing('cream', 'Double cream', 100, 'ml', 'Dairy & eggs')],
};
const pasta = { id: 'pasta', title: 'Pasta', servings: 4, ingredients: [ing('penne', 'Penne', 400, 'g', 'Pantry'), ing('feta', 'Feta', 200, 'g', 'Dairy & eggs'), ing('onion', 'Onion', 1, '')] };
const recipes = [curry, pasta] as never[];
const getRecipe = (id: string) => (recipes as { id: string }[]).find((r) => r.id === id) as never;

/** What the sheet's "Add N items" does for one recipe, the way the store does it. */
function addOne(list: ListItem[], recipeId: string, servings: number | undefined, pantry: string[] = []) {
  const groups = recipeGroups(getRecipe(recipeId), servings);
  const chosen = chosenFor(groups, startTicked(groups, pantry), false);
  let next = list;
  for (const c of chosen) if (c.ingredients.length) next = mergeIngredients(next, c.recipeId, c.ingredients as never, c.scale);
  return { list: next, promised: rowsFor(chosen as never) };
}

test('Groceries "Add tonight\'s ingredients": the empty list gets every row the button promised', () => {
  // The empty state passes the recipe's own servings.
  const { list, promised } = addOne([], 'curry', 2);
  assert.ok(promised > 0);
  assert.equal(list.length, promised);
  // Garlic twice is one row with the total; salt (a staple) starts unticked.
  assert.deepEqual(list.map((i) => i.name).sort(), ['Chicken thighs', 'Double cream', 'Garlic', 'Onion']);
  assert.equal(list.find((i) => i.name === 'Garlic')?.quantity, 3);
  assert.ok(list.every((i) => !i.checked && i.recipeIds.includes('curry')));
});

test('recipe page "Add to list": scaled to the servings shown, and what you have at home stays off', () => {
  const { list, promised } = addOne([], 'curry', 4, ['Onions']);
  assert.equal(list.length, promised);
  assert.equal(list.find((i) => i.name === 'Chicken thighs')?.quantity, 700);
  assert.equal(list.find((i) => i.name === 'Onion'), undefined);
  // No servings in the link: the recipe's own.
  assert.equal(addOne([], 'pasta', undefined).list.find((i) => i.name === 'Penne')?.quantity, 400);
});

test('adding again to a list that already has items grows them, never loses anything', () => {
  const first = addOne([], 'curry', 2).list;
  const { list } = addOne(first, 'pasta', 4);
  assert.equal(list.find((i) => i.name === 'Onion')?.quantity, 2);
  assert.ok(first.every((a) => list.some((b) => b.name === a.name)));
  assert.equal(list.length, 6);
});

test('Plan "Shop the week": every planned meal lands on the list, and only once', () => {
  const plan = { 0: { Dinner: 'curry' }, 2: { Dinner: 'pasta' } };
  const groups = weekGroups(plan, [], getRecipe, '2026-W51', ['Breakfast', 'Lunch', 'Dinner']);
  assert.deepEqual(groups.map((g) => g.recipe.id), ['curry', 'pasta']);
  const chosen = chosenFor(groups, startTicked(groups, []), true);
  const picked = new Set(chosen.flatMap((c) => c.ingredients.map((i) => `${c.recipeId}|${i.id}`)));
  const out = addWeekToList([] as ListItem[], plan, [], (id) => getRecipe(id)?.ingredients, '2026-W51', (r, i) => picked.has(`${r}|${i.id}`));
  assert.equal(out.list.length, rowsFor(chosen as never));
  assert.equal(out.meals, 2);
  // The sheet opened again offers nothing new.
  assert.deepEqual(weekGroups(plan, out.added, getRecipe, '2026-W51', ['Dinner']), []);
});
