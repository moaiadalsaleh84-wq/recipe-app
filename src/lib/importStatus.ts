/**
 * Whether an import is still running after "Keep browsing" (the import screen is gone, the work
 * carries on). Cookbook shows a skeleton tile for it until it's in.
 */
import { useSyncExternalStore } from 'react';

let running = false;
const listeners = new Set<() => void>();

export function setBackgroundImport(on: boolean) {
  if (running === on) return;
  running = on;
  listeners.forEach((l) => l());
}

export function useBackgroundImport() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => running,
    () => running,
  );
}
