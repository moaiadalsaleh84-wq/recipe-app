/**
 * The single source of design tokens for Pantry Pop: the dark "Night kitchen" look (Nov 2026
 * redesign, from the owner's 22 screenshots; see docs/redesign-spec.md).
 *
 * Look: a near-black page, slightly lighter cards, warm cream text. Bright accents, each with ONE job:
 *   pink    today, the weekly challenge, the selected thing
 *   saffron the streak
 *   green   cooked, "at home", done
 *   sky     timers, the streak freeze
 *   lilac   XP and level
 *   amber   chef's tips
 * Every accent has a "tint" (14% over the page) for chips and soft cards, and a "line" (30%) for
 * their borders. Buttons are 3D (a 4px bottom edge); cards are flat.
 *
 * Rules that keep it readable:
 * - Text on the page or a card is cream (`label`), secondary text `secondaryLabel`.
 * - Text on a bright fill (cream button, pink card, saffron circle) is dark (`night.onBright`).
 * - Type: Bricolage Grotesque condensed for big headlines and big numbers, Bricolage normal width
 *   for titles and buttons, IBM Plex Mono for small UPPERCASE labels and amounts, Inter for body.
 *   Each weight is its own font file: use the `fonts` names, never `fontWeight`.
 *
 * Read tokens in components with `const t = useTheme()`. The app is dark only.
 */
import { Platform, type TextStyle, type ViewStyle } from 'react-native';
import { popSpring, pressSpring, spring } from '../motion';

/* ------------------------------------------------------------------ */
/* Palette                                                              */
/* ------------------------------------------------------------------ */

/** Mixes a #RRGGBB color over the page at `a` (0–1), as a solid hex (no see-through). */
function over(hex: string, a: number, base = '#0E0D0C'): string {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [r, g, b] = p(hex);
  const [R, G, B] = p(base);
  return `#${[r * a + R * (1 - a), g * a + G * (1 - a), b * a + B * (1 - a)].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

const accents = {
  pink: '#FF8FB1',
  saffron: '#FFC857',
  green: '#7BD88F',
  sky: '#8EC5FF',
  lilac: '#C3A6FF',
  amber: '#FFB340',
} as const;

/** The redesign's tokens, by name. Prefer these in new code. */
export const night = {
  bg: '#0E0D0C',
  card: '#1A1917',
  /** Raised things on a card (stepper buttons, the tab bar's pressed state). */
  raised: '#242320',
  text: '#F3EFE8',
  secondary: '#A39E96',
  tertiary: '#8E897F',
  divider: 'rgba(243,239,232,0.14)',
  /** Secondary buttons: border and bottom edge. Also speech bubble borders. */
  edge: '#2E2C29',
  /** Progress tracks and empty segments. */
  track: '#2E2D2B',
  cream: '#F3EFE8',
  creamEdge: '#A9A296',
  /** Text and icons on cream and bright fills. */
  onBright: '#0E0D0C',
  /** Text on the pink challenge card. */
  onPink: '#2A0F18',
  /** The pink card's bottom edge, and its empty progress. */
  pinkEdge: '#C9577D',
  pinkTrack: '#D0718F',
  /** XP badge on a cream button: darker cream with lilac-ink text. */
  xpBadge: '#DBD8D1',
  // Darker than the mockup's #6B5A9A so it passes WCAG AA (4.5:1) on #DBD8D1.
  xpBadgeText: '#55457F',
  ...accents,
  pinkTint: over(accents.pink, 0.14),
  saffronTint: over(accents.saffron, 0.14),
  greenTint: over(accents.green, 0.14),
  skyTint: over(accents.sky, 0.14),
  lilacTint: over(accents.lilac, 0.14),
  amberTint: over(accents.amber, 0.12),
  pinkLine: over(accents.pink, 0.3),
  saffronLine: over(accents.saffron, 0.4),
  greenLine: over(accents.green, 0.3),
  skyLine: over(accents.sky, 0.3),
  lilacLine: over(accents.lilac, 0.3),
  /** Round buttons floating on photos. */
  onPhoto: 'rgba(14,13,12,0.55)',
} as const;

/**
 * Older names from the light "Pop" look, re-pointed at the dark palette so every screen keeps
 * compiling while it's rebuilt. `ink` is now the cream TEXT color and `white` the CARD color.
 */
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
  [night.cream]: night.creamEdge,
  [night.pink]: night.pinkEdge,
  [night.saffron]: '#C99A2E',
  [night.green]: '#4FA864',
  [night.sky]: '#5E97D1',
  [night.lilac]: '#8F74CC',
  [night.amber]: '#C9862A',
  [night.card]: night.edge,
  [night.bg]: night.edge,
};
export function edge(color: string): string {
  const known = EDGES[color.toUpperCase()] ?? EDGES[color];
  if (known) return known;
  // Unknown color: 22% darker.
  const m = /^#?([0-9a-f]{6})$/i.exec(color);
  if (!m) return night.edge;
  const n = parseInt(m[1], 16);
  const dark = (v: number) => Math.max(0, Math.round(v * 0.78));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => dark(v).toString(16).padStart(2, '0')).join('')}`;
}

/** The page color at a given opacity (0 to 1): shades over photos. */
export const inkAlpha = (a: number) => `rgba(14,13,12,${a})`;

/** The accents in order, for things that cycle (categories, confetti). */
export const popCycle = [
  { fill: night.sky, tint: night.skyTint },
  { fill: night.pink, tint: night.pinkTint },
  { fill: night.green, tint: night.greenTint },
  { fill: night.lilac, tint: night.lilacTint },
] as const;

/** Older names, kept so code that still uses them keeps working. */
export const brand = {
  ink: night.text,
  linen: night.bg,
  basil: night.green,
  saffron: night.saffron,
  chili: night.amber,
  sage: night.saffronTint,
  night: night.bg,
  cream: night.cream,
  cocoa: night.text,
  tomato: night.amber,
  green: night.green,
  yellow: night.saffron,
  plum: night.lilac,
  berry: night.pink,
} as const;

const colors = {
  /* Links and accent text */
  tint: night.pink,
  /** The main action: cream with dark text. */
  tintFill: night.cream,
  tintDeep: night.creamEdge,
  tintSoft: night.pinkTint,
  onTint: night.onBright,
  /* Cooked, at home, done */
  success: night.green,
  successDeep: '#4FA864',
  successSoft: night.greenTint,
  successText: night.green,
  /* Streak */
  reward: night.saffron,
  rewardDeep: '#C99A2E',
  rewardSoft: night.saffronTint,
  rewardText: night.saffron,
  onReward: night.onBright,
  /* Timers and freeze */
  info: night.sky,
  infoDeep: '#5E97D1',
  infoSoft: night.skyTint,
  infoText: night.sky,
  /* XP, level */
  xp: night.lilac,
  /* Energy: chef's tips, warnings */
  warning: night.amber,
  accent: night.pink,
  highlight: night.lilac,
  /** Delete and other "careful" text. */
  destructive: '#FF7A6B',
  // Nutrition
  protein: night.pink,
  carbs: night.saffron,
  fat: night.green,

  label: night.text,
  secondaryLabel: night.secondary,
  tertiaryLabel: night.tertiary,

  background: night.bg,
  groupedBackground: night.bg,
  cell: night.card,
  elevated: night.card,
  fill: night.card, // input wells
  fillStrong: night.raised,
  track: night.track,
  separator: night.divider,
  /** Borders of cards, bubbles and secondary buttons. */
  border: night.edge,
  lip: night.edge,
  outline: night.edge,
  imagePlaceholder: night.card,
  scrim: 'rgba(0,0,0,0.6)',
  shadow: '#000000',
  /** Bar behind the clock and battery. */
  bar: 'rgba(14,13,12,0.96)',
};

export type Palette = typeof colors;

/** Older name for the dark spots. Everything is dark now. */
export const cook = {
  background: night.bg,
  card: night.card,
  cardStrong: night.raised,
  label: night.text,
  secondaryLabel: night.secondary,
  track: night.track,
  done: night.green,
  accent: night.pink,
  onAccent: night.onBright,
} as const;

/* ------------------------------------------------------------------ */
/* Type                                                                 */
/* ------------------------------------------------------------------ */

/**
 * Font families, loaded in the root layout. Each weight is a separate file, so pick the family
 * here and leave `fontWeight` as 'normal'.
 */
export const fonts = {
  /** Bricolage Grotesque condensed (78% width, ExtraBold, display optical size): big headlines and numbers. */
  condensed: 'BricolageCondensed-ExtraBold',
  /** Bricolage Grotesque, normal width at its display optical size: titles, buttons, row titles. */
  title: 'BricolageDisplay-Bold',
  titleSemi: 'BricolageDisplay-SemiBold',
  titleMedium: 'BricolageDisplay-Medium',
  titleHeavy: 'BricolageDisplay-ExtraBold',
  /** IBM Plex Mono: small UPPERCASE labels, amounts, times. */
  mono: 'IBMPlexMono_500Medium',
  monoSemi: 'IBMPlexMono_600SemiBold',
  /** Inter: body text. */
  inter: 'Inter_400Regular',
  interMedium: 'Inter_500Medium',
  interSemi: 'Inter_600SemiBold',
  interBold: 'Inter_700Bold',
  /* Older names, mapped onto the new families. */
  heading: 'BricolageCondensed-ExtraBold',
  headingSemi: 'BricolageDisplay-SemiBold',
  body: 'Inter_400Regular',
  black: 'BricolageDisplay-Bold',
  serif: 'BricolageCondensed-ExtraBold',
  serifBold: 'BricolageCondensed-ExtraBold',
  serifMedium: 'BricolageDisplay-SemiBold',
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'BricolageDisplay-SemiBold',
  extrabold: 'BricolageDisplay-Bold',
  display: 'BricolageDisplay-Bold',
  displayBold: 'BricolageCondensed-ExtraBold',
  displayMedium: 'BricolageDisplay-SemiBold',
  rounded: 'BricolageDisplay-SemiBold',
};

const face = (fontSize: number, lineHeight: number, fontFamily: string, letterSpacing = 0): TextStyle => ({
  fontSize,
  lineHeight,
  fontFamily,
  fontWeight: 'normal',
  letterSpacing,
});
/** Titles: on the web they wrap into lines of similar length, so no word is left alone. */
const title = (fontSize: number, lineHeight: number, family: string = fonts.condensed, letterSpacing = 0): TextStyle => ({
  ...face(fontSize, lineHeight, family, letterSpacing),
  ...(Platform.OS === 'web' ? ({ textWrap: 'balance' } as object) : null),
});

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

export const type = {
  /** Tab screen title ("Groceries", "Tonight"): condensed 41 (measured from the mockups). */
  largeTitle: title(41, 44, fonts.condensed),
  /** Big screen headlines ("Dinner, sorted.", recipe titles): condensed 44. */
  hero: title(44, 46, fonts.condensed),
  /** Older name for a big condensed title. */
  title1: title(41, 44, fonts.condensed),
  /** Big title, normal width ("Leftovers count!", "Margherita Pizza" on Home): Bricolage 700, 30. */
  display: title(30, 34, fonts.title, -0.3),
  /** Card and section title ("Cook 5 dinners", "Trending this week"): Bricolage 700, 24. */
  title2: title(24, 29, fonts.title, -0.2),
  /** Row title ("Garlic Fried Rice"): Bricolage 600, 20. */
  title3: title(20, 25, fonts.titleSemi),
  /** Grid card title: Bricolage 600, 18. */
  cardTitle: title(18, 22, fonts.titleSemi),
  /** Row labels: Bricolage 600, 18. */
  headline: face(18, 23, fonts.titleSemi),
  /** Speech bubbles: Inter 600, 16. */
  bubble: face(16, 22, fonts.interSemi),
  /** Cook step text: Bricolage 600, 28. */
  step: title(28, 34, fonts.titleSemi, -0.3),
  /** Button label: Bricolage 700, 20 (small 17). */
  button: face(17, 22, fonts.title),
  buttonLarge: face(20, 24, fonts.title),
  /** List item text (ingredients, groceries): Inter 400, 17. */
  item: face(17, 22, fonts.inter),
  /** Body: Inter 400, 16. */
  body: face(16, 23, fonts.inter),
  callout: face(16, 23, fonts.inter),
  /** Meta ("50 min · Easy"): Inter 400, 14. */
  subhead: face(14, 19, fonts.inter),
  footnote: face(13, 18, fonts.inter),
  caption1: face(13, 17, fonts.interMedium),
  caption2: face(11, 14, fonts.interMedium),
  /** Small UPPERCASE label: IBM Plex Mono 500, 12. */
  label: face(12, 16, fonts.mono, 0.4),
  /** Amounts and times ("300 g", "5:00 PM"): IBM Plex Mono 500, 14. */
  mono: face(14, 19, fonts.mono),
  /** Tab bar labels: Inter, 11. */
  tab: face(11, 14, fonts.interMedium),
  /**
   * Text you type into a one-line field. No letterSpacing and no lineHeight on purpose: on iPhone
   * either one can cut off the last letter of the hint text or push the text off center.
   */
  input: { fontSize: 17, fontFamily: fonts.inter, fontWeight: 'normal' },
} as const satisfies Record<string, TextStyle>;

/* ------------------------------------------------------------------ */
/* Space, shape, motion                                                 */
/* ------------------------------------------------------------------ */

export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

/** One set of numbers for every screen and card, so the whole app lines up. */
export const layout = {
  /** Left and right margin of every screen (20pt in the redesign). */
  screen: 20,
  /** Between cards. */
  gap: 12,
  /** Between sections. */
  section: 28,
  cardPadding: 16,
  cardRadius: 16,
  bottom: 32,
  /** Big buttons: face height (plus the 4pt edge). */
  buttonHeight: 56,
} as const;

export const radius = {
  xs: 8,
  sm: 12,
  /** Buttons. */
  md: 14,
  /** Cards and photos. */
  lg: 16,
  xl: 20,
  chip: 18,
  pill: 999,
} as const;

export const stroke = { thick: 2, thin: 1 } as const;

/** Apple's minimum tap target. */
export const hitTarget = 44;

/** Kept for older code: the springs come from src/motion.ts, so there's one set. */
export const motion = {
  pressScale: 0.97,
  press: pressSpring,
  release: pressSpring,
  pop: popSpring,
  settle: spring,
  toastDuration: 4000,
} as const;

/** The 3D edge under buttons and the pink card (4pt). Other cards are flat. */
export const depth = { button: 4, small: 4, card: 0 } as const;

function makeTheme() {
  const c = colors;
  /** Face and label colors for each kind of button. */
  const buttons = {
    primary: { face: night.cream, lip: night.creamEdge, label: night.onBright, border: night.cream },
    success: { face: night.green, lip: edge(night.green), label: night.onBright, border: night.green },
    reward: { face: night.saffron, lip: edge(night.saffron), label: night.onBright, border: night.saffron },
    info: { face: night.sky, lip: edge(night.sky), label: night.onBright, border: night.sky },
    /** The quiet button: the page color, a 2px border and a 4px edge in #2E2C29. */
    secondary: { face: night.bg, lip: night.edge, label: night.text, border: night.edge },
  } as const;
  return {
    isDark: true as boolean,
    colors: c,
    night,
    pop,
    inkAlpha,
    fonts,
    type,
    spacing,
    radius,
    stroke,
    hitTarget,
    motion,
    depth,
    layout,
    noWidows,
    buttons,
    edge,
    chunky: {
      lip: {} as ViewStyle,
      card: { borderWidth: 2, borderColor: night.edge } as ViewStyle,
      button: (_color?: string): ViewStyle => ({}),
    },
    shadow: { card: {} as ViewStyle, floating: {} as ViewStyle },
  };
}

/**
 * Lock screen and Dynamic Island timer (Live Activity). The Live Activity runs in a separate
 * iOS extension that can't import this file, so the app sends these values along with each timer.
 */
export const liveActivity = {
  light: {
    background: night.bg,
    card: night.card,
    label: night.text,
    secondaryLabel: night.secondary,
    accent: night.sky,
    track: night.track,
    alarm: night.pink,
    border: night.edge,
  },
  dark: {
    background: night.bg,
    card: night.card,
    label: night.text,
    secondaryLabel: night.secondary,
    accent: night.sky,
    track: night.track,
    alarm: night.pink,
    border: night.edge,
  },
  island: { accent: night.sky, label: '#FFFFFF', secondaryLabel: '#D8D3CB', alarm: night.pink },
  worriedSeconds: 10,
} as const;

export type LiveActivityPalette = typeof liveActivity;

export const darkTheme = makeTheme();
/** The app is dark only; kept so older imports still resolve. */
export const lightTheme = darkTheme;
export type Theme = typeof darkTheme;
export type ButtonKind = keyof Theme['buttons'];

/** Startup hook kept for the root layout. */
export function loadAppearance() {}

export function useTheme(): Theme {
  return darkTheme;
}
