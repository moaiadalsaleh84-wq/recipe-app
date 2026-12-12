/**
 * Building blocks of the dark redesign, used on every screen so the same thing always looks the
 * same: the streak/XP pills, speech bubbles, mono labels, tag chips, check circles, progress bars,
 * the pink challenge card and round icon buttons.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeOut, Keyframe, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { router } from 'expo-router';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { EASE_OUT, PRESS, springs } from '../../motion';
import { PressableScale } from '../PressableScale';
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

/**
 * A number that rolls from `from` to `to`, digit by digit like an odometer (XP earned, the streak,
 * counts). Each digit is a column of 0–9 moved with a transform on the UI thread: no re-render per
 * frame. When `to` changes later it rolls again. Reduce Motion: the number just changes.
 */
export function CountUp({ to, from, ms = 700, delay = 0, style, format = (n: number) => String(n) }: { to: number; from?: number; ms?: number; delay?: number; style?: StyleProp<TextStyle>; format?: (n: number) => string }) {
  const flat = StyleSheet.flatten(style) ?? {};
  const h = flat.lineHeight ?? Math.round((flat.fontSize ?? 16) * 1.2);
  const now = format(to);
  const start = format(from ?? to);
  const chars = now.split('');
  return (
    <View style={styles.roll} accessible accessibilityRole="text" accessibilityLabel={now}>
      {chars.map((c, i) => {
        const fromRight = chars.length - 1 - i;
        if (!/[0-9]/.test(c)) {
          return (
            <Text key={`s${fromRight}`} style={[style, { lineHeight: h }]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
              {c}
            </Text>
          );
        }
        const prev = start[start.length - 1 - fromRight];
        return <RollDigit key={`d${fromRight}`} digit={+c} from={prev && /[0-9]/.test(prev) ? +prev : 0} h={h} ms={ms} delay={delay} style={style} />;
      })}
    </View>
  );
}
const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
function RollDigit({ digit, from, h, ms, delay, style }: { digit: number; from: number; h: number; ms: number; delay: number; style?: StyleProp<TextStyle> }) {
  const reduce = useReducedMotion();
  const y = useSharedValue(reduce ? digit : from);
  useEffect(() => {
    y.set(reduce ? digit : withDelay(delay, withTiming(digit, { duration: ms, easing: EASE_OUT })));
  }, [digit, reduce, delay, ms, y]);
  const roll = useAnimatedStyle(() => ({ transform: [{ translateY: -y.get() * h }] }));
  return (
    <View style={{ height: h, overflow: 'hidden' }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Animated.View style={roll}>
        {DIGITS.map((n) => (
          <Text key={n} style={[style, { lineHeight: h, height: h, textAlign: 'center' }]}>
            {n}
          </Text>
        ))}
      </Animated.View>
    </View>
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
    <PressableScale onPress={() => router.push('/progress')} scaleTo={PRESS.small} accessibilityRole="button" accessibilityLabel={`${streak} day streak, ${xp} XP. Open your profile`} style={[styles.pills, style]} hitSlop={6}>
      <View style={styles.pill}>
        <Icon name="flameFill" size={17} color={night.saffron} />
        <CountUp to={streak} ms={450} style={[styles.pillNum, { color: night.saffron }]} />
      </View>
      <View style={styles.pill}>
        <Icon name="bolt" size={17} color={night.lilac} />
        <CountUp to={xp} ms={450} style={[styles.pillNum, { color: night.lilac }]} />
      </View>
    </PressableScale>
  );
}

/* ------------------------------------------------------------------ */
/* Speech bubble                                                        */
/* ------------------------------------------------------------------ */

export type TailSide = 'down' | 'up' | 'right' | 'left';

/**
 * A dark speech bubble with a 2px #2E2C29 border and a tail that points at the fox.
 * `tailAt` places the tail along its edge: a fraction (0–1) or points from the start.
 * It pops in from the tail's side (a small spring) and types its words out quickly (about 25 ms a
 * word). When its words change, the old ones fade out and the new ones type in as the bubble settles.
 * Reduce Motion: it fades in with all its words.
 */
export function SpeechBubble({ children, tail, tailAt = 0.5, center = false, style, textStyle, aside }: { children: ReactNode; tail: TailSide; tailAt?: number; center?: boolean; style?: StyleProp<ViewStyle>; textStyle?: StyleProp<TextStyle>; /** A quieter aside after the main line ("(That old sauce…)"). */ aside?: string }) {
  const reduce = useReducedMotion();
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
  // Grows out of the tail's side, toward the fox.
  const origin = tail === 'down' ? 'bottom' : tail === 'up' ? 'top' : tail;
  const text = typeof children === 'string' ? children : null;
  const swap = useSwap(text === null ? null : text + '\u0000' + (aside ?? ''), reduce);
  const shownText = swap.shown === null ? text : swap.shown.split('\u0000')[0];
  const shownAside = swap.shown === null ? aside : swap.shown.split('\u0000')[1] || undefined;
  const ink = [typeScale.bubble, { color: night.text, textAlign: center ? ('center' as const) : ('left' as const) }, textStyle];
  return (
    <Animated.View entering={bubbleIn(reduce)} exiting={FadeOut.duration(140)} style={[styles.bubble, { transformOrigin: origin }, style, swap.bubbleStyle]}>
      <View style={[styles.tail, pos, sides[tail]]} />
      {shownText !== null && !reduce ? (
        <Animated.View style={swap.textStyle}>
          <Typed key={shownText + (shownAside ?? '')} text={shownText} aside={shownAside} center={center} style={ink} />
        </Animated.View>
      ) : (
        <Text style={ink}>
          {children}
          {aside ? <Text style={{ color: night.secondary }}>{` ${aside}`}</Text> : null}
        </Text>
      )}
    </Animated.View>
  );
}

/**
 * A bubble's words changing: the old words fade out (90 ms), then the new ones type in while the bubble
 * settles from 97% and 3pt lower (springs.snappy, no overshoot), so a new line never cuts in hard.
 * Reduce Motion: the words simply change.
 */
function useSwap(key: string | null, reduce: boolean) {
  const [shown, setShown] = useState(key);
  const out = useSharedValue(0);
  const settle = useSharedValue(1);
  // Nothing to fade from (or Reduce Motion): show the new words straight away.
  if (key !== shown && (reduce || key === null || shown === null)) setShown(key);
  useEffect(() => {
    if (key === shown || reduce || key === null || shown === null) return;
    out.set(withTiming(1, { duration: 90, easing: EASE_OUT }));
    const id = setTimeout(() => {
      setShown(key);
      out.set(0);
      settle.set(0);
      settle.set(withSpring(1, springs.snappy));
    }, 90);
    return () => clearTimeout(id);
  }, [key, shown, reduce, out, settle]);
  const textStyle = useAnimatedStyle(() => ({ opacity: 1 - out.get() }));
  const bubbleStyle = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - settle.get()) * 3 }, { scale: 0.97 + 0.03 * settle.get() }] }));
  return { shown, textStyle, bubbleStyle };
}

/** Pop in: from 88% with a small overshoot, while fading in. */
function bubbleIn(reduce: boolean) {
  // Web: keyframe entrances take the element out of the layout, so a plain fade there.
  if (reduce || Platform.OS === 'web') return FadeIn.duration(160);
  return new Keyframe({
    0: { opacity: 0, transform: [{ scale: 0.88 }] },
    55: { opacity: 1, transform: [{ scale: 1.03 }], easing: EASE_OUT },
    100: { opacity: 1, transform: [{ scale: 1 }] },
  }).duration(300);
}

/**
 * The line typed out word by word (each word fades in, ~25 ms apart, after the bubble lands).
 * The words keep their final places from the start, so the bubble never changes size while typing.
 */
function Typed({ text, aside, center, style }: { text: string; aside?: string; center: boolean; style: StyleProp<TextStyle> }) {
  const words = text.split(' ');
  const extra = aside ? aside.split(' ') : [];
  const all = [...words.map((w) => ({ w, quiet: false })), ...extra.map((w) => ({ w, quiet: true }))];
  return (
    <View style={[styles.typed, center && { justifyContent: 'center' }]} accessible accessibilityRole="text" accessibilityLabel={aside ? `${text} ${aside}` : text}>
      {all.map((x, i) => (
        <Animated.View key={i} entering={FadeIn.duration(140).delay(120 + i * 25)} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <Text style={[style, x.quiet && { color: night.secondary }]}>{i < all.length - 1 ? `${x.w} ` : x.w}</Text>
        </Animated.View>
      ))}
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
    <PressableScale onPress={onPress} scaleTo={PRESS.small} accessibilityRole="button" accessibilityLabel={label}>
      {body}
    </PressableScale>
  ) : (
    body
  );
}

/** A filter chip: filled when selected (pink, or cream with `cream`), outlined otherwise. */
export function FilterChip({ label, selected, onPress, cream = false }: { label: string; selected: boolean; onPress: () => void; cream?: boolean }) {
  return (
    <PressableScale
      onPress={onPress}
      haptic="select"
      scaleTo={PRESS.small}
      accessibilityRole="button"
      aria-selected={selected}
      // 36pt tall chips, 44pt to tap.
      hitSlop={{ top: 4, bottom: 4, left: 2, right: 2 }}
      style={[styles.filter, selected ? { backgroundColor: cream ? night.cream : night.pink, borderColor: cream ? night.cream : night.pink } : null]}
    >
      <Text style={[styles.filterText, { color: selected ? night.onBright : night.text }]} numberOfLines={1}>
        {label}
      </Text>
    </PressableScale>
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
      pop.set(withDelay(60, withSpring(1, springs.pop)));
    } else {
      on.set(withTiming(0, { duration: 140, easing: EASE_OUT }));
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

/**
 * A rounded progress bar. The fill is the full width of the track and slides in from the left with a
 * spring (a transform, so no layout per frame); the track's rounded clip keeps both ends round.
 */
export function Bar({ value, color, track = night.track, height = 8, delay = 0, style }: { value: number; color: string; track?: string; height?: number; delay?: number; style?: StyleProp<ViewStyle> }) {
  const reduceMotion = useReducedMotion();
  const v = Math.max(0, Math.min(1, value));
  const w = useSharedValue(reduceMotion ? v : 0);
  const width = useSharedValue(0);
  useEffect(() => {
    w.set(reduceMotion ? v : withDelay(delay, withSpring(v, springs.fill)));
  }, [v, reduceMotion, delay, w]);
  const fill = useAnimatedStyle(() => {
    const p = Math.max(0, Math.min(1.02, w.get()));
    // Hidden until the track is measured, so it never flashes full.
    return { opacity: width.get() > 0 && p > 0.001 ? 1 : 0, transform: [{ translateX: -(1 - p) * width.get() }] };
  });
  return (
    <View
      onLayout={(e) => width.set(e.nativeEvent.layout.width)}
      style={[{ height, borderRadius: height / 2, backgroundColor: track, overflow: 'hidden' }, style]}
      accessibilityRole="progressbar"
      aria-valuenow={Math.round(v * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: height / 2, backgroundColor: color }, fill]} />
    </View>
  );
}

/** Progress in equal segments (cook steps, the 5 challenge dinners). Newly filled ones fill with a spring, one by one. */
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
    v.set(reduceMotion ? withTiming(on ? 1 : 0, { duration: 150 }) : withDelay(on ? index * 40 : 0, on ? withSpring(1, springs.fill) : withTiming(0, { duration: 160, easing: EASE_OUT })));
  }, [on, index, reduceMotion, v]);
  // Fills from the left with a spring (a transform: no layout per frame). Reduce Motion: a fade.
  const fill = useAnimatedStyle(() => (reduceMotion ? { opacity: v.get() } : { opacity: v.get() > 0.01 ? 1 : 0, transform: [{ scaleX: Math.max(0, v.get()) }] }));
  return (
    <View style={{ flex: 1, height, borderRadius: height / 2, backgroundColor: track, overflow: 'hidden' }}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: color, borderRadius: height / 2, transformOrigin: 'left' }, fill]} />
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
    <PressableScale onPress={onPress} accessibilityRole="button">
      {card}
    </PressableScale>
  ) : (
    card
  );
}

/** A flat dark card (#1A1917), radius 16. `bordered` adds the 2px #2E2C29 border. */
export function Card({ children, style, bordered = false }: { children: ReactNode; style?: StyleProp<ViewStyle>; bordered?: boolean }) {
  return <View style={[styles.card, bordered && styles.cardBorder, style]}>{children}</View>;
}

/** Three stats side by side with dividers: colored mono label over a value. */
export function StatsRow({ items, style }: { items: { label: string; value: string; color: string; /** Roll the number up (celebrations). */ count?: { to: number; from?: number; format: (n: number) => string; delay?: number } }[]; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.stats, style]}>
      {items.map((it, i) => (
        <View key={it.label} style={[styles.stat, i > 0 && styles.statDivider]} accessible accessibilityLabel={`${it.label}: ${it.value}`}>
          {/* One line always, so the three values stay level. */}
          <MonoLabel color={it.color} numberOfLines={1} style={{ flexShrink: 1 }}>
            {it.label}
          </MonoLabel>
          {it.count ? (
            <CountUp to={it.count.to} from={it.count.from ?? 0} format={it.count.format} delay={it.count.delay ?? 300} style={styles.statValue} />
          ) : (
            <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
              {it.value}
            </Text>
          )}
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
    <PressableScale
      onPress={onPress}
      scaleTo={PRESS.small}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={Math.max(6, Math.ceil((44 - size) / 2))}
      style={[styles.round, { width: size, height: size, borderRadius: size / 2, backgroundColor: onPhoto ? night.onPhoto : night.card }, style]}
    >
      <Icon name={icon} size={size * 0.45} color={color} />
    </PressableScale>
  );
}

/**
 * A text link ("I’ve got everything", "Not now", "Share list"): one clear style everywhere, cream
 * Inter SemiBold with a soft underline, so it never reads as a disabled heading. 44pt to tap.
 * `small` is for links inside a line of help (footnote size). `color` only for meaning (red delete).
 */
export function TextButton({ label, onPress, color = night.text, small = false, style, testID }: { label: string; onPress: () => void; color?: string; /** Footnote-sized, for links inside a line of help. */ small?: boolean; style?: StyleProp<ViewStyle>; testID?: string }) {
  return (
    <PressableScale onPress={onPress} scaleTo={PRESS.small} accessibilityRole="button" accessibilityLabel={label} hitSlop={8} style={[styles.textButton, style]} testID={testID}>
      <Text style={[small ? linkSmall : link, { color, textDecorationColor: /^#[0-9a-f]{6}$/i.test(color) ? `${color}73` : color }]}>{label}</Text>
    </PressableScale>
  );
}
const link: TextStyle = { fontFamily: fonts.interSemi, fontSize: 16, lineHeight: 22, textDecorationLine: 'underline' };
const linkSmall: TextStyle = { ...link, fontSize: 14, lineHeight: 19 };

/** A thin divider line. */
export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[{ height: 1, backgroundColor: night.divider }, style]} />;
}

/** Fades in and pops a reward chip in after `delay` (rare celebration moments). */
export function PopIn({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const reduceMotion = useReducedMotion();
  const v = useSharedValue(0);
  useEffect(() => {
    v.set(withDelay(delay, reduceMotion ? withTiming(1, { duration: 200 }) : withSpring(1, springs.pop)));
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
  roll: { flexDirection: 'row', alignItems: 'flex-end' },
  typed: { flexDirection: 'row', flexWrap: 'wrap' },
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
