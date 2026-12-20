/** Your week: the onboarding answers that shape your dinners, to change any time. Each tap is saved. */
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Chip, Screen } from '../components/brio';
import { DIETS, TABLES, TIMES } from '../components/onboarding/Kitchen';
import { Text } from '../components/Text';
import { Icon } from '../components/Icon';
import { answersOf } from '../lib/answers';
import { comingDinners } from '../lib/dinnerPlan';
import { clock, ideaTime, minutesOf } from '../lib/dinnerTime';
import { DAY_NAMES, replan } from '../lib/firstWeek';
import { usePlannedDinners, useSavedDinners } from '../lib/tonightPick';
import { useStore } from '../state/store';
import { color, type } from '../theme/brio';

const NIGHTS = [2, 3, 4, 5, 6, 7];

export default function YourWeek() {
  const { profile, setProfile, cooked, allRecipes, pantry } = useStore();
  const planned = usePlannedDinners();
  const { dinners } = useSavedDinners();
  const { household, nightsPerWeek: nights, dinnerTime, maxMinutes, weekendsLonger } = answersOf(profile);
  const coming = comingDinners({ now: new Date(), nights, maxMinutes, weekendsLonger, saved: dinners, cooked, planned });
  // An answer that decides what's for dinner also picks your accepted week again.
  const answer = (patch: Partial<typeof profile>) => {
    const a = answersOf({ ...profile, ...patch });
    const firstWeek = replan(profile.firstWeek ?? [], { nights: a.nightsPerWeek, maxMinutes: a.maxMinutes, weekendsLonger: a.weekendsLonger, diets: a.diets, goal: profile.goals, pantry, recipes: allRecipes }, new Date());
    setProfile({ ...patch, firstWeek });
  };
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  // The daily idea moves with dinner: an hour before it.
  const move = (by: number) => {
    const next = clock(Math.min(22 * 60, Math.max(16 * 60, minutesOf(dinnerTime) + by)));
    setProfile({ dinnerTime: next, reminder: { ...profile.reminder, time: ideaTime(next) } });
  };
  const toggle = (id: string) => {
    const diets = profile.diets as string[];
    answer({ diets: (diets.includes(id) ? diets.filter((d) => d !== id) : [...diets, id]) as typeof profile.diets });
  };

  return (
    <Screen
      header={
        <Pressable onPress={close} hitSlop={10} style={styles.back} accessibilityRole="button" accessibilityLabel="Back" testID="week-back">
          <Icon name="back" size={20} color={color.ink} />
        </Pressable>
      }>
      <Text style={[type.xl, styles.title]} accessibilityRole="header">
        Your week
      </Text>

      <Text style={[type.s, styles.label]}>Nights you cook</Text>
      <View style={[styles.chips, { gap: 6 }]}>
        {NIGHTS.map((n) => (
          <Chip key={n} large label={String(n)} selected={nights === n} onPress={() => answer({ nightsPerWeek: n })} />
        ))}
      </View>

      <Text style={[type.s, styles.label]}>On a weeknight, dinner can take</Text>
      <View style={styles.chips}>
        {TIMES.map((t) => (
          <Chip key={t.max} large label={`${t.label} min`} selected={maxMinutes === t.max} onPress={() => answer({ maxMinutes: t.max })} />
        ))}
      </View>
      <View style={[styles.chips, { marginTop: 8 }]}>
        <Chip large tick label="Weekends can take longer" selected={weekendsLonger} onPress={() => answer({ weekendsLonger: !weekendsLonger })} />
      </View>

      <Text style={[type.s, styles.label]}>Dinner time</Text>
      <View style={styles.time}>
        <Step label="30 minutes earlier" sign="minus" onPress={() => move(-30)} />
        <Text style={[type.l, styles.clock]} testID="week-time">
          {dinnerTime}
        </Text>
        <Step label="30 minutes later" sign="plus" onPress={() => move(30)} />
      </View>

      <Text style={[type.s, styles.label]}>Cooking for</Text>
      <View style={styles.chips}>
        {TABLES.map((t) => (
          <Chip key={t.size} large label={t.title} selected={household === t.size} onPress={() => setProfile({ household: t.size })} />
        ))}
      </View>

      <Text style={[type.s, styles.label]}>You don’t eat</Text>
      <View style={styles.chips}>
        {DIETS.map(([id, label = id]) => (
          <Chip key={id} large tick label={label} selected={(profile.diets as string[]).includes(id)} onPress={() => toggle(id)} />
        ))}
      </View>
      <Text style={[type.footnote, styles.mute, { marginTop: 10 }]}>With an allergy, always check the ingredients and labels yourself.</Text>

      <Text style={[type.s, styles.label]}>Coming up</Text>
      {coming.length === 0 ? (
        <Text style={[type.callout, styles.mute]}>Nothing yet. Dinners you save are planned here.</Text>
      ) : (
        coming.map((d) => (
          <View key={d.date.getDate()} style={styles.planned}>
            <Text style={[type.callout, styles.plannedDay]}>{`${DAY_NAMES[d.date.getDay()]} ${d.date.getDate()}`}</Text>
            <Text style={[type.callout, { flex: 1 }]} numberOfLines={1}>
              {d.recipe!.title}
            </Text>
          </View>
        ))
      )}
      <Button label="Done" onPress={close} style={{ marginTop: 24 }} testID="week-done" />
    </Screen>
  );
}

function Step({ label, sign, onPress }: { label: string; sign: 'plus' | 'minus'; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.step} accessibilityRole="button" accessibilityLabel={label}>
      <Icon name={sign} size={18} color={color.ink} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: color.fill, alignItems: 'center', justifyContent: 'center' },
  title: { marginTop: 8 },
  label: { marginTop: 22, marginBottom: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  time: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  clock: { minWidth: 90, textAlign: 'center' },
  step: { width: 44, height: 44, borderRadius: 22, backgroundColor: color.fill, alignItems: 'center', justifyContent: 'center' },
  mute: { color: color.ink2 },
  planned: { flexDirection: 'row', gap: 12, minHeight: 36, alignItems: 'center' },
  plannedDay: { width: 56, fontWeight: '700' },
});
