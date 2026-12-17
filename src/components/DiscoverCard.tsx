/**
 * Discover helpers: the saves label, saving a Discover recipe into your own recipes (one more save
 * on its count) and opening one. The card itself is components/ui/RecipeCard (DiscoverCard).
 */
import { router } from 'expo-router';
import { useEffect, useSyncExternalStore } from 'react';
import { copyOf, discoverGet, discoverSave, discoverToRecipe, savedCopy, type DiscoverCardData } from '../lib/discoverApi';
import { haptics } from '../lib/haptics';
import { pushOnce } from '../lib/pushOnce';
import { REMOVED } from '../lib/useFavorite';
import { useStoreGetter, useStoreSelector } from '../state/store';
import { useToast } from './ui/Toast';

/** "New" before the first save, then "1 save", "12 saves", "1.2k saves". */
export const savesLabel = (n: number) => n === 0 ? 'New' : `${n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, '')}k` : n} ${n === 1 ? 'save' : 'saves'}`;

/** Recipes whose heart is already on while they're still being fetched (no internet yet, or a slow one). */
const saving = new Set<string>();
const savingListeners = new Set<() => void>();
const setSaving = (id: string, on: boolean) => {
  if (on) saving.add(id);
  else saving.delete(id);
  savingListeners.forEach((l) => l());
};
const onSaving = (l: () => void) => {
  savingListeners.add(l);
  return () => void savingListeners.delete(l);
};

/** The heart of a Discover recipe: on when it's in your recipes, or just tapped. */
export function useDiscoverSaved(id: string | undefined, sourceUrl: string | undefined) {
  const mine = useStoreSelector((s) => !!id && !!s.findBySource(sourceUrl));
  const onItsWay = useSyncExternalStore(onSaving, () => !!id && saving.has(id), () => false);
  return mine || onItsWay;
}

/**
 * Save a Discover recipe into your recipes, or take it out again. The heart changes with the tap: the recipe
 * is usually on the phone already (fetched as you swipe), so it's saved right there and the server is told
 * afterwards. Not fetched yet: the heart is on while it's fetched, and goes off again if that fails.
 * Taking one out never deletes it (state/store unsaveRecipe).
 */
export function useDiscoverSave() {
  const getStore = useStoreGetter();
  const toast = useToast();
  const said = (id: string) => toast({ message: 'Saved to your recipes', icon: 'bookmarkFill', tone: 'success', haptic: false, action: { label: 'Open', onPress: () => router.push({ pathname: '/recipe/[id]', params: { id } }) } });
  /** `quiet`: no message, for when something else says what happened (added to the plan). */
  const save = async (id: string, sourceUrl: string, quiet = false): Promise<string | null> => {
    const { findBySource, getRecipe, addRecipe, restoreRecipe } = getStore();
    const already = findBySource(sourceUrl);
    if (already) return already.id;
    const back = restoreRecipe(sourceUrl);
    if (back) {
      if (!quiet) said(back);
      return back;
    }
    const here = getRecipe(`discover-${id}`);
    if (here) {
      const newId = addRecipe(copyOf(here));
      if (!quiet) said(newId);
      // One more save on its count. If that can't be sent, your copy is saved all the same.
      setTimeout(() => void discoverSave(id), 400);
      return newId;
    }
    if (saving.has(id)) return null;
    setSaving(id, true);
    const res = await discoverSave(id);
    // Taken off again before it arrived.
    if (!saving.has(id)) return null;
    const newId = res.ok ? (getStore().findBySource(sourceUrl)?.id ?? addRecipe(savedCopy(res.item))) : null;
    setSaving(id, false);
    if (!res.ok) toast({ message: res.message, tone: 'warning' });
    else if (newId && !quiet) said(newId);
    return newId;
  };
  const unsave = (id: string, sourceUrl: string | undefined) => {
    if (saving.has(id)) setSaving(id, false);
    const mine = getStore().findBySource(sourceUrl);
    if (mine) getStore().unsaveRecipe(mine.id);
    toast(REMOVED);
  };
  /** The heart: on or off. */
  const toggle = (id: string, sourceUrl: string | undefined) => {
    haptics.tap();
    if (saving.has(id) || getStore().findBySource(sourceUrl)) unsave(id, sourceUrl);
    else void save(id, sourceUrl ?? '');
  };
  return { save, toggle };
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
    if (id) pushOnce({ pathname: '/recipe/[id]', params: { id } });
  };
}
