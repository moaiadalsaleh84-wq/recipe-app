import type { Recipe, Units } from '../data/mock';
import { amountFor, ingredientLabel } from './scale';
import { convertStepText } from './units';

/** A recipe as plain text, for the share sheet: ingredients sized for `servings`, then the steps. */
export function shareText(r: Recipe, servings: number, units: Units) {
  const ingredients = r.ingredients.map((i) => {
    const shown = amountFor(i, servings, r.servings, units);
    return `• ${shown.text} ${ingredientLabel(i.name, shown)}`.replace('•  ', '• ');
  });
  // Checked recipe text already gives °C and °F: left exactly as written.
  const steps = r.steps.map((s, i) => `${i + 1}. ${r.source === 'pantry-pop' ? s : convertStepText(s, units)}`);
  return [`${r.title} (serves ${servings})`, '', 'Ingredients', ...ingredients, '', 'Method', ...steps].join('\n');
}
