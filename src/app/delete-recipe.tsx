import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet } from 'react-native';
import { Button } from '../components/brio';
import { FitSheet } from '../components/FitSheet';
import { Text } from '../components/Text';
import { useRemoveRecipe } from '../lib/useRemoveRecipe';
import { useStore } from '../state/store';
import { color, type } from '../theme/brio';

/** "Delete this recipe?" (a sheet for a recipe you wrote or imported). `from=page`: its page closes too. */
export default function DeleteRecipe() {
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const { getRecipe } = useStore();
  const remove = useRemoveRecipe();
  const recipe = getRecipe(id);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  if (!recipe) return null;
  const onDelete = () => {
    if (from !== 'page') close();
    else if (router.canDismiss()) router.dismiss(2);
    else router.replace('/');
    remove(recipe);
  };
  return (
    <FitSheet contentStyle={styles.body} testID="delete-sheet">
      <Text style={type.m} accessibilityRole="header">{`Delete ${recipe.title}?`}</Text>
      <Text style={[type.callout, styles.mute]}>It’s removed from your plans, List and cookbooks.</Text>
      <Button label="Delete" kind="danger" onPress={onDelete} testID="confirm-delete" />
      <Button label="Cancel" kind="outline" onPress={close} testID="keep-recipe" />
    </FitSheet>
  );
}

const styles = StyleSheet.create({
  body: { paddingTop: 32, gap: 16, backgroundColor: color.paper },
  mute: { color: color.ink2, marginTop: -8 },
});
