/**
 * The only social proof Brio shows: a real count of how many people saved a recipe (from the Discover server), and who
 * made it. Never invented: no count (or zero) means no line at all, and there are no ratings or reviews.
 * Tests: scripts/socialProof.test.ts.
 */

/** "Saved once", "Saved 12 times", "Saved 1.2K times". `null` when we have no real number to show. */
export function savedTimes(n: number | null | undefined): string | null {
  if (typeof n !== 'number' || !Number.isFinite(n) || n < 1) return null;
  const whole = Math.floor(n);
  if (whole === 1) return 'Saved once';
  if (whole < 1000) return `Saved ${whole} times`;
  const k = whole / 1000;
  return `Saved ${k >= 10 ? Math.round(k) : k.toFixed(1).replace(/\.0$/, '')}K times`;
}
