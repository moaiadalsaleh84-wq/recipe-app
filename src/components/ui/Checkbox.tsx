import { useEffect, type ComponentProps, type ReactNode, type Ref } from 'react';
import { StyleSheet, View, type StyleProp, type TextStyle, type ViewInstance, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Text } from '../Text';
import { roles, type as typeScale } from '../../theme';
import { durations, springTokens } from '../../theme/motion';
import { PressableScale } from './PressableScale';


/**
 * The one check circle (ingredients, groceries, lists). Checking it: the circle fills with
 * `success`, the tick draws in left to right (220 ms) and the circle pops 1 → 1.15 → 1. Unchecking fades
 * it back. Reduce Motion: a plain fade, no pop, no drawing.
 * The haptic belongs to whatever toggles it (a selection haptic, see CheckRow).
 */
export function Checkbox({ checked, size = 28, color = roles.success, checkColor = roles.onBrand }: { checked: boolean; size?: number; color?: string; checkColor?: string }) {
  const reduce = useReducedMotion();
  const fill = useSharedValue(checked ? 1 : 0);
  const drawn = useSharedValue(checked ? 1 : 0);
  const scale = useSharedValue(1);
  useEffect(() => {
    if (reduce) {
      fill.set(withTiming(checked ? 1 : 0, { duration: durations.fast }));
      drawn.set(checked ? 1 : 0);
      return;
    }
    if (checked) {
      fill.set(withTiming(1, { duration: durations.fast }));
      drawn.set(withTiming(1, { duration: 220, easing: Easing.out(Easing.quad) }));
      scale.set(withSequence(withTiming(1.15, { duration: 110, easing: Easing.out(Easing.quad) }), withSpring(1, springTokens.pop)));
    } else {
      fill.set(withTiming(0, { duration: durations.fast }));
      drawn.set(withTiming(0, { duration: 120 }));
    }
  }, [checked, reduce, fill, drawn, scale]);
  const ring = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const fillStyle = useAnimatedStyle(() => ({ opacity: fill.get() }));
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

/** The checked text style: struck through. */
export const struck = (on: boolean): TextStyle | null => (on ? { textDecorationLine: 'line-through', textDecorationColor: roles.inkSoft } : null);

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
 * struck through and fades to 45%. A selection haptic on every tap (pass haptic={null} when the
 * action plays its own).
 */
export function CheckRow({ checked, title, detail, right, amountTop = false, leading, style, checkRef, haptic = 'select', ...rest }: CheckRowProps) {
  return (
    <PressableScale scaleTo={0.98} haptic={haptic} accessibilityRole="checkbox" aria-checked={checked} accessibilityLabel={rest.accessibilityLabel ?? title} {...rest} style={[styles.row, style]}>
      <View ref={checkRef} collapsable={false}>
        <Checkbox checked={checked} />
      </View>
      {leading}
      <CheckedFade on={checked} style={styles.middle}>
        {amountTop && right ? (
          // Line 1: the name and the amount on the right; line 2: the note (ingredient rows).
          <View style={styles.topLine}>
            <Text style={[typeScale.body, { color: roles.ink, flex: 1 }, struck(checked)]} numberOfLines={2}>
              {title}
            </Text>
            <Text style={[typeScale.mono, { color: roles.ink }, struck(checked)]} numberOfLines={1}>
              {right}
            </Text>
          </View>
        ) : (
          <Text style={[typeScale.body, { color: roles.ink }, struck(checked)]} numberOfLines={2}>
            {title}
          </Text>
        )}
        {detail ? (
          <Text style={[typeScale.callout, { color: roles.inkSoft }]} numberOfLines={1}>
            {detail}
          </Text>
        ) : null}
      </CheckedFade>
      {right && !amountTop ? (
        <CheckedFade on={checked}>
          <Text style={[typeScale.mono, { color: roles.ink }, struck(checked)]}>{right}</Text>
        </CheckedFade>
      ) : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
  ring: { borderWidth: 2, borderColor: roles.inkFaint },
  tick: { zIndex: 1, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingVertical: 10 },
  topLine: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  middle: { flex: 1, minWidth: 0, gap: 2 },
});
