/**
 * For full-screen pop-ups (the streak, the weekly challenge): swipe down anywhere to close. The page
 * follows your finger and springs back if you let go early. Reduce Motion: it doesn't move, but still closes.
 */
import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { EASE_OUT, springs } from '../motion';

const FAR = 110;
const FAST = 900;

export function SwipeDown({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const { height } = useWindowDimensions();
  const reduce = useReducedMotion();
  const y = useSharedValue(0);
  const pan = Gesture.Pan()
    .activeOffsetY(14)
    .failOffsetY(-10)
    .failOffsetX([-24, 24])
    .onUpdate((e) => {
      if (!reduce) y.set(Math.max(0, e.translationY));
    })
    .onEnd((e) => {
      if (e.translationY > FAR || (e.translationY > 30 && e.velocityY > FAST)) {
        if (!reduce) y.set(withTiming(height, { duration: 220, easing: EASE_OUT }));
        scheduleOnRN(onClose);
      } else y.set(withSpring(0, springs.sheet));
    });
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.fill, style]} testID="swipe-down">
        {children}
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
