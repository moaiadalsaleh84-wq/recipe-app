import { useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { PageHeader } from '../components/PageHeader';
import { Text } from '../components/Text';
import { CheckRow } from '../components/ui/Checkbox';
import { Divider } from '../components/night';
import { mergeSameIngredients } from '../lib/groceries';
import { amountFor, ingredientLabel } from '../lib/scale';
import { toggleGathered, useGathered } from '../state/cookSession';
import { useStore } from '../state/store';
import { useTheme } from '../theme';

/**
 * Cook mode's "All ingredients" sheet (a native iOS sheet): every ingredient at the cook's servings,
 * ticked off as it's set out. The ticks are the same as Get ready's (state/cookSession).
 */
export default function CookIngredients() {
  const t = useTheme();
  const params = useLocalSearchParams<{ id: string; servings?: string }>();
  const { getRecipe, units } = useStore();
  const recipe = getRecipe(params.id);
  const gathered = useGathered(params.id);
  const tiles = useMemo(() => (recipe ? mergeSameIngredients(recipe.ingredients) : []), [recipe]);
  // A line of the recipe ticks the tile it was merged into (salt for the chicken + salt for the flour).
  const tileOf = useMemo(() => Object.fromEntries(tiles.flatMap((g) => g.lines.map((l) => [l, g.key]))), [tiles]);
  if (!recipe) return null;
  const servings = Number(params.servings) || recipe.servings || 1;
  const keys = tiles.map((g) => g.key);

  return (
    <View style={{ flex: 1, backgroundColor: t.colors.groupedBackground }}>
      <PageHeader title="Ingredients" mode="cancel" cancelLabel="Done" inSheet />
      {/* A bare ScrollView in a form sheet can lay out 0pt tall on iOS: this box gives it a height. */}
      <View style={styles.listBox}>
        <ScrollView contentContainerStyle={styles.content} testID="cook-ingredients">
          <Text style={[t.type.subhead, { color: t.colors.secondaryLabel, marginBottom: 8 }]}>
            For {servings} {servings === 1 ? 'person' : 'people'}
          </Text>
          {recipe.ingredients.map((ing, i) => {
            const key = tileOf[`${ing.id}-${i}`] ?? `${ing.id}-${i}`;
            const shown = amountFor(ing, servings, recipe.servings, units);
            return (
              <View key={`${ing.id}-${i}`}>
                {i > 0 && <Divider />}
                <CheckRow checked={!!gathered[key]} title={ingredientLabel(ing.name, shown)} right={shown.text || undefined} amountTop detail={ing.note || undefined} accessibilityLabel={`${shown.text} ${ingredientLabel(ing.name, shown)}`.trim()} onPress={() => toggleGathered(recipe.id, key, keys)} haptic={null} />
              </View>
            );
          })}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  listBox: { flex: 1, overflow: 'hidden' },
  content: { paddingHorizontal: 20, paddingBottom: 32 },
});
