/**
 * Discover helpers: the saves label, saving a Discover recipe into your own recipes (one more save
 * on its count) and opening one. The card itself is components/ui/RecipeCard (DiscoverCard).
 */
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { discoverGet, discoverSave, discoverToRecipe, savedCopy, type DiscoverCardData } from '../lib/discoverApi';
import { haptics } from '../lib/haptics';
import { useStore, useStoreGetter } from '../state/store';
import { useToast } from './ui/Toast';

/** "New" before the first save, then "1 save", "12 saves", "1.2k saves". */
export const savesLabel = (n: number) => n === 0 ? 'New' : `${n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, '')}k` : n} ${n === 1 ? 'save' : 'saves'}`;

/** Save a Discover recipe into your recipes (once: the same link is never saved twice). */
export function useDiscoverSave() {
  const { addRecipe, findBySource } = useStore();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const saved = (sourceUrl: string) => findBySource(sourceUrl);
  /** `quiet`: no message, for when something else says what happened (added to the plan). */
  const save = async (id: string, sourceUrl: string, quiet = false): Promise<string | null> => {
    const already = findBySource(sourceUrl);
    if (already) return already.id;
    setBusy(id);
    const res = await discoverSave(id);
    setBusy(null);
    if (!res.ok) {
      toast({ message: res.message, tone: 'warning' });
      return null;
    }
    const newId = addRecipe(savedCopy(res.item));
    if (quiet) return newId;
    haptics.success();
    toast({ message: 'Saved to your recipes', icon: 'bookmarkFill', tone: 'success', action: { label: 'Open', onPress: () => router.push({ pathname: '/recipe/[id]', params: { id: newId } }) } });
    return newId;
  };
  return { save, saved, busy };
}

/** Gets a Discover recipe ready to show or cook: the id of your saved copy, or of the fetched recipe. Null when it can't be loaded. */
export function useLoadDiscover() {
  // Read at tap time: opening a card doesn't need the card to re-render on every store change.
  const getStore = useStoreGetter();
  const toast = useToast();
  return async (card: DiscoverCardData): Promise<string | null> => {
    const { findBySource, getRecipe, rememberDiscover } = getStore();
    const mine = findBySource(card.sourceUrl) ?? getRecipe(`discover-${card.id}`);
    if (mine) return mine.id;
    const res = await discoverGet(card.id);
    if (!res.ok) {
      toast({ message: res.message, tone: 'warning' });
      return null;
    }
    const recipe = discoverToRecipe(res.item);
    rememberDiscover(recipe);
    return recipe.id;
  };
}

const warming = new Set<string>();
/** Fetches these recipes quietly, ahead of time, so opening one doesn't wait for the internet. */
export function useWarmDiscover(cards: DiscoverCardData[]) {
  const getStore = useStoreGetter();
  const ids = cards.map((c) => c.id).join('|');
  useEffect(() => {
    for (const id of ids ? ids.split('|') : []) {
      if (warming.has(id) || getStore().getRecipe(`discover-${id}`)) continue;
      warming.add(id);
      void discoverGet(id).then((res) => {
        if (res.ok) getStore().rememberDiscover(discoverToRecipe(res.item));
        // No internet: another try the next time it comes near.
        else warming.delete(id);
      });
    }
  }, [ids, getStore]);
}

/** Opens a Discover recipe on the recipe page (your saved copy, if you have one). */
export function useOpenDiscover() {
  const load = useLoadDiscover();
  return async (card: DiscoverCardData) => {
    const id = await load(card);
    if (id) router.push({ pathname: '/recipe/[id]', params: { id } });
  };
}
