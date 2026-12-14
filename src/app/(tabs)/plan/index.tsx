/**
 * Plan (redesign 11): "This week". A week strip (today in a pink circle; a green dot = cooked, a
 * cream dot = planned), "N of 7 planned", then tonight and the rest of the week as dinner rows,
 * "Shop the week" with what's left to buy, and the fox peeking out of the fridge to say what's
 * already at home for tonight.
 *
 * Tap a day (or "+ Add dinner") to plan it; tap a dinner to open it; press and hold one to change or
 * remove it. Breakfast or lunch planned earlier still show, under their day.
 */
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Alert, Platform, StyleSheet, View } from 'react-native';
import { Icon } from '../../../components/Icon';
import { Mascot } from '../../../components/mascot/Fox';
import { Divider, MonoLabel, SpeechBubble } from '../../../components/night';
import { PhotoFrame } from '../../../components/PhotoFrame';
import { TabScreen } from '../../../components/TabScreen';
import { Text } from '../../../components/Text';
import { useToast } from '../../../components/ui/Toast';
import { meals, type Meal, type Recipe } from '../../../data/mock';
import { haptics } from '../../../lib/haptics';
import { pantryMatch } from '../../../lib/moods';
import { weekDaysFor } from '../../../lib/week';
import { useNow } from '../../../state/stats';
import { useStore } from '../../../state/store';
import { night, useTheme, typography, radii } from '../../../theme';
import { PressableScale } from '../../../components/ui/PressableScale';
import { EASE_OUT, duration, springs } from '../../../motion';
import { Button } from '../../../components/ui/Button';

export default function PlanScreen() {
  const t = useTheme();
  const toast = useToast();
  const now = useNow();
  const { plan, setMeal, getRecipe, cooked, pantry, profile, leftToBuy, groceries } = useStore();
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

  const addDinner = (day: number) => router.push({ pathname: '/plan-picker', params: { day: String(day), meal: 'Dinner' } });
  const remove = (day: number, meal: Meal, recipeId: string) => {
    setMeal(day, meal, null);
    toast({ message: `Removed from ${days[day].long}`, tone: 'info', icon: 'calendar', action: { label: 'Undo', onPress: () => setMeal(day, meal, recipeId) } });
  };
  const options = (day: number, meal: Meal, recipe: Recipe) => {
    haptics.select();
    const change = () => router.push({ pathname: '/plan-picker', params: { day: String(day), meal } });
    if (Platform.OS === 'web') return change();
    Alert.alert(recipe.title, `${meal} on ${days[day].long}`, [
      { text: 'Change', onPress: change },
      { text: 'Remove', style: 'destructive', onPress: () => remove(day, meal, recipe.id) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  // Planned meals not on the list yet: "Shop the week" lets you pick what to buy first; once
  // everything is on the list, it opens the list.
  const tonight = getRecipe(plan[today]?.Dinner);
  const fridge = tonight ? pantryMatch(tonight, pantry) : null;
  const shop = () => (groceries.length > 0 && leftToBuy > 0 ? router.navigate('/groceries') : router.push({ pathname: '/add-to-list', params: { week: '1' } }));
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
          const dot = cookedOn[d.index] ? night.green : planned[d.index] ? night.cream : 'transparent';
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
              <Text style={[t.type.label, { ...typography.footnote, color: d.isToday ? night.pink : t.colors.secondaryLabel }]}>{d.short.toUpperCase()}</Text>
              <View style={[styles.dateCircle, d.isToday && { backgroundColor: night.pink }]}>
                <Text style={[styles.date, { color: d.isToday ? night.onBright : past ? t.colors.secondaryLabel : t.colors.label }]}>{d.date}</Text>
              </View>
              <DayDot color={dot} />
            </PressableScale>
          );
        })}
      </View>
      <Divider style={{ marginTop: 12 }} />
    </View>
  );

  return (
    <TabScreen title="This week" scrollToTopTab="plan" sticky={weekStrip}>
      <View style={styles.legend}>
        {/* The legend words never break ("Planne / d"); the count gives way first. */}
        <View style={[styles.legendDot, { backgroundColor: night.green }]} />
        <Text style={[t.type.subhead, styles.legendWord, { color: t.colors.secondaryLabel }]} numberOfLines={1}>Cooked</Text>
        <View style={[styles.legendDot, { backgroundColor: night.cream, marginLeft: 12 }]} />
        <Text style={[t.type.subhead, styles.legendWord, { color: t.colors.secondaryLabel }]} numberOfLines={1}>Planned</Text>
        <View style={{ flex: 1 }} />
        <Text style={[t.type.subhead, { color: t.colors.secondaryLabel, flexShrink: 1 }]} numberOfLines={1} testID="plan-count">
          {plannedCount} of 7 planned
        </Text>
      </View>

      {weekEmpty && (
        <View style={{ marginTop: 22 }} testID="plan-empty">
          <Mascot pose="fridge" size={110} style={{ marginLeft: 10 }} says="empty" />
          <SpeechBubble tail="up" tailAt={0.24} style={{ marginTop: 10 }}>
            {anyPlanned || plannedCount > 0 ? 'The rest of the week is wide open! Pick tonight’s dinner and I’ll write the shopping list.' : 'An empty week! Pick tonight’s dinner and I’ll write the shopping list.'}
          </SpeechBubble>
          <Button label="Plan tonight’s dinner" onPress={() => addDinner(today)} style={{ marginTop: 22 }} testID="plan-empty-add" />
          <Text style={[t.type.subhead, { color: t.colors.secondaryLabel, textAlign: 'center', marginTop: 12 }]}>Or tap any day above.</Text>
        </View>
      )}

      {/* Tonight and the rest of the week. */}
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
            <View key={d.index} style={{ marginTop: 18 }}>
              <View style={styles.dayHead}>
                <View style={[styles.headDot, { backgroundColor: d.isToday ? night.pink : night.tertiary }]} />
                <MonoLabel color={t.colors.label} style={{ ...typography.eyebrow }}>
                  {label}
                </MonoLabel>
              </View>
              {dinner ? (
                <DinnerRow recipe={dinner} meta={`${dinner.minutes} min · ${servings(dinner)} servings`} onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: dinner.id } })} onLongPress={() => options(d.index, 'Dinner', dinner)} testID={`plan-dinner-${d.index}`} />
              ) : (
                <PressableScale onPress={() => addDinner(d.index)} accessibilityRole="button" accessibilityLabel={`Add dinner for ${d.long}`} style={[styles.addRow]} testID={`add-dinner-${d.index}`}>
                  <View style={[styles.addIcon, { borderColor: night.edge }]}>
                    <Icon name="plus" size={18} color={t.colors.secondaryLabel} />
                  </View>
                  <Text style={[t.type.headline, { color: t.colors.secondaryLabel }]}>Add dinner</Text>
                </PressableScale>
              )}
              {others.map(({ meal, recipe }) => (
                <DinnerRow key={meal} recipe={recipe} meta={`${meal} · ${recipe.minutes} min`} small onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: recipe.id } })} onLongPress={() => options(d.index, meal, recipe)} />
              ))}
            </View>
          );
        })}

      {anyPlanned && <Button label="Shop the week" trailing={leftToBuy > 0 ? `${leftToBuy} TO BUY` : undefined} onPress={shop} style={{ marginTop: 24 }} testID="shop-week" />}

      {/* The fox peeks out of the fridge, about tonight. */}
      {!weekEmpty && (
      <View style={{ marginTop: 22 }}>
        <Mascot pose="fridge" size={86} style={{ marginLeft: 10 }} testID="plan-fox" />
        <SpeechBubble tail="up" tailAt={0.24} style={{ marginTop: 10 }} aside={tonight && fridge && fridge.have > 0 && fridge.have < fridge.needed ? '(That old sauce in the back looks suspicious.)' : undefined}>
          {!tonight
            ? 'Plan tonight’s dinner and I’ll check the fridge for you.'
            : !fridge || fridge.needed === 0
              ? `Tonight’s ${tonight.title} is ready to go.`
              : fridge.have === 0
                ? `I peeked in your fridge: nothing for tonight’s ${tonight.title} yet. Shop the week?`
                : fridge.have === fridge.needed
                  ? `I peeked in your fridge: everything for tonight’s ${tonight.title} is here!`
                  : `I peeked in your fridge: ${fridge.have} of ${fridge.needed} for tonight’s ${tonight.title} are here.`}
        </SpeechBubble>
      </View>
      )}
    </TabScreen>
  );
}

/** A planned dinner: photo, name and "50 min · 4 servings", a chevron. Hold it to change or remove. */
function DinnerRow({ recipe, meta, onPress, onLongPress, small = false, testID }: { recipe: Recipe; meta: string; onPress: () => void; onLongPress: () => void; small?: boolean; testID?: string }) {
  const t = useTheme();
  return (
    <PressableScale onPress={onPress} onLongPress={onLongPress} accessibilityRole="button" accessibilityLabel={`${recipe.title}, ${meta}`} accessibilityHint="Opens the recipe. Hold to change or remove it." style={[styles.row]} testID={testID}>
      <PhotoFrame recipe={recipe} radius={10} square iconSize={18} style={small ? styles.thumbSmall : styles.thumb} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[small ? t.type.headline : t.type.title3, styles.oneLine, { color: t.colors.label }]} numberOfLines={1}>
          {recipe.title}
        </Text>
        <Text style={[t.type.body, { color: t.colors.secondaryLabel, marginTop: 2 }]} numberOfLines={1}>
          {meta}
        </Text>
      </View>
      <Icon name="chevronRight" size={14} color={t.colors.secondaryLabel} />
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
    v.set(on ? (reduce ? withTiming(1, { duration: duration.fast }) : withSpring(1, springs.pop)) : withTiming(0, { duration: duration.fast, easing: EASE_OUT }));
  }, [on, reduce, v]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, v.get() * 1.5), transform: [{ scale: reduce ? 1 : Math.max(0, v.get()) }] }));
  return <Animated.View style={[styles.dot, { backgroundColor: ink }, style]} />;
}

const styles = StyleSheet.create({
  strip: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { flex: 1, alignItems: 'center', gap: 6 },
  dateCircle: { width: 40, height: 40, borderRadius: radii.chip, alignItems: 'center', justifyContent: 'center' },
  date: { ...typography.title2, fontVariant: ['tabular-nums'] },
  dot: { width: 6, height: 6, borderRadius: radii.chip },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 14 },
  legendDot: { width: 7, height: 7, borderRadius: radii.chip },
  legendWord: { flexShrink: 0 },
  dayHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  headDot: { width: 9, height: 9, borderRadius: radii.chip },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56 },
  thumb: { width: 48, height: 48 },
  thumbSmall: { width: 40, height: 40 },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 52 },
  addIcon: { width: 48, height: 48, borderRadius: radii.small, borderWidth: 2, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  oneLine: { textWrap: 'nowrap' } as object,
});
