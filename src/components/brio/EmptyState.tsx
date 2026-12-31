import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { color, type } from '../../theme/brio';
import { Icon, type IconName } from '../Icon';
import { Text } from '../Text';

/** An empty shelf: a round butter icon, a title, one line. The same on an empty cookbook and an empty Favorites. */
export function EmptyState({ icon, title, body, children, testID }: { icon: IconName; title: string; body: string; children?: ReactNode; testID?: string }) {
  return (
    <View style={styles.empty} testID={testID}>
      <View style={styles.circle}>
        <Icon name={icon} size={34} color={color.ink} />
      </View>
      <Text style={[type.l, styles.center]}>{title}</Text>
      <Text style={[type.body, styles.mute, styles.center]}>{body}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', gap: 10, marginTop: 56, paddingHorizontal: 12 },
  circle: { width: 96, height: 96, borderRadius: 48, backgroundColor: color.butter, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  center: { textAlign: 'center' },
  mute: { color: color.ink2 },
});
