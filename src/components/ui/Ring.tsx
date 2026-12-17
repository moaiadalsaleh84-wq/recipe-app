import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { EASE_OUT, springs } from '../../motion';
import { roles } from '../../theme';

const ArcCircle = Animated.createAnimatedComponent(Circle);

type Props = {
  size: number;
  stroke: number;
  /** 0 to 1, clockwise from the top. */
  value: number;
  color?: string;
  track?: string;
  /** Counting down: it glides from second to second instead of springing. */
  ticking?: boolean;
  /** In the middle. */
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/** A progress ring with something in the middle: the week's dinners on Home, Cook mode's timer. */
export function Ring({ size, stroke, value, color = roles.ink, track = roles.empty, ticking = false, children, style }: Props) {
  const reduce = useReducedMotion();
  const r = (size - stroke) / 2;
  const length = 2 * Math.PI * r;
  const to = Math.min(1, Math.max(0, value));
  const p = useSharedValue(to);
  useEffect(() => {
    if (reduce) p.set(to);
    else if (ticking) p.set(to < p.get() ? withTiming(to, { duration: 1000, easing: Easing.linear }) : withTiming(to, { duration: 220, easing: EASE_OUT }));
    else p.set(withSpring(to, { ...springs.fill, overshootClamping: true }));
  }, [to, ticking, reduce, p]);
  const arc = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - p.get()) }));
  return (
    <View style={[{ width: size, height: size }, styles.middle, style]}>
      <Svg width={size} height={size} style={[StyleSheet.absoluteFill, styles.fromTop]}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        {/* Nothing yet: no round dot at the top. */}
        {to > 0 || ticking ? <ArcCircle animatedProps={arc} cx={size / 2} cy={size / 2} r={r} stroke={to > 0 ? color : track} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={[length, length]} fill="none" /> : null}
      </Svg>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  middle: { alignItems: 'center', justifyContent: 'center' },
  fromTop: { transform: [{ rotate: '-90deg' }] },
});
