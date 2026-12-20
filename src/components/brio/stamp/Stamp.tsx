import { memo, useEffect, useRef, useState } from 'react';
import { Image, PixelRatio, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { haptics } from '../../../lib/haptics';
import { playSound } from '../../../lib/sounds';
import type { StampKind } from '../../../lib/stampSeed';
import { reducedFade } from '../../../motion';
import { color as brio } from '../../../theme/brio';
import { cachedStamp, requestStamp, stampKey } from './cache';
import type { StampSpec } from './spec';

/** After the hit: back to size with hardly any bounce. */
const SETTLE = { damping: 24, stiffness: 320 };

const INK: Record<StampKind, string> = { date: brio.tomato, solid: brio.tomato, star: '#E8A800', fav: '#111111' };

export type StampProps = {
  /** The same seed always looks the same. For a dinner use dinnerStamp() from lib/stampSeed. */
  seed: string;
  size: number;
  kind?: StampKind;
  day: string;
  month?: string;
  ring?: string;
  color?: string;
  backing?: boolean;
  /** Press it onto the page when it appears, with a thump. Change `key` to press again. The button that
   *  causes it must be silent, or you feel two beats. */
  press?: boolean;
  /** The moment it hits. */
  onImpact?: () => void;
  label?: string;
  style?: StyleProp<ViewStyle>;
};

function useStampImage(spec: StampSpec, px: number) {
  const key = stampKey(spec, px);
  const [drawn, setDrawn] = useState<{ key: string; uri: string }>();
  const latest = useRef(spec);
  useEffect(() => {
    latest.current = spec;
  });
  // Kept here too, so a stamp on screen never goes blank when the cache lets go of it.
  useEffect(() => requestStamp(latest.current, px, (uri) => setDrawn((d) => (d?.key === key && d.uri === uri ? d : { key, uri }))), [key, px]);
  // While a changed stamp (a name being typed) is drawn, the one before stays.
  return cachedStamp(key) ?? drawn?.uri;
}

export const Stamp = memo(function Stamp({ seed, size, kind = 'date', day, month = '', ring = 'cooked', color = INK[kind], backing = false, press = false, onImpact, label, style }: StampProps) {
  // Never more than 3 pixels a point: beyond that nobody sees it and drawing slows down.
  const px = Math.round(size * Math.min(PixelRatio.get(), 3));
  const uri = useStampImage({ kind, seed, day, month, ring, color, backing }, px);
  const image = <Image source={{ uri }} fadeDuration={0} style={{ width: size, height: size }} />;
  const a11y = { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel: label ?? [ring, day, month].filter(Boolean).join(' ') };
  if (!press) return <Animated.View style={[{ width: size, height: size }, style]} {...a11y}>{uri ? image : null}</Animated.View>;
  return (
    <Pressed ready={!!uri} size={size} onImpact={onImpact} style={style} a11y={a11y}>
      {uri ? image : null}
    </Pressed>
  );
});

/** Down fast, a tiny squash, then it settles. The thump lands on the frame it touches. */
function Pressed({ ready, size, onImpact, style, a11y, children }: { ready: boolean; size: number; onImpact?: () => void; style?: StyleProp<ViewStyle>; a11y: object; children: React.ReactNode }) {
  const reduce = useReducedMotion();
  const scale = useSharedValue(reduce ? 1 : 1.7);
  const opacity = useSharedValue(0);
  const hit = useRef(onImpact);
  useEffect(() => {
    hit.current = onImpact;
  });
  useEffect(() => {
    if (!ready) return;
    const impact = () => {
      haptics.stamp();
      playSound('stamp');
      hit.current?.();
    };
    if (reduce) {
      opacity.set(withTiming(1, reducedFade));
      impact();
      return;
    }
    opacity.set(withTiming(1, { duration: 80 }));
    scale.set(
      withSequence(
        // Speeds up all the way down, like a hand.
        withTiming(1, { duration: 140, easing: Easing.in(Easing.cubic) }, (done) => {
          if (done) scheduleOnRN(impact);
        }),
        withTiming(0.94, { duration: 60, easing: Easing.out(Easing.quad) }),
        withSpring(1, SETTLE)
      )
    );
  }, [ready, reduce, opacity, scale]);
  const animated = useAnimatedStyle(() => ({ opacity: opacity.get(), transform: [{ scale: scale.get() }] }));
  return (
    <Animated.View style={[{ width: size, height: size }, style]} {...a11y}>
      <Animated.View style={animated}>{children}</Animated.View>
    </Animated.View>
  );
}
