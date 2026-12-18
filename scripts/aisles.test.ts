/**
 * The grocery list's aisles: every ingredient in the part of the store you'd find it.
 *
 * Run: node --test scripts/aisles.test.ts
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { shopAisle, type ShopAisle } from '../src/lib/aisles.ts';

const expected: Record<ShopAisle, string[]> = {
  Spices: [
    'Salt', 'Kosher salt for the chicken', 'Salt to taste', 'Pepper', 'Black pepper', 'Freshly ground black pepper', 'Chili flakes', 'Red pepper flakes', 'Garlic powder', 'Onion powder', 'Cayenne pepper', 'Smoked paprika', 'Ground ginger',
    'Garam masala', 'Dried oregano', 'Bay leaves',
  ],
  Pantry: [
    'Cornstarch', 'Dried cranberries', 'Mayo', 'Mayonnaise', 'Chicken stock', 'Beef broth', 'Tomato paste', 'Canned chopped tomatoes', 'Coconut milk', 'Peanut butter', 'Soy sauce', 'Fish sauce',
    'Olive oil (for frying)', 'Egg noodles', 'Bread flour', 'Black beans', 'Basmati rice', 'Cream of tartar', 'Hummus', 'Couscous', 'Breadcrumbs',
  ],
  'Meat & fish': ['Sirloin steak', 'Chicken', 'Boneless skinless chicken thighs', 'Chicken breasts, cut in strips', 'Ground beef (20% fat)', 'Ground lamb (or beef)', 'Salmon fillets', 'Shrimp', 'Bacon', 'Anchovies'],
  Produce: ['Bell pepper', 'Red bell pepper', 'Red peppers', 'Peppers', 'Garlic', 'Garlic cloves', 'Red onion', 'Fresh ginger', 'Fresh basil', 'Jalapeño', 'Red chili', 'Green chilies', 'Lemon juice', 'Sweet potatoes', 'Cherry tomatoes', 'Butter lettuce', 'Eggplant', 'Green beans', 'Mushrooms', 'Bean sprouts'],
  'Dairy & eggs': ['Eggs', 'Butter, melted', 'Greek yogurt', 'Heavy cream', 'Cream cheese', 'Grated parmesan', 'Oat milk', 'Buttermilk'],
  Bakery: ['Brioche buns', 'Naan', 'Small flour tortillas (15 cm)', 'Pita breads', 'Puff pastry', 'Sourdough slices'],
  Frozen: ['Frozen peas', 'Frozen pork or chicken dumplings', 'Vanilla ice cream', 'Frozen shelled edamame'],
  Other: ['Paper towels', 'Bin bags', 'Dishwasher tablets'],
};

for (const [aisle, names] of Object.entries(expected)) {
  test(aisle, () => {
    for (const n of names) assert.equal(shopAisle(n), aisle, n);
  });
}

test('an unknown name keeps the aisle it was saved with', () => {
  assert.equal(shopAisle('Dragon thing', 'Meat & Fish'), 'Meat & fish');
  assert.equal(shopAisle('Dragon thing', 'Other'), 'Other');
  // A known one is corrected, so lists saved before this still sort right.
  assert.equal(shopAisle('Black pepper', 'Produce'), 'Spices');
  assert.equal(shopAisle('Dragon thing', 'Pantry'), 'Pantry');
});

test('every ingredient of the built-in recipes has an aisle', () => {
  const file = JSON.parse(readFileSync(new URL('../data/pantry-pop-recipes.json', import.meta.url), 'utf8'));
  const names = new Set<string>((file.recipes ?? file).flatMap((r: { ingredients?: { name: string }[] }) => (r.ingredients ?? []).map((i) => i.name)));
  assert.ok(names.size > 100);
  assert.deepEqual([...names].filter((n) => shopAisle(n) === 'Other'), []);
});
