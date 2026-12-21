/** The diet filter shows only recipes that fit every choice, checked on our own recipes. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { AVOID, DIETS, HOW_EAT, picked } from '../src/lib/answers.ts';
import { fitsDiet } from '../src/lib/onboardingPicks.ts';

type Raw = { title: string; diet: { vegetarian: boolean; vegan: boolean; dairyFree: boolean }; tags: string[]; ingredients: { name: string }[] };
const file = JSON.parse(readFileSync(new URL('../data/pantry-pop-recipes.json', import.meta.url), 'utf8')) as { recipes: Raw[] };
const recipes = file.recipes.map((r) => ({ ...r, ingredients: r.ingredients.map((i) => ({ ...i })) })) as never[];

test('Vegetarian + Dairy free still shows the recipes that are both', () => {
  const fit = (recipes as unknown as Raw[]).filter((r) => fitsDiet(r as never, ['Vegetarian', 'Dairy free']));
  const both = (recipes as unknown as Raw[]).filter((r) => r.diet.vegetarian && r.diet.dairyFree);
  assert.ok(both.length > 0);
  assert.deepEqual(fit.map((r) => r.title), both.map((r) => r.title));
});

test('every diet choice is in one of the two groups', () => {
  assert.equal(DIETS.length, HOW_EAT.length + AVOID.length);
  assert.equal(new Set(DIETS.map(([id]) => id)).size, DIETS.length);
  assert.equal(picked(AVOID, ['Vegetarian', 'Dairy free']), 'Dairy-free');
  assert.equal(picked(HOW_EAT, ['Vegetarian', 'Dairy free']), 'Vegetarian');
});
