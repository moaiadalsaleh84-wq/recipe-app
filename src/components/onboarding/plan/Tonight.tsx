/**
 * "Here's tonight": the good part, before any ask for money. Tonight's real pick (the dinner you just planned, or one of
 * your own saves) as a big card that rises into place, what time to start, and how much of it you already have (only
 * when that is more than none). "Love it" goes on; "Pick something else" opens the dinner sheet for tonight.
 */
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { recipePhotos } from '../../../data/recipePhotos';
import type { Recipe } from '../../../data/mock';
import { dayKey } from '../../../lib/firstWeek';
import { haptics } from '../../../lib/haptics';
import { showTime } from '../../../lib/showTime';
import { duration } from '../../../lib/text';
import { springs } from '../../../motion';
import { color, type } from '../../../theme/brio';
import { Button, Screen, Tick } from '../../brio';
import { smallHead, useCompact } from '../../brio/compact';
import { Icon } from '../../Icon';
import { PhotoFrame } from '../../PhotoFrame';
import { Text } from '../../Text';
import { TopBar } from '../kit';
import { RiseText } from '../motion';

type Props = {
  name: string;
  recipe: Recipe;
  /** How many of its ingredients you have, of how many. */
  have: number;
  needed: number;
  /** "19:30": the dinner time they chose. */
  dinner: string;
  onBack: () => void;
  onLove: () => void;
};

export function Tonight({ name, recipe, have, needed, dinner, onBack, onLove }: Props) {
  const compact = useCompact();
  const reduce = useReducedMotion();
  const p = useSharedValue(0);
  // The reveal: the card rises and settles with a happy bounce (just a fade with Reduce Motion), with a tap as it lands.
  useEffect(() => {
    p.set(reduce ? withTiming(1, { duration: 200, reduceMotion: ReduceMotion.Never }) : withDelay(420, withSpring(1, springs.bouncy)));
    const t = setTimeout(() => haptics.tap(), reduce ? 200 : 520);
    return () => clearTimeout(t);
  }, [reduce, p]);
  const card = useAnimatedStyle(() => {
    const v = p.get();
    const left = reduce ? 0 : 1 - v;
    return { opacity: Math.min(1, Math.max(0, v * 1.4)), transform: [{ translateY: left * 70 }, { scale: 1 - left * 0.08 }] };
  });
  const photo = recipePhotos[recipe.id]?.card ?? recipe.image;
  const imageH = compact ? 150 : 210;
  const elsewhere = () => {
    haptics.select();
    router.push({ pathname: '/night', params: { date: dayKey(new Date()) } });
  };
  return (
    <Screen
      tone="butter"
      header={<TopBar chapter={3} fraction={0.9} butter onBack={onBack} />}
      footer={
        <View>
          <Button label="Love it" onPress={onLove} testID="tonight-love" />
          <Pressable onPress={elsewhere} hitSlop={8} style={styles.else} accessibilityRole="button" accessibilityLabel="Pick something else for tonight" testID="tonight-else">
            <Text style={[type.callout, styles.bold]}>Pick something else</Text>
          </Pressable>
        </View>
      }>
      <RiseText style={[type.xl, styles.title, compact && smallHead]}>Here’s tonight.</RiseText>
      <Text style={[type.body, styles.sub]}>{name ? `${name}, it fits the week you just planned.` : 'It fits the week you just planned.'}</Text>
      <Animated.View style={[styles.card, card]} testID="tonight-card" accessible accessibilityLabel={`${recipe.title}, ${duration(recipe.minutes)}, start at ${showTime(dinner)}${have > 0 ? `, you have ${have} of ${needed} ingredients` : ''}`}>
        <View style={{ height: imageH }}>
          {photo ? <Image source={photo} contentFit="cover" style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors /> : <PhotoFrame recipe={recipe} radius={0} edge="bottom" plate={imageH} style={StyleSheet.absoluteFill} />}
        </View>
        <View style={styles.info}>
          <Text style={[compact ? type.m : type.l, styles.dish]} numberOfLines={2}>
            {recipe.title}
          </Text>
          <View style={styles.facts}>
            <View style={styles.fact}>
              <Icon name="clock" size={16} color={color.ink} />
              <Text style={[type.callout, styles.bold]} maxFontSizeMultiplier={1.1}>{duration(recipe.minutes)}</Text>
            </View>
            <Text style={[type.callout, styles.bold]} maxFontSizeMultiplier={1.1}>{`Start at ${showTime(dinner)}`}</Text>
          </View>
          {have > 0 && (
            <View style={styles.have}>
              <View style={styles.haveDot}>
                <Tick size={11} color="#fff" />
              </View>
              <Text maxFontSizeMultiplier={1.1} style={styles.haveText}>{`You have ${have} of ${needed}`}</Text>
            </View>
          )}
        </View>
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: 4 },
  sub: { color: color.butterInk, marginTop: 8 },
  card: { marginTop: 18, borderRadius: 28, backgroundColor: color.paper, overflow: 'hidden', boxShadow: '0px 10px 28px rgba(92,71,0,0.22)' },
  info: { padding: 16, gap: 10 },
  dish: { color: color.ink },
  facts: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bold: { fontWeight: '700' },
  have: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', height: 30, paddingLeft: 7, paddingRight: 12, borderRadius: 15, backgroundColor: '#E3F3E8' },
  haveDot: { width: 18, height: 18, borderRadius: 9, backgroundColor: '#1F8A4C', alignItems: 'center', justifyContent: 'center' },
  haveText: { fontSize: 14, fontWeight: '600', color: '#14633A' },
  else: { alignSelf: 'center', marginTop: 14, minHeight: 32, justifyContent: 'center' },
});
