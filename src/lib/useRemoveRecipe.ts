/** Delete (yours) or hide (ours), with "Undo" for a few seconds. */
import { useToast } from '../components/ui/Toast';
import type { Recipe } from '../data/mock';
import { useStore } from '../state/store';

const UNDO_MS = 5000;

export function useRemoveRecipe() {
  const { removeRecipe } = useStore();
  const toast = useToast();
  return (recipe: Recipe) => {
    const undo = removeRecipe(recipe.id);
    toast({ message: recipe.custom ? 'Recipe deleted' : 'Recipe hidden', icon: recipe.custom ? 'trash' : 'close', tone: 'info', ms: UNDO_MS, action: { label: 'Undo', onPress: undo } });
  };
}
