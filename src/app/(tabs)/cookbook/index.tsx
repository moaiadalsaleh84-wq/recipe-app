/**
 * Cookbook (redesign 18, 19): only your own recipes. Imported and written ones, your favorites,
 * and what you've cooked. The import card on top, then chips (All, Imported, Favorites, Cooked,
 * and your own cookbooks), then the grid: the photo with its source ("TIKTOK"), the title and
 * "45 min · Cooked 3×". The app's built-in recipes live in Explore.
 * Nothing yet: the fox naps by his pot until you save something tasty.
 */
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { FOX_SIZE, Mascot } from '../../../components/mascot/Fox';
import { TextButton } from '../../../components/night';
import { useTabBarHeight } from '../../../components/TabBar';
import { TabScreen } from '../../../components/TabScreen';
import { Text } from '../../../components/Text';
import type { Recipe } from '../../../data/mock';
import { useBackgroundImport } from '../../../lib/importStatus';
import { showPaywall, useProGate } from '../../../lib/pro';
import { useStore } from '../../../state/store';
import { night, useTheme } from '../../../theme';
import { usePrefetchPhotos } from '../../../lib/prefetch';
import { Button } from '../../../components/ui/Button';
import { Chip } from '../../../components/ui/Chip';
import { RecipeCard, RecipeCardSkeleton } from '../../../components/ui/RecipeCard';

type Filter = 'all' | 'imported' | 'favorites' | 'cooked' | `book:${string}`;

export default function CookbookScreen() {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const { customRecipes, favorites, cooked, cookbooks, getRecipe } = useStore();
  const { canImport, canAddRecipe } = useProGate();
  const tabBar = useTabBarHeight();
  // An import still running after "Keep browsing": a shimmering tile until it's in.
  const importing = useBackgroundImport();
  const [filter, setFilter] = useState<Filter>('all');

  // How many times each recipe was cooked.
  const times = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of cooked) m.set(c.recipeId, (m.get(c.recipeId) ?? 0) + 1);
    return m;
  }, [cooked]);

  // Yours: what you saved or wrote (newest first), then favorites, then anything you've cooked.
  const mine = useMemo(() => {
    const seen = new Set<string>();
    const out: Recipe[] = [];
    const add = (r: Recipe | undefined) => {
      if (r && !seen.has(r.id)) {
        seen.add(r.id);
        out.push(r);
      }
    };
    customRecipes.forEach(add);
    favorites.forEach((id) => add(getRecipe(id)));
    cooked.forEach((c) => add(getRecipe(c.recipeId)));
    return out;
  }, [customRecipes, favorites, cooked, getRecipe]);
  usePrefetchPhotos(mine);

  const lists: Record<string, Recipe[]> = {
    all: mine,
    imported: mine.filter((r) => r.origin === 'import'),
    favorites: mine.filter((r) => favorites.includes(r.id)),
    cooked: mine.filter((r) => times.has(r.id)),
  };
  const shown = filter.startsWith('book:') ? (cookbooks.find((c) => `book:${c.id}` === filter)?.recipeIds.map((id) => getRecipe(id)).filter((r): r is Recipe => !!r) ?? []) : lists[filter];
  const chips: { id: Filter; label: string; n: number }[] = [
    { id: 'all', label: 'All', n: lists.all.length },
    { id: 'imported', label: 'Imported', n: lists.imported.length },
    { id: 'favorites', label: 'Favorites', n: lists.favorites.length },
    { id: 'cooked', label: 'Cooked', n: lists.cooked.length },
    ...cookbooks.map((c) => ({ id: `book:${c.id}` as Filter, label: c.name, n: c.recipeIds.length })),
  ];

  const startImport = () => (canImport ? router.push('/import') : showPaywall('imports'));
  const col = Math.floor((Math.min(width, 700) - t.layout.screen * 2 - 12) / 2);
  const meta = (r: Recipe) => {
    const n = times.get(r.id) ?? 0;
    // Time · level, like every other card (and how often you made it).
    return n ? `${r.minutes} min · ${r.difficulty} · ${n}×` : `${r.minutes} min · ${r.difficulty}`;
  };

  if (mine.length === 0 && !importing) {
    return (
      <TabScreen title="Cookbook" scrollToTopTab="cookbook">
        <View style={styles.empty} testID="cookbook-empty">
          <Mascot pose="doze" size={FOX_SIZE.hero} shadow says="empty" />
          <Text style={[t.type.display, { color: t.colors.label, textAlign: 'center', marginTop: 20 }]}>Nothing here yet.</Text>
          <Text style={[t.type.body, { color: t.colors.secondaryLabel, textAlign: 'center', marginTop: 8 }, t.noWidows.style]} {...t.noWidows.props}>
            I’ll nap until you save something tasty. Any TikTok, Instagram or YouTube recipe works.
          </Text>
          <Button label="Import a recipe" onPress={startImport} style={{ alignSelf: 'stretch', marginTop: 26 }} testID="cookbook-import" />
          <TextButton label="Or browse Explore" onPress={() => router.navigate('/explore')} style={{ marginTop: 10 }} />
        </View>
      </TabScreen>
    );
  }

  return (
    <TabScreen
      title="Cookbook"
      scrollToTopTab="cookbook"
      overlay={
        // Import within thumb reach: bottom right, just above the tab bar (the only Import here).
        <Button label="Import a recipe" icon="plus" size="small" color={night.pink} onPress={startImport} accessibilityLabel="Import a recipe from TikTok, Instagram or YouTube" style={[styles.fab, { bottom: tabBar + 14 }]} faceStyle={{ paddingHorizontal: 18 }} testID="cookbook-fab" />
      }
    >
      {/* One Import (the button at the bottom right, in thumb reach); writing your own sits up here, where nothing covers it. */}
      <View style={styles.topRow}>
        <Text style={[t.type.subhead, { color: t.colors.secondaryLabel, flex: 1 }]} numberOfLines={1}>
          {`${mine.length} ${mine.length === 1 ? 'recipe' : 'recipes'}`}
        </Text>
        <TextButton label="Write a recipe yourself" small onPress={() => (canAddRecipe ? router.push('/recipe/new') : showPaywall('recipes'))} style={{ paddingHorizontal: 0 }} testID="cookbook-write" />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll} contentContainerStyle={styles.chips}>
        {/* Empty ones are left out (no "Imported 0"), except All and the one you're on. */}
        {chips.filter((c) => c.n > 0 || c.id === 'all' || c.id === filter).map((c) => (
          <Chip key={c.id} label={`${c.label} ${c.n}`} selected={filter === c.id} onPress={() => setFilter(c.id)} />
        ))}
      </ScrollView>

      {shown.length === 0 && !importing ? (
        <Text style={[t.type.body, { color: t.colors.secondaryLabel, textAlign: 'center', marginTop: 32 }]}>
          {filter === 'favorites' ? 'Tap the heart on a recipe to keep it here.' : filter === 'cooked' ? 'Recipes you cook show up here.' : filter === 'imported' ? 'Recipes you import show up here.' : 'Nothing in this cookbook yet.'}
        </Text>
      ) : (
        <View style={styles.grid} testID="cookbook-grid">
          {importing && (filter === 'all' || filter === 'imported') && <RecipeCardSkeleton width={col} aspect={0.89} label="Importing…" />}
          {shown.map((r) => (
            <RecipeCard key={r.id} recipe={r} width={col} aspect={0.89} meta={meta(r)} />
          ))}
        </View>
      )}
      {/* Room for the Import button, so the last tiles are never under it. */}
      <View style={{ height: 64 }} />
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: -6 },
  chipScroll: { marginTop: 8, marginHorizontal: -20 },
  chips: { gap: 10, paddingHorizontal: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, rowGap: 22, marginTop: 18 },
  fab: { position: 'absolute', right: 20 },
  empty: { alignItems: 'center', paddingTop: 40, paddingHorizontal: 4 },
});
