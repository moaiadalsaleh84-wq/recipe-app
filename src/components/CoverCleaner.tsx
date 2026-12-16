/**
 * Looks at the covers of new imports in the background (COVER_CHECK), one at a time: the recipe is saved
 * and shown right away with its ordinary photo, and when the answer comes the clean crop fades in over it
 * (components/SwapPhoto), wherever it's on screen. No answer: the ordinary photo stays, and it's tried
 * again the next time the app opens (COVER_TRIES in all). Renders nothing.
 */
import { useEffect, useRef, useState } from 'react';
import { COVER_CHECK } from '../config';
import { checked, missed, nextToClean } from '../lib/coverSwap';
import { cleanPicture } from '../lib/photos';
import { useStore } from '../state/store';

export function CoverCleaner() {
  const { customRecipes, swapImportedPicture } = useStore();
  const tried = useRef(new Set<string>());
  const busy = useRef(false);
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (!COVER_CHECK || busy.current) return;
    const recipe = nextToClean(customRecipes, tried.current);
    const picture = recipe?.importedImage;
    if (!recipe || !picture) return;
    busy.current = true;
    tried.current.add(recipe.id);
    void cleanPicture(picture)
      .catch(() => null)
      .then((clean) => {
        swapImportedPicture(recipe.id, picture, clean ? checked(clean) : missed(picture));
        busy.current = false;
        // The next one, if more were imported meanwhile.
        setRound((n) => n + 1);
      });
  }, [customRecipes, round, swapImportedPicture]);
  return null;
}
