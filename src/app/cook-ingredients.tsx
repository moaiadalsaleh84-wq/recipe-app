import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { View } from 'react-native';
import { FitSheet, useTooTall } from '../components/FitSheet';
import { PageHeader } from '../components/PageHeader';
import { Text } from '../components/Text';
import { CheckRow } from '../components/ui/Checkbox';
import { Divider, IngredientHeading } from '../components/night';
import { ingredientSections, sectionTiles } from '../lib/ingredientSections';
import { amountFor, ingredientLabel } from '../lib/scale';
import { preloadSounds } from '../lib/sounds';
import { toggleGathered, useGathered } from '../state/cookSession';
import { useStore } from '../state/store';
import { useTheme } from '../theme';

/**
 * Cook mode's "All ingredients" sheet (a native iOS sheet): every ingredient at the cook's servings,
 * ticked off as it's set out. The ticks are the same as Get ready's (state/cookSession).
 */
export default function CookIngredients() {
  const t = useTheme();
  // Ready before the first tap.
  useEffect(() => preloadSounds(), []);
  const params = useLocalSearchParams<{ id: string; servings?: string }>();
  const { getRecipe, units } = useStore();
  const recipe = getRecipe(params.id);
  const gathered = useGathered(params.id);
  const tiles = useMemo(() => (recipe ? sectionTiles(recipe.ingredients, recipe.stepMeta).flatMap((p) => p.tiles) : []), [recipe]);
  // A line of the recipe ticks the tile it was merged into (salt twice in the glaze).
  const tileOf = useMemo(() => Object.fromEntries(tiles.flatMap((g) => g.lines.map((l) => [l, g.key]))), [tiles]);
  const tall = useTooTall(recipe?.ingredients.length ?? 0, 61, 130);
  if (!recipe) return null;
  const servings = Number(params.servings) || recipe.servings || 1;
  const keys = tiles.map((g) => g.key);

  return (
    <FitSheet header={<PageHeader title="Ingredients" mode="cancel" cancelLabel="Done" inSheet />} tall={tall} testID="cook-ingredients">
          <Text style={[t.type.callout, { color: t.c.ink2, marginBottom: 8 }]}>
            For {servings} {servings === 1 ? 'person' : 'people'}
          </Text>
          {ingredientSections(recipe.ingredients, recipe.stepMeta).map((part) => (
          <View key={part.title ?? ''}>
          {part.title && <IngredientHeading>{part.title}</IngredientHeading>}
          {part.rows.map(({ item: ing, index: i }, n) => {
            const key = tileOf[`${ing.id}-${i}`] ?? `${ing.id}-${i}`;
            const shown = amountFor(ing, servings, recipe.servings, units);
            return (
              <View key={`${ing.id}-${i}`}>
                {n > 0 && <Divider />}
                <CheckRow checked={!!gathered[key]} title={ingredientLabel(ing.name, shown)} right={shown.text || undefined} amountTop detail={ing.note || undefined} accessibilityLabel={`${shown.text} ${ingredientLabel(ing.name, shown)}`.trim()} onPress={() => toggleGathered(recipe.id, key, keys)} haptic={null} />
              </View>
            );
          })}
          </View>
          ))}
    </FitSheet>
  );
}
