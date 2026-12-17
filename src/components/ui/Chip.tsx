import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue } from 'react-native-reanimated';
import { Text } from '../Text';
import { Icon, type IconName } from '../Icon';
import { popTo, PRESS } from '../../motion';
import { photoText, radii, roles, sans, shade, typography } from '../../theme';
import { onFace } from './Button';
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
  /** A different background for a non-selected chip (e.g. success for "Save 50%"). Default soft grey. */
  color?: string;
  /** 30 tall instead of 36. */
  small?: boolean;
  /** Just a word (filters above photos): grey, and black when selected; white on a photo. */
  plain?: boolean;
  /** Floating on a photo: see-through dark with white text; selected is white with ink text. */
  onPhoto?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * The one chip: 36 tall, fully round, soft grey with no border. Selected: ink with white
 * text and a quick scale pop. Tappable chips spring to 96% under the finger with a
 * selection haptic (44pt to tap).
 */
export function Chip({ label, selected = false, onPress, icon, leading, trailing, toggle = true, color, small, plain, onPhoto, accessibilityLabel, style, testID }: Props) {
  const reduce = useReducedMotion();
  const scale = useSharedValue(1);
  const was = useRef(selected);
  useEffect(() => {
    if (selected && !was.current) scale.set(popTo(1.08, reduce));
    was.current = selected;
  }, [selected, reduce, scale]);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  // Selected: ink with white text (neutral; orange is for primary buttons and the active tab).
  const face = onPhoto ? (selected ? roles.surface : shade(0.45)) : selected ? roles.ink : (color ?? roles.surfaceAlt);
  const border = onPhoto ? (selected ? face : 'transparent') : face;
  const ink = onPhoto ? (selected ? roles.ink : roles.onBrand) : selected ? roles.onBrand : color ? onFace(color) : roles.ink;
  if (plain && onPress) {
    const word = onPhoto ? roles.onBrand : selected ? roles.ink : roles.inkSoft;
    return (
      <PressableScale onPress={onPress} haptic="select" scaleTo={PRESS.small} accessibilityRole="togglebutton" aria-selected={selected} accessibilityLabel={accessibilityLabel ?? label} hitSlop={6} style={[styles.plain, style]} testID={testID}>
        <Text style={[typography.body, selected && sans.semibold, { color: word, opacity: onPhoto && !selected ? 0.86 : 1 }, onPhoto && styles.onPhoto]} numberOfLines={1}>
          {label}
        </Text>
      </PressableScale>
    );
  }
  const content = (
    <Animated.View style={[styles.face, small && styles.small, { backgroundColor: face, borderColor: border }, popStyle]}>
      {leading ?? (icon ? <Icon name={icon} filled={selected} size={small ? 13 : 15} color={ink} weight="bold" /> : null)}
      <Text style={[small ? typography.footnote : typography.callout, { color: ink }]} numberOfLines={1}>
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
      scaleTo={PRESS.small}
      accessibilityRole={toggle ? 'togglebutton' : 'button'}
      aria-selected={toggle ? selected : undefined}
      accessibilityLabel={accessibilityLabel ?? label}
      hitSlop={small ? 7 : 4}
      style={style}
      testID={testID}
    >
      {content}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  face: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, paddingHorizontal: 15, borderWidth: 0, borderRadius: radii.chip },
  small: { minHeight: 30, paddingHorizontal: 9, gap: 5 },
  plain: { minHeight: 44, justifyContent: 'center' },
  onPhoto: photoText,
  tag: { alignSelf: 'flex-start' },
});
