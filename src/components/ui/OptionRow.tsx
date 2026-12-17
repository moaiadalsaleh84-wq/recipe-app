import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { reducedFade, springs } from '../../motion';
import { box, radii, roles, typography } from '../../theme';
import { Icon, type IconName } from '../Icon';
import { Text } from '../Text';
import { PressableScale } from './PressableScale';

type Props = {
  label: string;
  /** A quiet second line. */
  detail?: string;
  icon?: IconName;
  selected: boolean;
  onPress: () => void;
  /** Several can be on at once (a checkbox to VoiceOver); else one of a group (a radio button). */
  multi?: boolean;
  testID?: string;
};

/**
 * One answer to a question (onboarding, the reminder's tone, why you report a recipe): a white row with a hairline.
 * Picked: an ink border, and a check circle that fills with a spring.
 */
export function OptionRow({ label, detail, icon, selected, onPress, multi = false, testID }: Props) {
  const reduce = useReducedMotion();
  const p = useSharedValue(selected ? 1 : 0);
  useEffect(() => {
    p.set(reduce ? withTiming(selected ? 1 : 0, reducedFade) : selected ? withSpring(1, springs.pop) : withTiming(0, { duration: 120 }));
  }, [selected, reduce, p]);
  const fill = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, p.get() * 2)), transform: [{ scale: reduce ? 1 : 0.4 + 0.6 * p.get() }] }));
  return (
    <PressableScale onPress={onPress} haptic="select" accessibilityRole={multi ? 'checkbox' : 'radio'} aria-checked={selected} accessibilityLabel={detail ? `${label}, ${detail}` : label} style={[box, styles.row]} testID={testID}>
      {/* Drawn over the hairline, so nothing moves when you pick one. */}
      {selected && <View pointerEvents="none" style={styles.picked} />}
      {icon ? <Icon name={icon} size={22} color={roles.ink} /> : null}
      <View style={styles.words}>
        <Text style={[typography.headline, { color: roles.ink }]}>{label}</Text>
        {detail ? <Text style={[typography.footnote, { color: roles.ink2 }]}>{detail}</Text> : null}
      </View>
      <View style={styles.circle}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.fill, fill]}>
          <Icon name="check" size={13} color={roles.onBrand} weight="bold" />
        </Animated.View>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: 20, paddingVertical: 8, borderRadius: radii.input },
  picked: { position: 'absolute', top: -1, left: -1, right: -1, bottom: -1, borderWidth: 1.5, borderColor: roles.ink, borderRadius: radii.input, borderCurve: 'continuous' },
  words: { flex: 1, minWidth: 0 },
  circle: { width: 24, height: 24, borderRadius: radii.full, borderWidth: 1.5, borderColor: roles.ink3 },
  fill: { margin: -1.5, borderRadius: radii.full, backgroundColor: roles.ink, alignItems: 'center', justifyContent: 'center' },
});
