/**
 * A badge as a small 3D medal: a gradient face with a highlight on top, a 4pt darker lip under it and a
 * white icon with a soft shadow. Locked: grey, a paler icon and a small lock.
 * `unlock`: it flips in and a shine sweeps across it once (a badge you just earned). Reduce Motion: it fades in.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { EASE_IN_OUT, reducedFade, springs } from '../motion';
import { alpha, mix, night, roles, shade } from '../theme';
import { badgeColor } from './badgeColor';
import { Icon, type IconName } from './Icon';

const LIP = 4;

type Props = {
  icon: IconName;
  /** The badge's id: decides its metal. */
  id: string;
  size?: number;
  locked?: boolean;
  unlock?: boolean;
  /** When the flip starts (ms). */
  delay?: number;
};

export function Medallion({ icon, id, size = 64, locked = false, unlock = false, delay = 0 }: Props) {
  const reduce = useReducedMotion();
  const flip = useSharedValue(unlock ? 0 : 1);
  const shine = useSharedValue(0);
  useEffect(() => {
    if (!unlock) return;
    if (reduce) {
      flip.set(withDelay(delay, withTiming(1, reducedFade)));
      return;
    }
    flip.set(withDelay(delay, withSpring(1, springs.bouncy)));
    shine.set(withDelay(delay + 420, withTiming(1, { duration: 650, easing: EASE_IN_OUT })));
  }, [unlock, reduce, delay, flip, shine]);
  const turn = useAnimatedStyle(() => {
    const v = flip.get();
    return { opacity: Math.min(1, v * 4), transform: reduce ? [] : [{ perspective: 700 }, { rotateY: `${(1 - v) * 180}deg` }, { scale: 0.7 + 0.3 * v }] };
  });
  const sweep = useAnimatedStyle(() => ({ transform: [{ translateX: interpolate(shine.get(), [0, 1], [-size, size * 1.3]) }, { rotate: '20deg' }] }));

  const base = locked ? mix(roles.inkFaint, 0.45, roles.surface) : badgeColor(id);
  const round = { borderRadius: size / 2 };
  const glyph = size * 0.44;
  return (
    <Animated.View style={[{ width: size, height: size + LIP }, unlock && turn]}>
      {/* The lip: the same circle, darker, 4pt lower. */}
      <View style={[styles.circle, round, { top: LIP, height: size, backgroundColor: mix(roles.ink, locked ? 0.18 : 0.34, base) }]} />
      <View style={[styles.circle, round, styles.face, { height: size }]}>
        <LinearGradient colors={[mix(roles.surface, 0.36, base), base, mix(roles.ink, 0.1, base)]} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
        {/* Light from above, and a thin bright rim. */}
        <LinearGradient colors={[alpha('#FFFFFF', 0.6), alpha('#FFFFFF', 0)]} style={{ position: 'absolute', top: size * 0.05, left: size * 0.17, width: size * 0.66, height: size * 0.34, borderRadius: size * 0.33 }} />
        <View style={[StyleSheet.absoluteFill, round, { borderWidth: Math.max(1.5, size * 0.035), borderColor: alpha('#FFFFFF', 0.28) }]} />
        {!locked && (
          <View style={[StyleSheet.absoluteFill, styles.center, { top: Math.max(2, size * 0.05) }]}>
            <Icon name={icon} size={glyph} color={shade(0.24)} filled />
          </View>
        )}
        <View style={[StyleSheet.absoluteFill, styles.center]}>
          <Icon name={icon} size={glyph} color={locked ? alpha('#FFFFFF', 0.85) : night.onBright} filled />
        </View>
        {unlock && !reduce && (
          <Animated.View style={[{ position: 'absolute', top: -size * 0.3, height: size * 1.6, width: size * 0.36 }, sweep]}>
            <LinearGradient colors={[alpha('#FFFFFF', 0), alpha('#FFFFFF', 0.75), alpha('#FFFFFF', 0)]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill} />
          </Animated.View>
        )}
      </View>
      {locked && (
        <View style={[styles.lock, size < 56 && { transform: [{ scale: 0.8 }] }]}>
          <Icon name="lock" size={11} color={roles.inkSoft} />
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  circle: { position: 'absolute', left: 0, right: 0 },
  face: { top: 0, overflow: 'hidden' },
  center: { alignItems: 'center', justifyContent: 'center' },
  lock: { position: 'absolute', right: -4, bottom: -2, width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: roles.bg, backgroundColor: roles.surface, alignItems: 'center', justifyContent: 'center' },
});
