import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CookedEntry } from '../src/data/mock.ts';
import { dishRow, dishSize, firstName, fitTitle, headlineSize, monthCard, monthGrid, rescueCard, savedVsCooked, shortDate, stampCard } from '../src/lib/shareCards.ts';

const now = new Date(2026, 11, 30, 12);
const cook = (day: number, id = 'a', month = 11): CookedEntry => ({ recipeId: id, servings: 2, date: new Date(2026, month, day, 19).toISOString() });

test('Saved vs Cooked uses the real counts', () => {
  const c = savedVsCooked({ saved: 214, cooked: 12, name: 'Moaiad Alsaleh', now, dishes: [] });
  assert.deepEqual(c.lines, ['Saved 214.', 'Cooked 12.']);
  assert.equal(c.month, 'December 2026');
  assert.equal(c.name, 'Moaiad');
});

test('Saved vs Cooked with nothing cooked: honest, and kind', () => {
  const c = savedVsCooked({ saved: 5, cooked: 0, name: '', now, dishes: [] });
  assert.deepEqual(c.lines, ['Saved 5.', 'Cooked 0.']);
  assert.equal(c.name, '');
  assert.ok(!/never|fail|lazy|shame/i.test(c.note));
  const empty = savedVsCooked({ saved: 0, cooked: 0, name: '', now, dishes: [] });
  assert.deepEqual(empty.lines, ['Saved 0.', 'Cooked 0.']);
});

test('the dish row: cooked first, then the dustiest, at most six', () => {
  const dishes = [
    { id: 'a', cooked: false, stage: 1 as const },
    { id: 'b', cooked: true, stage: 0 as const },
    { id: 'c', cooked: false, stage: 3 as const },
    { id: 'd', cooked: false, stage: 0 as const },
    { id: 'e', cooked: true, stage: 0 as const },
    { id: 'f', cooked: false, stage: 2 as const },
    { id: 'g', cooked: false, stage: 3 as const },
  ];
  assert.deepEqual(dishRow(dishes).map((d) => d.id), ['b', 'e', 'c', 'g', 'f', 'a']);
  assert.deepEqual(dishRow([]), [], 'no dishes, no row');
});

test('long names are cut so they fit a card', () => {
  assert.equal(firstName('Maximiliano-Bartholomew Smith', 10), 'Maximilia…');
  assert.equal(firstName('  Sam  Jones '), 'Sam');
  assert.equal(firstName(''), '');
  const long = 'Slow-roasted Crispy Skin Chicken Thighs with Lemon, Garlic, Thyme and Honey Glaze';
  assert.ok(fitTitle(long).length <= 44 && fitTitle(long).endsWith('…'));
  assert.equal(fitTitle('Shakshuka'), 'Shakshuka');
  assert.equal(fitTitle('   '), 'A dinner you cooked');
});

test('the month card counts only that month, and says 1 dinner for one', () => {
  const entries = [cook(3), cook(10), cook(5, 'b', 10), cook(28, 'c', 11)];
  const m = monthCard({ cooked: entries, month: now, name: 'Sam' });
  assert.equal(m.count, 3);
  assert.equal(m.headline, '3 dinners cooked in December');
  assert.deepEqual(m.stamps.map((s) => new Date(s.date).getDate()), [3, 10, 28], 'oldest first');
  assert.equal(monthCard({ cooked: [cook(3)], month: now, name: '' }).headline, '1 dinner cooked in December');
});

test('the month card with no dinners', () => {
  const m = monthCard({ cooked: [cook(5, 'b', 10)], month: now, name: 'Sam' });
  assert.equal(m.count, 0);
  assert.equal(m.headline, 'No dinners cooked in December yet');
  assert.deepEqual(m.stamps, []);
});

test('a busy month shows a capped grid and says how many more', () => {
  const entries = Array.from({ length: 31 }, (_, i) => cook(i + 1));
  const m = monthCard({ cooked: entries, month: now, name: 'Sam', max: 30 });
  assert.equal(m.stamps.length, 30);
  assert.equal(m.more, 1);
  assert.equal(m.count, 31);
});

test('the rescue card uses the real days', () => {
  const r = rescueCard({ days: 41, title: 'Butter Chicken', date: new Date(2026, 11, 30, 19).toISOString(), saved: new Date(2026, 9, 18, 9).toISOString(), name: 'Sam' });
  assert.equal(r.headline, 'Rescued after 41 days.');
  assert.equal(r.date, '30 December 2026');
  assert.equal(r.savedLabel, 'Saved 18 Oct');
  assert.equal(r.cookedLabel, 'Cooked 30 Dec');
  assert.equal(rescueCard({ days: 1, title: 'x', date: now.toISOString(), saved: now.toISOString(), name: '' }).headline, 'Rescued after 1 day.');
});

test('the stamp card names who cooked it, or says it was at home', () => {
  const date = new Date(2026, 11, 30, 19).toISOString();
  assert.equal(stampCard({ title: 'Shakshuka', date, name: 'Moaiad' }).by, 'Cooked by Moaiad');
  assert.equal(stampCard({ title: 'Shakshuka', date, name: '  ' }).by, 'Cooked at home');
  assert.equal(stampCard({ title: 'Shakshuka', date, name: 'Moaiad' }).date, '30 December 2026');
});

test('the big title and the by-line', () => {
  const m = monthCard({ cooked: [cook(3), cook(10)], month: now, name: 'Sam' });
  assert.deepEqual(m.lines, ['December.', '2 dinners.']);
  assert.deepEqual(monthCard({ cooked: [cook(3)], month: now, name: '' }).lines, ['December.', '1 dinner.']);
  assert.deepEqual(monthCard({ cooked: [], month: now, name: '' }).lines, ['December.', 'No dinners yet.']);
  const date = new Date(2026, 11, 14, 19).toISOString();
  assert.equal(stampCard({ title: 'Shakshuka', date, name: 'Sam' }).line, 'Cooked by Sam · 14 Dec');
  assert.equal(shortDate(date), '14 Dec');
});

test('the calendar: Monday to Sunday, every day, the dinners on their days', () => {
  // 1 December 2026 is a Tuesday.
  const weeks = monthGrid(now, [cook(3), cook(14), cook(14, 'b'), cook(5, 'x', 10)]);
  assert.equal(weeks.length, 5);
  assert.ok(weeks.every((w) => w.length === 7));
  assert.equal(weeks[0][0], null);
  assert.equal(weeks[0][1]?.day, 1);
  const all = weeks.flat().filter((d) => d !== null);
  assert.deepEqual(all.map((d) => d!.day), Array.from({ length: 31 }, (_, i) => i + 1));
  assert.deepEqual(all.filter((d) => d!.entry).map((d) => d!.day), [3, 14], 'only this month, one stamp per day');
  assert.equal(weeks.at(-1)!.at(-1), null, 'ends on a Thursday: the rest of the week is empty');
  // A month of six weeks (August 2026 starts on a Saturday).
  assert.equal(monthGrid(new Date(2026, 7, 10), []).length, 6);
  // February 2027 starts on a Monday and has 28 days: exactly four weeks.
  assert.equal(monthGrid(new Date(2027, 1, 1), []).length, 4);
});

test('the headline type is as big as the longest line allows', () => {
  assert.equal(headlineSize(['Saved 6.', 'Cooked 4.']), 69);
  assert.ok(headlineSize(['Saved 214.', 'Cooked 1280.']) < 69);
  // The widest digits are about 0.46 of the size: the longest line always fits in 312 points.
  for (const n of [0, 4, 12, 214, 1280, 99999]) {
    const lines = [`Saved ${n + 5}.`, `Cooked ${n}.`];
    assert.ok(Math.max(...lines.map((l) => l.length)) * 0.46 * headlineSize(lines) <= 312, `fits for ${n}`);
  }
  assert.ok(headlineSize(['Saved 1000000.', 'Cooked 999999.']) >= 44, 'never too small to read');
  assert.equal(savedVsCooked({ saved: 6, cooked: 4, name: '', now, dishes: [] }).size, 69);
  assert.equal(dishSize(2), 92);
  assert.equal(dishSize(6), 82);
});
