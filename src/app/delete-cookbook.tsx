import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet } from 'react-native';
import { FitSheet } from '../components/FitSheet';
import { Button } from '../components/brio';
import { Text } from '../components/Text';
import { useToast } from '../components/ui/Toast';
import { shortName } from '../lib/text';
import { useStore } from '../state/store';
import { color, type } from '../theme/brio';

/** Sheet: delete a cookbook. Its recipes are never deleted: they only leave the cookbook. */
export default function DeleteCookbook() {
  const toast = useToast();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { cookbooks, deleteCookbook } = useStore();
  const book = cookbooks.find((c) => c.id === id);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/recipes'));
  if (!book) return null;
  const n = book.recipeIds.length;
  const onDelete = () => {
    const gone = deleteCookbook(book.id);
    router.dismissTo('/recipes');
    if (gone) toast({ message: `Deleted ${shortName(gone.name, 14)}`, icon: 'trash', tone: 'info' });
  };
  return (
    <FitSheet contentStyle={styles.body} testID="delete-cookbook-sheet">
      <Text style={type.m} accessibilityRole="header">{`Delete ${book.name}?`}</Text>
      <Text style={type.body}>{n > 0 ? `Your ${n === 1 ? 'recipe stays' : `${n} recipes stay`} in your recipes. Only the cookbook goes.` : 'Only the cookbook goes. No recipes are deleted.'}</Text>
      <Button label="Delete cookbook" onPress={onDelete} testID="confirm-delete-cookbook" />
      <Button label="Keep it" kind="outline" onPress={close} testID="keep-cookbook" />
    </FitSheet>
  );
}

const styles = StyleSheet.create({
  body: { paddingTop: 32, gap: 16, backgroundColor: color.paper },
});
