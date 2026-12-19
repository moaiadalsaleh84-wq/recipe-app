import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dinnerStamp, stampLook } from '../src/lib/stampSeed.ts';

const dinner = { date: '2026-12-18T18:30:00.000Z', recipeId: 'butter-chicken' };

test('the same dinner always gets the same stamp', () => {
  assert.deepEqual(stampLook(dinnerStamp(dinner).seed, 'date'), stampLook(dinnerStamp({ ...dinner }).seed, 'date'));
});

test('another recipe or another date looks different', () => {
  const look = (d: typeof dinner) => JSON.stringify(stampLook(dinnerStamp(d).seed, 'date'));
  assert.notEqual(look(dinner), look({ ...dinner, recipeId: 'pizza' }));
  assert.notEqual(look(dinner), look({ ...dinner, date: '2026-12-19T18:30:00.000Z' }));
});

test('angles lean both ways, never straight, and fades stay readable', () => {
  const looks = Array.from({ length: 500 }, (_, i) => stampLook(`dinner-${i}`, 'date'));
  assert.ok(looks.every((l) => Math.abs(l.angle) >= 4 && Math.abs(l.angle) <= 15));
  assert.ok(looks.some((l) => l.angle > 0) && looks.some((l) => l.angle < 0));
  assert.ok(looks.every((l) => l.fade >= 0.25 && l.fade <= 0.45));
  assert.ok(new Set(looks.map((l) => l.angle)).size > 100);
});

test('the words are the day and the short month', () => {
  const s = dinnerStamp({ date: '2026-12-18T12:00:00', recipeId: 'x' });
  assert.equal(s.day, '18');
  assert.equal(s.month, 'dec');
});
