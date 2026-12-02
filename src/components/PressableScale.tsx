import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { PRESS, usePress } from '../motion';
import { haptics, type HapticKind } from '../lib/haptics';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  /** How far the element shrinks while pressed (default 0.97; 0.96 for small things). */
  scaleTo?: number;
  /** Haptic on press (default a light tap). Pass null when the action plays its own. */
  haptic?: HapticKind | null;
  /** Dim while disabled (default). Off for rows that simply aren't tappable (e.g. pantry staples). */
  dimWhenDisabled?: boolean;
};

/**
 * The base for every tappable element without a 3D edge: shrinks to 97% in 90 ms the moment your
 * finger lands and springs back softly when it lifts (all on the UI thread), with a light haptic on
 * the tap. Disabled: dimmed. Reduce Motion: it only dims.
 * Buttons with a 3D edge press down onto it instead (PopButton).
 */
export function PressableScale({ scaleTo = PRESS.base, haptic = 'tap', dimWhenDisabled = true, onPressIn, onPressOut, onPress, style, disabled, pressRetentionOffset, ...rest }: Props) {
  // Rows (scaleTo close to 1) also dim a touch so the press reads on wide shapes.
  const press = usePress({ scale: Math.min(scaleTo, PRESS.base), dim: scaleTo >= 0.98 ? 0.12 : 0.06 });
  return (
    <AnimatedPressable
      {...rest}
      accessibilityRole={rest.accessibilityRole ?? 'button'}
      disabled={disabled}
      aria-disabled={!!disabled}
      pressRetentionOffset={pressRetentionOffset ?? 12}
      onPressIn={(e) => {
        press.onPressIn();
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        press.onPressOut();
        onPressOut?.(e);
      }}
      onPress={(e) => {
        if (haptic) haptics.press(haptic);
        onPress?.(e);
      }}
      style={[style, press.style, disabled && dimWhenDisabled && { opacity: 0.4 }]}
    />
  );
}
