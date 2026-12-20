import { BlurView } from 'expo-blur';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import type { HapticKind } from '../../lib/haptics';
import { layout, onButter, photoGlass, radii, roles } from '../../theme';
import { Icon, type IconName } from '../Icon';
import { PressableScale } from './PressableScale';

type Props = {
  icon: IconName;
  /** What it does, for VoiceOver (an icon has no words). */
  label: string;
  hint?: string;
  onPress: () => void;
  /** Floating on a photo: dark glass over a blur, white icon. */
  onPhoto?: boolean;
  /** On the butter background (Cook mode): a soft white circle, ink icon. */
  onDark?: boolean;
  /** Just the icon, no circle (inside a row, a field or a header). */
  plain?: boolean;
  color?: string;
  iconSize?: number;
  disabled?: boolean;
  haptic?: HapticKind | null;
  /** Held down (after 350 ms). */
  onLongPress?: () => void;
  onPressOut?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  /** Drawn in place of the icon. */
  children?: ReactNode;
};

/** The one icon button: a 44 pt circle. White with a hairline on the page, dark glass on a photo, or `plain`. */
export function IconButton({ icon, label, hint, onPress, onPhoto = false, onDark = false, plain = false, color, iconSize = 19, disabled, haptic = 'tap', onLongPress, onPressOut, style, testID, children }: Props) {
  const ink = disabled ? roles.ink3 : (color ?? (onPhoto ? roles.onBrand : roles.ink));
  return (
    <PressableScale onPress={onPress} onLongPress={onLongPress} delayLongPress={350} onPressOut={onPressOut} disabled={disabled} dimWhenDisabled={false} haptic={haptic} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} style={[styles.circle, !onPhoto && !plain && styles.fill, onDark && !plain && styles.dark, style]} testID={testID}>
      {onPhoto && (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.glass]}>
          <BlurView intensity={24} tint="dark" style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: photoGlass }]} />
        </View>
      )}
      {children ?? <Icon name={icon} size={iconSize} color={ink} weight="semibold" />}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  circle: { width: layout.tap, height: layout.tap, borderRadius: radii.full, alignItems: 'center', justifyContent: 'center' },
  // Brio: a solid soft-grey circle, so a close X or a back arrow is easy to see.
  fill: { backgroundColor: '#F2F0EB' },
  dark: { backgroundColor: onButter.surface, borderColor: onButter.hairline },
  glass: { borderRadius: radii.full, overflow: 'hidden' },
});
