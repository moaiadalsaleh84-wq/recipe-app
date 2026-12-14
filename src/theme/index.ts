/**
 * The design tokens for Pantry Pop. The values live in this folder, one file per kind:
 *   colors.ts      warm light (default) and dark palettes: one brand orange, one ink, warm neutrals
 *   typography.ts  Nunito only (600–900), no monospace; tabular digits for numbers and timers
 *   spacing.ts     the 4-pt grid and screen layout
 *   radius.ts      corner radii (card 20, button 16, input 14, chip full, thumbnail 14)
 *   motion.ts      springs, durations, the easing curve
 *   haptics.ts     which haptic for which kind of moment
 *
 * This file maps the names the screens already use (`night.pink`, `t.colors.label`,
 * `t.type.title2`, `fonts.mono`…) onto those tokens, so the whole app follows them. New code should
 * read the role names (`t.c.brand`, `t.typography.headline`, `t.radii.card`).
 *
 * Read tokens in components with `const t = useTheme()`. Light or dark follows the phone's setting
 * when the app starts.
 */
import { Platform, type TextStyle, type ViewStyle } from 'react-native';
import { popSpring, pressSpring, spring } from '../motion';
import { alpha, colors as c, dark as darkColors, isDark, light as lightColors, mix, shade } from './colors';
import { radii } from './radius';
import { layout as layoutTokens, space } from './spacing';
import { nunito, tabular, typography } from './typography';

export { alpha, mix, shade, radii, space, typography, nunito, tabular };
export { colors as roles } from './colors';
export { isDark as isDarkScheme } from './colors';

/* ------------------------------------------------------------------ */
/* Palette (older names, mapped onto the roles)                         */
/* ------------------------------------------------------------------ */

/**
 * The older accent names. Orange is only for primary buttons and the active tab (those use
 * roles.brand directly), so the old accents pink, lilac and cream are ink now and their tints the
 * neutral surfaceAlt; sky (timers) is neutral; green is success; saffron and amber are the streak color.
 */
export const night = {
  bg: c.bg,
  card: c.surface,
  /** Raised things on a card (stepper buttons, pressed states). */
  raised: c.surfaceAlt,
  text: c.ink,
  secondary: c.inkSoft,
  tertiary: c.inkFaint,
  divider: c.line,
  /** Borders of secondary buttons, bubbles and cards. */
  edge: c.line,
  /** Progress tracks and empty segments. */
  track: c.line,
  /** Was the cream main button; selected things (a day, a segment): ink now. */
  cream: c.ink,
  creamEdge: c.ink,
  /** Text and icons on brand, success and streak fills. */
  onBright: c.onBrand,
  /** Text on the (now white) challenge card. */
  onPink: c.ink,
  pinkEdge: c.line,
  pinkTrack: c.surfaceAlt,
  /** XP badge on a brand button. */
  xpBadge: alpha(c.onBrand, 0.22),
  xpBadgeText: c.onBrand,
  pink: c.ink,
  saffron: c.streak,
  green: c.success,
  sky: c.inkSoft,
  lilac: c.ink,
  amber: c.streak,
  pinkTint: c.surfaceAlt,
  saffronTint: mix(c.streak, 0.16, c.bg),
  greenTint: mix(c.success, 0.14, c.bg),
  skyTint: c.surfaceAlt,
  lilacTint: c.surfaceAlt,
  amberTint: c.surfaceAlt,
  pinkLine: c.inkFaint,
  saffronLine: mix(c.streak, 0.4, c.bg),
  greenLine: mix(c.success, 0.3, c.bg),
  skyLine: c.line,
  lilacLine: c.inkFaint,
  /** The one tint for boxes (info, warnings, Pro), with ink text. */
  tint: c.tint,
  /** Round buttons floating on photos: a solid white circle, so the dark icon shows on any photo. */
  onPhoto: c.surface,
} as const;

/** Older names from the first "Pop" look. */
export const pop = {
  ink: night.text,
  inkMuted: night.secondary,
  bg: night.bg,
  surface: night.card,
  line: night.edge,
  track: night.track,
  sunshine: night.saffron,
  tomato: night.amber,
  leaf: night.green,
  sky: night.sky,
  berry: night.pink,
  lilac: night.lilac,
  sunshineTint: night.saffronTint,
  tomatoTint: night.amberTint,
  leafTint: night.greenTint,
  skyTint: night.skyTint,
  berryTint: night.pinkTint,
  lilacTint: night.lilacTint,
  white: night.card,
  cream: night.cream,
} as const;

/** The 3D edge under a button, per face color. */
const EDGES: Record<string, string> = {
  [c.brand]: c.brandLip,
  [c.success]: c.successLip,
  [c.surface]: mix(c.ink, 0.12, c.line),
  [c.bg]: mix(c.ink, 0.12, c.line),
};
export function edge(color: string): string {
  const known = EDGES[color.toUpperCase()] ?? EDGES[color];
  if (known) return known;
  // Unknown color: 22% darker.
  const m = /^#?([0-9a-f]{6})$/i.exec(color);
  if (!m) return c.line;
  const n = parseInt(m[1], 16);
  const darker = (v: number) => Math.max(0, Math.round(v * 0.78));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => darker(v).toString(16).padStart(2, '0')).join('')}`;
}

/** A dark shade at an opacity (0 to 1): over photos. */
export const inkAlpha = (a: number) => shade(a);

/** Colors for things that cycle (confetti). Meaningful colors only. */
export const popCycle = [
  { fill: c.brand, tint: c.brandSoft },
  { fill: c.streak, tint: night.saffronTint },
  { fill: c.success, tint: night.greenTint },
  { fill: c.inkSoft, tint: c.surfaceAlt },
] as const;

/** Older names, kept so code that still uses them keeps working. */
export const brand = {
  ink: c.ink,
  linen: c.bg,
  basil: c.success,
  saffron: c.streak,
  chili: c.streak,
  sage: night.saffronTint,
  night: c.bg,
  cream: c.brand,
  cocoa: c.ink,
  tomato: c.streak,
  green: c.success,
  yellow: c.streak,
  plum: c.brand,
  berry: c.brand,
} as const;

const colors = {
  /* Links and accent text: ink (orange is for primary buttons and the active tab only) */
  tint: c.ink,
  /** The main action. */
  tintFill: c.brand,
  tintDeep: c.brandLip,
  tintSoft: c.surfaceAlt,
  onTint: c.onBrand,
  /* Cooked, at home, done */
  success: c.success,
  successDeep: c.successLip,
  successSoft: night.greenTint,
  successText: c.success,
  /* Streak */
  reward: c.streak,
  rewardDeep: edge(c.streak),
  rewardSoft: night.saffronTint,
  rewardText: c.streak,
  onReward: c.onBrand,
  /* Timers and freeze: neutral */
  info: c.inkSoft,
  infoDeep: c.ink,
  infoSoft: c.surfaceAlt,
  infoText: c.inkSoft,
  /* XP, level */
  xp: c.ink,
  warning: c.streak,
  accent: c.ink,
  highlight: c.ink,
  /** Delete and other "careful" text. */
  destructive: c.danger,
  // Nutrition
  protein: c.ink,
  carbs: c.streak,
  fat: c.success,

  label: c.ink,
  secondaryLabel: c.inkSoft,
  tertiaryLabel: c.inkFaint,

  background: c.bg,
  groupedBackground: c.bg,
  cell: c.surface,
  elevated: c.surface,
  fill: c.surfaceAlt, // input wells
  fillStrong: c.line,
  track: c.line,
  separator: c.line,
  /** Borders of cards, bubbles and secondary buttons. */
  border: c.line,
  lip: c.line,
  outline: c.line,
  imagePlaceholder: c.surfaceAlt,
  scrim: isDark ? alpha('#000000', 0.6) : shade(0.4),
  shadow: c.ink,
  /** Bar behind the clock and battery. */
  bar: alpha(c.bg, 0.96),
};

export type Palette = typeof colors;

/** Older name for the cooking screens. */
export const cook = {
  background: c.bg,
  card: c.surface,
  cardStrong: c.surfaceAlt,
  label: c.ink,
  secondaryLabel: c.inkSoft,
  track: c.line,
  done: c.success,
  accent: c.ink,
  onAccent: c.onBrand,
} as const;

/* ------------------------------------------------------------------ */
/* Type                                                                 */
/* ------------------------------------------------------------------ */

/** Every older font name is Nunito now (one family, no monospace). */
export const fonts = {
  condensed: nunito.extrabold,
  title: nunito.extrabold,
  titleSemi: nunito.bold,
  titleMedium: nunito.bold,
  titleHeavy: nunito.extrabold,
  /** Was IBM Plex Mono: Nunito now; numbers get tabular digits from the styles. */
  mono: nunito.bold,
  monoSemi: nunito.extrabold,
  inter: nunito.semibold,
  interMedium: nunito.semibold,
  interSemi: nunito.bold,
  interBold: nunito.extrabold,
  heading: nunito.extrabold,
  headingSemi: nunito.bold,
  body: nunito.semibold,
  black: nunito.black,
  serif: nunito.black,
  serifBold: nunito.black,
  serifMedium: nunito.bold,
  regular: nunito.semibold,
  medium: nunito.semibold,
  semibold: nunito.bold,
  bold: nunito.bold,
  extrabold: nunito.extrabold,
  display: nunito.extrabold,
  displayBold: nunito.extrabold,
  displayMedium: nunito.bold,
  rounded: nunito.bold,
};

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

/** The older style names, each pointed at the nearest step of the scale in typography.ts. */
export const type = {
  ...typography,
  largeTitle: typography.largeTitle,
  hero: typography.largeTitle,
  title1: typography.title1,
  display: typography.title1,
  title2: typography.title2,
  title3: typography.headline,
  cardTitle: typography.headline,
  headline: typography.headline,
  /** Speech bubbles. */
  bubble: typography.body,
  /** Cook step text. */
  step: typography.title2,
  button: typography.headline,
  buttonLarge: typography.headline,
  /** List items (ingredients, groceries). */
  item: typography.body,
  body: typography.body,
  callout: typography.callout,
  subhead: typography.callout,
  footnote: typography.footnote,
  caption1: typography.footnote,
  caption2: typography.footnote,
  /** Was the small mono label: the eyebrow now. */
  label: typography.eyebrow,
  /** Amounts and times: tabular digits instead of monospace. */
  mono: { ...typography.callout, ...tabular },
  /** Tab bar labels. */
  tab: { fontSize: 12, lineHeight: 16, fontFamily: nunito.bold, fontWeight: 'normal' },
  /**
   * Text you type into a one-line field. No letterSpacing and no lineHeight on purpose: on iPhone
   * either one can cut off the last letter of the hint text or push the text off center.
   */
  input: { fontSize: 17, fontFamily: nunito.semibold, fontWeight: 'normal' },
} as const satisfies Record<string, TextStyle>;

/* ------------------------------------------------------------------ */
/* Space, shape, motion                                                 */
/* ------------------------------------------------------------------ */

/** Older spacing names on the 4-pt grid (see spacing.ts). */
export const spacing = {
  xxs: space.x1,
  xs: space.x2,
  sm: space.x3,
  md: space.x4,
  lg: space.x5,
  xl: space.x6,
  xxl: space.x8,
  xxxl: space.x12,
} as const;

export const layout = {
  ...layoutTokens,
  cardRadius: radii.card,
} as const;

/** Older radius names (see radius.ts). */
export const radius = {
  xs: radii.small,
  sm: radii.thumbnail,
  /** Buttons. */
  md: radii.button,
  /** Cards and photos. */
  lg: radii.card,
  xl: radii.card,
  chip: radii.chip,
  pill: radii.chip,
} as const;

export const stroke = { thick: 2, thin: 1 } as const;

/** Apple's minimum tap target. */
export const hitTarget = 44;

/** Kept for older code: the springs come from src/motion.ts. */
export const motion = {
  pressScale: 0.97,
  press: pressSpring,
  release: pressSpring,
  pop: popSpring,
  settle: spring,
  toastDuration: 2000,
} as const;

/** The 3D edge under buttons (4pt). Cards are flat. */
export const depth = { button: 4, small: 4, card: 0 } as const;

/** Cards: pure white, no border, a two-layer soft shadow (light mode), so they stand out from the page. */
const cardShadow: ViewStyle = isDark ? {} : { boxShadow: `0 1px 2px ${alpha(c.ink, 0.04)}, 0 4px 14px ${alpha(c.ink, 0.06)}` };
export const card: ViewStyle = { backgroundColor: c.surface, ...cardShadow };

function makeTheme() {
  /** Face and label colors for each kind of button. */
  const buttons = {
    primary: { face: c.brand, lip: c.brandLip, label: c.onBrand, border: c.brand },
    success: { face: c.success, lip: c.successLip, label: c.onBrand, border: c.success },
    reward: { face: c.streak, lip: edge(c.streak), label: c.onBrand, border: c.streak },
    info: { face: c.surface, lip: edge(c.surface), label: c.ink, border: c.line },
    /** The quiet button: white and flat, a 1px border, ink text, no edge. */
    secondary: { face: c.surface, lip: 'transparent', label: c.ink, border: c.border },
  } as const;
  return {
    isDark: isDark as boolean,
    /** The color roles (bg, surface, ink, brand…). Prefer these in new code. */
    c,
    colors,
    night,
    pop,
    inkAlpha,
    fonts,
    type,
    typography,
    spacing,
    space,
    radius,
    radii,
    stroke,
    hitTarget,
    motion,
    depth,
    layout,
    noWidows,
    buttons,
    edge,
    card,
    chunky: {
      lip: {} as ViewStyle,
      card: { ...cardShadow } as ViewStyle,
      button: (_color?: string): ViewStyle => ({}),
    },
    shadow: { card: cardShadow, floating: cardShadow },
  };
}

/**
 * Lock screen and Dynamic Island timer (Live Activity). It runs in a separate iOS extension that
 * can't import this file, so the app sends these values along with each timer.
 */
export const liveActivity = {
  light: {
    background: lightColors.bg,
    card: lightColors.surface,
    label: lightColors.ink,
    secondaryLabel: lightColors.inkSoft,
    accent: lightColors.brand,
    track: lightColors.line,
    alarm: lightColors.brand,
    border: lightColors.line,
  },
  dark: {
    background: darkColors.bg,
    card: darkColors.surface,
    label: darkColors.ink,
    secondaryLabel: darkColors.inkSoft,
    accent: darkColors.brand,
    track: darkColors.line,
    alarm: darkColors.brand,
    border: darkColors.line,
  },
  island: { accent: darkColors.brand, label: darkColors.onBrand, secondaryLabel: darkColors.inkSoft, alarm: darkColors.brand, track: darkColors.line },
  worriedSeconds: 10,
} as const;

export type LiveActivityPalette = typeof liveActivity;

const theme = makeTheme();
/** This launch's theme (light or dark, from the phone's setting at start). */
export const darkTheme = theme;
export const lightTheme = theme;
export type Theme = typeof theme;
export type ButtonKind = keyof Theme['buttons'];

/** Startup hook kept for the root layout. */
export function loadAppearance() {}

export function useTheme(): Theme {
  return theme;
}
