/**
 * Colour (Round 7, Bold Pop). White, black ink and three solid colours: Brio orange, butter yellow and basil green. No
 * purple, no cream, no gradients. `brand` (orange) is the main action, the heart, the active tab and the Comfort colour;
 * butter and basil are for solid blocks (see `blocks` in theme/index). Every solid has a darker edge for the 3D press.
 * The fox, badges, confetti and the streak flame keep their own colours.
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
  /** The darker bottom edge under an orange button or block. */
  brandPressed: string;
  /** Butter yellow: Quick recipes, the Tonight stats, a highlight. Ink on it. */
  butter: string;
  butterEdge: string;
  /** Basil green: checks, High protein, the recipe page's block. White on it. */
  success: string;
  successEdge: string;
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
  bg: '#FFFFFF',
  surface: '#FFFFFF',
  ink: '#17161A',
  ink2: '#625F66',
  ink3: '#9E9BA3',
  hairline: 'rgba(23,22,26,0.1)',
  // Brio: no orange. What was the brand colour is ink (black), as the main buttons are; tomato is stamp ink only.
  brand: '#000000',
  brandPressed: '#3A3A3A',
  butter: '#FFD23F',
  butterEdge: '#D6A915',
  success: '#1FA463',
  successEdge: '#137A44',
  night: '#0F0E0D',
  streak: '#E8B400',
  danger: '#D93A3F',
  onBrand: '#FFFFFF',
  foxCircle: '#FFD23F',
  empty: '#EEEDF0',
};

export const dark: ColorRoles = {
  bg: '#151210',
  surface: '#1F1A17',
  ink: '#FFF6EE',
  ink2: '#B8ADA4',
  ink3: '#7A7068',
  hairline: 'rgba(255,246,238,0.12)',
  brand: '#FFF6EE',
  brandPressed: '#C8400F',
  butter: '#FFD23F',
  butterEdge: '#D6A915',
  success: '#2FC27A',
  successEdge: '#137A44',
  night: '#0F0E0D',
  streak: '#E8B400',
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
