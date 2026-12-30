/**
 * What you've set out on the counter while cooking (Get ready's list), shared by Cook mode and its
 * "All ingredients" sheet, so a tick in one shows in the other. Kept for the whole cook (going back
 * a step never resets it) and cleared when Cook mode closes.
 */
import { useSyncExternalStore } from 'react';
import { haptics } from '../lib/haptics';
import { gatherFeedback } from '../lib/gatherFeedback';
import { playSound } from '../lib/sounds';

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
 * Ticks (or unticks) one thing to set out. A light haptic and a soft tick; the last one is a
 * small "ready" moment (a soft success buzz, no sound). `all`: every key on the list.
 */
export function toggleGathered(recipeId: string, key: string, all: string[]) {
  const now = byRecipe[recipeId] ?? EMPTY;
  const next = { ...now, [key]: !now[key] };
  setGathered(recipeId, next);
  // Feedback never waits: the tick is already updated above.
  const fb = gatherFeedback(!!now[key], all.every((k) => next[k]));
  if (fb.haptic === 'success') haptics.success();
  else haptics.tap();
  if (fb.sound) playSound(fb.sound);
}
