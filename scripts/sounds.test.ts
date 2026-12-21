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
