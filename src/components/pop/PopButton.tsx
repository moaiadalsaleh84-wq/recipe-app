import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { Text } from '../Text';
import { EASE_CUBIC, pressOut } from '../../motion';
import { haptics, type HapticKind } from '../../lib/haptics';
import { depth as DEPTH, edge, layout, night, radius, type as typeScale } from '../../theme';
import { Icon, type IconName } from '../Icon';

export type PopButtonKind = 'primary' | 'secondary' | 'selected';

type Props = Omit<PressableProps, 'style' | 'children'> & {
  /** The text on the button. Use `children` instead for custom content. */
  label?: string;
  children?: ReactNode;
  /** An icon before the label, or after it with `iconRight`. */
  icon?: IconName;
  iconRight?: IconName;
  /** Color of the leading icon (default: the label color). */
  iconColor?: string;
  /**
   * primary   cream face, dark label, #A9A296 edge (THE main action, one per screen)
   * secondary page-colored face, 2px #2E2C29 border and edge
   * selected  pink border and label on a pink tint, pink edge ("Loved it", "Cheeky")
   * Default: primary, or the look that fits `color` when one is given.
   */
  kind?: PopButtonKind;
  /** Any other face color (e.g. pink); its edge is a darker shade. */
  color?: string;
  /** Label color. Default: dark on light faces, cream on dark ones. */
  textColor?: string;
  /** A small mono badge after the label, e.g. "+50 XP". */
  badge?: string;
  /** Mono text on the right end, e.g. "7 TO BUY" (the label moves to the left). */
  trailing?: string;
  /** large = 56 tall (main actions), small = 44 tall; plus the 4pt edge. */
  size?: 'large' | 'small';
  /** Corner radius (default 14). */
  radius?: number;
  /** Height of the 3D edge (default 4). */
  depth?: number;
  /** Layout of the whole button (margins, flex, width). */
  style?: StyleProp<ViewStyle>;
  /** Layout inside the face (padding, row, height). */
  faceStyle?: StyleProp<ViewStyle>;
  /** Haptic on press-in. Default: a light impact. */
  haptic?: HapticKind | null;
};

/** Is this face light enough to need dark text? */
export function isLight(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const lum = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return lum > 140;
}

/**
 * The app's 3D button (Duolingo style): a face sitting on a 4pt bottom edge. While your finger is
 * down the face moves down 4pt onto the edge, so the edge disappears (90 ms in, 160 ms out, no
 * bounce), with a light haptic on press-in.
 */
export function PopButton({
  label,
  children,
  icon,
  iconRight,
  iconColor,
  kind: kindProp,
  color,
  textColor: textColorProp,
  badge,
  trailing,
  size = 'large',
  radius: r = radius.md,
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
}: Props) {
  const reduceMotion = useReducedMotion();
  const depth = depthProp ?? DEPTH.button;
  const down = useSharedValue(0);
  // Only plain numbers in here: this runs on the UI thread.
  const faceMove = useAnimatedStyle(() => ({ transform: [{ translateY: down.get() * depth }] }));
  const large = size === 'large';
  const press = (to: number) => down.set(reduceMotion ? to : withTiming(to, to ? { duration: 90, easing: EASE_CUBIC } : pressOut));

  // Pick the look: an explicit kind, or one that fits the face color.
  const kind: PopButtonKind | 'custom' = kindProp ?? (color && color !== night.cream ? (color === night.bg || color === night.card ? 'secondary' : 'custom') : 'primary');
  let face: string;
  let edgeColor: string;
  let border: string;
  if (kind === 'primary') {
    face = night.cream;
    edgeColor = night.creamEdge;
    border = night.cream;
  } else if (kind === 'secondary') {
    face = night.bg;
    edgeColor = night.edge;
    border = night.edge;
  } else if (kind === 'selected') {
    face = night.pinkTint;
    edgeColor = night.pinkEdge;
    border = night.pink;
  } else {
    face = color!;
    edgeColor = edge(color!);
    border = color!;
  }
  const textColor = textColorProp ?? (kind === 'selected' ? night.pink : isLight(face) ? night.onBright : night.text);
  // Disabled: same shape, quieter colors, never see-through.
  if (disabled) {
    face = night.card;
    edgeColor = night.edge;
    border = night.edge;
  }
  const labelColor = disabled ? night.tertiary : textColor;

  return (
    <Pressable
      {...rest}
      accessibilityRole={rest.accessibilityRole ?? 'button'}
      accessibilityLabel={accessibilityLabel ?? [label, badge, trailing].filter(Boolean).join(', ')}
      disabled={disabled}
      aria-disabled={!!disabled}
      onPressIn={(e) => {
        press(1);
        if (haptic) haptics[haptic]();
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        press(0);
        onPressOut?.(e);
      }}
      onPress={onPress}
      style={[{ paddingBottom: depth }, style]}
    >
      <View style={[styles.edge, { top: depth, borderRadius: r, backgroundColor: edgeColor }]} />
      <Animated.View
        style={[
          styles.face,
          {
            backgroundColor: face,
            borderRadius: r,
            minHeight: large ? layout.buttonHeight : 44,
            paddingHorizontal: large ? 20 : 14,
            borderColor: border,
            justifyContent: trailing ? 'space-between' : 'center',
          },
          faceStyle,
          faceMove,
        ]}
      >
        {children ?? (
          <>
            <View style={styles.main}>
              {icon && <Icon name={icon} size={large ? 20 : 18} color={disabled ? labelColor : iconColor ?? labelColor} weight="semibold" />}
              {label ? (
                <Text style={[large ? typeScale.buttonLarge : typeScale.button, { color: labelColor, textAlign: 'center', flexShrink: 1 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                  {label}
                </Text>
              ) : null}
              {badge ? (
                <View style={[styles.badge, { backgroundColor: isLight(face) ? night.xpBadge : night.lilacTint }]}>
                  <Text style={[typeScale.mono, { fontSize: 13, lineHeight: 17, color: isLight(face) ? night.xpBadgeText : night.lilac }]} numberOfLines={1}>
                    {badge}
                  </Text>
                </View>
              ) : null}
              {iconRight && <Icon name={iconRight} size={large ? 22 : 18} color={labelColor} weight="semibold" />}
            </View>
            {trailing ? (
              <Text style={[typeScale.mono, { color: labelColor, fontFamily: 'IBMPlexMono_600SemiBold', letterSpacing: 1.2 }]} numberOfLines={1}>
                {trailing}
              </Text>
            ) : null}
          </>
        )}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  edge: { position: 'absolute', left: 0, right: 0, bottom: 0, borderCurve: 'continuous' },
  face: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 2,
    borderCurve: 'continuous',
  },
  main: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, flexShrink: 1 },
  badge: { borderRadius: 8, paddingHorizontal: 7, paddingVertical: 4 },
});
