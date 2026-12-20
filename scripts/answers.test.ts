import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyProfile, type Profile } from '../src/data/onboarding.ts';
import { answersOf, DEFAULTS, dinnerPatch, restartedProfile } from '../src/lib/answers.ts';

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
  assert.deepEqual(p, { ...emptyProfile, sounds: false, foxName: undefined, streakSaver: undefined });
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
