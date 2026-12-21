import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { useEffect, useMemo, useRef } from 'react';
import { AppState, Vibration } from 'react-native';
import { alarmLoop } from './alarmLoop';
import { haptics } from './haptics';
import { markAlarmRinging, soundsEnabled } from './sounds';

const CHIME = require('../../assets/sounds/timer-chime.wav');

/**
 * Kitchen-timer alarm: a looping sound plus the iPhone's own long vibration, until stopped.
 * One strong haptic hit at the start. Plays even when the phone is on silent (a timer must be heard);
 * Settings → Sounds still turns the sound off. Lowers other audio instead of cutting it off.
 */
export function useAlarm() {
  const current = useRef<ReturnType<typeof alarmLoop> | null>(null);

  // Set up once when the app opens, so the sound starts instantly.
  useEffect(() => {
    let player: AudioPlayer | null = null;
    try {
      player = createAudioPlayer(CHIME);
    } catch {
      player = null;
    }
    const loop = alarmLoop({
      hit: haptics.alarm,
      playSound: () => {
        if (!player || !soundsEnabled()) return;
        markAlarmRinging(true);
        setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'duckOthers' }).catch(() => {});
        try {
          player.loop = true;
          player.seekTo(0).catch(() => {});
          player.play();
        } catch {
          // No sound available (e.g. a browser blocking autoplay); vibration and visuals still work.
        }
      },
      stopSound: () => {
        markAlarmRinging(false);
        try {
          player?.pause();
        } catch {
          // nothing playing
        }
      },
      // Cancel first: iOS ignores a new vibration while one is still repeating.
      vibrate: (pattern) => {
        Vibration.cancel();
        Vibration.vibrate(pattern, true);
      },
      cancelVibration: () => Vibration.cancel(),
    });
    current.current = loop;
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') loop.resume();
    });
    return () => {
      sub.remove();
      loop.stop();
      current.current = null;
      try {
        player?.remove();
      } catch {
        // already released
      }
    };
  }, []);

  return useMemo(() => ({ start: () => current.current?.start(), stop: () => current.current?.stop() }), []);
}
