/** Your week: the onboarding answers that shape your dinners, to change any time. Each tap is saved. */
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Chip, Screen, Stamp } from '../components/brio';
import { TABLES, TIMES } from '../components/onboarding/Kitchen';
import { Text } from '../components/Text';
import { Icon } from '../components/Icon';
import { answersOf, AVOID, DIETS, HOW_EAT } from '../lib/answers';
import { clock, ideaTime, minutesOf } from '../lib/dinnerTime';
import { dayKey, DAY_NAMES, replan } from '../lib/firstWeek';
import { misfit } from '../lib/nights';
import { showTime } from '../lib/showTime';
import { dinnerStamp } from '../lib/stampSeed';
import { useComingDays } from '../lib/tonightPick';
import { useStore } from '../state/store';
import { color, type } from '../theme/brio';
import { PressableScale } from '../components/ui/PressableScale';

const NIGHTS = [2, 3, 4, 5, 6, 7];

export default function YourWeek() {
  const { profile, setProfile, getRecipe, allRecipes, pantry, cooked } = useStore();
  const days = useComingDays();
  const { household, nightsPerWeek: nights, dinnerTime, maxMinutes, weekendsLonger } = answersOf(profile);
  // An answer that decides what's for dinner also picks your accepted week again.
  const answer = (patch: Partial<typeof profile>) => {
    const a = answersOf({ ...profile, ...patch });
    const firstWeek = replan(profile.firstWeek ?? [], { nights: a.nightsPerWeek, maxMinutes: a.maxMinutes, weekendsLonger: a.weekendsLonger, diets: a.diets, goal: profile.goals, pantry, recipes: allRecipes }, new Date(), profile.firstNight);
    setProfile({ ...patch, firstWeek });
  };
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  // The daily idea moves with dinner: an hour before it.
  const move = (by: number) => {
    const next = clock(Math.min(22 * 60, Math.max(16 * 60, minutesOf(dinnerTime) + by)));
    setProfile({ dinnerTime: next, reminder: { ...profile.reminder, time: ideaTime(next) } });
  };
  const toggle = (id: string) => {
    // Only the choices shown here are kept (an older "High protein" goes).
    const diets = (profile.diets as string[]).filter((d) => DIETS.some(([known]) => known === d));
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
          {showTime(dinnerTime)}
        </Text>
        <Step label="30 minutes later" sign="plus" onPress={() => move(30)} />
      </View>

      <Text style={[type.s, styles.label]}>Cooking for</Text>
      <View style={styles.chips}>
        {TABLES.map((t) => (
          <Chip key={t.size} large label={t.title} selected={household === t.size} onPress={() => setProfile({ household: t.size })} />
        ))}
      </View>

      {(
        [
          ['How do you eat?', HOW_EAT],
          ['Anything you avoid?', AVOID],
        ] as const
      ).map(([heading, group]) => (
        <View key={heading}>
          <Text style={[type.s, styles.label]}>{heading}</Text>
          <View style={styles.chips}>
            {group.map(([id, label = id]) => (
              <Chip key={id} large tick label={label} selected={(profile.diets as string[]).includes(id)} onPress={() => toggle(id)} />
            ))}
          </View>
        </View>
      ))}
      <Text style={[type.footnote, styles.mute, { marginTop: 10 }]}>With an allergy, always check the ingredients and labels yourself.</Text>

      <Text style={[type.s, styles.label]}>Coming up</Text>
      {days.map((d) => {
        const eaten = getRecipe(d.cooked);
        const dish = eaten ?? d.recipe;
        // The very stamp you pressed: the same one as on the Wall.
        const stamp = eaten && cooked.find((c) => c.recipeId === eaten.id && dayKey(new Date(c.date)) === dayKey(d.date));
        const why = d.recipe && misfit(d.recipe, d.date, { diets: profile.diets, maxMinutes, weekendsLonger });
        return (
          // A cooked night is done: its stamp shows, and it isn't changed.
          <PressableScale haptic="tap" key={dayKey(d.date)} disabled={!!eaten} onPress={() => router.push({ pathname: '/night', params: { date: dayKey(d.date) } })} style={styles.planned} accessibilityRole={eaten ? 'text' : 'button'} testID="week-day">
            <Text style={[type.callout, styles.plannedDay]}>{`${DAY_NAMES[d.date.getDay()]} ${d.date.getDate()}`}</Text>
            {!dish && d.cooking ? (
              <View style={{ flex: 1 }}>
                <Text style={type.callout}>Pick a recipe</Text>
                <Text style={[type.footnote, styles.mute]}>Nothing here fits yet</Text>
              </View>
            ) : (
              <View style={{ flex: 1 }}>
                <Text style={[type.callout, !dish && styles.mute]} numberOfLines={1}>
                  {dish ? dish.title : 'Night off'}
                </Text>
                {!!why && <Text style={[type.footnote, styles.mute]}>{why}</Text>}
              </View>
            )}
            {!!stamp && <Stamp size={34} {...dinnerStamp(stamp)} />}
          </PressableScale>
        );
      })}
      <Button label="Done" onPress={close} style={{ marginTop: 24 }} testID="week-done" />
    </Screen>
  );
}

function Step({ label, sign, onPress }: { label: string; sign: 'plus' | 'minus'; onPress: () => void }) {
  return (
    <PressableScale haptic="tap" onPress={onPress} style={styles.step} accessibilityRole="button" accessibilityLabel={label}>
      <Icon name={sign} size={18} color={color.ink} />
    </PressableScale>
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
  planned: { flexDirection: 'row', gap: 12, minHeight: 44, paddingVertical: 4, alignItems: 'center' },
  plannedDay: { width: 56, fontWeight: '700' },
});
