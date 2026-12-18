/**
 * A pile of cards: one on top, the next one waiting behind it a little smaller. Raise `index` and the top card
 * slides off to the left while the next one comes forward (300 ms). Raising it again mid-way just carries on.
 * Reduce Motion: the old card fades away (150 ms) over the next one.
 */
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { EASE_OUT, reducedFade } from '../../motion';
import { swapMotion } from '../../theme/motion';

const SLIDE_MS = swapMotion.ms;
/** The waiting card is this much smaller. */
const BEHIND = 1 - swapMotion.behind;

type Props = {
  index: number;
  /** How many different cards there are: with one there's nothing behind it. */
  count: number;
  /** How far the next card peeks out on the right (pt). 0: hidden behind the top one. */
  peek?: number;
  /** Draws card number `k` (it keeps counting: use `k % count`). `top`: the one you can tap. */
  render: (k: number, top: boolean) => ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function CardStack({ index, count, peek = 0, render, style }: Props) {
  const reduce = useReducedMotion();
  const pos = useSharedValue(index);
  // Reduce Motion: 1 once the old card has faded away.
  const fade = useSharedValue(1);
  useEffect(() => {
    if (reduce) {
      pos.set(index);
      fade.set(0);
      fade.set(withTiming(1, reducedFade));
    } else pos.set(withTiming(index, { duration: SLIDE_MS, easing: EASE_OUT }));
  }, [index, reduce, pos, fade]);
  // The one leaving, the one on top and the one waiting behind it.
  const cards = count > 1 ? [index - 1, index, index + 1].filter((k) => k >= 0) : [index];
  return (
    <View style={style}>
      {cards.map((k) => (
        <StackCard key={k} k={k} pos={pos} fade={reduce ? fade : null} top={k === index} peek={peek}>
          {render(k, k === index)}
        </StackCard>
      ))}
    </View>
  );
}

function StackCard({ k, pos, fade, top, peek, children }: { k: number; pos: SharedValue<number>; fade: SharedValue<number> | null; top: boolean; peek: number; children: ReactNode }) {
  const { width } = useWindowDimensions();
  const style = useAnimatedStyle(() => {
    const d = k - pos.get();
    // Reduce Motion: the card that just left stays in place (it's above the new one) and fades out.
    if (fade && d < 0) return { opacity: d <= -1 ? 1 - fade.get() : 0, transform: [{ translateX: 0 }, { scale: 1 }] };
    const behind = Math.min(1, Math.max(0, d));
    return { opacity: d <= -1 ? 0 : 1, transform: [{ translateX: d < 0 ? d * width : peek * behind }, { scale: 1 - BEHIND * behind }] };
  });
  return (
    <Animated.View
      pointerEvents={top ? 'auto' : 'none'}
      accessibilityElementsHidden={!top}
      importantForAccessibility={top ? 'auto' : 'no-hide-descendants'}
      aria-hidden={!top}
      style={[{ zIndex: 100000 - k }, !top && styles.under, style]}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  under: { position: 'absolute', top: 0, left: 0, right: 0 },
});
