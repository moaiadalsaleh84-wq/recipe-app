/**
 * The frame of every main tab: the big title (and, on Home, the avatar on the right; no streak or XP
 * pills in any header). As you scroll, the title shrinks and scrolls away, and a small bar
 * (blurred background, the title centred) fades in under the clock so nothing is left half cut off
 * there. The bottom leaves room for the tab bar.
 *
 *   <TabScreen title="Groceries">…</TabScreen>
 *   <TabScreen title="A page" back>…</TabScreen>   a pushed page: a back button above the title
 */
import { IconButton } from './ui/IconButton';
import { Children, isValidElement, useEffect, useState, type ReactNode } from 'react';
import { BlurView } from 'expo-blur';
import { RefreshControl, StyleSheet, View, type ScrollViewProps } from 'react-native';
import { router } from 'expo-router';
import { Text } from './Text';
import Animated, { Extrapolation, interpolate, useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withSpring, type SharedValue } from 'react-native-reanimated';
import { enter, MAX_STAGGERED, springs } from '../motion';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { onTabReselect, useTabBarSpace } from '../navigation/tabs';
import { TopFade } from './TopFade';

/** Height of the small bar under the status bar. */
export const BAR = 44;
/** Height of the large title row. */
const TITLE = 56;

type Props = Omit<ScrollViewProps, 'children'> & {
  title: string;
  /** A short friendly line above the title, e.g. "Good evening, Sam". */
  kicker?: string;
  /** What sits right of the big title (nothing by default). */
  right?: ReactNode;
  /** A page pushed over the tabs : a back button above the title. */
  back?: boolean;
  children: ReactNode;
  /** Widest the content gets on big screens. */
  maxWidth?: number;
  /** A custom header in place of the kicker + title row (the title still shows in the small bar). */
  header?: ReactNode;
  /** With `header`: a row above it (Home's avatar and streak). It fades out first, before it reaches the clock. */
  headerTop?: ReactNode;
  /** This screen's tab (e.g. "(recipes)"): tapping that tab again scrolls back to the top. */
  scrollToTopTab?: string;
  /** Floats above the page and stays put while it scrolls (e.g. a round + button). */
  overlay?: ReactNode;
  /** Pull to refresh: three dots spring out as you pull and hop while it loads. */
  onRefresh?: () => Promise<void>;
  /** Sits under the title and, once scrolled up to the small bar, stays pinned under it (e.g. Plan's week). */
  sticky?: ReactNode;
};

export function TabScreen({ title, kicker, right = null, back = false, children, maxWidth = 700, header, headerTop, scrollToTopTab, overlay, onRefresh, sticky, contentContainerStyle, ...rest }: Props) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const y = useSharedValue(0);
  const reduceMotion = useReducedMotion();
  // Sections fade in only while the screen first appears. Anything that turns up later (items added from a
  // sheet while this tab was hidden) is simply there: on the iPhone an entering animation on a screen you
  // can't see never runs, and the new section stayed invisible (Groceries looked empty after adding).
  const [arriving, setArriving] = useState(true);
  useEffect(() => {
    const id = setTimeout(() => setArriving(false), 600);
    return () => clearTimeout(id);
  }, []);
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  useEffect(() => {
    if (!scrollToTopTab) return;
    return onTabReselect((tab) => {
      if (tab === scrollToTopTab) scrollRef.current?.scrollTo({ y: 0, animated: true });
    });
  }, [scrollToTopTab, scrollRef]);
  const onScroll = useAnimatedScrollHandler((e) => {
    y.set(e.contentOffset.y);
  });
  // The small bar fades in as the large title slides under it.
  const fadeAt = header ? BAR + 20 : kicker ? TITLE + 20 : TITLE;
  // The big title shrinks and fades as you scroll up.
  const titleStyle = useAnimatedStyle(() => {
    const v = y.get();
    return {
      // Full ink while readable; it only fades in the last stretch before the small bar covers it.
      opacity: interpolate(v, [fadeAt - 32, fadeAt - 8], [1, 0], Extrapolation.CLAMP),
      transform: [{ scale: interpolate(v, [0, fadeAt], [1, 0.92], Extrapolation.CLAMP) }, { translateY: interpolate(v, [0, fadeAt], [0, 10], Extrapolation.CLAMP) }],
    };
  });
  // A custom header is two rows, so each one is gone before it would be half under the clock or the bar.
  const topRowStyle = useAnimatedStyle(() => ({ opacity: interpolate(y.get(), [0, 14], [1, 0], Extrapolation.CLAMP) }));
  // Its top row starts right under the clock: no fade over it until you scroll.
  const statusStyle = useAnimatedStyle(() => ({ opacity: interpolate(y.get(), [0, 14], [0, 1], Extrapolation.CLAMP) }));
  // The small bar, like iOS: its blurred background as soon as anything scrolls under it, its title
  // once the big title has gone.
  const barStyle = useAnimatedStyle(() => ({ opacity: interpolate(y.get(), [0, 24], [0, 1], Extrapolation.CLAMP) }));
  const barTitleStyle = useAnimatedStyle(() => ({ opacity: interpolate(y.get(), [fadeAt - 24, fadeAt], [0, 1], Extrapolation.CLAMP) }));
  // The sticky part: scrolls with the page until it reaches the small bar, then stays right under it
  // (it never slides under the bar's title).
  const stickyTop = useSharedValue(0);
  const stickyStyle = useAnimatedStyle(() => ({ transform: [{ translateY: Math.max(0, y.get() - (stickyTop.get() - insets.top - BAR)) }] }));
  const [refreshing, setRefreshing] = useState(false);
  const refresh = onRefresh
    ? async () => {
        setRefreshing(true);
        try {
          await onRefresh();
        } finally {
          setRefreshing(false);
        }
      }
    : undefined;

  return (
    <View style={{ flex: 1, backgroundColor: t.c.bg }}>
      <Animated.ScrollView
        {...rest}
        ref={scrollRef}
        onScroll={onScroll}
        scrollEventThrottle={16}
        // Only a screen with pull to refresh bounces at the top.
        bounces={!!refresh}
        refreshControl={refresh ? <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor="transparent" colors={['transparent']} progressBackgroundColor="transparent" progressViewOffset={insets.top} /> : undefined}
        overScrollMode="never"
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustContentInsets={false}
        style={{ flex: 1, backgroundColor: t.c.bg }}
        contentContainerStyle={[
          { paddingTop: insets.top + 12, paddingHorizontal: t.layout.screen, paddingBottom: tabSpace, width: '100%', maxWidth, alignSelf: 'center' },
          contentContainerStyle,
        ]}
      >
        {back && (
          <View style={styles.back}>
            <IconButton icon="back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
          </View>
        )}
        {header ? (
          <>
            {headerTop ? <Animated.View style={topRowStyle}>{headerTop}</Animated.View> : null}
            <Animated.View style={[{ transformOrigin: 'left top' }, titleStyle]}>{header}</Animated.View>
          </>
        ) : (
        <View style={styles.titleRow}>
          <Animated.View style={[{ flex: 1, transformOrigin: 'left bottom' }, titleStyle]}>
            {kicker ? (
              <Text style={[t.type.callout, { color: t.c.ink2, ...t.fonts.semibold }]} testID="screen-kicker">
                {kicker}
              </Text>
            ) : null}
            <Text style={[t.type.display, { color: t.c.ink }]} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
              {title}
            </Text>
          </Animated.View>
          {right ? <View style={styles.actions}>{right}</View> : null}
        </View>
        )}
        {sticky ? (
          <Animated.View onLayout={(e) => stickyTop.set(e.nativeEvent.layout.y)} style={[styles.sticky, { backgroundColor: t.c.bg, marginHorizontal: -t.layout.screen, paddingHorizontal: t.layout.screen }, stickyStyle]}>
            <Animated.View entering={arriving ? enter(0, reduceMotion) : undefined}>{sticky}</Animated.View>
          </Animated.View>
        ) : null}
        {/* The first time the screen opens, its sections fade in and rise 8pt one after another
            (30 ms apart, the first 8). Tabs stay mounted, so coming back doesn't replay it. */}
        {/* Each wrapper keeps its own section's key, so a section showing up never takes over another's wrapper. */}
        {Children.toArray(children).map((child, i) =>
          i < MAX_STAGGERED ? (
            <Animated.View key={isValidElement(child) && child.key != null ? child.key : i} entering={arriving ? enter(i, reduceMotion) : undefined}>
              {child}
            </Animated.View>
          ) : (
            child
          ),
        )}
      </Animated.ScrollView>

      {refresh ? <PullDots y={y} top={insets.top} refreshing={refreshing} /> : null}
      {overlay}
      {/* Behind the clock: solid, then a short fade (no separate header bar: the big title simply scrolls away). */}
      <Animated.View pointerEvents="none" style={[styles.status, { height: insets.top + 18 }, statusStyle]} testID="screen-status">
        <TopFade color={t.c.bg} />
      </Animated.View>
      {/* Scrolled: the small bar, so the big header never shows half cut off under the clock. */}
      <Animated.View pointerEvents="none" style={[styles.bar, { top: 0, height: insets.top + BAR, paddingTop: insets.top, borderBottomColor: t.c.hairline }, barStyle]} testID="screen-bar">
        {/* Nearly solid page color over the blur, so photos and orange buttons under it never tint it. */}
        <BlurView intensity={40} tint={t.isDark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: t.c.bg, opacity: 0.94 }]} />
        <Animated.View style={barTitleStyle}>
          <Text style={[t.type.headline, { color: t.c.ink }]} numberOfLines={1}>
            {title}
          </Text>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

/**
 * Pull to refresh: the phone's own pull (its spinner is invisible), with three dots in the gap that grow
 * as you pull and hop while it loads. Reduce Motion: they only fade in.
 */
function PullDots({ y, top, refreshing }: { y: SharedValue<number>; top: number; refreshing: boolean }) {
  const place = useAnimatedStyle(() => {
    const pull = Math.max(0, -y.get());
    return { opacity: interpolate(pull, [12, 44], [0, 1], Extrapolation.CLAMP), transform: [{ translateY: top + pull / 2 }] };
  });
  return (
    <Animated.View pointerEvents="none" style={[styles.pull, place]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {[0, 1, 2].map((i) => (
        <PullDot key={i} index={i} y={y} refreshing={refreshing} />
      ))}
    </Animated.View>
  );
}
function PullDot({ index, y, refreshing }: { index: number; y: SharedValue<number>; refreshing: boolean }) {
  const t = useTheme();
  const reduce = useReducedMotion();
  const hop = useSharedValue(0);
  useEffect(() => {
    if (refreshing && !reduce) hop.set(withDelay(index * 110, withRepeat(withSequence(withSpring(1, springs.snappy), withSpring(0, springs.snappy)), -1, false)));
    else hop.set(withSpring(0, springs.settle));
  }, [refreshing, reduce, index, hop]);
  const style = useAnimatedStyle(() => {
    // One after another as you pull.
    const grown = reduce ? 1 : interpolate(-y.get(), [16 + index * 12, 46 + index * 12], [0.2, 1], Extrapolation.CLAMP);
    return { transform: [{ translateY: -7 * hop.get() }, { scale: refreshing ? 1 : grown }] };
  });
  return <Animated.View style={[styles.pullDot, { backgroundColor: t.c.ink2 }, style]} />;
}

const styles = StyleSheet.create({
  pull: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 8 },
  pullDot: { width: 8, height: 8, borderRadius: 4 },
  back: { flexDirection: 'row', marginBottom: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', minHeight: 48, marginBottom: 20, gap: 12 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  status: { position: 'absolute', top: 0, left: 0, right: 0 },
  // Above the sections that scroll up under it.
  sticky: { zIndex: 1 },
  bar: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 56, borderBottomWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
});
