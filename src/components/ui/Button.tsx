import { useEffect, type ReactElement, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { Text } from '../Text';
import { usePress } from '../../motion';
import { haptics, type HapticKind } from '../../lib/haptics';
import { alpha, layout, onButter, radii, roles } from '../../theme';
import { radius, type as brioType } from '../../theme/brio';
import { durations } from '../../theme/motion';
import { Icon, type IconName } from '../Icon';

/**
 * Chunky (Round 7): every filled button sits on a darker bottom edge and presses down 2 pt onto it.
 * primary   black with a slim lip, white label: THE main action, never two on one screen (Brio: no orange)
 * butter    butter yellow, ink label: a friendly second action on a colour block
 * white     white, ink label: the main action ON a colour block (orange, basil), where orange would vanish
 * dark      ink, white label: another main action
 * secondary white with an ink outline, ink label: the quiet choice
 * plain     words only
 */
export type ButtonKind = 'primary' | 'butter' | 'white' | 'dark' | 'secondary' | 'plain';

export type ButtonProps = Omit<PressableProps, 'style' | 'children'> & {
  /** The text on the button (or a rolling number, with its own text style: then give an accessibilityLabel). */
  label?: string | ReactElement;
  children?: ReactNode;
  /** An icon before the label, or after it with `iconRight`. */
  icon?: IconName;
  iconRight?: IconName;
  kind?: ButtonKind;
  /** It deletes something: a red label (on secondary or plain). */
  danger?: boolean;
  /** On the butter background (Cook mode): secondary and plain turn see-through with ink words. */
  onDark?: boolean;
  /** Text on the right end, e.g. "7 to buy" (the label moves to the left). */
  trailing?: string;
  /** 52 tall. `small` (44) is for a button inside a row or a card. */
  size?: 'large' | 'small';
  /** False: the label always stays at its full 17pt (two buttons side by side keep the same text size). */
  fit?: boolean;
  /** Shows three bouncing dots in place of the label; the width stays the same. Not tappable. */
  loading?: boolean;
  /** Layout of the whole button (margins, flex, width). */
  style?: StyleProp<ViewStyle>;
  /** Layout inside the face (padding, row, height). */
  faceStyle?: StyleProp<ViewStyle>;
  /**
   * Haptic. A light impact plays as the finger lands (null: none). A stronger kind
   * ('medium', 'success', 'warning') also plays when the press completes.
   */
  haptic?: HapticKind | null;
};

/** The darker strip under the face: the button's thickness, and how far it presses down. */
const EDGE = 2;
const DROP = 2;
type Look = { face: string; edge: string; text: string };
const LOOKS: Record<ButtonKind, Look> = {
  primary: { face: roles.ink, edge: '#3A3A3A', text: roles.onBrand },
  butter: { face: roles.butter, edge: roles.butterEdge, text: roles.ink },
  white: { face: roles.surface, edge: alpha(roles.ink, 0.22), text: roles.ink },
  dark: { face: roles.ink, edge: '#3A3A3A', text: roles.onBrand },
  secondary: { face: roles.surface, edge: alpha(roles.ink, 0.85), text: roles.ink },
  plain: { face: 'transparent', edge: 'transparent', text: roles.ink },
};

const NIGHT: Look = { face: onButter.surface, edge: 'transparent', text: onButter.ink };
const NIGHT_PLAIN: Look = { face: 'transparent', edge: 'transparent', text: onButter.ink };

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * The app's one button: a chunky pill on its darker edge. The face presses down 2 pt as the finger lands, with a
 * light haptic, and springs back on release. All on the UI thread. Reduce Motion: it dims instead.
 * Disabled: an empty face with a faint label, no edge, no haptic.
 */
export function Button({
  label,
  children,
  icon,
  iconRight,
  kind = 'primary',
  danger = false,
  onDark = false,
  trailing,
  size = 'large',
  loading = false,
  fit = true,
  style,
  faceStyle,
  haptic = 'tap',
  disabled,
  onPressIn,
  onPressOut,
  onPress,
  accessibilityLabel,
  ...rest
}: ButtonProps) {
  const large = size === 'large';
  const plain = kind === 'plain';
  const look = onDark && plain ? NIGHT_PLAIN : onDark && kind === 'secondary' ? NIGHT : LOOKS[kind];
  const inactive = !!disabled;
  const press = usePress({ scale: 1, drop: plain ? 0 : DROP });
  const labelColor = inactive ? (onDark ? onButter.ink3 : roles.ink3) : danger ? roles.danger : look.text;
  const face = useAnimatedStyle(() => ({ backgroundColor: inactive ? (plain ? 'transparent' : roles.empty) : look.face }));

  // Loading: the content fades out (it keeps its width) and three dots fade in.
  const reduce = useReducedMotion();
  const busy = useSharedValue(loading ? 1 : 0);
  useEffect(() => {
    busy.set(withTiming(loading ? 1 : 0, { duration: durations.fast }));
  }, [loading, busy]);
  const contentFade = useAnimatedStyle(() => ({ opacity: 1 - busy.get() }));
  const dotsFade = useAnimatedStyle(() => ({ opacity: busy.get() }));

  return (
    <AnimatedPressable
      {...rest}
      accessibilityRole={rest.accessibilityRole ?? 'button'}
      accessibilityLabel={accessibilityLabel ?? [typeof label === 'string' ? label : null, trailing].filter(Boolean).join(', ')}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive || loading}
      aria-disabled={inactive}
      pressRetentionOffset={12}
      onPressIn={(e) => {
        press.onPressIn();
        if (haptic && haptic !== 'medium') haptics.press('tap');
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        press.onPressOut();
        onPressOut?.(e);
      }}
      onPress={(e) => {
        if (haptic && haptic !== 'tap' && haptic !== 'select') haptics.press(haptic);
        onPress?.(e);
      }}
      style={[plain && styles.plain, style, press.style]}
    >
      <View style={[styles.edge, { backgroundColor: inactive ? 'transparent' : look.edge }]}>
      <Animated.View
        style={[
          styles.face,
          plain ? null : styles.onEdge,
          kind === 'secondary' && !inactive && !onDark && styles.outline,
          onDark && kind === 'secondary' && styles.hairlineDark,
          { minHeight: large ? layout.button : layout.buttonSmall, paddingHorizontal: plain ? 8 : large ? 24 : 16, justifyContent: trailing ? 'space-between' : 'center' },
          faceStyle,
          face,
          press.faceStyle,
        ]}
      >
        <Animated.View style={[styles.content, !fit && styles.whole, { justifyContent: trailing ? 'space-between' : 'center' }, contentFade]}>
          {children ?? (
            <>
              <View style={[styles.main, !fit && styles.whole]}>
                {icon && <Icon name={icon} size={large ? 20 : 18} color={labelColor} weight="semibold" />}
                {typeof label === 'object' ? label : label ? (
                  <Text style={[large ? brioType.button : brioType.buttonSmall, { color: labelColor, textAlign: 'center', flexShrink: fit ? 1 : 0 }]} numberOfLines={1} adjustsFontSizeToFit={fit} minimumFontScale={fit ? 0.75 : undefined}>
                    {label}
                  </Text>
                ) : null}
                {iconRight && <Icon name={iconRight} size={large ? 22 : 18} color={labelColor} weight="semibold" />}
              </View>
              {trailing ? (
                <Text style={[brioType.footnote, { fontVariant: ['tabular-nums'], color: labelColor }]} numberOfLines={1}>
                  {trailing}
                </Text>
              ) : null}
            </>
          )}
        </Animated.View>
        {loading && (
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.dots, dotsFade]} accessibilityElementsHidden>
            {[0, 1, 2].map((i) => (
              <Dot key={i} index={i} color={labelColor} reduce={reduce} />
            ))}
          </Animated.View>
        )}
      </Animated.View>
      </View>
    </AnimatedPressable>
  );
}

/** One of the three loading dots: hops 4pt, one after another. Reduce Motion: they pulse instead. */
function Dot({ index, color, reduce }: { index: number; color: string; reduce: boolean }) {
  const v = useSharedValue(0);
  useEffect(() => {
    const hop = withSequence(withTiming(1, { duration: durations.base }), withTiming(0, { duration: durations.base }));
    v.set(withDelay(index * 120, withRepeat(withSequence(hop, withTiming(0, { duration: 240 })), -1, false)));
  }, [index, v]);
  const style = useAnimatedStyle(() => (reduce ? { opacity: 0.4 + 0.6 * v.get() } : { transform: [{ translateY: -4 * v.get() }] }));
  return <Animated.View style={[styles.dot, { backgroundColor: color }, style]} />;
}

const styles = StyleSheet.create({
  // The edge is the same pill, a little taller, behind the face.
  edge: { borderRadius: radius.button, borderCurve: 'continuous' },
  face: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.button, borderCurve: 'continuous' },
  onEdge: { marginBottom: EDGE },
  outline: { borderWidth: 2, borderColor: roles.ink },
  hairlineDark: { borderColor: onButter.hairline },
  content: { flexGrow: 1, flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  main: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, flexShrink: 1 },
  // fit={false}: the label keeps its full width (the button around it grows instead).
  whole: { flexShrink: 0 },
  plain: { alignSelf: 'center' },
  dots: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: radii.full },
});
