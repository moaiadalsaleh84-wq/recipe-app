import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { FitSheet } from '../components/FitSheet';
import { Plate } from '../components/brio';
import { PageHeader } from '../components/PageHeader';
import { Text } from '../components/Text';
import { Checkbox } from '../components/ui/Checkbox';
import { PressableScale } from '../components/ui/PressableScale';
import { recipePhotos } from '../data/recipePhotos';
import { useMyRecipes } from '../lib/myRecipes';
import { useStore } from '../state/store';
import { color, type } from '../theme/brio';

/** Sheet: pick recipes from yours to put in a cookbook. Each tap applies at once; Done closes. */
export default function CookbookAdd() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { cookbooks, allRecipes, toggleInCookbook } = useStore();
  const { mine } = useMyRecipes();
  const book = cookbooks.find((c) => c.id === id);
  // Yours first, then the app's, each once.
  const recipes = useMemo(() => [...new Map([...mine, ...allRecipes].map((r) => [r.id, r])).values()], [mine, allRecipes]);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/recipes'));
  if (!book) return null;
  return (
    <FitSheet
      tall
      testID="cookbook-add-sheet"
      contentStyle={styles.body}
      header={<PageHeader title="Add recipes" subtitle={book.name} mode="cancel" cancelLabel="Done" inSheet />}>
      {recipes.map((r) => {
        const inBook = book.recipeIds.includes(r.id);
        return (
          <PressableScale key={r.id} onPress={() => toggleInCookbook(book.id, r.id)} haptic="tap" accessibilityRole="checkbox" aria-checked={inBook} accessibilityLabel={r.title} style={styles.row} testID={`add-${r.id}`}>
            <Plate source={recipePhotos[r.id]?.square ?? (r.image || undefined)} name={r.title} size={44} />
            <View style={{ flex: 1 }}>
              <Text style={type.bodyBold} numberOfLines={1}>{r.title}</Text>
              <Text style={[type.footnote, { color: color.ink2 }]}>{`${r.minutes} min`}</Text>
            </View>
            <Checkbox checked={inBook} color={color.ink} />
          </PressableScale>
        );
      })}
      <Text style={[type.footnote, styles.end]} onPress={close}>Tap Done when you are finished.</Text>
    </FitSheet>
  );
}

const styles = StyleSheet.create({
  body: { paddingTop: 4, paddingHorizontal: 16, paddingBottom: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, borderBottomWidth: 1, borderBottomColor: color.line },
  end: { color: color.ink3, textAlign: 'center', marginTop: 14 },
});
