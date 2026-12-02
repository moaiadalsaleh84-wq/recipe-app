/**
 * Weekly recap (redesign 22): "You cooked 5 dinners. I'm emotional." The heart-eyed fox, four
 * numbers for the week (dinners, new recipes, the current streak, XP) and the top dish.
 * Shown once per week (see lib/recap): Home opens it on the first visit of a new week, or from
 * Sunday 6 pm, when you cooked at least once that week.
 */
import { router } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Mascot } from '../components/mascot/Fox';
import { CountUp, MonoLabel, PopIn, RoundButton } from '../components/night';
import { PopButton } from '../components/pop';
import { Text } from '../components/Text';
import { isoWeek } from '../lib/progress';
import { recapFor, recapWeek, weekRange } from '../lib/recap';
import { useStats } from '../state/stats';
import { useStore } from '../state/store';
import { fonts, night, useTheme } from '../theme';

/** The headline, by how many dinners. */
function headline(n: number) {
  if (n >= 5) return `You cooked ${n} dinners.\nI’m emotional.`;
  if (n >= 3) return `You cooked ${n} dinners.\nLook at you.`;
  if (n === 2) return 'You cooked 2 dinners.\nA solid start.';
  return 'You cooked 1 dinner.\nSmall but mighty.';
}

export default function RecapScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { cooked, fun, getRecipe, profile, markRecapSeen } = useStore();
  const { streak } = useStats();
  const monday = useMemo(() => recapWeek(new Date()), []);
  const claimed = !!fun.challenges?.includes(isoWeek(monday).key);
  const recap = useMemo(() => recapFor(cooked, monday, claimed), [cooked, monday, claimed]);
  const xp = recap.xp;
  useEffect(() => markRecapSeen(recap.key), [markRecapSeen, recap.key]);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const top = recap.top ? getRecipe(recap.top.recipeId) : undefined;
  const topLine = !top
    ? null
    : recap.top?.rating === 'amazing'
      ? `${top.title}. You said “Loved it”.${(profile.household ?? 1) > 1 ? ' So did everyone at the table.' : ''}`
      : recap.top?.rating === 'yum'
        ? `${top.title}. You said “Good”.`
        : `${top.title}. Cooked ${recap.top?.times}×.`;
  const fox = Math.round(Math.min(196, height * 0.23));

  return (
    <View style={{ flex: 1, backgroundColor: night.bg, paddingTop: insets.top + 8, paddingBottom: Math.max(insets.bottom, 16) + 8, paddingHorizontal: 20 }}>
      <View style={styles.header}>
        <RoundButton icon="close" label="Close" onPress={close} size={40} />
        <MonoLabel style={{ flex: 1, textAlign: 'center' }}>{`Your week · ${weekRange(recap.monday, recap.sunday)}`}</MonoLabel>
        <View style={{ width: 40 }} />
      </View>
      <Mascot pose="celebration" size={fox} shadow style={{ alignSelf: 'center', marginTop: 10 }} testID="recap-fox" />
      <Text style={[t.type.hero, { color: t.colors.label, textAlign: 'center', marginTop: 16, fontSize: 40, lineHeight: 42 }]} accessibilityRole="header">
        {headline(recap.dinners)}
      </Text>
      <View style={styles.grid}>
        <Stat value={recap.dinners} label={recap.dinners === 1 ? 'dinner cooked' : 'dinners cooked'} color={night.saffron} delay={150} />
        <Stat value={recap.newRecipes} label={recap.newRecipes === 1 ? 'new recipe tried' : 'new recipes tried'} color={night.sky} delay={230} />
        {/* Never a big 0: once the streak has ended, the week's best run instead. */}
        {streak > 0 ? (
          <Stat value={streak} suffix={streak === 1 ? ' day' : ' days'} label="current streak" color={night.green} delay={310} />
        ) : (
          <Stat value={recap.bestRun} suffix={recap.bestRun === 1 ? ' day' : ' days'} label="best streak this week" color={night.green} delay={310} />
        )}
        <Stat value={xp} prefix="+" label="XP this week" color={night.lilac} delay={390} />
      </View>
      {topLine && (
        <PopIn delay={480} style={[styles.top, { backgroundColor: night.pinkTint }]}>
          <Text style={[t.type.body, { color: t.colors.label, fontSize: 17, lineHeight: 24 }]}>
            <Text style={{ color: night.pink, fontFamily: fonts.interSemi }}>Top dish: </Text>
            {topLine}
          </Text>
        </PopIn>
      )}
      <View style={{ flex: 1, minHeight: 16 }} />
      <PopButton
        label="Plan next week"
        onPress={() => {
          if (router.canGoBack()) router.back();
          router.navigate('/plan');
        }}
        testID="recap-plan"
      />
    </View>
  );
}

function Stat({ value, label, color, prefix = '', suffix = '', delay }: { value: number; label: string; color: string; prefix?: string; suffix?: string; delay: number }) {
  const t = useTheme();
  return (
    <PopIn delay={delay} style={styles.stat}>
      <CountUp to={value} ms={650} delay={delay + 100} format={(n) => `${prefix}${n}${suffix}`} style={[styles.statValue, { color }]} />
      <Text style={[t.type.body, { color: t.colors.secondaryLabel }]}>{label}</Text>
    </PopIn>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 22 },
  stat: { width: '47.5%', flexGrow: 1, backgroundColor: night.card, borderRadius: 16, borderCurve: 'continuous', padding: 16, gap: 4 },
  statValue: { fontFamily: 'BricolageDisplay-Bold', fontSize: 34, lineHeight: 40 },
  top: { borderRadius: 16, borderCurve: 'continuous', padding: 16, marginTop: 14 },
});
