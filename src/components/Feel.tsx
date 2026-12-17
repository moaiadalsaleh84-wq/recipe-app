/**
 * Small moving pieces shared by several screens (the springs and helpers they use live in src/motion.ts):
 *   FadeUp      a block that fades up 8pt after a delay
 *   HeartPop    the heart's pop and its burst of 6 dots
 *   BigHeart    the big heart of a double tap on a photo
 *   SelectPop   a quick pop when something becomes the chosen one
 *   FloatHeart  one small heart that floats up and fades
 */
import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { EASE_OUT, popTo, reducedFade } from '../motion';
import { photoIcon, roles } from '../theme';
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

const DOTS = [0, 1, 2, 3, 4, 5];
const DOT = 5;

/** Wrap a heart: when it's turned on it pops (1 → 1.25 → 1) and 6 dots burst out of it. Reduce Motion: nothing moves. */
export function HeartPop({ on, reach = 22, children }: { on: boolean; /** How far the dots fly (pt). */ reach?: number; children: ReactNode }) {
  const reduce = useReducedMotion();
  const scale = useSharedValue(1);
  const burst = useSharedValue(0);
  const was = useRef(on);
  useEffect(() => {
    if (on && !was.current && !reduce) {
      scale.set(popTo(1.25));
      burst.set(0);
      burst.set(withTiming(1, { duration: 260, easing: EASE_OUT }));
    }
    was.current = on;
  }, [on, reduce, scale, burst]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <View>
      <Animated.View style={pop}>{children}</Animated.View>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center]}>
        {DOTS.map((i) => (
          <BurstDot key={i} index={i} burst={burst} reach={reach} />
        ))}
      </View>
    </View>
  );
}

function BurstDot({ index, burst, reach }: { index: number; burst: SharedValue<number>; reach: number }) {
  const angle = (index / DOTS.length) * Math.PI * 2 - Math.PI / 2;
  const x = Math.cos(angle) * reach;
  const y = Math.sin(angle) * reach;
  const style = useAnimatedStyle(() => {
    const p = burst.get();
    return { opacity: p <= 0 || p >= 1 ? 0 : 1 - p * p, transform: [{ translateX: x * (0.35 + 0.65 * p) }, { translateY: y * (0.35 + 0.65 * p) }, { scale: 1 - 0.6 * p }] };
  });
  return <Animated.View style={[styles.dot, { backgroundColor: index % 2 ? roles.streak : roles.brand }, style]} />;
}

/** Two taps on a photo: a big heart pops in the middle and fades. Give it a new `key` to play again. Reduce Motion: it only fades. */
export function BigHeart() {
  const reduce = useReducedMotion();
  const scale = useSharedValue(reduce ? 1 : 0.4);
  const opacity = useSharedValue(0);
  useEffect(() => {
    const keep = { reduceMotion: ReduceMotion.Never };
    if (!reduce) scale.set(withSpring(1, { damping: 11, stiffness: 320, mass: 0.6 }));
    opacity.set(withSequence(withTiming(1, { duration: 80, ...keep }), withDelay(380, withTiming(0, { duration: 220, ...keep }), ReduceMotion.Never)));
  }, [reduce, scale, opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.get(), transform: [{ scale: scale.get() }] }));
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center, styles.over]} testID="big-heart">
      <Animated.View style={[photoIcon, style]}>
        <Icon name="heartFill" size={112} color={roles.brand} />
      </Animated.View>
    </View>
  );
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
  dot: { position: 'absolute', width: DOT, height: DOT, borderRadius: DOT / 2 },
});
