import { Pressable, StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';
import { haptics } from '../../lib/haptics';
import { PRESS, usePress } from '../../motion';
import { color, radius, type } from '../../theme/brio';
import { Text } from '../Text';
import { Tick } from './Tick';

type Props = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  /** 44 high, for answering a question; the plain chip is 34. */
  large?: boolean;
  /** Show a tick when selected (diet answers). */
  tick?: boolean;
};

export function Chip({ label, selected, onPress, large, tick }: Props) {
  const press = usePress({ scale: PRESS.base });
  const ink = selected ? color.paper : color.ink;
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={onPress ? { selected: !!selected } : undefined}
      disabled={!onPress}
      hitSlop={large ? 0 : 5}
      onPress={() => {
        haptics.select();
        onPress?.();
      }}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}>
      <Animated.View style={[styles.chip, large ? styles.large : styles.small, { backgroundColor: selected ? color.ink : color.fill }, press.style]}>
        {tick && selected && <Tick size={large ? 16 : 14} color={color.butter} />}
        <Text numberOfLines={1} style={[type.callout, styles.label, large && styles.largeLabel, { color: ink }]}>
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.full },
  small: { minHeight: 34, paddingHorizontal: 14 },
  large: { minHeight: 44, paddingHorizontal: 16 },
  label: { fontWeight: '600' },
  largeLabel: { fontSize: 16 },
});
