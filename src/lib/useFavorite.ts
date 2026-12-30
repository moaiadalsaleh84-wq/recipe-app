import { useStoreGetter } from '../state/store';
import { haptics } from './haptics';

/** Turns a recipe's heart on or off, wherever it is: a light tap and nothing else (the heart itself shows it; no message, no navigating). */
export function useToggleFavorite() {
  const getStore = useStoreGetter();
  return (recipeId: string) => {
    haptics.tap();
    getStore().toggleFavorite(recipeId);
  };
}
