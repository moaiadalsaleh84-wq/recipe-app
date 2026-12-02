/**
 * The FoxController: decides how the fox looks, moves and what he says from what's going on, so
 * every screen asks one place instead of hard-coding a pose.
 *
 *   const fox = homeFox({ now, streak, todaySafe, cookedToday, ... })   → { pose, mood, line }
 *   FOX_SIZE.perch                                                         → same size everywhere
 *   tapReaction(lastPose)                                                  → what a tap does
 *
 * Lines here are the fallbacks; the full line bank (Part 3) plugs into the same `say*` helpers.
 */
import type { FoxArtPose as Pose } from './foxImages';

/** One size per kind of fox, so the same kind looks the same on every screen. */
export const FOX_SIZE = {
  /** Alone in the middle of a screen (empty states, big moments). */
  hero: 200,
  /** Beside a title or a block of text. */
  side: 136,
  /** Standing on, or peeking over, a card's edge. */
  perch: 96,
  /** Next to a one-line tip. */
  small: 64,
} as const;

/** Poses that read as happy: what he switches to when you tap him. */
export const HAPPY_POSES: Pose[] = ['giggle', 'playful', 'fistpump'];

/** Poses whose art is cut along an edge (they peek over a card): no hops or tilts for these. */
export const PEEK_POSES: Pose[] = ['cardpeek', 'chefpeek'];

/** The tiny things he does on his own every 6 to 10 seconds. */
export type IdleAction = 'hop' | 'tilt' | 'swap';
/** Reactions to what you do (sent with foxReact). */
export type FoxReaction = 'hop' | 'nod' | 'cheer' | 'wow';

/* ------------------------------------------------------------------ */
/* Mood from the time of day and the streak                             */
/* ------------------------------------------------------------------ */

export type FoxContext = {
  now: Date;
  streak: number;
  /** Dinner (or leftovers or a freeze) already counts for today. */
  todaySafe: boolean;
  cookedToday: boolean;
  /** Your longest streak so far (a broken streak = had one, now 0). */
  best?: number;
  /** Days since you last cooked (0 = today). */
  daysAway?: number;
  /** Tonight's dish, for an excited line. */
  dish?: string;
};

export type FoxMoodName = 'morning' | 'dinnertime' | 'atRisk' | 'done' | 'late' | 'broken' | 'welcomeBack';

/** Which mood the fox is in right now (Duo-style: time of day and the streak). */
export function foxMood(c: FoxContext): FoxMoodName {
  const h = c.now.getHours();
  if (c.cookedToday || c.todaySafe) return h >= 23 || h < 5 ? 'late' : 'done';
  if ((c.daysAway ?? 0) >= 3) return 'welcomeBack';
  if (c.streak === 0 && (c.best ?? 0) >= 2) return 'broken';
  if (h >= 23 || h < 5) return 'late';
  if (c.streak > 0 && h >= 20) return 'atRisk';
  if (h >= 16) return 'dinnertime';
  return 'morning';
}

/** The pose for each mood. */
export const MOOD_POSE: Record<FoxMoodName, Pose> = {
  morning: 'hello',
  dinnertime: 'chef',
  atRisk: 'jumping',
  done: 'tasting',
  late: 'doze',
  broken: 'tired',
  welcomeBack: 'hello',
};

/** How he moves in each mood: lively when excited or worried, calm when relaxed, still asleep. */
export const MOOD_MOTION: Record<FoxMoodName, 'calm' | 'lively' | 'still'> = {
  morning: 'calm',
  dinnertime: 'lively',
  atRisk: 'lively',
  done: 'calm',
  late: 'calm',
  broken: 'calm',
  welcomeBack: 'lively',
};

/* ------------------------------------------------------------------ */
/* Taps                                                                 */
/* ------------------------------------------------------------------ */

/** Taps within this window count toward getting dizzy. */
export const DIZZY_WINDOW = 2500;
export const DIZZY_TAPS = 5;

const TAP_LINES = ['Hehe, that tickles!', 'Boop! Right back at you.', 'Careful, I bruise like a banana.', 'Is it dinner yet?', 'You found my favorite spot.', 'I was practicing my pose!', 'Snack break? No? Okay.', 'Hi! Hello! Hi again!'];
const DIZZY_LINES = ['Whoa… the kitchen is spinning.', 'Too many boops! I see three of you.', 'I need to sit down. Next to a snack.'];

let lastLine = '';
/** A random line from `list`, never the same as the last one he said. */
export function pickLine(list: readonly string[]) {
  const pool = list.length > 1 ? list.filter((l) => l !== lastLine) : list;
  const line = pool[Math.floor(Math.random() * pool.length)] ?? '';
  lastLine = line;
  return line;
}

/** Replaceable by the line bank: what he says when tapped, and when dizzy. */
export const tapLines = { tap: TAP_LINES, dizzy: DIZZY_LINES };

/** A happy pose different from the one he's in. */
export function happyPose(current: Pose): Pose {
  const pool = HAPPY_POSES.filter((p) => p !== current);
  return pool[Math.floor(Math.random() * pool.length)];
}
