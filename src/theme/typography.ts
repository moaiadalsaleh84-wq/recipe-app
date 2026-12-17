/**
 * Type (Round 6): two fonts.
 *   Titles   Newsreader Regular, a serif (assets/fonts, free OFL license): screen titles, section titles, recipe names.
 *   The rest SF Pro, the iPhone's own font: text, buttons, labels, every number and timer.
 *
 * Use a token as it is. To change only the weight, spread a face after it: `[t.type.body, t.fonts.semibold]`.
 * Line heights are at least 1.2 × the size (1.28 for numbers, or iOS cuts off their tops). Nothing is smaller than 12.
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
export const SERIF = 'Newsreader-Regular';
export const serif = { fontFamily: SERIF, fontWeight: 'normal' } as const satisfies Face;

const face = (fontSize: number, lineHeight: number, font: Face, extra: TextStyle = {}): TextStyle => ({ fontSize, lineHeight, ...font, ...extra });
/** Titles wrap into lines of similar length on the web (iOS does it with lineBreakStrategyIOS). */
const balanced = (Platform.OS === 'web' ? { textWrap: 'balance' } : {}) as TextStyle;
/** Digits of equal width, so a number that changes never shifts. */
export const tabular: TextStyle = { fontVariant: ['tabular-nums'] };

export const typography = {
  /** 34 / 40 serif: screen titles, tonight's dish. */
  display: face(34, 40, serif, { letterSpacing: -0.6, ...balanced }),
  /** 28 / 34 serif: a recipe's title, a question. */
  title1: face(28, 34, serif, { letterSpacing: -0.4, ...balanced }),
  /** 22 / 28 serif: section titles. */
  title2: face(22, 28, serif, balanced),
  /** 17 / 22 semibold: row titles, buttons. */
  headline: face(17, 22, sans.semibold),
  /** 17 / 24: paragraphs, steps in a list. */
  body: face(17, 24, sans.regular),
  /** 15 / 20: secondary text. */
  callout: face(15, 20, sans.regular),
  /** 13 / 18: meta (time, kcal). */
  footnote: face(13, 18, sans.regular),
  /** 12 / 16 medium, uppercase: one small label above something ("TONIGHT"). */
  caption: face(12, 16, sans.medium, { letterSpacing: 0.2, textTransform: 'uppercase' }),

  /* Numbers, and the two things the table above doesn't cover. Always SF, always tabular. */
  /** 28 / 36 serif: the step you're cooking, readable from the counter. */
  step: face(28, 36, serif, { letterSpacing: -0.3 }),
  /** 30 / 36 serif: a recipe's name over a full-screen photo (Discover). */
  reel: face(30, 36, serif, { letterSpacing: -0.5, ...balanced }),
  /** 15 / 20: amounts in a list. */
  amount: face(15, 20, sans.regular, tabular),
  /** 22 / 28: a number that matters. */
  figure: face(22, 28, sans.semibold, { ...tabular, letterSpacing: -0.3 }),
  /** 44 / 56 */
  timer: face(44, 56, sans.semibold, { ...tabular, letterSpacing: -1 }),
  /** 72 / 92: the one number of a celebration. */
  count: face(72, 92, sans.bold, { ...tabular, letterSpacing: -1.5 }),
  /** What you type on one line. No lineHeight or letterSpacing on purpose: on iPhone either one can cut off the hint text. */
  input: { fontSize: 17, ...sans.regular },
} as const satisfies Record<string, TextStyle>;
