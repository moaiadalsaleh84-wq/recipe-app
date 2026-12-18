import { useEffect, useState, type ComponentProps, type ReactNode, type Ref } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type TextStyle, type ViewInstance, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Text } from '../Text';
import { roles, typography } from '../../theme';
import { reducedFade } from '../../motion';
import { checkMotion, durations, springTokens } from '../../theme/motion';
import { PressableScale } from './PressableScale';


/**
 * The one check circle (ingredients, groceries, lists). Checking it: the `success` fill springs in
 * (220 ms, theme/motion checkMotion), the tick draws in left to right (220 ms) and the circle pops 1 → 1.15 → 1. Unchecking fades
 * it back. Reduce Motion: a plain fade, no pop, no drawing.
 * The haptic belongs to whatever toggles it (a light one, see CheckRow).
 */
export function Checkbox({ checked, size = 28, color = roles.success, checkColor = roles.onBrand }: { checked: boolean; size?: number; color?: string; checkColor?: string }) {
  const reduce = useReducedMotion();
  const fill = useSharedValue(checked ? 1 : 0);
  const drawn = useSharedValue(checked ? 1 : 0);
  const scale = useSharedValue(1);
  useEffect(() => {
    if (reduce) {
      fill.set(withTiming(checked ? 1 : 0, reducedFade));
      drawn.set(checked ? 1 : 0);
      return;
    }
    if (checked) {
      fill.set(withSpring(1, checkMotion.fill));
      drawn.set(withTiming(1, { duration: 220, easing: Easing.out(Easing.quad) }));
      scale.set(withSequence(withTiming(1.15, { duration: 110, easing: Easing.out(Easing.quad) }), withSpring(1, springTokens.pop)));
    } else {
      fill.set(withTiming(0, { duration: durations.fast }));
      drawn.set(withTiming(0, { duration: 120 }));
    }
  }, [checked, reduce, fill, drawn, scale]);
  const ring = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  // The fill grows out from the middle as it fades in (a spring, so it can overshoot a hair: clamped).
  const fillStyle = useAnimatedStyle(() => {
    const v = Math.min(1, Math.max(0, fill.get()));
    return { opacity: v, transform: [{ scale: reduce ? 1 : 0.5 + 0.5 * v }] };
  });
  // The tick "draws in" left to right: a window over a still SVG slides open (plain view transforms;
  // no animated SVG props, which crashed the recipe page in Expo Go on iPhone).
  const tickSize = size * 0.62;
  const reveal = useAnimatedStyle(() => ({ transform: [{ translateX: -tickSize * (1 - drawn.get()) }] }));
  const hold = useAnimatedStyle(() => ({ transform: [{ translateX: tickSize * (1 - drawn.get()) }] }));
  const r = size / 2;
  return (
    <Animated.View style={[styles.box, { width: size, height: size, borderRadius: r }, ring]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <View style={[StyleSheet.absoluteFill, styles.ring, { borderRadius: r }]} />
      <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: r, backgroundColor: color }, fillStyle]} />
      {/* Its own view, so the tick sits above the absolutely placed fill on every platform. */}
      <Animated.View style={[styles.tick, { width: tickSize, height: tickSize }, reveal]}>
        <Animated.View style={hold}>
          <Svg width={tickSize} height={tickSize} viewBox="0 0 18 18">
            <Path d="M3.5 9.5 L7 13 L14.5 4.5" fill="none" stroke={checkColor} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

/** Ticked content: fades to 45% (the brief's checked look). Wrap the text of a checked row. */
export function CheckedFade({ on, style, children }: { on: boolean; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const v = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    v.set(withTiming(on ? 1 : 0, { duration: durations.fast }));
  }, [on, v]);
  const dim = useAnimatedStyle(() => ({ opacity: 1 - v.get() * 0.55 }));
  return <Animated.View style={[style, dim]}>{children}</Animated.View>;
}

type TextLine = { x: number; y: number; width: number; height: number };

/**
 * Text whose strike-through draws itself from left to right, line by line, when it's ticked (and slips
 * away when it's unticked). The browser preview can't measure the lines, so there it's simply struck
 * through. Reduce Motion: the line fades in.
 */
export function StruckText({ on, style, numberOfLines, grow = false, children }: { on: boolean; style?: StyleProp<TextStyle>; numberOfLines: number; /** Takes the rest of its row. */ grow?: boolean; children: string }) {
  const reduce = useReducedMotion();
  const [lines, setLines] = useState<TextLine[]>([]);
  const p = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    p.set(withTiming(on ? 1 : 0, reduce ? reducedFade : { duration: on ? checkMotion.strikeMs : 120, easing: Easing.out(Easing.quad) }));
  }, [on, reduce, p]);
  const web = Platform.OS === 'web';
  return (
    <View style={grow ? styles.grow : undefined}>
      <Text
        style={[style, web && on && ({ textDecorationLine: 'line-through', textDecorationColor: roles.ink2 } as TextStyle)]}
        numberOfLines={numberOfLines}
        onTextLayout={web ? undefined : (e) => setLines(e.nativeEvent.lines.slice(0, numberOfLines).map(({ x, y, width, height }) => ({ x, y, width, height })))}
      >
        {children}
      </Text>
      {lines.map((line, i) => (
        <Strike key={i} line={line} index={i} count={lines.length} p={p} reduce={reduce} />
      ))}
    </View>
  );
}
function Strike({ line, index, count, p, reduce }: { line: TextLine; index: number; count: number; p: SharedValue<number>; reduce: boolean }) {
  const style = useAnimatedStyle(() => {
    const v = p.get();
    // Each line in turn: the second starts when the first is done.
    const part = Math.max(0, Math.min(1, v * count - index));
    return reduce ? { opacity: v } : { opacity: part > 0 ? 1 : 0, transform: [{ scaleX: part }] };
  });
  return <Animated.View pointerEvents="none" style={[styles.strike, { left: line.x, top: line.y + line.height * 0.54, width: line.width }, style]} />;
}

type CheckRowProps = Omit<ComponentProps<typeof PressableScale>, 'children' | 'style'> & {
  checked: boolean;
  title: string;
  /** A second line ("2 recipes", "200 g"). */
  detail?: string;
  /** Text on the right (an amount). */
  right?: string;
  /** Ingredient rows: the amount sits on the title's line (right-aligned), the detail under both. */
  amountTop?: boolean;
  /** Something before the title instead of nothing (a photo). */
  leading?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** For measuring where the check is (a confetti burst from this row). */
  checkRef?: Ref<ViewInstance>;
};

/**
 * A row you tick: the Checkbox, a title and an optional detail and amount. Ticked: the text is
 * struck through (the line draws in from the left) and fades to 45%. A light haptic on every tap (pass haptic={null} when the
 * action plays its own).
 */
export function CheckRow({ checked, title, detail, right, amountTop = false, leading, style, checkRef, haptic = 'tap', ...rest }: CheckRowProps) {
  return (
    <PressableScale haptic={haptic} accessibilityRole="checkbox" aria-checked={checked} accessibilityLabel={rest.accessibilityLabel ?? title} {...rest} style={[styles.row, style]}>
      <View ref={checkRef} collapsable={false}>
        <Checkbox checked={checked} />
      </View>
      {leading}
      <CheckedFade on={checked} style={styles.middle}>
        {amountTop && right ? (
          // Line 1: the name and the amount on the right; line 2: the note (ingredient rows).
          <View style={styles.topLine}>
            <StruckText on={checked} grow style={[typography.body, { color: roles.ink }]} numberOfLines={2}>
              {title}
            </StruckText>
            <StruckText on={checked} style={[typography.amount, { color: roles.ink }]} numberOfLines={1}>
              {right}
            </StruckText>
          </View>
        ) : (
          <StruckText on={checked} style={[typography.body, { color: roles.ink }]} numberOfLines={2}>
            {title}
          </StruckText>
        )}
        {detail ? (
          <Text style={[typography.footnote, { color: roles.ink2 }]} numberOfLines={1}>
            {detail}
          </Text>
        ) : null}
      </CheckedFade>
      {right && !amountTop ? (
        <CheckedFade on={checked}>
          <StruckText on={checked} style={[typography.amount, { color: roles.ink }]} numberOfLines={1}>
            {right}
          </StruckText>
        </CheckedFade>
      ) : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
  ring: { borderWidth: 2, borderColor: roles.ink3 },
  tick: { zIndex: 1, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 60, paddingVertical: 12 },
  topLine: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  grow: { flex: 1, minWidth: 0 },
  strike: { position: 'absolute', height: 1.5, borderRadius: 1, backgroundColor: roles.ink2, transformOrigin: 'left' },
  middle: { flex: 1, minWidth: 0, gap: 4 },
});
