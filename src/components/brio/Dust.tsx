/**
 * Dust on a saved recipe you never cooked (see lib/dust). Laid over a photo or plate: a soft veil that fades the
 * colors a little, a sprinkle of grain, and at the last stage a small cobweb in the top-left corner. Drawn only from
 * the app's own neutrals. With `blow` (0 to 1) it is the rescue moment: the grain drifts away and the colors return.
 */
import { memo, useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import type { DustStage } from '../../lib/dust';
import { EASE_OUT } from '../../motion';
import { color } from '../../theme/brio';

/** Veil over the picture (fades the colors), and a greyer wash: more each stage. */
const VEIL = [0, 0.16, 0.28, 0.4] as const;
const GREY = [0, 0.05, 0.12, 0.2] as const;
/** Grain specks at the 150-point card size. */
const GRAIN = [0, 26, 52, 84] as const;
/** The recipe page's photo: the same dust, lighter. */
const SUBTLE = 0.6;

/** A small repeatable random run from a string, so a recipe always has the same dust. */
function rng(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const COBWEB = (() => {
  const spokes = [3, 27, 51, 75].map((d) => (d * Math.PI) / 180);
  const at = (r: number, a: number) => [r * Math.cos(a), r * Math.sin(a)] as const;
  let d = spokes.map((a) => `M0 0L${at(100, a).map((v) => v.toFixed(1)).join(' ')}`).join('');
  for (const r of [24, 46, 70, 96]) {
    for (let i = 0; i < spokes.length - 1; i++) {
      const [x1, y1] = at(r, spokes[i]);
      const [x2, y2] = at(r, spokes[i + 1]);
      d += `M${x1.toFixed(1)} ${y1.toFixed(1)}Q${(((x1 + x2) / 2) * 0.8).toFixed(1)} ${(((y1 + y2) / 2) * 0.8).toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    }
  }
  return d;
})();

type Props = {
  stage: Exclude<DustStage, 0>;
  /** Each recipe gets its own grain. */
  seed: string;
  /** The corner radius to clip to (half the size for a plate). */
  radius?: number;
  /** The shorter side in points: smaller pictures get less grain. */
  size?: number;
  /** Lighter. */
  subtle?: boolean;
  /** Greyer: the washed-out look of a save that has waited (share cards). */
  grey?: boolean;
  /** The rescue: 0 = dusty, 1 = clean. The grain drifts off to the right and the colors return. */
  blow?: SharedValue<number>;
};

export const Dust = memo(function Dust({ stage, seed, radius = 0, size = 150, subtle, grey, blow }: Props) {
  const k = subtle ? SUBTLE : grey ? 1.35 : 1;
  const specks = useMemo(() => {
    const next = rng(seed);
    const count = Math.round(GRAIN[stage] * Math.min(1.6, Math.max(0.3, (size / 150) ** 2)) * k);
    const px = Math.min(1.3, Math.max(0.6, Math.sqrt(size / 150)));
    const out: { x: number; y: number; r: number; c: string; o: number }[] = [];
    for (let i = 0; i < count; i++) {
      const r = (0.7 + next() * 1.3) * px;
      const pale = next() > 0.3;
      out.push({ x: next() * 100, y: next() * 100, r, c: pale ? color.fill : color.ink3, o: pale ? 0.55 + next() * 0.3 : 0.3 + next() * 0.25 });
    }
    // A few big soft smudges once it is properly dusty.
    if (stage >= 2) for (let i = 0; i < stage * 3; i++) out.push({ x: next() * 100, y: next() * 100, r: (7 + next() * 9) * px, c: color.fill, o: 0.1 + next() * 0.07 });
    return out;
  }, [seed, stage, size, k]);

  const fade = useAnimatedStyle(() => ({ opacity: blow ? interpolate(blow.get(), [0, 0.85], [1, 0], Extrapolation.CLAMP) : 1 }));
  const drift = useAnimatedStyle(() => {
    const p = blow ? blow.get() : 0;
    return { opacity: 1 - interpolate(p, [0, 0.9], [0, 1], Extrapolation.CLAMP), transform: [{ translateX: p * size * 0.45 }, { translateY: -p * size * 0.12 }] };
  });

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]} testID={`dust-${stage}`}>
      <Animated.View style={[StyleSheet.absoluteFill, fade]}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: color.fill, opacity: VEIL[stage] * k }]} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: color.ink3, opacity: GREY[stage] * k }]} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, drift]}>
        <Svg width="100%" height="100%">
          {specks.map((s, i) => (
            <Circle key={i} cx={`${s.x}%`} cy={`${s.y}%`} r={s.r} fill={s.c} opacity={s.o} />
          ))}
        </Svg>
        {stage === 3 && (
          <View style={styles.web}>
            <Svg width="100%" height="100%" viewBox="0 0 100 100">
              <Path d={COBWEB} stroke={color.paper} strokeWidth={1.3} strokeLinecap="round" fill="none" opacity={0.85 * (subtle ? 0.8 : 1)} />
            </Svg>
          </View>
        )}
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  web: { position: 'absolute', top: 0, left: 0, width: '44%', aspectRatio: 1 },
});

/** One speck flying off: right and a little up, fading, each on its own beat. */
function Puff({ p, n, size }: { p: SharedValue<number>; n: number; size: number }) {
  const next = useMemo(() => rng(`puff${n}`), [n]);
  const spec = useMemo(() => ({ x: next() * 70 + 5, y: next() * 70 + 15, r: 2 + next() * 3, dx: size * (0.35 + next() * 0.6), dy: size * (0.05 + next() * 0.3), late: next() * 0.35, pale: next() > 0.4 }), [next, size]);
  const style = useAnimatedStyle(() => {
    const t = interpolate(p.get(), [spec.late, 1], [0, 1], Extrapolation.CLAMP);
    return { opacity: interpolate(t, [0, 0.12, 1], [0, 0.9, 0]), transform: [{ translateX: t * spec.dx }, { translateY: -t * spec.dy + t * t * size * 0.1 }, { scale: 1 - t * 0.5 }] };
  });
  return <Animated.View style={[{ position: 'absolute', left: `${spec.x}%`, top: `${spec.y}%`, width: spec.r * 2, height: spec.r * 2, borderRadius: spec.r, backgroundColor: spec.pale ? color.fill : color.ink3 }, style]} />;
}

/** The rescue moment: the dust is there, and when `play` turns true it blows off: grain and particles drift away, the colors return. Reduce Motion: a plain fade. */
export function DustBlow({ play, size = 150, ...rest }: Omit<Props, 'blow'> & { play: boolean }) {
  const reduce = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    if (play) p.set(withTiming(1, { duration: reduce ? 300 : 1300, easing: EASE_OUT }));
  }, [play, reduce, p]);
  return (
    <>
      <Dust {...rest} size={size} blow={p} />
      {!reduce && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {Array.from({ length: 14 }, (_, n) => (
            <Puff key={n} p={p} n={n} size={size} />
          ))}
        </View>
      )}
    </>
  );
}
