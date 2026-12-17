import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from '../Text';
import { PRESS, usePress } from '../../motion';
import Animated from 'react-native-reanimated';
import { haptics, type HapticKind } from '../../lib/haptics';
import { pop, roles, typography, radii } from '../../theme';
import { onFace } from '../ui/Button';
import { Icon, type IconName } from '../Icon';

type Props = {
  icon: IconName;
  onPress: () => void;
  /** Required: every icon-only button needs a name for VoiceOver. */
  accessibilityLabel: string;
  accessibilityHint?: string;
  /** Face color (default soft grey). */
  color?: string;
  iconColor?: string;
  /** Diameter (default 44, never smaller than the 44pt tap target). */
  size?: number;
  iconSize?: number;
  /** A small tomato count in the corner. */
  badge?: number;
  disabled?: boolean;
  haptic?: HapticKind | null;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  /** Drawn in place of the icon (e.g. the animated heart). */
  children?: ReactNode;
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * A round icon button, like every icon button in the app: a flat 40pt white circle with an ink icon
 * (no border, no 3D edge). Shrinks to 96% while pressed. 40 to look at, 44+ to tap.
 */
export function PopIconButton({ icon, onPress, accessibilityLabel, accessibilityHint, color = roles.surfaceAlt, iconColor: iconColorProp, size = 40, iconSize, badge, disabled, haptic = null, style, testID, children }: Props) {
  const depth = 0;
  const press = usePress({ scale: PRESS.small, drop: depth });
  const d = size;
  // Ink icons on light faces, white on bright ones.
  const iconColor = iconColorProp ?? onFace(color);
  const face = disabled ? pop.surface : color;
  const slop = Math.max(0, Math.ceil((44 - d) / 2));
  return (
    <AnimatedPressable
      onPress={() => {
        haptics.press(haptic ?? 'tap');
        onPress();
      }}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      disabled={disabled}
      aria-disabled={!!disabled}
      accessibilityRole="button"
      accessibilityLabel={badge ? `${accessibilityLabel}, ${badge}` : accessibilityLabel}
      accessibilityHint={accessibilityHint}
      testID={testID}
      hitSlop={slop}
      style={[{ width: d, height: d + depth }, style, press.style]}
    >
      <Animated.View style={[styles.face, { width: d, height: d, borderRadius: d / 2, backgroundColor: face, borderWidth: 0 }, press.faceStyle]}>
        {children ?? <Icon name={icon} size={iconSize ?? Math.round(d * 0.42)} color={disabled ? pop.inkMuted : iconColor} weight="bold" />}
      </Animated.View>
      {badge ? (
        <View style={styles.badge} pointerEvents="none">
          <Text style={styles.badgeText} maxFontSizeMultiplier={1.2}>
            {badge > 99 ? '99+' : badge}
          </Text>
        </View>
      ) : null}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  shadow: { position: 'absolute', left: 0 },
  face: { alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  badge: {
    position: 'absolute',
    top: -6,
    right: -6,
    minWidth: 22,
    height: 22,
    borderRadius: radii.thumbnail,
    paddingHorizontal: 5,
    backgroundColor: pop.tomato,
    borderWidth: 2,
    borderColor: pop.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { ...typography.footnote, color: pop.ink },
});
