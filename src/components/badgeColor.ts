import { night } from '../theme';

/** Each badge's color once earned (Profile and the badges screen). */
const BADGE_COLORS: Record<string, string> = { 'first-dish': night.sky, 'on-a-roll': night.saffron, explorer: night.green, 'ten-club': night.lilac, 'fifty-club': night.amber, writer: night.pink, planner: night.sky, shopper: night.green, collector: night.pink, 'weeknight-hero': night.amber, 'best-friends': night.lilac };
export const badgeColor = (id: string) => BADGE_COLORS[id] ?? night.saffron;
