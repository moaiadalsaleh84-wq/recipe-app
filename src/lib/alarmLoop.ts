/**
 * What a ringing timer does, without the phone parts (those are in alarm.ts), so Node can test that Stop always
 * silences everything (scripts/alarm.test.ts).
 */

/** The system vibration: buzz, buzz (about a second of it), pause, over and over. iOS fixes each buzz at ~0.4 s. */
export const VIBRATION_PATTERN = [0, 450, 1050];
/** The one strong haptic hit gets a moment of its own before the long buzzing starts. */
export const HIT_FIRST_MS = 200;

export type AlarmDevice = {
  hit: () => void;
  playSound: () => void;
  stopSound: () => void;
  /** Vibrate in this pattern until cancelled. */
  vibrate: (pattern: number[]) => void;
  cancelVibration: () => void;
};

export function alarmLoop(device: AlarmDevice) {
  let ringing = false;
  let pending: ReturnType<typeof setTimeout> | undefined;

  const stop = () => {
    ringing = false;
    clearTimeout(pending);
    device.cancelVibration();
    device.stopSound();
  };

  return {
    /** Rings until stop(). A second timer finishing starts it over, never on top. */
    start() {
      stop();
      ringing = true;
      device.hit();
      device.playSound();
      pending = setTimeout(() => device.vibrate(VIBRATION_PATTERN), HIT_FIRST_MS);
    },
    stop,
    /** Back in the app: iOS may have paused the sound meanwhile. */
    resume() {
      if (ringing) device.playSound();
    },
  };
}
