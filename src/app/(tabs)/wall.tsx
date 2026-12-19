import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Screen } from '../../components/brio/Screen';
import { Icon } from '../../components/Icon';
import { Text } from '../../components/Text';
import { PressableScale } from '../../components/ui/PressableScale';
import { useStore } from '../../state/store';
import { color, type } from '../../theme/brio';

/** The Wall: a placeholder until step 10. Settings open from your initial, top right. */
export default function Wall() {
  const { profile } = useStore();
  const initial = profile.name.trim().match(/\p{L}|\p{N}/u)?.[0]?.toUpperCase();
  return (
    <Screen tabs>
      <View style={styles.top}>
        {/* In development only: hold the title to open the dev page (restart onboarding there). */}
        <Text style={[type.xl, styles.title]} accessibilityRole="header" onLongPress={__DEV__ ? () => router.push('/dev-brio') : undefined} suppressHighlighting>
          Wall
        </Text>
        <PressableScale onPress={() => router.push('/settings')} accessibilityRole="button" accessibilityLabel="Settings" style={styles.you} testID="wall-settings">
          {/* No name yet: a person. */}
          {initial ? <Text style={type.button}>{initial}</Text> : <Icon name="person" size={18} color={color.ink} />}
        </PressableScale>
      </View>
      <Text style={[type.body, { color: color.ink2, marginTop: 8 }]}>Your stamps will live here. It’s being built.</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12 },
  title: { flex: 1 },
  you: { width: 44, height: 44, borderRadius: 22, backgroundColor: color.fill, alignItems: 'center', justifyContent: 'center' },
});
