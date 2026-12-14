/**
 * What you've set out on the counter while cooking (Get ready's list), shared by Cook mode and its
 * "All ingredients" sheet, so a tick in one shows in the other. Kept for the whole cook (going back
 * a step never resets it) and cleared when Cook mode closes.
 */
import { useSyncExternalStore } from 'react';
import { haptics } from '../lib/haptics';
import { playSound } from '../lib/sounds';
import { foxReact } from '../components/mascot/foxReact';

type Gathered = Record<string, boolean>;
const EMPTY: Gathered = {};
let byRecipe: Record<string, Gathered> = {};
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useGathered(recipeId: string): Gathered {
  return useSyncExternalStore(subscribe, () => byRecipe[recipeId] ?? EMPTY, () => byRecipe[recipeId] ?? EMPTY);
}

export function setGathered(recipeId: string, next: Gathered) {
  byRecipe = { ...byRecipe, [recipeId]: next };
  emit();
}

/** Cook mode closed: start fresh next time. */
export function clearGathered(recipeId: string) {
  if (!byRecipe[recipeId]) return;
  const { [recipeId]: _gone, ...rest } = byRecipe;
  byRecipe = rest;
  emit();
}

/**
 * Ticks (or unticks) one thing to set out. A selection haptic and a soft tick; the last one is a
 * small "ready" moment (a chime and a success buzz). `all`: every key on the list.
 */
export function toggleGathered(recipeId: string, key: string, all: string[]) {
  const now = byRecipe[recipeId] ?? EMPTY;
  const next = { ...now, [key]: !now[key] };
  setGathered(recipeId, next);
  if (now[key]) return haptics.select();
  if (all.every((k) => next[k])) {
    haptics.success();
    playSound('celebrate');
  } else {
    haptics.select();
    foxReact('hop');
    playSound('tick');
  }
}
