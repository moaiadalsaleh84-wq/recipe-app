/**
 * Building blocks of the dark redesign, used on every screen so the same thing always looks the
 * same: the streak/XP pills, speech bubbles, mono labels, tag chips, check circles, progress bars,
 * the pink challenge card and round icon buttons.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { router } from 'expo-router';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { haptics } from '../../lib/haptics';
import { EASE_CUBIC } from '../../motion';
import { useStats } from '../../state/stats';
import { fonts, night, type as typeScale } from '../../theme';
import { Icon, type IconName } from '../Icon';
import { Text } from '../Text';

/* ------------------------------------------------------------------ */
/* Text                                                                 */
/* ------------------------------------------------------------------ */

/** A small UPPERCASE label in IBM Plex Mono ("TONIGHT'S PICK"). Pass text as written; it's uppercased. */
export function MonoLabel({ children, color = night.secondary, style, numberOfLines }: { children: ReactNode; color?: string; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  return (
    <Text style={[typeScale.label, { color }, style]} numberOfLines={numberOfLines}>
      {typeof children === 'string' ? children.toUpperCase() : children}
    </Text>
  );
}

/** A number that counts up from `from` to `to` (rare moments: XP earned, the streak). */
export function CountUp({ to, from = 0, ms = 700, delay = 0, style, format = (n: number) => String(n) }: { to: number; from?: number; ms?: number; delay?: number; style?: StyleProp<TextStyle>; format?: (n: number) => string }) {
  const reduceMotion = useReducedMotion();
  const [n, setN] = useState(reduceMotion ? to : from);
  useEffect(() => {
    let raf = 0;
    if (reduceMotion || to === from) {
      raf = requestAnimationFrame(() => setN(to));
      return () => cancelAnimationFrame(raf);
    }
    let start = 0;
    const tick = (now: number) => {
      if (!start) start = now;
      const p = Math.min(1, (now - start) / ms);
      const eased = 1 - Math.pow(1 - p, 3);
      setN(Math.round(from + (to - from) * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    const id = setTimeout(() => (raf = requestAnimationFrame(tick)), delay);
    return () => {
      clearTimeout(id);
      cancelAnimationFrame(raf);
    };
  }, [to, from, ms, delay, reduceMotion]);
  return (
    <Text style={style} accessibilityLabel={format(to)}>
      {format(n)}
    </Text>
  );
}

/* ------------------------------------------------------------------ */
/* Streak and XP pills                                                  */
/* ------------------------------------------------------------------ */

/**
 * The streak (saffron flame) and XP (lilac bolt) pills from the top of every main tab. Tap: Profile.
 * Hidden until your first cooked dinner, so a new user never sees "0 · 0".
 */
export function StatPills({ style }: { style?: StyleProp<ViewStyle> }) {
  const { streak, xp, mealsCooked } = useStats();
  if (mealsCooked === 0) return null;
  return (
    <Pressable onPress={() => router.push('/progress')} accessibilityRole="button" accessibilityLabel={`${streak} day streak, ${xp} XP. Open your profile`} style={[styles.pills, style]} hitSlop={6}>
      <View style={styles.pill}>
        <Icon name="flameFill" size={17} color={night.saffron} />
        <Text style={[styles.pillNum, { color: night.saffron }]}>{streak}</Text>
      </View>
      <View style={styles.pill}>
        <Icon name="bolt" size={17} color={night.lilac} />
        <Text style={[styles.pillNum, { color: night.lilac }]}>{xp}</Text>
      </View>
    </Pressable>
  );
}

/* ------------------------------------------------------------------ */
/* Speech bubble                                                        */
/* ------------------------------------------------------------------ */

export type TailSide = 'down' | 'up' | 'right' | 'left';

/**
 * A dark speech bubble with a 2px #2E2C29 border and a tail that points at the fox.
 * `tailAt` places the tail along its edge: a fraction (0–1) or points from the start.
 */
export function SpeechBubble({ children, tail, tailAt = 0.5, center = false, style, textStyle, aside }: { children: ReactNode; tail: TailSide; tailAt?: number; center?: boolean; style?: StyleProp<ViewStyle>; textStyle?: StyleProp<TextStyle>; /** A quieter aside after the main line ("(That old sauce…)"). */ aside?: string }) {
  const along = tailAt <= 1 ? (`${tailAt * 100}%` as const) : tailAt;
  const out = -TAIL / 2 - 1;
  const pos: ViewStyle =
    tail === 'down' ? { left: along, marginLeft: -TAIL / 2, bottom: out }
    : tail === 'up' ? { left: along, marginLeft: -TAIL / 2, top: out }
    : tail === 'right' ? { top: along, marginTop: -TAIL / 2, right: out }
    : { top: along, marginTop: -TAIL / 2, left: out };
  // The rotated square shows two bordered sides: the two facing outward.
  const sides: Record<TailSide, ViewStyle> = {
    down: { borderRightWidth: 2, borderBottomWidth: 2 },
    up: { borderLeftWidth: 2, borderTopWidth: 2 },
    right: { borderRightWidth: 2, borderTopWidth: 2 },
    left: { borderLeftWidth: 2, borderBottomWidth: 2 },
  };
  return (
    <View style={[styles.bubble, style]}>
      <View style={[styles.tail, pos, sides[tail]]} />
      <Text style={[typeScale.bubble, { color: night.text, textAlign: center ? 'center' : 'left' }, textStyle]}>
        {children}
        {aside ? <Text style={{ color: night.secondary }}>{` ${aside}`}</Text> : null}
      </Text>
    </View>
  );
}
const TAIL = 14;

/* ------------------------------------------------------------------ */
/* Chips                                                                */
/* ------------------------------------------------------------------ */

export type Accent = 'pink' | 'saffron' | 'green' | 'sky' | 'lilac' | 'amber';
export const accentOf = (a: Accent) => ({ color: night[a], tint: night[`${a}Tint`], line: a === 'amber' ? night.saffronLine : night[`${a}Line`] });

/** A tinted pill with colored text: "Italian", "+100 XP", "8 items". */
export function Tag({ label, accent, size = 'large', onPress, style }: { label: string; accent: Accent; size?: 'large' | 'small'; onPress?: () => void; style?: StyleProp<ViewStyle> }) {
  const a = accentOf(accent);
  const body = (
    <View style={[styles.tag, size === 'small' && styles.tagSmall, { backgroundColor: a.tint }, style]}>
      <Text style={[size === 'small' ? styles.tagTextSmall : styles.tagText, { color: a.color }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
      {body}
    </Pressable>
  ) : (
    body
  );
}

/** A filter chip: filled when selected (pink, or cream with `cream`), outlined otherwise. */
export function FilterChip({ label, selected, onPress, cream = false }: { label: string; selected: boolean; onPress: () => void; cream?: boolean }) {
  return (
    <Pressable
      onPress={() => {
        haptics.select();
        onPress();
      }}
      accessibilityRole="button"
      aria-selected={selected}
      // 36pt tall chips, 44pt to tap.
      hitSlop={{ top: 4, bottom: 4, left: 2, right: 2 }}
      style={[styles.filter, selected ? { backgroundColor: cream ? night.cream : night.pink, borderColor: cream ? night.cream : night.pink } : null]}
    >
      <Text style={[styles.filterText, { color: selected ? night.onBright : night.text }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

/* ------------------------------------------------------------------ */
/* Check circle                                                         */
/* ------------------------------------------------------------------ */

/**
 * The round check: an empty grey ring, or a green filled circle with a dark check. Checking fills
 * the circle and pops the check in (a small spring); unchecking fades it out. Reduce Motion: a fade.
 */
export function CheckCircle({ checked, size = 28 }: { checked: boolean; size?: number }) {
  const reduceMotion = useReducedMotion();
  const on = useSharedValue(checked ? 1 : 0);
  const pop = useSharedValue(checked ? 1 : 0);
  useEffect(() => {
    if (reduceMotion) {
      on.set(withTiming(checked ? 1 : 0, { duration: 120 }));
      pop.set(checked ? 1 : 0);
      return;
    }
    if (checked) {
      on.set(withSpring(1, { duration: 260, dampingRatio: 0.7 }));
      pop.set(withDelay(60, withSpring(1, { duration: 320, dampingRatio: 0.45 })));
    } else {
      on.set(withTiming(0, { duration: 140, easing: EASE_CUBIC }));
      pop.set(withTiming(0, { duration: 100 }));
    }
  }, [checked, reduceMotion, on, pop]);
  const fill = useAnimatedStyle(() => ({ opacity: on.get(), transform: [{ scale: reduceMotion ? 1 : 0.55 + 0.45 * on.get() }] }));
  const mark = useAnimatedStyle(() => ({ opacity: Math.min(1, pop.get() * 1.5), transform: [{ scale: reduceMotion ? 1 : 0.4 + 0.6 * pop.get() }] }));
  return (
    <View style={[styles.check, { width: size, height: size, borderRadius: size / 2 }]}>
      <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: size / 2, backgroundColor: night.green }, fill]} />
      <Animated.View style={mark}>
        <Icon name="check" size={size * 0.52} color={night.onBright} />
      </Animated.View>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Progress                                                             */
/* ------------------------------------------------------------------ */

/** A rounded progress bar. The fill springs to its new width (it's absolutely placed and empty). */
export function Bar({ value, color, track = night.track, height = 8, delay = 0, style }: { value: number; color: string; track?: string; height?: number; delay?: number; style?: StyleProp<ViewStyle> }) {
  const reduceMotion = useReducedMotion();
  const v = Math.max(0, Math.min(1, value));
  const w = useSharedValue(reduceMotion ? v : 0);
  useEffect(() => {
    w.set(reduceMotion ? v : withDelay(delay, withSpring(v, { duration: 650, dampingRatio: 0.85 })));
  }, [v, reduceMotion, delay, w]);
  const fill = useAnimatedStyle(() => ({ width: `${Math.max(0, w.get()) * 100}%` }));
  return (
    <View style={[{ height, borderRadius: height / 2, backgroundColor: track, overflow: 'hidden' }, style]} accessibilityRole="progressbar" aria-valuenow={Math.round(v * 100)} aria-valuemin={0} aria-valuemax={100}>
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: height / 2, backgroundColor: color }, fill]} />
    </View>
  );
}

/** Progress in equal segments (cook steps, the 5 challenge dinners). Newly filled ones fade in one by one. */
export function Segments({ total, done, color, track = night.track, height = 6, gap = 6, style }: { total: number; done: number; color: string; track?: string; height?: number; gap?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flexDirection: 'row', gap }, style]} accessibilityRole="progressbar" accessibilityLabel={`${done} of ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <Segment key={i} on={i < done} index={i} color={color} track={track} height={height} />
      ))}
    </View>
  );
}
function Segment({ on, index, color, track, height }: { on: boolean; index: number; color: string; track: string; height: number }) {
  const reduceMotion = useReducedMotion();
  const v = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    v.set(reduceMotion ? (on ? 1 : 0) : withDelay(on ? index * 70 : 0, withTiming(on ? 1 : 0, { duration: 220, easing: EASE_CUBIC })));
  }, [on, index, reduceMotion, v]);
  const fill = useAnimatedStyle(() => ({ opacity: v.get() }));
  return (
    <View style={{ flex: 1, height, borderRadius: height / 2, backgroundColor: track, overflow: 'hidden' }}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: color, borderRadius: height / 2 }, fill]} />
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Cards                                                                */
/* ------------------------------------------------------------------ */

/** The pink weekly-challenge card: pink face on a #C9577D 4pt edge, dark text. */
export function PinkCard({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const card = (
    <View style={[styles.pinkWrap, style]}>
      <View style={styles.pinkEdge} />
      <View style={styles.pinkFace}>{children}</View>
    </View>
  );
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button">
      {card}
    </Pressable>
  ) : (
    card
  );
}

/** A flat dark card (#1A1917), radius 16. `bordered` adds the 2px #2E2C29 border. */
export function Card({ children, style, bordered = false }: { children: ReactNode; style?: StyleProp<ViewStyle>; bordered?: boolean }) {
  return <View style={[styles.card, bordered && styles.cardBorder, style]}>{children}</View>;
}

/** Three stats side by side with dividers: colored mono label over a value. */
export function StatsRow({ items, style }: { items: { label: string; value: string; color: string }[]; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.stats, style]}>
      {items.map((it, i) => (
        <View key={it.label} style={[styles.stat, i > 0 && styles.statDivider]} accessible accessibilityLabel={`${it.label}: ${it.value}`}>
          <MonoLabel color={it.color}>{it.label}</MonoLabel>
          <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
            {it.value}
          </Text>
        </View>
      ))}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Round buttons                                                        */
/* ------------------------------------------------------------------ */

/** A 40pt round icon button: dark (#1A1917), or see-through dark on photos. */
export function RoundButton({ icon, onPress, label, onPhoto = false, size = 40, color = night.text, style }: { icon: IconName; onPress: () => void; label: string; onPhoto?: boolean; size?: number; color?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [styles.round, { width: size, height: size, borderRadius: size / 2, backgroundColor: onPhoto ? night.onPhoto : night.card, opacity: pressed ? 0.7 : 1 }, style]}
    >
      <Icon name={icon} size={size * 0.45} color={color} />
    </Pressable>
  );
}

/** A plain text button in the secondary color ("Actually, let's cook"). */
export function TextButton({ label, onPress, color = night.secondary, small = false, style, testID }: { label: string; onPress: () => void; color?: string; /** Footnote-sized, for links inside a line of help. */ small?: boolean; style?: StyleProp<ViewStyle>; testID?: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" hitSlop={8} style={({ pressed }) => [styles.textButton, { opacity: pressed ? 0.6 : 1 }, style]} testID={testID}>
      <Text style={[small ? typeScale.footnote : typeScale.buttonLarge, { color, fontFamily: small ? fonts.interSemi : fonts.titleSemi }]}>{label}</Text>
    </Pressable>
  );
}

/** A thin divider line. */
export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[{ height: 1, backgroundColor: night.divider }, style]} />;
}

/** Fades in and pops a reward chip in after `delay` (rare celebration moments). */
export function PopIn({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const reduceMotion = useReducedMotion();
  const v = useSharedValue(0);
  useEffect(() => {
    v.set(withDelay(delay, reduceMotion ? withTiming(1, { duration: 200 }) : withSequence(withSpring(1, { duration: 420, dampingRatio: 0.6 }))));
  }, [delay, reduceMotion, v]);
  const s = useAnimatedStyle(() => ({ opacity: Math.min(1, v.get() * 1.4), transform: [{ scale: reduceMotion ? 1 : 0.9 + 0.1 * v.get() }] }));
  return <Animated.View style={[s, style]}>{children}</Animated.View>;
}

/** A soft warm glow (radial, fading to the page color) behind a celebrating fox. */
export function Glow({ size, color = night.saffron, opacity = 0.16, style }: { size: number; color?: string; opacity?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View pointerEvents="none" style={[{ position: 'absolute', width: size, height: size }, style]}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id="glow" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={opacity} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x={0} y={0} width={size} height={size} fill="url(#glow)" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  pills: { flexDirection: 'row', gap: 8 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: night.card },
  pillNum: { fontFamily: fonts.title, fontSize: 17, lineHeight: 21 },
  bubble: { backgroundColor: night.card, borderColor: night.edge, borderWidth: 2, borderRadius: 16, borderCurve: 'continuous', paddingHorizontal: 15, paddingVertical: 12 },
  tail: { position: 'absolute', width: TAIL, height: TAIL, backgroundColor: night.card, borderColor: night.edge, transform: [{ rotate: '45deg' }] },
  tag: { height: 28, paddingHorizontal: 11, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  tagSmall: { height: 24, paddingHorizontal: 9, borderRadius: 12 },
  tagText: { fontFamily: fonts.interMedium, fontSize: 13, lineHeight: 17 },
  tagTextSmall: { fontFamily: fonts.interMedium, fontSize: 12, lineHeight: 15 },
  filter: { height: 36, paddingHorizontal: 15, borderRadius: 18, borderWidth: 1.5, borderColor: night.edge, alignItems: 'center', justifyContent: 'center' },
  filterText: { fontFamily: fonts.titleSemi, fontSize: 16.5, lineHeight: 20 },
  check: { borderWidth: 1.5, borderColor: night.tertiary, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  pinkWrap: { paddingBottom: 4 },
  pinkEdge: { position: 'absolute', left: 0, right: 0, bottom: 0, top: 4, borderRadius: 16, borderCurve: 'continuous', backgroundColor: night.pinkEdge },
  pinkFace: { backgroundColor: night.pink, borderRadius: 16, borderCurve: 'continuous', padding: 16, paddingHorizontal: 16, gap: 6 },
  card: { backgroundColor: night.card, borderRadius: 16, borderCurve: 'continuous', padding: 16 },
  cardBorder: { borderWidth: 2, borderColor: night.edge },
  stats: { flexDirection: 'row', borderTopWidth: 1, borderBottomWidth: 1, borderColor: night.divider },
  stat: { flex: 1, paddingVertical: 14, gap: 6, paddingRight: 8 },
  statDivider: { borderLeftWidth: 1, borderLeftColor: night.divider, paddingLeft: 14 },
  statValue: { fontFamily: fonts.titleMedium, fontSize: 21, lineHeight: 26, color: night.text },
  round: { alignItems: 'center', justifyContent: 'center' },
  textButton: { alignSelf: 'center', paddingVertical: 8, paddingHorizontal: 12 },
});
