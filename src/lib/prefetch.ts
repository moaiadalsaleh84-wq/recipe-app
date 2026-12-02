/**
 * Prefetching, so pictures are ready before they're needed and never blink in:
 * - every fox pose once at launch (a pose swap is then instant),
 * - the photos of the recipes a screen is about to show (remote ones; bundled photos are local).
 */
import { Image } from 'expo-image';
import { useEffect } from 'react';
import { FOX_ART } from '../components/mascot/foxImages';
import type { Recipe } from '../data/mock';

let foxWarm = false;
/** Loads every fox pose into the image cache (once per launch, in the background). */
export function prefetchFoxArt() {
  if (foxWarm) return;
  foxWarm = true;
  for (const art of Object.values(FOX_ART)) Image.loadAsync(art.source).catch(() => {});
}

const seen = new Set<string>();
/** Fetches the photos of these recipes into the memory and disk cache (each URL once). */
export function prefetchPhotos(recipes: (Pick<Recipe, 'image'> | null | undefined)[]) {
  const urls: string[] = [];
  for (const r of recipes) {
    const img = r?.image;
    if (img && typeof img === 'object' && 'uri' in img && img.uri && !seen.has(img.uri)) {
      seen.add(img.uri);
      urls.push(img.uri);
    }
  }
  if (urls.length) Image.prefetch(urls, 'memory-disk').catch(() => {});
}

/** The first `count` photos of a list, prefetched when the list changes. */
export function usePrefetchPhotos(recipes: (Pick<Recipe, 'image'> | null | undefined)[], count = 12) {
  const key = recipes
    .slice(0, count)
    .map((r) => (r?.image && typeof r.image === 'object' && 'uri' in r.image ? r.image.uri : ''))
    .join('|');
  useEffect(() => {
    if (key) prefetchPhotos(recipes.slice(0, count));
    // The key covers what matters (the first photos' URLs).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}
