import { useMemo } from 'react';
import type { Recipe } from '../data/mock';
import { useStore } from '../state/store';
import { duration } from './text';

/**
 * Your recipes: what you saved or wrote (newest first), then your favorites, then anything you've cooked. With
 * how often you made each one, and the line for its card.
 */
export function useMyRecipes() {
  const { customRecipes, favorites, cooked, getRecipe, hidden } = useStore();
  const times = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of cooked) m.set(c.recipeId, (m.get(c.recipeId) ?? 0) + 1);
    return m;
  }, [cooked]);
  const mine = useMemo(() => {
    const out = new Map<string, Recipe>();
    const add = (r: Recipe | undefined) => {
      if (r && !out.has(r.id) && !hidden.includes(r.id)) out.set(r.id, r);
    };
    customRecipes.forEach(add);
    favorites.forEach((id) => add(getRecipe(id)));
    cooked.forEach((c) => add(getRecipe(c.recipeId)));
    return [...out.values()];
  }, [customRecipes, favorites, cooked, getRecipe, hidden]);
  /** Time · level, like every other card (and how often you made it). */
  const meta = (r: Recipe) => {
    const n = times.get(r.id) ?? 0;
    return [duration(r.minutes), r.difficulty, n ? `${n}×` : null].filter(Boolean).join(' · ');
  };
  return { mine, times, meta };
}
