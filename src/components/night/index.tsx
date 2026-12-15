/**
 * Building blocks of the dark redesign, used on every screen so the same thing always looks the
 * same: speech bubbles, mono labels, tag chips, check circles, progress bars,
 * the pink challenge card and round icon buttons.
 */
import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeOut, Keyframe, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { EASE_OUT, PRESS, reducedFade, springs } from '../../motion';
import { PressableScale } from '../ui/PressableScale';
import { card as cardLook, night, roles, shade, type as typeScale, typography, radii } from '../../theme';
import { numberLine } from '../../theme/typography';
import { Icon, type IconName } from '../Icon';
import { Text, useFontScale } from '../Text';

/* ------------------------------------------------------------------ */
/* Text                                                                 */
/* ------------------------------------------------------------------ */

/** A small UPPERCASE label in IBM Plex Mono ("TONIGHT'S PICK"). Pass text as written; it's uppercased. */
/**
 * A small label: normal-case grey 13pt ("Week 51 · Challenge", "2 hr timer", "@creator").
 * `caps`: the UPPERCASE eyebrow, at most one per screen (Home's "Tonight's pick").
 */
export function MonoLabel({ children, color = night.secondary, style, numberOfLines, caps = false }: { children: ReactNode; color?: string; style?: StyleProp<TextStyle>; numberOfLines?: number; caps?: boolean }) {
  return (
    <Text style={[caps ? typeScale.label : typography.footnote, { color }, style]} numberOfLines={numberOfLines}>
      {caps && typeof children === 'string' ? children.toUpperCase() : children}
    </Text>
  );
}

/**
 * A number (or a line with numbers in it: `format`) whose digits roll like an odometer when it changes:
 * each digit slides on its own, the last one first (40 ms apart), with a spring that doesn't overshoot.
 * Going up rolls up, going down rolls back. With `from` it also rolls once when it first shows.
 * Only transforms, on the UI thread. Reduce Motion: the new number fades in (150 ms).
 *   <CountUp to={3} format={(n) => `${n} of 8`} />
 */
export function CountUp({ to, from, ms = 450, delay = 0, style, format = (n: number) => String(n), testID }: { to: number; from?: number; ms?: number; delay?: number; style?: StyleProp<TextStyle>; format?: (n: number) => string; testID?: string }) {
  const scale = useFontScale();
  const { face, h } = useMemo(() => {
    const flat = StyleSheet.flatten(style) ?? {};
    // The digit boxes have a fixed height, so they're sized for the text setting here and the digits
    // don't scale again inside them (that cut their tops off).
    const size = (flat.fontSize ?? 16) * scale;
    const line = Math.max(numberLine(size), Math.ceil(((flat.lineHeight ?? 0) / (flat.fontSize ?? 16)) * size));
    return { face: { ...flat, fontSize: size, lineHeight: line, fontVariant: ['tabular-nums'] } as TextStyle, h: line };
  }, [style, scale]);
  // Which way it last changed, and what it was before (a digit that's new, like the 1 in 9 → 10, rolls in from 0).
  const [seen, setSeen] = useState({ to, prev: from ?? to, up: to >= (from ?? to), first: true });
  if (seen.to !== to) setSeen({ to, prev: seen.to, up: to > seen.to, first: false });
  const now = format(to);
  const tokens = split(now);
  const before = split(format(seen.prev));
  return (
    <View style={styles.roll} accessible accessibilityRole="text" accessibilityLabel={now} testID={testID}>
      {tokens.map((c, i) => {
        const place = tokens.length - 1 - i;
        if (!/^[0-9]$/.test(c)) {
          return (
            <Text key={`s${place}`} style={face} allowFontScaling={false} numberOfLines={1} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
              {c}
            </Text>
          );
        }
        const old = before[before.length - 1 - place];
        const digitsAfter = tokens.slice(i + 1).filter((x) => /^[0-9]$/.test(x)).length;
        return <RollDigit key={`d${place}`} digit={+c} from={old && /^[0-9]$/.test(old) ? +old : seen.first && from === undefined ? +c : 0} up={seen.up} h={h} ms={ms} delay={delay + Math.min(digitsAfter, 5) * 40} style={face} />;
      })}
    </View>
  );
}
/** "3 of 12" → "3", " of ", "1", "2": digits on their own, the words between them whole (their spaces kept). */
const split = (s: string) => (s.match(/[0-9]|[^0-9]+/g) ?? []).map((x) => x.replace(/ /g, '\u00A0'));
// One 0 more at the end, so 9 → 0 rolls straight on.
const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0];
const RollDigit = memo(function RollDigit({ digit, from, up, h, ms, delay, style }: { digit: number; from: number; up: boolean; h: number; ms: number; delay: number; style?: TextStyle }) {
  const reduce = useReducedMotion();
  const y = useSharedValue(reduce ? digit : from);
  const fade = useSharedValue(1);
  // Where it's heading, counted on past 9 (and below 0), so it always rolls the short, right way round.
  const goal = useRef(reduce ? digit : from);
  useEffect(() => {
    const at = ((goal.current % 10) + 10) % 10;
    if (at === digit) return;
    const next = goal.current + (up ? (digit - at + 10) % 10 : -((at - digit + 10) % 10));
    goal.current = next;
    if (reduce) {
      y.set(next);
      fade.set(0);
      fade.set(withTiming(1, reducedFade));
      return;
    }
    const roll = withSpring(next, { duration: ms, dampingRatio: 1 });
    y.set(delay ? withDelay(delay, roll) : roll);
  }, [digit, up, reduce, delay, ms, y, fade]);
  const roll = useAnimatedStyle(() => {
    const p = ((y.get() % 10) + 10) % 10;
    return { opacity: fade.get(), transform: [{ translateY: -p * h }] };
  });
  return (
    <View style={{ height: h, overflow: 'hidden' }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Animated.View style={roll}>
        {DIGITS.map((n, i) => (
          <Text key={i} allowFontScaling={false} style={[style, { height: h, textAlign: 'center' }]}>
            {n}
          </Text>
        ))}
      </Animated.View>
    </View>
  );
});

/* ------------------------------------------------------------------ */
/* Speech bubble                                                        */
/* ------------------------------------------------------------------ */

export type TailSide = 'down' | 'up' | 'right' | 'left';

/**
 * A speech bubble (surface, line border) with a tail that points at the fox.
 * `tailAt` places the tail along its edge: a fraction (0–1) or points from the start.
 * It pops in from the tail's side (a small spring) with its words already inside. When its words
 * change, the old ones fade out and the new ones fade in as the bubble settles.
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
      {/* The words are inside the bubble from its first frame (they used to type in after an empty frame). */}
      {shownText !== null && !reduce ? (
        <Animated.View style={swap.textStyle}>
          <Text style={ink}>
            {shownText}
            {shownAside ? <Text style={{ color: night.secondary }}>{` ${shownAside}`}</Text> : null}
          </Text>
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

const TAIL = 14;

/* ------------------------------------------------------------------ */
/* Chips                                                                */
/* ------------------------------------------------------------------ */

export type Accent = 'pink' | 'saffron' | 'green' | 'sky' | 'lilac' | 'amber';
export const accentOf = (a: Accent) => ({ color: night[a], tint: night[`${a}Tint`], line: a === 'amber' ? night.saffronLine : night[`${a}Line`] });

/** A small white pill with a 1px border and grey text, like the chips: "Italian", "+100 XP", "8 items". */
export function Tag({ label, size = 'large', onPress, style }: { label: string; /** Ignored: tags are all neutral now. */ accent?: Accent; size?: 'large' | 'small'; onPress?: () => void; style?: StyleProp<ViewStyle> }) {
  const body = (
    <View style={[styles.tag, size === 'small' && styles.tagSmall, style]}>
      <Text style={[size === 'small' ? styles.tagTextSmall : styles.tagText, { color: night.secondary }]} numberOfLines={1}>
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


/* ------------------------------------------------------------------ */
/* Check circle                                                         */
/* ------------------------------------------------------------------ */

/**
 * The round check: an empty grey ring, or a green filled circle with a dark check. Checking fills
 * the circle and pops the check in (a small spring); unchecking fades it out. Reduce Motion: a fade.
 */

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
export function Segments({ total, done, from = done, delay = 0, color, track = night.track, height = 6, gap = 6, style }: { total: number; done: number; /** How many were already full: the rest fill when it first shows. */ from?: number; delay?: number; color: string; track?: string; height?: number; gap?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flexDirection: 'row', gap }, style]} accessibilityRole="progressbar" accessibilityLabel={`${done} of ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <Segment key={i} on={i < done} start={i < from} delay={delay + Math.max(0, i - from) * 40} color={color} track={track} height={height} />
      ))}
    </View>
  );
}
function Segment({ on, start, delay, color, track, height }: { on: boolean; start: boolean; delay: number; color: string; track: string; height: number }) {
  const reduceMotion = useReducedMotion();
  const v = useSharedValue(start ? 1 : 0);
  useEffect(() => {
    v.set(reduceMotion ? withTiming(on ? 1 : 0, reducedFade) : withDelay(on ? delay : 0, on ? withSpring(1, springs.fill) : withTiming(0, { duration: 160, easing: EASE_OUT })));
  }, [on, delay, reduceMotion, v]);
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

/** The weekly-challenge card: a white card (line border, soft shadow) with dark text and an orange progress bar. */
export function PinkCard({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const card = (
    <View style={[styles.pinkFace, style]}>{children}</View>
  );
  return onPress ? (
    <PressableScale onPress={onPress} accessibilityRole="button">
      {card}
    </PressableScale>
  ) : (
    card
  );
}

/** A card (surface), radius 20. `bordered` adds the line border. */
export function Card({ children, style, bordered = false }: { children: ReactNode; style?: StyleProp<ViewStyle>; bordered?: boolean }) {
  return <View style={[styles.card, bordered && styles.cardBorder, style]}>{children}</View>;
}

/** Three stats side by side with dividers: colored mono label over a value. */
export function StatsRow({ items, style }: { items: { label: string; value: string; /** Ignored: stat labels are always inkSoft (eyebrow). */ color?: string; /** Roll the number up (celebrations). */ count?: { to: number; from?: number; format: (n: number) => string; delay?: number } }[]; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.stats, style]}>
      {items.map((it, i) => (
        <View key={it.label} style={[styles.stat, i > 0 && styles.statDivider]} accessible accessibilityLabel={`${it.label}: ${it.value}`}>
          {/* One line always, so the three values stay level. */}
          <MonoLabel color={night.secondary} numberOfLines={1} style={{ flexShrink: 1 }}>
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

/** A 40pt round icon button: surface, or a see-through shade on photos. */
export function RoundButton({ icon, onPress, label, onPhoto = false, size = 40, color = night.text, style }: { icon: IconName; onPress: () => void; label: string; onPhoto?: boolean; size?: number; color?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={PRESS.small}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={Math.max(6, Math.ceil((44 - size) / 2))}
      style={[styles.round, { width: size, height: size, borderRadius: size / 2, backgroundColor: onPhoto ? night.onPhoto : night.card }, onPhoto && styles.roundOnPhoto, style]}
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
const link: TextStyle = { ...typography.headline, textDecorationLine: 'underline' };
const linkSmall: TextStyle = { ...link, ...typography.footnote };

/** A thin divider line. */
export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[{ height: 1, backgroundColor: night.divider }, style]} />;
}

/** Fades in and pops a reward chip in after `delay` (rare celebration moments). */
export function PopIn({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const reduceMotion = useReducedMotion();
  const v = useSharedValue(0);
  useEffect(() => {
    v.set(withDelay(delay, reduceMotion ? withTiming(1, reducedFade) : withSpring(1, springs.pop)));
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
  roll: { flexDirection: 'row', alignItems: 'flex-end' },
  bubble: { backgroundColor: night.card, borderColor: night.edge, borderWidth: 2, borderRadius: radii.card, borderCurve: 'continuous', paddingHorizontal: 15, paddingVertical: 12 },
  tail: { position: 'absolute', width: TAIL, height: TAIL, backgroundColor: night.card, borderColor: night.edge, transform: [{ rotate: '45deg' }] },
  tag: { height: 28, paddingHorizontal: 10, backgroundColor: night.card, borderWidth: 1, borderColor: roles.border, borderRadius: radii.chip, alignItems: 'center', justifyContent: 'center' },
  tagSmall: { height: 24, paddingHorizontal: 9, borderRadius: radii.chip },
  tagText: { ...typography.footnote },
  tagTextSmall: { ...typography.footnote },
  pinkFace: { ...cardLook, borderRadius: radii.card, borderCurve: 'continuous', padding: 16, gap: 6 },
  card: { ...cardLook, borderRadius: radii.card, borderCurve: 'continuous', padding: 16 },
  /** Cards have no border now (white on the page, a soft shadow): kept so `bordered` still works. */
  cardBorder: {},
  stats: { flexDirection: 'row', borderTopWidth: 1, borderBottomWidth: 1, borderColor: night.divider },
  stat: { flex: 1, paddingVertical: 14, gap: 6, paddingRight: 8 },
  statDivider: { borderLeftWidth: 1, borderLeftColor: night.divider, paddingLeft: 14 },
  statValue: { ...typography.title2, color: night.text },
  round: { alignItems: 'center', justifyContent: 'center' },
  /** A soft shadow lifts the white circle off light photos too. */
  roundOnPhoto: { boxShadow: `0 1px 4px ${shade(0.18)}` },
  textButton: { alignSelf: 'center', paddingVertical: 8, paddingHorizontal: 12 },
});
