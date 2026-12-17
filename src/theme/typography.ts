/**
 * Type: two fonts (the owner's choice, Dec 2026).
 *   Titles   Newsreader, an elegant serif (assets/fonts, free OFL license): screen titles, section titles, recipe names.
 *   The rest SF Pro, the iPhone's own font: text, buttons, labels, every number and timer.
 *
 * SF Pro's weights come from `fontWeight`; the serif is one file (500), so it always has fontWeight 'normal'.
 * To change only the weight of some text, spread a face: `[t.type.body, t.fonts.semibold]`. Numbers that
 * change use `fontVariant: ['tabular-nums']` so digits don't jump.
 */
import { Platform, type TextStyle } from 'react-native';

const SF = Platform.select({ ios: 'System', web: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", system-ui, sans-serif', default: undefined });
type Face = Pick<TextStyle, 'fontFamily' | 'fontWeight'>;

/** SF Pro by weight. */
export const sans = {
  regular: { fontFamily: SF, fontWeight: '400' },
  medium: { fontFamily: SF, fontWeight: '500' },
  semibold: { fontFamily: SF, fontWeight: '600' },
  bold: { fontFamily: SF, fontWeight: '700' },
} as const satisfies Record<string, Face>;
/** The title serif (loaded in the root layout under this name). */
export const SERIF = 'Newsreader-Medium';
export const serif = { fontFamily: SERIF, fontWeight: 'normal' } as const satisfies Face;

const face = (fontSize: number, lineHeight: number, font: Face, extra: TextStyle = {}): TextStyle => ({ fontSize, lineHeight, ...font, ...extra });
/** Titles wrap into lines of similar length on the web (iOS does it with lineBreakStrategyIOS). */
const balanced = (Platform.OS === 'web' ? { textWrap: 'balance' } : {}) as TextStyle;
const tabular: TextStyle = { fontVariant: ['tabular-nums'] };

/** The line height for a number: 1.28 × its size (iOS cuts the tops off digits in a shorter line). */
export const numberLine = (fontSize: number) => Math.ceil(fontSize * 1.28);

/** Confident titles, small quiet labels. */
export const typography = {
  /** 72 / 92: big numbers (celebration counts). See numberLine. */
  display: face(72, 92, sans.bold, { ...tabular, letterSpacing: -1.5 }),
  /** 38 / 43 serif: screen titles, and only those. */
  largeTitle: face(38, 43, serif, { letterSpacing: -0.7, ...balanced }),
  /** 32 / 37 serif */
  title1: face(32, 37, serif, { letterSpacing: -0.5, ...balanced }),
  /** 26 / 31 serif: section titles. */
  title2: face(26, 31, serif, { letterSpacing: -0.3, ...balanced }),
  /** 24 / 32: the step you're cooking, readable from the counter. */
  step: face(24, 32, sans.medium, { letterSpacing: -0.2 }),
  /** 22 / 28: a number that matters (stats, amounts). */
  figure: face(22, 28, sans.semibold, { ...tabular, letterSpacing: -0.3 }),
  /** 17 / 22: buttons, row titles. */
  headline: face(17, 22, sans.semibold),
  /** 15 / 20: a recipe card's title (two full lines in a grid). */
  cardTitle: face(15, 20, sans.semibold),
  /** 17 / 24 */
  body: face(17, 24, sans.regular),
  /** 15 / 20 */
  callout: face(15, 20, sans.regular),
  /** 14 / 19: the smallest reading text (times, hints). */
  footnote: face(14, 19, sans.regular),
  /** 14 / 19: a small quiet label above something. */
  eyebrow: face(14, 19, sans.regular),
  /** 48 / 62, tabular digits. */
  timer: face(48, 62, sans.semibold, { ...tabular, letterSpacing: -1 }),
} as const satisfies Record<string, TextStyle>;

export type TypeStyle = keyof typeof typography;
export { tabular };
