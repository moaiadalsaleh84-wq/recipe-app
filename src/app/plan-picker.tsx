import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlashList, type ListRenderItem } from '@shopify/flash-list';
import { PixelRatio, StyleSheet, View } from 'react-native';
import { Text } from '../components/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableScale } from '../components/ui/PressableScale';
import { RecipeRow } from '../components/RecipeRow';
import { Fox } from '../components/mascot/Fox';
import { useToast } from '../components/ui/Toast';
import { SearchField, Separator, TextButton } from '../components/ui';
import { meals, type Meal, type Recipe } from '../data/mock';
import { isIOS } from '../navigation/screenOptions';
import { useStore } from '../state/store';
import { useTheme } from '../theme';
import { TextButton as NightTextButton } from '../components/night';
import { weekDaysFor } from '../lib/week';
import { Button } from '../components/ui/Button';

/** Sheet for choosing a recipe for one meal slot. */
export default function PlanPicker() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { setMeal, allRecipes } = useStore();
  const params = useLocalSearchParams<{ day: string; meal: string }>();
  const day = Math.min(6, Math.max(0, Number(params.day) || 0));
  const meal: Meal = meals.includes(params.meal as Meal) ? (params.meal as Meal) : 'Dinner';
  const [query, setQuery] = useState('');
  const [otherOpen, setOtherOpen] = useState(false);

  const q = query.trim().toLowerCase();
  const matches = allRecipes.filter((r) => !q || r.title.toLowerCase().includes(q));
  const suggested = matches.filter((r) => r.category === meal);
  const others = matches.filter((r) => r.category !== meal);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/plan'));

  const choose = (r: Recipe) => {
    setMeal(day, meal, r.id);
    close();
    toast({ message: `${r.title} added to ${weekDaysFor()[day].long}`, icon: 'calendar' });
  };

  // One recycled list (FlashList): a title row, then that group's recipes.
  const items = useMemo<Item[]>(() => {
    const group = (title: string, list: Recipe[]): Item[] => (list.length ? [{ kind: 'title', key: `t-${title}`, title }, ...list.map((r, i) => ({ kind: 'row' as const, key: r.id, recipe: r, first: i === 0, last: i === list.length - 1 }))] : []);
    return [...group(`Good for ${meal.toLowerCase()}`, suggested), ...group(suggested.length ? 'Other recipes' : 'All recipes', others)];
  }, [meal, suggested, others]);
  // Exact at the default text size; with larger text, rows grow and the list measures them itself.
  const fixedSizes = PixelRatio.getFontScale() <= 1;
  const renderItem: ListRenderItem<Item> = ({ item }) =>
    item.kind === 'title' ? (
      <View style={[styles.title, fixedSizes && { height: TITLE_H }]}>
        <Text style={[t.type.title2, { color: t.colors.label }]} numberOfLines={1}>
          {item.title}
        </Text>
      </View>
    ) : (
      <View style={[styles.cell, { backgroundColor: t.colors.cell, borderColor: t.colors.border }, item.first && styles.cellFirst, item.last && styles.cellLast, fixedSizes && { height: ROW_H }]}>
        {!item.first && <Separator inset={84} />}
        <RecipeRow recipe={item.recipe} onPress={() => choose(item.recipe)} accessibilityHint={`Adds it to ${meal.toLowerCase()} on ${weekDaysFor()[day].long}`} />
      </View>
    );

  return (
    <View style={{ flex: 1, backgroundColor: t.colors.groupedBackground }}>
      {/* Opaque and above the list, so a title row can never slide under Cancel or the heading. */}
      <View style={[styles.header, { paddingTop: isIOS ? 18 : insets.top + 8, borderBottomColor: t.colors.separator, backgroundColor: t.colors.groupedBackground }]}>
        <PressableScale onPress={close} style={styles.cancel} accessibilityLabel="Cancel">
          <Text style={[t.type.body, { color: t.colors.tint }]}>Cancel</Text>
        </PressableScale>
        <View style={styles.titleWrap} pointerEvents="none">
          <Text style={[t.type.headline, { color: t.colors.label }]} accessibilityRole="header">
            Add {meal}
          </Text>
          <Text style={[t.type.caption1, { color: t.colors.secondaryLabel }]}>{weekDaysFor()[day].full}</Text>
        </View>
        <View style={styles.cancel} />
      </View>

      <View style={styles.search}>
        <SearchField value={query} onChangeText={setQuery} placeholder="Search recipes" />
      </View>
      {/* FlashList: recycles rows, so even a long list scrolls at full frame rate. */}
      <View style={{ flex: 1, overflow: 'hidden' }}>
      <FlashList
        data={items}
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustContentInsets={false}
        renderItem={renderItem}
        keyExtractor={(it) => it.key}
        getItemType={(it) => it.kind}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 24 }}
        // Plan is about dinners; breakfast or lunch is one small step away, at the very bottom.
        ListFooterComponent={
          meal === 'Dinner' && !q ? (
            <View style={styles.other}>
              {otherOpen ? (
                <View style={styles.otherRow}>
                  {(['Breakfast', 'Lunch'] as const).map((m) => (
                    <Button key={m} kind="secondary" size="small" label={m} onPress={() => router.setParams({ meal: m })} style={{ flex: 1 }} testID={`picker-${m.toLowerCase()}`} />
                  ))}
                </View>
              ) : (
                <NightTextButton label="Other meal (breakfast / lunch)" onPress={() => setOtherOpen(true)} testID="picker-other-meal" />
              )}
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          <View style={{ alignItems: 'center', gap: 8, marginTop: 24 }}>
            <Fox pose="oops" size={88} />
            <Text style={[t.type.body, { color: t.colors.secondaryLabel, textAlign: 'center' }]}>No recipes match “{query.trim()}”.</Text>
            {/* Never a dead end: one tap back to every recipe. */}
            <TextButton label="Clear search" onPress={() => setQuery('')} testID="picker-clear" />
          </View>
        }
      />
      </View>
    </View>
  );
}

type Item = { kind: 'title'; key: string; title: string } | { kind: 'row'; key: string; recipe: Recipe; first: boolean; last: boolean };
/** Fixed heights: a group title (with the space above it) and a recipe row (84 + its 2pt borders). */
const TITLE_H = 56;
const ROW_H = 86;

const styles = StyleSheet.create({
  search: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 4 },
  title: { justifyContent: 'flex-end', paddingBottom: 10, minHeight: TITLE_H },
  // The group's rows read as one card: side borders on every row, rounded top and bottom ends.
  cell: { borderLeftWidth: 2, borderRightWidth: 2, overflow: 'hidden', justifyContent: 'center' },
  cellFirst: { borderTopWidth: 2, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  cellLast: { borderBottomWidth: 2, borderBottomLeftRadius: 16, borderBottomRightRadius: 16 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth, zIndex: 2 },
  cancel: { minWidth: 72, minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  titleWrap: { flex: 1, alignItems: 'center' },
  other: { marginTop: 18, alignItems: 'stretch' },
  otherRow: { flexDirection: 'row', gap: 10 },
});
