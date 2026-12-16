/** The browser preview's stand-in for the phone's pager: the same pages, moved by the buttons only. */
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { EASE_IN_OUT } from '../motion';
import type { StepPagerProps } from './StepPager';

const SLIDE_MS = 300;

export function StepPager({ page, count, renderPage }: StepPagerProps) {
  const reduce = useReducedMotion();
  const [width, setWidth] = useState(0);
  const x = useSharedValue(page);
  const at = useRef(page);
  const sentAt = useRef(0);
  useEffect(() => {
    if (at.current === page) return;
    const now = Date.now();
    const slide = !reduce && Math.abs(page - at.current) === 1 && now - sentAt.current > SLIDE_MS;
    at.current = page;
    sentAt.current = now;
    x.set(slide ? withTiming(page, { duration: SLIDE_MS, easing: EASE_IN_OUT }) : page);
  }, [page, reduce, x]);
  const row = useAnimatedStyle(() => ({ transform: [{ translateX: -x.get() * width }] }));
  return (
    <View style={{ flex: 1, overflow: 'hidden' }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <Animated.View style={[{ flex: 1, flexDirection: 'row', width: width * count }, row]}>
        {Array.from({ length: count }, (_, i) => (
          <View key={i} style={{ width }} aria-hidden={i !== page}>
            {Math.abs(i - page) <= 2 ? renderPage(i) : null}
          </View>
        ))}
      </Animated.View>
    </View>
  );
}
