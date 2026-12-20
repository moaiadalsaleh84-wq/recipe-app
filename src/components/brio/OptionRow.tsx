import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { haptics } from '../../lib/haptics';
import { PRESS, usePress } from '../../motion';
import { color, radius, type } from '../../theme/brio';
import { Text } from '../Text';
import { Tick } from './Tick';
import { useCompact } from './compact';

type Props = {
  title: string;
  detail?: string;
  /** An icon in its own small tile on the left. It should read on white and on the dark tile. */
  icon?: (color: string) => ReactNode;
  selected: boolean;
  onPress: () => void;
  /** Several answers can be picked: a square tick box. One answer: round. */
  many?: boolean;
};

/** One answer to a question: a soft row that turns black, with a butter tick, when picked. */
export function OptionRow({ title, detail, icon, selected, onPress, many }: Props) {
  const press = usePress({ scale: PRESS.card });
  const compact = useCompact();
  const ink = selected ? color.paper : color.ink;
  return (
    <Pressable
      accessibilityRole={many ? 'checkbox' : 'radio'}
      accessibilityState={{ checked: selected }}
      onPress={() => {
        haptics.select();
        onPress();
      }}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}>
      <Animated.View style={[styles.row, compact && styles.tight, { backgroundColor: selected ? color.ink : color.fill }, press.style]}>
        {icon && <View style={[styles.tile, compact && styles.tileTight, { backgroundColor: selected ? '#2A2A2A' : color.paper }]}>{icon(ink)}</View>}
        <View style={styles.words}>
          <Text style={[type.bodyBold, styles.title, { color: ink }]}>{title}</Text>
          {!!detail && <Text style={[type.footnote, styles.detail, { color: selected ? '#BDB8AD' : color.ink2 }]}>{detail}</Text>}
        </View>
        <View style={[styles.box, many && styles.square, selected ? styles.boxOn : styles.boxOff]}>{selected && <Tick color={color.ink} />}</View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, paddingHorizontal: 16, borderRadius: radius.row, borderCurve: 'continuous' },
  tight: { minHeight: 52, paddingVertical: 7, paddingHorizontal: 12, gap: 10 },
  tileTight: { width: 34, height: 34, borderRadius: 11 },
  tile: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1, gap: 1 },
  title: { lineHeight: 21 },
  detail: { lineHeight: 17 },
  box: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  square: { borderRadius: 8 },
  boxOff: { borderWidth: 2, borderColor: '#CFCBC2' },
  boxOn: { backgroundColor: color.butter },
});
