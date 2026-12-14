/**
 * Small helpers around the native tab bar (app/(tabs)/_layout.tsx): its height, the room a scrolling
 * tab leaves under its content, and "this tab was tapped again" (scroll back to the top).
 */
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Height of the iOS tab bar above the home indicator. */
export const TAB_BAR_HEIGHT = 49;

/** The bar's full height on this phone (bar + home indicator area). */
export function useTabBarHeight() {
  const insets = useSafeAreaInsets();
  return TAB_BAR_HEIGHT + insets.bottom;
}

/** Room a scrolling tab screen leaves at the bottom, so its last item never hides behind the bar. */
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
export function emitTabReselect(tab: string) {
  reselectListeners.forEach((fn) => fn(tab));
}
