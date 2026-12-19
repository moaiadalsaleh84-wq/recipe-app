/**
 * Brio design tokens (DESIGN.md; exact values from design-handoff/source/base.css and onb.css).
 * Light only. New screens use these; the older files in this folder stay until their screens are replaced.
 */
import type { TextStyle } from 'react-native';
import { sans, tabular } from './typography';

export const color = {
  /** Text, all main buttons, selected states. */
  ink: '#000000',
  ink2: '#5E5A52',
  ink3: '#8C877D',
  paper: '#FFFFFF',
  /** Cards, unselected options, chips. */
  fill: '#F2F0EB',
  line: '#E8E5DE',
  butter: '#FFD23F',
  butterDeep: '#E8B400',
  butterInk: '#5C4700',
  /** Stamp ink only. Never a button. */
  tomato: '#FF4A1C',
  basil: '#1E8A4C',
  basilSoft: '#E1F3E7',
  basilText: '#136638',
} as const;

export const radius = { button: 18, buttonSmall: 14, row: 20, card: 24, full: 999 } as const;
/** Side margin of every screen. */
export const margin = 16;

export const fontFiles = {
  /** Bricolage Grotesque 800 at 87% width: headlines and numbers. */
  'BrioDisplay-ExtraBold': require('../../assets/fonts/BrioDisplay-ExtraBold.ttf'),
  /** 700 at 90% width: button labels. */
  'BrioDisplay-Bold': require('../../assets/fonts/BrioDisplay-Bold.ttf'),
};

const display = (fontSize: number, lineHeight: number): TextStyle => ({
  fontFamily: 'BrioDisplay-ExtraBold',
  fontSize,
  lineHeight,
  letterSpacing: fontSize * -0.015,
  color: color.ink,
});
const button = (fontSize: number): TextStyle => ({ fontFamily: 'BrioDisplay-Bold', fontSize, lineHeight: fontSize + 5, letterSpacing: fontSize * -0.01 });
const reading = (fontSize: number, lineHeight: number, face: TextStyle = sans.regular): TextStyle => ({ ...face, fontSize, lineHeight, color: color.ink });

export const type = {
  xxl: display(50, 50),
  xl: display(40, 42),
  l: display(30, 33),
  m: display(22, 26),
  s: display(18, 22),
  number: { ...display(30, 36), ...tabular },
  button: button(19),
  buttonSmall: button(17),
  body: reading(17, 24),
  bodyBold: reading(17, 22, sans.semibold),
  callout: reading(15, 20),
  footnote: reading(13, 18),
  caption: reading(12, 16, sans.semibold),
} as const satisfies Record<string, TextStyle>;
