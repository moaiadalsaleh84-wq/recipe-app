/** The basics a recipe lists but never counts (salt, pepper, water), said by name: "salt, pepper and water not counted". */
export function basicsNote(names: readonly string[]): string {
  const seen = new Set<string>();
  const list = names
    .map((n) => n.trim().toLowerCase())
    .filter((n) => n && !seen.has(n) && !!seen.add(n));
  if (list.length === 0) return '';
  const shown = list.slice(0, 3);
  const more = list.length - shown.length;
  const parts = more > 0 ? [...shown, `${more} more`] : shown;
  const text = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
  return `${text} not counted`;
}
