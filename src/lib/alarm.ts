import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { useCallback, useEffect, useRef } from 'react';
import { haptics } from './haptics';
import { markAlarmRinging, soundsEnabled } from './sounds';

const CHIME = require('../../assets/sounds/timer-chime.wav');
/** Stop ringing on its own after this long, in case nobody is in the kitchen. */
const MAX_RING_MS = 60_000;
const BUZZ_EVERY_MS = 1900;

/**
 * Kitchen-timer alarm: a looping chime plus repeated vibration until stopped.
 * Quiet when the phone is on silent (the owner's choice): it still vibrates. Lowers other audio instead of cutting it off.
 */
export function useAlarm() {
  const player = useRef<AudioPlayer | null>(null);
  const buzz = useRef<ReturnType<typeof setInterval>>(undefined);
  const autoStop = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Load once when the screen opens so the chime starts instantly; release on leave.
  useEffect(() => {
    try {
      player.current = createAudioPlayer(CHIME);
    } catch {
      player.current = null;
    }
    return () => {
      clearInterval(buzz.current);
      clearTimeout(autoStop.current);
      try {
        player.current?.remove();
      } catch {
        // already released
      }
      player.current = null;
    };
  }, []);

  const stop = useCallback(() => {
    markAlarmRinging(false);
    clearInterval(buzz.current);
    clearTimeout(autoStop.current);
    try {
      player.current?.pause();
    } catch {
      // nothing playing
    }
  }, []);

  const start = useCallback(() => {
    // Done: a success tap right away; the chime only when Settings → Sounds is on.
    haptics.success();
    const p = player.current;
    if (p && soundsEnabled()) {
      markAlarmRinging(true);
      setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'duckOthers' }).catch(() => {});
      try {
        p.loop = true;
        p.seekTo(0).catch(() => {});
        p.play();
      } catch {
        // No sound available (e.g. a browser blocking autoplay); vibration and visuals still work.
      }
    }
    clearInterval(buzz.current);
    buzz.current = setInterval(() => haptics.warning(), BUZZ_EVERY_MS);
    clearTimeout(autoStop.current);
    autoStop.current = setTimeout(stop, MAX_RING_MS);
  }, [stop]);

  return { start, stop };
}
