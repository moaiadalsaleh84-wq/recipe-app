import assert from 'node:assert/strict';
import { test } from 'node:test';
import { duration } from '../src/lib/text.ts';
import { iconRow, needLine, whyPicked } from '../src/lib/whyTonight.ts';

test('the reasons are real: time, then your diet or your time limit, then where it came from', () => {
  assert.deepEqual(whyPicked({ minutes: 45, maxMinutes: 60, diets: ['Vegetarian'], fitsDiet: true, origin: 'saves' }), [duration(45), 'Fits your diet', 'From your saves']);
  assert.deepEqual(whyPicked({ minutes: 45, maxMinutes: 60, diets: [], fitsDiet: true, origin: 'brio' }), ['Within your 60 min', 'From Brio']);
  assert.deepEqual(whyPicked({ minutes: 20, maxMinutes: Infinity, diets: [], fitsDiet: true, origin: 'plan' }), [duration(20), 'In your first week']);
});

test('the time is never said twice', () => {
  const chips = whyPicked({ minutes: 45, maxMinutes: 45, diets: [], fitsDiet: true, origin: 'brio' });
  assert.deepEqual(chips, ['Within your 45 min', 'From Brio']);
  assert.ok(!chips.includes(duration(45)));
});

test('no claim that is not true: no diet chip when it does not fit or none is set, no time chip when it is over the limit', () => {
  assert.ok(!whyPicked({ minutes: 45, maxMinutes: 60, diets: ['Vegan'], fitsDiet: false, origin: 'brio' }).includes('Fits your diet'));
  assert.ok(!whyPicked({ minutes: 90, maxMinutes: 30, diets: [], fitsDiet: true, origin: 'brio' }).some((c) => c.startsWith('Within')));
  assert.ok(whyPicked({ minutes: 45, maxMinutes: 60, diets: ['Vegetarian'], fitsDiet: true, origin: 'saves' }).length <= 3);
});

test('"You\'ll need 7 things"', () => {
  assert.equal(needLine(7), 'You’ll need 7 things');
  assert.equal(needLine(1), 'You’ll need 1 thing');
});

test('a row of icons: all of them when they fit, else some and "+N" in the last place', () => {
  assert.deepEqual(iconRow(5, 6), { shown: 5, more: 0 });
  assert.deepEqual(iconRow(6, 6), { shown: 6, more: 0 });
  assert.deepEqual(iconRow(10, 6), { shown: 5, more: 5 });
  assert.deepEqual(iconRow(9, 7), { shown: 6, more: 3 });
  assert.deepEqual(iconRow(0, 6), { shown: 0, more: 0 });
});
