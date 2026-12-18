import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { MAX_FONT_SCALE, Text } from '../Text';
import { Icon, type IconName } from '../Icon';
import { reducedFade } from '../../motion';
import { photoGlass, photoText, radii, roles, sans, typography } from '../../theme';
import { selectMotion } from '../../theme/motion';
import { PressableScale } from './PressableScale';

type Props = {
  label: string;
  /** Selected: an ink pill springs in behind the label (320 ms) while the label turns white (150 ms). */
  selected?: boolean;
  /** Tappable when given (a selection haptic); a plain label otherwise. */
  onPress?: () => void;
  /** A small icon before the label. */
  icon?: IconName;
  /** A small picture before the label instead of an icon. */
  leading?: ReactNode;
  /** A small icon after the label: "close" for removable items, "plus" to add. */
  trailing?: IconName;
  /** False for chips that do something instead of switching on and off. */
  toggle?: boolean;
  /** Green, for something good ("Save 50%"). */
  good?: boolean;
  /** Just a word (filters above photos): grey, and black when selected; white on a photo. */
  plain?: boolean;
  /** Floating on a photo: see-through dark with white text; selected is white with ink text. */
  onPhoto?: boolean;
  /** Takes an equal share of its row (give it `style={{ flex: 1 }}`). */
  fill?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * The one chip: 36 tall, fully round, white with a hairline. Selected: an ink pill springs in
 * behind the label (320 ms) and the label turns white (150 ms). Reduce Motion: both are a 150 ms
 * fade. Tappable chips spring to 97% under the finger with a selection haptic (44pt to tap).
 */
export function Chip({ label, selected = false, onPress, icon, leading, trailing, toggle = true, good, plain, onPhoto, fill, accessibilityLabel, style, testID }: Props) {
  const reduce = useReducedMotion();
  // The pill (spring) and the label's colour (quick fade) follow `selected` on their own clocks.
  const pill = useSharedValue(selected ? 1 : 0);
  const word = useSharedValue(selected ? 1 : 0);
  useEffect(() => {
    const to = selected ? 1 : 0;
    pill.set(reduce ? withTiming(to, reducedFade) : withSpring(to, selectMotion.pill));
    word.set(withTiming(to, reduce ? reducedFade : { duration: selectMotion.labelMs }));
  }, [selected, reduce, pill, word]);

  // Off and on: what the chip looks like each way. A green chip is just "on".
  const offFace = onPhoto ? photoGlass : good ? roles.success : roles.surface;
  const onFace = onPhoto ? roles.surface : good ? roles.success : roles.ink;
  const offInk = onPhoto || good ? roles.onBrand : roles.ink;
  const onInk = onPhoto ? roles.ink : roles.onBrand;
  const offBorder = onPhoto ? 'transparent' : good ? roles.success : roles.hairline;
  const ink = selected ? onInk : offInk;
  const pillStyle = useAnimatedStyle(() => {
    const v = pill.get();
    return { opacity: Math.min(1, Math.max(0, v * 1.6)), transform: [{ scale: reduce ? 1 : 0.85 + 0.15 * v }] };
  });
  const wordStyle = useAnimatedStyle(() => ({ color: interpolateColor(word.get(), [0, 1], [offInk, onInk]) }));
  if (plain && onPress) {
    const plainInk = onPhoto ? roles.onBrand : selected ? roles.ink : roles.ink2;
    return (
      <PressableScale onPress={onPress} haptic="select" accessibilityRole="togglebutton" aria-selected={selected} accessibilityLabel={accessibilityLabel ?? label} hitSlop={6} style={[styles.plain, style]} testID={testID}>
        <Text style={[typography.body, selected && sans.semibold, { color: plainInk, opacity: onPhoto && !selected ? 0.86 : 1 }, onPhoto && styles.onPhoto]} numberOfLines={1}>
          {label}
        </Text>
      </PressableScale>
    );
  }
  const content = (
    <View style={[styles.face, fill && styles.fill, { backgroundColor: offFace, borderColor: offBorder }]}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.pill, { backgroundColor: onFace, borderColor: onPhoto ? 'transparent' : onFace }, pillStyle]} />
      {leading ?? (icon ? <Icon name={icon} filled={selected} size={15} color={ink} weight="bold" /> : null)}
      <Animated.Text style={[typography.callout, wordStyle]} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {label}
      </Animated.Text>
      {trailing && <Icon name={trailing} size={12} color={ink} weight="bold" />}
    </View>
  );
  if (!onPress) {
    return (
      <View style={[styles.tag, style]} accessibilityRole="text" accessibilityLabel={accessibilityLabel ?? label} testID={testID}>
        {content}
      </View>
    );
  }
  return (
    <PressableScale
      onPress={onPress}
      haptic="select"
      accessibilityRole={toggle ? 'togglebutton' : 'button'}
      aria-selected={toggle ? selected : undefined}
      accessibilityLabel={accessibilityLabel ?? label}
      hitSlop={4}
      style={style}
      testID={testID}
    >
      {content}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  face: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36, paddingHorizontal: 16, borderWidth: 1, borderRadius: radii.full },
  plain: { minHeight: 44, justifyContent: 'center' },
  onPhoto: photoText,
  tag: { alignSelf: 'flex-start' },
  // Sits over the chip's own 1 pt line, so a selected chip is one solid pill.
  pill: { top: -1, left: -1, right: -1, bottom: -1, borderWidth: 1, borderRadius: radii.full },
  // Shares a row equally with others: centred words, a little less room at the sides.
  fill: { justifyContent: 'center', paddingHorizontal: 8, gap: 4 },
});
