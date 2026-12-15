import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MILESTONE_LINES, dishWord, foxLine, foxLineNow, lineCount, situations } from '../src/components/mascot/lineBank.ts';

const SMALL = new Set(['empty']);
const full = { fox: 'Pip', you: 'Sam', dish: 'Chicken Fried Rice', minutes: 25, have: 3, needed: 7, streak: 4, lost: 6, days: 4, lastDish: 'Butter Chicken', favorite: 'Butter Chicken', best: 9, count: 12, dinners: 2, step: 3, steps: 6, source: 'TikTok', hour: 18 };
const bare = { fox: 'Pip' };

test('every situation has 15+ lines (the small ones excepted)', () => {
  for (const s of situations) if (!SMALL.has(s)) assert.ok(lineCount(s) >= 15, `${s}: ${lineCount(s)}`);
});

test('no line ever shows undefined, NaN or an empty string', () => {
  for (const s of situations)
    for (const vars of [full, bare, { ...full, have: 0 }, { ...full, have: 7 }, { ...full, hour: 8 }])
      for (let seed = 0; seed < 40; seed++) {
        const line = foxLine(s, vars, String(seed));
        assert.ok(line.length > 0, `${s} empty`);
        assert.doesNotMatch(line, /undefined|NaN|null/, `${s}: ${line}`);
      }
});

test('the same seed gives the same line; taps never repeat twice in a row', () => {
  assert.equal(foxLine('streakExtended', full, 'x'), foxLine('streakExtended', full, 'x'));
  let prev = '';
  for (let i = 0; i < 50; i++) {
    const l = foxLineNow('streakExtended', full);
    assert.notEqual(l, prev);
    prev = l;
  }
});

test('fried rice is "fried rice", never a bowl', () => {
  assert.equal(dishWord('Chicken Fried Rice'), 'fried rice');
  for (let seed = 0; seed < 60; seed++) assert.doesNotMatch(foxLine('streakExtended', { ...full, dish: 'Chicken Fried Rice' }, String(seed)), /bowl night/i);
});

test('each streak milestone has its own line', () => {
  for (const d of [3, 7, 14, 30, 50, 100]) assert.ok(MILESTONE_LINES[d]({ you: 'Sam' }).length > 10);
});
