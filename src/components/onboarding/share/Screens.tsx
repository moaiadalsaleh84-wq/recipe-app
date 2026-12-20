/** The practice's ordinary pages: 13 (why), 19 (now for real) and 20 (your first recipe). */
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import type { Received } from '../../../data/sharePractice';
import { recipePhotos } from '../../../data/recipePhotos';
import { haptics } from '../../../lib/haptics';
import { color, type } from '../../../theme/brio';
import { Button, Plate, Screen, Stamp } from '../../brio';
import { Text } from '../../Text';
import { TopBar, Title } from '../kit';
import { CheckDot } from './icons';

export function Intro({ onBack, onStart, onLater }: { onBack: () => void; onStart: () => void; onLater: () => void }) {
  return (
    <Screen
      tone="butter"
      header={<TopBar chapter={2} fraction={0.1} butter onBack={onBack} onSkip={onLater} skipLabel="Later" />}
      footer={
        <View>
          <Button label="Set it up, takes a minute" onPress={onStart} testID="share-start" />
          <Text style={styles.nothing}>You’ll practise right here. Nothing gets shared.</Text>
        </View>
      }>
      <View style={styles.phone} accessible accessibilityRole="image" accessibilityLabel="A recipe video with the note Saved to Brio">
        <View style={styles.screen}>
          <Image source={recipePhotos['cheesy-baked-penne'].card} contentFit="cover" contentPosition={{ left: '60%' }} style={StyleSheet.absoluteFill} />
          <LinearGradient colors={['rgba(0,0,0,0.35)', 'transparent', 'transparent', 'rgba(0,0,0,0.7)']} locations={[0, 0.16, 0.55, 1]} style={StyleSheet.absoluteFill} />
          <View style={styles.saved}>
            <AppIcon size={36} />
            <View style={styles.flex}>
              <Text style={[type.s, { fontSize: 16, lineHeight: 20 }]}>Saved to Brio</Text>
              <Text style={[type.caption, styles.savedSub]}>Cheesy baked penne · 7 ingredients</Text>
            </View>
            <CheckDot size={26} />
          </View>
        </View>
      </View>
      <Text style={[type.xl, styles.head]} accessibilityRole="header">
        Save any recipe without leaving the app you’re in.
      </Text>
      <View style={styles.sources}>
        {['TikTok', 'Instagram', 'YouTube', 'Safari'].map((s) => (
          <View key={s} style={styles.source}>
            <Text style={styles.sourceText}>{s}</Text>
          </View>
        ))}
      </View>
    </Screen>
  );
}

export function AppIcon({ size }: { size: number }) {
  return (
    <View style={[styles.appIcon, { width: size, height: size, borderRadius: size * 0.25 }]}>
      <Text style={[type.m, { fontSize: size * 0.78, lineHeight: size * 0.95 }]}>b</Text>
    </View>
  );
}

const DONE = ['Share', 'More', 'Edit', '+ Brio', 'To the top'];

export function RealSave({ onBack, onLater }: { onBack: () => void; onLater: () => void }) {
  const open = (url: string) => void Linking.openURL(url).catch(() => {});
  return (
    <Screen
      header={<TopBar chapter={2} fraction={0.85} onBack={onBack} />}
      footer={
        <View>
          <View style={styles.pair}>
            <Button label="Open TikTok" onPress={() => open('https://www.tiktok.com/')} style={styles.flex} />
            <Button label="Open Instagram" onPress={() => open('https://www.instagram.com/')} style={styles.flex} />
          </View>
          <Pressable
            onPress={() => {
              haptics.select();
              onLater();
            }}
            hitSlop={8}
            style={styles.later}
            accessibilityRole="button"
            testID="share-later">
            <Text style={[type.callout, styles.bold]}>I’ll do it later</Text>
          </Pressable>
        </View>
      }>
      <Title>You’ve got it. Now once for real.</Title>
      <View style={styles.recap}>
        {DONE.map((d) => (
          <View key={d} style={styles.done}>
            <CheckDot size={16} />
            <Text style={styles.doneText}>{d}</Text>
          </View>
        ))}
      </View>
      <View style={styles.wait}>
        {[250, 176, 110].map((d, i) => (
          <View
            key={d}
            style={[styles.ring, { width: d, height: d, borderRadius: d / 2, top: 124 - d / 2 }, i === 2 ? { backgroundColor: 'rgba(255,210,63,0.35)' } : { borderWidth: 1.5, borderColor: `rgba(0,0,0,${i ? 0.1 : 0.06})` }]}
          />
        ))}
        <View style={styles.waitIcon}>
          <AppIcon size={68} />
        </View>
        <View style={styles.waitWords}>
          <Text style={[type.s, styles.centre]}>Waiting for your first recipe…</Text>
          <Text style={[type.footnote, styles.centre, styles.mute]}>Share any recipe video to Brio. This screen updates when it lands.</Text>
        </View>
      </View>
    </Screen>
  );
}

export function FirstSave({ recipe, onBack, onContinue }: { recipe: Received; onBack: () => void; onContinue: () => void }) {
  return (
    <Screen header={<TopBar chapter={2} fraction={1} onBack={onBack} />} footer={<Button label="Continue" onPress={onContinue} />}>
      <Title sub="Brio watched the video and wrote the recipe out for you.">Got it. Your first recipe is in.</Title>
      <View style={styles.dish}>
        <Plate source={recipe.photo} size={190} big label={recipe.title} />
        <Stamp seed="first-save" kind="star" size={86} day="no. 1" month="saved" style={styles.stamp} />
      </View>
      <Text style={[type.l, styles.centre]}>{recipe.title}</Text>
      <Text style={[type.footnote, styles.centre, styles.mute]}>{`from ${recipe.from}`}</Text>
      <View style={styles.found}>
        {[
          [`${recipe.ingredients} ingredients`, `scaled to ${recipe.plates} plates`],
          [`${recipe.steps} steps`, `with a ${recipe.timerMinutes} min timer`],
        ].map(([what, how], i) => (
          <View key={what} style={[styles.row, i > 0 && styles.line]}>
            <CheckDot size={24} />
            <Text style={[type.body, styles.bold]}>{what}</Text>
            <Text style={[type.footnote, styles.how]}>{how}</Text>
          </View>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontWeight: '600' },
  mute: { color: color.ink2 },
  centre: { textAlign: 'center' },
  nothing: { ...type.footnote, fontSize: 14, fontWeight: '500', color: color.butterInk, textAlign: 'center', marginTop: 14 },
  phone: { alignSelf: 'center', marginTop: 14, width: 252, height: 372, borderRadius: 34, borderWidth: 0, boxShadow: '0px 0px 0px 6px #000, 0px 30px 50px -20px rgba(0,0,0,0.6)' },
  screen: { flex: 1, borderRadius: 34, overflow: 'hidden', backgroundColor: color.ink },
  saved: { position: 'absolute', left: 10, right: 10, bottom: 10, backgroundColor: color.paper, borderRadius: 22, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10, boxShadow: '0px 10px 24px rgba(0,0,0,0.3)' },
  savedSub: { fontWeight: '400', color: color.ink2 },
  appIcon: { backgroundColor: color.butter, alignItems: 'center', justifyContent: 'center' },
  head: { fontSize: 38, lineHeight: 39, textAlign: 'center', marginTop: 28, marginHorizontal: 4 },
  sources: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginTop: 14 },
  source: { height: 30, paddingHorizontal: 12, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.55)', justifyContent: 'center' },
  sourceText: { ...type.footnote, fontWeight: '600' },
  pair: { flexDirection: 'row', gap: 10 },
  later: { alignSelf: 'center', marginTop: 14 },
  recap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 14 },
  done: { height: 28, paddingLeft: 6, paddingRight: 10, borderRadius: 14, backgroundColor: color.basilSoft, flexDirection: 'row', alignItems: 'center', gap: 5 },
  doneText: { ...type.footnote, fontWeight: '600', color: color.basilText },
  wait: { height: 300, borderRadius: 30, backgroundColor: color.fill, overflow: 'hidden', marginTop: 14 },
  ring: { position: 'absolute', alignSelf: 'center' },
  waitIcon: { position: 'absolute', top: 90, alignSelf: 'center', boxShadow: '0px 10px 20px -8px rgba(90,60,0,0.5)', borderRadius: 17 },
  waitWords: { position: 'absolute', left: 8, right: 8, bottom: 22, gap: 3 },
  dish: { alignSelf: 'center', marginTop: 34, marginBottom: 26 },
  stamp: { position: 'absolute', right: -40, top: -20, transform: [{ rotate: '12deg' }] },
  found: { marginTop: 10 },
  row: { height: 46, flexDirection: 'row', alignItems: 'center', gap: 12 },
  line: { borderTopWidth: 1, borderTopColor: color.line },
  how: { marginLeft: 'auto', fontSize: 14, color: color.ink2 },
});
