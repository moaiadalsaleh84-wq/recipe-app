/**
 * Chef's tips in Cook mode: a tip shows only on a step that is about the same thing (data/chefTips
 * says when), and never twice in one recipe. No match: no tip.
 */
import { chefTips, type TipKey } from '../data/chefTips.ts';
import { splitTip } from './steps.ts';

export type StepTip = { main: string; tip: string | null };

/** Each step's text and its tip: the recipe's own tip first, then at most one general one. */
export function tipsForSteps(steps: string[], key: TipKey): StepTip[] {
  const said = new Set<string>();
  const out = steps.map((step): StepTip => {
    const own = splitTip(step);
    if (!own.tip) return own;
    const id = own.tip.toLowerCase();
    // Said on an earlier step already: it stays in the step's text instead of a second tip card.
    if (said.has(id)) return { main: step, tip: null };
    said.add(id);
    return own;
  });
  for (const { tip, when } of [...chefTips.filter((x) => x.key === key), ...chefTips.filter((x) => x.key === 'any')]) {
    if (!when || said.has(tip.toLowerCase())) continue;
    const i = out.findIndex((s, n) => !s.tip && when(steps[n].toLowerCase()));
    if (i < 0) continue;
    out[i] = { ...out[i], tip };
    break;
  }
  return out;
}
