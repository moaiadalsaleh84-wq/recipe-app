/**
 * Two columns of cards, balanced: each next card goes in the shorter column (the left one on a tie),
 * so one side never ends up much longer than the other. `height` is a card's height, gap included.
 */
export function balanceColumns<T>(items: T[], height: (item: T) => number): [T[], T[]] {
  const columns: [T[], T[]] = [[], []];
  const tall = [0, 0];
  for (const item of items) {
    const c = tall[1] < tall[0] ? 1 : 0;
    columns[c].push(item);
    tall[c] += height(item);
  }
  return columns;
}
