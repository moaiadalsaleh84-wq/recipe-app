/**
 * Every ingredient gets a small icon; the right one when we know it, its aisle's when we don't; and every icon has its file.
 * Run: node --test scripts/ingredientIcons.test.ts
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ICON_SOURCES, iconSourceNames, ingredientIcon } from '../src/lib/ingredientIcons.ts';

test('common ingredients get their own icon', () => {
  const expect: Record<string, string> = {
    'Chicken thighs': 'chicken', Garlic: 'garlic', 'Garlic cloves': 'garlic', 'Red onion': 'onion', 'Cherry tomatoes': 'tomato', Passata: 'tomato',
    Broccoli: 'broccoli', Avocado: 'avocado', Cucumber: 'cucumber', Courgette: 'cucumber', Sweetcorn: 'corn', Banana: 'banana', Prawns: 'shrimp',
    Bacon: 'bacon', 'Beef mince': 'meat', 'Sirloin steak': 'meat', 'Chickpeas': 'beans', Almonds: 'nuts', 'Black olives': 'olive', Salt: 'salt',
    'Sea salt': 'salt', 'Flour tortillas': 'dough', 'Red chilli': 'chili', Gochujang: 'chili', 'Tomato ketchup': 'sauce', 'Chicken stock': 'sauce', 'Tomato puree': 'sauce',
    'Soy sauce': 'sauce', 'Olive oil': 'olive', Feta: 'cheese', 'Greek yogurt': 'yogurt', Butter: 'butter', 'Double cream': 'milk', Penne: 'pasta',
    'Basmati rice': 'rice', 'Brioche buns': 'bun', 'Puff pastry': 'pastry', Honey: 'honey', 'Garam masala': 'spice', Basil: 'herb', Eggs: 'egg',
  };
  const wrong = Object.entries(expect).filter(([n, k]) => ingredientIcon(n) !== k).map(([n, k]) => `${n}: ${ingredientIcon(n)}, expected ${k}`);
  assert.deepEqual(wrong, []);
});

test('an ingredient we do not know gets its aisle icon, and always something', () => {
  assert.equal(ingredientIcon('Mystery thing', 'Produce'), 'vegetable');
  assert.equal(ingredientIcon('Mystery thing', 'Meat & Fish'), 'protein');
  assert.equal(ingredientIcon('Mystery thing', 'Dairy & Eggs'), 'dairy');
  assert.equal(ingredientIcon('Mystery thing', 'Bakery'), 'bakery');
  assert.equal(ingredientIcon('Mystery thing', 'Pantry'), 'pantry');
  assert.equal(ingredientIcon('Mystery thing'), 'other');
  assert.equal(ingredientIcon('', 'Other'), 'other');
});

test('every built-in ingredient has an icon that exists, and the aisle fallback is never used for a known food', () => {
  const src = readFileSync(new URL('../src/data/mock.ts', import.meta.url), 'utf8');
  const names = [...new Set([...src.matchAll(/name: '((?:[^'\\]|\\.)*)', quantity/g)].map((m) => m[1]))];
  assert.ok(names.length > 50);
  const aisle = new Set(['vegetable', 'protein', 'dairy', 'bakery', 'pantry', 'other']);
  const plain = names.filter((n) => aisle.has(ingredientIcon(n)));
  assert.deepEqual(plain, [], 'these built-in ingredients only get an aisle icon');
});

test('every icon has its picture, and the credits list the sources', () => {
  for (const key of Object.keys(ICON_SOURCES)) assert.ok(existsSync(new URL(`../assets/ingredient-icons/${key}.png`, import.meta.url)), `${key}.png is missing`);
  assert.ok(existsSync(new URL('../assets/ingredient-icons/LICENSE-fluent-emoji.txt', import.meta.url)));
  assert.ok(iconSourceNames().length > 40);
});
