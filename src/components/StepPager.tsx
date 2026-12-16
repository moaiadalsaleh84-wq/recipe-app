/**
 * Cook mode's steps, on the phone's own pager (react-native-pager-view): swipe between steps with your
 * finger, or the buttons move it. `page` is the truth: the pager follows it, and a swipe reports back
 * with `onSwipe`. The browser preview uses StepPager.web.tsx (no swiping there).
 */
import { useEffect, useRef, type ReactNode } from 'react';
import { View } from 'react-native';
import PagerView from 'react-native-pager-view';
import { useReducedMotion } from 'react-native-reanimated';

export type StepPagerProps = { page: number; count: number; onSwipe: (page: number) => void; renderPage: (page: number) => ReactNode };

/** About how long the pager's own slide takes. */
const SLIDE_MS = 350;

export function StepPager({ page, count, onSwipe, renderPage }: StepPagerProps) {
  const reduce = useReducedMotion();
  const pager = useRef<PagerView>(null);
  // Where the pager is or is heading, and when it was last sent somewhere.
  const at = useRef(page);
  const sentAt = useRef(0);
  // Pages the buttons asked for: the pager reports those too, and they aren't swipes.
  const asked = useRef<number[]>([]);

  useEffect(() => {
    if (at.current === page) return;
    const now = Date.now();
    // Slide one step at a time. Tapping again before it has landed, or jumping further, goes straight there,
    // so two half steps never stay on screen.
    const slide = !reduce && Math.abs(page - at.current) === 1 && now - sentAt.current > SLIDE_MS;
    at.current = page;
    sentAt.current = now;
    asked.current.push(page);
    if (slide) pager.current?.setPage(page);
    else pager.current?.setPageWithoutAnimation(page);
  }, [page, reduce]);

  return (
    <PagerView
      ref={pager}
      style={{ flex: 1 }}
      initialPage={page}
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
  );
}
