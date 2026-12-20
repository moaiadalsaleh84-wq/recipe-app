/**
 * The words of a step that name an ingredient are found (and only those), once each, and nothing is lost.
 * Run: node --test scripts/stepMentions.test.ts
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stepMentions } from '../src/lib/stepMentions.ts';

const ing = (id: string, name: string) => ({ id, name, quantity: 1, unit: '', aisle: 'Other' }) as never;
const butterChicken = [ing('chicken', 'Chicken thighs'), ing('yogurt', 'Greek yogurt'), ing('butter', 'Butter'), ing('passata', 'Passata'), ing('masala', 'Garam masala'), ing('cream', 'Double cream')];

const marked = (text: string, list = butterChicken) => stepMentions(text, list).filter((m) => m.ingredient).map((m) => `${m.text}=${(m.ingredient as { id: string }).id}`);
const joined = (text: string, list = butterChicken) => stepMentions(text, list).map((m) => m.text).join('');

test('the words that name an ingredient are marked', () => {
  assert.deepEqual(marked('Mix the chicken with the yogurt, garam masala and a little salt.'), ['chicken=chicken', 'yogurt=yogurt', 'garam masala=masala']);
  assert.deepEqual(marked('Melt the butter in the pan. Add the passata and cook gently.'), ['butter=butter', 'passata=passata']);
});

test('the whole name wins over a part of it, and plurals count', () => {
  assert.deepEqual(marked('Fry the chicken thighs until dark.'), ['chicken thighs=chicken']);
  assert.deepEqual(marked('Stir in the Greek yogurt.'), ['Greek yogurt=yogurt']);
});

test('each ingredient is marked once, where it is first named', () => {
  assert.deepEqual(marked('Add the chicken. Turn the chicken over.'), ['chicken=chicken']);
});

test('nothing is lost: the pieces put back together are the step', () => {
  for (const step of ['Mix the chicken with the yogurt, garam masala and a little salt. Leave it for 15 minutes.', 'Stir in the cream and the chicken. Cook gently for 10 more minutes. Serve with rice.', '', 'No ingredients here.']) {
    assert.equal(joined(step), step);
  }
});

test('words that are not an ingredient of this recipe are left alone', () => {
  assert.deepEqual(marked('Serve with rice and a little salt.'), []);
  assert.deepEqual(marked('Heat the pan.', [ing('chicken', 'Chicken thighs')]), []);
});

test('a letter-for-letter match only: "butter" is not found inside "butterfly"', () => {
  assert.deepEqual(marked('Butterfly the chicken.'), ['chicken=chicken']);
});

test('a word that ends in y is found in the plural too', () => {
  assert.deepEqual(marked('Fold in the cherries.', [ing('cherry', 'Cherry')]), ['cherries=cherry']);
});

test('two pieces of names side by side ("cheese cream sauce") are not marked as two ingredients', () => {
  const list = [ing('cheese', 'Cheddar cheese'), ing('cream', 'Double cream'), ing('pasta', 'Penne')];
  assert.deepEqual(marked('Stir the cheese cream sauce into the penne.', list), ['penne=pasta']);
  // Real names still are: the whole name, or a single word on its own.
  assert.deepEqual(marked('Stir in the cheddar cheese, then the cream.', list), ['cheddar cheese=cheese', 'cream=cream']);
});
