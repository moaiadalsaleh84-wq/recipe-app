import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const FILES = ['tick', 'celebrate', 'stamp', 'success', 'timer-chime', 'timer-alarm'];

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

/** The samples of a 16-bit mono PCM .wav. */
function samples(name: string) {
  const b = readFileSync(new URL(`../assets/sounds/${name}.wav`, import.meta.url));
  let at = 12;
  while (at < b.length) {
    const id = b.toString('ascii', at, at + 4);
    const size = b.readUInt32LE(at + 4);
    if (id === 'data') return Array.from({ length: size / 2 }, (_, i) => b.readInt16LE(at + 8 + i * 2) / 32768);
    at += 8 + size + (size % 2);
  }
  throw new Error('no data');
}

test('the tick is a short, quiet, low tock', () => {
  const s = samples('tick');
  assert.ok(s.length / 44100 <= 0.1, 'short: about 60 ms of sound, never more than 0.1 s');
  const peak = Math.max(...s.map(Math.abs));
  assert.ok(peak <= 0.25, `quiet (peak ${peak})`);
  assert.ok(peak >= 0.05, 'still audible');
  // Low: most of the energy is slow (few zero crossings: under ~700 Hz on average).
  let crossings = 0;
  for (let i = 1; i < s.length; i++) if (s[i - 1] < 0 !== s[i] < 0) crossings++;
  assert.ok((crossings / 2) / (s.length / 44100) < 700, 'low pitched');
  // Most of the sound is gone by 60 ms.
  const tail = s.slice(Math.floor(0.06 * 44100)).reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  assert.ok(tail < peak * 0.25, 'dies away by about 60 ms');
});

test('every tap on a checklist gives a haptic; all done is a soft success haptic and no sound', () => {
  assert.deepEqual(gatherFeedback(false, false), { haptic: 'tap', sound: 'tick' });
  assert.deepEqual(gatherFeedback(true, false), { haptic: 'tap', sound: null });
  assert.deepEqual(gatherFeedback(false, true), { haptic: 'success', sound: null });
  assert.deepEqual(gatherFeedback(true, true), { haptic: 'tap', sound: null });
});

test('the tick sound has a pool of 4 players taking turns, loaded ahead, never awaited', () => {
  const src = readFileSync(new URL('../src/lib/sounds.ts', import.meta.url), 'utf8');
  assert.match(src, /tick: 4/);
  assert.match(src, /export function preloadSounds/);
  // playSound never awaits anything.
  const play = src.slice(src.indexOf('export function playSound'), src.indexOf('/** Finishing a recipe. */'));
  assert.ok(!/await /.test(play));
  // Everything that ticks loads it when its screen opens.
  for (const f of ['app/cook/[id].tsx', 'app/cook-ingredients.tsx', 'app/recipe/[id].tsx', 'app/(tabs)/groceries/index.tsx']) {
    assert.match(readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), /preloadSounds\(\)/, f);
  }
});

test('players take turns, round and round', () => {
  const src = readFileSync(new URL('../src/lib/sounds.ts', import.meta.url), 'utf8');
  assert.match(src, /nextPlayer = \(last: number, size: number\) => \(last \+ 1\) % size/);
  const next = (last: number, size: number) => (last + 1) % size;
  let i = -1;
  const seen: number[] = [];
  for (let n = 0; n < 9; n++) seen.push((i = next(i, 4)));
  assert.deepEqual(seen, [0, 1, 2, 3, 0, 1, 2, 3, 0]);
});
