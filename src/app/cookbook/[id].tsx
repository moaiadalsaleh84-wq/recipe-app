import { IconButton } from '../../components/ui/IconButton';
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeOut, LinearTransition } from 'react-native-reanimated';
import { PageHeader } from '../../components/PageHeader';
import { RecipeRow } from '../../components/RecipeRow';
import { useToast } from '../../components/ui/Toast';
import { EmptyState, Section, Separator } from '../../components/ui';
import { FAVORITES_ID, type Recipe } from '../../data/mock';
import { haptics } from '../../lib/haptics';
import { useStore } from '../../state/store';
import { layout, useTheme } from '../../theme';
import { shortName } from '../../lib/text';

export default function CookbookScreen() {
  const t = useTheme();
  const toast = useToast();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { favorites, cookbooks, getRecipe, toggleInCookbook, deleteCookbook } = useStore();

  const isFavorites = id === FAVORITES_ID;
  const book = isFavorites ? { id: FAVORITES_ID, name: 'Favorites', recipeIds: favorites } : cookbooks.find((c) => c.id === id);
  const recipes = (book?.recipeIds ?? []).map((rid) => getRecipe(rid)).filter((r): r is Recipe => !!r);

  if (!book) {
    return (
      <View style={{ flex: 1, backgroundColor: t.c.bg }}>
        <PageHeader title="Cookbook" />
        <EmptyState icon="book" title="This cookbook is gone" message="It may have been deleted." action={{ label: 'Back to recipes', onPress: () => router.dismissTo('/') }} />
      </View>
    );
  }

  const remove = (r: Recipe) => {
    toggleInCookbook(book.id, r.id);
    haptics.tap();
    toast({
      message: isFavorites ? 'Removed from Favorites' : 'Removed from cookbook',
      tone: 'info',
      icon: 'book',
    });
  };

  const actions = isFavorites ? null : (
    <>
      <IconButton plain icon="edit" label={`Rename ${book.name}`} iconSize={18} onPress={() => router.push({ pathname: '/cookbook-edit', params: { id: book.id } })} />
      <IconButton plain
        icon="trash"
        label={`Delete ${book.name}`}
        color={t.c.danger}
        iconSize={18}
        onPress={() => {
          const removed = deleteCookbook(book.id);
          haptics.warning();
          router.back();
          if (removed) toast({ message: `Deleted ${shortName(removed.name, 14)}`, icon: 'trash', tone: 'info' });
        }}
      />
    </>
  );

  return (
    <View style={{ flex: 1, backgroundColor: t.c.bg }}>
      <PageHeader title={book.name} subtitle={`${recipes.length} ${recipes.length === 1 ? 'recipe' : 'recipes'}`} right={actions} />
      <ScrollView contentContainerStyle={styles.content}>
        {recipes.length === 0 ? (
          <EmptyState
            icon="book"
            fox
            title={isFavorites ? 'No favorites yet' : 'Nothing in here yet'}
            message={isFavorites ? 'Tap the heart on a recipe to save it here.' : 'Open a recipe, tap ⋯ and save it here.'}
            action={{ label: 'Browse recipes', icon: 'book', onPress: () => router.dismissTo('/') }}
          />
        ) : (
          <Section>
            {recipes.map((r, i) => (
              <Animated.View key={r.id} layout={recipes.length <= 20 ? LinearTransition.duration(220) : undefined} exiting={FadeOut.duration(160)}>
                {i > 0 && <Separator inset={84} />}
                <RecipeRow
                  recipe={r}
                  trailing={
                    <IconButton plain
                      icon={isFavorites ? 'heartFill' : 'close'}
                      label={`Remove ${r.title} from ${book.name}`}
                      color={isFavorites ? t.c.ink : t.c.ink2}
                      iconSize={isFavorites ? 20 : 15}
                      onPress={() => remove(r)}
                    />
                  }
                />
              </Animated.View>
            ))}
          </Section>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: layout.screen, paddingBottom: 80, width: '100%', maxWidth: 700, alignSelf: 'center' },
});
