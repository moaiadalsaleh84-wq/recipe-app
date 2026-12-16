/**
 * Type: one family, Nunito (weights 600, 700, 800, 900). No monospace anywhere: numbers and timers
 * use `fontVariant: ['tabular-nums']` so digits don't jump.
 *
 * Each weight is its own font file (loaded in the root layout): use these styles or `nunito`,
 * never `fontWeight`.
 */
import { Platform, type TextStyle } from 'react-native';

export const nunito = {
  semibold: 'Nunito_600SemiBold',
  bold: 'Nunito_700Bold',
  extrabold: 'Nunito_800ExtraBold',
  black: 'Nunito_900Black',
} as const;

const face = (fontSize: number, lineHeight: number, fontFamily: string, extra: TextStyle = {}): TextStyle => ({ fontSize, lineHeight, fontFamily, fontWeight: 'normal', ...extra });
/** Titles wrap into lines of similar length on the web (iOS does it with lineBreakStrategyIOS). */
const balanced = (Platform.OS === 'web' ? { textWrap: 'balance' } : {}) as TextStyle;
const tabular: TextStyle = { fontVariant: ['tabular-nums'] };

/**
 * The line height for a number: 1.28 × its size. Nunito's digits sit low in a tall line, and iOS cuts
 * a shorter one from the top, so anything under 1.25 clips the tops of the digits.
 */
export const numberLine = (fontSize: number) => Math.ceil(fontSize * 1.28);

/** The scale from the redesign brief, plus `display` for the few big numbers (step number, stats). */
export const typography = {
  /** 72 / 92 900: big numbers (the cook step number, celebration counts). See numberLine. */
  display: face(72, 92, nunito.black, { ...tabular, letterSpacing: -1 }),
  /** 34 / 40 900: screen titles, and only those. */
  largeTitle: face(34, 40, nunito.black, balanced),
  /** 28 / 34 800 */
  title1: face(28, 34, nunito.extrabold, balanced),
  /** 22 / 28 800 */
  title2: face(22, 28, nunito.extrabold, balanced),
  /** 24 / 32 700: the step you're cooking, readable from the counter. */
  step: face(24, 32, nunito.bold),
  /** 17 / 22 800 */
  headline: face(17, 22, nunito.extrabold),
  /** 15 / 20 800: a recipe card's title (two full lines in a grid). */
  cardTitle: face(15, 20, nunito.extrabold),
  /** 17 / 24 600 */
  body: face(17, 24, nunito.semibold),
  /** 15 / 20 600 */
  callout: face(15, 20, nunito.semibold),
  /** 14 / 19 700: the smallest reading text (times, hints). */
  footnote: face(14, 19, nunito.bold),
  /** 13 / 17 800, uppercase, letterSpacing 0.6 (color inkSoft, set where it's used). */
  eyebrow: face(13, 17, nunito.extrabold, { textTransform: 'uppercase', letterSpacing: 0.6 }),
  /** 48 / 62 900, tabular digits. */
  timer: face(48, 62, nunito.black, tabular),
} as const satisfies Record<string, TextStyle>;

export type TypeStyle = keyof typeof typography;
export { tabular };
