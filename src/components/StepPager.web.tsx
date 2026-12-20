/** The browser preview's stand-in for the phone's pager: the same pages, moved by the buttons only (same fade-and-come-in as the phone). */
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { StepPagerProps } from './StepPager';

export function StepPager({ page, count, renderPage }: StepPagerProps) {
  const reduce = useReducedMotion();
  const [width, setWidth] = useState(0);
  const [shown, setShown] = useState(page);
  const at = useRef(page);
  const opacity = useSharedValue(1);
  const shift = useSharedValue(0);
  const show = (dir: number) => {
    setShown(at.current);
    shift.set(dir * 28);
    opacity.set(withTiming(1, { duration: 160, easing: Easing.out(Easing.cubic) }));
    shift.set(withSpring(0, { damping: 26, stiffness: 320 }));
  };
  useEffect(() => {
    if (at.current === page) return;
    const dir = page > at.current ? 1 : -1;
    at.current = page;
    if (reduce) {
      requestAnimationFrame(() => setShown(page));
      return;
    }
    opacity.set(withTiming(0, { duration: 80, easing: Easing.in(Easing.quad) }, (done) => {
      if (done) scheduleOnRN(show, dir);
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, reduce]);
  const row = useAnimatedStyle(() => ({ opacity: opacity.get(), transform: [{ translateX: shift.get() }] }));
  return (
    <View style={{ flex: 1, overflow: 'hidden' }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <Animated.View style={[{ flex: 1, flexDirection: 'row', width: width * count, marginLeft: -shown * width }, row]}>
        {Array.from({ length: count }, (_, i) => (
          <View key={i} style={{ width }} aria-hidden={i !== shown}>
            {Math.abs(i - shown) <= 2 ? renderPage(i) : null}
          </View>
        ))}
      </Animated.View>
    </View>
  );
}
