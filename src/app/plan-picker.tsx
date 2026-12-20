/** "Add to plan": choose the day. It goes into the one plan that Today, Your week and the reminders read. */
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../components/Text';
import { useToast } from '../components/ui/Toast';
import { isIOS } from '../navigation/screenOptions';
import { addDays, dayKey } from '../lib/firstWeek';
import { haptics } from '../lib/haptics';
import { useComingDays } from '../lib/tonightPick';
import { useStore } from '../state/store';
import { color, type } from '../theme/brio';
import { PressableScale } from '../components/ui/PressableScale';

const DAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function PlanPicker() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { getRecipe, profile, setProfile } = useStore();
  const recipe = getRecipe(useLocalSearchParams<{ recipe: string }>().recipe);
  const days = useComingDays();
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const choose = (date: Date, name: string) => {
    if (!recipe) return;
    // Days long gone are dropped.
    const since = dayKey(addDays(new Date(), -14));
    const kept = Object.entries(profile.picks ?? {}).filter(([day]) => day >= since);
    setProfile({ picks: { ...Object.fromEntries(kept), [dayKey(date)]: recipe.id } });
    haptics.success();
    close();
    toast({ message: `Added to ${name}`, icon: 'calendar' });
  };

  return (
    <ScrollView style={styles.page} contentContainerStyle={{ padding: 16, paddingTop: isIOS ? 18 : insets.top + 12, paddingBottom: insets.bottom + 24 }}>
      <View style={styles.head}>
        <Text style={[type.m, { flex: 1 }]} accessibilityRole="header">
          Which day?
        </Text>
        <Pressable onPress={close} hitSlop={10} accessibilityRole="button" accessibilityLabel="Cancel">
          <Text style={[type.callout, styles.bold]}>Cancel</Text>
        </Pressable>
      </View>
      {!!recipe && <Text style={[type.callout, styles.mute]} numberOfLines={2}>{recipe.title}</Text>}
      <View style={styles.list}>
        {days.map((d, i) => {
          const name = i === 0 ? 'tonight' : i === 1 ? 'tomorrow' : DAY_LONG[d.date.getDay()];
          const has = getRecipe(d.cooked)?.title ?? d.recipe?.title;
          const now = d.cooked ? `Cooked: ${has}` : (has ?? (d.cooking ? 'Nothing planned' : 'Night off'));
          return (
            <PressableScale haptic="tap" key={dayKey(d.date)} disabled={!!d.cooked} onPress={() => choose(d.date, name)} style={[styles.row, !!d.cooked && { opacity: 0.45 }]} accessibilityRole="button" accessibilityLabel={`${name}, ${now}`} testID="plan-day">
              <Text style={[type.body, styles.day]}>{`${DAY_LONG[d.date.getDay()].slice(0, 3)} ${d.date.getDate()}`}</Text>
              <Text style={[type.callout, styles.mute, { flex: 1 }]} numberOfLines={1}>
                {now}
              </Text>
            </PressableScale>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.paper },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  bold: { fontWeight: '600' },
  mute: { color: color.ink2 },
  list: { marginTop: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, borderBottomWidth: 1, borderBottomColor: color.line },
  day: { width: 68, fontWeight: '600' },
});
