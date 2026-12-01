/**
 * How pushy the dinner reminders are (Profile → Dinner reminder): Gentle, Cheeky (the default) or
 * Dramatic. The same three kinds of message in each tone:
 *   idea    the daily reminder: tonight's dinner idea
 *   pantry  the daily reminder on other days, when some of it is at home: "2 of 5 things"
 *   streak  the 8 pm streak saver
 */
import type { ReminderTone } from '../data/onboarding.ts';

export type ToneKind = 'idea' | 'pantry' | 'streak';
export type ToneContext = { title: string; minutes: number; have: number; needed: number; streak: number };

export const TONES: { id: ReminderTone; label: string; detail: string }[] = [
  { id: 'gentle', label: 'Gentle', detail: 'polite' },
  { id: 'cheeky', label: 'Cheeky', detail: 'recommended' },
  { id: 'dramatic', label: 'Dramatic', detail: 'you asked' },
];

/** "Margherita Pizza" → "pizza"; otherwise the title in lower case. */
function dish(title: string) {
  const m = title.toLowerCase().match(/pizza|pasta|curry|tacos?|burger|noodles|fried rice|rice|salad|soup|stew|wraps?|bowls?|gnocchi|penne/);
  return m ? m[0] : title.toLowerCase();
}

/** "steak bites", "tacos": more than one (but not "hummus", "glass"). */
const plural = (d: string) => /[^su]s$/.test(d);
/** "a pizza", but "fried rice", "steak bites" (no "a"). */
const some = (d: string) => (plural(d) || /rice|pasta|gnocchi|penne/.test(d) ? d : `a ${d}`);

export function toneText(tone: ReminderTone, kind: ToneKind, c: ToneContext): string {
  const pct = c.needed ? Math.round((c.have / c.needed) * 100) : 0;
  const d = dish(c.title);
  if (tone === 'gentle') {
    if (kind === 'idea') return `Tonight’s idea: ${c.title}, ${c.minutes} min. Ready when you are.`;
    if (kind === 'pantry') return `You have ${c.have} of ${c.needed} things for ${c.title} at home.`;
    return `Your ${c.streak}-day streak is still going. A quick dinner keeps it.`;
  }
  if (tone === 'dramatic') {
    if (kind === 'idea') return `${c.title}. Tonight. Or I will simply lie down on the kitchen floor.`;
    if (kind === 'pantry') return `${c.have} of ${c.needed} for the ${d}. So close. So painfully close.`;
    return `Your ${c.streak}-day streak is fading. I can’t watch. (I’m watching.)`;
  }
  // Cheeky.
  if (kind === 'idea') return `The ${d} ${plural(d) ? 'have' : 'has'} been staring at me for an hour. Your move.`;
  if (kind === 'pantry') return `You have ${c.have} of ${c.needed} things for ${d}. That’s basically ${pct}% of ${some(d)}.`;
  return `Your ${c.streak}-day streak called. It says it misses you.`;
}
