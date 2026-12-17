/**
 * "Your recipes" on Home (it replaced the Cookbook screen): everything you imported or wrote, your
 * favorites and what you've cooked, in two columns, with a search field and chips (All, TikTok,
 * Instagram, Favorites, Cooked, then your own cookbooks). The app's built-in recipes live in Discover.
 */
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { LayoutAnimationConfig } from 'react-native-reanimated';
import type { Recipe } from '../../data/mock';
import { useBackgroundImport } from '../../lib/importStatus';
import { usePrefetchPhotos } from '../../lib/prefetch';
import { recipeMatches, searchWords } from '../../lib/recipeSearch';
import { StagedList } from '../../lib/useRenderInStages';
import { useStore } from '../../state/store';
import { field, radii, useTheme } from '../../theme';
import { Icon } from '../Icon';
import { TextButton } from '../night';
import { Text } from '../Text';
import { Chip } from '../ui/Chip';
import { PressableScale } from '../ui/PressableScale';
import { GridItem, RecipeCard, RecipeCardSkeleton } from '../ui/RecipeCard';

type Filter = 'all' | 'tiktok' | 'instagram' | 'favorites' | 'cooked' | `book:${string}`;
const GAP = 12;
const ASPECT = 0.8;
/** The row of big photos. */
const RAIL = 216;
const RAIL_ASPECT = 0.78;
const RAIL_MAX = 10;

const EMPTY: Record<string, string> = {
  all: 'Nothing here yet. Your imported, saved and cooked recipes land here.',
  tiktok: 'Recipes you import from TikTok show up here.',
  instagram: 'Recipes you import from Instagram show up here.',
  favorites: 'Tap the heart on a recipe to keep it here.',
  cooked: 'Recipes you cook show up here.',
};

export function YourRecipes() {
  const t = useTheme();
  const { width, height } = useWindowDimensions();
  const { customRecipes, favorites, cooked, cookbooks, getRecipe } = useStore();
  // An import still running after "Keep browsing": a shimmering tile until it's in.
  const importing = useBackgroundImport();
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [focused, setFocused] = useState(false);
  // A row of big photos to swipe; "See all" opens it up into a grid with a search field.
  const [all, setAll] = useState(false);

  // How many times each recipe was cooked.
  const times = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of cooked) m.set(c.recipeId, (m.get(c.recipeId) ?? 0) + 1);
    return m;
  }, [cooked]);

  // Yours: what you saved or wrote (newest first), then favorites, then anything you've cooked.
  const mine = useMemo(() => {
    const out = new Map<string, Recipe>();
    const add = (r: Recipe | undefined) => {
      if (r && !out.has(r.id)) out.set(r.id, r);
    };
    customRecipes.forEach(add);
    favorites.forEach((id) => add(getRecipe(id)));
    cooked.forEach((c) => add(getRecipe(c.recipeId)));
    return [...out.values()];
  }, [customRecipes, favorites, cooked, getRecipe]);
  usePrefetchPhotos(mine);

  // A cookbook that was just deleted: back to All.
  const book = filter.startsWith('book:') ? cookbooks.find((c) => `book:${c.id}` === filter) : undefined;
  const active: Filter = filter.startsWith('book:') && !book ? 'all' : filter;
  const listed = book
    ? book.recipeIds.map((id) => getRecipe(id)).filter((r): r is Recipe => !!r)
    : mine.filter((r) => (active === 'all' ? true : active === 'favorites' ? favorites.includes(r.id) : active === 'cooked' ? times.has(r.id) : r.source === active));
  const words = searchWords(q);
  const shown = words.length ? listed.filter((r) => recipeMatches(r, words)) : listed;

  const chips: { id: Filter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'tiktok', label: 'TikTok' },
    { id: 'instagram', label: 'Instagram' },
    { id: 'favorites', label: 'Favorites' },
    { id: 'cooked', label: 'Cooked' },
    ...cookbooks.map((c) => ({ id: `book:${c.id}` as Filter, label: c.name })),
  ];
  const col = Math.floor((Math.min(width, 700) - t.layout.screen * 2 - GAP) / 2);
  // Time · level, like every other card (and how often you made it).
  const meta = (r: Recipe) => {
    const n = times.get(r.id) ?? 0;
    return [`${r.minutes} min`, r.difficulty, n ? `${n}×` : null].filter(Boolean).join(' · ');
  };
  const searching = focused || !!q;

  return (
    <View style={styles.section} testID="your-recipes">
      <View style={styles.head}>
        <Text style={[t.type.title2, { color: t.colors.label, flex: 1 }]} accessibilityRole="header">
          Your recipes
        </Text>
        {mine.length > 0 && <TextButton label={all ? 'Show less' : 'See all'} small color={t.colors.secondaryLabel} onPress={() => (setAll(!all), setQ(''))} style={{ paddingHorizontal: 0 }} testID="home-see-all" />}
      </View>

      {mine.length > 0 && (
        <>
          {all && <View style={[styles.search, { borderColor: searching ? t.night.pinkLine : 'transparent' }]}>
            <Icon name="search" size={20} color={t.colors.secondaryLabel} />
            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder="Search your recipes"
              placeholderTextColor={t.colors.secondaryLabel}
              returnKeyType="search"
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              maxFontSizeMultiplier={1.3}
              style={[t.type.input, styles.searchInput, { color: t.colors.label }]}
              accessibilityLabel="Search your recipes"
              testID="home-search"
            />
            {q ? (
              <PressableScale onPress={() => setQ('')} accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={12}>
                <Icon name="closeCircle" size={20} color={t.colors.tertiaryLabel} />
              </PressableScale>
            ) : null}
          </View>}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.chipScroll} contentContainerStyle={styles.chips}>
            {chips.map((c) => (
              <Chip key={c.id} plain label={c.label} selected={active === c.id} onPress={() => setFilter(c.id)} testID={`home-chip-${c.id}`} />
            ))}
          </ScrollView>
        </>
      )}

      {/* While you search the page keeps its height, so the field doesn't jump as results drop out. */}
      <View style={searching ? { minHeight: height * 0.6 } : undefined}>
        {shown.length === 0 && !importing ? (
          <Text style={[t.type.body, styles.none, { color: t.colors.secondaryLabel }, t.noWidows.style]} {...t.noWidows.props} testID="home-none">
            {words.length ? `No recipe of yours matches “${q.trim()}”.` : book ? 'Nothing in this cookbook yet.' : EMPTY[active]}
          </Text>
        ) : !all ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rail} contentContainerStyle={styles.railIn} testID="home-rail">
            {importing && active === 'all' && <RecipeCardSkeleton width={RAIL} aspect={RAIL_ASPECT} label="Importing…" />}
            {shown.slice(0, RAIL_MAX).map((r) => (
              <RecipeCard key={r.id} recipe={r} width={RAIL} aspect={RAIL_ASPECT} meta={meta(r)} heart={false} />
            ))}
          </ScrollView>
        ) : (
          <LayoutAnimationConfig skipEntering skipExiting>
          <View style={styles.grid} testID="home-grid">
            {importing && active === 'all' && !words.length && <RecipeCardSkeleton width={col} aspect={ASPECT} label="Importing…" />}
            <StagedList
              items={shown}
              first={4}
              placeholder={(i) => <RecipeCardSkeleton key={`s${i}`} width={col} aspect={ASPECT} />}
              render={(r) => (
                <GridItem key={r.id}>
                  <RecipeCard recipe={r} width={col} aspect={ASPECT} meta={meta(r)} heart={false} />
                </GridItem>
              )}
            />
          </View>
          </LayoutAnimationConfig>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 48 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  search: { ...field, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 16, borderRadius: radii.input, borderWidth: 1, borderCurve: 'continuous', marginTop: 12 },
  searchInput: { flex: 1, minWidth: 0, minHeight: 44, outlineStyle: 'none' } as never,
  chipScroll: { marginTop: 4, marginHorizontal: -20 },
  rail: { marginHorizontal: -20, marginTop: 10 },
  railIn: { gap: 14, paddingHorizontal: 20 },
  chips: { gap: 20, paddingHorizontal: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP, rowGap: 22, marginTop: 16 },
  none: { marginTop: 10 },
});
