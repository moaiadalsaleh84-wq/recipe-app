/** Where the doodles of BrioPattern go. Pure, so it is tested on its own. */
import { DOODLES, DOODLE_NAMES } from './doodles.ts';

export const CELL = 62;

/** A small repeatable random number from a place, so the same cell always holds the same drawing. */
function rand(col: number, row: number, salt: number) {
  let h = Math.imul(col + 7919, 374761393) ^ Math.imul(row + 104729, 668265263) ^ Math.imul(salt + 1, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export type Item = { key: string; x: number; y: number; size: number; turn: number; name: string };

/** Every cell holds one doodle, never the one on its left or above it. */
export function items(width: number, height: number): Item[] {
  const cols = Math.ceil(width / CELL) + 1;
  const rows = Math.ceil(height / CELL) + 1;
  const names: string[][] = [];
  const out: Item[] = [];
  for (let r = 0; r < rows; r++) {
    names[r] = [];
    for (let c = 0; c < cols; c++) {
      let n = Math.floor(rand(c, r, 5) * DOODLE_NAMES.length);
      while (DOODLE_NAMES[n] === names[r][c - 1] || DOODLE_NAMES[n] === names[r - 1]?.[c]) n = (n + 1) % DOODLE_NAMES.length;
      const name = DOODLE_NAMES[n];
      names[r][c] = name;
      // Every other row is shifted half a cell, so it never lines up like a grid.
      out.push({
        key: `${c}-${r}`,
        name,
        x: c * CELL + (r % 2 ? CELL / 2 : 0) + (rand(c, r, 1) - 0.5) * 14,
        y: r * CELL + (rand(c, r, 2) - 0.5) * 14,
        turn: (rand(c, r, 3) - 0.5) * 56 + (DOODLES[name].turn ?? 0),
        size: 26 + rand(c, r, 6) * 8,
      });
    }
  }
  return out;
}
