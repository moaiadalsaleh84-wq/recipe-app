/** The 4-pt grid. Every margin, padding and gap is one of these: 4, 8, 12, 16, 20, 24, 32, 40, 56. */
export const space = { x1: 4, x2: 8, x3: 12, x4: 16, x5: 20, x6: 24, x8: 32, x10: 40, x14: 56 } as const;

export const layout = {
  /** Left and right margin of every screen. */
  screen: space.x5,
  /** Between sections. */
  section: space.x10,
  /** Between a section's title and its content. */
  titleGap: space.x3,
  /** Between cards. */
  gap: space.x3,
  /** The one button height; `small` is for a button inside a row or a card. */
  button: 52,
  buttonSmall: 44,
  /** Apple's minimum tap target, and the size of every icon button. */
  tap: 44,
} as const;
