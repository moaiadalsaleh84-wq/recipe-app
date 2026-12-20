import { useToast } from '../components/ui/Toast';
import { useStoreGetter } from '../state/store';
import { haptics } from './haptics';

/** The heart off, wherever it is: nothing to confirm, just this. */
export const REMOVED = { message: 'Removed from favorites', icon: 'heart', tone: 'info', ms: 1500 } as const;
export const ADDED = { message: 'Added to favorites', icon: 'heartFill', tone: 'info', ms: 1500 } as const;

/** Turns a recipe's heart on or off, with a light tap and a short message saying which. */
export function useToggleFavorite() {
  const getStore = useStoreGetter();
  const toast = useToast();
  return (recipeId: string) => {
    haptics.tap();
    toast(getStore().toggleFavorite(recipeId) ? ADDED : REMOVED);
  };
}
