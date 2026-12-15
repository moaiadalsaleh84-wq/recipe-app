/**
 * What the fox says. He only talks (and jokes) in celebrations and in onboarding, whose lines live
 * on its own screen. Everywhere else the copy is plain and he says nothing. His voice: warm, funny,
 * your biggest fan. He says "we" and shares the wins. He never guilt-trips.
 *
 *   foxLine('streakExtended', vars, seed)   one line, the same for the same seed (safe in render)
 *   foxLineNow('streakExtended', vars)      a fresh random line, never the same twice in a row
 *
 * A line can need some facts (`when`); it's only picked when they're there.
 */
import { DEFAULT_FOX_NAME } from '../../data/onboarding.ts';

export type LineVars = {
  /** The fox's name. */
  fox?: string;
  /** Your first name. */
  you?: string;
  /** The dish's full title ("Chicken Fried Rice"). */
  dish?: string;
  minutes?: number;
  /** Ingredients at home, of how many. */
  have?: number;
  needed?: number;
  streak?: number;
  /** The streak you had before it broke. */
  lost?: number;
  /** Days since you last cooked. */
  days?: number;
  /** The last dish you cooked, and the one you loved most recently. */
  lastDish?: string;
  favorite?: string;
  /** Your longest streak. */
  best?: number;
  /** Items on the list, recipes it covers. */
  count?: number;
  dinners?: number;
  /** A cooking step: its number, and how many there are. */
  step?: number;
  steps?: number;
  /** Where an import comes from ("TikTok"). */
  source?: string;
  hour?: number;
};

type V = Required<Pick<LineVars, 'fox'>> & LineVars;
type Entry = { when?: (v: V) => boolean; say: (v: V) => string };

/** "Chicken Fried Rice" → "fried rice"; "Margherita Pizza" → "pizza"; else the title, lower case. */
export function dishWord(title: string) {
  const t = title.toLowerCase();
  // In order of what the dish really is: "Chicken Fried Rice" is fried rice, not chicken.
  const word = DISH_WORDS.find((w) => t.includes(w));
  return word ?? t;
}
const DISH_WORDS = ['fried rice', 'pizza', 'pasta', 'curry', 'tacos', 'taco', 'burgers', 'burger', 'noodles', 'ramen', 'risotto', 'salad', 'soup', 'stew', 'wraps', 'wrap', 'shawarma', 'gnocchi', 'penne', 'lasagna', 'lasagne', 'dosa', 'steak bites', 'salmon', 'omelette', 'pancakes', 'oats', 'chili', 'dumplings', 'samosas', 'flatbread', 'steak', 'eggs', 'chicken'];
const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;

const LINES = {
  /** The streak grew. */
  streakExtended: [
    { when: (v) => v.streak === 1, say: () => 'Day one of our streak! Same time tomorrow? I’ll bring the appetite.' },
    { when: (v) => v.streak === 2, say: () => 'Two days in a row! That’s a pattern. I love patterns.' },
    { when: (v) => !!v.streak && v.streak > 1 && v.streak === v.best, say: (v) => `${v.streak} days! Our longest streak ever. I need a moment.` },
    { when: (v) => !!v.streak && v.streak > 2, say: (v) => `Our ${v.streak}-day streak! I’m telling the whole fridge.` },
    { when: (v) => !!v.streak && v.streak > 2, say: (v) => `${v.streak} dinners in a row. We’re basically a cooking show.` },
    { when: (v) => !!v.streak && v.streak > 2, say: (v) => `Day ${v.streak}! My tail hasn’t stopped wagging.` },
    { when: (v) => !!v.streak && v.streak > 1, say: (v) => `That’s ${days(v.streak!)} of real dinners. We did that!` },
    { when: (v) => !!v.dish, say: (v) => `The ${dishWord(v.dish!)} kept our streak alive. Hero dish.` },
    { say: () => 'I knew you’d cook! Same time tomorrow?' },
    { say: () => 'Streak +1! I did a little dance. Nobody saw.' },
    { say: () => 'We keep showing up. That’s the whole secret.' },
    { say: () => 'Another day, another dinner. Look at us go!' },
    { say: () => 'The flame grows! I’m keeping it warm for tomorrow.' },
    { say: () => 'Our streak is getting chunky. Like me after dinner.' },
    { say: () => 'You + me + dinner = unstoppable.' },
  ],

  /** Empty states: no jokes. */
  empty: [{ say: () => 'Nothing here yet.' }],
} satisfies Record<string, Entry[]>;

export type Situation = keyof typeof LINES;

/** One line per streak milestone: these days are special, so they each get their own. */
export const MILESTONE_LINES: Record<number, (v: LineVars) => string> = {
  3: () => 'Three days in a row! That’s officially a habit. I looked it up.',
  7: () => 'A whole week of dinners together! I’m tearing up a little. Onion, probably.',
  14: () => 'Two weeks! We’re not cooking anymore, we’re a tradition.',
  30: (v) => `Thirty days, ${v.you ?? 'chef'}! A month of real dinners. I’m writing a song about us.`,
  50: () => 'FIFTY. I had to lie down. We’re legends now.',
  100: () => 'One hundred days. I don’t have words. I have tears and a tiny trophy.',
};

/** Your name and the fox's, known everywhere (kept up to date from the root of the app). */
let shared: LineVars = { fox: DEFAULT_FOX_NAME };
export function setFoxVars(v: LineVars) {
  shared = { ...shared, ...v };
}

function candidates(situation: Situation, vars: LineVars) {
  const v = { ...shared, ...vars, fox: vars.fox ?? shared.fox ?? DEFAULT_FOX_NAME } as V;
  return { v, list: (LINES[situation] as Entry[]).filter((e) => !e.when || e.when(v)) };
}

/** A line can start with a dish word ("pizza would…"): always a capital first letter. */
const cap = (l: string) => (l ? l.charAt(0).toUpperCase() + l.slice(1) : l);

/** A small, stable hash: the same seed picks the same line. */
function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * One line for this situation, chosen by `seed` (e.g. today's date + the dish): stable across
 * re-renders, different on another day or for another dish. Specific lines (that use the facts)
 * come first when there are any.
 */
export function foxLine(situation: Situation, vars: LineVars = {}, seed = ''): string {
  const { v, list } = candidates(situation, vars);
  if (!list.length) return '';
  const specific = list.filter((e) => e.when);
  // Mostly the specific lines, sometimes a general one, so it never feels canned.
  const pool = specific.length && hash(`${seed}:mix`) % 4 !== 0 ? specific : list;
  return cap(pool[hash(`${situation}:${seed}`) % pool.length].say(v));
}

const lastSaid: Partial<Record<Situation, string>> = {};
/** A fresh random line (for taps and events), never the same twice in a row. */
export function foxLineNow(situation: Situation, vars: LineVars = {}): string {
  const { v, list } = candidates(situation, vars);
  const lines = list.map((e) => cap(e.say(v)));
  const pool = lines.length > 1 ? lines.filter((l) => l !== lastSaid[situation]) : lines;
  const line = pool[Math.floor(Math.random() * pool.length)] ?? '';
  lastSaid[situation] = line;
  return line;
}

/** How many lines a situation has (tests). */
export const lineCount = (s: Situation) => LINES[s].length;
export const situations = Object.keys(LINES) as Situation[];
