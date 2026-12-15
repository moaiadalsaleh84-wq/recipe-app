/**
 * The way back to the "Dinner's served" screen after taking a photo. iOS can close the app while the
 * camera is open (it needs a lot of memory); without this you'd come back to Home. Written just before
 * the camera opens, removed when the photo is back or you tap Done.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Bonus } from '../lib/bonus';

/** What finishing recorded: the history entry's date, and the XP, streak, level and badges just before it. */
export type FinishEntry = { date: string; xpBefore: number; streakBefore: number; levelBefore: number; badgesBefore: string[]; bonus: Bonus };
export type FinishReturn = { recipeId: string; servings: number; entry: FinishEntry; at: number };

const KEY = 'pantry-pop-finish';
const FRESH_MS = 30 * 60 * 1000;

export const rememberFinish = (r: Omit<FinishReturn, 'at'>) => AsyncStorage.setItem(KEY, JSON.stringify({ ...r, at: Date.now() })).catch(() => {});
export const forgetFinish = () => AsyncStorage.removeItem(KEY).catch(() => {});

/** The finish to go back to after the app was closed, once (null when there is none, or it's old). */
export async function readFinish(): Promise<FinishReturn | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return null;
    await AsyncStorage.removeItem(KEY);
    const r = JSON.parse(raw) as FinishReturn;
    return r.entry && Date.now() - r.at < FRESH_MS ? r : null;
  } catch {
    return null;
  }
}

/** Handed to Cook mode when it opens straight on its last screen (`finish=1`). */
let handed: FinishReturn | null = null;
export const handFinish = (r: FinishReturn) => {
  handed = r;
};
export const handedFinish = (recipeId: string) => (handed?.recipeId === recipeId ? handed : null);
