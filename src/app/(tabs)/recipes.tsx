/**
 * Recipes (design 12): search, your cookbooks as shelves, filters, then two columns of photos. All lists yours
 * first, then the app's own. The small ＋ writes a new one.
 */
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View, useWindowDimensions, type ScrollViewInstance } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { fadeInReduced } from '../../motion';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Chip, Plate } from '../../components/brio';
import { EmptyState } from '../../components/brio/EmptyState';
import { RecipeTile } from '../../components/brio/RecipeTile';
import { Icon, type IconName } from '../../components/Icon';
import { Text } from '../../components/Text';
import { GRID_ASPECT, RecipeCardSkeleton } from '../../components/ui/RecipeCard';
import type { Cookbook, Recipe } from '../../data/mock';
import { Menu } from '../../components/Menu';
import { haptics } from '../../lib/haptics';
import { pushOnce } from '../../lib/pushOnce';
import { recipePhotos } from '../../data/recipePhotos';
import { onTabReselect, useTabBarSpace } from '../../navigation/tabs';
import { useBackgroundImport } from '../../lib/importStatus';
import { useMyRecipes } from '../../lib/myRecipes';
import { isStaple, pantryHas } from '../../lib/pantry';
import { usePrefetchPhotos } from '../../lib/prefetch';
import { showPaywall, useProGate } from '../../lib/pro';
import { searchRecipes, searchWords } from '../../lib/recipeSearch';
import { StagedList } from '../../lib/useRenderInStages';
import { useDust } from '../../lib/useDust';
import { useStore } from '../../state/store';
import { color, type } from '../../theme/brio';
import { PressableScale } from '../../components/ui/PressableScale';

type Filter = 'all' | 'saves' | 'favorites' | 'quick' | 'most' | 'new' | 'dust';

const CHIPS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'favorites', label: 'Favorites' },
  { id: 'saves', label: 'Your saves' },
  { id: 'quick', label: 'Under 30 min' },
  { id: 'most', label: 'I have most of it' },
  { id: 'new', label: 'Never cooked' },
  { id: 'dust', label: 'Gathering dust' },
];
const EMPTY: Record<string, string> = {
  all: 'Nothing here yet. Your imported, saved and cooked recipes land here.',
  saves: 'Recipes you add yourself, from TikTok, Instagram, a link, a photo or typed, show up here.',
  most: 'Tick what you have at home on a recipe, and the ones you can nearly make show up here.',
  quick: 'No recipe of 30 minutes or less yet.',
  new: 'You’ve cooked every one of these.',
  dust: 'Nothing is gathering dust right now.',
  favorites: 'Tap the heart on a recipe to keep it here.',
};
const SHELVES = [
  { bg: color.butter, ink: color.butterInk },
  { bg: '#FFE3D9', ink: '#8A2A0E' },
  { bg: color.basilSoft, ink: color.basilText },
];
const FROM: Partial<Record<string, string>> = { tiktok: 'From TikTok', instagram: 'From Instagram', youtube: 'From YouTube', web: 'From the web' };

/** A cookbook on the shelf. Tap opens its page; press and hold: Rename or Delete cookbook. An empty one says how to fill it. */
function Shelf({ book, look, width }: { book: Cookbook; look: { bg: string; ink: string }; width: number }) {
  const { getRecipe } = useStore();
  const card = useRef<ComponentRef<typeof View>>(null);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const inside = book.recipeIds.map((r) => getRecipe(r)).filter((r): r is Recipe => !!r);
  const count = `${inside.length} ${inside.length === 1 ? 'recipe' : 'recipes'}`;
  const hold = () => {
    haptics.press('medium');
    card.current?.measureInWindow((x, y) => setMenu({ x: x + 12, y: y + 12 }));
  };
  const close = () => setMenu(null);
  return (
    <View ref={card} collapsable={false}>
      <PressableScale
        haptic="tap"
        onPress={() => pushOnce({ pathname: '/cookbook/[id]', params: { id: book.id } })}
        onLongPress={hold}
        style={[styles.shelf, { width, backgroundColor: look.bg }]}
        accessibilityRole="button"
        accessibilityLabel={inside.length ? `${book.name}, ${count}` : `${book.name}, empty. Tap to add recipes`}
        accessibilityHint="Opens the cookbook. Press and hold to rename or delete it"
        accessibilityActions={[{ name: 'longpress', label: 'Rename or delete' }]}
        onAccessibilityAction={hold}
        testID={`home-shelf-${book.id}`}>
        <Text style={type.s} numberOfLines={1}>{book.name}</Text>
        {inside.length > 0 ? (
          <>
            <Text style={[type.footnote, { color: look.ink }]} numberOfLines={1}>{count}</Text>
            <View style={styles.fan} pointerEvents="none">
              {inside.slice(0, 3).map((r, n) => {
                const source = recipePhotos[r.id]?.square ?? r.image;
                return source ? <Plate key={r.id} source={source} size={34} style={{ position: 'absolute', left: n * 20, top: n === 1 ? 0 : 4 }} /> : null;
              })}
            </View>
          </>
        ) : (
          <>
            <Text style={[type.footnote, { color: look.ink }]} numberOfLines={2}>Tap to add recipes</Text>
            <View style={[styles.fan, styles.plus]} pointerEvents="none">
              <Icon name="plus" size={16} color={look.ink} />
            </View>
          </>
        )}
      </PressableScale>
      <Menu
        visible={!!menu}
        at={menu}
        onClose={close}
        label={`${book.name} options`}
        rows={[
          { label: 'Rename', icon: 'edit', onPress: () => (close(), pushOnce({ pathname: '/cookbook-edit', params: { id: book.id } })) },
          { label: 'Delete cookbook', hint: 'Your recipes stay', icon: 'trash', danger: true, onPress: () => (close(), pushOnce({ pathname: '/delete-cookbook', params: { id: book.id } })) },
        ]}
      />
    </View>
  );
}

export default function YourRecipesScreen() {
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const tabSpace = useTabBarSpace();
  const { width } = useWindowDimensions();
  const { favorites, cookbooks, allRecipes, pantry } = useStore();
  const { canAddRecipe } = useProGate();
  const { mine, times } = useMyRecipes();
  const dust = useDust();
  const importing = useBackgroundImport();
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [typing, setTyping] = useState(false);
  const everything = useMemo(() => [...new Map([...mine, ...allRecipes].map((r) => [r.id, r])).values()], [mine, allRecipes]);
  usePrefetchPhotos(everything);
  const scroll = useRef<ScrollViewInstance>(null);
  useEffect(() => onTabReselect((tab) => tab === 'recipes' && scroll.current?.scrollTo({ y: 0, animated: true })), []);

  // Turned off in Settings while this chip was chosen: back to everything.
  const active: Filter = filter === 'dust' && !dust.on ? 'all' : filter;
  const haveMost = (r: Recipe) => {
    const need = r.ingredients.filter((i) => !isStaple(i.name));
    return need.length > 0 && need.filter((i) => pantryHas(pantry, i.name)).length * 2 > need.length;
  };
  const keep: Partial<Record<Filter, (r: Recipe) => boolean>> = {
    saves: (r) => !!r.custom,
    favorites: (r) => favorites.includes(r.id),
    most: haveMost,
    quick: (r) => r.minutes <= 30,
    new: (r) => !times.has(r.id),
    dust: (r) => !!dust.info(r),
  };
  const listed = active === 'all' ? everything : everything.filter(keep[active] ?? (() => true));
  // Gathering dust: the dustiest first.
  if (active === 'dust') listed.sort((a, b) => (dust.info(b)?.days ?? 0) - (dust.info(a)?.days ?? 0));
  const words = searchWords(q);
  const shown = words.length ? searchRecipes(everything, q) : listed;

  const inner = Math.min(width, 700) - 32;
  const col = Math.floor((inner - 12) / 2);
  // Never too narrow for a name like “Weeknight”: on a small phone the row scrolls instead.
  const shelf = Math.max(104, Math.floor((inner - 20) / 3));
  // Each next one goes in the shorter column; every other pair starts with the tall one.
  const columns: { recipe: Recipe; tall: boolean }[][] = [[], []];
  const heights = [0, 0];
  shown.forEach((recipe, i) => {
    const tall = i % 4 === 0 || i % 4 === 3;
    const c = heights[0] <= heights[1] ? 0 : 1;
    columns[c].push({ recipe, tall });
    heights[c] += (tall ? col / 0.78 : col) + 60;
  });
  const line = (r: Recipe): { meta: string; metaIcon?: IconName } => {
    const n = times.get(r.id) ?? 0;
    const d = dust.info(r);
    if (d) return { meta: d.label };
    if (n) return { meta: n === 1 ? 'Cooked once' : `Cooked ${n} times` };
    const from = FROM[r.source ?? ''];
    if (from) return { meta: from, metaIcon: r.source === 'web' ? 'link' : 'video' };
    return { meta: r.difficulty ?? '' };
  };
  const write = () => (canAddRecipe ? router.push('/recipe/new') : showPaywall('recipes'));

  return (
    <View style={styles.page}>
      <StatusBar style="dark" />
      <ScrollView ref={scroll} keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: tabSpace + 16 }}>
        <View style={styles.side}>
          <View style={styles.head}>
            <Text style={type.xl} accessibilityRole="header">Recipes</Text>
            <Text style={[type.m, styles.count]} testID="home-count">{everything.length}</Text>
            <View style={{ flex: 1 }} />
            <PressableScale haptic="tap" onPress={write} hitSlop={6} style={styles.write} accessibilityRole="button" accessibilityLabel="Write your own recipe" testID="home-write">
              <Icon name="edit" size={16} color={color.ink} />
            </PressableScale>
          </View>
          <View style={[styles.search, typing && styles.searchOn]}>
            <Icon name="search" size={17} color={color.ink2} />
            <TextInput
              value={q}
              onFocus={() => setTyping(true)}
              onBlur={() => setTyping(false)}
              onChangeText={(t) => {
                setQ(t);
                // A search looks through everything, so a chip or cookbook picked before doesn't hide the answer.
                if (t.trim() && filter !== 'all') setFilter('all');
              }}
              placeholder={width < 375 ? 'Try “chicken, 20 min”' : 'Search, or try “chicken, 20 min”'}
              placeholderTextColor={color.ink3}
              returnKeyType="search"
              autoCorrect={false}
              accessibilityLabel="Search your recipes"
              style={styles.input}
              testID="home-search"
            />
            {!!q && (
              <Pressable onPress={() => setQ('')} hitSlop={12} accessibilityRole="button" accessibilityLabel="Clear search">
                <Icon name="close" size={14} color={color.ink2} />
              </Pressable>
            )}
          </View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.shelves}>
          {cookbooks.map((c, i) => (
            <Shelf key={c.id} book={c} look={SHELVES[i % SHELVES.length]} width={shelf} />
          ))}
          {/* Always the last card, even with no cookbook yet. */}
          <PressableScale haptic="tap" onPress={() => pushOnce('/cookbook-edit')} style={[styles.shelf, styles.newShelf, { width: shelf }]} accessibilityRole="button" accessibilityLabel="New cookbook" testID="home-new-cookbook">
            <Icon name="plus" size={20} color={color.ink} />
            <Text style={type.s} numberOfLines={2}>New cookbook</Text>
          </PressableScale>
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.chipScroll} contentContainerStyle={styles.chips}>
          {CHIPS.filter((c) => c.id !== 'dust' || dust.on).map((c) => (
            <View key={c.id} testID={`home-chip-${c.id}`}>
              <Chip label={c.label} selected={active === c.id} onPress={() => setFilter(c.id)} />
            </View>
          ))}
        </ScrollView>
        <View style={styles.side}>
          {shown.length === 0 && !importing ? (
            !words.length && active === 'favorites' ? (
              <EmptyState testID="home-none" icon="heart" title="No favorites yet" body="Tap the heart on any recipe to keep it here." />
            ) : (
              <Text style={[type.body, styles.none]} testID="home-none">
                {words.length ? `No recipe matches “${q.trim()}”.` : EMPTY[active]}
              </Text>
            )
          ) : (
            // One clean fade whenever the list is a different one: the old one is simply gone, never underneath.
            <Animated.View key={active} entering={reduce ? fadeInReduced() : FadeIn.duration(180)}>
              <View style={styles.grid} testID="home-grid">
                {columns.map((list, c) => (
                  <View key={c} style={{ width: col, gap: 16 }}>
                    {c === 0 && importing && active === 'all' && !words.length && <RecipeCardSkeleton width={col} label="Importing…" />}
                    <StagedList
                      items={list}
                      first={3}
                      placeholder={(i) => <RecipeCardSkeleton key={`s${i}`} width={col} aspect={GRID_ASPECT} />}
                      render={({ recipe, tall }) => (
                        <View key={recipe.id}>
                          <RecipeTile recipe={recipe} width={col} tall={tall} times={times.get(recipe.id) ?? 0} dust={dust.info(recipe)} {...line(recipe)} />
                        </View>
                      )}
                    />
                  </View>
                ))}
              </View>
            </Animated.View>
          )}
        </View>
      </ScrollView>
      {/* Nothing runs under the clock. */}
      <View style={[styles.statusBar, { height: insets.top }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.paper },
  statusBar: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: color.paper },
  side: { paddingHorizontal: 16 },
  head: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  count: { color: color.ink3 },
  write: { alignSelf: 'center', width: 34, height: 34, borderRadius: 17, backgroundColor: color.fill, alignItems: 'center', justifyContent: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, borderRadius: 22, backgroundColor: color.fill, paddingHorizontal: 12, marginTop: 12, borderWidth: 2, borderColor: 'transparent' },
  searchOn: { borderColor: color.ink },
  input: { flex: 1, minWidth: 0, height: 40, fontSize: 16, color: color.ink, padding: 0, outlineStyle: 'none' } as never,
  shelves: { gap: 10, paddingHorizontal: 16, paddingTop: 16 },
  shelf: { height: 106, borderRadius: 22, paddingTop: 12, paddingHorizontal: 10, overflow: 'hidden', borderWidth: 2, borderColor: 'transparent' },
  fan: { position: 'absolute', right: 8, bottom: 8, width: 74, height: 38 },
  newShelf: { backgroundColor: color.paper, borderWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(0,0,0,0.3)', justifyContent: 'center', gap: 6 },
  plus: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' },
  chipScroll: { flexGrow: 0, marginTop: 16, marginBottom: 16 },
  chips: { gap: 8, paddingHorizontal: 16 },
  none: { color: color.ink2 },
  grid: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', paddingTop: 2 },
});
