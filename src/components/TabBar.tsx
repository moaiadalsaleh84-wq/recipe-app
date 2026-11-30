import type { BottomTabBarProps } from 'expo-router/tabs';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptics } from '../lib/haptics';
import { EASE_CUBIC } from '../motion';
import { fonts, night } from '../theme';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

/** One entry per tab folder in src/app/(tabs), in order. Each tab has its own color. */
const tabs: Record<string, { label: string; icon: IconName; color: string; tint: string; line: string }> = {
  '(recipes)': { label: 'Home', icon: 'house', color: night.pink, tint: night.pinkTint, line: night.pinkLine },
  explore: { label: 'Explore', icon: 'compass', color: night.sky, tint: night.skyTint, line: night.skyLine },
  cookbook: { label: 'Cookbook', icon: 'bookClosed', color: night.saffron, tint: night.saffronTint, line: night.saffronLine },
  plan: { label: 'Plan', icon: 'calendar', color: night.green, tint: night.greenTint, line: night.greenLine },
  groceries: { label: 'Groceries', icon: 'bag', color: night.lilac, tint: night.lilacTint, line: night.lilacLine },
};

/** Height of the bar itself, above the home indicator. */
export const TAB_BAR_HEIGHT = 66;

/** The home-indicator room under the labels (the bar sits a little into the safe area, like iOS). */
function bottomPad(inset: number) {
  return Math.max(inset - 10, 8);
}

/** The bar's full height on this phone (bar + home indicator area). */
export function useTabBarHeight() {
  const insets = useSafeAreaInsets();
  return TAB_BAR_HEIGHT + bottomPad(insets.bottom);
}

/**
 * Room a scrolling tab screen leaves at the bottom, so its last item never hides behind the bar:
 * the bar's full height plus 24pt.
 */
export function useTabBarSpace() {
  return useTabBarHeight() + 24;
}

/** Tapping the tab you're already on: screens can listen (e.g. scroll back to the top). */
const reselectListeners = new Set<(tab: string) => void>();
export function onTabReselect(fn: (tab: string) => void) {
  reselectListeners.add(fn);
  return () => {
    reselectListeners.delete(fn);
  };
}

/**
 * The app's tab bar: five equal tabs on the page color under a thin divider. Every icon always
 * shows in its own color; the selected tab sits in a tinted rounded square with a thin border in
 * that color, and its label turns cream and bold. The square fades in (150 ms).
 */
export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const routes = state.routes.filter((r) => tabs[r.name]);
  const activeKey = state.routes[state.index]?.key;

  const open = (key: string, name: string) => {
    const e = emitter.emit({ type: 'tabPress', target: key, canPreventDefault: true });
    if (e.defaultPrevented) return;
    if (key === activeKey) reselectListeners.forEach((fn) => fn(name));
    else navigateToTab(key);
  };

  return (
    <View style={[styles.bar, { paddingBottom: bottomPad(insets.bottom) }]} accessibilityRole="tablist">
      {routes.map((route) => {
        const tab = tabs[route.name];
        const selected = route.key === activeKey;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            aria-selected={selected}
            accessibilityLabel={tab.label}
            testID={`tab-${tab.label.toLowerCase()}`}
            onPress={() => {
              if (!selected) haptics.select();
              open(route.key, route.name);
            }}
            style={styles.tab}
          >
            <TabSquare selected={selected} tint={tab.tint} line={tab.line}>
              <Icon name={tab.icon} size={26} color={tab.color} />
            </TabSquare>
            <Text style={[styles.label, selected ? styles.labelOn : styles.labelOff]} numberOfLines={1} maxFontSizeMultiplier={1.1}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function TabSquare({ selected, tint, line, children }: { selected: boolean; tint: string; line: string; children: React.ReactNode }) {
  const reduceMotion = useReducedMotion();
  const on = useSharedValue(selected ? 1 : 0);
  useEffect(() => {
    on.set(reduceMotion ? (selected ? 1 : 0) : withTiming(selected ? 1 : 0, { duration: 150, easing: EASE_CUBIC }));
  }, [selected, reduceMotion, on]);
  const fade = useAnimatedStyle(() => ({ opacity: on.get() }));
  return (
    <View style={styles.square}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.squareFill, { backgroundColor: tint, borderColor: line }, fade]} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  // Pinned to the bottom over the screen; the screens leave room for it (useTabBarSpace).
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    backgroundColor: night.bg,
    borderTopWidth: StyleSheet.hairlineWidth * 2,
    borderTopColor: 'rgba(243,239,232,0.09)',
    paddingTop: 8,
    paddingHorizontal: 6,
  },
  // Five equal tabs: the same width whether selected or not.
  tab: { flex: 1, alignItems: 'center', gap: 4, height: TAB_BAR_HEIGHT - 8, minWidth: 0 },
  square: { width: 48, height: 36, alignItems: 'center', justifyContent: 'center' },
  squareFill: { borderRadius: 11, borderWidth: 1.5, borderCurve: 'continuous' },
  label: { fontSize: 12, lineHeight: 15 },
  labelOn: { fontFamily: fonts.interSemi, color: night.text },
  labelOff: { fontFamily: fonts.inter, color: night.secondary },
});
