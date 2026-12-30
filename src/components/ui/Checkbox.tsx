import { useEffect, useRef, type ComponentProps, type ReactNode, type Ref } from 'react';
import { StyleSheet, View, type StyleProp, type ViewInstance, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Text } from '../Text';
import { roles, typography } from '../../theme';
import { PressableScale } from './PressableScale';


/**
 * The one check circle (ingredients, groceries, lists). Checking it: the fill and the tick fade in together, fast (150 ms,
 * ease-out), with no bounce and no scale. Unchecking is the same backwards. Reduce Motion: the same plain fade.
 * The haptic belongs to whatever toggles it (a light one, see CheckRow).
 */
export function Checkbox({ checked, size = 28, color = roles.success, checkColor = roles.onBrand }: { checked: boolean; size?: number; color?: string; checkColor?: string }) {
  const fill = useSharedValue(checked ? 1 : 0);
  // Already ticked when it appears (a sheet opening): it is simply there. Only a change you make animates.
  const shown = useRef(checked);
  useEffect(() => {
    if (shown.current === checked) return;
    shown.current = checked;
    fill.set(withTiming(checked ? 1 : 0, { duration: CHECK_MS, easing: Easing.out(Easing.quad) }));
  }, [checked, fill]);
  const fillStyle = useAnimatedStyle(() => ({ opacity: fill.get() }));
  const tickSize = size * 0.62;
  const r = size / 2;
  return (
    <View style={[styles.box, { width: size, height: size, borderRadius: r }]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <View style={[StyleSheet.absoluteFill, styles.ring, { borderRadius: r }]} />
      <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: r, backgroundColor: color }, fillStyle]} />
      {/* Its own view, so the tick sits above the absolutely placed fill on every platform. */}
      <Animated.View style={[styles.tick, { width: tickSize, height: tickSize }, fillStyle]}>
        <Svg width={tickSize} height={tickSize} viewBox="0 0 18 18">
          <Path d="M3.5 9.5 L7 13 L14.5 4.5" fill="none" stroke={checkColor} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </Animated.View>
    </View>
  );
}

const CHECK_MS = 150;

/** Ticked content: fades to 45% (the brief's checked look). Wrap the text of a checked row. */
export function CheckedFade({ on, style, children }: { on: boolean; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const v = useSharedValue(on ? 1 : 0);
  const shown = useRef(on);
  useEffect(() => {
    if (shown.current === on) return;
    shown.current = on;
    v.set(withTiming(on ? 1 : 0, { duration: CHECK_MS, easing: Easing.out(Easing.quad) }));
  }, [on, v]);
  const dim = useAnimatedStyle(() => ({ opacity: 1 - v.get() * 0.55 }));
  return <Animated.View style={[style, dim]}>{children}</Animated.View>;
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
 * faded to grey (no strike-through, no bounce). A light haptic on every tap (pass haptic={null} when the
 * action plays its own).
 */
export function CheckRow({ checked, title, detail, right, amountTop = false, leading, style, checkRef, haptic = 'tap', ...rest }: CheckRowProps) {
  return (
    <PressableScale haptic={haptic} scaleTo={1} accessibilityRole="checkbox" aria-checked={checked} accessibilityLabel={rest.accessibilityLabel ?? title} {...rest} style={[styles.row, style]}>
      <View ref={checkRef} collapsable={false}>
        <Checkbox checked={checked} />
      </View>
      {leading}
      <CheckedFade on={checked} style={styles.middle}>
        {amountTop && right ? (
          // Line 1: the name and the amount on the right; line 2: the note (ingredient rows).
          <View style={styles.topLine}>
            <Text style={[typography.body, { color: roles.ink, flex: 1, minWidth: 0 }]} numberOfLines={2}>
              {title}
            </Text>
            <Text style={[typography.amount, { color: roles.ink }]} numberOfLines={1}>
              {right}
            </Text>
          </View>
        ) : (
          <Text style={[typography.body, { color: roles.ink }]} numberOfLines={2}>
            {title}
          </Text>
        )}
        {detail ? (
          <Text style={[typography.footnote, { color: roles.ink2 }]} numberOfLines={1}>
            {detail}
          </Text>
        ) : null}
      </CheckedFade>
      {right && !amountTop ? (
        <CheckedFade on={checked}>
          <Text style={[typography.amount, { color: roles.ink }]} numberOfLines={1}>
            {right}
          </Text>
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
