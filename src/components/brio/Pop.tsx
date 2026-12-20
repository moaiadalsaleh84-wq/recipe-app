import { useEffect, type ReactNode } from 'react';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { haptics } from '../../lib/haptics';
import { reducedFade } from '../../motion';
import { springTokens } from '../../theme/motion';

/**
 * Something landing: it grows from a smaller size (and drops in from above, if asked) with one small bounce.
 * Only when `on`; otherwise it is simply there. Reduce Motion: a plain fade. `haptic` plays as it lands.
 */
export function Pop({ children, on = true, from = 0.6, drop = 0, delay = 0, haptic }: { children: ReactNode; on?: boolean; from?: number; drop?: number; delay?: number; haptic?: 'success' }) {
  const reduce = useReducedMotion();
  const p = useSharedValue(on ? 0 : 1);
  useEffect(() => {
    if (!on) return;
    // It may already be showing (the Wall was built before you came back to it): start from nothing.
    p.set(0);
    if (reduce) p.set(withDelay(delay, withTiming(1, reducedFade)));
    else p.set(withDelay(delay, withSpring(1, springTokens.pop)));
    if (haptic) {
      const id = setTimeout(() => haptics.success(), delay);
      return () => clearTimeout(id);
    }
  }, [on, reduce, delay, haptic, p]);
  const style = useAnimatedStyle(() => {
    const v = p.get();
    return reduce
      ? { opacity: v }
      : { opacity: Math.min(1, v * 3), transform: [{ translateY: -drop * (1 - v) }, { scale: from + (1 - from) * v }] };
  });
  return <Animated.View style={style}>{children}</Animated.View>;
}
