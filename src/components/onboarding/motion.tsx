/**
 * How onboarding moves: everything arrives on a spring. With Reduce Motion it only fades.
 * - Arrive: something slides or rises into its place (answer cards one after another, a whole page from the side).
 * - RiseText: a headline rising in line by line.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming, type WithSpringConfig } from 'react-native-reanimated';
import { springs } from '../../motion';
import { Text } from '../Text';

/** Between one card and the next: quick, so the last one is never waited for. */
export const STEP_MS = 45;
/** Cards start once the headline is on its way. */
export const AFTER_TITLE_MS = 160;

type ArriveProps = {
  children: ReactNode;
  delay?: number;
  /** Where it comes from, in points. */
  x?: number;
  y?: number;
  spring?: WithSpringConfig;
  /** False holds it back (the page isn't on screen yet). */
  play?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Arrive({ children, delay = 0, x = 0, y = 14, spring = springs.snappy, play = true, style }: ArriveProps) {
  const reduce = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    if (!play) return;
    p.set(reduce ? withTiming(1, { duration: 150, reduceMotion: ReduceMotion.Never }) : withDelay(delay, withSpring(1, spring)));
  }, [play, reduce, delay, spring, p]);
  const moving = useAnimatedStyle(() => {
    const v = p.get();
    const left = reduce ? 0 : 1 - v;
    return { opacity: Math.min(1, Math.max(0, v)), transform: [{ translateX: left * x }, { translateY: left * y }] };
  });
  return <Animated.View style={[style, moving]}>{children}</Animated.View>;
}

/** A card in a column or grid: slides in from the right, one after another. */
export function Card({ i, children, style }: { i: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <Arrive delay={AFTER_TITLE_MS + i * STEP_MS} x={36} y={0} style={style}>
      {children}
    </Arrive>
  );
}

const LINE_MS = 90;
/** Room for descenders and tall letters outside the first and last line. */
const SPILL = 10;

/**
 * The headline rising in one line after another. The words are laid out exactly as they end up, then shown through one
 * window per line; when all have arrived it is a plain headline again.
 */
export function RiseText({ children, style, delay = 0, play = true }: { children: string; style: StyleProp<TextStyle>; delay?: number; play?: boolean }) {
  const flat: TextStyle = StyleSheet.flatten(style) ?? {};
  const { marginTop, marginBottom, marginHorizontal, ...text } = flat;
  const line = text.lineHeight ?? 0;
  const [lines, setLines] = useState(0);
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!play || !lines) return;
    const id = setTimeout(() => setSettled(true), delay + lines * LINE_MS + 700);
    return () => clearTimeout(id);
  }, [play, lines, delay]);
  const margins = { marginTop, marginBottom, marginHorizontal };
  const measure = (e: LayoutChangeEvent) => line && setLines(Math.max(1, Math.round(e.nativeEvent.layout.height / line)));
  return (
    <View style={margins}>
      <Text style={[text, !settled && !!line && styles.unseen]} onLayout={measure} accessibilityRole="header">
        {children}
      </Text>
      {!settled &&
        Array.from({ length: lines }, (_, i) => {
          const above = i === 0 ? SPILL : 0;
          const below = i === lines - 1 ? SPILL : 0;
          return (
            <Arrive key={i} play={play} delay={delay + i * LINE_MS} y={12} style={[styles.window, { top: i * line - above, height: line + above + below }]}>
              <Text style={[text, styles.inWindow, { top: above - i * line }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                {children}
              </Text>
            </Arrive>
          );
        })}
    </View>
  );
}

const styles = StyleSheet.create({
  unseen: { opacity: 0 },
  window: { position: 'absolute', left: 0, right: 0, overflow: 'hidden' },
  inWindow: { position: 'absolute', left: 0, right: 0 },
});
