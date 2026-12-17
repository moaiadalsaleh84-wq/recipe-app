/**
 * Plan (redesign 11): "This week". A week strip (today in a pink circle; a green dot = cooked, a
 * cream dot = planned), "N of 7 planned", then tonight and the rest of the week as dinner rows,
 * and "Shop the week" with what's left to buy. Nothing planned: a small fox, one line, one button.
 *
 * Tap a day (or "+ Add dinner") to plan it; tap a dinner to open it; press and hold one to change or
 * remove it. Breakfast or lunch planned earlier still show, under their day.
 */
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import Animated, { LayoutAnimationConfig, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { ActionSheetIOS, Alert, Platform, StyleSheet, View } from 'react-native';
import { Icon } from '../../../components/Icon';
import { EmptyState } from '../../../components/ui';
import { MonoLabel, SwapNumber } from '../../../components/night';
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
import { useStore } from '../../../state/store';
import { box, radii, roles, typography, useTheme } from '../../../theme';
import { PressableScale } from '../../../components/ui/PressableScale';
import { EASE_OUT, dropIn, duration, reducedFade, springs } from '../../../motion';
import { Button } from '../../../components/ui/Button';

/** How long the "Add dinner" sheet takes to slide away: what changed behind it moves after that. */
const ARRIVE_MS = 300;

export default function PlanScreen() {
  const reduce = useReducedMotion();
  const t = useTheme();
  const toast = useToast();
  const now = useNow();
  const { plan, setMeal, getRecipe, cooked, profile, leftToBuy, groceries } = useStore();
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

      {weekEmpty && (
        <View style={{ marginTop: 16 }} testID="plan-empty">
          <EmptyState fox title="Nothing planned yet" message="Pick tonight’s dinner and the week starts filling up." action={{ label: 'Plan tonight’s dinner', primary: true, onPress: () => addDinner(today), testID: 'plan-empty-add' }} />
        </View>
      )}

      {/* Tonight and the rest of the week. */}
      <LayoutAnimationConfig skipEntering>
      {!weekEmpty && days
        .filter((d) => d.index >= today)
        .map((d) => {
          const dinner = getRecipe(plan[d.index]?.Dinner);
          const others = meals.flatMap((m) => {
            const recipe = m === 'Dinner' ? undefined : getRecipe(plan[d.index]?.[m]);
            return recipe ? [{ meal: m as Meal, recipe }] : [];
          });
          const label = d.isToday ? `Tonight · ${d.short} ${d.date}` : `${d.short} ${d.date}`;
          return (
            <View key={d.index} style={{ marginTop: 24 }}>
              <View style={styles.dayHead}>
                <MonoLabel color={d.isToday ? t.c.ink : t.c.ink2}>
                  {label}
                </MonoLabel>
              </View>
              {dinner ? (
                // A dinner you just picked drops in once the sheet is away.
                <Animated.View key={dinner.id} entering={dropIn(ARRIVE_MS, reduce)}>
                <DinnerRow recipe={dinner} meta={`${dinner.minutes} min · ${servings(dinner)} servings`} onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: dinner.id } })} onLongPress={() => options(d.index, 'Dinner', dinner)} testID={`plan-dinner-${d.index}`} />
                </Animated.View>
              ) : (
                <PressableScale onPress={() => addDinner(d.index)} accessibilityRole="button" accessibilityLabel={`Add dinner for ${d.long}`} style={[styles.addRow]} testID={`add-dinner-${d.index}`}>
                  <View style={styles.addIcon}>
                    <Icon name="plus" size={18} color={t.c.ink2} />
                  </View>
                  <Text style={[t.type.headline, { color: t.c.ink2 }]}>Add dinner</Text>
                </PressableScale>
              )}
              {others.map(({ meal, recipe }) => (
                <DinnerRow key={meal} recipe={recipe} meta={`${meal} · ${recipe.minutes} min`} small onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: recipe.id } })} onLongPress={() => options(d.index, meal, recipe)} />
              ))}
            </View>
          );
        })}
      </LayoutAnimationConfig>

      {anyPlanned && <Button label="Shop the week" trailing={leftToBuy > 0 ? `${leftToBuy} to buy` : undefined} onPress={shop} style={{ marginTop: 24 }} testID="shop-week" />}
    </TabScreen>
  );
}

/** A planned dinner: photo, name and "50 min · 4 servings", a chevron. Hold it to change or remove. */
function DinnerRow({ recipe, meta, onPress, onLongPress, small = false, testID }: { recipe: Recipe; meta: string; onPress: () => void; onLongPress: () => void; small?: boolean; testID?: string }) {
  const t = useTheme();
  return (
    <PressableScale onPress={onPress} onLongPress={onLongPress} accessibilityRole="button" accessibilityLabel={`${recipe.title}, ${meta}`} accessibilityHint="Opens the recipe. Hold to change or remove it." style={[styles.row]} testID={testID}>
      <PhotoFrame recipe={recipe} radius={radii.small} square iconSize={18} style={small ? styles.thumbSmall : styles.thumb} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[t.type.headline, styles.oneLine, { color: t.c.ink }]} numberOfLines={1}>
          {recipe.title}
        </Text>
        <Text style={[t.type.body, { color: t.c.ink2, marginTop: 4 }]} numberOfLines={1}>
          {meta}
        </Text>
      </View>
      <Icon name="chevronRight" size={14} color={t.c.ink2} />
    </PressableScale>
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
  dayHead: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 56 },
  thumb: { width: 48, height: 48 },
  thumbSmall: { width: 40, height: 40 },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 52 },
  addIcon: { width: 48, height: 48, borderRadius: radii.small, ...box, alignItems: 'center', justifyContent: 'center' },
  oneLine: { textWrap: 'nowrap' } as object,
});
