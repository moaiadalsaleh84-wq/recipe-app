import assert from 'node:assert/strict';
import { test } from 'node:test';
import { quietDays, recapAt, recapText, weekLabel, weekRecap } from '../src/lib/weeklyRecap.ts';

const at = (m: number, d: number, h = 19) => new Date(2026, m, d, h).toISOString();
// Wednesday 30 Dec 2026: its Monday is 28 Dec, its Sunday 3 Jan 2027.
const wed = new Date(2026, 11, 30, 12);

test('the recap holds this week: dinners, rescued saves and new stamps, from real history', () => {
  const cooked = [{ date: at(11, 21), recipeId: 'old' }, { date: at(11, 28), recipeId: 'a' }, { date: at(11, 30), recipeId: 'b' }];
  const r = weekRecap({ cooked, rescues: [at(11, 30), at(11, 21)], earned: { 'dinners-5': at(11, 30), 'first-dinner': at(11, 21) }, week: '2026-12-28' });
  assert.equal(r.dinners, 2);
  assert.deepEqual(r.dishes.map((d) => d.recipeId), ['a', 'b']);
  assert.equal(r.rescued, 1);
  assert.deepEqual(r.stamps, ['dinners-5']);
});

test('a week of nothing is an empty recap', () => {
  const r = weekRecap({ cooked: [{ date: at(11, 21), recipeId: 'a' }], rescues: [], earned: {}, week: '2026-12-28' });
  assert.equal(r.dinners, 0);
  assert.equal(r.rescued, 0);
  assert.deepEqual(r.stamps, []);
});

test('it goes out on Sunday evening, when notifications are on and you cooked this week', () => {
  const when = recapAt({ now: wed, cookedThisWeek: 2, enabled: true });
  assert.ok(when);
  assert.equal(when.getDay(), 0);
  assert.equal(when.getHours(), 20);
  assert.equal(when.getDate(), 3);
});

test('nothing if you cooked nothing this week, or notifications are off', () => {
  assert.equal(recapAt({ now: wed, cookedThisWeek: 0, enabled: true }), null);
  assert.equal(recapAt({ now: wed, cookedThisWeek: 3, enabled: false }), null);
});

test('nothing once Sunday evening has passed', () => {
  assert.equal(recapAt({ now: new Date(2027, 0, 3, 21), cookedThisWeek: 3, enabled: true }), null);
  assert.ok(recapAt({ now: new Date(2027, 0, 3, 19), cookedThisWeek: 3, enabled: true }));
});

test('one Brio notification a day: the trial reminder wins, and the dinner idea steps aside', () => {
  assert.equal(recapAt({ now: wed, cookedThisWeek: 2, enabled: true, trialReminderDay: '2027-01-03' }), null);
  assert.ok(recapAt({ now: wed, cookedThisWeek: 2, enabled: true, trialReminderDay: '2027-01-02' }));
  assert.deepEqual(quietDays({ recapDay: '2027-01-03', trialReminderDay: '2027-01-01' }), ['2027-01-01', '2027-01-03']);
  assert.deepEqual(quietDays({ recapDay: null, trialReminderDay: null }), []);
});

test('friendly words, no guilt', () => {
  assert.deepEqual(recapText({ dinners: 3, rescued: 0 }), { title: 'Your week in the kitchen', body: 'You cooked 3 dinners. Take a look.' });
  assert.equal(recapText({ dinners: 1, rescued: 1 }).body, 'You cooked 1 dinner and rescued 1 dusty save. Take a look.');
  for (const t of [recapText({ dinners: 1, rescued: 0 }).body, recapText({ dinners: 4, rescued: 2 }).body]) assert.ok(!/miss|only|didn.t|forgot|streak|lost|fail/i.test(t));
});

test('the week as words', () => {
  assert.equal(weekLabel('2026-12-28'), '28 Dec to 3 Jan');
});

import { milestoneCard, recapCard } from '../src/lib/shareCards.ts';

const entry = (d: number) => ({ recipeId: `r${d}`, date: at(11, 28 + d), servings: 2 });
const days = (cooked: number[]) => Array.from({ length: 7 }, (_, i) => (cooked.includes(i) ? { entry: entry(i), title: `Dish ${i}` } : {}));

test('recap card: the headline, the Monday to Sunday row, only real lines', () => {
  const c = recapCard({ dinners: 3, rescued: 0, stamps: [], label: '28 Dec to 3 Jan', name: 'Sam', days: days([0, 1, 2]) });
  assert.deepEqual(c.lines, ['3 dinners', 'this week.']);
  assert.equal(c.days.length, 7);
  assert.deepEqual(c.days.map((d) => !!d.entry), [true, true, true, false, false, false, false]);
  assert.equal(c.rescuedLine, null);
  assert.deepEqual(c.stamps, []);
  assert.equal(c.by, 'SAM  ·  28 DEC TO 3 JAN');
  assert.equal(recapCard({ dinners: 1, rescued: 1, stamps: [], label: 'x', name: '', days: days([2]) }).lines[0], '1 dinner');
});

test('recap card: rescued saves and new stamps appear only when there are some, and it always fits', () => {
  const stamps = [{ id: 'dinners-5', title: '5 dinners' }, { id: 'first-rescue', title: 'First rescue' }, { id: 'full-week', title: 'A full week' }, { id: 'first-dinner', title: 'First dinner' }];
  const full = recapCard({ dinners: 7, rescued: 2, stamps, label: 'x', name: 'Sam', days: days([0, 1, 2, 3, 4, 5, 6]) });
  assert.equal(full.rescuedLine, '2 dusty saves rescued');
  assert.equal(full.stamps.length, 2, 'only as many as fit');
  assert.equal(full.moreStamps, 2);
  // Everything stacked fits the 382 points between the safe lines.
  const used = 22 + 2 * (full.size + 2) + 18 + 72 + 18 + 30 + full.stamps.length * 36 + 22 + full.dishes.length * 27 + (full.moreDishes ? 27 : 0);
  assert.ok(used <= 382, String(used));
  const lean = recapCard({ dinners: 2, rescued: 0, stamps: [], label: 'x', name: '', days: days([0, 4]) });
  assert.deepEqual(lean.dishes.map((d) => d.dow), ['Mon', 'Fri']);
  assert.equal(lean.moreDishes, 0);
});

test('share cards carry only real numbers', () => {
  const m = milestoneCard({ title: '5 dinners', how: 'Cook 5 dinners', date: at(11, 30), name: 'Sam' });
  assert.equal(m.line, 'Sam · 30 December 2026');
  assert.equal(m.date, '30 December 2026');
});
