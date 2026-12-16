/**
 * Discover as a full-screen feed: one recipe per screen, swipe up for the next (it snaps, with a light
 * haptic). The app's own recipes in your order, with the ones creators made (published by the owner)
 * woven in. Search and the filters float over the photo. The older grid is DiscoverGrid
 * (Settings → Discover).
 */
import NetInfo from '@react-native-community/netinfo';
import { router, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedReaction, useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { discoverList, type DiscoverCardData } from '../../lib/discoverApi';
import { haptics } from '../../lib/haptics';
import { usePrefetchPhotos } from '../../lib/prefetch';
import { showPaywall, useProGate } from '../../lib/pro';
import { recipeMatches, searchWords } from '../../lib/recipeSearch';
import { isCheap, weave } from '../../lib/reels';
import { useTonightPick } from '../../lib/tonightPick';
import { PRESS } from '../../motion';
import { onTabReselect, useTabBarHeight } from '../../navigation/tabs';
import { useStore } from '../../state/store';
import { radii, roles, shade, typography } from '../../theme';
import { Icon } from '../Icon';
import { EmptyFox } from '../mascot/EmptyFox';
import { TextButton } from '../night';
import { Text } from '../Text';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { PressableScale } from '../ui/PressableScale';
import { cardFits, recipeFits } from './DiscoverGrid';
import { creatorReel, ownReel, Reel, type ReelItem } from './Reel';

type ChipId = 'for-you' | 'quick' | 'protein' | 'cheap';
const CHIPS: { id: ChipId; label: string }[] = [
  { id: 'for-you', label: 'For you' },
  { id: 'quick', label: 'Quick' },
  { id: 'protein', label: 'High protein' },
  { id: 'cheap', label: 'Cheap' },
];

/** How many recipes are drawn before and after the one on screen. */
const AHEAD = 2;

export function DiscoverReels() {
  const insets = useSafeAreaInsets();
  const tabBar = useTabBarHeight();
  const window = useWindowDimensions();
  const focused = useIsFocused();
  const { allRecipes } = useStore();
  const { picks } = useTonightPick();
  const { canImport } = useProGate();
  const [height, setHeight] = useState(window.height);
  const [chip, setChip] = useState<ChipId>('for-you');
  const [searching, setSearching] = useState(false);
  const [q, setQ] = useState('');
  // A new filter or search starts a new feed, from its first recipe.
  const feed = `${chip}|${q.trim().toLowerCase()}`;
  const [at, setAt] = useState({ feed, index: 0 });
  const index = at.feed === feed ? at.index : 0;

  /* ---------------- the recipes ---------------- */

  // What creators made, for this search; `from` is where they join the feed (after what you've seen).
  const [published, setPublished] = useState<{ q: string; items: DiscoverCardData[]; feed: string; from: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const now = useRef({ feed, index });
  useEffect(() => {
    now.current = { feed, index };
  }, [feed, index]);
  useEffect(() => {
    let alive = true;
    const asked = q.trim();
    const id = setTimeout(
      () => {
        void discoverList({ q: asked || undefined }).then((res) => {
          if (!alive) return;
          const seen = now.current;
          setFailed(!res.ok);
          setPublished({ q: asked, items: res.ok ? res.items : [], feed: seen.feed, from: seen.index ? seen.index + 2 : 1 });
        });
      },
      asked ? 300 : 0,
    );
    return () => {
      alive = false;
      clearTimeout(id);
    };
  }, [q, retry]);
  // Creators' recipes couldn't be fetched: again as soon as there's internet.
  useEffect(() => {
    if (!failed) return;
    let first = true;
    return NetInfo.addEventListener((s) => {
      // It always says how things are right now first.
      if (!first && s.isConnected) setRetry((n) => n + 1);
      first = false;
    });
  }, [failed]);

  // Your order ("For you") can change as you cook and shop. The feed only takes the new one while you're
  // on another screen and haven't swiped yet, so the recipe in front of you never changes.
  const [order, setOrder] = useState(picks);
  if (!focused && index === 0 && order !== picks) setOrder(picks);

  const items = useMemo<ReelItem[]>(() => {
    const words = searchWords(q);
    const rank = new Map(order.map((p, i) => [p.recipe.id, i]));
    const own = allRecipes
      .filter((r) => !r.custom && (chip === 'cheap' ? isCheap(r) : recipeFits(r, chip)) && (!words.length || recipeMatches(r, words)))
      .sort((a, b) => (rank.get(a.id) ?? 999) - (rank.get(b.id) ?? 999));
    const cards = (published?.q === q.trim() ? published.items : [])
      // Cards don't carry their ingredients, so "Cheap" needs the owner's tag.
      .filter((c) => (chip === 'cheap' ? c.tags.some((x) => /cheap|budget/i.test(x)) : cardFits(c, chip)))
      .sort((a, b) => b.weekSaves - a.weekSaves || b.saves - a.saves);
    return weave(own.map(ownReel), cards.map(creatorReel), published?.feed === feed ? published.from : 1);
  }, [allRecipes, order, chip, q, published, feed]);
  const nothing = items.length === 0 && (published?.q === q.trim() || !q.trim());
  // The next two photos are fetched before you get there (and their pages are already drawn, see below).
  usePrefetchPhotos(items.slice(index, index + 3).map((i) => i.recipe), 3);

  /* ---------------- paging ---------------- */

  const list = useRef<Animated.ScrollView>(null);
  const y = useSharedValue(0);
  const page = useSharedValue(height);
  useEffect(() => {
    page.set(height);
  }, [height, page]);
  // Only your own swipes tick, not a jump back to the top or a new filter.
  const swiped = useRef(false);
  const last = useRef(0);
  const total = items.length;
  const onPage = useCallback(
    (raw: number) => {
      const i = Math.min(Math.max(raw, 0), Math.max(0, total - 1));
      if (i === last.current) return;
      last.current = i;
      if (swiped.current) haptics.tap();
      setAt({ feed, index: i });
    },
    [feed, total],
  );
  const onScroll = useAnimatedScrollHandler((e) => {
    y.set(e.contentOffset.y);
  });
  // The moment the next recipe takes over more than half the screen, it's the one showing.
  useAnimatedReaction(
    () => Math.round(y.get() / Math.max(1, page.get())),
    (i, was) => {
      if (was !== null && i !== was) scheduleOnRN(onPage, i);
    },
    [onPage],
  );
  useEffect(() => {
    swiped.current = false;
    last.current = 0;
    y.set(0);
  }, [feed, y]);
  // Discover tapped again: back to the first recipe; already there: look for new ones.
  useEffect(
    () =>
      onTabReselect((tab) => {
        if (tab !== 'explore') return;
        if (now.current.index === 0) return setRetry((n) => n + 1);
        swiped.current = false;
        list.current?.scrollTo({ y: 0, animated: now.current.index <= AHEAD });
      }),
    [],
  );

  const closeSearch = () => {
    setQ('');
    setSearching(false);
  };
  const openSearch = () => {
    setChip('for-you');
    setSearching(true);
  };

  return (
    <View style={[styles.screen, nothing && { backgroundColor: roles.bg }]} onLayout={(e) => !searching && setHeight(Math.round(e.nativeEvent.layout.height))} testID="discover-feed">
      {/* First on purpose: iOS adds tab bar insets to a list that comes first, and the pages would no longer line up. */}
      <View collapsable={false} pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: nothing ? roles.bg : roles.ink }]} />
      {focused && <StatusBar style={nothing ? 'dark' : 'light'} />}
      {nothing ? (
        <View style={[styles.none, { paddingTop: insets.top + 64, paddingBottom: tabBar }]} testID="feed-none">
          <EmptyFox />
          <Text style={[typography.title1, { color: roles.ink, textAlign: 'center', marginTop: 20 }]}>No recipes found.</Text>
          <Text style={[typography.body, { color: roles.ink, textAlign: 'center', marginTop: 8 }]}>Try another word, or import your own.</Text>
          <Button
            label="Show all recipes"
            onPress={() => {
              closeSearch();
              setChip('for-you');
            }}
            style={{ marginTop: 22, alignSelf: 'stretch' }}
          />
          <TextButton label="Import a recipe" onPress={() => (canImport ? router.push('/import') : showPaywall('imports'))} style={{ marginTop: 12 }} />
        </View>
      ) : (
        <Animated.ScrollView
          key={feed}
          ref={list}
          style={styles.list}
          pagingEnabled
          decelerationRate="fast"
          showsVerticalScrollIndicator={false}
          scrollsToTop={false}
          overScrollMode="never"
          contentInsetAdjustmentBehavior="never"
          automaticallyAdjustContentInsets={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          onScroll={onScroll}
          onScrollBeginDrag={() => {
            swiped.current = true;
          }}
          scrollEventThrottle={16}
          testID="feed-list"
        >
          {/* Every page has its place; the recipe itself is drawn two swipes ahead (and stays two back), so
              there's always a photo waiting. A swipe moves one page at most. The first one always stays, for
              jumping back to the top. */}
          {items.map((item, i) => (
            <View key={item.key} style={{ height }}>
              {i === 0 || Math.abs(i - index) <= AHEAD ? <Reel item={item} index={i} active={focused && i === index} height={height} bottom={tabBar} /> : null}
            </View>
          ))}
        </Animated.ScrollView>
      )}

      <View pointerEvents="box-none" style={[styles.top, { top: Math.max(insets.top, 12) + 4 }]}>
        {searching ? (
          <View style={styles.search}>
            <Icon name="search" size={20} color={roles.inkSoft} />
            <TextInput
              value={q}
              onChangeText={setQ}
              autoFocus
              placeholder="Search recipes"
              placeholderTextColor={roles.inkSoft}
              returnKeyType="search"
              autoCorrect={false}
              maxFontSizeMultiplier={1.3}
              style={[typography.body, styles.input]}
              accessibilityLabel="Search Discover"
              testID="feed-search"
            />
            <PressableScale onPress={closeSearch} haptic="tap" scaleTo={PRESS.small} style={styles.close} accessibilityLabel="Close search" testID="feed-search-close">
              <Icon name="close" size={16} color={roles.ink} weight="bold" />
            </PressableScale>
          </View>
        ) : (
          <>
            <PressableScale onPress={openSearch} haptic="tap" scaleTo={PRESS.small} style={styles.searchButton} accessibilityLabel="Search recipes" testID="feed-search-open">
              <Icon name="search" size={20} color={roles.onBrand} weight="bold" />
            </PressableScale>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={{ flex: 1 }}>
              {CHIPS.map((c) => (
                <Chip key={c.id} label={c.label} small onPhoto selected={chip === c.id} onPress={() => setChip(c.id)} testID={`feed-chip-${c.id}`} />
              ))}
            </ScrollView>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: roles.ink, overflow: 'hidden' },
  list: { flex: 1 },
  none: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  top: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center' },
  searchButton: { width: 44, height: 44, marginLeft: 12, borderRadius: radii.chip, backgroundColor: shade(0.45), alignItems: 'center', justifyContent: 'center' },
  chips: { alignItems: 'center', gap: 6, paddingHorizontal: 8, minHeight: 44 },
  search: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, marginHorizontal: 16, paddingLeft: 16, borderRadius: radii.input, backgroundColor: roles.surface, borderCurve: 'continuous' },
  input: { flex: 1, minWidth: 0, minHeight: 48, color: roles.ink, outlineStyle: 'none' } as never,
  close: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
});
