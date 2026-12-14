import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from '../Text';
import { PRESS, usePress } from '../../motion';
import Animated from 'react-native-reanimated';
import { haptics } from '../../lib/haptics';
import { pop, radius, roles, typography, radii } from '../../theme';
import { onFace } from './PopButton';
import { Icon, type IconName } from '../Icon';

type Props = {
  label: string;
  /** Background: a tint (default white). Selected chips turn sunshine. */
  color?: string;
  icon?: IconName;
  /** A small picture before the label instead of an icon. */
  leading?: ReactNode;
  /** A small icon after the label: "close" for removable items, "plus" to add. */
  trailing?: IconName;
  selected?: boolean;
  /** Without onPress the chip is a plain label (a tag), not a button. */
  onPress?: () => void;
  /** True for on/off filters (reads as a toggle to VoiceOver). */
  toggle?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  /** Smaller text and padding, for chips inside cards. */
  small?: boolean;
};

/**
 * A chip: 36 tall, radius 18, a 2px light border, flat. Pressed: shrinks to 96% and springs back (motion.ts), selection haptic.
 * Selected: a brandSoft fill, brand border and text, and a check (no bounce).
 */
export function PopChip({ label, color = pop.white, icon, leading, trailing, selected = false, onPress, toggle = false, accessibilityLabel, style, small }: Props) {
  const press = usePress({ scale: PRESS.small });

  // Brand text on the selected chip; ink on light chips, white on bright ones (green "Save 50%").
  const ink = selected ? roles.brand : onFace(color);
  const content = (
    <>
      {selected ? <Icon name="check" size={13} color={ink} weight="bold" /> : leading ? leading : icon ? <Icon name={icon} size={small ? 13 : 15} color={ink} weight="bold" /> : null}
      <Text style={[styles.label, small && styles.labelSmall, { color: ink }]}>
        {label}
      </Text>
      {trailing && <Icon name={trailing} size={12} color={ink} weight="bold" />}
    </>
  );
  const faceStyle = [styles.face, small && styles.faceSmall, { backgroundColor: selected ? roles.brandSoft : color }, selected && styles.selected];

  if (!onPress) {
    return (
      <View style={[faceStyle, styles.tag, style]} accessibilityRole="text" accessibilityLabel={accessibilityLabel ?? label}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      onPress={() => {
        haptics.press('select');
        onPress();
      }}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      accessibilityRole={toggle ? 'togglebutton' : 'button'}
      aria-selected={toggle ? selected : undefined}
      accessibilityLabel={accessibilityLabel ?? label}
      // The chip is 36 tall (small: 30); the hit slop makes the tap area 44.
      hitSlop={small ? 7 : 4}
      style={style}
    >
      <Animated.View style={[faceStyle, press.style]}>{content}</Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  face: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: radius.chip,
    borderWidth: 2,
    borderColor: pop.line,
    borderCurve: 'continuous',
  },
  selected: { borderColor: roles.brand },
  faceSmall: { minHeight: 30, paddingHorizontal: 10, gap: 5, borderRadius: radii.card },
  tag: { alignSelf: 'flex-start' },
  label: { ...typography.callout, color: pop.ink },
  labelSmall: { ...typography.footnote },
});
