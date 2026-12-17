/**
 * Motion: the one place for springs, durations, curves and press feedback, so everything in the
 * app moves (and buzzes, see lib/haptics.ts) the same way.
 *
 * Rules:
 * - Everything runs on the UI thread with Reanimated (shared values, layout animations). No core
 *   Animated API, no setState per frame. Animate transform and opacity; progress fills are the one
 *   exception (an absolutely placed, childless bar).
 * - Presses: a firm spring down (damping 18, stiffness 500) and the same spring back up.
 * - Bounce lives only in rare, happy moments: celebrations, the fox, a check popping, the tab icon.
 *   Everyday UI settles without overshoot.
 * - Reduce Motion: movement becomes a short fade; no bounce, no confetti. Every helper here checks it.
 * - Worklets only do math on plain numbers: no JS helper calls inside useAnimatedStyle.
 */
import { Platform } from 'react-native';
import { springTokens } from './theme/motion';
import {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  Keyframe,
  FadeOutDown,
  FadeInUp,
  LinearTransition,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
  type WithSpringConfig,
} from 'react-native-reanimated';

/* ------------------------------------------------------------------ */
/* Curves and durations                                                */
/* ------------------------------------------------------------------ */

/** Strong ease-out for anything entering, leaving or responding: starts fast, settles softly. */
export const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
/** For things moving on screen from one place to another. */
export const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);
/** Cross-fades: even, gentle at both ends. */
const EASE_FADE = Easing.inOut(Easing.quad);
/** iOS sheet curve. */
export const EASE_SHEET = Easing.bezier(0.32, 0.72, 0, 1);
/** Older name, kept for call sites: the same strong ease-out. */
export const EASE_CUBIC = EASE_OUT;
export const easeOut = EASE_OUT;

export const duration = {
  /** Presses, small checks, fades of images and skeletons. */
  fast: 150,
  /** Tab cross-fades and most small state changes. */
  tab: 180,
  /** Most transitions. */
  base: 250,
  /** Counting numbers, bigger moments. */
  slow: 400,
  /** Images and skeletons fade in (never pop). */
  imageFade: 200,
} as const;

/**
 * Reduce Motion's one answer: a plain 150 ms fade. (Reanimated skips animations altogether when the
 * phone's setting is on, so a fade we choose to keep says so itself.)
 */
export const reducedFade = { duration: duration.fast, reduceMotion: ReduceMotion.Never } as const;
export const fadeInReduced = () => FadeIn.duration(duration.fast).reduceMotion(ReduceMotion.Never);
export const fadeOutReduced = () => FadeOut.duration(duration.fast).reduceMotion(ReduceMotion.Never);

/* ------------------------------------------------------------------ */
/* Springs (Apple-style: duration + dampingRatio)                       */
/* ------------------------------------------------------------------ */

export const springs = {
  /** Release after a press: soft, the faintest give. */
  release: { duration: 320, dampingRatio: 0.62 },
  /** Default settle, no overshoot. */
  settle: { duration: 400, dampingRatio: 1 },
  /** Quick state changes that should feel physical (tab square sliding, toggles). */
  snappy: { duration: 300, dampingRatio: 0.86 },
  /** Sheets, menus, modals. */
  sheet: { duration: 340, dampingRatio: 0.88 },
  /** Progress bars and segments filling. */
  fill: { duration: 520, dampingRatio: 0.82 },
  /** A small pop back to rest (a check, the tab icon, a badge). */
  pop: { duration: 420, dampingRatio: 0.5 },
  /** Celebration cards: 0.9 to 1 with a happy bounce. */
  bouncy: { duration: 600, dampingRatio: 0.55 },
  /** The fox dropping or popping in: a real overshoot. */
  drop: { duration: 650, dampingRatio: 0.45 },
} satisfies Record<string, WithSpringConfig>;

/** Older names, kept for call sites. */
export const spring: WithSpringConfig = { ...springs.settle, overshootClamping: true };
export const pressSpring: WithSpringConfig = springs.release;
export const popSpring: WithSpringConfig = springs.pop;

/* ------------------------------------------------------------------ */
/* Press feedback                                                      */
/* ------------------------------------------------------------------ */

/** Press-in: 90 ms, strong ease-out (visibly moving from the first frame). */
export const pressIn = { duration: 90, easing: EASE_OUT };
/** Older timed release (kept for call sites that can't spring). */
export const pressOut = { duration: 160, easing: EASE_OUT };

/** How far things shrink while pressed. Small things a little more, big rows a little less. */
export const PRESS = { small: 0.96, base: 0.97 } as const;

type PressOptions = {
  /** Scale while pressed (default 0.97). */
  scale?: number;
  /** For 3D buttons: how far the face drops onto its edge (pt). The face style is separate. */
  drop?: number;
  /** Extra dimming while pressed (0..1). */
  dim?: number;
};

/**
 * Press feedback for anything tappable, on the UI thread: springs to `scale` when the finger lands
 * and back when it lifts (theme/motion springTokens.press). 3D buttons also get `faceStyle`, which drops the
 * face onto its edge. Reduce Motion: no movement, the element only dims.
 */
export function usePress({ scale = PRESS.base, drop = 0, dim = 0 }: PressOptions = {}) {
  const reduce = useReducedMotion();
  const p = useSharedValue(0);
  const shrink = reduce ? 0 : 1 - scale;
  const fade = reduce ? Math.max(dim, 0.25) : dim;
  const style = useAnimatedStyle(() => {
    const v = p.get();
    return { opacity: 1 - Math.max(0, v) * fade, transform: [{ scale: 1 - v * shrink }] };
  });
  const faceStyle = useAnimatedStyle(() => ({ transform: [{ translateY: reduce ? 0 : Math.min(1, Math.max(0, p.get())) * drop }] }));
  return {
    style,
    faceStyle,
    pressed: p,
    // The brief's press spring (damping 18, stiffness 500), down and back up.
    onPressIn: () => p.set(reduce ? withTiming(1, { ...pressIn, reduceMotion: ReduceMotion.Never }) : withSpring(1, springTokens.press)),
    onPressOut: () => p.set(reduce ? withTiming(0, reducedFade) : withSpring(0, springTokens.press)),
  };
}

/** A quick "pop": up to `peak` and springs back to 1 (the tab icon, a check landing). */
export function popTo(peak = 1.15, reduce = false) {
  'worklet';
  if (reduce) return 1;
  return withSequence(withTiming(peak, { duration: 110, easing: EASE_OUT }), withSpring(1, springs.pop));
}

/* ------------------------------------------------------------------ */
/* Entering, leaving, lists                                            */
/* ------------------------------------------------------------------ */

/**
 * Gives an entering/exiting animation the strong ease-out on phones. Web layout animations don't
 * support custom curves, so web keeps the default.
 */
export function uiEase<T extends { easing: (e: typeof EASE_OUT) => T }>(builder: T): T {
  return Platform.OS === 'web' ? builder : builder.easing(EASE_OUT);
}

/** Stagger between items appearing one after another (40 ms, at most 6 items). */
export const STAGGER = 40;
export const MAX_STAGGERED = 6;
const STAGGER_DELAYS = [0, 40, 80, 120, 160, 200] as const;

/**
 * The standard "arrive" animation for screens, sections, cards and rows: fade in while rising 8pt,
 * 260 ms, staggered 40 ms by index (max 6). Only on first open (it's an entering animation, and tab
 * screens stay mounted, so coming back to a tab doesn't replay it).
 * With Reduce Motion: a plain short fade.
 */
export function enter(index = 0, reduceMotion = false) {
  const delay = STAGGER_DELAYS[Math.min(index, MAX_STAGGERED - 1)];
  if (reduceMotion) return fadeInReduced();
  const base = uiEase(FadeInDown.duration(260).delay(delay));
  // Phones: start 8pt lower (FadeInDown's default is 25). On web, custom start values make Reanimated
  // position the element absolutely (sections then overlap), so web keeps the default.
  return Platform.OS === 'web' ? base : base.withInitialValues({ opacity: 0, transform: [{ translateY: 8 }] });
}

/** A list item leaving: fades out quickly while the rest close the gap (see `listLayout`). */
export function leave(reduceMotion = false) {
  return reduceMotion ? fadeOutReduced() : FadeOut.duration(160);
}

/** Siblings sliding into the gap a removed (or added) item leaves: no jumps. */
export function listLayout(reduceMotion = false) {
  return reduceMotion ? undefined : LinearTransition.springify().duration(springs.snappy.duration).dampingRatio(springs.snappy.dampingRatio);
}

/** A ticked row on its way to another section (groceries' "Got it"): it slides down out of its place... */
export function rowDownOut(reduceMotion = false) {
  return reduceMotion ? fadeOutReduced() : FadeOutDown.duration(200);
}
/** ...and arrives from above in the new one, while the others make room. */
export function rowIn(reduceMotion = false) {
  return reduceMotion ? fadeInReduced() : FadeInUp.duration(280);
}
const SHUT_MS = 240;
/**
 * A row that was swiped away: its colored bar closes from the bottom up while the rows below move into its
 * place (`rowsClose`). Both take the same time on the same curve, so their edges stay together.
 * The row needs `overflow: 'hidden'`.
 */
export function rowShut(reduceMotion = false) {
  if (reduceMotion) return fadeOutReduced();
  // The browser preview can't run its own worklet here.
  if (Platform.OS === 'web') return FadeOut.duration(SHUT_MS);
  return (values: { currentHeight: number }) => {
    'worklet';
    return {
      initialValues: { height: values.currentHeight },
      animations: { height: withTiming(0, { duration: SHUT_MS, easing: EASE_OUT }) },
    };
  };
}
/** Rows and headings in a list you swipe: they close the gap together with `rowShut`. */
export function rowsClose(reduceMotion = false) {
  return reduceMotion ? undefined : uiEase(LinearTransition.duration(SHUT_MS));
}
/** Something landing in its spot (a dinner on its day): drops in from above with a spring, `delay` ms after it's added. */
export function dropIn(delay = 0, reduceMotion = false) {
  if (reduceMotion) return fadeInReduced();
  return FadeInUp.springify().duration(springs.snappy.duration).dampingRatio(0.65).delay(delay);
}

/** Images and skeletons: a 200 ms fade, never a pop. */
export const imageFade = duration.imageFade;

/** An imported photo's cleaner crop fading in over the old one: soft and slow enough not to notice. Also with Reduce Motion (it's only a fade). */
export const coverFade = { duration: duration.slow, easing: EASE_FADE, reduceMotion: ReduceMotion.Never } as const;

/** A still photo coming alive in Discover's feed: 5% closer over 14 seconds, then back. Off with Reduce Motion. */
export const kenBurns = { zoom: 0.05, ms: 14000, easing: Easing.inOut(Easing.sin) } as const;

/** The feed's photo closing up into the recipe page's header, as the page fades in. */
export const photoLands = { delay: 60, ms: 440, easing: EASE_SHEET } as const;

/**
 * A one-time entrance (the welcome screen): rises `distance` pt while fading in, `ms` long, after
 * `delay`. Strong ease-out, no overshoot. Reduce Motion: a plain short fade.
 */
export function riseIn(delay: number, reduceMotion = false, distance = 16, ms = 420) {
  if (reduceMotion) return fadeInReduced();
  return new Keyframe({
    0: { opacity: 0, transform: [{ translateY: distance }] },
    100: { opacity: 1, transform: [{ translateY: 0 }], ...(Platform.OS === 'web' ? {} : { easing: EASE_OUT }) },
  })
    .duration(ms)
    .delay(delay);
}

/**
 * A menu or popover opening from its button: fades in while sliding 6pt down and growing from 96%,
 * 200 ms ease-out. Reduce Motion: a fade.
 */
export function popoverIn(reduceMotion = false) {
  if (reduceMotion) return FadeIn.duration(duration.fast);
  return new Keyframe({
    0: { opacity: 0, transform: [{ translateY: -6 }, { scale: 0.96 }] },
    100: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }], ...(Platform.OS === 'web' ? {} : { easing: EASE_OUT }) },
  }).duration(200);
}

/** A menu closing: faster than it opened. */
export function popoverOut(reduceMotion = false) {
  return FadeOut.duration(reduceMotion ? duration.fast : 130);
}

/**
 * A celebration card arriving: fades in and grows from 0.9 with a happy bounce (springs.bouncy).
 * Reduce Motion: a fade.
 */
export function celebrateIn(delay = 0, reduceMotion = false) {
  // Web: keyframe entrances take the element out of the layout, so a plain fade there.
  if (reduceMotion || Platform.OS === 'web') return FadeIn.duration(220).delay(delay);
  return new Keyframe({
    0: { opacity: 0, transform: [{ scale: 0.9 }] },
    45: { opacity: 1, transform: [{ scale: 1.03 }], easing: EASE_OUT },
    72: { opacity: 1, transform: [{ scale: 0.99 }] },
    100: { opacity: 1, transform: [{ scale: 1 }] },
  })
    .duration(springs.bouncy.duration)
    .delay(delay);
}

/** A backdrop fading in behind a sheet, menu or celebration. */
export function backdropIn(reduceMotion = false) {
  return FadeIn.duration(reduceMotion ? duration.fast : 220);
}
