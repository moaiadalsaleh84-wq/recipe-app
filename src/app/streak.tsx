/**
 * Streak milestone (redesign 07): shown after Finished only when tonight's dinner made the streak 3,
 * 7, 14, 30, 50 or 100 days. Other days the streak is one line on the Dinner's served screen. The fox
 * celebrates in a soft glow with confetti, the number counts up, this week's days fill in one by
 * one, and "Keep it going" heads home.
 * Reduce Motion: no confetti, no bounce; things simply fade in.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ScrollView, Share, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ConfettiBurst } from '../components/ConfettiBurst';
import { Icon } from '../components/Icon';
import { Mascot } from '../components/mascot/Fox';
import { CountUp, Glow, PopIn, SpeechBubble, Tag } from '../components/night';
import { MILESTONE_LINES, foxLine } from '../components/mascot/lineBank';
import { streakSticker } from '../data/stickers';
import { useFoxMemory } from '../lib/foxContext';
import { useStore } from '../state/store';
import { Text } from '../components/Text';
import { haptics } from '../lib/haptics';
import { celebrateIn } from '../motion';
import { longestStreak, weekStart } from '../lib/progress';
import { playSound } from '../lib/sounds';
import { useStats } from '../state/stats';
import { useTomorrowDinner } from '../lib/tonightPick';
import { fonts, night, roles, useTheme, typography, radii } from '../theme';
import { PressableScale } from '../components/ui/PressableScale';
import { Button } from '../components/ui/Button';
import { SwipeDown } from '../components/SwipeDown';

const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export default function StreakScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const { streak, streakDates } = useStats();
  const best = longestStreak(streakDates);
  const memory = useFoxMemory();
  const { fun, addStickers } = useStore();
  // 3, 7, 14, 30, 50 and 100 days: a bigger celebration, its own line and a sticker.
  const milestone = streakSticker(streak);
  const [newSticker] = useState(() => !!milestone && !(fun.stickers ?? []).includes(milestone.id));
  useEffect(() => {
    haptics.success();
    playSound('celebrate');
    if (milestone && newSticker) addStickers([milestone.id]);
    // Once, when the screen opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const line = milestone ? MILESTONE_LINES[streak](memory) : foxLine('streakExtended', { ...memory, streak, best }, new Date().toDateString());

  // This week, Monday to Sunday: which days count, and which one is today.
  const monday = weekStart(new Date());
  const counted = new Set(streakDates.map((d) => new Date(d).toDateString()));
  const today = new Date().toDateString();
  const days = LETTERS.map((letter, i) => {
    const d = new Date(monday);
    d.setDate(d.getDate() + i);
    return { letter, done: counted.has(d.toDateString()), today: d.toDateString() === today };
  });

  const [frame, setFrame] = useState(0);
  const [content, setContent] = useState(0);

  const done = () => {
    if (router.canDismiss()) router.dismissAll();
    else router.replace('/');
  };
  const share = () => {
    Share.share({ message: `I’m on a ${streak}-day cooking streak in Pantry Pop!` }).catch(() => {});
  };
  // Shorter phones: a slightly smaller fox, so it all fits without scrolling.
  const fox = Math.round(Math.min(214, height * 0.25));

  return (
    <SwipeDown onClose={done}>
    <View style={{ flex: 1, backgroundColor: roles.brand }}>
      <StatusBar style="light" animated />
      {/* The whole screen glows: orange to amber. */}
      <LinearGradient colors={[roles.brandLip, roles.brand, roles.streak]} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFill} />
      {/* The content scrolls on short phones (only then, so a swipe down closes the page); the buttons stay pinned and fully visible. */}
      <ScrollView scrollEnabled={content > frame + 1} onLayout={(e) => setFrame(e.nativeEvent.layout.height)} onContentSizeChange={(_, h) => setContent(h)} style={{ flex: 1 }} contentContainerStyle={{ paddingTop: insets.top + 16, paddingHorizontal: 20, paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
      <SpeechBubble tail="down" center style={{ alignSelf: 'center', maxWidth: 330 }}>
        {line}
      </SpeechBubble>
      <View style={{ alignItems: 'center', justifyContent: 'center', marginTop: 18 }}>
        <Glow size={fox * 1.7} color={roles.brandSoft} opacity={0.9} />
        <Mascot pose={milestone ? 'champion' : 'celebration'} size={fox} mood="lively" entrance="drop" delay={120} shadow says="streakExtended" testID="streak-fox" />
      </View>
      <Animated.View entering={celebrateIn(200, reduceMotion)} style={{ alignItems: 'center', marginTop: 12 }} accessible accessibilityRole="header" accessibilityLabel={`${streak} day streak`}>
        <CountUp to={streak} from={Math.max(0, streak - 1)} delay={350} style={[styles.number, { color: night.onBright }]} />
        <Text style={[styles.label, { color: night.onBright }]}>day streak</Text>
        {milestone && (
          <PopIn delay={650} style={{ marginTop: 10 }}>
            <Tag label={newSticker ? `${streak}-day milestone · New sticker: ${milestone.name}` : `${streak}-day milestone`} accent="saffron" />
          </PopIn>
        )}
        <Text style={[t.type.headline, { color: t.colors.label, marginTop: 8, textAlign: 'center' }]}>
          {streak > 1 && streak >= best ? 'Your longest yet. Leftovers count too.' : 'Leftovers count too.'}
        </Text>
      </Animated.View>
      <View style={styles.week} accessibilityLabel={`This week: ${days.filter((d) => d.done).length} days cooked`}>
        {days.map((d, i) => (
          <DayCircle key={i} {...d} index={i} />
        ))}
      </View>
      <TomorrowLine />
      </ScrollView>
      <View style={[styles.buttons, { paddingHorizontal: 20, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
        <Button kind="secondary" icon="share" iconColor={night.sky} accessibilityLabel="Share your streak" onPress={share} style={{ width: 64 }} faceStyle={{ paddingHorizontal: 0 }} />
        <Button kind="secondary" label="Keep it going" onPress={done} style={{ flex: 1 }} testID="streak-committed" />
      </View>
      {/* Confetti over everything, once. */}
      <ConfettiBurst count={milestone ? 64 : 36} />
    </View>
    </SwipeDown>
  );
}

/**
 * "Tomorrow: Butter Chicken (2 of 6 at home) ›": tomorrow's planned dinner, or else a suggestion
 * (never tonight's dish). Tap to open it.
 */
function TomorrowLine() {
  const t = useTheme();
  const next = useTomorrowDinner();
  if (!next) return null;
  const { recipe, have, needed } = next;
  return (
    <PressableScale
      onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: recipe.id } })}
      accessibilityRole="button"
      accessibilityLabel={`Tomorrow: ${recipe.title}${have > 0 ? `, ${have} of ${needed} at home` : ''}. Open the recipe`}
      style={[styles.tomorrow]}
      testID="streak-tomorrow"
    >
      <View style={{ flexShrink: 1, alignItems: 'center' }}>
        <Text style={[t.type.body, { color: t.colors.label, fontFamily: fonts.interSemi, textAlign: 'center' }]} numberOfLines={1}>
          <Text style={{ color: t.colors.label, fontFamily: fonts.inter }}>{'Tomorrow: '}</Text>
          {recipe.title}
        </Text>
        {have > 0 && <Text style={[t.type.subhead, { color: t.colors.label, marginTop: 2 }]}>{`${have} of ${needed} at home`}</Text>}
      </View>
      <Icon name="chevronRight" size={13} color={t.colors.label} />
    </PressableScale>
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
      <Text style={[t.type.label, { color: t.colors.label, ...typography.footnote, marginTop: 8, fontFamily: today ? fonts.monoSemi : fonts.mono }]}>{letter}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  number: { ...typography.display },
  label: { ...typography.largeTitle, marginTop: -4 },
  week: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 26 },
  day: { alignItems: 'center', flex: 1 },
  ring: { width: 44, height: 44, borderRadius: radii.chip, borderWidth: 2.5, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  circle: { width: 34, height: 34, borderRadius: radii.chip, overflow: 'hidden' },
  circleFill: { backgroundColor: night.saffron, alignItems: 'center', justifyContent: 'center', borderRadius: radii.card },
  buttons: { flexDirection: 'row', gap: 12 },
  tomorrow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 22, minHeight: 44, paddingHorizontal: 8 },
});
