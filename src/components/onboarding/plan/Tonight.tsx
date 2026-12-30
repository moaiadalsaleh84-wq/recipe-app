/**
 * "Here's tonight": the good part, before any ask for money. Tonight's real pick (the dinner you just planned, or one of
 * your own saves) as a big card that rises into place, what time to start, and how much of it you already have (only
 * when that is more than none). "Love it" goes on; "Pick something else" opens the dinner sheet for tonight.
 */
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeInDown, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { recipePhotos } from '../../../data/recipePhotos';
import type { Recipe } from '../../../data/mock';
import { dayKey } from '../../../lib/firstWeek';
import { haptics } from '../../../lib/haptics';
import { showTime } from '../../../lib/showTime';
import { duration } from '../../../lib/text';
import { springs } from '../../../motion';
import { color, type } from '../../../theme/brio';
import { Button, Screen, Tick } from '../../brio';
import { CardImage } from '../../brio/CardImage';
import { iconRow, needLine } from '../../../lib/whyTonight';
import { smallHead, useCompact } from '../../brio/compact';
import { Icon } from '../../Icon';
import { FoodIcon } from '../../FoodIcon';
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
  /** Why it was picked (lib/whyTonight). */
  why: string[];
  onBack: () => void;
  onLove: () => void;
};

export function Tonight({ name, recipe, have, needed, dinner, why, onBack, onLove }: Props) {
  const compact = useCompact();
  const { width } = useWindowDimensions();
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
    return {
      opacity: Math.min(1, Math.max(0, v * 1.4)),
      transform: [{ translateY: left * 70 }, { scale: 1 - left * 0.08 }],
    };
  });
  const photo = recipePhotos[recipe.id]?.card ?? recipe.image;
  const imageH = compact ? 84 : 190;
  // Icons that fit one row (36 wide, 8 apart, inside the page's 16 margins), the rest as "+N".
  const { shown, more } = iconRow(recipe.ingredients.length, Math.floor((width - 32 + 8) / 44));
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
      }
    >
      <RiseText style={[type.xl, styles.title, compact && smallHead]}>Here’s tonight.</RiseText>
      <Text style={[type.body, styles.sub, compact && styles.subTight]}>Your first Brio dinner. Let’s make it count.</Text>
      <Animated.View
        style={[styles.card, card]}
        testID="tonight-card"
        accessible
        accessibilityLabel={`${recipe.title}, ${duration(recipe.minutes)}, start at ${showTime(dinner)}${have > 0 ? `, you have ${have} of ${needed} ingredients` : ''}`}
      >
        <View style={{ height: imageH }}>
          <CardImage recipe={recipe} source={photo} radius={0} edge="bottom" plate={imageH} />
        </View>
        <View style={styles.info}>
          <Text style={[compact ? type.m : type.l, styles.dish]} numberOfLines={2}>
            {recipe.title}
          </Text>
          <View style={styles.facts}>
            <View style={styles.fact}>
              <Icon name="clock" size={16} color={color.ink} />
              <Text style={[type.callout, styles.bold]} maxFontSizeMultiplier={1.1}>
                {duration(recipe.minutes)}
              </Text>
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
      <Animated.View entering={reduce ? FadeIn.duration(200) : FadeInDown.duration(320).delay(900)} style={styles.more}>
        <Text style={[type.footnote, styles.label]} accessibilityRole="header">
          Why Brio picked it
        </Text>
        <View style={styles.chips}>
          {why.map((w) => (
            <View key={w} style={styles.chip}>
              <Text style={[type.footnote, styles.chipText]} maxFontSizeMultiplier={1.1}>
                {w}
              </Text>
            </View>
          ))}
        </View>
        {recipe.ingredients.length > 0 && (
          <>
            <Text style={[type.footnote, styles.label, { marginTop: compact ? 10 : 16 }]} accessibilityRole="header">
              {needLine(recipe.ingredients.length)}
            </Text>
            <View style={styles.icons} accessible accessibilityLabel={`${needLine(recipe.ingredients.length)}: ${recipe.ingredients.map((i) => i.name).join(', ')}`}>
              {recipe.ingredients.slice(0, shown).map((i) => (
                <View key={i.id ?? i.name} style={styles.iconDot}>
                  <FoodIcon name={i.name} aisle={i.aisle} size={26} />
                </View>
              ))}
              {more > 0 && (
                <View style={[styles.iconDot, styles.moreDot]}>
                  <Text style={styles.moreText} maxFontSizeMultiplier={1}>{`+${more}`}</Text>
                </View>
              )}
            </View>
          </>
        )}
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: 4 },
  sub: { color: color.butterInk, marginTop: 8 },
  subTight: { fontSize: 15, lineHeight: 20, marginTop: 4 },
  card: {
    marginTop: 14,
    borderRadius: 28,
    backgroundColor: color.paper,
    overflow: 'hidden',
    boxShadow: '0px 10px 28px rgba(92,71,0,0.22)',
  },
  info: { padding: 14, gap: 8 },
  dish: { color: color.ink },
  facts: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bold: { fontWeight: '700' },
  have: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    height: 30,
    paddingLeft: 7,
    paddingRight: 12,
    borderRadius: 15,
    backgroundColor: '#E3F3E8',
  },
  haveDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#1F8A4C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  haveText: { fontSize: 14, fontWeight: '600', color: '#14633A' },
  more: { marginTop: 14 },
  label: { color: color.butterInk, fontWeight: '700', marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    height: 30,
    paddingHorizontal: 12,
    borderRadius: 15,
    backgroundColor: color.paper,
    justifyContent: 'center',
  },
  chipText: { color: color.ink, fontWeight: '600' },
  icons: { flexDirection: 'row', gap: 8 },
  iconDot: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: color.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreDot: { backgroundColor: color.ink },
  moreText: { fontSize: 13, fontWeight: '700', color: color.paper },
  else: {
    alignSelf: 'center',
    marginTop: 14,
    minHeight: 32,
    justifyContent: 'center',
  },
});
