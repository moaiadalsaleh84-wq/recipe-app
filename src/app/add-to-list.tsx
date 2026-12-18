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
import { PressableScale } from '../components/ui/PressableScale';
import { Text } from '../components/Text';
import { useToast } from '../components/ui/Toast';
import { EmptyState, Section, Separator } from '../components/ui';
import { meals } from '../data/mock';
import { rowsFor, weekId } from '../lib/groceries';
import { chosenFor, recipeGroups, startTicked, weekGroups, type AddGroup, type AddRow } from '../lib/addToList';
import { haptics } from '../lib/haptics';
import { amountFor } from '../lib/scale';
import { isIOS } from '../navigation/screenOptions';
import { useStore } from '../state/store';
import { layout, radii, useTheme } from '../theme';
import { Button } from '../components/ui/Button';
import { Checkbox } from '../components/ui/Checkbox';


export default function AddToList() {
  const t = useTheme();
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
        {index > 0 && <Separator inset={56} />}
        <PressableScale
          onPress={() => toggle(k)}
          haptic="tap"
          accessibilityRole="checkbox"
          aria-checked={on}
          accessibilityLabel={`${i.name}${shown.text ? `, ${shown.text}` : ''}`}
          style={styles.row}
        >
          <Checkbox checked={on} color={t.c.success} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[t.type.body, { color: on ? t.c.ink : t.c.ink2 }]}>{i.name}</Text>
          </View>
          {!!shown.text && <Text style={[t.type.callout, { color: t.c.ink2, fontVariant: ['tabular-nums'] }]}>{shown.text}</Text>}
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
      <View style={[styles.top, { paddingTop: isIOS ? 8 : insets.top + 8, borderBottomColor: t.c.hairline, backgroundColor: t.c.bg }]}>
        <View style={[styles.handle, { backgroundColor: t.c.hairline }]} />
        <View style={styles.header}>
          <PressableScale onPress={close} style={styles.side} accessibilityLabel="Cancel">
            <Text style={[t.type.body, { color: t.c.ink }]} numberOfLines={1}>
              Cancel
            </Text>
          </PressableScale>
          <Text style={[t.type.headline, styles.title, { color: t.c.ink }]} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
            Add to your list
          </Text>
          <View style={[styles.side, { alignItems: 'flex-end' }]}>
            {/* The same look as Cancel (it's a button, never grey like it's switched off). */}
            {total > 0 && (
              <PressableScale onPress={() => setAll(!allOn)} accessibilityLabel={allOn ? 'Untick everything' : 'Tick everything'} style={styles.sideBtn}>
                <Text style={[t.type.body, { color: t.c.ink }]} numberOfLines={1}>
                  {allOn ? 'None' : 'All'}
                </Text>
              </PressableScale>
            )}
          </View>
        </View>
        {!!subtitle && (
          <View style={styles.subtitleRow}>
            {/* One recipe: a small photo of it next to its name. */}
            {!week && groups[0] && <PhotoFrame recipe={groups[0].recipe} radius={radii.small} iconSize={12} square style={styles.thumb} testID="add-to-list-thumb" />}
            <Text style={[t.type.footnote, styles.subtitle, { color: t.c.ink2 }]} numberOfLines={1} testID="add-to-list-subtitle">
              {subtitle}
            </Text>
          </View>
        )}
      </View>
      }
      footerStyle={[styles.footer, { borderTopColor: t.c.hairline }]}
      footer={
        groups.length > 0 ? (
          <Button
            label={rows ? `Add ${rows} ${rows === 1 ? 'item' : 'items'}` : 'Pick what you need'}
            icon="cartAdd"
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
          {/* The hint, above the list. */}
          <Text style={[t.type.callout, styles.hint, { color: t.c.ink2 }]} testID="add-to-list-hint">
            Things you have at home are unticked.
          </Text>
          {groups.map((g) => (
            <Section key={g.recipe.id} title={week ? g.recipe.title : undefined}>
              {g.rows.map((r, index) => row(g, r, index))}
            </Section>
          ))}
        </View>
      )}
    </FitSheet>
  );
}

const styles = StyleSheet.create({
  top: { paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth, zIndex: 1 },
  handle: { alignSelf: 'center', width: 36, height: 5, borderRadius: radii.full, marginBottom: 8 },
  // Cancel and All/None get equal widths, so the title is truly centred and never runs into them.
  header: { flexDirection: 'row', alignItems: 'center', height: 44, paddingHorizontal: 8 },
  side: { width: 84, height: 44, justifyContent: 'center', paddingHorizontal: 8 },
  sideBtn: { height: 44, justifyContent: 'center' },
  title: { flex: 1, textAlign: 'center' },
  subtitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 24 },
  thumb: { width: 22, height: 22 },
  subtitle: { textAlign: 'center', flexShrink: 1 },
  content: { paddingHorizontal: layout.screen, paddingTop: 16 },
  footer: { borderTopWidth: StyleSheet.hairlineWidth },
  hint: { marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 52, paddingHorizontal: 16, paddingVertical: 8 },
});
