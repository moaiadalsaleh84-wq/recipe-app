/**
 * Plan (Round 6): "This week". A week strip (today circled in ink; a green dot = cooked, a dark dot = planned), then seven
 * day rows, Monday to Sunday: a planned dinner (photo, name, time) or a dashed "+ Add dinner". Tonight has a small orange dot.
 * Nothing planned from today on: "Plan my week" fills five dinners (lib/planWeek). "Shop the week" once something is planned.
 *
 * Tap "+ Add dinner" to plan a day; tap a dinner to open it, the shuffle to swap it, or hold it to change or remove it.
 * Breakfast or lunch planned earlier still show, under their day.
 */
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import Animated, { FadeInRight, LayoutAnimationConfig, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { ActionSheetIOS, Alert, Platform, StyleSheet, View } from 'react-native';
import { Icon } from '../../../components/Icon';
import { SwapNumber } from '../../../components/night';
import { IconButton } from '../../../components/ui/IconButton';
import { PhotoFrame } from '../../../components/PhotoFrame';
import { TabScreen } from '../../../components/TabScreen';
import { Text } from '../../../components/Text';
import { useToast } from '../../../components/ui/Toast';
import { meals, type Meal, type Recipe } from '../../../data/mock';
import { pushOnce } from '../../../lib/pushOnce';
import { haptics } from '../../../lib/haptics';
import { useFocusedValue } from '../../../lib/useFocusedValue';
import { weekDaysFor } from '../../../lib/week';
import { useNow } from '../../../state/stats';
import { rankPicks } from '../../../lib/onboardingPicks';
import type { Goal } from '../../../data/onboarding';
import { planWeek, swapPick } from '../../../lib/planWeek';
import { useStore } from '../../../state/store';
import { radii, roles, typography, useTheme } from '../../../theme';
import { PressableScale } from '../../../components/ui/PressableScale';
import { EASE_OUT, dropIn, duration, fadeInReduced, reducedFade, springs } from '../../../motion';
import { Button } from '../../../components/ui/Button';

/** How long the "Add dinner" sheet takes to slide away: what changed behind it moves after that. */
const ARRIVE_MS = 300;

export default function PlanScreen() {
  const reduce = useReducedMotion();
  const t = useTheme();
  const toast = useToast();
  const now = useNow();
  const { plan, setMeal, getRecipe, cooked, profile, leftToBuy, groceries, allRecipes, favorites, pantry } = useStore();
  const days = useMemo(() => weekDaysFor(now), [now]);
  const today = days.find((d) => d.isToday)?.index ?? 0;

  // Which days had a dinner cooked (green dot) this week.
  const cookedOn = useMemo(() => {
    const set = new Set(cooked.map((c) => new Date(c.date).toDateString()));
    return days.map((d) => set.has(d.day.toDateString()));
  }, [cooked, days]);
  const planned = days.map((d) => !!plan[d.index]?.Dinner);
  // A day counts as planned when it has a dinner, planned or cooked.
  const plannedCount = days.filter((d) => planned[d.index] || cookedOn[d.index]).length;

  const shownCount = useFocusedValue(plannedCount);

  const addDinner = (day: number) => pushOnce({ pathname: '/plan-picker', params: { day: String(day), meal: 'Dinner' } });
  const remove = (day: number, meal: Meal) => {
    setMeal(day, meal, null);
    haptics.warning();
    toast({ message: 'Removed from the plan', tone: 'info', icon: 'calendar' });
  };
  const options = (day: number, meal: Meal, recipe: Recipe) => {
    haptics.select();
    const change = () => pushOnce({ pathname: '/plan-picker', params: { day: String(day), meal } });
    if (Platform.OS === 'web') return change();
    const title = recipe.title;
    const message = `${meal} on ${days[day].long}`;
    // The iPhone's action sheet: a tap outside closes it.
    if (Platform.OS === 'ios')
      return ActionSheetIOS.showActionSheetWithOptions({ title, message, options: ['Change', 'Remove', 'Cancel'], destructiveButtonIndex: 1, cancelButtonIndex: 2 }, (i) => {
        if (i === 0) change();
        if (i === 1) remove(day, meal);
      });
    Alert.alert(title, message, [{ text: 'Change', onPress: change }, { text: 'Remove', style: 'destructive', onPress: () => remove(day, meal) }, { text: 'Cancel', style: 'cancel' }], { cancelable: true });
  };

  // Planned meals not on the list yet: "Shop the week" lets you pick what to buy first; once
  // everything is on the list, it opens the list.
  const shop = () => (groceries.length > 0 && leftToBuy > 0 ? router.navigate('/groceries') : pushOnce({ pathname: '/add-to-list', params: { week: '1' } }));
  const anyPlanned = days.some((d) => meals.some((m) => plan[d.index]?.[m]));
  // Nothing planned from today on: one friendly start instead of a wall of empty "Add dinner" rows.
  const weekEmpty = days.filter((d) => d.index >= today).every((d) => !meals.some((m) => plan[d.index]?.[m]));
  const servings = (r: Recipe) => profile.household ?? r.servings;

  // Dinners that fit your diet and goals, best first: for "Plan my week" and the shuffle on a planned day.
  const ranked = useMemo(() => {
    const ratings: Record<string, NonNullable<(typeof cooked)[number]['rating']>> = {};
    for (const c of cooked) if (c.rating && !ratings[c.recipeId]) ratings[c.recipeId] = c.rating;
    const all = rankPicks({ recipes: allRecipes, pantry, diets: profile.diets, goal: profile.goals as Goal[], ratings, maxMinutes: 60 });
    const dinners = all.filter((p) => p.recipe.category === 'Dinner');
    return (dinners.length >= 5 ? dinners : all).map((p) => p.recipe);
  }, [allRecipes, pantry, profile.diets, profile.goals, cooked]);
  // Planned this week, or cooked in the last four days: not again.
  const taken = () => {
    const ids = new Set(days.map((d) => plan[d.index]?.Dinner).filter((id): id is string => !!id));
    for (const c of cooked) if (now.getTime() - new Date(c.date).getTime() < 4 * 86_400_000) ids.add(c.recipeId);
    return ids;
  };
  // Rows filled by "Plan my week" slide in one after another (their order, by day).
  const [filled, setFilled] = useState<Record<number, number>>({});
  const planMyWeek = () => {
    const open = days.filter((d) => d.index >= today && !plan[d.index]?.Dinner).map((d) => d.index);
    const mine = new Set([...favorites, ...allRecipes.filter((r) => r.custom).map((r) => r.id)]);
    const picks = planWeek({ ranked, saved: mine, days: open, taken: taken() });
    const order = Object.keys(picks).map(Number);
    if (!order.length) return toast({ message: 'No dinners fit your diet yet', tone: 'info' });
    setFilled(Object.fromEntries(order.map((day, i) => [day, i])));
    for (const day of order) setMeal(day, 'Dinner', picks[day]);
    haptics.success();
  };
  const swap = (day: number, current: string) => {
    const next = swapPick({ ranked, current, taken: taken() });
    if (!next) return;
    setFilled({});
    setMeal(day, 'Dinner', next.id);
  };

  // The week strip (tap a day to plan its dinner, or open it). Pinned under the small title bar as you scroll.
  const weekStrip = (
    <View>
      <View style={styles.strip} accessibilityRole="tablist">
        {days.map((d) => {
          const past = d.index < today;
          const dot = cookedOn[d.index] ? roles.success : planned[d.index] ? roles.ink : 'transparent';
          return (
            <PressableScale
              key={d.index}
              onPress={() => {
                if (past) return;
                const r = getRecipe(plan[d.index]?.Dinner);
                if (r) router.push({ pathname: '/recipe/[id]', params: { id: r.id } });
                else addDinner(d.index);
              }}
              disabled={past}
              accessibilityRole="button"
              accessibilityLabel={`${d.long}${d.isToday ? ', today' : ''}${cookedOn[d.index] ? ', cooked' : planned[d.index] ? ', planned' : ''}`}
              style={styles.day}
              testID={`plan-day-${d.index}`}
            >
              <Text style={[t.type.caption, { ...typography.footnote, color: d.isToday ? roles.ink : t.c.ink2 }]}>{d.short.toUpperCase()}</Text>
              <View style={[styles.dateCircle, d.isToday && { backgroundColor: roles.ink }]}>
                <Text style={[styles.date, { color: d.isToday ? roles.onBrand : past ? t.c.ink2 : t.c.ink }]}>{d.date}</Text>
              </View>
              <DayDot color={dot} />
            </PressableScale>
          );
        })}
      </View>
      <View style={{ height: 10 }} />
    </View>
  );

  return (
    <TabScreen title="This week" scrollToTopTab="plan" sticky={weekStrip}>
      <View style={styles.legend}>
        {/* The legend words never break ("Planne / d"); the count gives way first. */}
        <View style={[styles.legendDot, { backgroundColor: roles.success }]} />
        <Text style={[t.type.callout, styles.legendWord, { color: t.c.ink2 }]} numberOfLines={1}>Cooked</Text>
        <View style={[styles.legendDot, { backgroundColor: roles.ink, marginLeft: 12 }]} />
        <Text style={[t.type.callout, styles.legendWord, { color: t.c.ink2 }]} numberOfLines={1}>Planned</Text>
        <View style={{ flex: 1 }} />
        <SwapNumber style={[t.type.callout, { color: t.c.ink2 }]} testID="plan-count">{`${shownCount} of 7 planned`}</SwapNumber>
      </View>

      {/* Nothing planned from today on: one button fills the week. */}
      {weekEmpty && <Button label="Plan my week" onPress={planMyWeek} haptic={null} style={{ marginTop: 20 }} testID="plan-my-week" />}

      {/* Monday to Sunday. */}
      <LayoutAnimationConfig skipEntering>
        <View style={styles.rows}>
          {days.map((d) => {
            const past = d.index < today;
            const dinner = getRecipe(plan[d.index]?.Dinner);
            const others = meals.flatMap((m) => {
              const recipe = m === 'Dinner' ? undefined : getRecipe(plan[d.index]?.[m]);
              return recipe ? [{ meal: m as Meal, recipe }] : [];
            });
            const order = filled[d.index];
            const entering = order === undefined ? dropIn(ARRIVE_MS, reduce) : reduce ? fadeInReduced() : FadeInRight.duration(duration.base).easing(EASE_OUT.factory()).delay(order * 60);
            return (
              <View key={d.index} style={[styles.dayRow, past && !dinner && styles.pastRow]} testID={`plan-row-${d.index}`}>
                <View style={[styles.dayName, past && !dinner && { height: 40 }]} accessibilityLabel={d.isToday ? `${d.long}, tonight` : d.long}>
                  <Text style={[t.type.footnote, { color: d.isToday ? t.c.ink : t.c.ink2 }, d.isToday && t.fonts.semibold]}>{d.short}</Text>
                  <View style={styles.dayDate}>
                    <Text style={[t.type.headline, { color: d.isToday ? t.c.ink : t.c.ink2, fontVariant: ['tabular-nums'] }]}>{d.date}</Text>
                    {d.isToday && <View style={styles.tonightDot} testID="plan-tonight-dot" />}
                  </View>
                </View>
                <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
                  {dinner ? (
                    // A dinner you just picked drops in once the sheet is away; "Plan my week" slides them in one by one.
                    <Animated.View key={dinner.id} entering={entering}>
                      <DinnerRow
                        recipe={dinner}
                        meta={`${dinner.minutes} min · For ${servings(dinner)}`}
                        onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: dinner.id } })}
                        onLongPress={() => options(d.index, 'Dinner', dinner)}
                        onSwap={past ? undefined : () => swap(d.index, dinner.id)}
                        testID={`plan-dinner-${d.index}`}
                      />
                    </Animated.View>
                  ) : past ? (
                    <View style={styles.pastEmpty}>
                      <Text style={[t.type.callout, { color: t.c.ink3 }]}>{cookedOn[d.index] ? 'Cooked' : 'Nothing planned'}</Text>
                    </View>
                  ) : (
                    <PressableScale onPress={() => addDinner(d.index)} accessibilityRole="button" accessibilityLabel={`Add dinner for ${d.long}`} style={styles.slot} testID={`add-dinner-${d.index}`}>
                      <Icon name="plus" size={16} color={t.c.ink2} weight="bold" />
                      <Text style={[t.type.callout, { color: t.c.ink2 }]}>Add dinner</Text>
                    </PressableScale>
                  )}
                  {others.map(({ meal, recipe }) => (
                    <DinnerRow key={meal} recipe={recipe} meta={`${meal} · ${recipe.minutes} min`} small onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: recipe.id } })} onLongPress={() => options(d.index, meal, recipe)} />
                  ))}
                </View>
              </View>
            );
          })}
        </View>
      </LayoutAnimationConfig>

      {anyPlanned && <Button label="Shop the week" trailing={leftToBuy > 0 ? `${leftToBuy} to buy` : undefined} onPress={shop} style={{ marginTop: 24 }} testID="shop-week" />}
    </TabScreen>
  );
}

/** A planned dinner: photo, name and "50 min · For 4", and a shuffle to swap it. Hold it to change or remove it. */
function DinnerRow({ recipe, meta, onPress, onLongPress, onSwap, small = false, testID }: { recipe: Recipe; meta: string; onPress: () => void; onLongPress: () => void; onSwap?: () => void; small?: boolean; testID?: string }) {
  const t = useTheme();
  return (
    <View style={styles.dinner}>
      <PressableScale onPress={onPress} onLongPress={onLongPress} accessibilityRole="button" accessibilityLabel={`${recipe.title}, ${meta}`} accessibilityHint="Opens the recipe. Hold to change or remove it." style={[styles.row, { flex: 1 }]} testID={testID}>
        <PhotoFrame recipe={recipe} radius={radii.small} square iconSize={18} style={small ? styles.thumbSmall : styles.thumb} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[t.type.headline, { color: t.c.ink }]} numberOfLines={2}>
            {recipe.title}
          </Text>
          <Text style={[t.type.footnote, { color: t.c.ink2, marginTop: 2 }]} numberOfLines={1}>
            {meta}
          </Text>
        </View>
      </PressableScale>
      {onSwap && <IconButton plain icon="shuffle" label={`Swap ${recipe.title} for another dinner`} onPress={onSwap} haptic="select" testID={testID ? `${testID}-swap` : undefined} />}
    </View>
  );
}

/**
 * The planned (cream) / cooked (green) dot under a day. A new dot pops in (springs.pop, a happy little
 * moment); a removed one fades out. Reduce Motion: a fade.
 */
function DayDot({ color }: { color: string }) {
  const reduce = useReducedMotion();
  const on = color !== 'transparent';
  const [ink, setInk] = useState(color);
  // A dot fading out keeps its last color.
  if (on && ink !== color) setInk(color);
  const v = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    v.set(on ? (reduce ? withTiming(1, reducedFade) : withDelay(ARRIVE_MS + 120, withSpring(1, springs.pop))) : withTiming(0, { duration: duration.fast, easing: EASE_OUT }));
  }, [on, reduce, v]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, v.get() * 1.5), transform: [{ scale: reduce ? 1 : Math.max(0, v.get()) }] }));
  return <Animated.View style={[styles.dot, { backgroundColor: ink }, style]} />;
}

const styles = StyleSheet.create({
  strip: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { flex: 1, alignItems: 'center', gap: 8 },
  dateCircle: { width: 40, height: 40, borderRadius: radii.full, alignItems: 'center', justifyContent: 'center' },
  date: { ...typography.headline, fontVariant: ['tabular-nums'] },
  dot: { width: 6, height: 6, borderRadius: radii.full },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16 },
  legendDot: { width: 7, height: 7, borderRadius: radii.full },
  legendWord: { flexShrink: 0 },
  rows: { marginTop: 24, gap: 12 },
  dayRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, minHeight: 64 },
  dayName: { width: 40, height: 64, justifyContent: 'center' },
  dayDate: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tonightDot: { width: 6, height: 6, borderRadius: radii.full, backgroundColor: roles.brand },
  dinner: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64 },
  thumb: { width: 64, height: 64 },
  thumbSmall: { width: 44, height: 44 },
  slot: { height: 64, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, borderRadius: radii.input, borderWidth: 1.5, borderStyle: 'dashed', borderColor: roles.hairline },
  // A day gone by with nothing planned: shorter and quiet.
  pastRow: { minHeight: 40, opacity: 0.5 },
  pastEmpty: { height: 40, justifyContent: 'center' },
});
