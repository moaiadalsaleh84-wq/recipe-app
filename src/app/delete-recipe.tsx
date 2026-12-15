import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';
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
    // Closes this sheet and the recipe page underneath it.
    router.dismissTo('/');
    toast({ message: `Deleted ${shortName(recipe.title)}`, icon: 'trash', tone: 'info' });
  };
  return (
    <View style={[styles.body, { backgroundColor: t.colors.groupedBackground }]} accessibilityLabel="Delete this recipe?">
      <Text style={[t.type.title2, { color: t.colors.label }]} accessibilityRole="header">{`Delete ${recipe.title}?`}</Text>
      <Text style={[t.type.body, { color: t.colors.secondaryLabel }]}>It leaves your Cookbook and your plan. This can’t be undone.</Text>
      <Button label="Delete recipe" color={t.c.danger} onPress={onDelete} haptic="warning" testID="confirm-delete" />
      <Button label="Keep it" variant="secondary" onPress={close} />
    </View>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, paddingHorizontal: 20, paddingTop: 28, gap: 14 },
});
