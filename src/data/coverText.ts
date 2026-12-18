/**
 * Where text is burned into the covers creators made, for the ones in Discover today (by picture file). The feed
 * moves such a photo up so the recipe's own name never lands on it. Fractions of the picture's height. Recipes published
 * since 18 Dec 2026 bring their own (`coverText`, found by the server when published), so new ones need nothing here.
 */
import type { TextBand } from '../lib/reels';

const BANDS: Record<string, TextBand[]> = {
  // "butter chicken & naan"
  '00ada0270626f5c62eb885e541b0990e-mww9x28j.jpeg': [{ top: 0.69, bottom: 0.75 }],
  // "How I make classic chocolate chip cookies"
  '74db2e5383a27f240cedeaf24e290a7d-mww9b8fz.jpeg': [{ top: 0.18, bottom: 0.25 }],
  // "Hot honey crispy chicken burger"
  '05bf5a30348411e35f87ff668c4f6e19-mww96ghm.jpeg': [{ top: 0.08, bottom: 0.21 }],
  // "Chicken Alfredo Pasta"
  'a70009341b347f49973e7225bb48c05a-mwwcau4p.jpeg': [{ top: 0.48, bottom: 0.51 }],
};

export const coverTextOf = (card: { imageUrl: string | null; coverText?: TextBand[] | null }): TextBand[] => card.coverText ?? BANDS[card.imageUrl?.split('/').pop()?.split('?')[0] ?? ''] ?? [];
