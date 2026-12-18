/**
 * Small building blocks shared across screens.
 * All tappable pieces are at least 44pt and give press + haptic feedback.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { MAX_FONT_SCALE, Text } from '../Text';
import { noWidow, num } from '../../lib/text';
import { imageFade, reducedFade, springs } from '../../motion';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import { haptics } from '../../lib/haptics';
import Animated, {
  Easing,
  FadeIn,
  interpolateColor,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { alpha, box, radii, roles, useTheme } from '../../theme';
import { selectMotion } from '../../theme/motion';
import Svg, { Circle, Path } from 'react-native-svg';
import { EmptyFox } from '../mascot/EmptyFox';
import { Icon, type IconName } from '../Icon';
import { PressableScale } from './PressableScale';
import { Button } from './Button';
import { IconButton } from './IconButton';
import { SwapNumber, TextButton } from '../night';

export { Block, BLOCKS, type BlockColor } from './Block';
export { Button, type ButtonKind, type ButtonProps } from './Button';
export { Chip } from './Chip';
export { IconButton } from './IconButton';
export { OptionRow } from './OptionRow';
export { TextButton } from '../night';


/* ---------- Stepper (servings, goals) ---------- */

/**
 * "− 300 +": tap to change by one step; hold + or − to keep going (faster the longer you hold).
 * With `editable`, tap the number (or set `editing` from outside) to type a value; it's kept within
 * min…max. The number fades to its new value.
 */
export function Stepper({
  value,
  onChange,
  min = 1,
  max = 24,
  step = 1,
  label,
  editable,
  editing: editingProp,
  onEditingChange,
}: {
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  label: string;
  /** Amount per tap. */
  step?: number;
  /** Tap the number to type a value. */
  editable?: boolean;
  /** Typing mode, controlled from outside (e.g. an "Edit" button next to it). */
  editing?: boolean;
  onEditingChange?: (on: boolean) => void;
}) {
  const t = useTheme();
  const [editingOwn, setEditingOwn] = useState(false);
  const editing = editingProp ?? editingOwn;
  const setEditing = (on: boolean) => {
    setEditingOwn(on);
    onEditingChange?.(on);
  };
  // What's typed so far (null: nothing yet, the field starts with the current value).
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    const n = parseInt((draft ?? String(value)).replace(/[^0-9]/g, ''), 10);
    if (Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n)));
    setDraft(null);
    setEditing(false);
  };

  // Hold to repeat: the latest value and onChange, read by the timer between renders.
  const latest = useRef({ value, onChange });
  useEffect(() => {
    latest.current = { value, onChange };
  });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const stopRepeat = () => clearTimeout(timer.current);
  const startRepeat = (dir: 1 | -1) => {
    let ticks = 0;
    const tick = () => {
      const { value: v, onChange: change } = latest.current;
      const next = Math.min(max, Math.max(min, v + dir * step));
      if (next === v) return;
      change(next);
      haptics.select();
      ticks += 1;
      timer.current = setTimeout(tick, ticks < 5 ? 150 : ticks < 15 ? 90 : 50);
    };
    tick();
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    // Outline only, like a text input: it is a control you adjust, not a button to press.
    <View
      style={[styles.stepper, { ...t.box, borderRadius: t.radii.full }]}
      accessible={!editing}
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value, text: num(value) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'increment' && value < max) onChange(Math.min(max, value + step));
        if (e.nativeEvent.actionName === 'decrement' && value > min) onChange(Math.max(min, value - step));
      }}
    >
      <IconButton plain
        icon="minus"
        haptic="select"
        label={`Decrease ${label}`}
        disabled={value <= min || editing}
        onPress={() => onChange(Math.max(min, value - step))}
        onLongPress={() => startRepeat(-1)}
        onPressOut={stopRepeat}
        color={t.c.ink}
      />
      {editing ? (
        <TextInput
          value={draft ?? String(value)}
          onChangeText={(v) => setDraft(v.replace(/[^0-9]/g, ''))}
          onSubmitEditing={commit}
          onBlur={commit}
          autoFocus
          selectTextOnFocus
          keyboardType="number-pad"
          returnKeyType="done"
          maxLength={5}
          maxFontSizeMultiplier={1.3}
          accessibilityLabel={`Type your ${label}`}
          style={[t.type.headline, styles.stepperValue, styles.stepperInput, { color: t.c.ink, borderColor: t.c.ink2 }]}
          testID="stepper-input"
        />
      ) : editable ? (
        <PressableScale onPress={() => setEditing(true)} haptic={null} accessibilityRole="button" accessibilityLabel={`${num(value)}. Tap to type your ${label}`} hitSlop={8}>
          <View style={styles.stepperNumber} testID="stepper-value">
            <SwapNumber style={[t.type.headline, { color: t.c.ink }]}>{num(value)}</SwapNumber>
          </View>
        </PressableScale>
      ) : (
        <View style={styles.stepperNumber} testID="stepper-value">
          <SwapNumber style={[t.type.headline, { color: t.c.ink }]}>{num(value)}</SwapNumber>
        </View>
      )}
      <IconButton plain
        icon="plus"
        haptic="select"
        label={`Increase ${label}`}
        disabled={value >= max || editing}
        onPress={() => onChange(Math.min(max, value + step))}
        onLongPress={() => startRepeat(1)}
        onPressOut={stopRepeat}
        color={t.c.ink}
      />
    </View>
  );
}

/* ---------- Animated checkmark circle ---------- */

const AnimatedPath = Animated.createAnimatedComponent(Path);
/** Length of the tick path below (two strokes, about 14.9), rounded up so it's fully hidden at 0. */
const TICK_LENGTH = 16;

/**
 * A check mark whose line draws in from left to right (200 ms) when it appears. No scaling.
 * With Reduce Motion it's simply there.
 */
export function DrawnCheck({ size = 14, color = roles.ink, delay = 0 }: { size?: number; color?: string; delay?: number }) {
  const reduceMotion = useReducedMotion();
  const drawn = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    if (!reduceMotion) drawn.set(withDelay(delay, withTiming(1, { duration: 200, easing: Easing.out(Easing.quad) })));
  }, [reduceMotion, delay, drawn]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: TICK_LENGTH * (1 - drawn.get()) }));
  return (
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Svg width={size} height={size} viewBox="0 0 18 18">
        <AnimatedPath d="M3.5 9.5 L7 13 L14.5 4.5" fill="none" stroke={color} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={TICK_LENGTH} animatedProps={props} />
      </Svg>
    </View>
  );
}


/* ---------- Progress bar: fills smoothly ---------- */

export function ProgressBar({ value, color, track, height = 8, label }: { /** 0 to 1 */ value: number; color?: string; track?: string; height?: number; label?: string }) {
  const t = useTheme();
  const reduceMotion = useReducedMotion();
  const pct = Math.max(0, Math.min(1, value));
  // Bars are 12 high everywhere (callers asking for more get 12 too, except a deliberate thin one).
  const bar = Math.min(height, 12);
  const shown = useSharedValue(0);
  const trackW = useSharedValue(0);
  // After the fill lands, a soft shine sweeps across it once (0 → 1). Not with Reduce Motion.
  const shine = useSharedValue(0);
  useEffect(() => {
    // Grows with the same spring as every other bar.
    shown.set(reduceMotion ? withTiming(pct, { duration: 200 }) : withSpring(pct, springs.fill));
    if (!reduceMotion && pct > 0) shine.set(withSequence(withTiming(0, { duration: 0 }), withDelay(450, withTiming(1, { duration: 650, easing: Easing.inOut(Easing.quad) }))));
  }, [pct, reduceMotion, shown, shine]);
  // Empty means empty: no fill at all at 0. Above 0 the fill is at least as wide as it is tall (a round end, not a sliver).
  const fill = useAnimatedStyle(() => {
    const v = shown.get();
    if (v <= 0.001) return { width: 0, opacity: 0 };
    return { width: Math.min(trackW.get(), Math.max(bar, v * trackW.get())), opacity: 1 };
  });
  // The shine: a slanted light band crossing the fill from left to right.
  const shineStyle = useAnimatedStyle(() => {
    const w = Math.max(bar, shown.get() * trackW.get());
    const p = shine.get();
    return { opacity: p > 0 && p < 1 ? 1 : 0, transform: [{ translateX: -SHINE_W + p * (w + SHINE_W * 2) }, { skewX: '-20deg' }] };
  });
  return (
    <View
      onLayout={(e) => trackW.set(e.nativeEvent.layout.width)}
      // Flat: a light track, the colored fill, no outline.
      style={{ height: bar, borderRadius: bar / 2, backgroundColor: track ?? t.c.empty, overflow: 'hidden' }}
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}
    >
      <Animated.View style={[{ height: bar, borderRadius: bar / 2, backgroundColor: color ?? t.c.success, overflow: 'hidden' }, fill]}>
        {!reduceMotion && <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: -2, bottom: -2, left: 0, width: SHINE_W, backgroundColor: alpha(roles.onBrand, 0.5) }, shineStyle]} />}
      </Animated.View>
    </View>
  );
}
/** Width of the progress bar's shine band. */
const SHINE_W = 18;

/* ---------- Progress ring ---------- */

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** A ring that fills clockwise (500 ms, ease-out, no overshoot) when it appears or changes, with anything in the middle. */
export function Ring({ value, size = 56, stroke = 6, color, track, children, label }: { /** 0 to 1 */ value: number; size?: number; stroke?: number; color?: string; track?: string; children?: ReactNode; label?: string }) {
  const t = useTheme();
  const reduceMotion = useReducedMotion();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, value));
  const shown = useSharedValue(reduceMotion ? pct : 0);
  useEffect(() => {
    shown.set(reduceMotion ? withTiming(pct, { duration: 200 }) : withTiming(pct, { duration: 500, easing: Easing.out(Easing.cubic) }));
  }, [pct, reduceMotion, shown]);
  // Only numbers in here (c is worked out above): this runs on the UI thread.
  const arc = useAnimatedProps(() => ({ strokeDashoffset: c * (1 - Math.max(0, Math.min(1, shown.get()))) }));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track ?? t.c.empty} strokeWidth={stroke} fill="none" />
        <AnimatedCircle cx={size / 2} cy={size / 2} r={r} stroke={color ?? t.c.success} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={`${c} ${c}`} animatedProps={arc} transform={`rotate(-90 ${size / 2} ${size / 2})`} opacity={pct > 0 ? 1 : 0} />
      </Svg>
      {children}
    </View>
  );
}

/* ---------- Skeleton ---------- */

/**
 * A placeholder for something still loading: a soft fill with a light band sweeping across it
 * (transform only, on the UI thread). Reduce Motion: a still fill.
 */
export function Skeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  const reduceMotion = useReducedMotion();
  const sweep = useSharedValue(0);
  const [w, setW] = useState(0);
  useEffect(() => {
    if (!reduceMotion) sweep.set(withRepeat(withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.quad) }), -1, false));
  }, [sweep, reduceMotion]);
  const band = useAnimatedStyle(() => ({ transform: [{ translateX: -w * 0.6 + sweep.get() * w * 1.6 }] }));
  return (
    // Fades in (180 ms) rather than popping onto the page.
    <Animated.View entering={FadeIn.duration(imageFade.duration)} onLayout={(e) => setW(e.nativeEvent.layout.width)} style={[{ ...box, borderRadius: radii.small, borderCurve: 'continuous', overflow: 'hidden' }, style]}>
      {!reduceMotion && w > 0 && <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, bottom: 0, width: w * 0.6, backgroundColor: alpha(roles.ink, 0.05) }, band]} />}
    </Animated.View>
  );
}


/* ---------- Section header: the same hierarchy on every screen ---------- */

export function SectionHeader({ title, subtitle, action, right, style }: { title: string; subtitle?: string; action?: { label: string; onPress: () => void }; right?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return (
    <View style={[styles.sh, style]}>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={[t.type.title2, { color: t.c.ink }]} accessibilityRole="header">
          {title}
        </Text>
        {/* Never one word alone on the last line. */}
        {subtitle ? <Text style={[t.type.callout, { color: t.c.ink2 }]}>{noWidow(subtitle)}</Text> : null}
      </View>
      {action && (
        <PressableScale onPress={action.onPress} accessibilityLabel={`${action.label}: ${title}`} style={styles.shAction}>
          <Text style={[t.type.callout, { color: t.c.ink2 }]}>{action.label}</Text>
        </PressableScale>
      )}
      {right}
    </View>
  );
}

/* ---------- Empty state ---------- */

/** Nothing here (yet): a small fox or an icon, one line in the title font, one quiet line, one button. Never a full page. */
export function EmptyState({
  icon,
  title,
  message,
  action,
  secondary,
  fox = false,
  children,
}: {
  icon?: IconName;
  title: string;
  message?: string;
  /** The ONE next step. Dark unless it's the screen's main action (`primary`). */
  action?: { label: string; onPress: () => void; icon?: IconName; primary?: boolean; testID?: string };
  /** A quieter alternative, as words under it. */
  secondary?: { label: string; onPress: () => void; testID?: string };
  /** The sleeping fox: a place with nothing in it yet. Never for an error. */
  fox?: boolean;
  /** Anything else under the message (a few words to try). */
  children?: ReactNode;
}) {
  const t = useTheme();
  return (
    <View style={styles.empty} accessibilityRole="summary">
      {fox ? <EmptyFox /> : icon ? <Icon name={icon} size={32} color={t.c.ink2} /> : null}
      <Text style={[t.type.title2, { color: t.c.ink, textAlign: 'center', marginTop: 12 }, t.noWidows.style]} accessibilityRole="header" {...t.noWidows.props}>
        {title}
      </Text>
      {message ? (
        <Text style={[t.type.callout, t.noWidows.style, { color: t.c.ink2, textAlign: 'center', maxWidth: 290 }]} {...t.noWidows.props}>
          {message}
        </Text>
      ) : null}
      {children}
      {action && <Button label={action.label} icon={action.icon} onPress={action.onPress} kind={action.primary ? 'primary' : 'dark'} style={{ marginTop: 16 }} testID={action.testID} />}
      {secondary && <TextButton label={secondary.label} onPress={secondary.onPress} testID={secondary.testID} />}
    </View>
  );
}

/* ---------- A titled list: rows straight on the page ---------- */

/** The side padding rows bring along. */
const SECTION_INSET = 16;

export function Section({ title, footer, children, right, tight = false }: { title?: string; footer?: string; children: ReactNode; right?: ReactNode; /** One row of a list of settings: no wide gap under it. */ tight?: boolean }) {
  const t = useTheme();
  return (
    <View style={{ marginBottom: tight ? 4 : t.layout.section }}>
      {(title || right) && (
        <View style={styles.sectionHeader}>
          {title && <Text style={[t.type.title2, { color: t.c.ink, flex: 1 }]}>{title}</Text>}
          {right}
        </View>
      )}
      {/* No box: rows sit on the page, and their own 16pt sides are pulled out so they line up with the title. */}
        <View style={[styles.sectionBody, { marginHorizontal: -SECTION_INSET }]}>{children}</View>
      {footer && <Text style={[t.type.footnote, styles.sectionFooter, { color: t.c.ink2 }]}>{footer}</Text>}
    </View>
  );
}

export function Separator({ inset = 16 }: { inset?: number }) {
  const t = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: t.c.hairline, marginLeft: inset }} />;
}

/* ---------- Search field (Android and web; iOS uses the native header search bar) ---------- */

export function SearchField({ value, onChangeText, placeholder, style, onFocus, onBlur, ...rest }: TextInputProps & { value: string; onChangeText: (s: string) => void }) {
  const t = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    // 48 high, a soft fill and no border; a thin grey line while you type.
    <View style={[styles.search, { ...t.box, borderRadius: radii.input, borderColor: focused ? t.c.ink3 : t.c.hairline }, style]}>
      <Icon name="search" size={18} color={t.c.ink} weight="semibold" />
      <TextInput maxFontSizeMultiplier={1.3}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={t.c.ink2}
        style={[t.type.input, styles.searchInput, { color: t.c.ink }]}
        returnKeyType="search"
        clearButtonMode="never"
        autoCorrect={false}
        accessibilityLabel={placeholder}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        {...rest}
      />
      {value.length > 0 && (
        <IconButton plain icon="closeCircle" label="Clear search" onPress={() => onChangeText('')} color={t.c.ink3} iconSize={17} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // A hit slop of 2 above and below makes the tap area 44.
  // In a grid: content starts on the left and the label can take the rest of the width.
  // Every stepper is the same width (150), so stacked ones line up.
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minWidth: 150, borderRadius: radii.full, borderCurve: 'continuous', paddingHorizontal: 4 },
  stepperValue: { minWidth: 36, textAlign: 'center', fontVariant: ['tabular-nums'] },
  stepperNumber: { minWidth: 36, alignItems: 'center' },
  stepperInput: { minWidth: 64, paddingVertical: 4, paddingHorizontal: 8, borderBottomWidth: 2 },
  // Rounded squares: the tick pops in on a basil fill.
  empty: { alignItems: 'center', gap: 8, paddingVertical: 40, paddingHorizontal: 24 },
  // 40 above every section, 12 between its title and its content.
  sh: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 40, marginBottom: 12 },
  shAction: { minHeight: 44, justifyContent: 'center', marginVertical: -12 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8, minHeight: 28 },
  sectionBody: { borderCurve: 'continuous' },
  // Lines up with the card's left edge.
  sectionFooter: { paddingHorizontal: 0, marginTop: 8 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 12, borderCurve: 'continuous', paddingLeft: 16, minHeight: 48, borderWidth: 1 },
  searchInput: { flex: 1, alignSelf: 'stretch', minHeight: 44, paddingVertical: 0, outlineStyle: 'none' } as never,
});

/* ---------- Segmented control ---------- */

/** The time, callable from gestures (UI thread) and handlers alike. */
function clock() {
  'worklet';
  return Date.now();
}

/** How the Segmented thumb moves to its new spot: a 320 ms spring, no bounce (theme/motion selectMotion). */
const SEG_MOVE = selectMotion.pill;

/**
 * Two or three options in a pill ("Metric | US"). Tap an option, or slide the ink pill across
 * with your finger: it follows the finger and settles on the nearest option when you let go.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  small,
  wide,
}: {
  options: { label: string; value: T; testID?: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  /** A compact version (the tap area stays 44 tall). */
  small?: boolean;
  /** As wide as the page, every option the same width (a page's tabs). */
  wide?: boolean;
}) {
  const t = useTheme();
  const reduceMotion = useReducedMotion();
  // Where each option sits, so the thumb can slide between them.
  const [slots, setSlots] = useState<({ x: number; y: number; w: number; h: number } | undefined)[]>([]);
  const measured = options.every((_, i) => !!slots[i]);
  // Every option as wide as the widest, so the pill only slides and never changes size: on the iPhone a width change lands a
  // frame after the slide, and for that moment the pill covered the words.
  const cell = measured && !wide ? Math.ceil(Math.max(...slots.slice(0, options.length).map((s) => s!.w))) : 0;
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const xs = useSharedValue<number[]>([]);
  const ws = useSharedValue<number[]>([]);
  const thumbX = useSharedValue(0);
  const thumbW = useSharedValue(0);
  const from = useSharedValue(0);
  // When a slide ended: the finger lifting right after isn't also a tap on the option under it.
  const slidAt = useSharedValue(0);

  useEffect(() => {
    if (!measured) return;
    const all = slots.slice(0, options.length) as { x: number; w: number }[];
    xs.set(all.map((s) => s.x));
    ws.set(all.map((s) => s.w));
    const s = all[index];
    // The first time it jumps straight there; after that it slides.
    const jump = thumbW.get() === 0 || reduceMotion;
    thumbX.set(jump ? s.x : withSpring(s.x, SEG_MOVE));
    thumbW.set(s.w);
  }, [measured, slots, index, options.length, reduceMotion, xs, ws, thumbX, thumbW]);

  const pick = (i: number) => {
    const o = options[i];
    if (o && o.value !== value) {
      haptics.select();
      onChange(o.value);
    }
  };
  // Sideways drags only, so the page still scrolls up and down.
  const slide = Gesture.Pan()
    .enabled(measured)
    .activeOffsetX([-6, 6])
    .failOffsetY([-12, 12])
    .onStart(() => {
      from.set(thumbX.get());
      slidAt.set(clock() + 60000);
    })
    .onChange((e) => {
      const x = xs.get();
      const w = ws.get();
      const max = x[x.length - 1] + w[w.length - 1] - thumbW.get();
      thumbX.set(Math.min(max, Math.max(x[0], from.get() + e.translationX)));
    })
    .onEnd(() => {
      const x = xs.get();
      const w = ws.get();
      const mid = thumbX.get() + thumbW.get() / 2;
      let best = 0;
      for (let i = 1; i < x.length; i++) if (Math.abs(x[i] + w[i] / 2 - mid) < Math.abs(x[best] + w[best] / 2 - mid)) best = i;
      thumbX.set(withSpring(x[best], SEG_MOVE));
      thumbW.set(w[best]);
      scheduleOnRN(pick, best);
    })
    .onFinalize(() => {
      if (slidAt.get() > clock()) slidAt.set(clock());
    });
  const thumbStyle = useAnimatedStyle(() => ({ width: thumbW.get(), transform: [{ translateX: thumbX.get() }] }));
  const first = slots[0];
  const face = [t.type.footnote, t.fonts.semibold];

  return (
    <GestureDetector gesture={slide}>
      <View style={[segStyles.wrap, t.box, wide && segStyles.wide]} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {/* The thumb and the options share this inner box, so the thumb lines up exactly with the
            option it sits behind (measured and placed from the same corner). */}
        <View style={segStyles.track}>
        {/* The pill slides behind the words, so it can never cover them; the chosen word turns white (150 ms). */}
        {measured && first && (
          <Animated.View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[segStyles.thumb, { top: first.y, height: first.h, backgroundColor: t.c.ink }, thumbStyle]} />
        )}
        {options.map((o, i) => {
          const selected = o.value === value;
          return (
            <PressableScale
              key={o.value}
              testID={o.testID}
              onPress={() => {
                if (clock() - slidAt.get() < 350) return;
                onChange(o.value);
              }}
              haptic="select"
              accessibilityRole="radio"
              aria-checked={selected}
              accessibilityLabel={o.label}
              hitSlop={small ? { top: 8, bottom: 8 } : { top: 5, bottom: 5 }}
              onLayout={(e) => {
                const { x, y, width: w, height: h } = e.nativeEvent.layout;
                setSlots((prev) => {
                  const p = prev[i];
                  if (p && p.x === x && p.y === y && p.w === w && p.h === h) return prev;
                  const next = [...prev];
                  next[i] = { x, y, w, h };
                  return next;
                });
              }}
              // Until the pill is ready, the chosen option draws its own.
              style={[segStyles.item, small && segStyles.itemSmall, wide && segStyles.itemWide, cell > 0 && { minWidth: cell }, { borderWidth: 1, borderColor: 'transparent' }, selected && !measured && { backgroundColor: t.c.ink, borderColor: t.c.ink }]}
            >
              <SegWord label={o.label} on={selected} style={face} off={t.c.ink2} onColor={t.c.onBrand} />
            </PressableScale>
          );
        })}
        </View>
      </View>
    </GestureDetector>
  );
}

/** One option's word: grey, or white on the pill, its colour changing in 150 ms (a fade with Reduce Motion too). */
function SegWord({ label, on, style, off, onColor }: { label: string; on: boolean; style: StyleProp<TextStyle>; off: string; onColor: string }) {
  const reduce = useReducedMotion();
  const v = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    v.set(withTiming(on ? 1 : 0, reduce ? reducedFade : { duration: selectMotion.labelMs }));
  }, [on, reduce, v]);
  const color = useAnimatedStyle(() => ({ color: interpolateColor(v.get(), [0, 1], [off, onColor]) }));
  return (
    <Animated.Text style={[style, color]} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
      {label}
    </Animated.Text>
  );
}

const segStyles = StyleSheet.create({
  wrap: { flexDirection: 'row', borderRadius: radii.full, padding: 4, borderCurve: 'continuous' },
  track: { flexDirection: 'row', flexGrow: 1 },
  wide: { alignSelf: 'stretch' },
  itemWide: { flex: 1, paddingHorizontal: 4 },
  // The pill on the chosen option.
  thumb: { position: 'absolute', left: 0, borderRadius: radii.full, borderCurve: 'continuous', overflow: 'hidden' },
  // 34 + 2 × 3 padding + 2 × 2 border = 44 tall.
  itemSmall: { minHeight: 34, minWidth: 48, paddingHorizontal: 12 },
  // 38 + the 3pt padding above and below = 44 to tap.
  item: { minHeight: 38, minWidth: 60, paddingHorizontal: 16, borderRadius: radii.full, alignItems: 'center', justifyContent: 'center', borderCurve: 'continuous' },
});
