/**
 * "Your recipes" on Home: a row to swipe through (everything you imported or wrote, your favorites and what
 * you've cooked). "See all" opens them in a grid with a search field and filters (app/your-recipes).
 */
import { ScrollView, StyleSheet, View } from 'react-native';
import { useBackgroundImport } from '../../lib/importStatus';
import { useMyRecipes } from '../../lib/myRecipes';
import { usePrefetchPhotos } from '../../lib/prefetch';
import { pushOnce } from '../../lib/pushOnce';
import { layout, useTheme } from '../../theme';
import { Text } from '../Text';
import { SectionHeader } from '../ui';
import { RecipeCard, RecipeCardSkeleton } from '../ui/RecipeCard';

const CARD = 150;
const MOST = 10;

export function YourRecipes() {
  const t = useTheme();
  const { mine, meta } = useMyRecipes();
  // An import still running after "Keep browsing": a shimmering tile until it's in.
  const importing = useBackgroundImport();
  usePrefetchPhotos(mine);
  return (
    <View testID="your-recipes">
      <SectionHeader title="Your recipes" action={mine.length > 0 ? { label: 'See all', onPress: () => pushOnce('/your-recipes') } : undefined} />
      {mine.length === 0 && !importing ? (
        <Text style={[t.type.callout, { color: t.c.ink2 }, t.noWidows.style]} {...t.noWidows.props} testID="home-none">
          The ones you import, save or cook land here.
        </Text>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rail} contentContainerStyle={styles.railIn} testID="home-rail">
          {importing && <RecipeCardSkeleton width={CARD} label="Importing…" />}
          {mine.slice(0, MOST).map((r) => (
            <RecipeCard key={r.id} recipe={r} width={CARD} meta={meta(r)} heart={false} />
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  rail: { marginHorizontal: -layout.screen },
  railIn: { gap: layout.gap, paddingHorizontal: layout.screen },
});
