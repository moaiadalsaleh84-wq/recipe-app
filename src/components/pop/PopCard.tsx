import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { PRESS, usePress } from '../../motion';
import Animated from 'react-native-reanimated';
import { haptics, type HapticKind } from '../../lib/haptics';
import { card as cardLook, night, pop, radius as RADIUS } from '../../theme';

type Props = {
  children: ReactNode;
  /** Background: white (default) or a tint. */
  color?: string;
  /** Corner radius (default 16). */
  radius?: number;
  /** Older prop: cards are flat now, so it does nothing. */
  depth?: number;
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
  /** A selected tile: ink border.  */
  pressed?: boolean;
};

/**
 * A card: white or tinted, no border, radius 16, the soft card shadow (none on tinted boxes). With
 * `onPress` the whole card is a button: it shrinks to 97% while pressed and springs back (motion.ts),
 * with a light haptic. `pressed` (a selected tile) gets the ink border: ink marks selection.
 */
export function PopCard({ children, color = pop.white, radius = RADIUS.lg, style, contentStyle, onPress, accessibilityLabel, accessibilityHint, haptic = null, testID, clip = true, pressed = false }: Props) {
  const press = usePress({ scale: PRESS.base, dim: 0.06 });
  // Every card is radius 16 (older callers asking for 20–24 get 16 too).
  const r = Math.min(radius, RADIUS.lg);
  const face = [styles.face, color !== night.tint && cardLook, { backgroundColor: color, borderRadius: r, overflow: clip ? ('hidden' as const) : ('visible' as const) }, pressed && styles.selected, contentStyle];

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
      aria-selected={pressed || undefined}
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
  // The border only shows on a selected tile; it keeps its 2pt so nothing shifts when you pick one.
  face: { borderWidth: 2, borderColor: 'transparent', borderCurve: 'continuous' },
  selected: { borderColor: pop.ink },
});
