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
