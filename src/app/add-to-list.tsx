/**
 * "Add to your list": a sheet where you pick what to buy before anything goes on the shopping list.
 * Opened from a recipe's basket button (`?recipe=<id>&servings=<n>`) or from "Shop the week" on the
 * Plan tab (`?week=1`). What you have at home starts unticked, the rest ticked; change what you
 * need, then "Add 8 items". Nothing is added until you tap it.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FitSheet, useTooTall } from '../components/FitSheet';
import { PhotoFrame } from '../components/PhotoFrame';
import { Icon } from '../components/Icon';
import { PressableScale } from '../components/ui/PressableScale';
import { Text } from '../components/Text';
import { useToast } from '../components/ui/Toast';
import { EmptyState } from '../components/ui';
import { Button, Tick } from '../components/brio';
import { color, type } from '../theme/brio';
import { meals } from '../data/mock';
import { rowsFor, weekId } from '../lib/groceries';
import { chosenFor, recipeGroups, startTicked, weekGroups, type AddGroup, type AddRow } from '../lib/addToList';
import { haptics } from '../lib/haptics';
import { amountFor } from '../lib/scale';
import { isIOS } from '../navigation/screenOptions';
import { useStore } from '../state/store';
import { radii } from '../theme';


export default function AddToList() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { getRecipe, plan, planAdded, pantry, units, addIngredients, addWeekToGroceries } = useStore();
  const params = useLocalSearchParams<{ recipe?: string; servings?: string; week?: string }>();
  const week = params.week === '1';

  // The recipes in this sheet: one recipe, or every planned meal not yet added this week.
  const groups = useMemo<AddGroup[]>(() => {
    if (!week) return recipeGroups(params.recipe ? getRecipe(params.recipe) : undefined, Number(params.servings) || undefined);
    return weekGroups(plan, planAdded ?? [], getRecipe, weekId(), meals);
    // Worked out once when the sheet opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // What you have at home (your pantry, plus salt, pepper and water) starts unticked, so the count
  // matches the recipe page's "Add 4".
  const [ticked, setTicked] = useState<Set<string>>(() => startTicked(groups, pantry));
  const total = groups.reduce((n, g) => n + g.rows.length, 0);
  const count = ticked.size;
  const tall = useTooTall(total, 52, 250 + (week ? groups.length * 48 : 0));

  const toggle = (k: string) =>
    setTicked((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });
  const allOn = count === total;
  const setAll = (on: boolean) => setTicked(on ? new Set(groups.flatMap((g) => g.rows.map((r) => r.key))) : new Set());

  // One recipe: "Butter Chicken · 4 servings". The week: "This week · 3 meals".
  const subtitle = week
    ? groups.length
      ? `This week · ${groups.length} ${groups.length === 1 ? 'meal' : 'meals'}`
      : ''
    : groups[0]
      ? `${groups[0].recipe.title} · ${groups[0].servings} ${groups[0].servings === 1 ? 'serving' : 'servings'}`
      : '';

  const close = () => (router.canGoBack() ? router.back() : router.replace('/groceries'));

  // What really lands on the list: the same ingredient twice is one row (it said 20, the list showed 18).
  // The button and the toast both use this number.
  const chosen = useMemo(() => chosenFor(groups, ticked, week), [groups, ticked, week]);
  const rows = useMemo(() => rowsFor(chosen), [chosen]);

  const add = () => {
    if (week) {
      const picked = new Set(chosen.flatMap((c) => c.ingredients.map((i) => `${c.recipeId}|${i.id}`)));
      addWeekToGroceries((recipeId, ing) => picked.has(`${recipeId}|${ing.id}`));
    } else {
      for (const c of chosen) if (c.ingredients.length) addIngredients(c.recipeId, c.ingredients, c.scale);
    }
    haptics.success();
    close();
    toast({ message: `${rows} ${rows === 1 ? 'item' : 'items'} added`, icon: 'cart', action: { label: 'View', onPress: () => router.navigate('/groceries') } });
  };

  const row = (g: AddGroup, { key: k, item: i }: AddRow, index: number) => {
    const on = ticked.has(k);
    const shown = amountFor(i, g.servings, g.recipe.servings, units);
    return (
      <View key={k}>
        <PressableScale
          onPress={() => toggle(k)}
          haptic="tap"
          accessibilityRole="checkbox"
          aria-checked={on}
          accessibilityLabel={`${i.name}${shown.text ? `, ${shown.text}` : ''}`}
          style={styles.row}
        >
          <View style={[styles.circle, on && styles.circleOn]}>{on && <Tick size={16} color={color.paper} />}</View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[type.body, !on && styles.mute]}>{i.name}</Text>
          </View>
          {!!shown.text && <Text style={[type.bodyBold, !on && styles.mute]}>{shown.text}</Text>}
        </PressableScale>
      </View>
    );
  };

  return (
    <FitSheet
      testID="add-to-list-sheet"
      tall={tall}
      contentStyle={groups.length ? styles.content : undefined}
      header={
      // Our own grab handle (the system one floated over the header), then one 44pt row: Cancel,
      // the title, All/None. The recipe name sits on its own muted line under it.
      <View style={[styles.top, { paddingTop: isIOS ? 8 : insets.top + 8 }]}>
        <View style={styles.handle} />
        <View style={styles.header}>
          <Text style={[type.m, styles.title]} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
            Add to your list
          </Text>
          <PressableScale onPress={close} style={styles.side} accessibilityRole="button" accessibilityLabel="Cancel">
            <Icon name="close" size={16} color={color.ink} weight="bold" />
          </PressableScale>
        </View>
        {!!subtitle && (
          <View style={styles.subtitleRow}>
            {/* One recipe: a small photo of it next to its name. */}
            {!week && groups[0] && <PhotoFrame recipe={groups[0].recipe} radius={radii.small} iconSize={12} square style={styles.thumb} testID="add-to-list-thumb" />}
            <Text style={[type.footnote, styles.subtitle]} numberOfLines={1} testID="add-to-list-subtitle">
              {subtitle}
            </Text>
          </View>
        )}
      </View>
      }
      footerStyle={styles.footer}
      footer={
        groups.length > 0 ? (
          <Button
            label={rows ? `Add ${rows} ${rows === 1 ? 'item' : 'items'}` : 'Pick what you need'}
            onPress={add}
            disabled={!count}
            testID="add-to-list-confirm"
          />
        ) : undefined
      }
    >
      {groups.length === 0 ? (
        <EmptyState icon="cart" title="Nothing new to add" message={week ? 'This week’s meals are already on your list.' : 'This recipe has no ingredients yet.'} action={{ label: 'Close', onPress: close }} />
      ) : (
        <View style={{ gap: 8 }} testID="add-to-list-rows">
          <View style={styles.hintRow}>
            <Text style={[type.footnote, styles.mute, { flex: 1 }]} testID="add-to-list-hint">
              Things you have at home are unticked.
            </Text>
            <PressableScale onPress={() => setAll(!allOn)} hitSlop={10} accessibilityRole="button" accessibilityLabel={allOn ? 'Untick everything' : 'Tick everything'}>
              <Text style={styles.all}>{allOn ? 'Untick all' : 'Tick all'}</Text>
            </PressableScale>
          </View>
          {groups.map((g) => (
            <View key={g.recipe.id}>
              {week && (
                <Text style={[type.s, { marginTop: 8 }]} accessibilityRole="header">
                  {g.recipe.title}
                </Text>
              )}
              {g.rows.map((r, index) => row(g, r, index))}
            </View>
          ))}
        </View>
      )}
    </FitSheet>
  );
}

const styles = StyleSheet.create({
  top: { paddingBottom: 8, paddingHorizontal: 16, backgroundColor: color.paper },
  handle: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, marginBottom: 8, backgroundColor: color.line },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { flex: 1 },
  side: { width: 44, height: 44, borderRadius: 22, backgroundColor: color.fill, alignItems: 'center', justifyContent: 'center' },
  subtitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  thumb: { width: 22, height: 22 },
  subtitle: { color: color.ink2, flexShrink: 1 },
  content: { paddingHorizontal: 16, paddingTop: 4 },
  footer: { paddingHorizontal: 16 },
  hintRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 32 },
  all: { fontSize: 15, fontWeight: '600', color: color.ink, textDecorationLine: 'underline' },
  mute: { color: color.ink2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: color.line },
  circle: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: '#CFCBC2', alignItems: 'center', justifyContent: 'center' },
  circleOn: { backgroundColor: color.basil, borderColor: color.basil },
});
