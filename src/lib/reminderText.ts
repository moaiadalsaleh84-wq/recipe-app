/** The daily dinner idea, in Brio's own plain voice. */
export function reminderBody(c: { title: string; minutes: number; have: number; needed: number }) {
  const home = c.have > 0 ? ` You have ${c.have} of ${c.needed} things.` : '';
  return `Tonight’s idea: ${c.title}, ${c.minutes} min.${home}`;
}
