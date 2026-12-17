import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { PRESS, usePress } from '../../motion';
import Animated from 'react-native-reanimated';
import { haptics, type HapticKind } from '../../lib/haptics';
import { radii } from '../../theme';

type Props = {
  children: ReactNode;
  /** Background: none (default) or a tint. */
  color?: string;
  /** Corner radius (default 24). */
  radius?: number;
  /** Layout of the whole card (margins, width, flex). */
  style?: StyleProp<ViewStyle>;
  /** Layout inside the card (padding, gap, row). */
  contentStyle?: StyleProp<ViewStyle>;
  /** Makes the whole card a button that presses down like Button. */
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  haptic?: HapticKind | null;
  testID?: string;
  /** Clip children to the rounded corners (default). Turn off for badges that sit on the edge. */
  clip?: boolean;
};

/**
 * A card: straight on the page, or tinted; no border, no shadow. With
 * `onPress` the whole card is a button: it shrinks to 98.5% while pressed and springs back (motion.ts),
 * with a light haptic.
 */
export function PopCard({ children, color = 'transparent', radius = radii.card, style, contentStyle, onPress, accessibilityLabel, accessibilityHint, haptic = null, testID, clip = true }: Props) {
  const press = usePress({ scale: PRESS.card });
  const face = [styles.face, { backgroundColor: color, borderRadius: radius, overflow: clip ? ('hidden' as const) : ('visible' as const) }, contentStyle];

  if (!onPress) {
    return (
      <View style={style} testID={testID}>
        <View style={face}>{children}</View>
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      testID={testID}
      pressRetentionOffset={12}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={() => {
        haptics.press(haptic ?? 'tap');
        onPress();
      }}
      style={style}
    >
      <Animated.View style={[face, press.style]}>{children}</Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  face: { borderCurve: 'continuous' },
});
