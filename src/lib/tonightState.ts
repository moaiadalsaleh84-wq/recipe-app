/**
 * What tonight is, said once, so the week's circle and the big card on Today can never disagree:
 *  - "cooked": a dinner was stamped today,
 *  - "dinner": a dinner is planned or open tonight (its photo or plate in the circle; the card offers it),
 *  - "off": tonight is a night off (the circle says Off; the card shows the next planned day instead of an idea).
 */
import type { PlanDay } from './dinnerPlan.ts';

export type Tonight = 'cooked' | 'dinner' | 'off';

export function tonightOf(day: PlanDay | undefined): Tonight {
  if (!day) return 'dinner';
  if (day.cooked) return 'cooked';
  return day.cooking || day.recipe ? 'dinner' : 'off';
}

/** What the day's circle shows: its dish, an open night to fill ("?" tonight, "+" later), or Off. */
export function circleOf(day: PlanDay, past: boolean): 'dish' | 'empty' | 'open' | 'off' {
  if (day.cooked || (!past && day.recipe)) return 'dish';
  if (past) return 'empty';
  return day.cooking ? 'open' : 'off';
}
