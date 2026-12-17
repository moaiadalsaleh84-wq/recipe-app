/**
 * Colour (Round 6). Warm white, ink and hairlines. `brand` is only for the ONE main action of a screen, the heart and
 * the active tab. The fox, badges, confetti, the streak flame and Dinner's served keep their own colours.
 *
 * Light is the default; dark has the same roles and stays for later (see below).
 */
import { Appearance } from 'react-native';

export type ColorRoles = {
  /** The page: warm white. */
  bg: string;
  /** Cards, sheets, rows, fields. On the page it always has a hairline (`box` in theme/index). */
  surface: string;
  /** Primary text, black buttons, selected things. */
  ink: string;
  /** Secondary text. */
  ink2: string;
  /** Tertiary text, placeholders. */
  ink3: string;
  /** 1 px borders and dividers (see-through). */
  hairline: string;
  brand: string;
  brandPressed: string;
  /** Checks. */
  success: string;
  /** Discover's and Cook mode's dark background. */
  night: string;

  /* Meaning, not decoration. */
  /** The streak flame, and only the streak. */
  streak: string;
  /** Errors and delete. */
  danger: string;
  /** Text and icons on ink, brand, success or a photo. */
  onBrand: string;
  /** The soft circle behind the fox. */
  foxCircle: string;
  /** Something that isn't there yet: a photo still loading, the empty part of a progress bar, a button that's off. */
  empty: string;
};

export const light: ColorRoles = {
  bg: '#FBF8F4',
  surface: '#FFFFFF',
  ink: '#151311',
  ink2: '#6B645D',
  ink3: '#A59D94',
  hairline: 'rgba(21,19,17,0.08)',
  brand: '#FF5A1F',
  brandPressed: '#E94E15',
  success: '#2F9E5C',
  night: '#0F0E0D',
  streak: '#FFA51F',
  danger: '#D93A3F',
  onBrand: '#FFFFFF',
  foxCircle: '#FFE3D6',
  empty: '#EEEAE5',
};

export const dark: ColorRoles = {
  bg: '#151210',
  surface: '#1F1A17',
  ink: '#FFF6EE',
  ink2: '#B8ADA4',
  ink3: '#7A7068',
  hairline: 'rgba(255,246,238,0.12)',
  brand: '#FF6A33',
  brandPressed: '#E94E15',
  success: '#2FC27A',
  night: '#0F0E0D',
  streak: '#FFB43A',
  danger: '#FF6369',
  onBrand: '#FFFFFF',
  foxCircle: '#3A2218',
  empty: '#2A2420',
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

/** Photo shades and scrims: the ink color, see-through. */
export const shade = (a: number) => alpha(light.ink, a);
