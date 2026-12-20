/**
 * How stamping feels, in one place for every hold-to-stamp screen (the kitchen deal and the finish screen):
 * while the button is held the thing being stamped shakes more the longer you hold (`hold`, 0 to 1, goes to the
 * HoldButton's `progress`); when the stamp lands the whole screen jolts once (`landed`, goes to the Stamp's `onImpact`).
 * The hold time, the buzz and the landing's haptics come from HoldButton and Stamp, which both screens use.
 */
import { useAnimatedStyle, useFrameCallback, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';

export function useStampFeel() {
  const reduce = useReducedMotion();
  const hold = useSharedValue(0);
  const clock = useSharedValue(0);
  const slam = useSharedValue(0);
  useFrameCallback((f) => {
    if (hold.get() > 0) clock.set(f.timeSinceFirstFrame);
  });
  /** On the thing being stamped. */
  const shake = useAnimatedStyle(() => {
    const amp = reduce ? 0 : hold.get() * hold.get() * 4;
    const t = clock.get();
    return { transform: [{ translateX: Math.sin(t * 0.09) * amp }, { translateY: Math.cos(t * 0.13) * amp * 0.6 }, { rotate: `${Math.sin(t * 0.07) * amp * 0.35}deg` }] };
  });
  /** On the whole screen. */
  const jolt = useAnimatedStyle(() => ({ transform: [{ translateX: slam.get() }] }));
  const landed = () => {
    if (!reduce) slam.set(withSequence(withTiming(-7, { duration: 28 }), withTiming(6, { duration: 40 }), withTiming(-3, { duration: 40 }), withTiming(0, { duration: 50 })));
  };
  return { hold, shake, jolt, landed };
}
