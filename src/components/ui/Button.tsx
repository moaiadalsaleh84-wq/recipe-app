import { useEffect, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { Text } from '../Text';
import { usePress, PRESS } from '../../motion';
import { haptics, type HapticKind } from '../../lib/haptics';
import { edge, layout, night, radii, roles, type as typeScale, typography } from '../../theme';
import { durations } from '../../theme/motion';
import { Icon, type IconName } from '../Icon';

/**
 * primary   brand face, white label, brandLip edge (THE main action, one per screen)
 * secondary surface face, ink label, line border, darker edge
 * success   success face, white label, successLip edge
 * ghost     text only (ink)
 * selected  surfaceAlt face, ink border and label ("Loved it")
 * Older names still work: filled = primary, tinted = secondary, plain = ghost, reward.
 */
export type ButtonVariant = 'primary' | 'secondary' | 'success' | 'ghost' | 'selected' | 'filled' | 'tinted' | 'plain' | 'reward';
/** Older name for the variants PopButton took. */
export type PopButtonKind = 'primary' | 'secondary' | 'selected';

export type ButtonProps = Omit<PressableProps, 'style' | 'children'> & {
  /** The text on the button. Use `children` instead for custom content. */
  label?: string;
  children?: ReactNode;
  /** An icon before the label, or after it with `iconRight`. */
  icon?: IconName;
  iconRight?: IconName;
  /** Color of the leading icon (default: the label color). */
  iconColor?: string;
  variant?: ButtonVariant;
  /** Older name for `variant`. */
  kind?: PopButtonKind;
  /** Any other face color; its edge is a darker shade. */
  color?: string;
  /** Label color. Default: ink on light faces, white on bright ones. */
  textColor?: string;
  /** A small badge after the label, e.g. "+50 XP". */
  badge?: string;
  /** Text on the right end, e.g. "7 to buy" (the label moves to the left). */
  trailing?: string;
  /** large = 56 tall (main actions), medium = 44 tall ('small' is the older name). */
  size?: 'large' | 'medium' | 'small';
  /** False: the label always stays at its full 17pt (two buttons side by side keep the same text size). */
  fit?: boolean;
  /** Shows three bouncing dots in place of the label; the width stays the same. Not tappable. */
  loading?: boolean;
  /** Corner radius (default 16). */
  radius?: number;
  /** Height of the 3D edge (default 4). */
  depth?: number;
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

/** Faces that take ink-colored text: the page, cards and the soft tints. Bright fills take white. */
const NEUTRAL_FACES = new Set<string>([roles.bg, roles.surface, roles.surfaceAlt, roles.brandSoft, roles.line, night.greenTint, night.saffronTint]);
export const onFace = (face: string) => (NEUTRAL_FACES.has(face.toUpperCase()) ? roles.ink : roles.onBrand);

/** Is this face light enough to need dark text? */
export function isLight(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const lum = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return lum > 140;
}

type Look = { face: string; lip: string; border: string; text: string };

function lookFor(variant: ButtonVariant | 'custom', color?: string): Look {
  switch (variant) {
    case 'primary':
    case 'filled':
      return { face: roles.brand, lip: roles.brandLip, border: roles.brand, text: roles.onBrand };
    case 'secondary':
    case 'tinted':
      // White and flat: a 1px border, ink text, no 3D edge.
      return { face: roles.surface, lip: 'transparent', border: roles.border, text: roles.ink };
    case 'success':
      return { face: roles.success, lip: roles.successLip, border: roles.success, text: roles.onBrand };
    case 'reward':
      return { face: roles.streak, lip: edge(roles.streak), border: roles.streak, text: roles.onBrand };
    case 'selected':
      return { face: roles.surfaceAlt, lip: 'transparent', border: roles.ink, text: roles.ink };
    case 'ghost':
    case 'plain':
      return { face: 'transparent', lip: 'transparent', border: 'transparent', text: roles.ink };
    default:
      return { face: color!, lip: edge(color!), border: color!, text: onFace(color!) };
  }
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * The app's one button (Duolingo style): a face on a 4pt bottom edge. As the finger lands, the face
 * springs down 4pt onto the edge so the edge disappears (spring: damping 18, stiffness 500), with a
 * light haptic; it springs back on release. All on the UI thread. Reduce Motion: it dims instead.
 * Disabled: surfaceAlt face, inkFaint label, no edge, no haptic.
 */
export function Button({
  label,
  children,
  icon,
  iconRight,
  iconColor,
  variant: variantProp,
  kind,
  color,
  textColor: textColorProp,
  badge,
  trailing,
  size = 'large',
  loading = false,
  fit = true,
  radius: r = radii.button,
  depth: depthProp,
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
  // Pick the look: an explicit variant, or one that fits the face color.
  const variant: ButtonVariant | 'custom' = variantProp ?? kind ?? (color && color !== roles.brand ? (color === roles.bg || color === roles.surface ? 'secondary' : 'custom') : 'primary');
  const ghost = variant === 'ghost' || variant === 'plain';
  const look = lookFor(variant, color);
  const inactive = !!disabled;
  // Secondary buttons are flat (no edge), but keep the same room below so rows stay level.
  const flat = variant === 'secondary' || variant === 'tinted' || variant === 'selected';
  const depth = ghost || inactive || flat ? 0 : (depthProp ?? 4);
  const press = usePress({ scale: PRESS.base, drop: depth, dim: ghost ? 0.3 : 0 });

  const face = inactive ? (ghost ? 'transparent' : roles.surfaceAlt) : look.face;
  const border = inactive ? (ghost ? 'transparent' : roles.surfaceAlt) : look.border;
  const labelColor = inactive ? roles.inkFaint : (textColorProp ?? look.text);
  const badgeOnLight = onFace(face === 'transparent' ? roles.bg : face) === roles.ink;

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
      accessibilityLabel={accessibilityLabel ?? [label, badge, trailing].filter(Boolean).join(', ')}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive || loading}
      aria-disabled={inactive}
      pressRetentionOffset={12}
      onPressIn={(e) => {
        press.onPressIn();
        if (haptic) haptics.press('tap');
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
      style={[{ paddingBottom: flat && !inactive ? (depthProp ?? 4) : depth }, ghost && styles.ghost, style, press.style]}
    >
      {depth > 0 && <View style={[styles.edge, { top: depth, borderRadius: r, backgroundColor: look.lip }]} />}
      <Animated.View
        style={[
          styles.face,
          {
            backgroundColor: face,
            borderRadius: r,
            minHeight: large ? layout.buttonHeight : layout.buttonHeightMedium,
            paddingHorizontal: ghost ? 8 : large ? 20 : 14,
            borderColor: border,
            borderWidth: ghost ? 0 : flat && !inactive ? 1 : 2,
            justifyContent: trailing ? 'space-between' : 'center',
          },
          faceStyle,
          press.faceStyle,
        ]}
      >
        <Animated.View style={[styles.content, { justifyContent: trailing ? 'space-between' : 'center' }, contentFade]}>
          {children ?? (
            <>
              <View style={styles.main}>
                {icon && <Icon name={icon} size={large ? 20 : 18} color={inactive ? labelColor : (iconColor ?? labelColor)} weight="semibold" />}
                {label ? (
                  <Text style={[typeScale.headline, { color: labelColor, textAlign: 'center', flexShrink: 1 }]} numberOfLines={1} adjustsFontSizeToFit={fit} minimumFontScale={fit ? 0.75 : undefined}>
                    {label}
                  </Text>
                ) : null}
                {badge ? (
                  <View style={[styles.badge, { backgroundColor: badgeOnLight ? roles.surfaceAlt : night.xpBadge }]}>
                    <Text style={[typography.footnote, typeScale.mono, { color: badgeOnLight ? roles.ink : night.xpBadgeText }]} numberOfLines={1}>
                      {badge}
                    </Text>
                  </View>
                ) : null}
                {iconRight && <Icon name={iconRight} size={large ? 22 : 18} color={labelColor} weight="semibold" />}
              </View>
              {trailing ? (
                <Text style={[typography.footnote, { fontVariant: ['tabular-nums'], color: labelColor }]} numberOfLines={1}>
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
  edge: { position: 'absolute', left: 0, right: 0, bottom: 0, borderCurve: 'continuous' },
  face: { flexDirection: 'row', alignItems: 'center', borderCurve: 'continuous' },
  content: { flexGrow: 1, flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  main: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, flexShrink: 1 },
  badge: { borderRadius: radii.small, paddingHorizontal: 7, paddingVertical: 4 },
  ghost: { alignSelf: 'center' },
  dots: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: radii.chip },
});
