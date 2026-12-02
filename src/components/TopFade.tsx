import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { night } from '../theme';

/**
 * The top safe-area fade for screens without a header bar: solid page color behind the clock, then
 * a short fade, so content scrolling up never shows under the time and battery. Put it last in the
 * screen (above the scroll view). It ignores touches.
 */
export function TopFade({ color = night.bg, extra = 18, scrollY }: { color?: string; /** How far the fade reaches below the safe area. */ extra?: number; /** Screens that start with a photo under the clock: the fade appears only once you scroll. */ scrollY?: SharedValue<number> }) {
  const insets = useSafeAreaInsets();
  const solid = Math.max(insets.top, 12);
  const show = useAnimatedStyle(() => ({ opacity: scrollY ? interpolate(scrollY.get(), [0, 80], [0, 1], Extrapolation.CLAMP) : 1 }));
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { bottom: undefined, height: solid + extra }, show]}>
      <LinearGradient pointerEvents="none" colors={[color, color, `${color}00`]} locations={[0, solid / (solid + extra), 1]} style={StyleSheet.absoluteFill} />
    </Animated.View>
  );
}
