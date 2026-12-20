/**
 * Small or zoomed iPhones (an SE, or Display Zoom at "Larger Text", about 320 wide): headlines and spacing get
 * smaller. Reading text keeps its size, and a page that still doesn't fit scrolls.
 */
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export function useCompact() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  return width < 375 || height - insets.top - insets.bottom < 700;
}

/** A 40 or 50 point headline on a compact screen. */
export const smallHead = { fontSize: 30, lineHeight: 33, letterSpacing: -0.45 };
