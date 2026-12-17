/**
 * The fox mascot. Only the owner's PNG artwork (assets/mascot/fox-<pose>.png), never redrawn,
 * never recolored. What he does is decided by the FoxController (controller.ts).
 *
 *   <Mascot pose="hello" size={FOX_SIZE.hero} />        standing on his own
 *   <MascotPerch pose="cardpeek" size={…} side="top">  peeking over / standing on a card edge
 *
 * He's never still (Reduce Motion: a still image that fades in, no bounce):
 * - arrives every time his screen opens: pops up, drops in, or peeks in, with an overshoot spring
 * - idle: breathes (1 → 1.02 over 3 s, from his feet), sways a little, and every 6–10 s does a tiny
 *   thing: a hop, a head tilt (±4°), or a quick pose swap and back
 * - tap: squash and stretch (1.1×0.9, 0.92×1.1, spring back), a hop, a light haptic, a cross-fade to
 *   a happy pose. Five quick taps: he gets dizzy (wobble + thinking pose)
 * - where he may appear: onboarding, import in progress and success, Dinner's served, streak, badge and
 *   challenge celebrations, the weekly recap, the paywall, and empty states (EmptyFox). Nowhere else
 * - reacts to what you do (foxReact): hop, nod, cheer, or a pose for a moment
 * - pose changes cross-fade (160 ms), never blink
 *
 * SWAP POINT for final animated art (Rive or Lottie): `MascotArt` below is the only place that
 * draws the fox. Replace its body with a Rive/Lottie view per pose; size, anchors and motion stay.
 */
import { Image } from 'expo-image';
import { NavigationContext } from 'expo-router/react-navigation';
import { useCallback, useContext, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { haptics } from '../../lib/haptics';
import { EASE_IN_OUT, EASE_OUT, springs } from '../../motion';
import { radii, useTheme } from '../../theme';
import { Text } from '../Text';
import { DIZZY_TAPS, DIZZY_WINDOW, PEEK_POSES, happyPose, type FoxReaction, type IdleAction } from './controller';
import { foxLineNow, type LineVars, type Situation } from './lineBank';
import { sayFromFox } from './FoxBubble';
import { FOX_ART, type FoxArtPose } from './foxImages';
import { isMove, onFoxReact } from './foxReact';

export type MascotPose = FoxArtPose;
export { foxReact } from './foxReact';
export { FOX_SIZE } from './controller';

/**
 * Where a pose's artwork was cut out of a bigger picture, as a fraction of the image. That cut
 * edge must sit exactly on the edge of the card he peeks from, so it never shows.
 *   bottom: the straight cut along the bottom of the body (paws hang below it, onto the card)
 *   right:  the straight cut along the right side (paws reach past it, onto the card)
 */
export const POSE_CUTS: Partial<Record<MascotPose, { side: 'bottom' | 'right'; at: number }>> = {
  // Measured on the HD art (before scaling to 1000px): body cut at row 785 of 851, column 802 of 890.
  cardpeek: { side: 'bottom', at: 785 / 851 },
  chefpeek: { side: 'right', at: 802 / 890 },
};

/** How lively he is. calm = breathing and small idle actions; lively = more of both; still = none (tiny inline foxes). */
export type MascotMood = 'calm' | 'lively' | 'still';

type MascotProps = {
  pose: MascotPose;
  /** Height in points (the width follows the artwork). Use FOX_SIZE. */
  size: number;
  mood?: MascotMood;
  /** Tap him: he reacts (and this runs). */
  onPress?: () => void;
  /** Arrive with a spring when the screen opens (default on). */
  popIn?: boolean;
  /** How he arrives: pop (grows in), drop (falls onto his spot), peek (rises from behind his edge). Default: peek for peeking poses, else pop. */
  entrance?: 'pop' | 'drop' | 'peek';
  /** Wait this long before arriving (ms). */
  delay?: number;
  /** Reacts to foxReact signals (hops, nods, cheers, poses). */
  reacts?: boolean;
  /** A speech bubble with a short line when tapped (default on). */
  talk?: boolean;
  /** What kind of line he says when tapped (default: nothing), and the facts for it. */
  says?: Situation;
  sayVars?: LineVars;
  /** A soft floor shadow under his feet, for a fox standing on the page itself (no card under him). */
  shadow?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/** The artwork's width for a given height. */
export function mascotWidth(pose: MascotPose, height: number) {
  const a = FOX_ART[pose];
  return Math.round((height * a.w) / a.h);
}

/**
 * SWAP POINT: the only component that draws the fox (see the note at the top). A new pose fades
 * in over the old one (160 ms), bottom-centered, so his feet stay put. Full resolution (no
 * downscaling), so he stays sharp while he breathes and bounces.
 */
function MascotArt({ pose, boxWidth, height }: { pose: MascotPose; boxWidth: number; height: number }) {
  const width = mascotWidth(pose, height);
  return (
    <Animated.View key={pose} entering={FadeIn.duration(160)} exiting={FadeOut.duration(160)} style={[styles.art, { left: (boxWidth - width) / 2, width, height }]}>
      <Image source={FOX_ART[pose].source} style={{ width, height }} contentFit="contain" cachePolicy="memory" allowDownscaling={false} transition={0} />
    </Animated.View>
  );
}

/** Spring for the pop-in: quick, with one small overshoot. */
const POP = { duration: 560, dampingRatio: 0.55 } as const;

/** Off: tap bubbles floated over the page and covered cards and other bubbles (Phase 0 fix). */
const FLOATING_TAP_BUBBLES = false;

export function Mascot({ pose: basePose, size, mood = 'calm', onPress, popIn = true, entrance, delay = 0, reacts = false, talk = true, says, sayVars, shadow = false, style, testID }: MascotProps) {
  const reduceMotion = useReducedMotion();
  const box = useRef<ComponentRef<typeof View>>(null);
  // A pose shown for a moment (a tap, a reaction, an idle swap), then back to his own.
  const [flash, setFlash] = useState<MascotPose | null>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const showFor = useCallback((p: MascotPose, ms: number) => {
    clearTimeout(flashTimer.current);
    setFlash(p);
    flashTimer.current = setTimeout(() => setFlash(null), ms);
  }, []);
  useEffect(() => () => clearTimeout(flashTimer.current), []);

  const pose = flash ?? basePose;
  const width = mascotWidth(basePose, size);
  const cut = POSE_CUTS[basePose];
  const peeking = !!cut || PEEK_POSES.includes(basePose);
  const kind = entrance ?? (peeking ? 'peek' : 'pop');
  // Everything scales and wobbles around the point that touches the surface: his feet, or the cut.
  const origin = cut?.side === 'bottom' ? `${cut.at * 100}%` : '100%';
  const transformOrigin: [string, string, number] = ['50%', origin, 0];

  const appear = useSharedValue(popIn ? 0 : 1);
  const breath = useSharedValue(0);
  const sway = useSharedValue(0);
  const hop = useSharedValue(0);
  const tilt = useSharedValue(0);
  const sx = useSharedValue(1);
  const sy = useSharedValue(1);

  // Arrive: on mount, and again each time his screen comes back into focus.
  const arrive = useCallback(() => {
    appear.set(0);
    appear.set(withDelay(delay, reduceMotion ? withTiming(1, { duration: 200 }) : withSpring(1, kind === 'drop' ? springs.drop : POP)));
  }, [appear, delay, reduceMotion, kind]);
  useEffect(() => {
    if (popIn) arrive();
  }, [popIn, arrive]);
  const navigation = useContext(NavigationContext);
  useEffect(() => {
    if (!navigation || !popIn) return;
    const mountedAt = Date.now();
    return navigation.addListener('focus', () => {
      if (Date.now() - mountedAt > 400) arrive();
    });
  }, [navigation, popIn, arrive]);

  // Idle: breathing (3 s a breath) and a slow sway.
  useEffect(() => {
    if (reduceMotion || mood === 'still') {
      breath.set(0);
      sway.set(0);
      return;
    }
    breath.set(withRepeat(withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.sin) }), -1, true));
    sway.set(withSequence(withTiming(-1, { duration: 1050, easing: Easing.inOut(Easing.sin) }), withRepeat(withTiming(1, { duration: 2100, easing: Easing.inOut(Easing.sin) }), -1, true)));
    return () => {
      cancelAnimation(breath);
      cancelAnimation(sway);
    };
  }, [reduceMotion, mood, breath, sway]);

  const doHop = useCallback(
    (height = 10) => {
      if (peeking) {
        // Peeking poses can't leave their edge: a quick stretch up instead.
        sy.set(withSequence(withTiming(1.08, { duration: 120, easing: EASE_OUT }), withSpring(1, springs.pop)));
        return;
      }
      hop.set(withSequence(withTiming(-height, { duration: 140, easing: EASE_OUT }), withSpring(0, springs.pop)));
    },
    [peeking, hop, sy],
  );
  const doIdle = useCallback(
    (a: IdleAction) => {
      if (a === 'hop') doHop(8);
      else if (a === 'tilt' && !peeking) {
        const dir = Math.random() < 0.5 ? -4 : 4;
        tilt.set(withSequence(withTiming(dir, { duration: 240, easing: EASE_IN_OUT }), withDelay(600, withSpring(0, springs.settle))));
      } else showFor(happyPose(basePose), 750);
    },
    [doHop, peeking, tilt, showFor, basePose],
  );
  // Every 6–10 s a tiny action of his own.
  useEffect(() => {
    if (reduceMotion || mood === 'still') return;
    let id: ReturnType<typeof setTimeout>;
    const next = () => {
      id = setTimeout(() => {
        const acts: IdleAction[] = peeking ? ['hop', 'swap'] : ['hop', 'tilt', 'swap'];
        doIdle(acts[Math.floor(Math.random() * acts.length)]);
        next();
      }, (mood === 'lively' ? 5000 : 6000) + Math.random() * 4000);
    };
    next();
    return () => clearTimeout(id);
  }, [reduceMotion, mood, peeking, doIdle]);

  const squash = useCallback(() => {
    sx.set(withSequence(withTiming(1.1, { duration: 80, easing: EASE_OUT }), withTiming(0.92, { duration: 110, easing: EASE_IN_OUT }), withSpring(1, springs.pop)));
    sy.set(withSequence(withTiming(0.9, { duration: 80, easing: EASE_OUT }), withTiming(1.1, { duration: 110, easing: EASE_IN_OUT }), withSpring(1, springs.pop)));
  }, [sx, sy]);

  // Reactions to what you do elsewhere on the screen.
  const react = useCallback(
    (m: FoxReaction) => {
      if (reduceMotion) return;
      if (m === 'hop') doHop(10);
      else if (m === 'nod') sy.set(withSequence(withTiming(0.95, { duration: 110 }), withTiming(1, { duration: 120 }), withTiming(0.96, { duration: 110 }), withSpring(1, springs.pop)));
      else if (m === 'cheer') {
        showFor('fistpump', 1500);
        doHop(16);
      } else showFor(happyPose(basePose), 900);
    },
    [reduceMotion, doHop, sy, showFor, basePose],
  );
  useEffect(() => {
    if (!reacts) return;
    return onFoxReact((sig) => (isMove(sig) ? react(sig) : showFor(sig, 1200)));
  }, [reacts, react, showFor]);

  // Taps: five quick ones make him dizzy.
  const taps = useRef<number[]>([]);
  // Tapping him no longer opens a floating bubble: it sat on top of the page (over cards, text and
  // the other bubble). He still reacts with a pose and a hop. `talk` stays for a bubble that's
  // placed clear of everything.
  const say = (line: string) => {
    if (!talk || !line || !FLOATING_TAP_BUBBLES) return;
    box.current?.measureInWindow((x, y, w, h) => sayFromFox({ x, y, w, h }, line));
  };
  const tap = () => {
    haptics.tap();
    onPress?.();
    const now = Date.now();
    taps.current = [...taps.current.filter((t) => now - t < DIZZY_WINDOW), now];
    if (taps.current.length >= DIZZY_TAPS) {
      taps.current = [];
      showFor('thinking', 2200);
      if (!reduceMotion) {
        tilt.set(withSequence(withTiming(-10, { duration: 90 }), withTiming(10, { duration: 140 }), withTiming(-8, { duration: 140 }), withTiming(6, { duration: 140 }), withTiming(-4, { duration: 140 }), withSpring(0, springs.pop)));
        squash();
      }
      return;
    }
    if (!reduceMotion) {
      squash();
      doHop(12);
    }
    showFor(happyPose(basePose), 1400);
    if (says) say(foxLineNow(says, sayVars));
  };

  const anim = useAnimatedStyle(() => {
    const a = appear.get();
    let ty = hop.get();
    let s = 1;
    let opacity = Math.min(1, a * 1.6);
    if (!reduceMotion) {
      if (kind === 'drop') {
        ty += (1 - a) * -48;
        opacity = Math.min(1, a * 4);
      } else if (kind === 'peek') {
        ty += (1 - a) * size * 0.3;
        opacity = Math.min(1, a * 3);
      } else s = 0.9 + 0.1 * a;
    }
    const stretch = 1 + breath.get() * (mood === 'lively' ? 0.03 : 0.02);
    const rot = tilt.get() + (peeking ? 0 : sway.get() * 1.2);
    return {
      opacity,
      transform: [{ translateY: ty }, { rotate: `${rot}deg` }, { scale: s }, { scaleX: sx.get() }, { scaleY: sy.get() * stretch }],
    };
  });

  // The floor shadow shrinks and fades while he's in the air.
  const floor = useAnimatedStyle(() => {
    const up = Math.min(1, Math.abs(hop.get()) / 16);
    return { opacity: Math.min(1, appear.get()) * (1 - up * 0.5), transform: [{ scaleX: 1 - up * 0.3 }] };
  });

  return (
    <View ref={box} collapsable={false} style={[{ width, height: size }, style]} testID={testID ?? `fox-${basePose}`} accessibilityElementsHidden={!onPress} importantForAccessibility={onPress ? 'yes' : 'no-hide-descendants'}>
      {shadow && <Animated.View pointerEvents="none" style={[styles.floor, { width: width * 0.72, left: width * 0.14, height: Math.max(6, size * 0.07), borderRadius: size }, floor]} />}
      {/* Every fox can be tapped; only a fox with onPress is announced as a button. */}
      <Pressable onPress={tap} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={onPress ? 'Fox' : undefined} style={StyleSheet.absoluteFill}>
        <Animated.View style={[{ width, height: size, transformOrigin }, anim]}>
          <MascotArt pose={pose} boxWidth={width} height={size} />
        </Animated.View>
      </Pressable>
    </View>
  );
}

type PerchProps = Omit<MascotProps, 'style'> & {
  /**
   * The card edge he's on. Put <MascotPerch> inside the card's wrapper (a View around the card).
   *   top:  stands on, or peeks over, the card's top edge (cardpeek: the cut sits on the edge)
   *   left: peeks out from behind the card's left edge (chefpeek: the cut sits on the edge)
   */
  side: 'top' | 'left';
  /** top: distance from the card's right edge (or `left` when alignLeft). left: distance from the card's top. */
  inset?: number;
  alignLeft?: boolean;
  /** top: centered on the edge (inset is ignored). */
  center?: boolean;
  /** How far his feet sink into the edge so they look planted (standing poses, default 2). */
  sink?: number;
};

/**
 * The fox anchored to a card edge, drawn above the card (zIndex) with his feet or cut edge exactly
 * on the card's border: no floating gap, and the cut is hidden by the card itself.
 */
export function MascotPerch({ side, inset = 16, alignLeft = false, center = false, sink = 2, ...props }: PerchProps) {
  const cut = POSE_CUTS[props.pose];
  const width = mascotWidth(props.pose, props.size);
  if (side === 'top') {
    // From the image's bottom up to the line that touches the edge.
    const below = cut?.side === 'bottom' ? props.size * (1 - cut.at) : sink;
    return (
      <View pointerEvents="box-none" style={[styles.perch, { bottom: '100%', marginBottom: -below }, center ? { left: 0, right: 0, alignItems: 'center' } : { [alignLeft ? 'left' : 'right']: inset }]}>
        <Mascot {...props} />
      </View>
    );
  }
  // Left side: the image's right part past the cut overlaps the card (the paws resting on it).
  const past = cut?.side === 'right' ? width * (1 - cut.at) : 0;
  return (
    <View pointerEvents="box-none" style={[styles.perch, { right: '100%', marginRight: -past, top: inset }]}>
      <Mascot {...props} />
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Older API, kept so screens not yet rebuilt still show a fox.         */
/* ------------------------------------------------------------------ */

/** The old pose names, mapped onto the new artwork. */
const OLD_POSES = { idle: 'hello', happy: 'playful', wave: 'hello', reading: 'studying', oops: 'clumsy', chef: 'chef', alert: 'jumping', cheer: 'celebration', sleepy: 'doze' } as const;
export type FoxPose = keyof typeof OLD_POSES;

export function Fox({ pose = 'idle', size = 64, style, still = false, reacts = false }: { pose?: FoxPose; size?: number; style?: StyleProp<ViewStyle>; still?: boolean; reacts?: boolean }) {
  return <Mascot pose={OLD_POSES[pose]} size={size} mood={still ? 'still' : 'calm'} popIn={false} reacts={reacts} style={style} />;
}

export function FoxSays({ pose = 'idle', text, size = 48, onPress, style, testID, reacts = false }: { pose?: FoxPose; text: string; size?: number; onPress?: () => void; style?: StyleProp<ViewStyle>; testID?: string; reacts?: boolean }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={[styles.says, style]} testID={testID} accessibilityLabel={text}>
      <Fox pose={pose} size={size} reacts={reacts} />
      <View style={[styles.bubble, { backgroundColor: t.c.surface, borderColor: t.c.hairline }]}>
        <Text style={[t.type.body, { color: t.c.ink }]} numberOfLines={2}>
          {text}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  perch: { position: 'absolute', zIndex: 2 },
  art: { position: 'absolute', bottom: 0 },
  floor: { position: 'absolute', bottom: -3, backgroundColor: 'rgba(243,239,232,0.07)' },
  says: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  bubble: { flex: 1, paddingHorizontal: 16, paddingVertical: 12, borderRadius: radii.input, borderWidth: 2, borderCurve: 'continuous' },
});
