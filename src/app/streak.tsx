/**
 * Streak +1 (redesign 07): shown after Finished when tonight's dinner grew the streak. The fox
 * celebrates in a soft glow with confetti, the number counts up, this week's days fill in one by
 * one, and "I'M COMMITTED" heads home (or on to Challenge complete, when this dinner finished it).
 * Reduce Motion: no confetti, no bounce; things simply fade in.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, Share, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ConfettiBurst } from '../components/ConfettiBurst';
import { Icon } from '../components/Icon';
import { Mascot } from '../components/mascot/Fox';
import { CountUp, Glow, SpeechBubble } from '../components/night';
import { PopButton } from '../components/pop';
import { Text } from '../components/Text';
import { haptics } from '../lib/haptics';
import { longestStreak, weekStart } from '../lib/progress';
import { playSound } from '../lib/sounds';
import { useStats } from '../state/stats';
import { useStore } from '../state/store';
import { pantryMatch } from '../lib/moods';
import { todayIndex, useTonightPick } from '../lib/tonightPick';
import { fonts, night, useTheme } from '../theme';

const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export default function StreakScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const { streak, streakDates } = useStats();
  const best = longestStreak(streakDates);
  useEffect(() => {
    haptics.success();
    playSound('celebrate');
  }, []);

  // This week, Monday to Sunday: which days count, and which one is today.
  const monday = weekStart(new Date());
  const counted = new Set(streakDates.map((d) => new Date(d).toDateString()));
  const today = new Date().toDateString();
  const days = LETTERS.map((letter, i) => {
    const d = new Date(monday);
    d.setDate(d.getDate() + i);
    return { letter, done: counted.has(d.toDateString()), today: d.toDateString() === today };
  });

  const done = () => {
    if (next === 'challenge') router.replace('/challenge');
    else if (router.canDismiss()) router.dismissAll();
    else router.replace('/');
  };
  const share = () => {
    Share.share({ message: `I’m on a ${streak}-day cooking streak in Pantry Pop!` }).catch(() => {});
  };
  // Shorter phones: a slightly smaller fox, so it all fits without scrolling.
  const fox = Math.round(Math.min(214, height * 0.25));

  return (
    <View style={{ flex: 1, backgroundColor: night.bg, paddingTop: insets.top + 16, paddingBottom: Math.max(insets.bottom, 16) + 8, paddingHorizontal: 20 }}>
      <ConfettiBurst count={36} />
      <SpeechBubble tail="down" center style={{ alignSelf: 'center', maxWidth: 330 }}>
        {streak > 1 ? 'I knew you’d cook! Same time tomorrow? I’ll bring the appetite.' : 'Day one! Same time tomorrow? I’ll bring the appetite.'}
      </SpeechBubble>
      <View style={{ alignItems: 'center', justifyContent: 'center', marginTop: 18 }}>
        <Glow size={fox * 1.7} />
        <Mascot pose="celebration" size={fox} mood="lively" testID="streak-fox" />
      </View>
      <View style={{ alignItems: 'center', marginTop: 12 }} accessible accessibilityRole="header" accessibilityLabel={`${streak} day streak`}>
        <CountUp to={streak} from={Math.max(0, streak - 1)} ms={600} delay={350} style={[styles.number, { color: night.saffron }]} />
        <Text style={[styles.label, { color: night.saffron }]}>day streak</Text>
        <Text style={[t.type.body, { color: t.colors.secondaryLabel, marginTop: 8, textAlign: 'center' }]}>
          {streak > 1 && streak >= best ? 'Your longest yet. Leftovers count too.' : 'Leftovers count too.'}
        </Text>
      </View>
      <View style={styles.week} accessibilityLabel={`This week: ${days.filter((d) => d.done).length} days cooked`}>
        {days.map((d, i) => (
          <DayCircle key={i} {...d} index={i} />
        ))}
      </View>
      <TomorrowLine />
      <View style={{ flex: 1 }} />
      <View style={styles.buttons}>
        <PopButton kind="secondary" icon="share" iconColor={night.sky} accessibilityLabel="Share your streak" onPress={share} style={{ width: 64 }} faceStyle={{ paddingHorizontal: 0 }} />
        <PopButton label="I’M COMMITTED" onPress={done} style={{ flex: 1 }} testID="streak-committed" />
      </View>
    </View>
  );
}

/**
 * "Tomorrow: Butter Chicken (2 of 6 at home) ›": tomorrow's planned dinner, or else a suggestion
 * (never tonight's dish). Tap to open it.
 */
function TomorrowLine() {
  const t = useTheme();
  const { plan, getRecipe, cooked, pantry } = useStore();
  const { tomorrow, picks } = useTonightPick();
  const tonight = cooked[0]?.recipeId;
  const planned = getRecipe(plan[(todayIndex() + 1) % 7]?.Dinner);
  const recipe = planned ?? [tomorrow, ...picks].find((p) => p && p.recipe.id !== tonight)?.recipe;
  if (!recipe) return null;
  const { have, needed } = pantryMatch(recipe, pantry);
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: recipe.id } })}
      accessibilityRole="button"
      accessibilityLabel={`Tomorrow: ${recipe.title}${have > 0 ? `, ${have} of ${needed} at home` : ''}. Open the recipe`}
      style={({ pressed }) => [styles.tomorrow, { opacity: pressed ? 0.6 : 1 }]}
      testID="streak-tomorrow"
    >
      <Text style={[t.type.body, { color: t.colors.secondaryLabel, flexShrink: 1, textAlign: 'center' }]} numberOfLines={2}>
        {'Tomorrow: '}
        <Text style={{ color: t.colors.label, fontFamily: fonts.interSemi }}>{recipe.title}</Text>
        {have > 0 ? ` (${have} of ${needed} at home)` : ''}
      </Text>
      <Icon name="chevronRight" size={13} color={t.colors.secondaryLabel} />
    </Pressable>
  );
}

/** One day of the week: saffron with a check when it counts, a pink ring on today. Fills in one by one. */
function DayCircle({ letter, done, today, index }: { letter: string; done: boolean; today: boolean; index: number }) {
  const t = useTheme();
  const reduceMotion = useReducedMotion();
  const v = useSharedValue(reduceMotion || !done ? 1 : 0);
  useEffect(() => {
    if (!done || reduceMotion) return;
    // After the number counts up, the days fill left to right (90 ms apart), with a small spring.
    v.set(withDelay(700 + index * 90, withSpring(1, { duration: 380, dampingRatio: 0.6 })));
  }, [done, reduceMotion, index, v]);
  const fill = useAnimatedStyle(() => ({ opacity: Math.min(1, v.get() * 1.5), transform: [{ scale: 0.6 + 0.4 * v.get() }] }));
  return (
    <View style={styles.day}>
      <View style={[styles.ring, today && { borderColor: night.pink }]}>
        <View style={[styles.circle, { backgroundColor: night.card }]}>
          {done && (
            <Animated.View style={[StyleSheet.absoluteFill, styles.circleFill, fill]}>
              <Icon name="check" size={18} color={night.onBright} />
            </Animated.View>
          )}
        </View>
      </View>
      <Text style={[t.type.label, { color: today ? t.colors.label : t.colors.secondaryLabel, fontSize: 13, marginTop: 8, fontFamily: today ? fonts.monoSemi : fonts.mono }]}>{letter}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  number: { fontFamily: fonts.condensed, fontSize: 112, lineHeight: 116 },
  label: { fontFamily: fonts.title, fontSize: 38, lineHeight: 42, marginTop: -4 },
  week: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 26 },
  day: { alignItems: 'center', flex: 1 },
  ring: { width: 44, height: 44, borderRadius: 22, borderWidth: 2.5, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  circle: { width: 34, height: 34, borderRadius: 17, overflow: 'hidden' },
  circleFill: { backgroundColor: night.saffron, alignItems: 'center', justifyContent: 'center', borderRadius: 17 },
  buttons: { flexDirection: 'row', gap: 12 },
  tomorrow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 22, minHeight: 44, paddingHorizontal: 8 },
});
