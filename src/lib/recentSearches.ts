/** Your last searches in Discover, newest first. They stay on this phone. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

const KEY = 'pantry-pop-recent-searches';
const MOST = 6;
let recent: string[] = [];
const listeners = new Set<() => void>();

const set = (next: string[], save = true) => {
  recent = next;
  listeners.forEach((l) => l());
  if (save) AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
};

AsyncStorage.getItem(KEY)
  .then((raw) => {
    const saved: unknown = raw ? JSON.parse(raw) : [];
    if (Array.isArray(saved)) set([...recent, ...saved.filter((x): x is string => typeof x === 'string' && !recent.includes(x))].slice(0, MOST), false);
  })
  .catch(() => {});

export function addRecentSearch(text: string) {
  const clean = text.trim().replace(/\s+/g, ' ');
  if (clean.length < 2) return;
  set([clean, ...recent.filter((r) => r.toLowerCase() !== clean.toLowerCase())].slice(0, MOST));
}
export const removeRecentSearch = (text: string) => set(recent.filter((r) => r !== text));

export function useRecentSearches() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => recent,
    () => recent,
  );
}
