/** 01: the hook. The pile of saved recipes is a picture of the problem, laid out on the 390-wide mockup and scaled. */
import { Image } from 'expo-image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { recipePhotos } from '../../data/recipePhotos';
import { color, type } from '../../theme/brio';
import { Button, Plate, Screen, Stamp } from '../brio';
import { Text } from '../Text';
import { useCompact } from '../brio/compact';
import { BookmarkIcon } from './icons';

const PILE: [string, number, number, number][] = [
  ['butter-chicken', 22, 40, -9],
  ['chicken-egg-ramen', 84, 18, 6],
  ['sticky-chicken-wings', 146, 44, -4],
  ['margherita-pizza', 40, 118, 8],
  ['berry-french-toast', 108, 104, -12],
  ['chicken-green-curry', 170, 122, 5],
  ['prawn-fried-rice', 14, 196, -6],
  ['strawberry-cheesecake', 78, 190, 10],
  ['grilled-chicken-skewers', 142, 204, -3],
  ['chocolate-lava-cake', 206, 58, 11],
];
const W = 390;
const H = 322;

export function Hello({ onStart }: { onStart: () => void }) {
  const { width, height } = useWindowDimensions();
  const compact = useCompact();
  // The page appears once its photos are in, so it never shows empty white squares. Never wait longer than 2.5 s.
  const [ready, setReady] = useState(false);
  const waiting = useRef(PILE.length + 1);
  const loaded = useCallback(() => {
    if (--waiting.current <= 0) setReady(true);
  }, []);
  useEffect(() => {
    const id = setTimeout(() => setReady(true), 2500);
    return () => clearTimeout(id);
  }, []);
  // Smaller on short phones, so the words and the button are never pushed off.
  const k = Math.min(width, 430, Math.max(280, (height - 490) * (W / H))) / W;
  return (
    <View style={styles.back}>
    <View style={[styles.page, !ready && styles.hidden]}>
    <Screen
      tone="butter"
      footer={
        <View>
          <Button label="That’s me, let’s fix it" onPress={onStart} testID="ob-start" />
          <View style={styles.trust}>
            {['No account', '·', 'No sign-up', '·', 'Free to start'].map((t, i) => (
              <Text key={i} maxFontSizeMultiplier={1.2} style={styles.trustText}>
                {t}
              </Text>
            ))}
          </View>
          {/* "Restore my recipes" stays hidden until there is a backup to restore from. */}
        </View>
      }>
      <Text style={styles.brand} accessibilityRole="header">
        brio
      </Text>
      <View style={{ height: H * k, alignItems: 'center' }} accessible accessibilityRole="image" accessibilityLabel="A big pile of saved recipes, and only three cooked">
        <View style={{ width: W, height: H, transform: [{ scale: k }], transformOrigin: 'top' }}>
          {PILE.map(([id, left, top, rot]) => (
            <View key={id} style={[styles.thumb, { left, top, transform: [{ rotate: `${rot}deg` }] }]}>
              <Image source={recipePhotos[id].card} contentFit="cover" style={styles.photo} onLoadEnd={loaded} />
              <View style={styles.mark}>
                <BookmarkIcon color="#fff" size={12} />
              </View>
            </View>
          ))}
          <Plate source={recipePhotos['cheesy-baked-penne'].card} size={124} style={styles.plate} onLoadEnd={loaded} />
          <Stamp size={64} day="3" ring="cooked" seed="hello-three" backing style={styles.stamp} />
          <View style={[styles.label, styles.saved]}>
            <BookmarkIcon color={color.butter} size={11} />
            <Text maxFontSizeMultiplier={1} style={[styles.labelText, { color: color.paper }]}>
              Saved: 214
            </Text>
          </View>
          <View style={[styles.label, styles.cooked]}>
            <Text maxFontSizeMultiplier={1} style={styles.labelText}>
              Cooked: 3
            </Text>
          </View>
        </View>
      </View>
      <Text style={[type.xxl, styles.head, { marginTop: compact ? 12 : height >= 800 ? 36 : 16 }, compact && styles.headSmall]}>
        {'Saved 214.\nCooked 3.'}
      </Text>
      <Text style={[type.body, styles.body]}>Sound familiar? Brio is the recipe app built to get you cooking the things you save.</Text>
    </Screen>
    </View>
    </View>
  );
}

const styles = StyleSheet.create({
  back: { flex: 1, backgroundColor: color.butter },
  page: { flex: 1 },
  hidden: { opacity: 0 },
  headSmall: { fontSize: 38, lineHeight: 39 },
  brand: { ...type.m, fontSize: 28, lineHeight: 34, letterSpacing: -0.84, textAlign: 'center', marginTop: 4, marginBottom: 6 },
  thumb: { position: 'absolute', width: 62, height: 78, borderRadius: 12, backgroundColor: color.paper, boxShadow: '0px 0px 0px 3px #fff, 0px 8px 16px -6px rgba(90,60,0,0.45)' },
  photo: { width: 62, height: 78, borderRadius: 12 },
  mark: { position: 'absolute', right: 5, top: 5 },
  plate: { position: 'absolute', left: 246, top: 150 },
  stamp: { position: 'absolute', left: 306, top: 226 },
  label: { position: 'absolute', top: 290, height: 30, paddingHorizontal: 12, borderRadius: 15, flexDirection: 'row', alignItems: 'center', gap: 6 },
  saved: { left: 20, backgroundColor: color.ink },
  cooked: { left: 258, backgroundColor: color.paper },
  labelText: { ...type.caption, fontSize: 14, lineHeight: 18, fontWeight: '700' },
  head: { lineHeight: 48, marginHorizontal: 4 },
  body: { color: color.butterInk, marginTop: 12, marginHorizontal: 4 },
  trust: { flexDirection: 'row', justifyContent: 'center', gap: 12, marginTop: 14, flexWrap: 'wrap' },
  trustText: { ...type.footnote, fontWeight: '600', color: color.butterInk },
});
