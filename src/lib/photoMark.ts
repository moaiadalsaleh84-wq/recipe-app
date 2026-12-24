import type { Recipe } from '../data/mock';

/** What a recipe without a photo shows on its round plate: where it came from, else the book. */
export const markOf = (r: Pick<Recipe, 'source'> | undefined) => (r?.source === 'tiktok' || r?.source === 'instagram' || r?.source === 'youtube' || r?.source === 'web' ? r.source : 'own');
