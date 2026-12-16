/**
 * Numbers that change. Two ways, and only these two:
 * - `CountUp`: digits that roll, for the big moments only (the streak, XP and meals on Dinner's served,
 *   celebrations, +1 min and Reset on a timer).
 * - `SwapNumber`: everything small ("7 of 26 at home", "Add 11", the step number): the whole line fades
 *   in with a tiny slide.
 * Both: a number at rest is plain text with no transform at all, so it can never stay offset; and a new
 * value that arrives while the last one is still moving simply shows, without moving.
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { EASE_OUT, reducedFade } from '../motion';
import { Text, useFontScale } from './Text';

const ROLL_MS = 220;
/** A spring's `duration` is how long it looks; it's fully still after about 1.5 times that. */
const ROLL_REST = ROLL_MS * 1.5 + 20;

type Change = { id: number; from: string; to: string; up: boolean; moving: boolean };

/** Follows `value`. `moving` until `rest` ms after a change; a change during that time doesn't move. */
function useChange(value: string, { from, up = true, still = false, rest }: { from?: string; up?: boolean; still?: boolean; rest: number }) {
  const [c, setC] = useState<Change>({ id: 0, from: from ?? value, to: value, up, moving: from !== undefined && from !== value });
  if (c.to !== value) setC({ id: c.id + 1, from: c.to, to: value, up, moving: !still && !c.moving });
  useEffect(() => {
    if (!c.moving) return;
    const timer = setTimeout(() => setC((now) => (now.id === c.id ? { ...now, moving: false } : now)), rest);
    return () => clearTimeout(timer);
  }, [c.id, c.moving, rest]);
  return c;
}

/* ------------------------------------------------------------------ */
/* Rolling digits                                                       */
/* ------------------------------------------------------------------ */

type CountUpProps = {
  to: number;
  /** Also roll once when it first shows, from this number. */
  from?: number;
  delay?: number;
  style?: StyleProp<TextStyle>;
  /** Words around the number ("3-day streak"). */
  format?: (n: number) => string;
  /** Only roll when the number goes up (a timer: +1 min and Reset roll, the seconds just change). */
  upOnly?: boolean;
  testID?: string;
};

/**
 * A number whose digits roll when it changes. Each digit has its own cell that clips: the new digit comes
 * in from below as the old one leaves at the top (going down: the other way round), without overshoot.
 * Digits that stay the same don't move. Reduce Motion: the new digit fades in.
 */
export function CountUp({ to, from, delay = 0, style, format = String, upOnly = false, testID }: CountUpProps) {
  const scale = useFontScale();
  const { face, h } = useMemo(() => {
    const flat = StyleSheet.flatten(style) ?? {};
    // The cells have a fixed height, so they're sized for the text setting here and the digits don't scale again.
    const base = flat.fontSize ?? 16;
    const size = base * scale;
    const line = Math.ceil(Math.max(size * 1.3, ((flat.lineHeight ?? 0) / base) * size));
    return { face: { ...flat, fontSize: size, lineHeight: line, fontVariant: ['tabular-nums'] } as TextStyle, h: line };
  }, [style, scale]);
  const [seen, setSeen] = useState({ to, up: to >= (from ?? to) });
  if (seen.to !== to) setSeen({ to, up: to > seen.to });
  const now = format(to);
  const tokens = split(now);
  const before = from === undefined ? null : split(format(from));
  return (
    <View style={styles.row} accessible accessibilityRole="text" accessibilityLabel={now} testID={testID}>
      {tokens.map((c, i) => {
        // Counted from the end, so the ones stay the ones when 9 becomes 10.
        const place = tokens.length - 1 - i;
        if (!isDigit(c)) {
          return (
            <Text key={`s${place}`} style={face} allowFontScaling={false} numberOfLines={1} {...hidden}>
              {c}
            </Text>
          );
        }
        const old = before?.[before.length - 1 - place];
        return <DigitCell key={`d${place}`} digit={c} from={before ? (old && isDigit(old) ? old : '') : undefined} up={seen.up} still={upOnly && !seen.up} h={h} delay={delay} style={face} />;
      })}
    </View>
  );
}

const isDigit = (c: string) => /^[0-9]$/.test(c);
/** "3 of 12" → "3", " of ", "1", "2": digits on their own, the words between them whole (their spaces kept). */
const split = (s: string) => (s.match(/[0-9]|[^0-9]+/g) ?? []).map((x) => x.replace(/ /g, ' '));

function DigitCell({ digit, from, up, still, h, delay, style }: { digit: string; from?: string; up: boolean; still: boolean; h: number; delay: number; style: TextStyle }) {
  const c = useChange(digit, { from, up, still, rest: delay + ROLL_REST });
  const face = [style, { height: h }];
  return (
    <View style={{ height: h, overflow: 'hidden' }} {...hidden}>
      {/* Always here: it gives the cell its width, and it's the digit you see at rest. */}
      <Text allowFontScaling={false} style={[face, c.moving && styles.unseen]}>
        {digit}
      </Text>
      {c.moving && <Roll key={c.id} from={c.from} to={c.to} up={c.up} h={h} delay={delay} style={style} />}
    </View>
  );
}

/** One roll, from the first frame (the old digit in place) to the last. A new change is a new Roll. */
function Roll({ from, to, up, h, delay, style }: { from: string; to: string; up: boolean; h: number; delay: number; style: TextStyle }) {
  const reduce = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    const go = reduce ? withTiming(1, reducedFade) : withSpring(1, { duration: ROLL_MS, dampingRatio: 1, overshootClamping: true });
    p.set(delay ? withDelay(delay, go) : go);
  }, [p, reduce, delay]);
  const dir = up ? 1 : -1;
  const out = useAnimatedStyle(() => (reduce ? { opacity: 1 - p.get() } : { transform: [{ translateY: -dir * h * p.get() }] }));
  const into = useAnimatedStyle(() => (reduce ? { opacity: p.get() } : { transform: [{ translateY: dir * h * (1 - p.get()) }] }));
  const face = [style, styles.center, { height: h }];
  return (
    <>
      <Animated.View style={[StyleSheet.absoluteFill, out]}>
        <Text allowFontScaling={false} style={face}>
          {from}
        </Text>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, into]}>
        <Text allowFontScaling={false} style={face}>
          {to}
        </Text>
      </Animated.View>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Small counts                                                         */
/* ------------------------------------------------------------------ */

/** A short line with a number in it. When it changes, the whole line fades in (120 ms) and slides up 4pt. */
export function SwapNumber({ children, style, testID }: { children: string; style?: StyleProp<TextStyle>; testID?: string }) {
  return (
    <Swap value={children}>
      <Text style={[style, styles.tabular]} numberOfLines={1} testID={testID}>
        {children}
      </Text>
    </Swap>
  );
}

/** Anything that changes with `value`: when that changes, the new content fades in while sliding up. */
export function Swap({ value, slide = 4, ms = 120, children }: { value: string; slide?: number; ms?: number; children: ReactNode }) {
  const c = useChange(value, { rest: ms + 40 });
  // Keyed by the change that moves, so each one starts from its own first frame.
  return (
    <Arrive key={c.moving ? c.id : 'rest'} on={c.moving} slide={slide} ms={ms}>
      {children}
    </Arrive>
  );
}

function Arrive({ on, slide, ms, children }: { on: boolean; slide: number; ms: number; children: ReactNode }) {
  const reduce = useReducedMotion();
  const p = useSharedValue(on ? 0 : 1);
  useEffect(() => {
    if (on) p.set(withTiming(1, reduce ? reducedFade : { duration: ms, easing: EASE_OUT }));
  }, [on, p, ms, reduce]);
  const style = useAnimatedStyle(() => ({ opacity: p.get(), transform: [{ translateY: reduce ? 0 : slide * (1 - p.get()) }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

const hidden = { importantForAccessibility: 'no-hide-descendants', accessibilityElementsHidden: true } as const;

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  center: { textAlign: 'center' },
  unseen: { opacity: 0 },
  tabular: { fontVariant: ['tabular-nums'] },
});
