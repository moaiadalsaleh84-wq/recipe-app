/**
 * A recipe's ingredients under headings ("Marinade", "Coating", "Glaze"), worked out from the notes it
 * already has ("for the marinade"). Pure, tested in plain Node (scripts/ingredientSections.test.ts).
 *
 * - A part needs at least two rows to get a heading; a single "for the marinade" stays a note on its row.
 * - The heading says it once: the rows under it lose that note and keep the rest ("finely grated").
 * - Often only the repeated ingredients have a note (salt for the crema, not the sour cream). The steps know the rest:
 *   a row belongs to a part when it's only used in the step that makes that part. Without step data: when it
 *   sits between two rows of the same part.
 * - Everything else comes first, without a heading. The recipe itself is never changed.
 */
import { mergeSameIngredients } from './groceries.ts';

type Line = { id: string; name: string; quantity: number | null; unit: string; note?: string };
/** `item` is what to show; `source` the ingredient as the recipe has it, at `index` in its list. */
export type SectionRow<T> = { item: T; source: T; index: number };
export type IngredientSection<T> = { title: string | null; rows: SectionRow<T>[] };

// Where or when something is used, not a part of the dish.
const NOT_A_PART = /^(pan|pot|tin|tray|dish|grill|oven|water|table|top|side|work ?surface|bowl|skillet|wok)s?$/;
// Without "the", only words that are clearly a part ("for marinade"), never "for frying" or "for serving".
const PART = /^(marinade|coating|glaze|sauce|dressing|dough|batter|filling|topping|crust|base|rub|salsa|slaw|salad|crema|frosting|icing|breading|stuffing|seasoning|garnish)s?$/;

const partOf = (text: string): string | null => {
  const m = text.trim().match(/^for\s+(the\s+)?(.+)$/i);
  if (!m) return null;
  const part = m[2].trim().toLowerCase();
  return (m[1] ? !NOT_A_PART.test(part) && part.length <= 30 : PART.test(part)) ? part : null;
};

/** "finely grated, for the marinade" → part "marinade", the rest "finely grated". Also from "Salt for the chicken". */
function read<T extends Line>(ing: T): { part: string | null; item: T } {
  const bits = (ing.note ?? '').split(/\s*[,;]\s*/).filter(Boolean);
  const at = bits.findIndex((b) => partOf(b));
  if (at >= 0) return { part: partOf(bits[at]), item: { ...ing, note: bits.filter((_, i) => i !== at).join(', ') || undefined } };
  const m = ing.name.match(/^(.+?)\s*,?\s*\(?(for the [\p{L} -]+?)\)?$/iu);
  const part = m && partOf(m[2]);
  return part ? { part, item: { ...ing, name: m[1].trim() } } : { part: null, item: ing };
}

type Steps = { ingredientIds: string[] }[] | undefined;

export function ingredientSections<T extends Line>(list: T[], steps?: Steps): IngredientSection<T>[] {
  const all = list.map((source, index) => ({ source, index, ...read(source) }));
  const count = new Map<string, number>();
  for (const r of all) if (r.part) count.set(r.part, (count.get(r.part) ?? 0) + 1);
  const isSection = (p: string | null) => !!p && count.get(p)! >= 2;

  const own = all.map((r) => (isSection(r.part) ? r.part : null));
  // A row that says what else it's for ("for frying", "to serve") is never drawn into a part.
  const open = (i: number) => !own[i] && !all[i].part && !/\b(for|to)\s+\w+/i.test(all[i].source.note ?? '');
  // The steps that make one part: at least two of its rows are in it, and no row of another part.
  const makes = (steps ?? []).map(({ ingredientIds }) => {
    const found = own.filter((p, i) => p && ingredientIds.includes(list[i].id));
    return found.length >= 2 && found.every((p) => p === found[0]) ? found[0] : null;
  });
  const placed = own.map((p, i) => {
    if (p || !open(i)) return p;
    const usedIn = makes.filter((_, s) => steps![s].ingredientIds.includes(list[i].id));
    if (usedIn.length) return usedIn.every((x) => x === usedIn[0]) ? usedIn[0] : null;
    let a = i;
    while (a >= 0 && !own[a]) a -= 1;
    let b = i;
    while (b < own.length && !own[b]) b += 1;
    return a >= 0 && b < own.length && own[a] === own[b] ? own[a] : null;
  });

  const rest: SectionRow<T>[] = [];
  const parts = new Map<string, SectionRow<T>[]>();
  all.forEach(({ source, index, item }, i) => {
    const p = placed[i];
    if (!p) rest.push({ item: source, source, index });
    else parts.set(p, [...(parts.get(p) ?? []), { item, source, index }]);
  });
  const named = [...parts].map(([p, rows]) => ({ title: p.charAt(0).toUpperCase() + p.slice(1), rows }));
  return rest.length ? [{ title: null, rows: rest }, ...named] : named;
}

/**
 * The same sections for setting things out: an ingredient listed twice in one part is one tile with the total
 * (see mergeSameIngredients). `lines` are the recipe's own lines ("<id>-<index>") a tile stands for.
 */
export function sectionTiles<T extends Line>(list: T[], steps?: Steps) {
  return ingredientSections(list, steps).map(({ title, rows }) => ({
    title,
    tiles: mergeSameIngredients(rows.map((r) => r.item)).map((m) => {
      const lines = m.lines.map((l) => {
        const row = rows[Number(l.slice(l.lastIndexOf('-') + 1))];
        return `${row.source.id}-${row.index}`;
      });
      return { ...m, key: lines[0], lines };
    }),
  }));
}
