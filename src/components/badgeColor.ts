import { mix, roles } from '../theme';

/** A warm bronze, mixed from the streak amber and the ink. */
const bronze = mix(roles.streak, 0.5, roles.ink);
/** Each badge's metal once earned: orange, amber, green or bronze (the app's own colors). */
const BADGE_COLORS: Record<string, string> = {
  'first-dish': roles.brand,
  'on-a-roll': roles.streak,
  explorer: roles.success,
  'ten-club': roles.streak,
  'fifty-club': roles.brand,
  writer: bronze,
  planner: roles.success,
  shopper: bronze,
  collector: roles.brand,
  'weeknight-hero': roles.streak,
  'best-friends': bronze,
};
export const badgeColor = (id: string) => BADGE_COLORS[id] ?? roles.streak;
