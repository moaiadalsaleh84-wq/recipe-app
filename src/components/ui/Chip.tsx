import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue } from 'react-native-reanimated';
import { Text } from '../Text';
import { Icon, type IconName } from '../Icon';
import { popTo } from '../../motion';
import { photoGlass, photoText, radii, roles, sans, typography } from '../../theme';
import { PressableScale } from './PressableScale';

type Props = {
  label: string;
  /** Selected: ink with white text, and a quick pop. */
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
 * The one chip: 36 tall, fully round, white with a hairline. Selected: ink with white
 * text and a quick scale pop. Tappable chips spring to 97% under the finger with a
 * selection haptic (44pt to tap).
 */
export function Chip({ label, selected = false, onPress, icon, leading, trailing, toggle = true, good, plain, onPhoto, fill, accessibilityLabel, style, testID }: Props) {
  const reduce = useReducedMotion();
  const scale = useSharedValue(1);
  const was = useRef(selected);
  useEffect(() => {
    if (selected && !was.current) scale.set(popTo(1.08, reduce));
    was.current = selected;
  }, [selected, reduce, scale]);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  const on = selected || good;
  const face = onPhoto ? (selected ? roles.surface : photoGlass) : good ? roles.success : selected ? roles.ink : roles.surface;
  const border = onPhoto ? 'transparent' : on ? face : roles.hairline;
  const ink = onPhoto ? (selected ? roles.ink : roles.onBrand) : on ? roles.onBrand : roles.ink;
  if (plain && onPress) {
    const word = onPhoto ? roles.onBrand : selected ? roles.ink : roles.ink2;
    return (
      <PressableScale onPress={onPress} haptic="select" accessibilityRole="togglebutton" aria-selected={selected} accessibilityLabel={accessibilityLabel ?? label} hitSlop={6} style={[styles.plain, style]} testID={testID}>
        <Text style={[typography.body, selected && sans.semibold, { color: word, opacity: onPhoto && !selected ? 0.86 : 1 }, onPhoto && styles.onPhoto]} numberOfLines={1}>
          {label}
        </Text>
      </PressableScale>
    );
  }
  const content = (
    <Animated.View style={[styles.face, fill && styles.fill, { backgroundColor: face, borderColor: border }, popStyle]}>
      {leading ?? (icon ? <Icon name={icon} filled={selected} size={15} color={ink} weight="bold" /> : null)}
      <Text style={[typography.callout, { color: ink }]} numberOfLines={1}>
        {label}
      </Text>
      {trailing && <Icon name={trailing} size={12} color={ink} weight="bold" />}
    </Animated.View>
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
  // Shares a row equally with others: centred words, a little less room at the sides.
  fill: { justifyContent: 'center', paddingHorizontal: 12 },
});
