import type { ReactNode } from 'react';
import { Pressable, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { PRESS, usePress } from '../motion';
import Animated from 'react-native-reanimated';
import { haptics, type HapticKind } from '../lib/haptics';
import { depth as DEPTH, pop, radius as RADIUS, stroke } from '../theme';

type Props = Omit<PressableProps, 'style' | 'children'> & {
  children: ReactNode;
  /** The button's color. */
  face: string;
  /** Older prop. The shadow is always ink now. */
  lip?: string;
  /** Older prop. Every Pop button has an ink outline. */
  border?: string;
  /** How far the solid ink shadow sits below (default 4). */
  depth?: number;
  radius?: number;
  /** Layout of the whole button (margins, flex, width). */
  style?: StyleProp<ViewStyle>;
  /** Layout inside the button (padding, row, height). */
  faceStyle?: StyleProp<ViewStyle>;
  haptic?: HapticKind | null;
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * The app's pressable surface (the engine behind PopButton-style controls): a colored face with a
 * thick ink outline on a solid ink shadow. While pressed, the face moves down onto the shadow.
 */
export function Chunky({ children, face, radius, depth = DEPTH.button, style, faceStyle, haptic = null, disabled, onPressIn, onPressOut, onPress, ...rest }: Props) {
  const r = radius ?? RADIUS.md;
  const press = usePress({ scale: PRESS.base, drop: depth });

  return (
    <AnimatedPressable
      {...rest}
      accessibilityRole={rest.accessibilityRole ?? 'button'}
      disabled={disabled}
      aria-disabled={!!disabled}
      onPressIn={(e) => {
        press.onPressIn();
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        press.onPressOut();
        onPressOut?.(e);
      }}
      onPress={(e) => {
        haptics.press(haptic ?? 'tap');
        onPress?.(e);
      }}
      style={[{ paddingBottom: depth }, style, press.style]}
    >
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, top: depth, borderRadius: r, backgroundColor: pop.ink, borderCurve: 'continuous' }} />
      <Animated.View style={[{ backgroundColor: disabled ? pop.lilacTint : face, borderRadius: r, borderWidth: stroke.thick, borderColor: pop.line, borderCurve: 'continuous' }, faceStyle, press.faceStyle]}>{children}</Animated.View>
    </AnimatedPressable>
  );
}
