import { Screen } from '../../components/brio/Screen';
import { Text } from '../../components/Text';
import { color, type } from '../../theme/brio';

/** Today: a placeholder until step 7. */
export default function Today() {
  return (
    <Screen tabs>
      <Text style={[type.xl, { marginTop: 12 }]} accessibilityRole="header">
        Today
      </Text>
      <Text style={[type.body, { color: color.ink2, marginTop: 8 }]}>Your day will live here. It’s being built.</Text>
    </Screen>
  );
}
