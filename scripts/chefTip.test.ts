/** Cook mode's chef's tips: only on a step about the same thing, never twice. Run: node --test scripts/chefTip.test.ts */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { tipsForSteps } from '../src/lib/chefTip.ts';

const PAN = /^Heat the pan before the oil/;

test('the cookies: an oven step never gets the pan tip', () => {
  const steps = ['Melt the butter in a pan until golden.', 'Mix in the sugar.', 'Heat the oven to 165–170°C and line a baking pan.', 'Bake for 12 minutes.'];
  const tips = tipsForSteps(steps, 'any').map((s) => s.tip);
  assert.ok(!tips[2] && !tips[3], JSON.stringify(tips));
});
test('a pan step does', () => {
  assert.match(tipsForSteps(['Heat the oil in a large pan.'], 'any')[0].tip ?? '', PAN);
});
test('nothing fits: no tip', () => {
  assert.deepEqual(tipsForSteps(['Whisk the flour and sugar.', 'Chill overnight.'], 'any').map((s) => s.tip), [null, null]);
});
test('the same tip is a tip once; after that it stays in the step', () => {
  const step = 'Add the garlic. Don’t let it burn.';
  const out = tipsForSteps([step, step], 'any');
  assert.equal(out[0].tip, 'Don’t let it burn.');
  assert.deepEqual(out[1], { main: step, tip: null });
});
test('no recipe in the app shows a tip twice', () => {
  const data = JSON.parse(readFileSync(new URL('../data/pantry-pop-recipes.json', import.meta.url), 'utf8'));
  for (const r of data.recipes ?? data) {
    const steps = r.steps.map((s: string | { text?: string; instruction?: string }) => (typeof s === 'string' ? s : (s.text ?? s.instruction ?? '')));
    for (const key of ['chicken', 'pasta', 'egg', 'cheese', 'any'] as const) {
      const tips = tipsForSteps(steps, key).map((s) => s.tip).filter(Boolean);
      assert.equal(new Set(tips).size, tips.length, r.title);
    }
  }
});

test('tips never turn up where they make no sense', () => {
  const tip = (step: string, key: 'chicken' | 'pasta' | 'any') => tipsForSteps([step], key)[0].tip ?? '';
  assert.doesNotMatch(tip('Warm the honey in a small pan and brush it over the chicken.', 'chicken'), /Pat chicken dry/);
  assert.doesNotMatch(tip('Fill with chicken and cheese, fold and fry until crisp.', 'chicken'), /Pat chicken dry/);
  assert.doesNotMatch(tip('Slice the chicken into strips and coat with oil.', 'chicken'), /rest for 5 minutes/);
  assert.doesNotMatch(tip('Heat the oil in a deep, heavy pan.', 'any'), PAN);
  assert.doesNotMatch(tip('Toast the buns in a very hot pan.', 'any'), PAN);
  assert.doesNotMatch(tip('Toss in the penne with a splash of pasta water.', 'pasta'), /pasta water|Salt pasta/);
  assert.match(tip('Fry the chicken in a hot pan. Tip: let extra marinade drip off.', 'chicken'), /^Let extra marinade/);
});
