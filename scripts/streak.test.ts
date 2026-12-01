// Streak rules: a day counts if at least one meal was finished in Cook Mode that day (local time);
// the streak runs up to today or yesterday (not broken until today ends).
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.TZ = 'America/Los_Angeles';
const { streakOf, streakInfo } = await import('../src/lib/progress.ts');

// Local noon on a given day of November 2026.
const at = (day: number, h = 12, m = 0) => new Date(2026, 10, day, h, m);
const iso = (d: Date) => d.toISOString();

test('cooked today (and the two days before): 3', () => {
  const now = at(21, 18);
  assert.equal(streakOf([iso(at(21, 9)), iso(at(20)), iso(at(19))], now), 3);
  assert.equal(streakOf([iso(at(21, 9))], now), 1);
});

test('cooked yesterday but not yet today: still alive', () => {
  const now = at(21, 18);
  assert.equal(streakOf([iso(at(20)), iso(at(19))], now), 2);
});

test('a gap of two days breaks it', () => {
  const now = at(21, 18);
  assert.equal(streakOf([iso(at(18)), iso(at(17))], now), 0);
  // Today after a two-day gap starts again at 1.
  assert.equal(streakOf([iso(at(21, 8)), iso(at(18)), iso(at(17))], now), 1);
});

test('Streak Freeze: one missed day is forgiven, once a week', () => {
  const now = at(21, 18);
  // Missed yesterday (20), not cooked yet today: the freeze keeps 19 and 18 alive.
  assert.equal(streakOf([iso(at(19)), iso(at(18))], now), 2);
  // Cooked today, missed 20: 21 + 19 + 18.
  assert.equal(streakOf([iso(at(21, 8)), iso(at(19)), iso(at(18))], now), 3);
  // A second missed day within the same week ends it at the first gap that can't be frozen.
  assert.equal(streakOf([iso(at(21, 8)), iso(at(19)), iso(at(17))], now), 2);
  // The frozen day is reported (for "Streak Freeze saved your streak").
  assert.equal(streakInfo([iso(at(21, 8)), iso(at(19))], now).frozen.length, 1);
});

test('local midnight decides the day, not UTC', () => {
  // 11:30 pm Nov 20 in Los Angeles is already Nov 21 in UTC: it still counts for Nov 20 here.
  const lateNight = at(20, 23, 30);
  assert.equal(lateNight.toISOString().slice(0, 10), '2026-11-21');
  const justAfterMidnight = at(21, 0, 30);
  assert.equal(streakOf([iso(lateNight)], justAfterMidnight), 1, 'yesterday (local) keeps it alive');
  assert.equal(streakOf([iso(lateNight), iso(at(19))], justAfterMidnight), 2);
  // Two meals either side of local midnight are two days.
  assert.equal(streakOf([iso(lateNight), iso(at(21, 0, 10))], at(21, 1)), 2);
  // Several meals on one day count once.
  assert.equal(streakOf([iso(at(21, 8)), iso(at(21, 13)), iso(at(21, 19))], at(21, 20)), 1);
});

// Redesign: freezes you use yourself, leftovers, and the weekly challenge.
const { freezesLeft, challengeProgress, isoWeek } = await import('../src/lib/progress.ts');

test('a freeze used today keeps the streak without adding a day', () => {
  const now = at(27, 20);
  const cooked = [iso(at(26)), iso(at(25)), iso(at(24))];
  assert.equal(streakOf(cooked, now, [iso(at(27, 19))]), 3);
  // Tomorrow, after cooking: the frozen day is bridged.
  assert.equal(streakOf([iso(at(28, 19)), ...cooked], at(28, 21), [iso(at(27, 19))]), 4);
});

test('one freeze a week', () => {
  const now = at(27, 20);
  const cooked = [iso(at(26)), iso(at(25))];
  assert.equal(freezesLeft(cooked, [], now), 1);
  assert.equal(freezesLeft(cooked, [iso(at(27, 19))], now), 0);
  assert.equal(freezesLeft(cooked, [iso(at(19))], now), 1);
});

test('weekly challenge counts different days this week (Mon–Sun)', () => {
  // Fri 27 Nov 2026; the week starts Mon 23.
  const now = at(27, 20);
  const dates = [iso(at(24)), iso(at(25)), iso(at(25, 19)), iso(at(26)), iso(at(22))];
  assert.deepEqual(challengeProgress(dates, now), { done: 3, goal: 5, complete: false });
  assert.equal(isoWeek(now).week, 48);
  assert.equal(isoWeek(now).key, '2026-W48');
});

test('levels: Line Cook is Level 4, Sous Chef Level 5 (redesign numbering)', async () => {
  const { levelFor } = await import('../src/lib/progress.ts');
  assert.equal(levelFor(460).level, 4);
  assert.equal(levelFor(460).title, 'Line Cook');
  assert.equal(levelFor(460).toNext, 40);
  assert.equal(levelFor(460).next?.title, 'Sous Chef');
  assert.equal(levelFor(610).level, 5);
  assert.equal(levelFor(0).level, 1);
});

test('longest streak and the weekly recap', async () => {
  const { longestStreak } = await import('../src/lib/progress.ts');
  const { recapFor, recapWeek, weekRange } = await import('../src/lib/recap.ts');
  assert.equal(longestStreak([iso(at(2)), iso(at(3)), iso(at(5)), iso(at(9)), iso(at(10)), iso(at(11)), iso(at(11, 20))]), 3);
  // Monday 30 Nov: last week (23–29) is recapped; Sunday 29 at 8 pm: this week.
  assert.equal(recapWeek(at(30, 9)).getDate(), 23);
  assert.equal(recapWeek(at(29, 20)).getDate(), 23);
  assert.equal(recapWeek(at(29, 12)).getDate(), 16);
  const cooked = [
    { recipeId: 'a', date: iso(at(24)), servings: 4, rating: 'yum' as const },
    { recipeId: 'b', date: iso(at(25)), servings: 4, rating: 'amazing' as const },
    { recipeId: 'a', date: iso(at(26)), servings: 4 },
    { recipeId: 'c', date: iso(at(20)), servings: 4 },
  ];
  const r = recapFor(cooked, at(23, 0), true);
  assert.equal(r.dinners, 3);
  assert.equal(r.newRecipes, 2);
  assert.equal(r.xp, 3 * 50 + 100);
  assert.equal(r.top?.recipeId, 'b');
  assert.equal(r.bestRun, 3);
  assert.equal(weekRange(r.monday, r.sunday), '23–29 Nov');
});

test('reminder tones', async () => {
  const { toneText } = await import('../src/lib/reminderTone.ts');
  const c = { title: 'Margherita Pizza', minutes: 50, have: 2, needed: 5, streak: 3 };
  assert.equal(toneText('cheeky', 'pantry', c), 'You have 2 of 5 things for pizza. That’s basically 40% of a pizza.');
  assert.equal(toneText('cheeky', 'streak', c), 'Your 3-day streak called. It says it misses you.');
  assert.equal(toneText('cheeky', 'idea', c), 'The pizza has been staring at me for an hour. Your move.');
  const bites = { ...c, title: 'Garlic Butter Steak Bites', have: 1, needed: 4 };
  assert.equal(toneText('cheeky', 'idea', bites), 'The garlic butter steak bites have been staring at me for an hour. Your move.');
  assert.equal(toneText('cheeky', 'pantry', bites), 'You have 1 of 4 things for garlic butter steak bites. That’s basically 25% of garlic butter steak bites.');
  assert.match(toneText('cheeky', 'pantry', { ...c, title: 'Egg Fried Rice' }), /40% of fried rice\.$/);
  assert.match(toneText('gentle', 'idea', c), /^Tonight’s idea: Margherita Pizza/);
  assert.match(toneText('dramatic', 'streak', c), /fading/);
});
