/**
 * The fox mascot. Only the owner's PNG artwork (assets/mascot/fox-<pose>.png), never redrawn,
 * never recolored.
 *
 *   <Mascot pose="hello" size={220} />                 standing on his own
 *   <MascotPerch pose="cardpeek" size={…} side="top">  peeking over / standing on a card edge
 *
 * Motion (Reduce Motion: a still image that fades in, no bounce):
 * - pops in with a spring when the screen opens (scale 0.9 → 1 + fade, a little overshoot)
 * - breathes: a 2% stretch up from his feet (or from the card edge he peeks over), 2.6 s a cycle,
 *   so his feet and cut edges never leave the card
 * - tap: a quick wobble plus a little hop, with a light haptic
 *
 * SWAP POINT for final animated art (Rive or Lottie): `MascotArt` below is the only place that
 * draws the fox. Replace its body with a Rive/Lottie view per pose; size, anchors and motion stay.
 */
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { haptics } from '../../lib/haptics';
import { springs } from '../../motion';
import { useTheme } from '../../theme';
import { Text } from '../Text';
import { FOX_ART, type FoxArtPose } from './foxImages';
import { onFoxReact } from './foxReact';

export type MascotPose = FoxArtPose;
export { foxReact } from './foxReact';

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

/** How lively he is. calm = breathing only; still = no idle motion at all (tiny inline foxes). */
export type MascotMood = 'calm' | 'lively' | 'still';

type MascotProps = {
  pose: MascotPose;
  /** Height in points (the width follows the artwork). */
  size: number;
  mood?: MascotMood;
  /** Tap him: he wobbles and hops (and this runs). */
  onPress?: () => void;
  /** Pop in with a spring when he appears (default on). */
  popIn?: boolean;
  /** How he arrives: pop (grows in, default) or drop (falls onto his spot with an overshoot). */
  entrance?: 'pop' | 'drop';
  /** Wait this long before popping in (ms). */
  delay?: number;
  /** Shows a quick reaction pose (foxReact) for 1.2 s. */
  reacts?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/** The artwork's width for a given height. */
export function mascotWidth(pose: MascotPose, height: number) {
  const a = FOX_ART[pose];
  return Math.round((height * a.w) / a.h);
}

/** SWAP POINT: the only component that draws the fox (see the note at the top). */
function MascotArt({ pose, width, height }: { pose: MascotPose; width: number; height: number }) {
  return <Image source={FOX_ART[pose].source} style={{ width, height }} contentFit="contain" cachePolicy="memory" transition={0} />;
}

/** Spring for the pop-in: quick, with one small overshoot. */
const POP = { duration: 520, dampingRatio: 0.62 } as const;

export function Mascot({ pose: basePose, size, mood = 'calm', onPress, popIn = true, entrance = 'pop', delay = 0, reacts = false, style, testID }: MascotProps) {
  const reduceMotion = useReducedMotion();
  const [reaction, setReaction] = useState<MascotPose | null>(null);
  useEffect(() => {
    if (!reacts) return;
    let back: ReturnType<typeof setTimeout>;
    const off = onFoxReact((p) => {
      setReaction(p);
      clearTimeout(back);
      back = setTimeout(() => setReaction(null), 1200);
    });
    return () => {
      off();
      clearTimeout(back);
    };
  }, [reacts]);
  const pose = reaction ?? basePose;
  const width = mascotWidth(pose, size);
  const cut = POSE_CUTS[pose];
  // Everything scales and wobbles around the point that touches the card: his feet, or the cut.
  const origin = cut?.side === 'bottom' ? `${cut.at * 100}%` : '100%';
  const transformOrigin: [string, string, number] = ['50%', origin, 0];

  const appear = useSharedValue(popIn ? 0 : 1);
  const breath = useSharedValue(0);
  const wobble = useSharedValue(0);
  const hop = useSharedValue(0);

  useEffect(() => {
    if (!popIn) return;
    appear.set(withDelay(delay, reduceMotion ? withTiming(1, { duration: 200 }) : withSpring(1, entrance === 'drop' ? springs.drop : POP)));
  }, [popIn, delay, reduceMotion, appear, entrance]);

  useEffect(() => {
    if (reduceMotion || mood === 'still') {
      breath.set(0);
      return;
    }
    const ms = mood === 'lively' ? 1000 : 1300;
    breath.set(withRepeat(withTiming(1, { duration: ms, easing: Easing.inOut(Easing.sin) }), -1, true));
    return () => cancelAnimation(breath);
  }, [reduceMotion, mood, breath]);

  const anim = useAnimatedStyle(() => {
    const a = appear.get();
    const drop = entrance === 'drop' && !reduceMotion;
    const s = reduceMotion || drop ? 1 : 0.9 + 0.1 * a;
    const stretch = 1 + breath.get() * (mood === 'lively' ? 0.03 : 0.02);
    return {
      opacity: Math.min(1, a * (drop ? 4 : 1.6)),
      // drop: falls 48pt onto his spot and overshoots a little into it (springs.drop).
      transform: [{ translateY: hop.get() + (drop ? (1 - a) * -48 : 0) }, { rotate: `${wobble.get()}deg` }, { scale: s }, { scaleY: stretch }],
    };
  });

  const tap = () => {
    haptics.tap();
    onPress?.();
    if (reduceMotion) return;
    // Peeking poses can't rotate or hop (the cut edge would show): a squash-and-stretch instead.
    if (cut) {
      breath.set(withSequence(withTiming(2.2, { duration: 110 }), withSpring(0, { duration: 420, dampingRatio: 0.45 }), withRepeat(withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.sin) }), -1, true)));
      return;
    }
    wobble.set(withSequence(withTiming(-7, { duration: 70 }), withTiming(6, { duration: 90 }), withTiming(-4, { duration: 90 }), withSpring(0, { duration: 300, dampingRatio: 0.5 })));
    hop.set(withSequence(withTiming(-10, { duration: 130, easing: Easing.out(Easing.quad) }), withSpring(0, { duration: 380, dampingRatio: 0.5 })));
  };

  const body = (
    <Animated.View style={[{ width, height: size, transformOrigin }, anim]}>
      <MascotArt pose={pose} width={width} height={size} />
    </Animated.View>
  );
  return (
    <View style={[{ width, height: size }, style]} testID={testID ?? `fox-${pose}`} accessibilityElementsHidden={!onPress} importantForAccessibility={onPress ? 'yes' : 'no-hide-descendants'}>
      {/* Every fox can be tapped for a wobble; only a fox with onPress is a real button. */}
      <Pressable onPress={tap} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={onPress ? 'Fox' : undefined} style={StyleSheet.absoluteFill}>
        {body}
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
      <View style={[styles.bubble, { backgroundColor: t.night.card, borderColor: t.night.edge }]}>
        <Text style={[t.type.bubble, { color: t.colors.label }]} numberOfLines={2}>
          {text}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  perch: { position: 'absolute', zIndex: 2 },
  says: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bubble: { flex: 1, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, borderWidth: 2, borderCurve: 'continuous' },
});
