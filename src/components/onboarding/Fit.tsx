/**
 * Onboarding is drawn for a 390 × 844 iPhone. On a smaller screen (an SE, or Display Zoom, which acts like 320 wide)
 * the whole page is laid out bigger and shrunk to fit, so the headline, rows and gaps all get tighter together and
 * nothing has to scroll.
 */
import { createContext, useContext, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenScale } from '../brio/Screen';

const WIDTH = 390;
/** The design's height between the clock and the home indicator (844 − 47 − 34). */
const ROOM = 763;

const Canvas = createContext<{ width: number; height: number } | null>(null);

/** The size the page is laid out at: use it instead of the window's inside onboarding. */
export function useCanvas() {
  const window = useWindowDimensions();
  return useContext(Canvas) ?? window;
}

export function Fit({ children }: { children: ReactNode }) {
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const fit = Math.min(1, window.width / WIDTH, (window.height - insets.top - insets.bottom) / ROOM);
  // A hair too small isn't worth softening the text for.
  const k = fit > 0.98 ? 1 : fit;
  const size = { width: window.width / k, height: window.height / k };
  return (
    <View style={styles.window}>
      <View style={[size, { transform: [{ scale: k }], transformOrigin: 'top left' }]}>
        <SafeAreaInsetsContext.Provider value={{ top: insets.top / k, bottom: insets.bottom / k, left: insets.left / k, right: insets.right / k }}>
          <ScreenScale.Provider value={k}>
            <Canvas.Provider value={size}>{children}</Canvas.Provider>
          </ScreenScale.Provider>
        </SafeAreaInsetsContext.Provider>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ window: { flex: 1, overflow: 'hidden' } });
