import type { BottomTabBarProps } from 'expo-router/tabs';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptics } from '../lib/haptics';
import { PRESS, popTo, springs, usePress } from '../motion';
import { fonts, night, roles, type as typeScale, radii } from '../theme';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

/** One entry per tab folder in src/app/(tabs), in order. Each tab has its own color. */
const tabs: Record<string, { label: string; icon: IconName; color: string; tint: string; line: string }> = {
  // One color for every tab: the selected one is brand orange, the others inkSoft.
  '(recipes)': { label: 'Home', icon: 'house', color: roles.brand, tint: roles.brandSoft, line: night.pinkLine },
  explore: { label: 'Explore', icon: 'compass', color: roles.brand, tint: roles.brandSoft, line: night.pinkLine },
  cookbook: { label: 'Cookbook', icon: 'bookClosed', color: roles.brand, tint: roles.brandSoft, line: night.pinkLine },
  plan: { label: 'Plan', icon: 'calendar', color: roles.brand, tint: roles.brandSoft, line: night.pinkLine },
  groceries: { label: 'Groceries', icon: 'bag', color: roles.brand, tint: roles.brandSoft, line: night.pinkLine },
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
 * the bar's full height plus 36pt.
 */
export function useTabBarSpace() {
  return useTabBarHeight() + 36;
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
 * that color, and its label turns cream and bold.
 * Switching: the square slides to the new tab with a spring while its color blends, and the new
 * icon pops (1 → 1.15 → 1). Each tab presses in like every button. All on the UI thread.
 * Reduce Motion: the square moves without sliding and the icon doesn't pop.
 */
export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const routes = state.routes.filter((r) => tabs[r.name]);
  const activeKey = state.routes[state.index]?.key;
  const activeIndex = Math.max(0, routes.findIndex((r) => r.key === activeKey));
  const [width, setWidth] = useState(0);
  const pos = useSharedValue(activeIndex);
  useEffect(() => {
    pos.set(reduce ? activeIndex : withSpring(activeIndex, springs.snappy));
  }, [activeIndex, reduce, pos]);

  const open = (key: string, name: string) => {
    const e = emitter.emit({ type: 'tabPress', target: key, canPreventDefault: true });
    if (e.defaultPrevented) return;
    if (key === activeKey) reselectListeners.forEach((fn) => fn(name));
    else navigateToTab(key);
  };

  // The sliding square: centered in its tab, its tint and border blending between tab colors.
  const n = routes.length;
  const tabW = width > 0 ? (width - BAR_PAD * 2) / n : 0;
  const tints = routes.map((r) => tabs[r.name].tint);
  const lines = routes.map((r) => tabs[r.name].line);
  const steps = routes.map((_, i) => i);
  const square = useAnimatedStyle(() => ({
    opacity: tabW > 0 ? 1 : 0,
    backgroundColor: n > 1 ? interpolateColor(pos.get(), steps, tints) : tints[0],
    borderColor: n > 1 ? interpolateColor(pos.get(), steps, lines) : lines[0],
    transform: [{ translateX: BAR_PAD + pos.get() * tabW + (tabW - SQUARE_W) / 2 }],
  }));

  return (
    <View style={[styles.bar, { paddingBottom: bottomPad(insets.bottom) }]} accessibilityRole="tablist" onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <Animated.View pointerEvents="none" style={[styles.square, styles.squareFill, square]} />
      {routes.map((route) => {
        const tab = tabs[route.name];
        const selected = route.key === activeKey;
        return (
          <TabButton
            key={route.key}
            label={tab.label}
            icon={tab.icon}
            color={tab.color}
            selected={selected}
            onPress={() => {
              if (!selected) haptics.select();
              open(route.key, route.name);
            }}
          />
        );
      })}
    </View>
  );
}

function TabButton({ label, icon, color, selected, onPress }: { label: string; icon: IconName; color: string; selected: boolean; onPress: () => void }) {
  const reduce = useReducedMotion();
  const press = usePress({ scale: PRESS.small });
  const pop = useSharedValue(1);
  const was = useRef(selected);
  useEffect(() => {
    if (selected && !was.current) pop.set(popTo(1.15, reduce));
    was.current = selected;
  }, [selected, reduce, pop]);
  const iconPop = useAnimatedStyle(() => ({ transform: [{ scale: pop.get() }] }));
  return (
    <AnimatedPressable
      accessibilityRole="tab"
      aria-selected={selected}
      accessibilityLabel={label}
      testID={`tab-${label.toLowerCase()}`}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={onPress}
      style={[styles.tab, press.style]}
    >
      <Animated.View style={[styles.square, styles.iconSpot, iconPop]}>
        <Icon name={icon} size={26} color={selected ? color : roles.inkSoft} />
      </Animated.View>
      <Text style={[styles.label, selected ? styles.labelOn : styles.labelOff]} numberOfLines={1} maxFontSizeMultiplier={1.1}>
        {label}
      </Text>
    </AnimatedPressable>
  );
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const BAR_PAD = 6;
const SQUARE_W = 48;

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
    borderTopColor: roles.line,
    paddingTop: 8,
    paddingHorizontal: BAR_PAD,
  },
  // Five equal tabs: the same width whether selected or not.
  tab: { flex: 1, alignItems: 'center', gap: 4, height: TAB_BAR_HEIGHT - 8, minWidth: 0 },
  square: { width: SQUARE_W, height: 36, alignItems: 'center', justifyContent: 'center' },
  // The one sliding square, behind the icons (same top as the icon spot).
  squareFill: { position: 'absolute', top: 8, left: 0, borderRadius: radii.thumbnail, borderWidth: 1.5, borderCurve: 'continuous' },
  iconSpot: { zIndex: 1 },
  label: { ...typeScale.tab },
  labelOn: { fontFamily: fonts.extrabold, color: roles.brand },
  labelOff: { color: roles.inkSoft },
});
