/** One-time fixes on saved imports (components/ImportUpkeep): one that keeps failing is tried once a day, not on every app open. */
export function upkeepDue(lastTried: Record<string, string> | undefined, job: string, today: string) {
  return lastTried?.[job] !== today;
}
