/**
 * A cookbook as its own page: a big title, its recipes in the same grid as Recipes, and "Add recipes".
 * The ⋯ menu renames or deletes the cookbook (its recipes always stay).
 */
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../components/brio';
import { RecipeTile } from '../../components/brio/RecipeTile';
import { useDust } from '../../lib/useDust';
import { Icon } from '../../components/Icon';
import { Menu } from '../../components/Menu';
import { Text } from '../../components/Text';
import { IconButton } from '../../components/ui/IconButton';
import { FAVORITES_ID, type Recipe } from '../../data/mock';
import { useMyRecipes } from '../../lib/myRecipes';
import { pushOnce } from '../../lib/pushOnce';
import { useStore } from '../../state/store';
import { color, type } from '../../theme/brio';

export default function CookbookScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { favorites, cookbooks, getRecipe } = useStore();
  const { times } = useMyRecipes();
  const dust = useDust();
  const [menu, setMenu] = useState(false);

  const isFavorites = id === FAVORITES_ID;
  const book = isFavorites ? { id: FAVORITES_ID, name: 'Favorites', recipeIds: favorites } : cookbooks.find((c) => c.id === id);
  const recipes = (book?.recipeIds ?? []).map((rid) => getRecipe(rid)).filter((r): r is Recipe => !!r);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/recipes'));

  if (!book) {
    return (
      <View style={[styles.page, { paddingTop: insets.top + 8, paddingHorizontal: 16 }]}>
        <IconButton icon="back" label="Back" onPress={goBack} />
        <Text style={[type.l, { marginTop: 24 }]}>This cookbook is gone</Text>
        <Text style={[type.body, styles.mute]}>It may have been deleted.</Text>
        <Button label="Back to recipes" onPress={() => router.dismissTo('/recipes')} style={{ marginTop: 20 }} />
      </View>
    );
  }

  const inner = Math.min(width, 700) - 32;
  const col = Math.floor((inner - 12) / 2);
  // The same grid as Recipes: each next one goes in the shorter column; every other pair starts with the tall one.
  const columns: { recipe: Recipe; tall: boolean }[][] = [[], []];
  const heights = [0, 0];
  recipes.forEach((recipe, i) => {
    const tall = i % 4 === 0 || i % 4 === 3;
    const c = heights[0] <= heights[1] ? 0 : 1;
    columns[c].push({ recipe, tall });
    heights[c] += (tall ? col / 0.78 : col) + 60;
  });
  const addRecipes = () => pushOnce({ pathname: '/cookbook-add', params: { id: book.id } });
  const count = `${recipes.length} ${recipes.length === 1 ? 'recipe' : 'recipes'}`;

  return (
    <View style={styles.page}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 32 }}>
        <View style={styles.side}>
          <View style={styles.bar}>
            <IconButton icon="back" label="Back" onPress={goBack} testID="cookbook-back" />
            {!isFavorites && <IconButton icon="more" label="More" onPress={() => setMenu(true)} testID="cookbook-more" />}
          </View>
          <Text style={[type.xl, styles.title]} accessibilityRole="header" testID="cookbook-title">
            {book.name}
          </Text>
          <Text style={[type.callout, styles.mute]}>{count}</Text>
          {!isFavorites && recipes.length > 0 && <Button label="Add recipes" small onPress={addRecipes} style={styles.add} testID="cookbook-add" />}
          {recipes.length === 0 ? (
            <View style={styles.empty} testID="cookbook-empty">
              <View style={styles.emptyCircle}>
                <Icon name="bookClosed" size={34} color={color.ink} />
              </View>
              <Text style={[type.l, styles.center]}>{isFavorites ? 'No favorites yet' : 'Nothing in here yet'}</Text>
              <Text style={[type.body, styles.mute, styles.center]}>{isFavorites ? 'Tap the heart on a recipe to keep it here.' : 'Pick recipes you love and keep them together in this cookbook.'}</Text>
              {!isFavorites && <Button label="Add recipes" onPress={addRecipes} style={styles.emptyButton} testID="cookbook-add-empty" />}
            </View>
          ) : (
            <View style={styles.grid} testID="cookbook-grid">
              {columns.map((list, c) => (
                <View key={c} style={{ width: col, gap: 16 }}>
                  {list.map(({ recipe, tall }) => (
                    <RecipeTile key={recipe.id} recipe={recipe} width={col} tall={tall} times={times.get(recipe.id) ?? 0} bookId={isFavorites ? undefined : book.id} dust={dust.info(recipe)} meta={dust.info(recipe)?.label ?? (times.get(recipe.id) ? undefined : recipe.difficulty)} />
                  ))}
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
      <Menu
        visible={menu}
        onClose={() => setMenu(false)}
        label={`${book.name} options`}
        top={insets.top > 0 ? 56 : 64}
        rows={[
          { label: 'Rename cookbook', icon: 'edit', onPress: () => (setMenu(false), pushOnce({ pathname: '/cookbook-edit', params: { id: book.id } })) },
          { label: 'Delete cookbook', hint: 'Your recipes stay', icon: 'trash', danger: true, onPress: () => (setMenu(false), pushOnce({ pathname: '/delete-cookbook', params: { id: book.id } })) },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.paper },
  side: { width: '100%', maxWidth: 732, alignSelf: 'center', paddingHorizontal: 16 },
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { marginTop: 14 },
  mute: { color: color.ink2 },
  center: { textAlign: 'center' },
  add: { alignSelf: 'flex-start', marginTop: 14 },
  grid: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 20 },
  empty: { alignItems: 'center', gap: 10, marginTop: 56, paddingHorizontal: 12 },
  emptyCircle: { width: 96, height: 96, borderRadius: 48, backgroundColor: color.butter, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  emptyButton: { alignSelf: 'stretch', marginTop: 14 },
});
