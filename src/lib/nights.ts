/**
 * The dinners you choose yourself. `profile.picks` holds one entry per date you touched: a recipe id, a night off, or
 * a cooking night you haven't named a dish for. The plan (lib/dinnerPlan) never replaces them. Plain functions, tested in Node.
 */
import type { Recipe } from '../data/mock';
// The .ts endings let the unit tests (plain Node) load these files too.
import { maxFor } from './dinnerPlan.ts';
import { addDays, dayKey } from './firstWeek.ts';
import { fitsDiet } from './onboardingPicks.ts';
import { recipeMatches, searchWords } from './recipeSearch.ts';

export const NIGHT_OFF = ':off';
export const COOK_NIGHT = ':cook';

export type Picks = Record<string, string>;

/** Your choices with one more (or changed) day. Days long gone are dropped. */
export function withPick(picks: Picks | undefined, date: string, value: string, now = new Date()): Picks {
  const since = dayKey(addDays(now, -14));
  return { ...Object.fromEntries(Object.entries(picks ?? {}).filter(([day]) => day >= since)), [date]: value };
}

/** The three kinds apart, as the plan wants them. */
export function splitPicks(picks: Picks | undefined, getRecipe: (id: string) => Recipe | undefined) {
  const dishes: Record<string, Recipe> = {};
  const off = new Set<string>();
  const on = new Set<string>();
  for (const [date, value] of Object.entries(picks ?? {})) {
    if (value === NIGHT_OFF) off.add(date);
    else if (value === COOK_NIGHT) on.add(date);
    else {
      const r = getRecipe(value);
      if (r) dishes[date] = r;
    }
  }
  return { dishes, off, on };
}

/** Why a recipe doesn't fit: [what the recipe says about itself, what we can only say isn't marked]. */
const NOTES: Record<string, [string, string?]> = {
  Vegetarian: ['Not vegetarian'],
  Vegan: ['Not vegan', 'Not marked vegan'],
  Pescatarian: ['Has meat'],
  Halal: ['Not halal'],
  'No pork': ['Has pork'],
  'Gluten free': ['Has gluten', 'Not marked gluten-free'],
  'Dairy free': ['Has dairy'],
  'Nut allergy': ['Has nuts'],
  'No shellfish': ['Has shellfish'],
  'Not too spicy': ['Spicy'],
  'Low carb': ['High in carbs'],
};

/** "Takes 60 min · Has dairy", or nothing when it fits your diet and that day's time. */
export function misfit(r: Recipe, date: Date, { diets, maxMinutes, weekendsLonger }: { diets: readonly string[]; maxMinutes: number; weekendsLonger: boolean }) {
  const notes = r.minutes > maxFor(date, maxMinutes, weekendsLonger) ? [`Takes ${r.minutes} min`] : [];
  for (const d of diets) {
    const words = NOTES[d];
    // Without the recipe's own diet flags, some are only known from its tags: say no more than that.
    if (words && !fitsDiet(r, [d])) notes.push((!r.diet && words[1]) || words[0]);
  }
  return notes.join(' · ') || undefined;
}

/** "Shuffle": the next dish down the list after this one that isn't on another night of the week. */
export function nextOption(options: Recipe[], current: string | undefined, taken: ReadonlySet<string>) {
  const from = options.findIndex((r) => r.id === current);
  const order = [...options.slice(from + 1), ...options.slice(0, from + 1)];
  return order.find((r) => r.id !== current && !taken.has(r.id));
}

/** "Let Brio pick": a fitting dish, or a cooking night still to be filled when nothing fits. */
export const brioPick = (options: Recipe[], current: string | undefined, taken: ReadonlySet<string>) => nextOption(options, current, taken)?.id ?? COOK_NIGHT;

/** A search by name: every word typed is somewhere in the title, small typos allowed ("chiken" finds them too). */
export function byName(list: Recipe[], text: string) {
  const words = searchWords(text);
  return words.length ? list.filter((r) => recipeMatches({ ...r, cuisine: '', category: '' as Recipe['category'], ingredients: [] }, words)) : list;
}

/** The dinner sheet's two lists: your saves, then every other recipe of ours. */
export const sheetSections = (saves: Recipe[], builtIns: Recipe[], text: string) => ({
  saves: byName(saves, text),
  brio: byName(
    builtIns.filter((r) => !saves.some((s) => s.id === r.id)),
    text,
  ),
});
