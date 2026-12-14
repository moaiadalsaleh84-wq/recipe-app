import { useEffect, useMemo, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { radii, roles } from '../theme';

/** Confetti only: a soft pink next to the brand colors (it never appears anywhere else in the app). */
const SOFT_PINK = '#FF9EBB';
/** Bright, happy colors only (never ink or grey, which looked like dirt): orange, amber, green, soft pink. */
const COLORS = [roles.brand, roles.streak, roles.success, SOFT_PINK];

/** Cheap hash-based pseudo-random in [0, 1). */
function rand(n: number) {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/** Longest the shower lasts; then it's removed. */
const MAX_MS = 1800;

/** A burst from a point lasts under 1.2 s. */
const BURST_MS = 1150;

/**
 * A one-shot confetti shower: it starts below the status bar, ignores touches, lasts at most
 * 1.8 seconds and then unmounts. With `from` (a point on screen) it's a small burst out of that
 * point instead: up and out, then down, under 1.2 s. Nothing with Reduce Motion on.
 */
export function ConfettiBurst({ count = 36, delay: start = 0, from }: { count?: number; /** Wait before the shower (a second burst). */ delay?: number; from?: { x: number; y: number } }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const [over, setOver] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setOver(true), (from ? BURST_MS : MAX_MS) + start);
    return () => clearTimeout(id);
  }, [start, from]);
  // Scattered but deterministic layout (render must stay pure).
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const r = (k: number) => rand(i * 7 + k);
        return {
          x: r(1) * width,
          drift: (r(2) - 0.5) * 120,
          delay: start + r(3) * 250,
          spin: (r(4) > 0.5 ? 1 : -1) * (360 + r(5) * 540),
          w: 7 + r(6) * 5,
          h: 10 + r(7) * 8,
          color: COLORS[i % COLORS.length],
          // delay + duration stays under 1.8 seconds.
          duration: 1100 + r(8) * 400,
        };
      }),
    [count, width, start],
  );
  if (reduceMotion || over) return null;
  if (from) {
    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {pieces.map((p, i) => (
          <BurstPiece key={i} index={i} {...p} from={from} delay={start + rand(i * 7 + 3) * 60} />
        ))}
      </View>
    );
  }
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { top: insets.top, overflow: 'hidden' }]}>
      {pieces.map((p, i) => (
        <Piece key={i} {...p} fall={height - insets.top + 30} />
      ))}
    </View>
  );
}

function Piece({ x, drift, delay, spin, w, h, color, duration, fall }: { x: number; drift: number; delay: number; spin: number; w: number; h: number; color: string; duration: number; fall: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withDelay(delay, withTiming(1, { duration, easing: Easing.in(Easing.quad) })));
  }, [p, delay, duration]);
  const style = useAnimatedStyle(() => ({
    opacity: p.get() < 0.9 ? 1 : (1 - p.get()) * 10,
    transform: [{ translateX: x + drift * p.get() }, { translateY: -30 + fall * p.get() }, { rotate: `${spin * p.get()}deg` }],
  }));
  return <Animated.View style={[styles.piece, { width: w, height: h, backgroundColor: color }, style]} />;
}

/** One piece of a burst: flies up and out of `from`, then falls a little and fades (under 1.2 s). */
function BurstPiece({ index, from, delay, spin, w, h, color }: { index: number; from: { x: number; y: number }; delay: number; spin: number; w: number; h: number; color: string }) {
  const p = useSharedValue(0);
  // Spread around the point: mostly upward, a little to each side.
  const angle = -Math.PI / 2 + (rand(index * 11 + 1) - 0.5) * 2.4;
  const speed = 90 + rand(index * 11 + 2) * 90;
  const dx = Math.cos(angle) * speed;
  const dy = Math.sin(angle) * speed;
  useEffect(() => {
    p.set(withDelay(delay, withTiming(1, { duration: BURST_MS - 150, easing: Easing.out(Easing.quad) })));
  }, [p, delay]);
  const style = useAnimatedStyle(() => {
    const t = p.get();
    return {
      opacity: t < 0.7 ? 1 : (1 - t) / 0.3,
      // Out along the angle, with gravity pulling it down as it goes.
      transform: [{ translateX: from.x + dx * t }, { translateY: from.y + dy * t + 140 * t * t }, { rotate: `${spin * t}deg` }],
    };
  });
  return <Animated.View style={[styles.piece, { width: w * 0.8, height: h * 0.8, backgroundColor: color }, style]} />;
}

const styles = StyleSheet.create({
  piece: { position: 'absolute', top: 0, left: 0, borderRadius: radii.small },
});
