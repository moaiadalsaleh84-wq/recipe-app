/**
 * Today (design 11): this week, tonight's idea from your own saved recipes, and what you saved but haven't cooked.
 * With nothing saved it says so and helps you save the first one; it never invents an idea.
 */
import { markOf } from '../../lib/photoMark';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Grain, Plate, Stamp, Tick } from '../../components/brio';
import { useCompact } from '../../components/brio/compact';
import { Icon } from '../../components/Icon';
import { CardImage } from '../../components/brio/CardImage';
import { Text } from '../../components/Text';
import type { Recipe } from '../../data/mock';
import { recipePhotos } from '../../data/recipePhotos';
import { useTabBarSpace } from '../../navigation/tabs';
import { answersOf } from '../../lib/answers';
import { showDate } from '../../lib/showTime';
import { splitWeek } from '../../lib/dinnerPlan';
import { runOf, type Run } from '../../lib/run';
import { circleOf, tonightOf } from '../../lib/tonightState';
import { dayKey, DAY_NAMES } from '../../lib/firstWeek';
import { haptics } from '../../lib/haptics';
import { showPaywall, useProGate } from '../../lib/pro';
import { duration, shortName } from '../../lib/text';
import { withPick } from '../../lib/nights';
import { useComingDays, useSavedDinners, useTonightPick, useWeek } from '../../lib/tonightPick';
import { dustiestToShow } from '../../lib/dust';
import { useDust } from '../../lib/useDust';
import { useToast } from '../../components/ui/Toast';
import { useStore } from '../../state/store';
import { color, type } from '../../theme/brio';
import { PressableScale } from '../../components/ui/PressableScale';

const DAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const BUTTER_INK = '#5C4700';

const photoOf = (r: Recipe, size: 'card' | 'square') => recipePhotos[r.id]?.[size] ?? r.image;

export default function Today() {
  const { profile, cooked, getRecipe, setProfile, fun } = useStore();
  const toast = useToast();
  const dust = useDust();
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const compact = useCompact();
  const { width } = useWindowDimensions();
  const { canImport } = useProGate();
  const { saves } = useSavedDinners();
  const { days, next, thisWeek } = useWeek();
  const coming = useComingDays();
  // "Another idea" starts over once you choose tonight's dinner yourself.
  const tonightPick = profile.picks?.[dayKey(new Date())];
  const [shifted, setShift] = useState({ pick: tonightPick, by: 0 });
  const { tonight, ideas } = useTonightPick(shifted.pick === tonightPick ? shifted.by : 0);
  // The clock and "today" are read again each time you come back.
  const [now, setNow] = useState(() => new Date());
  useFocusEffect(useCallback(() => setNow(new Date()), []));
  const [under, setUnder] = useState(false);

  const { maxMinutes } = answersOf(profile);
  const today = dayKey(now);
  const run = runOf(cooked.map((c) => c.date), fun.passWeeks ?? [], now);
  // After cooking: what tomorrow has, when it has a planned dinner (hidden when tomorrow is off).
  const tomorrowKey = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  const tomorrow = coming.find((d) => dayKey(d.date) === tomorrowKey)?.recipe;
  const doneToday = getRecipe(thisWeek.find((d) => dayKey(d.date) === today)?.cooked);
  const cookedIds = new Set(cooked.map((c) => c.recipeId));
  const waiting = saves.filter((r) => !cookedIds.has(r.id));
  const name = profile.name.trim().split(/\s+/)[0];
  const day = Math.min(44, Math.floor((Math.min(width, 500) - 32) / 7) - 4);
  // A proper photo on every phone (it was a thin strip on a small one): wide as the page allows, never more than 214.
  const picHeight = Math.round(Math.min(214, (Math.min(width, 500) - 32) * 0.62));

  const save = () => (canImport ? router.push('/import') : showPaywall('imports'));
  const open = (r: Recipe) => router.push({ pathname: '/recipe/[id]', params: { id: r.id } });
  // Nothing for tonight: the next planned day takes the top, never "save your first".
  const { top } = splitWeek(days, now, !!tonight);
  const accepted = !!profile.firstWeek;
  const shown = doneToday ?? tonight?.recipe ?? top?.recipe;
  // The one save that has waited longest (only while tonight isn't cooked yet).
  // Never the one already shown above as tonight's dinner: then the next dustiest, or no card.
  const dustiest = doneToday ? undefined : dustiestToShow(dust.list, { saved: saves.map((s) => s.id), shown: shown?.id });
  const rescue = (r: Recipe) => {
    setProfile({ picks: withPick(profile.picks, today, r.id) });
    haptics.success();
    toast({ message: `${shortName(r.title, 26)} for tonight`, haptic: false });
  };
  const nextDay = !doneToday && !tonight && top?.recipe ? DAY_LONG[top.date.getDay()] : '';
  // A night off feels relaxed: the run line says so, and cooking anyway is the quiet choice.
  const off = !doneToday && tonightOf(thisWeek.find((d) => dayKey(d.date) === today)) === 'off';

  return (
    <View style={styles.page}>
      <StatusBar style="dark" />
      <ScrollView onScroll={(e) => setUnder(e.nativeEvent.contentOffset.y > 300)} scrollEventThrottle={32} contentContainerStyle={{ paddingBottom: tabSpace + 16 }}>
        <View style={{ paddingTop: insets.top + 6 }}>
          {/* The butter sky ends partway down the photo (or behind the empty card). */}
          <View style={styles.side}>
            <View style={[styles.sky, { bottom: -58 }]}>
              <Grain />
            </View>
            <View style={styles.when}>
              <Text numberOfLines={1} style={[type.callout, styles.date]}>{`${compact ? DAY_NAMES[now.getDay()] : DAY_LONG[now.getDay()]}, ${showDate(now)}`}</Text>
              {run.count > 0 && (
                <View style={styles.run} accessible accessibilityLabel={`${run.count} ${run.count === 1 ? 'week' : 'weeks'} in a row`}>
                  <Stamp size={24} seed="run" kind="solid" day={String(run.count)} />
                  <Text maxFontSizeMultiplier={1.1} style={styles.runText}>{`${run.count} ${run.count === 1 ? 'week' : 'weeks'} in a row`}</Text>
                </View>
              )}
              <Pressable onPress={() => router.push('/your-week')} hitSlop={8} style={styles.round} accessibilityRole="button" accessibilityLabel="Your week" testID="today-week">
                <Icon name="sliders" size={16} color={color.ink} />
              </Pressable>
            </View>
            <Text style={[type.xxl, styles.title, compact && styles.titleSmall]} accessibilityRole="header">
              {name ? `What’s for dinner, ${name}?` : 'What’s for dinner?'}
            </Text>
            {next && <Text style={styles.nextWeek}>Next week</Text>}
            <View style={[styles.week, compact && { marginTop: 12 }, next && { marginTop: 6 }]}>
              {days.map((d) => {
                const key = dayKey(d.date);
                const isToday = key === today;
                const past = key < today;
                const eaten = getRecipe(d.cooked);
                // A day gone by that wasn't cooked is empty: nothing to show and nothing to swap.
                const dish = eaten ?? (past ? undefined : d.recipe);
                const kind = circleOf(d, past);
                const circle = { width: day, height: day, borderRadius: day / 2 };
                // Only tonight is ringed.
                const ring = isToday ? styles.ring : null;
                // A cooked night opens its recipe; a night from today on opens the chooser.
                const tap = eaten ? () => open(eaten) : past ? undefined : () => router.push({ pathname: '/night', params: { date: key } });
                const label = `${DAY_LONG[d.date.getDay()]} ${d.date.getDate()}, ${dish ? `${dish.title}${eaten ? ', cooked' : ''}` : past ? 'not cooked' : d.cooking ? 'no dinner yet' : 'night off'}`;
                return (
                  <PressableScale haptic="tap" key={key} disabled={!tap} dimWhenDisabled={false} onPress={tap} style={[styles.day, { width: day }]} accessibilityRole={tap ? 'button' : 'text'} accessibilityLabel={label} testID={tap ? 'today-ahead' : undefined}>
                    {kind === 'dish' && dish ? (
                      <View style={[circle, ring]}>
                        <Plate source={photoOf(dish, 'square')} size={isToday ? day - 6 : day} name={dish.title} mark={markOf(dish)} flat />
                        {!!eaten && (
                          <View style={styles.tick}>
                            <Tick size={12} color="#fff" />
                          </View>
                        )}
                      </View>
                    ) : kind === 'empty' ? (
                      <View style={[circle, styles.slot]} />
                    ) : kind === 'open' ? (
                      <View style={[circle, isToday ? styles.tonight : styles.slot]}>
                        <Text maxFontSizeMultiplier={1} style={[type.m, styles.question]}>{isToday ? '?' : '+'}</Text>
                      </View>
                    ) : (
                      <View style={[circle, styles.off, ring]}>
                        <Text maxFontSizeMultiplier={1} style={styles.offText}>Off</Text>
                      </View>
                    )}
                    <Text maxFontSizeMultiplier={1} style={[styles.dayName, isToday && styles.dayNameToday, { width: day + 14 }]}>
                      {isToday ? (eaten ? 'Today' : 'Tonight') : DAY_NAMES[d.date.getDay()]}
                    </Text>
                  </PressableScale>
                );
              })}
            </View>
            <Goal run={run} compact={compact} off={off ? { next: nextDay } : null} />
          </View>
        </View>

        <View style={styles.side}>
            {!shown ? (
              <View style={styles.none} testID="today-empty">
                <Text style={[type.l, styles.noneTitle]}>{saves.length === 0 && !accepted ? 'Save your first recipe.' : 'No dinner fits yet.'}</Text>
                <Text style={[type.callout, styles.mute]}>
                  {saves.length === 0 && !accepted
                    ? 'Tonight’s idea comes from your own saves. Add one you want to cook and it shows up here.'
                    : `Nothing fits your diet${maxMinutes >= 60 ? '' : ` and ${maxMinutes} minutes`}. Save a recipe that does, or change your week.`}
                </Text>
                <Button label="Save a recipe" onPress={save} style={{ marginTop: 16 }} testID="today-save" />
                <Button label={saves.length === 0 && !accepted ? 'Browse our recipes' : 'Change your week'} kind="outline" onPress={() => router.push(saves.length === 0 && !accepted ? '/recipes' : '/your-week')} style={{ marginTop: 10 }} testID="today-other" />
                {saves.length === 0 && !accepted && <Text style={[type.footnote, styles.mute, styles.hint]}>Tap the heart on any recipe to save it.</Text>}
              </View>
            ) : (
              <>
                <PressableScale haptic="tap" onPress={() => open(shown)} accessibilityRole="button" accessibilityLabel={`Open ${shown.title}`} style={[styles.pic, { height: picHeight }]} testID="today-photo">
                  <CardImage recipe={shown} source={photoOf(shown, 'card')} radius={28} plate={picHeight} style={styles.picImage} />
                  <View style={[styles.glass, { left: 12 }]}>
                    <Text maxFontSizeMultiplier={1.1} style={styles.glassText}>{doneToday ? 'Cooked today' : nextDay ? `Planned for ${nextDay}` : tonight?.fromPlan ? 'Planned for tonight' : 'From your saves'}</Text>
                  </View>
                  <View style={[styles.glass, { right: 12 }]}>
                    <Icon name="clock" size={14} color={color.ink} />
                    <Text maxFontSizeMultiplier={1.1} style={styles.glassText}>{duration(shown.minutes)}</Text>
                  </View>
                </PressableScale>
                <View style={[styles.meta, compact && { marginTop: 10 }]}>
                  <Text style={[compact ? type.m : type.l, styles.dish]} numberOfLines={2}>
                    {shown.title}
                  </Text>
                  {!doneToday && !!tonight && tonight.have > 0 && (
                    <View style={styles.have}>
                      <View style={styles.haveDot}>
                        <Tick size={11} color="#fff" />
                      </View>
                      <Text maxFontSizeMultiplier={1.1} style={styles.haveText}>{`Have ${tonight.have} of ${tonight.needed}`}</Text>
                    </View>
                  )}
                </View>
                <View style={[styles.acts, compact && { marginTop: 10 }]}>
                  {doneToday ? (
                    <Button label="See your Wall" onPress={() => router.push('/wall')} style={{ flex: 1 }} testID="today-wall" />
                  ) : (
                    <Button label={off ? 'Cook it tonight anyway' : 'Cook tonight'} kind={off ? 'outline' : undefined} onPress={() => router.push({ pathname: '/cook/[id]', params: { id: shown.id } })} style={{ flex: 1 }} testID="today-cook" />
                  )}
                  {!doneToday && ideas.length > 1 && (
                    <Pressable
                      onPress={() => {
                        haptics.select();
                        setShift((s) => ({ pick: tonightPick, by: s.pick === tonightPick ? s.by + 1 : 1 }));
                      }}
                      style={styles.shuffle}
                      accessibilityRole="button"
                      accessibilityLabel="Another idea"
                      testID="today-shuffle">
                      <Icon name="shuffle" size={22} color={color.ink} />
                    </Pressable>
                  )}
                </View>
                {doneToday && !!tomorrow && (
                  <PressableScale haptic="tap" onPress={() => open(tomorrow)} accessibilityRole="button" accessibilityLabel={`Tomorrow: ${tomorrow.title}, ${duration(tomorrow.minutes)}. Open`} style={styles.tomorrow} testID="today-tomorrow">
                    <Plate source={photoOf(tomorrow, 'square')} size={56} name={tomorrow.title} mark={markOf(tomorrow)} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[type.footnote, styles.mute, { fontWeight: '700' }]}>Tomorrow</Text>
                      <Text style={type.bodyBold} numberOfLines={2}>{tomorrow.title}</Text>
                      <Text style={[type.footnote, styles.mute]}>{duration(tomorrow.minutes)}</Text>
                    </View>
                    <Icon name="chevronRight" size={16} color={color.ink2} />
                  </PressableScale>
                )}
              </>
            )}
        </View>

        {!!dustiest && (
          <View style={styles.dusty} testID="dustiest">
            <View style={styles.dustyRow}>
              <Plate source={photoOf(dustiest.recipe, 'square')} size={52} name={dustiest.recipe.title} mark={markOf(dustiest.recipe)} dust={{ stage: dustiest.dust.stage, seed: dustiest.recipe.id }} />
              <View style={styles.dustyText}>
                <Text style={[type.footnote, styles.mute]}>Your dustiest save</Text>
                <Text style={type.bodyBold} numberOfLines={2}>{dustiest.recipe.title}</Text>
                <Text style={[type.callout, styles.mute]} numberOfLines={1}>{`Saved ${dustiest.dust.days} days ago`}</Text>
              </View>
            </View>
            <Button label="Rescue it" small onPress={() => rescue(dustiest.recipe)} testID="dustiest-rescue" />
          </View>
        )}

        {waiting.length > 0 && (
          <View style={styles.waiting}>
            <View style={[styles.side, styles.waitingHead]}>
              <Text style={type.m} accessibilityRole="header">
                Saved, not cooked yet
              </Text>
              <Text style={[type.callout, styles.bold, styles.mute]}>{waiting.length}</Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
              {waiting.map((r) => (
                <PressableScale haptic="tap" key={r.id} onPress={() => open(r)} accessibilityRole="button" accessibilityLabel={[r.title, dust.info(r)?.label].filter(Boolean).join(', ')}>
                  <Plate source={photoOf(r, 'square')} size={66} name={r.title} mark={markOf(r)} dust={dust.info(r) && { stage: dust.info(r)!.stage, seed: r.id }} />
                </PressableScale>
              ))}
            </ScrollView>
          </View>
        )}
      </ScrollView>
      {/* Nothing runs under the clock. */}
      <View style={[styles.statusBar, { height: insets.top, backgroundColor: under ? color.paper : color.butter, overflow: 'hidden' }]}>
        {/* Carries on the sky's print (the sky starts 600 up, inside the page's top padding). */}
        {!under && <Grain from={600 - insets.top - 6} />}
      </View>
    </View>
  );
}

/** Three bars towards the next week in a row, and one line about it. */
function Goal({ run, compact, off }: { run: Run; compact: boolean; off: { next: string } | null }) {
  const { count, thisWeek } = run;
  const on = Math.min(count, thisWeek ? 3 : 2);
  return (
    <View style={[styles.goal, compact && { marginTop: 12, marginBottom: 12 }]}>
      <View style={styles.goalRow}>
        <View style={styles.bars}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={[styles.bar, i < on && styles.barOn, i === on && !thisWeek && styles.barNext]} />
          ))}
        </View>
        <Text numberOfLines={1} adjustsFontSizeToFit style={[compact ? type.footnote : type.callout, styles.goalText]}>
          {thisWeek ? (
            <Text style={styles.ink}>This week counts.</Text>
          ) : off ? (
            <>
              <Text style={styles.ink}>Night off.</Text>
              {off.next ? ` Back on ${off.next}.` : ' Enjoy it.'}
            </>
          ) : count ? (
            <>
              <Text style={styles.ink}>Cook tonight</Text>
              {` for a ${count + 1}-week run`}
            </>
          ) : (
            <>
              <Text style={styles.ink}>Cook once</Text> to start a run
            </>
          )}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.paper },
  statusBar: { position: 'absolute', top: 0, left: 0, right: 0 },
  // Reaches far up, so pulling the page down stays butter.
  sky: { position: 'absolute', top: -600, left: 0, right: 0, backgroundColor: color.butter, overflow: 'hidden' },
  side: { paddingHorizontal: 16 },
  when: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 32 },
  date: { flex: 1, fontWeight: '600', color: BUTTER_INK },
  run: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 32, paddingLeft: 4, paddingRight: 12, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.7)' },
  runText: { fontSize: 13, fontWeight: '700', color: color.ink },
  round: { width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.7)', alignItems: 'center', justifyContent: 'center' },
  title: { marginTop: 14 },
  titleSmall: { fontSize: 32, lineHeight: 35, marginTop: 8 },
  week: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 20 },
  day: { alignItems: 'center', gap: 7 },
  dayName: { textAlign: 'center', fontSize: 12, fontWeight: '600', color: BUTTER_INK },
  nextWeek: { marginTop: 14, fontSize: 13, fontWeight: '700', color: BUTTER_INK },
  tonight: { backgroundColor: '#fff', borderWidth: 3, borderColor: color.ink, alignItems: 'center', justifyContent: 'center' },
  ring: { borderWidth: 3, borderColor: color.ink },
  dayNameToday: { color: color.ink, fontWeight: '800' },
  // The quietest night: no fill of its own, just a soft tint of the butter.
  off: { backgroundColor: 'rgba(92,71,0,0.1)', alignItems: 'center', justifyContent: 'center' },
  offText: { fontSize: 12, fontWeight: '600', color: 'rgba(92,71,0,0.6)' },
  // A cooking night still without a dish, as in Your first week.
  slot: { borderWidth: 2, borderStyle: 'dashed', borderColor: BUTTER_INK, alignItems: 'center', justifyContent: 'center' },
  question: { color: color.ink },
  tick: { position: 'absolute', right: -5, bottom: -4, width: 20, height: 20, borderRadius: 10, backgroundColor: color.tomato, borderWidth: 1.5, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  goal: { marginTop: 18, marginBottom: 18 },
  goalRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bars: { flexDirection: 'row', gap: 4 },
  bar: { width: 26, height: 8, borderRadius: 4, backgroundColor: 'rgba(92,71,0,0.18)' },
  barOn: { backgroundColor: color.ink },
  barNext: { backgroundColor: 'rgba(0,0,0,0.45)' },
  goalText: { flex: 1, color: BUTTER_INK },
  ink: { fontWeight: '700', color: color.ink },
  pic: { borderRadius: 28, backgroundColor: color.fill, boxShadow: '0px 18px 36px -18px rgba(60,30,0,0.55)' },
  picImage: { width: '100%', height: '100%', borderRadius: 28 },
  glass: { position: 'absolute', top: 12, flexDirection: 'row', alignItems: 'center', gap: 6, height: 30, paddingHorizontal: 12, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.88)' },
  glassText: { fontSize: 13, fontWeight: '600', color: color.ink },
  meta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 14 },
  dish: { flex: 1 },
  have: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 30, paddingLeft: 7, paddingRight: 12, borderRadius: 15, backgroundColor: '#E3F3E8' },
  haveDot: { width: 18, height: 18, borderRadius: 9, backgroundColor: '#1F8A4C', alignItems: 'center', justifyContent: 'center' },
  haveText: { fontSize: 14, fontWeight: '600', color: '#14633A' },
  acts: { flexDirection: 'row', gap: 12, marginTop: 14 },
  shuffle: { width: 56, height: 56, borderRadius: 18, borderWidth: 2, borderColor: color.ink, backgroundColor: color.paper, alignItems: 'center', justifyContent: 'center' },
  none: { marginBottom: 8, padding: 18, borderRadius: 28, backgroundColor: color.paper, boxShadow: '0px 18px 36px -18px rgba(60,30,0,0.45)' },
  noneTitle: { marginBottom: 8 },
  mute: { color: color.ink2 },
  bold: { fontWeight: '600' },
  hint: { textAlign: 'center', marginTop: 12 },
  tomorrow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, padding: 10, paddingRight: 14, borderRadius: 20, borderCurve: 'continuous', backgroundColor: color.fill },
  dusty: { marginTop: 24, marginHorizontal: 16, padding: 14, borderRadius: 22, borderCurve: 'continuous', backgroundColor: color.fill, gap: 12 },
  dustyRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  dustyText: { flex: 1, gap: 1 },
  waiting: { marginTop: 28 },
  waitingHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  row: { gap: 14, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 },
});
