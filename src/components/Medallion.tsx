/**
 * A badge, flat: a rounded hexagon in the badge's own colour, one darker solid edge underneath (as deep as
 * the buttons' edge) and a bold white icon. No gradients, gloss or shadows. Locked: flat grey, a small lock.
 * `unlock`: it pops in with a bounce, a pop sound and a success haptic (a badge you just earned).
 * Reduce Motion: it fades in.
 */
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path, Polygon } from 'react-native-svg';
import { haptics } from '../lib/haptics';
import { playSound } from '../lib/sounds';
import { reducedFade, springs } from '../motion';
import { radii, roles } from '../theme';
import { badgeColor, badgeEdge } from './badgeColor';
import { Icon, type IconName } from './Icon';

/** The hexagon on a 72 x 72 grid; its thick outline (same colour) rounds the corners. */
const HEXAGON = '36,10 58.5,23 58.5,49 36,62 13.5,49 13.5,23';
/** The same hexagon, `by` lower: the edge underneath. */
const lower = (by: number) =>
  HEXAGON.split(' ')
    .map((p) => p.split(',').map(Number))
    .map(([x, y]) => `${x},${y + by}`)
    .join(' ');
const LOCKED = '#D6D6D6';

/** Drawn here because the system ones are hard to read this small: a solid flame, a calendar without dots. */
const DRAWN: Partial<Record<IconName, string>> = {
  flame: 'M12.6 1.6c.5 3.3-1 5-2.9 7C7.7 10.7 5 12.7 5 16a7 7 0 0 0 14 0c0-2.6-1.1-4.7-2.5-6.5-.3 1.5-1 2.5-2.1 3.1.6-4-.1-8.2-1.8-11z',
  calendar:
    'M8 2a1.5 1.5 0 0 1 1.5 1.5V4h5v-.5a1.5 1.5 0 0 1 3 0V4H18a3.5 3.5 0 0 1 3.5 3.5V18a3.5 3.5 0 0 1-3.5 3.5H6A3.5 3.5 0 0 1 2.5 18V7.5A3.5 3.5 0 0 1 6 4h.5v-.5A1.5 1.5 0 0 1 8 2zM5.5 10.5V18a.5 .5 0 0 0 .5 .5h12a.5 .5 0 0 0 .5-.5v-7.5z',
};

type Props = {
  icon: IconName;
  /** The badge's id: decides its colour. */
  id: string;
  size?: number;
  locked?: boolean;
  unlock?: boolean;
  /** When the pop starts (ms). */
  delay?: number;
};

export function Medallion({ icon, id, size = 64, locked = false, unlock = false, delay = 0 }: Props) {
  const reduce = useReducedMotion();
  const pop = useSharedValue(unlock ? 0 : 1);
  useEffect(() => {
    if (!unlock) return;
    pop.set(withDelay(delay, reduce ? withTiming(1, reducedFade) : withSpring(1, springs.pop)));
    // The sound and the haptic land as it reaches full size.
    const land = setTimeout(() => {
      haptics.success();
      playSound('tick');
    }, delay + 120);
    return () => clearTimeout(land);
  }, [unlock, reduce, delay, pop]);
  const popIn = useAnimatedStyle(() => {
    const v = pop.get();
    return { opacity: Math.min(1, v * 4), transform: reduce ? [] : [{ scale: 0.3 + 0.7 * v }] };
  });

  // The buttons' 4pt, deeper on big badges so it looks the same.
  const depth = Math.max(4, Math.round(size * 0.1));
  const drop = (depth / size) * 72;
  const face = locked ? LOCKED : badgeColor(id);
  const white = roles.onBrand;
  const drawn = DRAWN[icon];
  // The pan is wide and low: a bit bigger, so it weighs the same as the others.
  const glyph = size * (icon === 'pot' ? 0.58 : 0.5);
  return (
    <Animated.View style={[{ width: size, height: size + depth }, unlock && popIn]}>
      <Svg width={size} height={size + depth} viewBox={`0 0 72 ${72 + drop}`}>
        {!locked && <Polygon points={lower(drop)} fill={badgeEdge(id)} stroke={badgeEdge(id)} strokeWidth={18} strokeLinejoin="round" />}
        <Polygon points={HEXAGON} fill={face} stroke={face} strokeWidth={18} strokeLinejoin="round" />
      </Svg>
      <View style={[styles.center, { height: size }]}>
        {drawn ? (
          <Svg width={glyph} height={glyph} viewBox="0 0 24 24">
            <Path d={drawn} fill={white} fillRule="evenodd" />
          </Svg>
        ) : (
          <Icon name={icon} size={glyph} color={white} filled heavy />
        )}
      </View>
      {locked && (
        <View style={[styles.lock, { top: size - 22 }, size < 56 && styles.lockSmall]}>
          <Icon name="lock" size={12} color={roles.ink2} />
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  center: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  lock: { position: 'absolute', right: -2, width: 24, height: 24, borderRadius: radii.small, backgroundColor: roles.surface, alignItems: 'center', justifyContent: 'center' },
  lockSmall: { transform: [{ scale: 0.8 }] },
});
