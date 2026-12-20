/**
 * Only for the share practice (14–18), which is a drawing of an iPhone screen with a spotlight at fixed places:
 * on a smaller screen the drawing is shrunk as a whole. Ordinary pages never are (see brio/compact).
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
