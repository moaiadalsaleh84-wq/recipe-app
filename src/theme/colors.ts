/**
 * Colors: warm white, black and soft grey. The fox's orange is only for the ONE main action of a
 * screen (and the fox's own moments: streaks, badges, celebrations). Other colors only carry meaning: success (checks, "cooked"), streak (the flame, nothing else), danger (errors, delete).
 * No pink, purple or blue anywhere.
 *
 * Warm light mode is the default; dark mode has the same roles and follows the phone's setting
 * (read when the app starts, see theme/index.ts).
 */
import { Appearance } from 'react-native';

export type ColorRoles = {
  /** The page background: warm white. Things sit straight on it, with space between them instead of boxes. */
  bg: string;
  /** Things that float: menus, pop-ups, buttons on photos. */
  surface: string;
  /** Soft grey: input fields, quiet buttons, chips. */
  surfaceAlt: string;
  /** The one tint for boxes: info, warnings and Pro, with ink text. Nothing else is tinted. */
  tint: string;
  /** Hairlines and borders. */
  line: string;
  /** The 1px border of secondary buttons. */
  border: string;
  /** Main text. */
  ink: string;
  /** Secondary text. */
  inkSoft: string;
  /** Placeholders, disabled text. */
  inkFaint: string;
  /** Primary buttons, the active tab, progress. */
  brand: string;
  /** The 3D bottom edge of brand buttons. */
  brandLip: string;
  /** Selected chips, highlights. */
  brandSoft: string;
  /** Checks, "cooked". */
  success: string;
  successLip: string;
  /** The streak flame, and only the streak. */
  streak: string;
  /** Errors and delete. */
  danger: string;
  /** Text and icons on a brand, success or streak fill. */
  onBrand: string;
};

export const light: ColorRoles = {
  bg: '#FCFBF9',
  surface: '#FFFFFF',
  surfaceAlt: '#F1EFEC',
  tint: '#F1EFEC',
  line: '#E9E6E2',
  border: '#E2DED9',
  ink: '#12100E',
  inkSoft: '#6F6A64',
  inkFaint: '#9C968F',
  brand: '#FF5A1F',
  brandLip: '#D4430F',
  brandSoft: '#FFE3D6',
  success: '#22B36B',
  successLip: '#198C53',
  streak: '#FFA51F',
  danger: '#D93A3F',
  onBrand: '#FFFFFF',
};

export const dark: ColorRoles = {
  bg: '#151210',
  surface: '#1F1A17',
  surfaceAlt: '#2A2420',
  tint: '#2A2420',
  line: '#332C27',
  border: '#3D352F',
  ink: '#FFF6EE',
  inkSoft: '#B8ADA4',
  inkFaint: '#7A7068',
  brand: '#FF6A33',
  brandLip: '#C9430F',
  brandSoft: '#3A2218',
  success: '#2FC27A',
  successLip: '#1E8F57',
  streak: '#FFB43A',
  danger: '#FF6369',
  onBrand: '#FFFFFF',
};

/**
 * Light only for now (the owner's call): the dark palette above stays for later. The system parts
 * (menus, sheets, the keyboard, blurs) are told so too. To bring dark mode back: use
 * Appearance.getColorScheme() here, drop setColorScheme, and set userInterfaceStyle to
 * "automatic" in app.json.
 */
export const scheme = 'light' as 'light' | 'dark';
Appearance.setColorScheme?.('light');
export const isDark = scheme === 'dark';
/** This launch's colors. */
export const colors: ColorRoles = isDark ? dark : light;

/** A #RRGGBB color at an opacity, as rgba (for shades, scrims and shadows). */
export function alpha(hex: string, a: number): string {
  const n = parseInt(hex.slice(1, 7), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/** `hex` mixed over `base` at `a` (0–1), as a solid hex (soft tints that aren't see-through). */
export function mix(hex: string, a: number, base: string = colors.bg): string {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [r, g, b] = p(hex);
  const [R, G, B] = p(base);
  return `#${[r * a + R * (1 - a), g * a + G * (1 - a), b * a + B * (1 - a)].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

/** Photo shades and scrims: the ink color, see-through. */
export const shade = (a: number) => alpha(light.ink, a);
