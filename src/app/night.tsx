/** "Dinner for Tuesday": choose what's for dinner on one night, or take it off. What you choose here is never replaced. */
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Plate } from '../components/brio';
import { Icon } from '../components/Icon';
import { Text } from '../components/Text';
import { PressableScale } from '../components/ui/PressableScale';
import { useToast } from '../components/ui/Toast';
import type { Recipe } from '../data/mock';
import { appetite } from '../data/appetite';
import { recipePhotos } from '../data/recipePhotos';
import { isIOS } from '../navigation/screenOptions';
import { answersOf } from '../lib/answers';
import { fitting, isDinner } from '../lib/dinnerPlan';
import { haptics } from '../lib/haptics';
import { COOK_NIGHT, misfit, NIGHT_OFF, nextOption, withPick } from '../lib/nights';
import { fitsDiet } from '../lib/onboardingPicks';
import { searchRecipes, searchWords } from '../lib/recipeSearch';
import { duration } from '../lib/text';
import { useDay, useSavedDinners } from '../lib/tonightPick';
import { useStore } from '../state/store';
import { color, type } from '../theme/brio';

const DAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const photoOf = (r: Recipe) => recipePhotos[r.id]?.square ?? r.image;

/** "30 min · Has dairy". A note that already says how long it takes ("Takes 45 min") says it once. */
const meta = (r: Recipe, note?: string) => (note?.startsWith('Takes') ? note : [duration(r.minutes), note].filter(Boolean).join(' · '));

export default function Night() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { date: key = '' } = useLocalSearchParams<{ date: string }>();
  const { profile, setProfile, allRecipes, cooked } = useStore();
  const { maxMinutes, weekendsLonger } = answersOf(profile);
  const { day, taken, saved } = useDay(key);
  const { saves } = useSavedDinners();
  const [q, setQ] = useState('');
  const [typing, setTyping] = useState(false);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  if (!day) return null;

  const name = DAY_LONG[day.date.getDay()];
  const note = (r: Recipe) => misfit(r, day.date, { diets: profile.diets, maxMinutes, weekendsLonger });
  const choose = (value: string) => setProfile({ picks: withPick(profile.picks, key, value) });

  // What Shuffle and "Cook this night" draw from: your saves first, then ours, all inside your diet and that day's time.
  const fits = (list: Recipe[]) => fitting({ date: day.date, maxMinutes, weekendsLonger, saved: list, cooked });
  const taste = (r: Recipe) => appetite.indexOf(r.id) + 1 || appetite.length + 1;
  const ours = allRecipes.filter((r) => isDinner(r) && fitsDiet(r, profile.diets) && !saved.some((s) => s.id === r.id)).sort((a, b) => taste(a) - taste(b));
  const options = [...fits(saved), ...fits(ours)];
  const other = nextOption(options, day.recipe?.id, taken);

  // Your saves, the ones that fit first.
  const words = searchWords(q);
  const found = words.length ? searchRecipes(saves, q) : [...saves].sort((a, b) => Number(!!note(a)) - Number(!!note(b)));

  const set = (r: Recipe) => {
    choose(r.id);
    haptics.success();
    close();
    toast({ message: `${r.title} on ${name}`, icon: 'calendar' });
  };
  const current = day.recipe;
  const currentNote = current && note(current);

  return (
    <ScrollView style={styles.page} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingTop: isIOS ? 18 : insets.top + 12, paddingBottom: insets.bottom + 24 }}>
      <View style={styles.head}>
        <Text style={[type.m, { flex: 1 }]} accessibilityRole="header">{`Dinner for ${name}`}</Text>
        <Pressable onPress={close} style={styles.close} accessibilityRole="button" accessibilityLabel="Close">
          <Icon name="close" size={16} color={color.ink} weight="bold" />
        </Pressable>
      </View>

      {!day.cooking ? (
        <Button label="Cook this night" onPress={() => choose(other?.id ?? COOK_NIGHT)} style={styles.cook} testID="night-cook" />
      ) : (
        <View style={styles.current} testID="night-current">
          {current ? (
            <PressableScale haptic="tap" onPress={() => {
              close();
              router.push({ pathname: '/recipe/[id]', params: { id: current.id } });
            }} style={styles.currentMain} accessibilityRole="button" accessibilityLabel={`Open ${current.title}`}>
              <Plate source={photoOf(current)} size={64} name={current.title} />
              <View style={styles.what}>
                <Text style={[type.callout, styles.bold]} numberOfLines={2}>{current.title}</Text>
                <Text style={[type.footnote, styles.mute]}>{meta(current, currentNote)}</Text>
              </View>
            </PressableScale>
          ) : (
            <View style={styles.what}>
              <Text style={[type.callout, styles.bold]}>Pick a recipe</Text>
              <Text style={[type.footnote, styles.mute]}>Nothing here fits yet</Text>
            </View>
          )}
          {!!other && (
            <Button
              label="Shuffle"
              kind="outline"
              small
              tight
              onPress={() => {
                haptics.select();
                choose(other.id);
              }}
              testID="night-shuffle"
            />
          )}
        </View>
      )}

      <View style={[styles.search, typing && styles.searchOn]}>
        <Icon name="search" size={17} color={color.ink2} />
        <TextInput
          value={q}
          onChangeText={setQ}
          onFocus={() => setTyping(true)}
          onBlur={() => setTyping(false)}
          placeholder="Search your recipes"
          placeholderTextColor={color.ink3}
          returnKeyType="search"
          autoCorrect={false}
          accessibilityLabel="Search your recipes"
          style={styles.input}
          testID="night-search"
        />
        {!!q && (
          <Pressable onPress={() => setQ('')} hitSlop={12} accessibilityRole="button" accessibilityLabel="Clear search">
            <Icon name="close" size={14} color={color.ink2} />
          </Pressable>
        )}
      </View>

      {found.map((r) => {
        const why = note(r);
        return (
          <PressableScale haptic="tap" key={r.id} onPress={() => set(r)} style={styles.row} accessibilityRole="button" accessibilityLabel={`${r.title}, ${meta(r, why)}`} testID="night-option">
            <Plate source={photoOf(r)} size={44} name={r.title} />
            <View style={styles.what}>
              <Text style={[type.callout, styles.bold]} numberOfLines={2}>{r.title}</Text>
              <Text style={[type.footnote, styles.mute]}>{meta(r, why)}</Text>
            </View>
          </PressableScale>
        );
      })}
      {!found.length && <Text style={[type.callout, styles.mute, styles.none]}>{saves.length ? `No saved recipe matches “${q.trim()}”.` : 'Save a recipe and it shows up here.'}</Text>}

      {day.cooking && (
        <Button
          label="Make it a night off"
          kind="outline"
          onPress={() => {
            choose(NIGHT_OFF);
            close();
          }}
          style={styles.off}
          testID="night-off"
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.paper },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: color.fill, alignItems: 'center', justifyContent: 'center' },
  cook: { marginTop: 14 },
  current: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14 },
  currentMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  what: { flex: 1, minWidth: 0 },
  bold: { fontWeight: '600' },
  mute: { color: color.ink2 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, borderRadius: 22, backgroundColor: color.fill, paddingHorizontal: 12, marginTop: 16, marginBottom: 4, borderWidth: 2, borderColor: 'transparent' },
  searchOn: { borderColor: color.ink },
  input: { flex: 1, minWidth: 0, height: 40, fontSize: 16, color: color.ink, padding: 0, outlineStyle: 'none' } as never,
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: color.line },
  none: { paddingVertical: 16 },
  off: { marginTop: 20 },
});
