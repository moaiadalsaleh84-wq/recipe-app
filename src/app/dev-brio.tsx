import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Button, Chip, Grain, OptionRow, Plate, Screen, Stamp, type Tone } from '../components/brio';
import { Icon } from '../components/Icon';
import { STEP_KEY } from '../components/onboarding/stepKey';
import { Text } from '../components/Text';
import { recipePhotos } from '../data/recipePhotos';
import { dinnerStamp } from '../lib/stampSeed';
import { useStore } from '../state/store';
import { color, radius, type } from '../theme/brio';

const TYPE = ['xxl', 'xl', 'l', 'm', 's', 'body', 'bodyBold', 'callout', 'footnote', 'caption'] as const;
const DIET = ['Vegetarian', 'No pork', 'Halal', 'Gluten-free'];
const TONES: Tone[] = ['paper', 'butter', 'ink'];
/** Made-up dinners, only to show many stamps at once. */
const DINNERS = Array.from({ length: 60 }, (_, i) => ({ recipeId: `demo-${i}`, date: new Date(2026, 9, 1 + i, 18, 30).toISOString() }));

/**
 * Dev tool, not part of the app: every Brio base part on one page.
 * Only in development (Expo Go), or builds made with EXPO_PUBLIC_DEV_ROUTES=1. Open it by holding the Wall's title.
 */
export default function DevBrio() {
  const [tone, setTone] = useState<Tone>('paper');
  const [diet, setDiet] = useState(['No pork']);
  const [one, setOne] = useState('videos');
  const [presses, setPresses] = useState(0);
  const [wall, setWall] = useState(false);
  const { restartOnboarding } = useStore();
  if (!__DEV__ && process.env.EXPO_PUBLIC_DEV_ROUTES !== '1') return null;
  const restart = async () => {
    await AsyncStorage.setItem(STEP_KEY, 'hello');
    restartOnboarding();
    router.replace({ pathname: '/onboarding', params: { restart: String(Date.now()) } });
  };
  const photos = Object.values(recipePhotos).slice(0, 3);
  const onInk = tone === 'ink';
  const text = { color: onInk ? color.paper : color.ink };
  return (
    <Screen
      tone={tone}
      header={
        <View style={styles.wrap}>
          {TONES.map((t) => (
            <Chip key={t} label={t} selected={tone === t} onPress={() => setTone(t)} />
          ))}
        </View>
      }
      footer={<Button label={onInk ? 'That makes sense' : 'Continue'} kind={onInk ? 'butter' : 'black'} onPress={() => {}} />}>
      <View style={styles.page}>
        <Button label="Restart onboarding" kind="outline" onPress={() => void restart()} testID="dev-restart-onboarding" />
        {/* Switched off in the app until the share extension works (lib/features). */}
        <Button label="Try the share practice" kind="outline" onPress={() => router.push('/dev-share')} testID="dev-share" />
        <Button label="See screen 20 (sample recipe)" kind="outline" onPress={() => router.push({ pathname: '/dev-share', params: { step: 'first' } })} testID="dev-share-first" />
        <View style={styles.stampStage}>
          {presses > 0 && <Stamp key={presses} press backing size={180} seed="demo-press" day="18" month="dec" ring="cooked by sam" />}
        </View>
        <Button label="Stamp it" silent onPress={() => setPresses((n) => n + 1)} />
        <View style={styles.wrap}>
          <Stamp size={96} seed="demo-date" day="19" month="dec" ring="cooked by sam" />
          <Stamp size={96} seed="demo-long" day="3" month="dec" ring="cooked by maximiliana-josephine" />
          <Stamp size={64} kind="solid" seed="demo-solid" day="3" month="wks" />
          <Stamp size={64} kind="solid" seed="demo-check" day="✓" />
          <Stamp size={64} kind="solid" seed="demo-yes" day="yes" color={color.basil} />
          <Stamp size={64} kind="star" seed="demo-star" day="1st" month="time" />
          <Stamp size={64} kind="star" seed="demo-star2" day="★" />
          <Stamp size={64} kind="fav" seed="demo-fav" day="fave" />
          <Stamp size={64} kind="fav" seed="demo-fav2" day="♥" />
        </View>
        <Button label={wall ? 'Hide the 60 stamps' : 'Show 60 stamps'} kind="outline" onPress={() => setWall((w) => !w)} />
        {wall && (
          <View style={styles.wrap}>
            {DINNERS.map((d) => (
              <Stamp key={d.recipeId} size={50} ring="cooked" {...dinnerStamp(d)} />
            ))}
          </View>
        )}
        {TYPE.map((k) => (
          <Text key={k} style={[type[k], text]}>{k.length < 4 ? `Saved 214. Cooked 3.` : `${k}: cook what you save`}</Text>
        ))}
        <View style={styles.wrap}>
          {Object.entries(color).map(([name, hex]) => (
            <View key={name} style={styles.swatch}>
              <View style={[styles.dot, { backgroundColor: hex }]} />
              <Text style={[type.caption, text]}>{name}</Text>
            </View>
          ))}
        </View>
        <Button label="Cook tonight" onPress={() => {}} testID="brio-black" />
        <View style={styles.pair}>
          <Button label="Back" kind="outline" onPress={() => {}} style={styles.half} />
          <Button label="Next step" onPress={() => {}} style={styles.half} />
        </View>
        <Button label="Butter button" kind="butter" onPress={() => {}} />
        <Button label="Not yet" disabled onPress={() => {}} />
        <View style={styles.wrap}>
          <Button label="Small" small onPress={() => {}} />
          <Button label="Small outline" small kind="outline" onPress={() => {}} />
        </View>
        <View style={styles.plates}>
          {photos.map((p, i) => (
            <Plate key={i} source={p.card} size={i === 0 ? 150 : 64} big={i === 0} />
          ))}
        </View>
        <View style={styles.wrap}>
          {DIET.map((d) => (
            <Chip key={d} label={d} large tick selected={diet.includes(d)} onPress={() => setDiet((x) => (x.includes(d) ? x.filter((y) => y !== d) : [...x, d]))} />
          ))}
        </View>
        <View style={styles.rows}>
          <OptionRow title="Saved videos" detail="TikTok, Instagram, YouTube" many icon={(c) => <Icon name="play" size={20} color={c} />} selected={one === 'videos'} onPress={() => setOne('videos')} />
          <OptionRow title="Screenshots" detail="Somewhere in my camera roll" many icon={(c) => <Icon name="camera" size={20} color={c} />} selected={one === 'shots'} onPress={() => setOne('shots')} />
          <OptionRow title="About half" selected={one === 'half'} onPress={() => setOne('half')} />
        </View>
        <View style={styles.butter}>
          <Grain />
          <Text style={[type.m]}>Tonight</Text>
          <Text style={[type.callout, { color: color.butterInk }]}>A butter surface with its paper grain.</Text>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: 16, paddingTop: 8 },
  stampStage: { height: 200, alignItems: 'center', justifyContent: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  swatch: { width: 72, alignItems: 'center', gap: 4 },
  dot: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: color.line },
  pair: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  plates: { flexDirection: 'row', alignItems: 'center', gap: 24, padding: 12 },
  rows: { gap: 10 },
  butter: { backgroundColor: color.butter, borderRadius: radius.card, padding: 16, gap: 4, overflow: 'hidden' },
});
