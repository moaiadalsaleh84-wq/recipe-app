/**
 * Weekly recap (redesign 22): "You cooked 5 dinners. I'm emotional." The heart-eyed fox, four
 * numbers for the week (dinners, new recipes, the current streak, XP) and the top dish.
 * Shown once per week (see lib/recap): Home opens it on the first visit of a new week, or from
 * Sunday 6 pm, when you cooked at least once that week.
 */
import { IconButton } from '../components/ui/IconButton';
import { router } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Mascot } from '../components/mascot/Fox';
import { CountUp, MonoLabel, PopIn } from '../components/night';
import { Text } from '../components/Text';
import { isoWeek } from '../lib/progress';
import { recapFor, recapWeek, weekRange } from '../lib/recap';
import { useStats } from '../state/stats';
import { useStore } from '../state/store';
import { fonts, roles, typography, useTheme } from '../theme';
import { Button } from '../components/ui/Button';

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
    <View style={{ flex: 1, backgroundColor: roles.bg, paddingTop: Platform.OS === 'ios' ? 16 : insets.top + 8, paddingBottom: Math.max(insets.bottom, 16) + 8, paddingHorizontal: 20 }}>
      <View style={styles.header}>
        <IconButton icon="close" label="Close" onPress={close} />
        <MonoLabel style={{ flex: 1, textAlign: 'center' }}>{`Your week · ${weekRange(recap.monday, recap.sunday)}`}</MonoLabel>
        <View style={{ width: 40 }} />
      </View>
      <Mascot pose="celebration" size={fox} shadow style={{ alignSelf: 'center', marginTop: 12 }} testID="recap-fox" />
      <Text style={[t.type.display, { color: t.c.ink, textAlign: 'center', marginTop: 16, ...typography.display }]} accessibilityRole="header">
        {headline(recap.dinners)}
      </Text>
      <View style={styles.grid}>
        <Stat value={recap.dinners} label={recap.dinners === 1 ? 'dinner cooked' : 'dinners cooked'} color={roles.ink} delay={150} />
        <Stat value={recap.newRecipes} label={recap.newRecipes === 1 ? 'new recipe tried' : 'new recipes tried'} color={roles.ink} delay={230} />
        {/* Never a big 0: once the streak has ended, the week's best run instead. */}
        {streak > 0 ? (
          <Stat value={streak} suffix={streak === 1 ? ' day' : ' days'} label="current streak" color={roles.ink} delay={310} roll />
        ) : (
          <Stat value={recap.bestRun} suffix={recap.bestRun === 1 ? ' day' : ' days'} label="best streak this week" color={roles.ink} delay={310} roll />
        )}
        <Stat value={xp} prefix="+" label="XP this week" color={roles.ink} delay={390} roll />
      </View>
      {topLine && (
        <PopIn delay={480} style={styles.top}>
          <Text style={[t.type.body, { color: t.c.ink, ...typography.body }]}>
            <Text style={{ color: roles.ink, ...fonts.semibold }}>Top dish: </Text>
            {topLine}
          </Text>
        </PopIn>
      )}
      <View style={{ flex: 1, minHeight: 16 }} />
      <Button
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

/** `roll`: the digits roll in (only the streak and XP: the big moments). The others are simply there. */
function Stat({ value, label, color, prefix = '', suffix = '', delay, roll = false }: { value: number; label: string; color: string; prefix?: string; suffix?: string; delay: number; roll?: boolean }) {
  const t = useTheme();
  return (
    <PopIn delay={delay} style={styles.stat}>
      {roll ? (
        <CountUp to={value} delay={delay + 100} format={(n) => `${prefix}${n}${suffix}`} style={[styles.statValue, { color }]} />
      ) : (
        <Text style={[styles.statValue, { color }]}>{`${prefix}${value}${suffix}`}</Text>
      )}
      <Text style={[t.type.callout, { color: t.c.ink2 }]}>{label}</Text>
    </PopIn>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 24, marginTop: 32 },
  stat: { width: '47.5%', flexGrow: 1, gap: 4 },
  statValue: { ...typography.display, fontVariant: ['tabular-nums'] },
  top: { marginTop: 24 },
});
