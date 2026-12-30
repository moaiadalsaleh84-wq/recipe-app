import type { CookedEntry, Recipe } from '../../data/mock';
import { recipePhotos } from '../../data/recipePhotos';
import { markOf } from '../../lib/photoMark';
import { photoUri } from '../../lib/photos';
import type { Look } from './ShareCard';

/** How a dish is shown on a card: your own photo of that night, else the dish's picture (as it is now or as it was), else the butter plate with its mark. */
export function dishLook(recipe: Recipe | undefined, entry?: CookedEntry): Look {
  const id = recipe?.id ?? entry?.recipeId ?? '';
  const uri = entry?.photo ?? (recipe?.image && typeof recipe.image === 'object' ? recipe.image.uri : entry?.image);
  const source = uri ? { uri: photoUri(uri) } : (recipePhotos[id]?.square ?? (recipe?.image || undefined));
  return { source, title: recipe?.title ?? entry?.title ?? 'A dinner you cooked', mark: recipe ? markOf(recipe) : 'own' };
}
