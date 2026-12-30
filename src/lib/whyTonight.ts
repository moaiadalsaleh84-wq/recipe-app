/** What "Here's tonight" says about why this dinner, and which ingredients it shows. Real facts only. */
import { duration } from './text.ts';

/** 2 to 3 small reasons, each true for this dinner: its time, your diet, where it came from. */
export function whyPicked(o: { minutes: number; maxMinutes: number; diets: readonly string[]; fitsDiet: boolean; origin: 'plan' | 'saves' | 'brio' }): string[] {
  const out = [duration(o.minutes)];
  if (o.diets.length > 0 && o.fitsDiet) out.push('Fits your diet');
  // "Within your 45 min" already says the time, so the plain time chip goes.
  else if (Number.isFinite(o.maxMinutes) && o.minutes <= o.maxMinutes) out.splice(0, 1, `Within your ${o.maxMinutes} min`);
  out.push(o.origin === 'plan' ? 'In your first week' : o.origin === 'saves' ? 'From your saves' : 'From Brio');
  return out.slice(0, 3);
}

/** "You'll need 7 things" (one thing when there is one). */
export const needLine = (n: number) => `You’ll need ${n} ${n === 1 ? 'thing' : 'things'}`;

/** How many icons fit in one row, with "+N" for the rest (the "+N" takes the place of one icon). */
export function iconRow(total: number, capacity: number): { shown: number; more: number } {
  const room = Math.max(1, Math.floor(capacity));
  if (total <= room) return { shown: total, more: 0 };
  return { shown: room - 1, more: total - (room - 1) };
}
