/**
 * Motion tokens from the redesign brief: the only springs, durations and curve the app should use.
 * (src/motion.ts holds the helpers built on them, like usePress and enter; Phase 5 moves every
 * animation onto these values.) All animations run on the UI thread with Reanimated, and Reduce
 * Motion swaps movement for simple fades.
 */
import { Easing } from 'react-native-reanimated';

export const springTokens = {
  /** Button and card press. */
  press: { damping: 18, stiffness: 420, mass: 0.6 },
  /** Checks, hearts, badges. */
  pop: { damping: 12, stiffness: 380 },
  /** Cards entering, drops. */
  sheet: { damping: 22, stiffness: 260 },
} as const;

export const durations = { fast: 150, base: 260, slow: 420 } as const;

/** Between items entering one after another; never more than `maxStaggered` items. */
export const stagger = 40;
export const maxStaggered = 6;

export const easing = Easing.bezier(0.2, 0.8, 0.2, 1);
