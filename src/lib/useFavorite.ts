import { useToast } from '../components/ui/Toast';
import { useStoreGetter } from '../state/store';
import { haptics } from './haptics';

/** Turns a recipe's heart on or off: a success buzz when saved; a light one and a short message when taken off. */
export function useToggleFavorite() {
  const getStore = useStoreGetter();
  const toast = useToast();
  return (recipeId: string) => {
    if (getStore().toggleFavorite(recipeId)) return haptics.success();
    haptics.tap();
    toast({ message: 'Removed from Favorites', icon: 'heart', tone: 'info' });
  };
}
