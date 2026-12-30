import assert from 'node:assert/strict';
import { test } from 'node:test';
import { daysBetween, dustiestToShow, dustLabel, dustOf, dustStage, dustiest, rescuedAfter, savedOn, stampSaves } from '../src/lib/dust.ts';

const now = new Date(2026, 11, 24, 12);
const daysAgo = (n: number, hour = 9) => new Date(2026, 11, 24 - n, hour).toISOString();
const recipe = (id: string, extra: object = {}) => ({ id, ...extra }) as never;
const base = { saved: true, cooked: new Set<string>(), now };

test('the stage for each age: fresh until 14 days, then 14, 30 and 60', () => {
  const stages = [0, 1, 13, 14, 29, 30, 59, 60, 73, 400].map(dustStage);
  assert.deepEqual(stages, [0, 0, 0, 1, 1, 2, 2, 3, 3, 3]);
});

test('the labels say the real number of days', () => {
  assert.equal(dustLabel(13), null);
  assert.equal(dustLabel(18), 'Saved 18 days ago');
  assert.equal(dustLabel(41), 'Gathering dust · 41 days');
  assert.equal(dustLabel(73), 'Still waiting · 73 days');
});

test('days are calendar days, not 24-hour blocks', () => {
  assert.equal(daysBetween(new Date(2026, 11, 23, 23, 50).toISOString(), new Date(2026, 11, 24, 0, 10)), 1);
  assert.equal(daysBetween(new Date(2026, 11, 24, 8).toISOString(), now), 0);
  assert.equal(daysBetween('not a date', now), 0);
  assert.equal(daysBetween(daysAgo(-5), now), 0, 'never negative');
});

test('a saved, never-cooked recipe is dusty by its real save date', () => {
  const info = dustOf(recipe('a'), { ...base, savedAt: { a: daysAgo(41) } });
  assert.deepEqual(info, { days: 41, stage: 2, label: 'Gathering dust · 41 days' });
  assert.equal(dustOf(recipe('a'), { ...base, savedAt: { a: daysAgo(10) } }), null, 'fresh');
});

test('cooking it resets the dust for good', () => {
  const savedAt = { a: daysAgo(73) };
  assert.equal(dustOf(recipe('a'), { ...base, savedAt })?.stage, 3);
  assert.equal(dustOf(recipe('a'), { ...base, savedAt, cooked: new Set(['a']) }), null);
});

test('no save date, or not saved: no dust, nothing invented', () => {
  assert.equal(dustOf(recipe('a'), { ...base, savedAt: {} }), null);
  assert.equal(dustOf(recipe('a'), { ...base, saved: false, savedAt: { a: daysAgo(90) } }), null);
});

test('the Dusty saves toggle hides all of it', () => {
  const savedAt = { a: daysAgo(90) };
  assert.equal(dustOf(recipe('a'), { ...base, savedAt, on: true })?.stage, 3);
  assert.equal(dustOf(recipe('a'), { ...base, savedAt, on: false }), null);
  assert.equal(dustOf(recipe('a'), { ...base, savedAt })?.stage, 3, 'on by default');
});

test('your own recipes count from when they were added', () => {
  assert.equal(savedOn(recipe('x', { custom: true, addedAt: daysAgo(20) }), { x: daysAgo(2) }), daysAgo(20));
  const id = `my-${new Date(2026, 9, 1).getTime().toString(36)}-abcd`;
  assert.equal(new Date(savedOn(recipe(id, { custom: true }), {})!).getMonth(), 9);
  assert.equal(savedOn(recipe('built-in'), { 'built-in': daysAgo(3) }), daysAgo(3));
  assert.equal(savedOn(recipe('built-in'), {}), undefined);
});

test('the dustiest come first, the fresh ones are left out', () => {
  const list = [recipe('a'), recipe('b'), recipe('c'), recipe('d')];
  const savedAt = { a: daysAgo(20), b: daysAgo(80), c: daysAgo(3), d: daysAgo(45) };
  const out = dustiest(list, (r) => dustOf(r, { ...base, savedAt }));
  assert.deepEqual(out.map((x) => x.recipe.id), ['b', 'd', 'a']);
});

test('rescued after N days: only the first cook, and only if it was dusty', () => {
  const r = recipe('a');
  const savedAt = { a: daysAgo(41) };
  assert.equal(rescuedAfter(r, { savedAt, cooks: [], at: now }), 41);
  assert.equal(rescuedAfter(r, { savedAt, cooks: [daysAgo(1)], at: now }), null, 'cooked before');
  assert.equal(rescuedAfter(r, { savedAt, cooks: [now.toISOString()], at: now }), 41, 'its own stamp is not an earlier cook');
  assert.equal(rescuedAfter(r, { savedAt: { a: daysAgo(5) }, cooks: [], at: now }), null, 'not dusty yet');
  assert.equal(rescuedAfter(r, { savedAt: {}, cooks: [], at: now }), null, 'no date');
});

test('saves from before dates were kept start counting today', () => {
  const out = stampSaves(['a', 'b'], { a: daysAgo(30) }, now);
  assert.equal(out.a, daysAgo(30));
  assert.equal(daysBetween(out.b, now), 0);
  const same = { a: daysAgo(3) };
  assert.equal(stampSaves(['a'], same, now), same, 'nothing to add');
});

test('Today shows the dustiest save, but not the one that is already tonight\'s dinner', () => {
  const list = [recipe('a'), recipe('b'), recipe('c')];
  const savedAt = { a: daysAgo(90), b: daysAgo(60), c: daysAgo(20) };
  const out = dustiest(list, (r) => dustOf(r, { ...base, savedAt }));
  assert.equal(dustiestToShow(out, { saved: ['a', 'b', 'c'] })?.recipe.id, 'a');
  assert.equal(dustiestToShow(out, { saved: ['a', 'b', 'c'], shown: 'a' })?.recipe.id, 'b', 'the next dustiest');
  assert.equal(dustiestToShow(out.slice(0, 1), { saved: ['a'], shown: 'a' }), undefined, 'none left: no card');
  assert.equal(dustiestToShow(out, { saved: ['c'] })?.recipe.id, 'c', 'only saves count');
});
