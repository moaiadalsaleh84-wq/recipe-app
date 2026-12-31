import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const FILES = ['celebrate', 'stamp', 'success', 'timer-chime', 'timer-alarm'];

/** Seconds of sound in a PCM .wav file. */
function seconds(name: string) {
  const b = readFileSync(new URL(`../assets/sounds/${name}.wav`, import.meta.url));
  assert.equal(b.toString('ascii', 0, 4), 'RIFF', name);
  let at = 12;
  let rate = 0;
  while (at < b.length) {
    const id = b.toString('ascii', at, at + 4);
    const size = b.readUInt32LE(at + 4);
    if (id === 'fmt ') rate = b.readUInt32LE(at + 16);
    if (id === 'data') return size / rate;
    at += 8 + size + (size % 2);
  }
  throw new Error(`${name}: no sound data`);
}

test('every app sound is there and a real .wav (also a bought replacement)', () => {
  for (const name of FILES) assert.ok(seconds(name) > 0, name);
});

test('the notification sound is under iOS’s 30 second limit', () => {
  assert.ok(seconds('timer-alarm') < 30);
});

import { gatherFeedback } from '../src/lib/gatherFeedback.ts';

test('ticking a checklist has no sound, only a haptic (a soft success one when everything is ticked)', () => {
  assert.deepEqual(gatherFeedback(false, false), { haptic: 'tap' });
  assert.deepEqual(gatherFeedback(true, false), { haptic: 'tap' });
  assert.deepEqual(gatherFeedback(false, true), { haptic: 'success' });
  assert.deepEqual(gatherFeedback(true, true), { haptic: 'tap' });
  const src = readFileSync(new URL('../src/lib/sounds.ts', import.meta.url), 'utf8');
  assert.ok(!/tick/.test(src.replace(/\/\*[\s\S]*?\*\//g, '')), 'no tick sound in the player');
  for (const f of ['app/cook/[id].tsx', 'app/cook-ingredients.tsx', 'app/recipe/[id].tsx', 'app/(tabs)/groceries/index.tsx', 'state/cookSession.ts']) {
    assert.ok(!/playSound\('tick'\)/.test(readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8')), f);
  }
});

test('players take turns, round and round', () => {
  const src = readFileSync(new URL('../src/lib/sounds.ts', import.meta.url), 'utf8');
  assert.match(src, /nextPlayer = \(last: number, size: number\) => \(last \+ 1\) % size/);
});
