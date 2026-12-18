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

/**
 * From inside a sheet, opens another sheet (or page) in its place: this one closes first, so two sheets are
 * never stacked (Round 6 rule).
 */
export function swapSheet(open: () => void) {
  if (router.canGoBack()) router.back();
  open();
}
