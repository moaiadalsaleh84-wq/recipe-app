/**
 * The frame of every main tab: the big title (and, on Home, the avatar on the right; no streak or XP
 * pills in any header). As you scroll, the title shrinks and scrolls away, and a small bar
 * (blurred background, the title centred) fades in under the clock so nothing is left half cut off
 * there. The bottom leaves room for the tab bar.
 *
 *   <TabScreen title="Groceries">…</TabScreen>
 *   <TabScreen title="A page" back>…</TabScreen>   a pushed page: a back button above the title
 */
import { Children, useEffect, useState, type ReactNode } from 'react';
import { BlurView } from 'expo-blur';
import { RefreshControl, StyleSheet, View, type ScrollViewProps } from 'react-native';
import { Mascot } from './mascot/Fox';
import { router } from 'expo-router';
import { RoundButton } from './night';
import { Text } from './Text';
import Animated, { Extrapolation, interpolate, useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle, useReducedMotion, useSharedValue } from 'react-native-reanimated';
import { enter, MAX_STAGGERED } from '../motion';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { onTabReselect, useTabBarSpace } from '../navigation/tabs';
import { TopFade } from './TopFade';

/** The pull-to-refresh fox's height. */
const PULL_FOX = 60;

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
  /** Pull to refresh: the fox peeks down from the top while you pull, and stays while it works. */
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
  const fadeAt = header ? BAR : kicker ? TITLE + 20 : TITLE;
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
  const statusStyle = useAnimatedStyle(() => ({ opacity: header ? interpolate(y.get(), [0, 14], [0, 1], Extrapolation.CLAMP) : 1 }));
  // The small bar, like iOS: its blurred background as soon as anything scrolls under it, its title
  // once the big title has gone.
  const barStyle = useAnimatedStyle(() => ({ opacity: interpolate(y.get(), [0, 24], [0, 1], Extrapolation.CLAMP) }));
  const barTitleStyle = useAnimatedStyle(() => ({ opacity: interpolate(y.get(), [fadeAt - 24, fadeAt], [0, 1], Extrapolation.CLAMP) }));
  // The sticky part: scrolls with the page until it reaches the small bar, then stays right under it
  // (it never slides under the bar's title).
  const stickyTop = useSharedValue(0);
  const stickyStyle = useAnimatedStyle(() => ({ transform: [{ translateY: Math.max(0, y.get() - (stickyTop.get() - insets.top - BAR)) }] }));
  // Pull to refresh: the fox peeks down from under the clock as the gap opens, standing on the page's
  // top edge, and waves (a little wiggle that follows your pull). Refreshing: he cheers.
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
  const foxStyle = useAnimatedStyle(() => {
    const pull = Math.min(PULL_FOX + 24, Math.max(0, -y.get()));
    const wave = Math.sin(pull / 9) * 7 * Math.min(1, pull / 30);
    return { opacity: pull > 4 ? 1 : 0, transform: [{ translateY: Math.min(pull, PULL_FOX + 8) - PULL_FOX }, { rotate: `${wave}deg` }] };
  });

  return (
    <View style={{ flex: 1, backgroundColor: t.colors.background }}>
      <Animated.ScrollView
        {...rest}
        ref={scrollRef}
        onScroll={onScroll}
        scrollEventThrottle={16}
        // Only a screen with pull to refresh bounces at the top (the fox fills that space).
        bounces={!!refresh}
        refreshControl={refresh ? <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor="transparent" colors={['transparent']} progressBackgroundColor="transparent" /> : undefined}
        overScrollMode="never"
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustContentInsets={false}
        style={{ flex: 1, backgroundColor: t.colors.background }}
        contentContainerStyle={[
          { paddingTop: insets.top + 10, paddingHorizontal: t.layout.screen, paddingBottom: tabSpace, width: '100%', maxWidth, alignSelf: 'center' },
          contentContainerStyle,
        ]}
      >
        {back && (
          <View style={styles.back}>
            <RoundButton icon="back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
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
              <Text style={[t.type.subhead, { color: t.colors.secondaryLabel, fontFamily: t.fonts.semibold }]} testID="screen-kicker">
                {kicker}
              </Text>
            ) : null}
            <Text style={[t.type.largeTitle, { color: t.colors.label }]} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
              {title}
            </Text>
          </Animated.View>
          {right ? <View style={styles.actions}>{right}</View> : null}
        </View>
        )}
        {sticky ? (
          <Animated.View onLayout={(e) => stickyTop.set(e.nativeEvent.layout.y)} style={[styles.sticky, { backgroundColor: t.colors.background, marginHorizontal: -t.layout.screen, paddingHorizontal: t.layout.screen }, stickyStyle]}>
            <Animated.View entering={enter(0, reduceMotion)}>{sticky}</Animated.View>
          </Animated.View>
        ) : null}
        {/* The first time the screen opens, its sections fade in and rise 8pt one after another
            (40 ms apart, the first 6). Tabs stay mounted, so coming back doesn't replay it. */}
        {Children.toArray(children).map((child, i) =>
          i < MAX_STAGGERED ? (
            <Animated.View key={i} entering={enter(i, reduceMotion)}>
              {child}
            </Animated.View>
          ) : (
            child
          ),
        )}
      </Animated.ScrollView>

      {refresh && (
        <Animated.View pointerEvents="none" style={[styles.pullFox, { top: insets.top }, foxStyle]}>
          <Mascot pose={refreshing ? 'fistpump' : 'hello'} size={PULL_FOX} mood={refreshing ? 'lively' : 'still'} popIn={false} talk={false} />
        </Animated.View>
      )}
      {overlay}
      {/* Behind the clock: solid, then a short fade (no separate header bar: the big title simply scrolls away). */}
      <Animated.View pointerEvents="none" style={[styles.status, { height: insets.top + 18 }, statusStyle]} testID="screen-status">
        <TopFade color={t.colors.background} />
      </Animated.View>
      {/* Scrolled: the small bar, so the big header never shows half cut off under the clock. */}
      <Animated.View pointerEvents="none" style={[styles.bar, { top: 0, height: insets.top + BAR, paddingTop: insets.top, borderBottomColor: t.colors.separator }, barStyle]} testID="screen-bar">
        <BlurView intensity={40} tint={t.isDark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: t.colors.background, opacity: 0.72 }]} />
        <Animated.View style={barTitleStyle}>
          <Text style={[t.type.headline, { color: t.colors.label }]} numberOfLines={1}>
            {title}
          </Text>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  back: { flexDirection: 'row', marginBottom: 8 },
  pullFox: { position: 'absolute', alignSelf: 'center', transformOrigin: 'bottom' },
  titleRow: { flexDirection: 'row', alignItems: 'center', minHeight: 48, marginBottom: 18, gap: 12 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  status: { position: 'absolute', top: 0, left: 0, right: 0 },
  // Above the sections that scroll up under it.
  sticky: { zIndex: 1 },
  bar: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 64, borderBottomWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
});
