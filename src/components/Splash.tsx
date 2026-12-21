import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { Wordmark } from './Wordmark';
import { EASE_OUT } from '../motion';
import { roles } from '../theme';

const HOLD_MS = 500;
const FADE_MS = 280;

/** The calm opening: the Brio wordmark on white, while Home gets ready under it. Then it fades away. */
/** Set once the splash starts to fade: what's underneath can begin to move, and be seen doing it. */
let leaving = false;
const waiting = new Set<() => void>();
export function useSplashLeaving() {
  const [now, setNow] = useState(leaving);
  useEffect(() => {
    if (leaving) return;
    const go = () => setNow(true);
    waiting.add(go);
    return () => void waiting.delete(go);
  }, []);
  return now;
}

export function Splash() {
  const [gone, setGone] = useState(false);
  const v = useSharedValue(1);
  useEffect(() => {
    v.set(withDelay(HOLD_MS, withTiming(0, { duration: FADE_MS, easing: EASE_OUT })));
    const fading = setTimeout(() => {
      leaving = true;
      waiting.forEach((go) => go());
    }, HOLD_MS);
    const id = setTimeout(() => setGone(true), HOLD_MS + FADE_MS + 60);
    return () => {
      clearTimeout(fading);
      clearTimeout(id);
    };
  }, [v]);
  const style = useAnimatedStyle(() => ({ opacity: v.get() }));
  if (gone) return null;
  return (
    <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, styles.page, style]} testID="splash">
      <Wordmark size={64} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  page: { backgroundColor: roles.bg, alignItems: 'center', justifyContent: 'center', zIndex: 2000 },
});
