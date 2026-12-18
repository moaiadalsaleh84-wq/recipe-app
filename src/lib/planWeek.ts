/**
 * "Plan my week": fills the empty days from today on (five at most) with dinners, your own saved recipes and the app's
 * (Discover's) taking turns. The list comes already ranked for your diet and goals (rankPicks); nothing twice, and nothing
 * planned elsewhere this week or cooked in the last few days.
 */
type R = { id: string };

export function planWeek<T extends R>({ ranked, saved, days, taken, max = 5 }: { ranked: readonly T[]; /** Your own recipes and the ones you saved. */ saved: ReadonlySet<string>; /** Days to fill, in order. */ days: readonly number[]; /** Not again: planned elsewhere, or cooked lately. */ taken: ReadonlySet<string>; max?: number }): Record<number, string> {
  const free = ranked.filter((r) => !taken.has(r.id));
  const mine = free.filter((r) => saved.has(r.id));
  const others = free.filter((r) => !saved.has(r.id));
  const out: Record<number, string> = {};
  let m = 0;
  let o = 0;
  days.slice(0, max).forEach((day, i) => {
    // Turns: yours first; when one side runs out, the other fills in.
    const wantMine = i % 2 === 0;
    const pick = (wantMine ? mine[m] ?? others[o] : others[o] ?? mine[m]);
    if (!pick) return;
    if (pick === mine[m]) m += 1;
    else o += 1;
    out[day] = pick.id;
  });
  return out;
}

/** Another dinner for one day: the next one down the ranked list after the current one, never one already planned. */
export function swapPick<T extends R>({ ranked, current, taken }: { ranked: readonly T[]; current: string; taken: ReadonlySet<string> }): T | undefined {
  const at = ranked.findIndex((r) => r.id === current);
  const order = [...ranked.slice(at + 1), ...ranked.slice(0, Math.max(0, at))];
  return order.find((r) => r.id !== current && !taken.has(r.id));
}
