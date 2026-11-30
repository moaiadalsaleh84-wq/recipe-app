/** Every fox pose side by side (to check the art). Only enabled with EXPO_PUBLIC_DEV_ROUTES=1. */
import { ScrollView, View } from 'react-native';
import { Mascot } from '../components/mascot/Fox';
import { FOX_ART, type FoxArtPose } from '../components/mascot/foxImages';
import { Text } from '../components/Text';
import { useTheme } from '../theme';

export default function DevFox() {
  const t = useTheme();
  if (process.env.EXPO_PUBLIC_DEV_ROUTES !== '1') return null;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 60, gap: 16, backgroundColor: t.colors.background }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {(Object.keys(FOX_ART) as FoxArtPose[]).map((p) => (
          <View key={p} style={{ alignItems: 'center', width: 110 }}>
            <Mascot pose={p} size={110} />
            <Text style={[t.type.caption1, { color: t.colors.secondaryLabel }]}>{p}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}
