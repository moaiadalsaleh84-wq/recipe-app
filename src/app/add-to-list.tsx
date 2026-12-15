/**
 * "Add to your list": a sheet where you pick what to buy before anything goes on the shopping list.
 * Opened from a recipe's basket button (`?recipe=<id>&servings=<n>`) or from "Shop the week" on the
 * Plan tab (`?week=1`). What you have at home starts unticked, the rest ticked; change what you
 * need, then "Add 8 items". Nothing is added until you tap it.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomBar } from '../components/BottomBar';
import { PhotoFrame } from '../components/PhotoFrame';
import { PressableScale } from '../components/ui/PressableScale';
import { Text } from '../components/Text';
import { useToast } from '../components/ui/Toast';
import { EmptyState, Section, Separator } from '../components/ui';
import { meals, type Ingredient, type Recipe } from '../data/mock';
import { mergeSameIngredients, rowsFor, slotKey, weekId } from '../lib/groceries';
import { haptics } from '../lib/haptics';
import { isStaple, pantryHas } from '../lib/pantry';
import { amountFor } from '../lib/scale';
import { isIOS } from '../navigation/screenOptions';
import { useStore } from '../state/store';
import { useTheme, radii } from '../theme';
import { Button } from '../components/ui/Button';
import { Checkbox } from '../components/ui/Checkbox';

/** One row: an ingredient, with every line of the recipe it stands for (salt for the chicken + salt for the flour). */
type Row = { key: string; item: Ingredient; lines: Ingredient[] };
/** One recipe's part of the sheet: which recipe, how many servings, and its rows. */
type Group = { recipe: Recipe; servings: number; rows: Row[] };

/** The same rules as the grocery list: an ingredient listed twice is one row with the total. */
const rowsOf = (r: Recipe): Row[] => mergeSameIngredients(r.ingredients).map((m) => ({ key: `${r.id}|${m.key}`, item: m.item, lines: r.ingredients.filter((i, n) => m.lines.includes(`${i.id}-${n}`)) }));

export default function AddToList() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { getRecipe, plan, planAdded, pantry, units, addIngredients, addWeekToGroceries } = useStore();
  const params = useLocalSearchParams<{ recipe?: string; servings?: string; week?: string }>();
  const week = params.week === '1';

  // The recipes in this sheet: one recipe, or every planned meal not yet added this week.
  const groups = useMemo<Group[]>(() => {
    if (!week) {
      const r = params.recipe ? getRecipe(params.recipe) : undefined;
      return r ? [{ recipe: r, servings: Math.max(1, Number(params.servings) || r.servings), rows: rowsOf(r) }] : [];
    }
    const done = new Set(planAdded ?? []);
    const id = weekId();
    const out: Group[] = [];
    for (const [day, slots] of Object.entries(plan)) {
      for (const meal of meals) {
        const rid = slots?.[meal];
        if (!rid || done.has(slotKey(id, day, meal, rid))) continue;
        const r = getRecipe(rid);
        if (r && !out.some((g) => g.recipe.id === r.id)) out.push({ recipe: r, servings: r.servings, rows: rowsOf(r) });
      }
    }
    return out;
    // Worked out once when the sheet opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // What you have at home (your pantry, plus salt, pepper and water) starts unticked, so the count
  // matches the recipe page's "Add 4".
  const [ticked, setTicked] = useState<Set<string>>(() => new Set(groups.flatMap((g) => g.rows.filter((r) => !isStaple(r.item.name) && !pantryHas(pantry, r.item.name)).map((r) => r.key))));
  const total = groups.reduce((n, g) => n + g.rows.length, 0);
  const count = ticked.size;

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
  const chosen = useMemo(
    () => groups.map((g) => ({ recipeId: g.recipe.id, ingredients: g.rows.filter((r) => ticked.has(r.key)).flatMap((r) => r.lines), scale: week ? 1 : g.servings / g.recipe.servings })),
    [groups, ticked, week],
  );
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
    toast({ message: `Added ${rows} ${rows === 1 ? 'item' : 'items'} to your list`, icon: 'cart', action: { label: 'View', onPress: () => router.navigate('/groceries') } });
  };

  const row = (g: Group, { key: k, item: i }: Row, index: number) => {
    const on = ticked.has(k);
    const shown = amountFor(i, g.servings, g.recipe.servings, units);
    return (
      <View key={k}>
        {index > 0 && <Separator inset={56} />}
        <PressableScale
          onPress={() => toggle(k)}
          haptic="select"
          scaleTo={0.98}
          accessibilityRole="checkbox"
          aria-checked={on}
          accessibilityLabel={`${i.name}${shown.text ? `, ${shown.text}` : ''}`}
          style={styles.row}
        >
          <Checkbox checked={on} color={t.pop.leaf} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[t.type.body, { color: on ? t.colors.label : t.colors.secondaryLabel }]}>{i.name}</Text>
          </View>
          {!!shown.text && <Text style={[t.type.subhead, { color: t.colors.secondaryLabel, fontVariant: ['tabular-nums'] }]}>{shown.text}</Text>}
        </PressableScale>
      </View>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.colors.groupedBackground }}>
      {/* Our own grab handle (the system one floated over the header), then one 44pt row: Cancel,
          the title, All/None. The recipe name sits on its own muted line under it. */}
      <View style={[styles.top, { paddingTop: isIOS ? 8 : insets.top + 8, borderBottomColor: t.colors.separator, backgroundColor: t.colors.groupedBackground }]}>
        <View style={[styles.handle, { backgroundColor: t.colors.border }]} />
        <View style={styles.header}>
          <PressableScale onPress={close} style={styles.side} accessibilityLabel="Cancel">
            <Text style={[t.type.body, { color: t.colors.tint }]} numberOfLines={1}>
              Cancel
            </Text>
          </PressableScale>
          <Text style={[t.type.headline, styles.title, { color: t.colors.label }]} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
            Add to your list
          </Text>
          <View style={[styles.side, { alignItems: 'flex-end' }]}>
            {/* The same look as Cancel (it's a button, never grey like it's switched off). */}
            {total > 0 && (
              <PressableScale onPress={() => setAll(!allOn)} accessibilityLabel={allOn ? 'Untick everything' : 'Tick everything'} style={styles.sideBtn}>
                <Text style={[t.type.body, { color: t.colors.tint }]} numberOfLines={1}>
                  {allOn ? 'None' : 'All'}
                </Text>
              </PressableScale>
            )}
          </View>
        </View>
        {!!subtitle && (
          <View style={styles.subtitleRow}>
            {/* One recipe: a small photo of it next to its name. */}
            {!week && groups[0] && <PhotoFrame recipe={groups[0].recipe} radius={6} iconSize={12} square style={styles.thumb} testID="add-to-list-thumb" />}
            <Text style={[t.type.footnote, styles.subtitle, { color: t.colors.secondaryLabel }]} numberOfLines={1} testID="add-to-list-subtitle">
              {subtitle}
            </Text>
          </View>
        )}
      </View>

      {groups.length === 0 ? (
        <EmptyState icon="cart" fox="happy" title="Nothing new to add" message={week ? 'This week’s meals are already on your list.' : 'This recipe has no ingredients yet.'} action={{ label: 'Close', onPress: close }} />
      ) : (
        // The list in a flex: 1 box, the same as the Plan picker: on iOS a form sheet can lay a bare
        // ScrollView out 0pt tall, which left the sheet with a header and a button but no rows.
        <View style={styles.listBox} testID="add-to-list-rows">
        <ScrollView style={{ flex: 1 }} contentInsetAdjustmentBehavior="never" automaticallyAdjustContentInsets={false} contentContainerStyle={[styles.content, { paddingBottom: 24 }]}>
          {/* The hint, above the list. */}
          <Text style={[t.type.subhead, styles.hint, { color: t.colors.secondaryLabel }]} testID="add-to-list-hint">
            Things you have at home are unticked.
          </Text>
          {groups.map((g) => (
            <Section key={g.recipe.id} title={week ? g.recipe.title : undefined}>
              {g.rows.map((r, index) => row(g, r, index))}
            </Section>
          ))}
        </ScrollView>
        </View>
      )}

      {groups.length > 0 && (
        <BottomBar color={t.colors.groupedBackground} border>
          <Button
            label={rows ? `Add ${rows} ${rows === 1 ? 'item' : 'items'}` : 'Pick what you need'}
            icon="cartAdd"
            onPress={add}
            disabled={!count}
            style={{ flex: 1 }}
            testID="add-to-list-confirm"
          />
        </BottomBar>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth, zIndex: 1 },
  handle: { alignSelf: 'center', width: 36, height: 5, borderRadius: radii.chip, marginBottom: 6 },
  // Cancel and All/None get equal widths, so the title is truly centred and never runs into them.
  header: { flexDirection: 'row', alignItems: 'center', height: 44, paddingHorizontal: 8 },
  side: { width: 84, height: 44, justifyContent: 'center', paddingHorizontal: 8 },
  sideBtn: { height: 44, justifyContent: 'center' },
  title: { flex: 1, textAlign: 'center' },
  subtitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 24 },
  thumb: { width: 22, height: 22 },
  subtitle: { textAlign: 'center', flexShrink: 1 },
  listBox: { flex: 1, overflow: 'hidden' },
  content: { padding: 16, gap: 8 },
  hint: { marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 52, paddingHorizontal: 16, paddingVertical: 8 },
});
