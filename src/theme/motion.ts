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

/**
 * Round 6's motion spec, one entry per moment. Nothing here lasts longer than `longest` (celebrations
 * are the only exception), and with Reduce Motion every movement becomes a plain `reducedFadeMs` fade.
 */
export const longest = 400;
export const reducedFadeMs = 150;

/** A list's first appearance (once): fade in while rising 8 pt, 220 ms, 30 ms apart, the first 8 items. */
export const listEnter = { ms: 220, rise: 8, stagger: 30, max: 8 } as const;
/** Older names for the same stagger. */
export const stagger = listEnter.stagger;
export const maxStaggered = listEnter.max;

/** A chip or a segmented control choosing: the pill springs over in 320 ms, the label's colour changes in 150 ms. */
export const selectMotion = { pill: { duration: 320, dampingRatio: 1 }, labelMs: 150 } as const;

/** The heart: 1 → 1.25 → 1 (a spring back), and 6 dots bursting out over 260 ms. */
export const heartMotion = { peak: 1.25, burstMs: 260, dots: 6 } as const;

/** A check (groceries, ingredients): the circle fills with a 220 ms spring, the strike-through draws in 200 ms. */
export const checkMotion = { fill: { duration: 220, dampingRatio: 0.8 }, strikeMs: 200 } as const;

/** "Show another": the card slides away sideways in 300 ms; the next waits behind it at 95%. */
export const swapMotion = { ms: 300, behind: 0.95 } as const;

/** A toast slides down 12 pt while fading in (180 ms) and stays 1.8 s (the spec: 1.5 to 2 s). */
export const toastMotion = { distance: 12, ms: 180, stays: 1800 } as const;

export const easing = Easing.bezier(0.2, 0.8, 0.2, 1);
