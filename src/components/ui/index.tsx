/**
 * Small building blocks shared across screens.
 * All tappable pieces are at least 44pt and give press + haptic feedback.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { Text } from '../Text';
import { noWidow, num } from '../../lib/text';
import { imageFade, springs } from '../../motion';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import { haptics } from '../../lib/haptics';
import Animated, {
  Easing,
  FadeIn,
  ReduceMotion,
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
import type { HapticKind } from '../../lib/haptics';
import { alpha, useTheme, pop, roles, sans, typography, radii } from '../../theme';
import { numberLine } from '../../theme/typography';
import Svg, { Circle, Path } from 'react-native-svg';
import { EmptyFox } from '../mascot/EmptyFox';
import { Icon, type IconName } from '../Icon';
import { PressableScale } from './PressableScale';
import { Button } from './Button';
import { SwapNumber } from '../night';
import { PopIconButton } from '../pop/PopIconButton';
import { Lift } from '../pop/Lift';

export { Button, type ButtonProps, type ButtonVariant } from './Button';
export { Chip } from './Chip';


/** A round white button for the top right of a screen (share, settings…). */
export function HeaderButton({ icon, onPress, accessibilityLabel, disabled }: { icon: IconName; onPress: () => void; accessibilityLabel: string; disabled?: boolean }) {
  return <PopIconButton icon={icon} onPress={onPress} disabled={disabled} accessibilityLabel={accessibilityLabel} iconSize={19} />;
}

/* ---------- Button ---------- */


/**
 * A text link ("Maybe later", "Not now", "See recipe"): the same link style as night/TextButton
 * (plain medium text, no underline), a 44pt tap area. `small` is for fine print links.
 */
export function TextButton({ label, onPress, icon, color, small, disabled, style, accessibilityLabel, accessibilityRole = 'button', testID }: { label: string; onPress: () => void; icon?: IconName; color?: string; small?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; accessibilityLabel?: string; accessibilityRole?: 'button' | 'link'; testID?: string }) {
  const t = useTheme();
  const ink = color ?? t.colors.label;
  return (
    // Dims the moment your finger lands (on the UI thread), like every other button.
    <PressableScale
      onPress={onPress}
      disabled={disabled}

      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel ?? label}
      testID={testID}
      style={[styles.textButton, style]}
    >
      {icon && <Icon name={icon} size={small ? 13 : 16} color={ink} weight="bold" />}
      <Text style={[small ? styles.textButtonSmall : styles.textButtonLabel, { color: ink, textAlign: 'center' }]}>{label}</Text>
    </PressableScale>
  );
}


/** Round icon-only button, e.g. in headers or over photos. */
export function IconButton({
  icon,
  onPress,
  accessibilityLabel,
  color,
  background,
  size = 44,
  iconSize = 18,
  disabled,
  style,
  haptic = 'tap',
  onLongPress,
  onPressOut,
}: {
  haptic?: HapticKind | null;
  /** Held down (after 350 ms). */
  onLongPress?: () => void;
  onPressOut?: () => void;
  icon: IconName;
  onPress: () => void;
  accessibilityLabel: string;
  color?: string;
  background?: string;
  size?: number;
  iconSize?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={350}
      onPressOut={onPressOut}
      disabled={disabled}
      haptic={haptic}
      accessibilityLabel={accessibilityLabel}
      hitSlop={size < 44 ? (44 - size) / 2 : 0}
      style={[
        { width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' },
        background ? { backgroundColor: background } : null,
        style,
      ]}
    >
      <Icon name={icon} size={iconSize} color={color ?? t.colors.tint} weight="semibold" />
    </PressableScale>
  );
}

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
      style={[styles.stepper, { backgroundColor: t.colors.fill, borderRadius: t.radius.pill }]}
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
      <IconButton
        icon="minus"
        haptic="select"
        accessibilityLabel={`Decrease ${label}`}
        disabled={value <= min || editing}
        onPress={() => onChange(Math.max(min, value - step))}
        onLongPress={() => startRepeat(-1)}
        onPressOut={stopRepeat}
        color={t.colors.label}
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
          style={[t.type.headline, styles.stepperValue, styles.stepperInput, { color: t.colors.label, borderColor: t.pop.sky }]}
          testID="stepper-input"
        />
      ) : editable ? (
        <PressableScale onPress={() => setEditing(true)} haptic={null} accessibilityRole="button" accessibilityLabel={`${num(value)}. Tap to type your ${label}`} hitSlop={8}>
          <View style={styles.stepperNumber} testID="stepper-value">
            <SwapNumber style={[t.type.headline, { color: t.colors.label }]}>{num(value)}</SwapNumber>
          </View>
        </PressableScale>
      ) : (
        <View style={styles.stepperNumber} testID="stepper-value">
          <SwapNumber style={[t.type.headline, { color: t.colors.label }]}>{num(value)}</SwapNumber>
        </View>
      )}
      <IconButton
        icon="plus"
        haptic="select"
        accessibilityLabel={`Increase ${label}`}
        disabled={value >= max || editing}
        onPress={() => onChange(Math.min(max, value + step))}
        onLongPress={() => startRepeat(1)}
        onPressOut={stopRepeat}
        color={t.colors.label}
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
export function DrawnCheck({ size = 14, color = pop.ink, delay = 0 }: { size?: number; color?: string; delay?: number }) {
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
      style={{ height: bar, borderRadius: bar / 2, backgroundColor: track ?? t.colors.track, overflow: 'hidden' }}
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}
    >
      <Animated.View style={[{ height: bar, borderRadius: bar / 2, backgroundColor: color ?? t.colors.success, overflow: 'hidden' }, fill]}>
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
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track ?? t.colors.fillStrong} strokeWidth={stroke} fill="none" />
        <AnimatedCircle cx={size / 2} cy={size / 2} r={r} stroke={color ?? t.colors.success} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={`${c} ${c}`} animatedProps={arc} transform={`rotate(-90 ${size / 2} ${size / 2})`} opacity={pct > 0 ? 1 : 0} />
      </Svg>
      {children}
    </View>
  );
}

/**
 * A number that counts up or down to its new value (500ms, eased). The counting is only a show: a timer
 * always puts the real number there at the end, so it can never stay at 0 if frames are missed while the
 * app is starting. With Reduce Motion it just shows the new number. 1,000+ get a thousands separator.
 */
export function AnimatedNumber({ value, style, duration = 500, prefix = '', suffix = '', testID }: { value: number; style?: StyleProp<TextStyle>; duration?: number; prefix?: string; suffix?: string; testID?: string }) {
  const reduceMotion = useReducedMotion();
  const [counting, setCounting] = useState(0);
  const at = useRef(0);
  useEffect(() => {
    const from = at.current;
    const start = Date.now();
    let frame = 0;
    const show = (v: number) => {
      at.current = v;
      setCounting(v);
    };
    const tick = () => {
      const p = Math.min(1, (Date.now() - start) / duration);
      show(Math.round(from + (value - from) * (1 - (1 - p) ** 3)));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const end = setTimeout(() => {
      cancelAnimationFrame(frame);
      show(value);
    }, duration + 100);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(end);
    };
  }, [value, duration]);
  const n = reduceMotion ? value : counting;
  const flat = StyleSheet.flatten([{ fontVariant: ['tabular-nums'] as TextStyle['fontVariant'] }, style]) ?? {};
  const roomy: TextStyle = { ...flat, lineHeight: Math.max(flat.lineHeight ?? 0, numberLine(flat.fontSize ?? 16)) };
  const finalText = `${prefix}${num(value)}${suffix}`;
  return (
    // An invisible copy of the final text gives the size; the counting text sits exactly on top. Plain
    // text, not a text field: iOS cut the tops of the digits off in a field.
    <View accessible accessibilityLabel={finalText} testID={testID ? `${testID}-box` : undefined}>
      <Text style={[roomy, { opacity: 0 }]} numberOfLines={1} importantForAccessibility="no" accessibilityElementsHidden>
        {finalText}
      </Text>
      <Text style={[roomy, styles.counting]} numberOfLines={1} importantForAccessibility="no" accessibilityElementsHidden testID={testID}>
        {`${prefix}${num(n)}${suffix}`}
      </Text>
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
    <Animated.View entering={FadeIn.duration(imageFade.duration)} onLayout={(e) => setW(e.nativeEvent.layout.width)} style={[{ backgroundColor: roles.surfaceAlt, borderRadius: radii.thumbnail, borderCurve: 'continuous', overflow: 'hidden' }, style]}>
      {!reduceMotion && w > 0 && <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, bottom: 0, width: w * 0.6, backgroundColor: alpha(roles.ink, 0.05) }, band]} />}
    </Animated.View>
  );
}


/* ---------- Section header: the same hierarchy on every screen ---------- */

export function SectionHeader({ title, subtitle, action, right, style }: { title: string; subtitle?: string; action?: { label: string; onPress: () => void }; right?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return (
    <View style={[styles.sh, style]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[t.type.title2, { color: t.colors.label }]} accessibilityRole="header">
          {title}
        </Text>
        {/* Never one word alone on the last line. */}
        {subtitle ? <Text style={[t.type.subhead, { color: t.colors.secondaryLabel }]}>{noWidow(subtitle)}</Text> : null}
      </View>
      {action && (
        <PressableScale onPress={action.onPress} accessibilityLabel={`${action.label}: ${title}`} style={styles.shAction}>
          <Text style={[t.type.subhead, { color: t.colors.tint, ...t.fonts.semibold }]}>{action.label}</Text>
          <Icon name="chevronRight" size={12} color={t.colors.tint} weight="bold" />
        </PressableScale>
      )}
      {right}
    </View>
  );
}

/* ---------- Empty state ---------- */

export function EmptyState({
  icon,
  title,
  message,
  action,
  secondary,
  fox = false,
}: {
  icon: IconName;
  title: string;
  message: string;
  /** The ONE pre-selected next step. */
  action?: { label: string; onPress: () => void; icon?: IconName };
  /** A quieter alternative, as a text link under it. */
  secondary?: { label: string; onPress: () => void };
  /** The calm sleeping fox instead of the icon circle (a place with nothing in it yet; never an error). */
  fox?: boolean;
}) {
  const t = useTheme();
  return (
    <View style={styles.empty} accessibilityRole="summary">
      {fox ? (
        <EmptyFox size={96} />
      ) : (
        <View style={[styles.emptyIcon, { backgroundColor: t.colors.tintSoft }]}>
          <Icon name={icon} size={36} color={t.colors.tint} weight="semibold" />
        </View>
      )}
      <Text style={[t.type.title2, { color: t.colors.label, textAlign: 'center' }]}>{title}</Text>
      <Text style={[t.type.callout, t.noWidows.style, { color: t.colors.secondaryLabel, textAlign: 'center', maxWidth: 290 }]} {...t.noWidows.props}>
        {message}
      </Text>
      {action && (
        // Its own row, so the button's size never depends on the text above it.
        <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 10 }}>
          <Button label={action.label} icon={action.icon} onPress={action.onPress} variant="filled" size="medium" style={{ alignSelf: 'auto' }} />
        </View>
      )}
      {secondary && (
        <TextButton label={secondary.label} onPress={secondary.onPress} accessibilityRole="link" />
      )}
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
          {title && <Text style={[t.type.title2, { color: t.colors.label, flex: 1 }]}>{title}</Text>}
          {right}
        </View>
      )}
      {/* No box: rows sit on the page, and their own 16pt sides are pulled out so they line up with the title. */}
      <Lift radius={t.layout.cardRadius}>
        <View style={[styles.sectionBody, { marginHorizontal: -SECTION_INSET }]}>{children}</View>
      </Lift>
      {footer && <Text style={[t.type.footnote, styles.sectionFooter, { color: t.colors.secondaryLabel }]}>{footer}</Text>}
    </View>
  );
}

export function Separator({ inset = 16 }: { inset?: number }) {
  const t = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: t.colors.separator, marginLeft: inset }} />;
}

/* ---------- Search field (Android and web; iOS uses the native header search bar) ---------- */

export function SearchField({ value, onChangeText, placeholder, style, onFocus, onBlur, ...rest }: TextInputProps & { value: string; onChangeText: (s: string) => void }) {
  const t = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    // 48 high, a soft fill and no border; a thin grey line while you type.
    <View style={[styles.search, { backgroundColor: t.colors.fill, borderRadius: radii.input, borderColor: focused ? t.night.pinkLine : 'transparent' }, style]}>
      <Icon name="search" size={18} color={t.colors.label} weight="semibold" />
      <TextInput maxFontSizeMultiplier={1.3}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={t.colors.secondaryLabel}
        style={[t.type.input, styles.searchInput, { color: t.colors.label }]}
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
        <IconButton icon="closeCircle" accessibilityLabel="Clear search" onPress={() => onChangeText('')} color={t.colors.tertiaryLabel} size={44} iconSize={17} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  textButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 12 },
  textButtonLabel: { ...typography.body, ...sans.medium, flexShrink: 1 },
  textButtonSmall: { ...typography.callout, ...sans.medium },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 16,
  },
  // A hit slop of 2 above and below makes the tap area 44.
  chipBordered: { minHeight: 40 },
  // In a grid: content starts on the left and the label can take the rest of the width.
  chipFill: { justifyContent: 'flex-start', paddingHorizontal: 12 },
  headerButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonLarge: { minHeight: 54, paddingHorizontal: 24 },
  buttonMedium: { minHeight: 46, paddingHorizontal: 20 },
  // Every stepper is the same width (150), so stacked ones line up.
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minWidth: 150, borderRadius: radii.chip, borderCurve: 'continuous', paddingHorizontal: 2 },
  stepperDivider: { width: StyleSheet.hairlineWidth, height: 18 },
  counting: { position: 'absolute', top: 0, left: 0, right: 0 },
  stepperValue: { minWidth: 36, textAlign: 'center', fontVariant: ['tabular-nums'] },
  stepperNumber: { minWidth: 36, alignItems: 'center' },
  stepperInput: { minWidth: 64, paddingVertical: 4, paddingHorizontal: 6, borderBottomWidth: 2 },
  // Rounded squares: the tick pops in on a basil fill.
  empty: { alignItems: 'center', gap: 8, paddingVertical: 40, paddingHorizontal: 24 },
  print: { borderRadius: radii.card, borderWidth: 1, padding: 5, paddingBottom: 14, borderCurve: 'continuous' },
  printPhoto: { flex: 1, borderRadius: radii.thumbnail },
  center: { alignItems: 'center', justifyContent: 'center' },
  // 32 above every section, 12 between its title and its content. (Buttons on the right bring their own 44pt height.)
  sh: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 32, marginBottom: 12 },
  shAction: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, paddingLeft: 8 },
  emptyIcon: { width: 96, height: 96, borderRadius: radii.chip, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  emptyIconInner: { width: 72, height: 72, borderRadius: radii.chip, alignItems: 'center', justifyContent: 'center' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8, minHeight: 28 },
  sectionBody: { borderCurve: 'continuous' },
  // Lines up with the card's left edge.
  sectionFooter: { paddingHorizontal: 0, marginTop: 8 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, borderCurve: 'continuous', paddingLeft: 14, minHeight: 48, borderWidth: 1 },
  searchInput: { flex: 1, alignSelf: 'stretch', minHeight: 44, paddingVertical: 0, outlineStyle: 'none' } as never,
});

/* ---------- Segmented control ---------- */

/** The time, callable from gestures (UI thread) and handlers alike. */
function clock() {
  'worklet';
  return Date.now();
}

/** How the Segmented thumb moves to its new spot (no bounce). */
const SEG_MOVE = { duration: 320, dampingRatio: 1 };

/**
 * Two or three options in a pill ("Metric | US"). Tap an option, or slide the yellow thumb across
 * with your finger: it follows the finger and settles on the nearest option when you let go.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  small,
}: {
  options: { label: string; value: T }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  /** A compact version (the tap area stays 44 tall). */
  small?: boolean;
}) {
  const t = useTheme();
  const reduceMotion = useReducedMotion();
  // Where each option sits, so the thumb can slide between them.
  const [slots, setSlots] = useState<({ x: number; y: number; w: number; h: number } | undefined)[]>([]);
  const measured = options.every((_, i) => !!slots[i]);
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
    thumbW.set(jump ? s.w : withSpring(s.w, SEG_MOVE));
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
      thumbW.set(withSpring(w[best], SEG_MOVE));
      scheduleOnRN(pick, best);
    })
    .onFinalize(() => {
      if (slidAt.get() > clock()) slidAt.set(clock());
    });
  const thumbStyle = useAnimatedStyle(() => ({ width: thumbW.get(), transform: [{ translateX: thumbX.get() }] }));
  const first = slots[0];

  return (
    <GestureDetector gesture={slide}>
      <View style={[segStyles.wrap, { backgroundColor: t.colors.fill, borderColor: t.colors.border }]} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {/* The thumb and the options share this inner box, so the thumb lines up exactly with the
            option it sits behind (measured and placed from the same corner). */}
        <View style={segStyles.track}>
        {measured && first && (
          <Animated.View
            pointerEvents="none"
            style={[segStyles.thumb, { top: first.y, height: first.h, backgroundColor: t.night.cream, borderColor: t.night.cream, borderBottomColor: t.night.creamEdge, borderWidth: 2 }, thumbStyle]}
          />
        )}
        {options.map((o, i) => {
          const selected = o.value === value;
          return (
            <PressableScale
              key={o.value}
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
              // Until the thumb is ready, the chosen option draws its own yellow pill.
              style={[segStyles.item, small && segStyles.itemSmall, { borderWidth: t.stroke.thin, borderColor: 'transparent' }, selected && !measured && { backgroundColor: t.night.cream, borderColor: t.night.cream }]}
            >
              <SegLabel label={o.label} on={selected} style={[t.type.footnote, t.fonts.semibold, { fontSize: small ? 13 : 14 }]} color={t.colors.secondaryLabel} onColor={t.night.onBright} />
            </PressableScale>
          );
        })}
        </View>
      </View>
    </GestureDetector>
  );
}

/** An option's word. It sits above the sliding pill, and its colour fades over (150 ms) as the pill arrives under it. */
function SegLabel({ label, on, style, color, onColor }: { label: string; on: boolean; style: StyleProp<TextStyle>; color: string; onColor: string }) {
  const p = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    p.set(withTiming(on ? 1 : 0, { duration: 150, reduceMotion: ReduceMotion.Never }));
  }, [on, p]);
  const off = useAnimatedStyle(() => ({ opacity: 1 - p.get() }));
  const chosen = useAnimatedStyle(() => ({ opacity: p.get() }));
  return (
    <View>
      <Animated.View style={off}>
        <Text style={[style, { color }]}>{label}</Text>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, chosen]} accessible={false} aria-hidden>
        <Text style={[style, { color: onColor }]}>{label}</Text>
      </Animated.View>
    </View>
  );
}

const segStyles = StyleSheet.create({
  wrap: { flexDirection: 'row', borderRadius: radii.chip, padding: 3, borderWidth: 0, borderCurve: 'continuous' },
  track: { flexDirection: 'row' },
  // The yellow pill behind the chosen option (slides; childless, so animating its width is cheap).
  thumb: { position: 'absolute', zIndex: 0, left: 0, borderRadius: radii.chip, borderCurve: 'continuous' },
  // 34 + 2 × 3 padding + 2 × 2 border = 44 tall.
  itemSmall: { minHeight: 34, minWidth: 48, paddingHorizontal: 10 },
  // 38 + the 3pt padding above and below = 44 to tap.
  item: { zIndex: 1, minHeight: 38, minWidth: 60, paddingHorizontal: 14, borderRadius: radii.chip, alignItems: 'center', justifyContent: 'center', borderCurve: 'continuous' },
});
