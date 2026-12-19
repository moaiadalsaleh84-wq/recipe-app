/**
 * Small helpers around the floating tab bar (components/brio/TabBar): where it sits, the room a scrolling tab leaves
 * under its content, and "this tab was tapped again" (scroll back to the top).
 */
import { initialWindowMetrics, useSafeAreaInsets } from 'react-native-safe-area-context';

/** The bar's own height: the glass pill and the round + beside it. */
export const TAB_BAR_HEIGHT = 64;

/** From the bottom of the screen to the bar: just inside the home indicator's area, as in the pictures. */
export function useTabBarBottom() {
  const insets = useSafeAreaInsets();
  // Inside a tab, the safe area can come back without the home indicator (0 at the bottom), so use the phone's own too.
  const phone = Math.max(insets.bottom, initialWindowMetrics?.insets.bottom ?? 0);
  return Math.max(phone - 10, 14);
}

/** From the bottom of the screen to the top of the bar. */
export function useTabBarHeight() {
  return useTabBarBottom() + TAB_BAR_HEIGHT;
}

/** Room every scrolling tab screen leaves at the bottom: up to the bar's top + 24pt, so the last item never hides behind it. */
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
