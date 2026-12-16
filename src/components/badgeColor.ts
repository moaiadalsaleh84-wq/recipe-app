import { edge, roles } from '../theme';

/**
 * Each badge's own flat colour: all bright, no two alike. The theme's orange, amber and green, plus a few
 * that are only for badges. `edge()` gives the darker side under each one, like the buttons.
 */
const BADGE_COLORS: Record<string, string> = {
  'first-dish': roles.brand,
  'on-a-roll': roles.streak,
  'ten-club': '#8B45F5', // purple
  'fifty-club': '#1E86F0', // blue
  explorer: '#00B2BF', // teal
  writer: '#76C21A', // lime
  planner: '#E8323F', // red
  shopper: roles.success,
  collector: '#FF5FB0', // pink
  'weeknight-hero': '#4650E0', // indigo
  'best-friends': '#C42BD6', // magenta (hidden while the fox can't be petted)
};
export const badgeColor = (id: string) => BADGE_COLORS[id] ?? roles.streak;
/** Amber gets its own edge: simply darkened, it turns brown. */
const AMBER_EDGE = '#E07F00';
export const badgeEdge = (id: string) => (badgeColor(id) === roles.streak ? AMBER_EDGE : edge(badgeColor(id)));
