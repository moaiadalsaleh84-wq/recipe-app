import { useCallback, useMemo } from 'react';
import type { Recipe } from '../data/mock';
import { useStore } from '../state/store';
import { dustOf, dustiest, rescuedAfter, type DustInfo } from './dust';

/** Dust on saved recipes you never cooked. Everything is off (null) when Settings → Dusty saves is off. */
export function useDust() {
  const { favorites, savedAt, cooked, profile, allRecipes, customRecipes } = useStore();
  const on = profile.dusty !== false;
  const cookedIds = useMemo(() => new Set(cooked.map((c) => c.recipeId)), [cooked]);
  const info = useCallback(
    (r: Recipe): DustInfo | null => dustOf(r, { on, saved: favorites.includes(r.id) || (!!r.custom && !r.unsaved), cooked: cookedIds, savedAt, now: new Date() }),
    [on, favorites, cookedIds, savedAt],
  );
  /** Every dusty save, dustiest first. */
  const list = useMemo(() => dustiest([...new Map([...customRecipes, ...allRecipes].map((r) => [r.id, r])).values()], info), [customRecipes, allRecipes, info]);
  /** After this cook (or now, before it): how long the recipe waited, when that was long enough to be dusty. */
  const rescue = useCallback(
    (r: Recipe, at?: string): number | null =>
      on ? rescuedAfter(r, { savedAt, cooks: cooked.filter((c) => c.recipeId === r.id).map((c) => c.date), at: at ? new Date(at) : new Date() }) : null,
    [on, savedAt, cooked],
  );
  return { on, info, list, rescue };
}
