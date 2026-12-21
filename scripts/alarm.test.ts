import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { HIT_FIRST_MS, alarmLoop } from '../src/lib/alarmLoop.ts';

function phone() {
  const on = { sound: false, vibration: false, hits: 0 };
  const loop = alarmLoop({
    hit: () => void on.hits++,
    playSound: () => void (on.sound = true),
    stopSound: () => void (on.sound = false),
    vibrate: () => void (on.vibration = true),
    cancelVibration: () => void (on.vibration = false),
  });
  return { on, loop };
}

test('ringing: one hit, sound at once, then the vibration, and it keeps going', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const { on, loop } = phone();
  loop.start();
  assert.deepEqual(on, { sound: true, vibration: false, hits: 1 });
  mock.timers.tick(10 * 60_000);
  assert.deepEqual(on, { sound: true, vibration: true, hits: 1 });
  mock.timers.reset();
});

test('Stop silences sound and vibration, whenever it is tapped', () => {
  for (const after of [0, HIT_FIRST_MS - 1, HIT_FIRST_MS, 90_000]) {
    mock.timers.enable({ apis: ['setTimeout'] });
    const { on, loop } = phone();
    loop.start();
    mock.timers.tick(after);
    loop.stop();
    mock.timers.tick(10_000);
    loop.resume(); // coming back to the app must not bring it back
    assert.equal(on.sound, false, `sound after ${after} ms`);
    assert.equal(on.vibration, false, `vibration after ${after} ms`);
    mock.timers.reset();
  }
});

test('a second timer finishing rings once, and one Stop ends it', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const { on, loop } = phone();
  loop.start();
  loop.start();
  loop.stop();
  mock.timers.tick(10_000);
  assert.deepEqual([on.sound, on.vibration], [false, false]);
  mock.timers.reset();
});
