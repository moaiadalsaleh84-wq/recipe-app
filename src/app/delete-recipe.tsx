import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet } from 'react-native';
import { FitSheet } from '../components/FitSheet';
import { Text } from '../components/Text';
import { Button } from '../components/ui';
import { useToast } from '../components/ui/Toast';
import { useStore } from '../state/store';
import { useTheme } from '../theme';
import { shortName } from '../lib/text';

/** "Delete this recipe?" (a native iOS sheet from a recipe you wrote or imported). */
export default function DeleteRecipe() {
  const t = useTheme();
  const toast = useToast();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getRecipe, deleteRecipe } = useStore();
  const recipe = getRecipe(id);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  if (!recipe) return null;
  const onDelete = () => {
    deleteRecipe(recipe.id);
    // Closes this sheet and the recipe page it was opened from.
    router.dismissTo('/');
    toast({ message: `Deleted ${shortName(recipe.title)}`, icon: 'trash', tone: 'info' });
  };
  return (
    <FitSheet contentStyle={styles.body} testID="delete-sheet">
      <Text style={[t.type.title2, { color: t.c.ink }]} accessibilityRole="header">{`Delete ${recipe.title}?`}</Text>
      <Text style={[t.type.body, { color: t.c.ink }]}>This deletes the recipe everywhere: every cookbook, your favorites and your plan. This can’t be undone. To only take it out of one cookbook, choose “Remove from this cookbook” instead.</Text>
      <Button label="Delete everywhere" kind="dark" onPress={onDelete} haptic="warning" testID="confirm-delete" />
      <Button label="Keep it" kind="plain" onPress={close} testID="keep-recipe" />
    </FitSheet>
  );
}

const styles = StyleSheet.create({
  body: { paddingTop: 32, gap: 16 },
});
