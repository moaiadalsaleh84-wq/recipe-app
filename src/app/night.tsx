/** "Dinner for Tuesday": choose what's for dinner on one night, or take it off. What you choose here is never replaced. */
import { markOf } from '../lib/photoMark';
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
import { brioPick, misfit, NIGHT_OFF, nextOption, sheetSections, withPick } from '../lib/nights';
import { fitsDiet } from '../lib/onboardingPicks';
import { duration, shortName } from '../lib/text';
import { useDay, useSavedDinners } from '../lib/tonightPick';
import { useDust } from '../lib/useDust';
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
  const { profile, setProfile, allRecipes, customRecipes, cooked } = useStore();
  const { maxMinutes, weekendsLonger } = answersOf(profile);
  const { day, taken, saved } = useDay(key);
  const { saves } = useSavedDinners();
  const dust = useDust();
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

  // Your saves, then all of ours. In both, what fits that night comes first; in ours, dinners before the rest.
  const rank = (a: Recipe, b: Recipe) => Number(!!note(a)) - Number(!!note(b)) || Number(!isDinner(a)) - Number(!isDinner(b)) || taste(a) - taste(b);
  const builtIns = allRecipes.filter((r) => !customRecipes.some((c) => c.id === r.id));
  const found = sheetSections([...saves].sort(rank), [...builtIns].sort(rank), q);
  // The pick shows above, so it isn't in the list too.
  const sections = [
    { title: 'Your saves', list: found.saves.filter((r) => r.id !== day.recipe?.id || !day.cooking) },
    { title: 'More from Brio', list: found.brio.filter((r) => r.id !== day.recipe?.id || !day.cooking) },
  ].filter((s) => s.list.length > 0);
  const onlyPick = !!q.trim() && !sections.length && !!day.cooking && [...found.saves, ...found.brio].some((r) => r.id === day.recipe?.id);

  const set = (r: Recipe) => {
    choose(r.id);
    haptics.success();
    close();
    // Once the sheet is out of the way, so it lands in the toast's usual spot. Short enough to stay full size.
    setTimeout(() => toast({ message: `${shortName(r.title, 30 - name.length)} on ${name}`, haptic: false, bottom: true }), 400);
  };
  // What a row says under the name: the time, why it may not fit, and how long it has gathered dust.
  const line = (r: Recipe, why?: string) => [meta(r, why), dust.info(r)?.label].filter(Boolean).join(' · ');
  const dustOn = (r: Recipe) => { const d = dust.info(r); return d ? { stage: d.stage, seed: r.id } : null; };
  const current = day.recipe;
  const currentNote = current && note(current);

  return (
    <ScrollView style={[styles.page, !isIOS && { marginTop: insets.top }]} stickyHeaderIndices={[0]} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
      {/* Title, close and search stay put; only what's under them scrolls. */}
      <View style={[styles.header, { paddingTop: isIOS ? 18 : 12 }]}>
        <View style={styles.head}>
          <Text style={[type.m, { flex: 1 }]} accessibilityRole="header">
            {day.cooking ? `Dinner for ${name}` : `${name} is a night off`}
          </Text>
          <Pressable onPress={close} style={styles.close} accessibilityRole="button" accessibilityLabel="Close">
            <Icon name="close" size={16} color={color.ink} weight="bold" />
          </Pressable>
        </View>
        <View style={[styles.search, typing && styles.searchOn]}>
          <Icon name="search" size={17} color={color.ink2} />
          <TextInput
            value={q}
            onChangeText={setQ}
            onFocus={() => setTyping(true)}
            onBlur={() => setTyping(false)}
            placeholder="Search recipes"
            placeholderTextColor={color.ink3}
            returnKeyType="search"
            autoCorrect={false}
            accessibilityLabel="Search recipes"
            style={styles.input}
            testID="night-search"
          />
          {!!q && (
            <Pressable onPress={() => setQ('')} hitSlop={12} accessibilityRole="button" accessibilityLabel="Clear search">
              <Icon name="close" size={14} color={color.ink2} />
            </Pressable>
          )}
        </View>
      </View>

      <View style={styles.side}>
        {!day.cooking ? (
          <Button label="Let Brio pick" kind="outline" small onPress={() => choose(brioPick(options, undefined, taken))} style={styles.pick} testID="night-pick" />
        ) : (
          <View testID="night-current">
            {current ? (
              <PressableScale haptic="tap" onPress={() => set(current)} style={styles.current} accessibilityRole="button" accessibilityLabel={`Keep ${current.title}`} testID="night-keep">
                <Plate source={photoOf(current)} size={64} name={current.title} mark={markOf(current)} dust={dustOn(current)} />
                <View style={styles.what}>
                  <Text style={[type.callout, styles.bold]} numberOfLines={2}>{current.title}</Text>
                  <Text style={[type.footnote, styles.mute]}>{line(current, currentNote)}</Text>
                </View>
              </PressableScale>
            ) : (
              <View style={styles.current}>
                <View style={styles.what}>
                  <Text style={[type.callout, styles.bold]}>Pick a recipe</Text>
                  <Text style={[type.footnote, styles.mute]}>Nothing here fits yet</Text>
                </View>
              </View>
            )}
            <View style={styles.acts}>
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
              <Button
                label="Remove"
                kind="outline"
                small
                tight
                onPress={() => {
                  // Undo puts the choices back exactly as they were.
                  const before = profile.picks;
                  choose(NIGHT_OFF);
                  haptics.tap();
                  close();
                  setTimeout(() => toast({ message: `${name} is a night off again`, haptic: false, bottom: true, ms: 4000, action: { label: 'Undo', onPress: () => setProfile({ picks: before ?? {} }) } }), 400);
                }}
                testID="night-off"
              />
            </View>
          </View>
        )}

        {sections.map((section) => (
          <View key={section.title}>
            <Text style={[type.s, styles.section]} accessibilityRole="header">
              {section.title}
            </Text>
            {section.list.map((r) => {
              const why = note(r);
              return (
                <PressableScale haptic="tap" key={r.id} onPress={() => set(r)} style={styles.row} accessibilityRole="button" accessibilityLabel={`${r.title}, ${line(r, why)}`} testID="night-option">
                  <Plate source={photoOf(r)} size={44} name={r.title} mark={markOf(r)} dust={dustOn(r)} />
                  <View style={styles.what}>
                    <Text style={[type.callout, styles.bold]} numberOfLines={2}>{r.title}</Text>
                    <Text style={[type.footnote, styles.mute]}>{line(r, why)}</Text>
                  </View>
                </PressableScale>
              );
            })}
          </View>
        ))}
        {!sections.length && <Text style={[type.callout, styles.mute, styles.none]}>{onlyPick ? `That’s already your pick for ${name}.` : `No recipe matches “${q.trim()}”.`}</Text>}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.paper },
  side: { paddingHorizontal: 16 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: color.fill, alignItems: 'center', justifyContent: 'center' },
  pick: { alignSelf: 'flex-start', marginTop: 12 },
  current: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6 },
  acts: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12, marginBottom: 6 },
  what: { flex: 1, minWidth: 0 },
  bold: { fontWeight: '600' },
  mute: { color: color.ink2 },
  header: { paddingHorizontal: 16, paddingBottom: 8, gap: 12, backgroundColor: color.paper },
  section: { marginTop: 10, marginBottom: 2 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, borderRadius: 22, backgroundColor: color.fill, paddingHorizontal: 12, borderWidth: 2, borderColor: 'transparent' },
  searchOn: { borderColor: color.ink },
  input: { flex: 1, minWidth: 0, height: 40, fontSize: 16, color: color.ink, padding: 0, outlineStyle: 'none' } as never,
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: color.line },
  none: { paddingVertical: 16 },
});
