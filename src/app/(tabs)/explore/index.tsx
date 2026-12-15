/**
 * Explore (redesign 16, 17): search dishes, ingredients and creators; a row of chips (For you,
 * Quick, High protein, Comfort, Vegetarian); "Trending this week" (recipes the owner published,
 * most saved this week first) and all of Pantry Pop's own recipes, as two staggered columns.
 * No results: the thinking fox and a few things to try instead.
 * Published recipes need the server; the app's own recipes always show (offline too). If the
 * server can't be reached, Trending is simply left out; only with no internet at all does a small
 * "Try again" line show, at the bottom, never as the first thing on the page.
 */
import NetInfo from '@react-native-community/netinfo';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { Icon } from '../../../components/Icon';
import { EmptyFox } from '../../../components/mascot/EmptyFox';
import { MonoLabel, Tag, TextButton } from '../../../components/night';
import { TabScreen } from '../../../components/TabScreen';
import { Text } from '../../../components/Text';
import type { Recipe } from '../../../data/mock';
import { discoverList, type DiscoverCardData } from '../../../lib/discoverApi';
import { isQuick } from '../../../lib/moods';
import { recipeMatches, searchWords } from '../../../lib/recipeSearch';
import { showPaywall, useProGate } from '../../../lib/pro';
import { useTonightPick } from '../../../lib/tonightPick';
import { useStore } from '../../../state/store';
import { card as cardLook, night, useTheme, radii } from '../../../theme';
import { PressableScale } from '../../../components/ui/PressableScale';
import { useToast } from '../../../components/ui/Toast';
import { enter } from '../../../motion';
import { usePrefetchPhotos } from '../../../lib/prefetch';
import { Chip } from '../../../components/ui/Chip';
import { RecipeCard, DiscoverCard, RecipeCardSkeleton, CardGrid } from '../../../components/ui/RecipeCard';

type ChipId = 'for-you' | 'quick' | 'protein' | 'comfort' | 'veg';
const CHIPS: { id: ChipId; label: string }[] = [
  { id: 'for-you', label: 'For you' },
  { id: 'quick', label: 'Quick' },
  { id: 'protein', label: 'High protein' },
  { id: 'comfort', label: 'Comfort' },
  { id: 'veg', label: 'Vegetarian' },
];

const has = (list: readonly string[] | undefined, ...words: string[]) => !!list?.some((x) => words.some((w) => x.toLowerCase().includes(w)));

/** Does an app recipe fit the chip? */
function recipeFits(r: Recipe, chip: ChipId) {
  if (chip === 'quick') return isQuick(r) || r.minutes <= 30;
  if (chip === 'protein') return r.nutrition.protein >= 30 || has(r.tags, 'protein');
  if (chip === 'comfort') return has(r.tags, 'comfort');
  if (chip === 'veg') return has(r.tags, 'vegetarian', 'vegan') || !!r.diet?.vegetarian;
  return true;
}
/** Does a published recipe fit the chip? */
function cardFits(c: DiscoverCardData, chip: ChipId) {
  if (chip === 'quick') return has(c.tags, 'quick');
  if (chip === 'protein') return has(c.tags, 'protein');
  if (chip === 'comfort') return has(c.tags, 'comfort');
  if (chip === 'veg') return has(c.diet, 'vegetarian', 'vegan');
  return true;
}
export default function ExploreScreen() {
  const t = useTheme();
  const reduceMotion = useReducedMotion();
  const toast = useToast();
  const { width } = useWindowDimensions();
  const contentWidth = Math.min(width, 700) - t.layout.screen * 2;
  const { allRecipes } = useStore();
  const { picks } = useTonightPick();
  const { canImport } = useProGate();
  const [q, setQ] = useState('');
  const [focused, setFocused] = useState(false);
  const [chip, setChip] = useState<ChipId>('for-you');
  const [published, setPublished] = useState<DiscoverCardData[] | null>(null);
  // Truly no internet (NetInfo says so, not just a failed request): a small retry line at the bottom.
  const [offline, setOffline] = useState(false);
  const [retry, setRetry] = useState(0);
  const [seeAll, setSeeAll] = useState(false);
  const seq = useRef(0);

  // Published recipes from the server; search waits for a short pause in typing.
  useEffect(() => {
    const n = ++seq.current;
    const id = setTimeout(
      () => {
        discoverList({ q: q.trim() || undefined }).then(async (res) => {
          if (n !== seq.current) return;
          setPublished(res.ok ? res.items : []);
          if (res.ok) return setOffline(false);
          if (__DEV__ && res.code !== 'not_configured') console.warn(`[explore] Trending failed: ${res.code}`);
          // A failed request isn't proof of no internet (the server can be down): ask the phone.
          const net = await NetInfo.fetch().catch(() => null);
          if (n === seq.current) setOffline(net?.isConnected === false);
        });
      },
      q ? 300 : 0,
    );
    return () => clearTimeout(id);
  }, [q, retry]);

  // Back online: fetch Trending again on its own.
  useEffect(() => {
    if (!offline) return;
    return NetInfo.addEventListener((s) => {
      if (s.isConnected) {
        setOffline(false);
        setRetry((n) => n + 1);
      }
    });
  }, [offline]);

  const words = searchWords(q);
  // The app's own recipes ("For you" in your order: diet, goal, what you rated, what's at home).
  const own = useMemo(() => {
    const builtIn = allRecipes.filter((r) => !r.custom);
    const rank = new Map(picks.map((p, i) => [p.recipe.id, i]));
    const sorted = chip === 'for-you' ? [...builtIn].sort((a, b) => (rank.get(a.id) ?? 999) - (rank.get(b.id) ?? 999)) : builtIn;
    return sorted.filter((r) => recipeFits(r, chip) && (!words.length || recipeMatches(r, words)));
  }, [allRecipes, picks, chip, words]);
  const trending = useMemo(() => (published ?? []).filter((c) => cardFits(c, chip)).sort((a, b) => b.weekSaves - a.weekSaves || b.saves - a.saves), [published, chip]);
  const shownTrending = seeAll ? trending : trending.slice(0, 4);
  // The first photos you'll see, fetched before their tiles scroll in.
  usePrefetchPhotos([...shownTrending.map((c) => ({ image: c.imageUrl ? { uri: c.imageUrl } : null })), ...own]);
  const nothing = !!words.length && own.length === 0 && trending.length === 0 && published !== null;

  // Pull down: what creators published, fetched again (the recipes stay while it loads).
  const refresh = async () => {
    const n = ++seq.current;
    const [res] = await Promise.all([discoverList({ q: q.trim() || undefined }), new Promise((r) => setTimeout(r, 700))]);
    if (n !== seq.current) return;
    if (res.ok) {
      setPublished(res.items);
      setOffline(false);
    } else toast({ message: 'Couldn’t refresh. Try again.', tone: 'warning' });
  };

  const search = (text: string) => {
    setQ(text);
    setChip('for-you');
  };

  return (
    <TabScreen title="Discover" scrollToTopTab="explore" onRefresh={refresh} keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled">
      <View style={[styles.search, { borderColor: focused || q ? night.pinkLine : 'transparent' }]}>
        <Icon name="search" size={20} color={t.colors.secondaryLabel} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Search recipes"
          placeholderTextColor={t.colors.secondaryLabel}
          returnKeyType="search"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          maxFontSizeMultiplier={1.3}
          style={[t.type.input, styles.searchInput, { color: t.colors.label }]}
          accessibilityLabel="Search Discover"
          testID="explore-search"
        />
        {q ? (
          <PressableScale onPress={() => setQ('')} accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={8}>
            <Icon name="closeCircle" size={20} color={t.colors.tertiaryLabel} />
          </PressableScale>
        ) : null}
      </View>

      {nothing ? (
        <Animated.View entering={reduceMotion ? undefined : FadeIn.duration(200)} style={styles.none} testID="explore-none">
          <EmptyFox />
          <Text style={[t.type.display, { color: t.colors.label, textAlign: 'center', marginTop: 20 }, t.noWidows.style]} {...t.noWidows.props}>
            No recipes found.
          </Text>
          <Text style={[t.type.body, { color: t.colors.secondaryLabel, textAlign: 'center', marginTop: 8 }, t.noWidows.style]} {...t.noWidows.props}>
            Try one of these, or import your own.
          </Text>
          <View style={styles.tryChips}>
            {words.slice(0, 2).map((w, i) => (
              <Tag key={w} label={w.charAt(0).toUpperCase() + w.slice(1)} accent={i === 0 ? 'saffron' : 'pink'} onPress={() => search(w)} />
            ))}
            <Tag label="Quick pasta" accent="green" onPress={() => search('pasta')} />
            <Tag
              label="Under 20 min"
              accent="sky"
              onPress={() => {
                setQ('');
                setChip('quick');
              }}
            />
          </View>
          <TextButton label="Import a recipe" onPress={() => (canImport ? router.push('/import') : showPaywall('imports'))} style={{ marginTop: 14 }} />
        </Animated.View>
      ) : (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll} contentContainerStyle={styles.chips}>
            {CHIPS.map((c) => (
              <Chip
                key={c.id}
                label={c.label}
                selected={chip === c.id}
                onPress={() => setChip(c.id)}
              />
            ))}
          </ScrollView>

          {/* Loading what creators published: four shimmering tiles where they'll appear. */}
          {published === null && !q && (
            <View style={{ marginTop: 22 }} testID="explore-skeleton">
              <View style={styles.sectionHead}>
                <Text style={[t.type.title2, { color: t.colors.label, flex: 1 }]}>Trending this week</Text>
              </View>
              <CardGrid items={[0, 1, 2, 3]} width={contentWidth} render={(i, w, aspect) => <RecipeCardSkeleton key={i} width={w} aspect={aspect} />} />
            </View>
          )}

          {shownTrending.length > 0 && (
            <Animated.View entering={enter(0, reduceMotion)} style={{ marginTop: 22 }} testID="explore-trending">
              <View style={styles.sectionHead}>
                <Text style={[t.type.title2, { color: t.colors.label, flex: 1 }]}>{q ? 'From creators' : 'Trending this week'}</Text>
                {trending.length > 4 && (
                  <PressableScale onPress={() => setSeeAll((v) => !v)} accessibilityRole="button" hitSlop={8}>
                    <MonoLabel>{seeAll ? 'Less' : 'See all'}</MonoLabel>
                  </PressableScale>
                )}
              </View>
              <CardGrid items={shownTrending} width={contentWidth} title={(c) => c.title} render={(c, w, aspect) => <DiscoverCard key={c.id} card={c} width={w} aspect={aspect} />} />
            </Animated.View>
          )}

          {own.length > 0 && (
            // With and without the creators' recipes above it, it sits somewhere else on the page: it fades in there.
            <Animated.View key={shownTrending.length ? 'under' : 'alone'} entering={enter(0, reduceMotion)} style={{ marginTop: 26 }} testID="explore-own">
              <View style={styles.sectionHead}>
                <Text style={[t.type.title2, { color: t.colors.label, flex: 1 }]}>{shownTrending.length ? 'Pantry Pop recipes' : 'Recipes to try'}</Text>
                <MonoLabel>{`${own.length}`}</MonoLabel>
              </View>
              <CardGrid items={own} width={contentWidth} title={(r) => r.title} render={(r, w, aspect) => <RecipeCard key={r.id} recipe={r} width={w} aspect={aspect} meta={`${r.minutes} min · ${r.difficulty}`} heart />} />
            </Animated.View>
          )}

          {/* No internet: one quiet line under the recipes, with a retry. */}
          {offline && (
            <View style={styles.offline} testID="explore-offline">
              <Text style={[t.type.subhead, { color: t.colors.secondaryLabel, flexShrink: 1 }]}>No internet, so Trending is hidden.</Text>
              <TextButton
                label="Try again"
                small
                color={night.pink}
                onPress={() => {
                  setPublished(null);
                  setRetry((n) => n + 1);
                }}
              />
            </View>
          )}
        </>
      )}
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  search: { ...cardLook, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, paddingHorizontal: 16, borderRadius: radii.input, borderWidth: 2, borderCurve: 'continuous' },
  searchInput: { flex: 1, minWidth: 0, minHeight: 48, paddingVertical: 10, outlineStyle: 'none' } as never,
  chipScroll: { marginTop: 16, marginHorizontal: -20 },
  chips: { gap: 10, paddingHorizontal: 20 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  offline: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 8, marginTop: 24 },
  none: { alignItems: 'center', paddingTop: 28, paddingHorizontal: 4 },
  tryChips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginTop: 20 },
});


