/**
 * Discover as a full-screen feed: one recipe per screen, swipe up for the next (it snaps, with a light
 * haptic). The app's own recipes in your order, with the ones creators made (published by the owner)
 * woven in. The filters float over the photo; search is its own screen (app/discover-search). The pages end
 * where the tab bar starts: behind the bar it's always the same black, so the bar never changes
 * color as photos go by. The older grid is DiscoverGrid (Settings → Discover).
 */
import NetInfo from '@react-native-community/netinfo';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedReaction, useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { discoverList, type DiscoverCardData } from '../../lib/discoverApi';
import { haptics } from '../../lib/haptics';
import { prefetchHero, usePrefetchPhotos } from '../../lib/prefetch';
import { pushOnce } from '../../lib/pushOnce';
import { cardIsCheap, isCheap, weave } from '../../lib/reels';
import { useTonightPick } from '../../lib/tonightPick';
import { onTabReselect, useTabBarTop } from '../../navigation/tabs';
import { useStore } from '../../state/store';
import { useWarmDiscover } from '../DiscoverCard';
import { photoGlass, photoIcon, radii, roles, shade, typography } from '../../theme';
import { Icon } from '../Icon';
import { EmptyFox } from '../mascot/EmptyFox';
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
  const tabBar = useTabBarTop();
  const window = useWindowDimensions();
  const focused = useIsFocused();
  const { allRecipes } = useStore();
  const { picks } = useTonightPick();
  const [screen, setScreen] = useState(window.height);
  const height = screen - tabBar;
  const [chip, setChip] = useState<ChipId>('for-you');
  // A new filter starts a new feed, from its first recipe.
  const feed = chip;
  const [at, setAt] = useState({ feed, index: 0 });
  const index = at.feed === feed ? at.index : 0;

  /* ---------------- the recipes ---------------- */

  // What creators made; `from` is where they join the feed (after what you've seen).
  const [published, setPublished] = useState<{ items: DiscoverCardData[]; feed: string; from: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const now = useRef({ feed, index });
  useEffect(() => {
    now.current = { feed, index };
  }, [feed, index]);
  useEffect(() => {
    let alive = true;
    void discoverList({}).then((res) => {
      if (!alive) return;
      const seen = now.current;
      setFailed(!res.ok);
      // Couldn't look for new ones: what's here stays.
      setPublished((p) => (res.ok ? { items: res.items, feed: seen.feed, from: seen.index ? seen.index + 2 : 1 } : p));
    });
    return () => {
      alive = false;
    };
  }, [retry]);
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
    const rank = new Map(order.map((p, i) => [p.recipe.id, i]));
    const own = allRecipes
      .filter((r) => !r.custom && (chip === 'cheap' ? isCheap(r) : recipeFits(r, chip)))
      .sort((a, b) => (rank.get(a.id) ?? 999) - (rank.get(b.id) ?? 999));
    const cards = (published?.items ?? [])
      .filter((c) => (chip === 'cheap' ? cardIsCheap(c) : cardFits(c, chip)))
      .sort((a, b) => b.weekSaves - a.weekSaves || b.saves - a.saves);
    return weave(own.map(ownReel), cards.map(creatorReel), published?.feed === feed ? published.from : 1);
  }, [allRecipes, order, chip, published, feed]);
  const nothing = items.length === 0;
  // The next two photos are fetched before you get there (and their pages are already drawn, see below).
  const near = items.slice(index, index + 1 + AHEAD);
  usePrefetchPhotos(near.map((i) => i.recipe), near.length);
  // And the recipe page's own photo for them, so it's complete from its first frame.
  const nearKey = near.map((i) => i.key).join('|');
  useEffect(() => {
    near.forEach((i) => prefetchHero(i.recipe));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nearKey]);
  // And their recipes, so a tap opens a full page right away.
  useWarmDiscover(near.flatMap((i) => i.card ?? []));

  /* ---------------- paging ---------------- */

  const list = useRef<Animated.ScrollView>(null);
  // Only your own swipes tick, not a jump back to the top or a new filter.
  const swiped = useRef(false);
  const last = useRef(0);
  const y = useSharedValue(0);
  const page = useSharedValue(height);
  useEffect(() => {
    page.set(height);
    // The page size was corrected after opening: stay on the same recipe.
    if (last.current) list.current?.scrollTo({ y: last.current * height, animated: false });
  }, [height, page]);
  const total = items.length;
  const onPage = useCallback(
    (raw: number) => {
      const i = Math.min(Math.max(raw, 0), Math.max(0, total - 1));
      if (i === last.current) return;
      last.current = i;
      if (swiped.current) haptics.select();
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

  return (
    <View style={[styles.screen, nothing && { backgroundColor: roles.bg }]} onLayout={(e) => {
        // (Hidden behind another page it can measure 0.)
        const h = Math.round(e.nativeEvent.layout.height);
        if (h > tabBar * 2) setScreen(h);
      }} testID="discover-feed">
      {/* First on purpose: iOS adds tab bar insets to a list that comes first, and the pages would no longer line up. */}
      <View collapsable={false} pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: nothing ? roles.bg : roles.night }]} />
      {focused && <StatusBar style={nothing ? 'dark' : 'light'} />}
      {nothing ? (
        <View style={[styles.none, { paddingTop: insets.top + 64, paddingBottom: tabBar }]} testID="feed-none">
          <EmptyFox />
          <Text style={[typography.title1, { color: roles.ink, textAlign: 'center', marginTop: 20 }]}>No recipes found.</Text>
          <Button label="Show all recipes" onPress={() => setChip('for-you')} style={{ marginTop: 24, alignSelf: 'stretch' }} />
        </View>
      ) : (
        <Animated.ScrollView
          key={feed}
          ref={list}
          style={{ height, flexGrow: 0 }}
          pagingEnabled
          decelerationRate="fast"
          showsVerticalScrollIndicator={false}
          scrollsToTop={false}
          overScrollMode="never"
          contentInsetAdjustmentBehavior="never"
          automaticallyAdjustContentInsets={false}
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
              {i === 0 || Math.abs(i - index) <= AHEAD ? <Reel item={item} index={i} active={focused && i === index} width={window.width} height={height} /> : null}
            </View>
          ))}
        </Animated.ScrollView>
      )}

      {/* Glass, so the words read on any photo; they fade out at the right edge where more are waiting. */}
      <View style={[styles.top, nothing && styles.topPlain, { top: Math.max(insets.top, 12) + 4 }]} testID="feed-filters">
        {!nothing && <BlurView intensity={28} tint="dark" style={StyleSheet.absoluteFill} />}
        {!nothing && <View style={[StyleSheet.absoluteFill, { backgroundColor: photoGlass }]} />}
        <PressableScale onPress={() => pushOnce('/discover-search')} haptic="tap" style={styles.searchButton} accessibilityLabel="Search recipes" testID="feed-search-open">
          <View style={photoIcon}>
            <Icon name="search" size={22} color={roles.onBrand} />
          </View>
        </PressableScale>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={{ flex: 1 }}>
          {CHIPS.map((c) => (
            <Chip key={c.id} label={c.label} plain onPhoto selected={chip === c.id} onPress={() => setChip(c.id)} testID={`feed-chip-${c.id}`} />
          ))}
        </ScrollView>
        {!nothing && <LinearGradient pointerEvents="none" colors={[shade(0), shade(0.6)]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.more} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: roles.night, overflow: 'hidden' },
  none: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  top: { position: 'absolute', left: 12, right: 12, flexDirection: 'row', alignItems: 'center', borderRadius: radii.full, borderCurve: 'continuous', overflow: 'hidden' },
  topPlain: { backgroundColor: roles.ink },
  more: { position: 'absolute', top: 0, bottom: 0, right: 0, width: 40 },
  searchButton: { width: 44, height: 44, marginLeft: 4, alignItems: 'center', justifyContent: 'center' },
  chips: { alignItems: 'center', gap: 20, paddingLeft: 4, paddingRight: 32, minHeight: 44 },
});
