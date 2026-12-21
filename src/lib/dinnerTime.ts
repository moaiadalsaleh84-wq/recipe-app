/** Dinner times as "HH:MM" (24-hour, as in the Brio design). */

/** Minutes after midnight → "18:30". Wraps around midnight. */
export function clock(minutes: number) {
  const m = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

export const minutesOf = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** The daily idea comes an hour before dinner. */
export const ideaTime = (dinner: string) => clock(minutesOf(dinner) - 60);

/** The wheel's times: 16:00 to 22:00, every half hour. */
export const SLOTS = Array.from({ length: 13 }, (_, i) => clock(16 * 60 + i * 30));
/** The time under the middle of the wheel when it has scrolled `y` points with rows `row` high. */
export const slotAt = (y: number, row: number) => SLOTS[Math.max(0, Math.min(SLOTS.length - 1, Math.round(y / row)))];

/** A stored "HH:MM" as it's shown: "17:30", or "5:30 PM" on a phone set to 12 hours. */
export function formatTime(hhmm: string, hours24: boolean) {
  const [h, m] = hhmm.split(':').map(Number);
  return hours24 ? clock(h * 60 + m) : `${h % 12 || 12}:${String(m).padStart(2, '0')}\u00A0${h < 12 ? 'AM' : 'PM'}`;
}
