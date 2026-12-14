/** A 4-point grid. Screen sides 20, between cards 12, between sections 28. */
export const space = {
  x1: 4,
  x2: 8,
  x3: 12,
  x4: 16,
  x5: 20,
  x6: 24,
  x7: 28,
  x8: 32,
  x10: 40,
  x12: 48,
} as const;

export const layout = {
  /** Left and right margin of every screen. */
  screen: 20,
  /** Between cards. */
  gap: 12,
  /** Between sections. */
  section: 28,
  cardPadding: 16,
  bottom: 32,
  /** Big buttons (medium: 44). */
  buttonHeight: 56,
  buttonHeightMedium: 44,
} as const;
