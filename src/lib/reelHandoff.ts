/**
 * What the recipe page needs so the photo can carry on from Discover's feed: the same photo, at the size and
 * zoom it had when you tapped it. Set right before opening the page, used once.
 */
import type { Recipe } from '../data/mock';

export type ReelHandoff = { id: string; recipe: Recipe; /** The feed page's height. */ height: number; zoom: number };

let current: ReelHandoff | null = null;
export const handOffReel = (h: ReelHandoff) => {
  current = h;
};
export const reelFor = (id: string) => (current?.id === id ? current : null);
export const clearReel = () => {
  current = null;
};
