import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

/**
 * Soft app sounds, all made by scripts/make-sounds.py: a short, low wooden "tock" when you check something off (taking it off is silent; one sound for every checklist),
 * a muted marimba arpeggio when a list is done, a low thump when a stamp lands. They follow the phone's silent switch and
 * mix with your music (unlike the timer alarm). Settings → Sounds turns them off (on by default).
 * If sound isn't available (e.g. a browser blocking autoplay), nothing happens.
 */
const FILES = {
  success: require('../../assets/sounds/success.wav'),
  tick: require('../../assets/sounds/tick.wav'),
  celebrate: require('../../assets/sounds/celebrate.wav'),
  stamp: require('../../assets/sounds/stamp.wav'),
} as const;
export type SoundName = keyof typeof FILES;

/**
 * How many players take turns for each sound. A tick can come many times a second: with one player each tap has to wait for
 * the last one to rewind, and some are lost. With a few in turn, every tap starts at once on a player that is free.
 */
const POOL: Record<SoundName, number> = { tick: 4, success: 1, celebrate: 1, stamp: 2 };
const pools: Partial<Record<SoundName, AudioPlayer[]>> = {};
const turn: Partial<Record<SoundName, number>> = {};
let enabled = true;
let alarmRinging = false;
let modeReady = false;

/** Which player is next: round and round. */
export const nextPlayer = (last: number, size: number) => (last + 1) % size;

function ready() {
  if (!modeReady && !alarmRinging) {
    modeReady = true;
    setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
  }
}

function pool(name: SoundName): AudioPlayer[] {
  return (pools[name] ??= Array.from({ length: POOL[name] }, () => createAudioPlayer(FILES[name])));
}

/** Loads sounds before they are needed, when a screen that plays them opens, so the first tap is as quick as the rest. */
export function preloadSounds(names: SoundName[] = ['tick']) {
  if (!enabled) return;
  try {
    ready();
    for (const n of names) pool(n);
  } catch {
    // No sound here.
  }
}

/** Settings → Sounds. */
export function setSoundsEnabled(on: boolean) {
  enabled = on;
}

/** Settings → Sounds is on (the timer chime follows it too). */
export const soundsEnabled = () => enabled;

/** The timer alarm lowers your music; while it rings, app sounds leave its audio mode alone. */
export function markAlarmRinging(on: boolean) {
  alarmRinging = on;
  if (!on) modeReady = false;
}

/** Plays at once on the next player in turn; never waits for a sound before the tap does its work. */
export function playSound(name: SoundName) {
  if (!enabled) return;
  try {
    ready();
    const list = pool(name);
    const i = nextPlayer(turn[name] ?? -1, list.length);
    turn[name] = i;
    const player = list[i];
    // Not awaited: rewinding and playing are fire and forget.
    player.seekTo(0).catch(() => {});
    player.play();
  } catch {
    // No sound here: the visuals and haptics still happen.
  }
}

/** Finishing a recipe. */
export const playSuccess = () => playSound('success');
