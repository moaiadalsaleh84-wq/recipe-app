/**
 * Small helpers around the native tab bar (app/(tabs)/_layout.tsx): its height, the room a scrolling
 * tab leaves under its content, and "this tab was tapped again" (scroll back to the top).
 */
import { useState } from 'react';
import { Platform } from 'react-native';
import { initialWindowMetrics, useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Height of the iOS tab bar above the home indicator. iOS 26's floating Liquid Glass bar is taller
 * than the classic 49pt one.
 */
export const TAB_BAR_HEIGHT = Platform.OS === 'ios' && parseInt(String(Platform.Version), 10) >= 26 ? 62 : 49;

/** The bar's full height on this phone (bar + home indicator area). */
export function useTabBarHeight() {
  const insets = useSafeAreaInsets();
  // Inside a tab, the safe area can come back without the home indicator (0 at the bottom), which
  // left the last card under the bar on the iPhone. Use the phone's own bottom inset as well.
  const bottom = Math.max(insets.bottom, initialWindowMetrics?.insets.bottom ?? 0);
  return TAB_BAR_HEIGHT + bottom;
}

/**
 * Where the tab bar starts, measured from the bottom of the screen. Inside a tab, iOS's own safe area
 * usually includes the bar: that's the real number (adding the bar's height to it again left Discover's text
 * floating too high). When it doesn't, the usual height is used. It keeps the first real number it gets.
 */
export function useTabBarTop() {
  const insets = useSafeAreaInsets();
  const phone = initialWindowMetrics?.insets.bottom ?? 0;
  const [bar, setBar] = useState<number | null>(null);
  const measured = Platform.OS === 'ios' && insets.bottom >= phone + 40 ? insets.bottom : null;
  if (measured !== null && measured !== bar) setBar(measured);
  return bar ?? measured ?? TAB_BAR_HEIGHT + phone;
}

/** Room a scrolling tab screen leaves at the bottom: the tab bar's height + 24pt, so the last item never hides behind the bar. */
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
export function emitTabReselect(tab: string) {
  reselectListeners.forEach((fn) => fn(tab));
}
