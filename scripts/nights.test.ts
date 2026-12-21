import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { Recipe } from '../src/data/mock.ts';
import { shownWeek, weekPlan } from '../src/lib/dinnerPlan.ts';
import { dayKey, firstWeek, replan } from '../src/lib/firstWeek.ts';
import { brioPick, COOK_NIGHT, misfit, sheetSections, NIGHT_OFF, nextOption, splitPicks, withPick, type Picks } from '../src/lib/nights.ts';

import { fromPantryPop, type PantryPopFile } from '../src/lib/pantryPopImport.ts';

const brio = fromPantryPop(JSON.parse(readFileSync(new URL('../data/pantry-pop-recipes.json', import.meta.url), 'utf8')) as PantryPopFile, () => 'Other');

const mk = (id: string, minutes = 20, name = 'tomato') => ({ id, title: id, minutes, category: 'Dinner', tags: [], ingredients: [{ name }], nutrition: { calories: 500, protein: 20, carbs: 30, fat: 10 }, calories: 500, difficulty: 'Easy' }) as unknown as Recipe;
const ours = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => mk(id));
const slow = mk('slow', 60, 'butter');
const get = (id: string) => [...ours, slow].find((r) => r.id === id);
// Monday 21 December 2026: three nights, so Monday, Wednesday, Friday.
const now = new Date(2026, 11, 21, 9);
const base = { now, nights: 3, maxMinutes: 45, weekendsLonger: true, saved: [], cooked: [], ours };
const plan = (picks: Picks, input: Partial<Parameters<typeof weekPlan>[0]> = {}) => {
  const { dishes, off, on } = splitPicks(picks, get);
  return weekPlan({ ...base, ...input, picks: dishes, off, on });
};
const at = (days: ReturnType<typeof weekPlan>, date: number) => days.find((d) => d.date.getDate() === date)!;

test('swap a night: your choice is the dinner, and no other night takes the same dish', () => {
  const days = plan(withPick({}, '2026-12-23', 'slow', now));
  assert.equal(at(days, 23).recipe?.id, 'slow');
  assert.equal(days.filter((d) => d.recipe?.id === 'slow').length, 1);
  assert.equal(days.filter((d) => d.recipe).length, 3);
});

test('turn a night off into a dinner, and make a night off', () => {
  assert.equal(at(plan({}), 22).cooking, false);
  const dinner = plan(withPick({}, '2026-12-22', 'e', now));
  assert.deepEqual([at(dinner, 22).cooking, at(dinner, 22).recipe?.id], [true, 'e']);
  // "Cook this night" with nothing named: a cooking night the plan fills.
  assert.ok(at(plan({ '2026-12-22': COOK_NIGHT }), 22).recipe);
  const off = plan(withPick({}, '2026-12-23', NIGHT_OFF, now));
  assert.deepEqual([at(off, 23).cooking, at(off, 23).recipe], [false, undefined]);
  // All the rest of the week off: still this week, so it can be turned back on.
  const none = splitPicks({ '2026-12-21': NIGHT_OFF, '2026-12-23': NIGHT_OFF, '2026-12-25': NIGHT_OFF }, get);
  assert.equal(shownWeek({ ...base, off: none.off }).next, false);
});

test('your choices survive a replan and are never moved', () => {
  const answers = { nights: 3, maxMinutes: 45, weekendsLonger: true, recipes: ours, diets: [] as string[] };
  const accepted = firstWeek({ now, ...answers }).flatMap((d) => (d.recipe ? [{ date: dayKey(d.date), recipeId: d.recipe.id }] : []));
  const picks = { '2026-12-22': 'slow', '2026-12-23': NIGHT_OFF, '2026-12-25': accepted[0].recipeId };
  // A changed answer plans the week again: fewer minutes, more nights.
  for (const change of [{ maxMinutes: 15 }, { nights: 6 }]) {
    const next = replan(accepted, { ...answers, ...change }, now, '2026-12-21');
    const planned = Object.fromEntries(next.map((x) => [x.date, get(x.recipeId)!]));
    const days = plan(picks, { planned, nights: change.nights ?? 3, maxMinutes: change.maxMinutes ?? 45, firstNight: '2026-12-21' });
    assert.equal(at(days, 22).recipe?.id, 'slow');
    assert.equal(at(days, 23).cooking, false);
    assert.equal(at(days, 25).recipe?.id, accepted[0].recipeId);
  }
  // Shuffling another night leaves this one alone.
  assert.equal(at(plan(withPick(picks, '2026-12-24', 'g', now)), 22).recipe?.id, 'slow');
});

test('a choice outside your diet or time is allowed, with a note', () => {
  const answers = { diets: ['Dairy free'], maxMinutes: 45, weekendsLonger: true };
  assert.equal(misfit(slow, new Date(2026, 11, 22), answers), 'Takes 60 min · Has dairy');
  assert.equal(misfit(slow, new Date(2026, 11, 26), answers), 'Has dairy'); // weekends can take longer
  assert.equal(misfit(ours[0], new Date(2026, 11, 22), answers), undefined);
  // We can't see gluten in a recipe without flags: only that it isn't marked free of it.
  assert.equal(misfit(ours[0], new Date(2026, 11, 22), { ...answers, diets: ['Gluten free'] }), 'Not marked gluten-free');
});

test('shuffle walks down the list, skipping dishes on other nights, and days long gone are forgotten', () => {
  assert.equal(nextOption(ours, 'a', new Set(['b']))?.id, 'c');
  assert.equal(nextOption(ours, 'g', new Set())?.id, 'a');
  assert.equal(nextOption([ours[0]], 'a', new Set()), undefined);
  assert.deepEqual(withPick({ '2026-11-01': 'a', '2026-12-20': 'b' }, '2026-12-22', 'c', now), { '2026-12-20': 'b', '2026-12-22': 'c' });
});

test('search finds our own recipes typos too, under their own heading', () => {
  const saves = brio.filter((r) => r.id === 'shakshuka');
  const found = sheetSections(saves, brio, 'chicken');
  assert.deepEqual(found.saves, []);
  assert.ok(['chicken-birria-tacos', 'korean-fried-chicken', 'creamy-tomato-chicken'].every((id) => found.brio.some((r) => r.id === id)));
  for (const typo of ['chiken', 'Chike']) assert.ok(sheetSections([], brio, typo).brio.some((r) => r.id === 'creamy-tomato-chicken'), typo);
  // A save is listed once.
  assert.ok(!found.brio.some((r) => r.id === 'shakshuka'));
  assert.ok(!sheetSections(saves, brio, '').brio.some((r) => r.id === 'shakshuka'));
  assert.equal(sheetSections(saves, brio, '').brio.length, brio.length - 1);
});

test('picking one of ours works, and "Let Brio pick" turns a night off on', () => {
  const getBrio = (id: string) => brio.find((r) => r.id === id);
  const days = (picks: Picks) => {
    const { dishes, off, on } = splitPicks(picks, getBrio);
    return weekPlan({ ...base, ours: brio.filter((r) => r.category === 'Dinner'), picks: dishes, off, on });
  };
  assert.equal(at(days(withPick({}, '2026-12-22', 'chicken-birria-tacos', now)), 22).recipe?.id, 'chicken-birria-tacos');
  assert.equal(at(days({}), 22).cooking, false);
  const picked = brioPick(brio, undefined, new Set([brio[0].id]));
  assert.equal(picked, brio[1].id);
  assert.equal(at(days(withPick({ '2026-12-22': NIGHT_OFF }, '2026-12-22', picked, now)), 22).recipe?.id, brio[1].id);
  // Nothing fits: still a cooking night.
  assert.equal(brioPick([], undefined, new Set()), COOK_NIGHT);
});
