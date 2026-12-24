/** Sheet from Settings: our recipes you hid, each with a way back. */
import { markOf } from '../lib/photoMark';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Button, Plate } from '../components/brio';
import { FitSheet } from '../components/FitSheet';
import { Text } from '../components/Text';
import { recipePhotos } from '../data/recipePhotos';
import { useStore } from '../state/store';
import { color, type } from '../theme/brio';

export default function HiddenRecipes() {
  const { hidden, getRecipe, showRecipe } = useStore();
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const list = hidden.flatMap((id) => getRecipe(id) ?? []);
  return (
    <FitSheet contentStyle={styles.body} testID="hidden-sheet">
      <Text style={type.m} accessibilityRole="header">Hidden recipes</Text>
      {list.map((r) => (
        <View key={r.id} style={styles.row}>
          <Plate source={recipePhotos[r.id]?.square ?? r.image} size={44} name={r.title} mark={markOf(r)} />
          <Text style={[type.callout, styles.name]} numberOfLines={2}>{r.title}</Text>
          <Button label="Show" kind="outline" small tight onPress={() => showRecipe(r.id)} testID={`show-${r.id}`} />
        </View>
      ))}
      {!list.length && <Text style={type.body}>Nothing is hidden.</Text>}
      <Button label="Done" onPress={close} />
    </FitSheet>
  );
}

const styles = StyleSheet.create({
  body: { paddingTop: 32, gap: 16, backgroundColor: color.paper },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { flex: 1, fontWeight: '600' },
});
