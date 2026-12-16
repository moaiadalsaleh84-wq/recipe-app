/** The pure part of swapping an imported recipe's picture for a cleaner one (components/CoverCleaner). */
import type { ImportedPicture, Recipe } from '../data/mock';

/** How many times (once per app start) the cover is looked at before giving up. */
export const COVER_TRIES = 3;

/** The next recipe whose cover still has to be looked at, leaving out those already tried since the app opened. */
export const nextToClean = (recipes: Recipe[], tried: ReadonlySet<string>) => recipes.find((r) => !!r.importedImage?.toCheck && !r.importedImage.lowQuality && !tried.has(r.id));

/** Looked at: nothing left to do for this picture. */
export const checked = (p: ImportedPicture): ImportedPicture => {
  const { toCheck: _, ...rest } = p;
  return rest;
};

/** No answer: one try less, and after the last one it stays as it is. */
export const missed = (p: ImportedPicture): ImportedPicture => ((p.toCheck ?? 0) > 1 ? { ...p, toCheck: p.toCheck! - 1 } : checked(p));

/**
 * The recipe with its imported picture `from` replaced by `to`. Unchanged when the picture has been
 * replaced since; a photo the user chose stays the recipe's photo.
 */
export function swapPicture(r: Recipe, from: ImportedPicture, to: ImportedPicture): Recipe {
  if (r.importedImage?.original !== from.original || r.importedImage.card !== from.card) return r;
  const shows = !!r.image && typeof r.image === 'object' && r.image.uri === from.card;
  return { ...r, importedImage: to, ...(shows && to.card !== from.card ? { image: { uri: to.card } } : {}) };
}
