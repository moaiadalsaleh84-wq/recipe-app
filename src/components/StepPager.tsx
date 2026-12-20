/**
 * Cook mode's steps, on the phone's own pager (react-native-pager-view): swipe between steps with your
 * finger, or the buttons move it. `page` is the truth: the pager follows it, and a swipe reports back
 * with `onSwipe`. The browser preview uses StepPager.web.tsx (no swiping there).
 *
 * The buttons never slide two steps past each other (that showed pieces of both texts at once, like "Mel Melt"):
 * the old step fades away, then the new one comes in alone from the side. A swipe has a gap between the pages.
 */
import { useEffect, useRef, type ReactNode } from 'react';
import { View } from 'react-native';
import PagerView from 'react-native-pager-view';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

export type StepPagerProps = { page: number; count: number; onSwipe: (page: number) => void; renderPage: (page: number) => ReactNode };

export function StepPager({ page, count, onSwipe, renderPage }: StepPagerProps) {
  const reduce = useReducedMotion();
  const pager = useRef<PagerView>(null);
  // Where the pager is or is heading.
  const at = useRef(page);
  // Pages the buttons moved to: the pager reports those too, and they aren't swipes.
  const asked = useRef<number[]>([]);
  const opacity = useSharedValue(1);
  const shift = useSharedValue(0);

  const show = (dir: number) => {
    asked.current.push(at.current);
    pager.current?.setPageWithoutAnimation(at.current);
    shift.set(dir * 28);
    opacity.set(withTiming(1, { duration: 160, easing: Easing.out(Easing.cubic) }));
    shift.set(withSpring(0, { damping: 26, stiffness: 320 }));
  };
  useEffect(() => {
    if (at.current === page) return;
    const dir = page > at.current ? 1 : -1;
    at.current = page;
    if (reduce) {
      asked.current.push(page);
      pager.current?.setPageWithoutAnimation(page);
      return;
    }
    // Tapping again before it has landed just goes on to the newest step.
    opacity.set(withTiming(0, { duration: 80, easing: Easing.in(Easing.quad) }, (done) => {
      if (done) scheduleOnRN(show, dir);
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, reduce]);
  const style = useAnimatedStyle(() => ({ flex: 1, opacity: opacity.get(), transform: [{ translateX: shift.get() }] }));

  return (
    <Animated.View style={style}>
      <PagerView
        ref={pager}
        style={{ flex: 1 }}
        initialPage={page}
        pageMargin={24}
        onPageScrollStateChanged={(e) => {
          if (e.nativeEvent.pageScrollState === 'dragging') asked.current = [];
        }}
        onPageSelected={(e) => {
          const p = e.nativeEvent.position;
          const i = asked.current.indexOf(p);
          if (i >= 0) {
            asked.current.splice(0, i + 1);
            return;
          }
          if (p === at.current) return;
          at.current = p;
          onSwipe(p);
        }}
      >
        {Array.from({ length: count }, (_, i) => (
          <View key={i} style={{ flex: 1 }} collapsable={false}>
            {/* The steps next to this one are ready before you swipe to them. */}
            {Math.abs(i - page) <= 2 ? renderPage(i) : null}
          </View>
        ))}
      </PagerView>
    </Animated.View>
  );
}
