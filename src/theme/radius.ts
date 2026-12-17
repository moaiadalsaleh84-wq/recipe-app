/** Corner radii: one per kind of thing. */
export const radii = {
  card: 18,
  /** Buttons are pills. */
  button: 999,
  input: 14,
  thumbnail: 12,
  /** Chips, pills, round buttons. */
  chip: 999,
  /** Floating menus. */
  menu: 18,
  /** Small inner pieces (a tag inside a card, a progress bar). */
  small: 8,
} as const;
