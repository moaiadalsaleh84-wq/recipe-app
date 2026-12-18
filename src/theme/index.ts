/**
 * The design system (Round 6): the one place every look comes from.
 *   colors.ts      white, ink, and orange, butter and basil as solid blocks
 *   typography.ts  Bricolage Grotesque ExtraBold for titles, SF Pro for everything else
 *   spacing.ts     the 4-pt grid and screen layout
 *   radius.ts      corner radii: 10, 16, 24, 32, full
 *   motion.ts      springs, durations, the easing curve
 *   haptics.ts     which haptic for which kind of moment
 *
 * In a component: `const t = useTheme()`, then `t.c.ink`, `t.type.headline`, `t.radii.card`. In a StyleSheet: the same
 * things as `roles`, `typography`, `radii`, `space`. There are no other names for them: add a token here rather than a
 * number or a colour in a screen.
 */
import { Platform, type TextStyle, type ViewStyle } from 'react-native';
import { alpha, colors as c, dark as darkColors, isDark, light as lightColors, shade } from './colors';
import { radii } from './radius';
import { layout, space } from './spacing';
import { display, sans, tabular, typography } from './typography';

export { alpha, shade, radii, space, layout, typography, sans, display, tabular };
export { colors as roles, isDark as isDarkScheme } from './colors';

/** SF Pro by weight, and the title font: spread after a type token to change only the face. */
export const fonts = { ...sans, title: display } as const;

/* ---------- Surfaces ---------- */

/** A card, a row, a field: white with a hairline. No grey fills, no shadow. Give it a radius of its own. */
export const box: ViewStyle = { backgroundColor: c.surface, borderWidth: 1, borderColor: c.hairline, borderCurve: 'continuous' };
/** The only shadow, for what floats over the page while it scrolls: the tab bar, a bottom bar, the Tonight card. */
export const floatShadow: ViewStyle = isDark ? {} : { boxShadow: '0px 8px 24px rgba(0,0,0,0.08)' };

/* ---------- On photos ---------- */

/** White words straight on a photo: a soft shadow keeps them readable on bright ones. */
export const photoText: TextStyle = { textShadowColor: shade(0.55), textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 };
/** The same for icons. */
export const photoIcon = (Platform.OS === 'web' ? { filter: `drop-shadow(0 1px 4px ${shade(0.55)})` } : { shadowColor: c.ink, shadowOpacity: 0.55, shadowRadius: 5, shadowOffset: { width: 0, height: 1 } }) as ViewStyle;
/** The dark glass under a button on a photo (over a blur). */
export const photoGlass = 'rgba(0,0,0,0.35)';

/* ---------- On butter (Cook mode is butter yellow) ---------- */

/** What the roles are on the butter background of Cook mode: ink words, see-through ink lines, soft white surfaces. */
export const onButter = {
  ink: c.ink,
  ink2: alpha(c.ink, 0.68),
  ink3: alpha(c.ink, 0.45),
  hairline: alpha(c.ink, 0.2),
  surface: 'rgba(255,255,255,0.6)',
  empty: alpha(c.ink, 0.14),
} as const;

/** The shade over the page behind a menu or a pop-up. */
export const scrim = isDark ? 'rgba(0,0,0,0.6)' : shade(0.4);

/**
 * Stops a single word from sitting alone on the last line. Spread both onto a <Text>:
 *   <Text style={[..., t.noWidows.style]} {...t.noWidows.props}>
 */
export const noWidows = {
  style: (Platform.OS === 'web' ? { textWrap: 'pretty' } : {}) as TextStyle,
  props: { lineBreakStrategyIOS: 'push-out', textBreakStrategy: 'balanced' } as const,
  /** For short titles in narrow places (recipe cards): lines of even length, so the last word isn't alone. */
  balanced: (Platform.OS === 'web' ? { textWrap: 'balance' } : {}) as TextStyle,
};

/**
 * Lock screen and Dynamic Island timer (Live Activity). It runs in a separate iOS extension that
 * can't import this file, so the app sends these values along with each timer.
 */
const activity = (p: typeof lightColors) => ({ background: p.bg, card: p.surface, label: p.ink, secondaryLabel: p.ink2, accent: p.brand, track: p.empty, alarm: p.brand, border: p.empty });
export const liveActivity = {
  light: activity(lightColors),
  dark: activity(darkColors),
  island: { accent: darkColors.brand, label: darkColors.onBrand, secondaryLabel: darkColors.ink2, alarm: darkColors.brand, track: darkColors.empty },
  worriedSeconds: 10,
} as const;
export type LiveActivityPalette = typeof liveActivity;

/** Only for the fox's video (components/mascot/SleepyFoxVideo). Everything else uses `roles`. */
export const night = { bg: c.bg } as const;

const theme = { isDark: isDark as boolean, c, type: typography, fonts, space, radii, layout, box, noWidows };
export type Theme = typeof theme;

/** Light or dark follows colors.ts and never changes while the app runs. */
export function useTheme(): Theme {
  return theme;
}
