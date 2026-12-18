import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { Wordmark } from './Wordmark';
import { EASE_OUT } from '../motion';
import { roles } from '../theme';

const HOLD_MS = 500;
const FADE_MS = 280;

/** The calm opening: the Brio wordmark on white, while Home gets ready under it. Then it fades away. */
export function Splash() {
  const [gone, setGone] = useState(false);
  const v = useSharedValue(1);
  useEffect(() => {
    v.set(withDelay(HOLD_MS, withTiming(0, { duration: FADE_MS, easing: EASE_OUT })));
    const id = setTimeout(() => setGone(true), HOLD_MS + FADE_MS + 60);
    return () => clearTimeout(id);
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
