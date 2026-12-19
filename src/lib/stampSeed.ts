/**
 * What makes a stamp look hand-pressed: its angle, ink fade and noise. All of it comes from one text (for a dinner:
 * its date and recipe), so a stamp looks the same every time it's drawn.
 */
export type StampLook = {
  /** Degrees, never dead straight. */
  angle: number;
  /** How much the ink fades towards the edge, 0 to 1. */
  fade: number;
  /** Where the hardest press was, as fractions of the stamp. */
  centerX: number;
  centerY: number;
  /** Seeds for the wobbly edge and the little gaps. */
  warpSeed: number;
  speckSeed: number;
};

export type StampKind = 'date' | 'solid' | 'star' | 'fav';

/** FNV-1a, then mulberry32: small, and the same on every phone. */
function randomFrom(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function stampLook(seed: string, kind: StampKind): StampLook {
  const r = randomFrom(seed);
  const lean = 4 + r() * 11;
  // The big date stamp is pressed harder to one side than the small badges, which must stay readable.
  const [fade, spread] = kind === 'date' ? [0.25, 0.2] : [0.05, 0.2];
  return {
    angle: Math.round((r() < 0.65 ? -lean : lean) * 10) / 10,
    fade: fade + r() * spread,
    centerX: 0.3 + r() * 0.4,
    centerY: 0.25 + r() * 0.4,
    warpSeed: 1 + Math.floor(r() * 997),
    speckSeed: 1 + Math.floor(r() * 997),
  };
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** The seed and the words of one cooked dinner's date stamp (a CookedEntry), in the phone's own time. */
export function dinnerStamp({ date, recipeId }: { date: string; recipeId: string }) {
  const d = new Date(date);
  return { seed: `${date}|${recipeId}`, day: String(d.getDate()), month: MONTHS[d.getMonth()] };
}
