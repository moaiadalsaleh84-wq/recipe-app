import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyProfile, type Profile } from '../src/data/onboarding.ts';
import { firstWeek } from '../src/lib/firstWeek.ts';
import { answersOf, DEFAULTS, dinnerPatch, ideasPatch, restartedProfile } from '../src/lib/answers.ts';

const old: Profile = {
  ...emptyProfile,
  name: 'Old',
  sounds: false,
  diets: ['Halal', 'No pork'],
  household: 6,
  dinnerTime: '18:00',
  nightsPerWeek: 4,
  maxMinutes: 15,
  weekendsLonger: false,
  sources: ['videos'],
  savedCount: 'many',
  cookedShare: 'few',
  blockers: ['what'],
  dealSignedAt: '2026-12-01T10:00:00.000Z',
  firstWeek: [{ date: '2026-12-07', recipeId: 'x' }],
  reminder: { enabled: true, time: '17:00' },
};

test('restart forgets every answer and keeps only settings', () => {
  const p = restartedProfile(old);
  assert.deepEqual(p, { ...emptyProfile, sounds: false });
  assert.deepEqual(answersOf(p), { ...DEFAULTS, diets: [] });
});

test('“Not now” still saves the chosen time and nights', () => {
  const picked = { ...restartedProfile(old), nightsPerWeek: 3, dinnerTime: '18:30' };
  const saved = { ...picked, ...dinnerPatch(picked, false) };
  assert.equal(saved.dinnerTime, '18:30');
  assert.equal(saved.nightsPerWeek, 3);
  assert.deepEqual(saved.reminder, { enabled: false, time: '17:30' });
  assert.deepEqual(answersOf(saved).diets, []);
});

test('an untouched dinner screen saves what it showed', () => {
  const p = restartedProfile(old);
  assert.deepEqual(dinnerPatch(p, true), { dinnerTime: '18:30', nightsPerWeek: 3, reminder: { enabled: true, time: '17:30' } });
});

test('the deal, the first week and the reminder all read the one answer they picked', () => {
  const picked: Profile = { ...emptyProfile, name: 'Sam', household: 2, maxMinutes: 45, dinnerTime: '18:30', nightsPerWeek: 3 };
  const after = { ...picked, ...dinnerPatch(picked, true) };
  const seen = answersOf(after);
  assert.equal(seen.nightsPerWeek, 3);
  assert.equal(seen.dinnerTime, '18:30');
  assert.equal(after.reminder?.time, '17:30'); // the idea comes an hour before the dinner they picked
  const mk = (id: string, minutes: number) => ({ id, title: id, minutes, category: 'Dinner', tags: [], ingredients: [{ name: 'tomato' }], nutrition: { calories: 500, protein: 20, carbs: 30, fat: 10 }, calories: 500, difficulty: 'Easy' }) as never;
  const week = firstWeek({ now: new Date(2026, 11, 20), nights: seen.nightsPerWeek, maxMinutes: seen.maxMinutes, weekendsLonger: seen.weekendsLonger, recipes: [mk('a', 20), mk('b', 30), mk('c', 40), mk('biryani', 75), mk('d', 25)], diets: [] });
  assert.equal(week.filter((d) => d.recipe).length, 3);
  assert.ok(week.every((d) => !d.recipe || d.recipe.minutes <= 45));
});

test('what a question screen shows by default is saved, even if never touched', async () => {
  const { shownDefaults } = await import('../src/lib/answers.ts');
  const fresh: Profile = { ...emptyProfile, name: 'Sam' };
  assert.deepEqual(shownDefaults(fresh, 'when'), { dinnerTime: '18:30', nightsPerWeek: 3 });
  assert.deepEqual(shownDefaults(fresh, 'weeknight'), { maxMinutes: 45, weekendsLonger: true });
  assert.deepEqual(shownDefaults(fresh, 'household'), { household: 2 });
  assert.deepEqual(shownDefaults(fresh, 'name'), {});
  // An answer that is already there is never replaced.
  assert.deepEqual(shownDefaults({ ...fresh, dinnerTime: '20:00' }, 'when'), { nightsPerWeek: 3 });
  // Restarting forgets the old answers, so the screen and the saved value agree on the defaults again.
  const old: Profile = { ...fresh, dinnerTime: '17:30', nightsPerWeek: 5, maxMinutes: 60 };
  const again = { ...restartedProfile(old), ...shownDefaults(restartedProfile(old), 'when') };
  assert.equal(again.dinnerTime, '18:30');
  assert.equal(again.nightsPerWeek, 3);
});

test('the early yes turns the idea on without answering dinner; the dinner picked later moves its time', () => {
  const early = { ...emptyProfile, ...ideasPatch(emptyProfile, true) };
  assert.deepEqual(early.reminder, { enabled: true, time: '17:30' });
  assert.equal(early.dinnerTime, null);
  const later = dinnerPatch({ ...early, dinnerTime: '20:00' }, early.reminder.enabled);
  assert.deepEqual(later.reminder, { enabled: true, time: '19:00' });
});
