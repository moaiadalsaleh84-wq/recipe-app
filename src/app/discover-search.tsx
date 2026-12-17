/**
 * Search in Discover, on its own page: what you searched before, popular searches and categories to start
 * from, and results as you type (the app's recipes and the ones creators made).
 */
import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Keyboard, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { creatorReel } from '../components/discover/Reel';
import { cardFits, recipeFits } from '../components/discover/DiscoverGrid';
import { useOpenDiscover } from '../components/DiscoverCard';
import { Icon } from '../components/Icon';
import { EmptyFox } from '../components/mascot/EmptyFox';
import { openRecipe, RecipeRow } from '../components/RecipeRow';
import { Text } from '../components/Text';
import { Chip } from '../components/ui/Chip';
import { PressableScale } from '../components/ui/PressableScale';
import { cardMeta } from '../components/ui/RecipeCard';
import { discoverList, type DiscoverCardData } from '../lib/discoverApi';
import { addRecentSearch, removeRecentSearch, useRecentSearches } from '../lib/recentSearches';
import { POPULAR_SEARCHES, recipeMatches, searchWords } from '../lib/recipeSearch';
import { cardIsCheap, isCheap } from '../lib/reels';
import { duration } from '../lib/text';
import { useStore } from '../state/store';
import { radii, roles, typography } from '../theme';

type CategoryId = 'quick' | 'protein' | 'cheap' | 'comfort' | 'veg';
const CATEGORIES: { id: CategoryId; label: string }[] = [
  { id: 'quick', label: 'Quick' },
  { id: 'protein', label: 'High protein' },
  { id: 'cheap', label: 'Cheap' },
  { id: 'comfort', label: 'Comfort' },
  { id: 'veg', label: 'Vegetarian' },
];

export default function DiscoverSearch() {
  const insets = useSafeAreaInsets();
  const { allRecipes } = useStore();
  const openCard = useOpenDiscover();
  const recent = useRecentSearches();
  const [q, setQ] = useState('');
  const [category, setCategory] = useState<CategoryId | null>(null);
  const [published, setPublished] = useState<{ q: string; items: DiscoverCardData[] } | null>(null);

  // What creators made: asked after a short pause in typing. Your own app's recipes show right away.
  const asked = q.trim();
  useEffect(() => {
    let alive = true;
    const id = setTimeout(
      () =>
        void discoverList({ q: asked || undefined }).then((res) => {
          if (alive) setPublished({ q: asked, items: res.ok ? res.items : [] });
        }),
      asked ? 250 : 0,
    );
    return () => {
      alive = false;
      clearTimeout(id);
    };
  }, [asked]);

  const started = !!asked || !!category;
  const own = useMemo(() => {
    const words = searchWords(q);
    return allRecipes.filter((r) => !r.custom && (!category || (category === 'cheap' ? isCheap(r) : recipeFits(r, category))) && recipeMatches(r, words));
  }, [allRecipes, q, category]);
  const cards = (published?.q === asked ? published.items : []).filter((c) => !category || (category === 'cheap' ? cardIsCheap(c) : cardFits(c, category)));
  const results = [
    ...cards.map((c) => ({ key: `card-${c.id}`, recipe: creatorReel(c).recipe, subtitle: [c.creatorHandle, c.minutes ? duration(c.minutes) : null].filter(Boolean).join(' · '), card: c })),
    ...own.map((r) => ({ key: r.id, recipe: r, subtitle: cardMeta(r), card: undefined })),
  ];
  const nothing = started && !own.length && !cards.length && published?.q === asked;

  const close = () => (router.canGoBack() ? router.back() : router.replace('/explore'));
  const search = (text: string) => {
    setQ(text);
    addRecentSearch(text);
    Keyboard.dismiss();
  };
  const remember = () => addRecentSearch(q);

  return (
    <View style={[styles.page, { paddingTop: Math.max(insets.top, 12) + 4 }]} testID="discover-search">
      <View style={styles.top}>
        <View style={styles.field}>
          <Icon name="search" size={20} color={roles.inkSoft} />
          <TextInput
            value={q}
            onChangeText={setQ}
            onSubmitEditing={remember}
            autoFocus
            placeholder="Dishes, ingredients, cuisines"
            placeholderTextColor={roles.inkSoft}
            returnKeyType="search"
            autoCorrect={false}
            maxFontSizeMultiplier={1.3}
            style={[typography.body, styles.input]}
            accessibilityLabel="Search recipes"
            testID="search-field"
          />
          {q ? (
            <PressableScale onPress={() => setQ('')} haptic="tap" style={styles.clear} accessibilityLabel="Clear" testID="search-clear">
              <Icon name="closeCircle" size={20} color={roles.inkFaint} />
            </PressableScale>
          ) : null}
        </View>
        <PressableScale onPress={close} haptic="tap" style={styles.cancel} accessibilityRole="button" accessibilityLabel="Cancel" testID="search-cancel">
          <Text style={[typography.headline, { color: roles.ink }]} maxFontSizeMultiplier={1.2}>
            Cancel
          </Text>
        </PressableScale>
      </View>

      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.chips}>
          {CATEGORIES.map((c) => (
            <Chip key={c.id} label={c.label} selected={category === c.id} onPress={() => setCategory((was) => (was === c.id ? null : c.id))} testID={`search-chip-${c.id}`} />
          ))}
        </ScrollView>
      </View>

      {started && !nothing ? (
        // One recycled list, so a long result scrolls as smoothly as a short one.
        <View style={{ flex: 1 }} testID="search-results">
          <FlashList
            data={results}
            keyExtractor={(r) => r.key}
            renderItem={({ item }) => (
              <RecipeRow
                recipe={item.recipe}
                thumb={72}
                subtitle={item.subtitle}
                onPress={() => {
                  remember();
                  if (item.card) void openCard(item.card);
                  else openRecipe(item.recipe.id);
                }}
              />
            )}
            contentInsetAdjustmentBehavior="never"
            automaticallyAdjustContentInsets={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={{ paddingTop: 10, paddingHorizontal: 8, paddingBottom: insets.bottom + 32 }}
          />
        </View>
      ) : (
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}>
        {!started ? (
          <>
            {recent.length > 0 && (
              <View style={styles.part} testID="search-recent">
                <Text style={[typography.title2, styles.head]} accessibilityRole="header">
                  Recent
                </Text>
                {recent.map((text) => (
                  <View key={text} style={styles.recent}>
                    <PressableScale onPress={() => search(text)} style={styles.recentMain} accessibilityRole="button" accessibilityLabel={`Search ${text} again`}>
                      <Icon name="clock" size={18} color={roles.inkSoft} />
                      <Text style={[typography.body, { color: roles.ink, flex: 1 }]} numberOfLines={1}>
                        {text}
                      </Text>
                    </PressableScale>
                    <PressableScale onPress={() => removeRecentSearch(text)} haptic="tap" style={styles.clear} accessibilityLabel={`Remove ${text} from recent searches`}>
                      <Icon name="close" size={14} color={roles.inkSoft} weight="bold" />
                    </PressableScale>
                  </View>
                ))}
              </View>
            )}
            <View style={styles.part} testID="search-popular">
              <Text style={[typography.title2, styles.head]} accessibilityRole="header">
                Popular
              </Text>
              <View style={styles.popular}>
                {POPULAR_SEARCHES.map((text) => (
                  <Chip key={text} label={text} toggle={false} onPress={() => search(text)} />
                ))}
              </View>
            </View>
          </>
        ) : nothing ? (
          <View style={styles.none} testID="search-none">
            <EmptyFox />
            <Text style={[typography.title1, { color: roles.ink, textAlign: 'center', marginTop: 20 }]}>No recipes found.</Text>
            <Text style={[typography.body, { color: roles.ink, textAlign: 'center', marginTop: 8 }]}>Try another word{category ? ', or turn off the filter' : ''}.</Text>
          </View>
        ) : null}
      </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: roles.bg },
  top: { flexDirection: 'row', alignItems: 'center', paddingLeft: 16 },
  field: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, paddingLeft: 14, borderRadius: radii.input, backgroundColor: roles.surfaceAlt, borderCurve: 'continuous' },
  input: { flex: 1, minWidth: 0, minHeight: 48, color: roles.ink, outlineStyle: 'none' } as never,
  clear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  cancel: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 14 },
  chips: { gap: 8, paddingHorizontal: 16, paddingVertical: 12 },
  part: { marginTop: 16, paddingHorizontal: 16 },
  head: { color: roles.ink, marginBottom: 8 },
  recent: { flexDirection: 'row', alignItems: 'center', marginRight: -12 },
  recentMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  popular: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  none: { alignItems: 'center', paddingHorizontal: 32, paddingTop: 48 },
});
