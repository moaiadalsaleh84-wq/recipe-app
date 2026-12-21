/** Onboarding walked through with answers that are not the defaults: each one is what's saved at the end. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyProfile, type Profile } from '../src/data/onboarding.ts';
import { answersOf, dinnerPatch, ideasPatch, shownDefaults } from '../src/lib/answers.ts';
import { formatTime, SLOTS, slotAt } from '../src/lib/dinnerTime.ts';

test('every answer picked on the way is the one saved', () => {
  let p: Profile = { ...emptyProfile };
  const set = (patch: Partial<Profile>) => (p = { ...p, ...patch });
  /** A screen appears: it saves what it shows, then they pick, and Continue saves what's on screen again. */
  const screen = (step: string, pick: Partial<Profile>) => {
    set(shownDefaults(p, step));
    set(pick);
    set(shownDefaults(p, step));
  };
  screen('ideas', ideasPatch(p, true));
  screen('household', { household: 4 });
  screen('diet', { diets: ['Vegetarian', 'Dairy free'] });
  screen('weeknight', { maxMinutes: 30, weekendsLonger: false });
  screen('when', { dinnerTime: '20:00', nightsPerWeek: 2 });
  set(dinnerPatch(p, p.reminder.enabled));
  screen('name', { name: 'Sam' });

  const a = answersOf(p);
  assert.deepEqual(
    [a.household, a.diets, a.maxMinutes, a.weekendsLonger, a.dinnerTime, a.nightsPerWeek, p.name],
    [4, ['Vegetarian', 'Dairy free'], 30, false, '20:00', 2, 'Sam'],
  );
  assert.deepEqual(p.reminder, { enabled: true, time: '19:00' });
});

test('the dinner wheel saves the time it rests on', () => {
  for (const row of [46, 56]) for (const [i, slot] of SLOTS.entries()) assert.equal(slotAt(i * row, row), slot);
  assert.equal(slotAt(-30, 56), '16:00');
  assert.equal(slotAt(10_000, 56), '22:00');
});

test('one time format: 24 or 12 hours, as the phone says', () => {
  assert.equal(formatTime('17:30', true), '17:30');
  assert.equal(formatTime('17:30', false), '5:30\u00a0PM');
  assert.equal(formatTime('00:05', false), '12:05\u00a0AM');
  assert.equal(formatTime('12:00', false), '12:00\u00a0PM');
});
