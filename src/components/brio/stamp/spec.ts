import type { StampKind } from '../../../lib/stampSeed';

export type StampSpec = {
  kind: StampKind;
  /** The same text always gives the same angle, fade and gaps. */
  seed: string;
  /** The big word: a day number, "1st", "fave", or ✓ ♥ ★. */
  day: string;
  /** The small word under it ("dec", "time"); may be empty. */
  month: string;
  /** Around the edge of a date stamp. */
  ring: string;
  color: string;
  /** A white disc behind, for a stamp on a photo. */
  backing: boolean;
};
