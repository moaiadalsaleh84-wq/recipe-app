/**
 * Small moving pieces shared by several screens (the springs and helpers they use live in src/motion.ts):
 *   FadeUp      a block that fades up 8pt after a delay
 *   HeartPop    the heart's tiny pulse (max 1.1)
 *   SelectPop   a quick pop when something becomes the chosen one
 *   FloatHeart  one small heart that floats up and fades
 */
import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { EASE_OUT, popTo, reducedFade } from '../motion';
import { roles } from '../theme';
import { heartMotion } from '../theme/motion';
import { Icon } from './Icon';

/** Fades in while rising 8pt, once, `delay` ms after it appears. Reduce Motion: a short fade. */
export function FadeUp({ delay = 0, distance = 8, ms = 300, style, children, testID }: { delay?: number; distance?: number; ms?: number; style?: StyleProp<ViewStyle>; children: ReactNode; testID?: string }) {
  const reduce = useReducedMotion();
  const v = useSharedValue(0);
  useEffect(() => {
    v.set(reduce ? withTiming(1, reducedFade) : withDelay(delay, withTiming(1, { duration: ms, easing: EASE_OUT })));
  }, [reduce, delay, ms, v]);
  const up = useAnimatedStyle(() => ({ opacity: v.get(), transform: [{ translateY: reduce ? 0 : (1 - v.get()) * distance }] }));
  return (
    <Animated.View style={[style, up]} testID={testID}>
      {children}
    </Animated.View>
  );
}

/** Wrap a heart: when it is turned on it pulses once, 1 → 1.1 → 1 in about 150 ms. No dots. Reduce Motion: nothing moves. */
export function HeartPop({ on, children }: { on: boolean; children: ReactNode }) {
  const reduce = useReducedMotion();
  const scale = useSharedValue(1);
  const was = useRef(on);
  useEffect(() => {
    if (on && !was.current && !reduce) {
      scale.set(withSequence(withTiming(heartMotion.peak, { duration: 70, easing: EASE_OUT }), withTiming(1, { duration: 80, easing: EASE_OUT })));
    }
    was.current = on;
  }, [on, reduce, scale]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return <Animated.View style={pop}>{children}</Animated.View>;
}

/** Pops its child when `on` turns true (the chosen answer). */
export function SelectPop({ on, style, children }: { on: boolean; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const reduce = useReducedMotion();
  const scale = useSharedValue(1);
  const was = useRef(on);
  useEffect(() => {
    if (on && !was.current) scale.set(popTo(1.08, reduce));
    was.current = on;
  }, [on, reduce, scale]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return <Animated.View style={[style, pop]}>{children}</Animated.View>;
}

/** One small heart floating up out of the middle of its parent and fading (about a second). Give it a new `key` to play again. */
export function FloatHeart() {
  const reduce = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    if (!reduce) p.set(withTiming(1, { duration: 900, easing: EASE_OUT }));
  }, [reduce, p]);
  const style = useAnimatedStyle(() => {
    const v = p.get();
    return { opacity: v <= 0 ? 0 : v < 0.5 ? 1 : 2 * (1 - v), transform: [{ translateY: -56 * v }, { translateX: Math.sin(v * 6) * 5 }, { scale: 0.6 + 0.5 * Math.min(1, v * 2) }] };
  });
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center, styles.over]} testID="float-heart">
      <Animated.View style={style}>
        <Icon name="heartFill" size={22} color={roles.brand} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  over: { zIndex: 2 },
});
