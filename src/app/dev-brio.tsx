import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Chip, Grain, OptionRow, Plate, Screen, type Tone } from '../components/brio';
import { Icon } from '../components/Icon';
import { Text } from '../components/Text';
import { recipePhotos } from '../data/recipePhotos';
import { color, radius, type } from '../theme/brio';

const TYPE = ['xxl', 'xl', 'l', 'm', 's', 'body', 'bodyBold', 'callout', 'footnote', 'caption'] as const;
const DIET = ['Vegetarian', 'No pork', 'Halal', 'Gluten-free'];
const TONES: Tone[] = ['paper', 'butter', 'ink'];

/**
 * Dev tool, not part of the app: every Brio base part on one page.
 * Only enabled in builds made with EXPO_PUBLIC_DEV_ROUTES=1.
 */
export default function DevBrio() {
  const [tone, setTone] = useState<Tone>('paper');
  const [diet, setDiet] = useState(['No pork']);
  const [one, setOne] = useState('videos');
  if (process.env.EXPO_PUBLIC_DEV_ROUTES !== '1') return null;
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
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  swatch: { width: 72, alignItems: 'center', gap: 4 },
  dot: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: color.line },
  pair: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  plates: { flexDirection: 'row', alignItems: 'center', gap: 24, padding: 12 },
  rows: { gap: 10 },
  butter: { backgroundColor: color.butter, borderRadius: radius.card, padding: 16, gap: 4, overflow: 'hidden' },
});
