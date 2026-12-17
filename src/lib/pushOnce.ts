import { router, type Href } from 'expo-router';

const SAME_MS = 700;
let last = { to: '', at: 0 };

/**
 * Opens a page or a sheet once. Two quick taps on the same button (the second while the first is still
 * sliding in) used to open two of them, one on top of the other.
 */
export function pushOnce(href: Href) {
  const to = JSON.stringify(href);
  const now = Date.now();
  if (to === last.to && now - last.at < SAME_MS) return;
  last = { to, at: now };
  router.push(href);
}
