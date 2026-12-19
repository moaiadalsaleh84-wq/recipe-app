/**
 * Recipes: two columns with a search field and filters (All, TikTok, Instagram, Favorites, Cooked, then your own
 * cookbooks). All lists yours first, then the app's own. ＋ writes a new one. Gets its Brio look in step 8.
 */
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LayoutAnimationConfig } from 'react-native-reanimated';
import { TabScreen } from '../../components/TabScreen';
import { Text } from '../../components/Text';
import { SearchField } from '../../components/ui';
import { Chip } from '../../components/ui/Chip';
import { IconButton } from '../../components/ui/IconButton';
import { GRID_ASPECT, GridItem, RecipeCard, RecipeCardSkeleton } from '../../components/ui/RecipeCard';
import type { Recipe } from '../../data/mock';
import { useBackgroundImport } from '../../lib/importStatus';
import { useMyRecipes } from '../../lib/myRecipes';
import { usePrefetchPhotos } from '../../lib/prefetch';
import { showPaywall, useProGate } from '../../lib/pro';
import { recipeMatches, searchWords } from '../../lib/recipeSearch';
import { StagedList } from '../../lib/useRenderInStages';
import { useStore } from '../../state/store';
import { layout, useTheme } from '../../theme';

type Filter = 'all' | 'tiktok' | 'instagram' | 'favorites' | 'cooked' | `book:${string}`;

const EMPTY: Record<string, string> = {
  all: 'Nothing here yet. Your imported, saved and cooked recipes land here.',
  tiktok: 'Recipes you import from TikTok show up here.',
  instagram: 'Recipes you import from Instagram show up here.',
  favorites: 'Tap the heart on a recipe to keep it here.',
  cooked: 'Recipes you cook show up here.',
};

export default function YourRecipesScreen() {
  const t = useTheme();
  const { width, height } = useWindowDimensions();
  const { favorites, cookbooks, getRecipe, allRecipes } = useStore();
  const { canAddRecipe } = useProGate();
  const { mine, times, meta } = useMyRecipes();
  const importing = useBackgroundImport();
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const everything = useMemo(() => [...new Map([...mine, ...allRecipes].map((r) => [r.id, r])).values()], [mine, allRecipes]);
  usePrefetchPhotos(everything);

  // A cookbook that was just deleted: back to All.
  const book = filter.startsWith('book:') ? cookbooks.find((c) => `book:${c.id}` === filter) : undefined;
  const active: Filter = filter.startsWith('book:') && !book ? 'all' : filter;
  const listed = book
    ? book.recipeIds.map((id) => getRecipe(id)).filter((r): r is Recipe => !!r)
    : active === 'all'
      ? everything
      : mine.filter((r) => (active === 'favorites' ? favorites.includes(r.id) : active === 'cooked' ? times.has(r.id) : r.source === active));
  const words = searchWords(q);
  const shown = words.length ? listed.filter((r) => recipeMatches(r, words)) : listed;

  const chips: { id: Filter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'tiktok', label: 'TikTok' },
    { id: 'instagram', label: 'Instagram' },
    { id: 'favorites', label: 'Favorites' },
    { id: 'cooked', label: 'Cooked' },
    ...cookbooks.map((c) => ({ id: `book:${c.id}` as Filter, label: c.name })),
  ];
  const col = Math.floor((Math.min(width, 700) - layout.screen * 2 - layout.gap) / 2);

  return (
    <TabScreen
      title="Recipes"
      scrollToTopTab="recipes"
      right={<IconButton icon="plus" label="Write your own recipe" onPress={() => (canAddRecipe ? router.push('/recipe/new') : showPaywall('recipes'))} testID="home-write" />}
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
    >
      <SearchField value={q} onChangeText={setQ} placeholder="Search your recipes" testID="home-search" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.chipScroll} contentContainerStyle={styles.chips}>
        {chips.map((c) => (
          <Chip key={c.id} label={c.label} selected={active === c.id} onPress={() => setFilter(c.id)} testID={`home-chip-${c.id}`} />
        ))}
      </ScrollView>
      {/* While you search the page keeps its height, so the field doesn't jump as results drop out. */}
      <View style={{ minHeight: height * 0.5 }}>
        {shown.length === 0 && !importing ? (
          <Text style={[t.type.body, { color: t.c.ink2 }, t.noWidows.style]} {...t.noWidows.props} testID="home-none">
            {words.length ? `No recipe of yours matches “${q.trim()}”.` : book ? 'Nothing in this cookbook yet.' : EMPTY[active]}
          </Text>
        ) : (
          <LayoutAnimationConfig skipEntering skipExiting>
            <View style={styles.grid} testID="home-grid">
              {importing && active === 'all' && !words.length && <RecipeCardSkeleton width={col} label="Importing…" />}
              <StagedList
                items={shown}
                first={4}
                placeholder={(i) => <RecipeCardSkeleton key={`s${i}`} width={col} aspect={GRID_ASPECT} />}
                render={(r) => (
                  <GridItem key={r.id}>
                    <RecipeCard recipe={r} width={col} meta={meta(r)} heart={false} />
                  </GridItem>
                )}
              />
            </View>
          </LayoutAnimationConfig>
        )}
      </View>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  chipScroll: { marginTop: 16, marginBottom: 20, flexGrow: 0, marginHorizontal: -layout.screen },
  chips: { gap: 8, paddingHorizontal: layout.screen },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: layout.gap, rowGap: 24 },
});
