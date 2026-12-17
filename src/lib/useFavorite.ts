import { useToast } from '../components/ui/Toast';
import { useStoreGetter } from '../state/store';
import { haptics } from './haptics';

/** The heart off, wherever it is: nothing to confirm, just this. */
export const REMOVED = { message: 'Removed from your recipes', icon: 'heart', tone: 'info', ms: 1500 } as const;

/** Turns a recipe's heart on or off, with a light tap; a short message when it's taken off. */
export function useToggleFavorite() {
  const getStore = useStoreGetter();
  const toast = useToast();
  return (recipeId: string) => {
    haptics.tap();
    if (!getStore().toggleFavorite(recipeId)) toast(REMOVED);
  };
}
