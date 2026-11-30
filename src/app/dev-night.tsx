/** The redesign's building blocks on one page (to check them). Only with EXPO_PUBLIC_DEV_ROUTES=1. */
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Pressable } from 'react-native';
import { MascotPerch } from '../components/mascot/Fox';
import { Bar, CheckCircle, MonoLabel, PinkCard, Segments, SpeechBubble, StatPills, Tag } from '../components/night';
import { PopButton } from '../components/pop';
import { Text } from '../components/Text';
import { useTheme } from '../theme';

export default function DevNight() {
  const t = useTheme();
  const [checked, setChecked] = useState(false);
  if (process.env.EXPO_PUBLIC_DEV_ROUTES !== '1') return null;
  return (
    <ScrollView style={{ backgroundColor: t.colors.background }} contentContainerStyle={{ padding: 20, paddingTop: 60, gap: 18 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={[t.type.largeTitle, { color: t.colors.label }]}>Groceries</Text>
        <StatPills />
      </View>
      <Text style={[t.type.hero, { color: t.colors.label }]}>Dinner, sorted.</Text>
      <Text style={[t.type.body, { color: t.colors.secondaryLabel }]}>Save recipes from TikTok, plan your week and cook step by step.</Text>
      <MonoLabel color={t.night.pink}>Tonight’s pick</MonoLabel>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Tag label="Italian" accent="saffron" />
        <Tag label="Vegetarian" accent="green" />
        <Tag label="Kids love it" accent="sky" />
      </View>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <PopButton label="Cook this tonight" badge="+50 XP" style={{ flex: 1 }} />
        <PopButton kind="secondary" icon="shuffle" accessibilityLabel="Another idea" style={{ width: 62 }} faceStyle={{ paddingHorizontal: 0 }} />
      </View>
      <PopButton kind="secondary" label="I already have an account" />
      <PopButton label="Shop the week" trailing="7 TO BUY" />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <PopButton kind="secondary" label="Good" style={{ flex: 1 }} />
        <PopButton kind="selected" label="Loved it" style={{ flex: 1 }} />
      </View>
      <View style={{ marginTop: 110 }}>
        <SpeechBubble tail="right" style={{ marginRight: 150, marginBottom: 14 }}>
          Pizza night! You already have 2 of 5 at home.
        </SpeechBubble>
        <View>
          <MascotPerch pose="cardpeek" size={98} side="top" inset={30} />
          <PinkCard>
            <MonoLabel color={t.night.onPink}>Week 48 · Challenge</MonoLabel>
            <Text style={[t.type.title2, { color: t.night.onPink }]}>Cook 5 dinners</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6 }}>
              <Bar value={0.6} color={t.night.onPink} track={t.night.pinkTrack} height={10} style={{ flex: 1 }} />
              <Text style={[t.type.mono, { color: t.night.onPink }]}>3/5</Text>
            </View>
          </PinkCard>
        </View>
      </View>
      <View style={{ marginLeft: 70, marginTop: 20 }}>
        <MascotPerch pose="chefpeek" size={120} side="left" inset={-10} />
        <View style={{ backgroundColor: t.night.amberTint, borderRadius: 16, padding: 16, minHeight: 110 }}>
          <MonoLabel color={t.night.saffron}>Chef’s tip</MonoLabel>
          <Text style={[t.type.body, { color: t.colors.label, marginTop: 6 }]}>Pat the mozzarella dry first, unless you like pizza soup.</Text>
        </View>
      </View>
      <Segments total={5} done={4} color={t.night.onPink} track={t.night.pinkTrack} height={10} style={{ backgroundColor: t.night.pink, padding: 10, borderRadius: 12 }} />
      <Pressable onPress={() => setChecked((c) => !c)} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <CheckCircle checked={checked} />
        <Text style={[t.type.item, { color: checked ? t.colors.secondaryLabel : t.colors.label }]}>Fresh basil</Text>
      </Pressable>
      <View style={{ height: 120 }} />
    </ScrollView>
  );
}
